import * as THREE from 'three';
import type { SiteConfig } from '../types/solar';
import { calcSolarPosition, sunAnglesToVector } from './solarMath';

const CARDINAL_ENTRIES: ReadonlyArray<readonly [string, number, string]> = [
  ['N', 0, '#f87171'],
  ['NE', 45, '#94a3b8'],
  ['L', 90, '#cbd5e1'],
  ['SE', 135, '#94a3b8'],
  ['S', 180, '#cbd5e1'],
  ['SO', 225, '#94a3b8'],
  ['O', 270, '#cbd5e1'],
  ['NO', 315, '#94a3b8'],
];

function makeCardinalGroundLabel(text: string, color = '#e2e8f0'): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.arc(64, 64, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = '800 44px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 64, 66);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
  );
  sp.scale.set(9.5, 9.5, 1);
  return sp;
}

function makeSunHaloTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255, 248, 200, 1)');
    grad.addColorStop(0.32, 'rgba(251, 191, 36, 0.65)');
    grad.addColorStop(0.7, 'rgba(249, 115, 22, 0.16)');
    grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeObjectResources(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
      child.geometry.dispose();
      const mat = child.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else {
        mat.dispose();
      }
    } else if (child instanceof THREE.Sprite) {
      if (child.material.map) {
        child.material.map.dispose();
      }
      child.material.dispose();
    }
  });
}

export class SolarPath3D {
  public readonly group: THREE.Group;
  public readonly cardinalBadgesGroup: THREE.Group;

  private site: SiteConfig | null = null;
  private arcRadius = 92;

  private horizonRing: THREE.Mesh | null = null;
  private referenceArcsGroup: THREE.Group;
  private currentDayArc: THREE.Mesh | THREE.Line | null = null;
  private hourDotsGroup: THREE.Group;
  private dotMaterial: THREE.MeshBasicMaterial;

  private sunOrbGroup: THREE.Group;
  private sunOrbMesh: THREE.Mesh;
  private sunHalo: THREE.Sprite;
  private rayLine: THREE.Line;

  constructor() {
    this.group = new THREE.Group();
    this.cardinalBadgesGroup = new THREE.Group();
    this.referenceArcsGroup = new THREE.Group();
    this.hourDotsGroup = new THREE.Group();
    this.dotMaterial = new THREE.MeshBasicMaterial({ color: 0xfde68a });

    this.group.add(this.cardinalBadgesGroup);
    this.group.add(this.referenceArcsGroup);
    this.group.add(this.hourDotsGroup);

    // 3D Sun Orb + Glow Halo
    this.sunOrbGroup = new THREE.Group();
    this.sunOrbMesh = new THREE.Mesh(
      new THREE.SphereGeometry(3.8, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
    );
    this.sunOrbGroup.add(this.sunOrbMesh);

    const haloTex = makeSunHaloTexture();
    this.sunHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: haloTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.sunHalo.scale.set(22, 22, 1);
    this.sunOrbGroup.add(this.sunHalo);
    this.group.add(this.sunOrbGroup);

    // Subtle ray line from Sun to target building/lot
    const rayLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(0, 22, 0),
    ]);
    this.rayLine = new THREE.Line(
      rayLineGeo,
      new THREE.LineBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.35 })
    );
    this.group.add(this.rayLine);
  }

  public rebuildForSite(
    site: SiteConfig,
    arcRadius: number,
    rayTargetWorld: THREE.Vector3,
    dayOfYear: number
  ): void {
    this.site = site;
    this.arcRadius = arcRadius;

    // Rebuild ground horizon ring
    if (this.horizonRing) {
      this.group.remove(this.horizonRing);
      disposeObjectResources(this.horizonRing);
      this.horizonRing = null;
    }
    const ringGeo = new THREE.RingGeometry(arcRadius - 0.5, arcRadius + 0.5, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    this.horizonRing = new THREE.Mesh(ringGeo, ringMat);
    this.horizonRing.rotation.x = -Math.PI / 2;
    this.horizonRing.position.y = 0.55;
    this.group.add(this.horizonRing);

    // Rebuild 8 cardinal ground badges
    this.clearGroup(this.cardinalBadgesGroup);
    for (const [lbl, az, col] of CARDINAL_ENTRIES) {
      const pos = sunAnglesToVector(az, 0, arcRadius + 8.5);
      const sp = makeCardinalGroundLabel(lbl, col);
      sp.position.set(pos.x, 3.5, pos.z);
      this.cardinalBadgesGroup.add(sp);
    }

    // Rebuild 3 reference dashed arcs: Summer Solstice (355), Equinox (79), Winter Solstice (172)
    this.clearGroup(this.referenceArcsGroup);
    const refSummer = this.createSolarArcLine(355, 0xf97316, 0.72, true);
    const refEquinox = this.createSolarArcLine(79, 0x38bdf8, 0.68, true);
    const refWinter = this.createSolarArcLine(172, 0x818cf8, 0.72, true);
    this.referenceArcsGroup.add(refSummer, refEquinox, refWinter);

    // Update ray line target endpoint
    const posAttr = this.rayLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    posAttr.setXYZ(1, rayTargetWorld.x, rayTargetWorld.y, rayTargetWorld.z);
    posAttr.needsUpdate = true;

    // Rebuild current day arc & hour dots
    this.rebuildDayArc(dayOfYear);
  }

  public rebuildDayArc(dayOfYear: number): void {
    if (!this.site) return;

    if (this.currentDayArc) {
      this.group.remove(this.currentDayArc);
      disposeObjectResources(this.currentDayArc);
      this.currentDayArc = null;
    }

    const pts: THREE.Vector3[] = [];
    for (let m = 0; m <= 1440; m += 10) {
      const s = calcSolarPosition(
        dayOfYear,
        m / 60,
        this.site.lat,
        this.site.lon,
        this.site.tz
      );
      if (s.elevation >= -0.5) {
        pts.push(sunAnglesToVector(s.azimuth, Math.max(0, s.elevation), this.arcRadius));
      }
    }

    if (pts.length > 2) {
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 96, 0.38, 8, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.92,
      });
      this.currentDayArc = new THREE.Mesh(tubeGeo, tubeMat);
    } else {
      this.currentDayArc = this.createSolarArcLine(dayOfYear, 0xfbbf24, 0.96, false);
    }
    this.group.add(this.currentDayArc);

    // Rebuild hour dots (6h–18h)
    while (this.hourDotsGroup.children.length > 0) {
      const ch = this.hourDotsGroup.children.pop();
      if (ch instanceof THREE.Mesh) {
        ch.geometry.dispose();
      }
    }

    for (let h = 6; h <= 18; h++) {
      const s = calcSolarPosition(dayOfYear, h, this.site.lat, this.site.lon, this.site.tz);
      if (s.elevation > 1.0) {
        const p = sunAnglesToVector(s.azimuth, s.elevation, this.arcRadius);
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(h === 12 ? 1.25 : 0.8, 10, 10),
          this.dotMaterial
        );
        dot.position.copy(p);
        this.hourDotsGroup.add(dot);
      }
    }
  }

  public updateSunPosition(
    sunDir: THREE.Vector3,
    elevation: number,
    rayTargetWorld: THREE.Vector3,
    hideRay = false
  ): void {
    const orbPos = new THREE.Vector3();
    if (elevation >= -2) {
      orbPos.copy(sunDir).multiplyScalar(this.arcRadius);
    } else {
      const clampedElRad = THREE.MathUtils.degToRad(-2);
      const horizLen = Math.hypot(sunDir.x, sunDir.z);
      const cosEl = Math.cos(clampedElRad);
      if (horizLen > 1e-5) {
        orbPos.set(
          (sunDir.x / horizLen) * cosEl * this.arcRadius,
          Math.sin(clampedElRad) * this.arcRadius,
          (sunDir.z / horizLen) * cosEl * this.arcRadius
        );
      } else {
        orbPos.set(0, Math.sin(clampedElRad) * this.arcRadius, -cosEl * this.arcRadius);
      }
    }

    this.sunOrbGroup.position.copy(orbPos);
    this.sunOrbGroup.visible = elevation > -2.5;
    this.rayLine.visible = elevation > 0.5 && !hideRay;

    const posAttr = this.rayLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    posAttr.setXYZ(0, orbPos.x, orbPos.y, orbPos.z);
    posAttr.setXYZ(1, rayTargetWorld.x, rayTargetWorld.y, rayTargetWorld.z);
    posAttr.needsUpdate = true;
  }

  public setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  public setCardinalBadgesVisible(visible: boolean): void {
    this.cardinalBadgesGroup.visible = visible;
  }

  public dispose(): void {
    if (this.horizonRing) {
      disposeObjectResources(this.horizonRing);
      this.horizonRing = null;
    }
    this.clearGroup(this.cardinalBadgesGroup);
    this.clearGroup(this.referenceArcsGroup);
    if (this.currentDayArc) {
      disposeObjectResources(this.currentDayArc);
      this.currentDayArc = null;
    }
    while (this.hourDotsGroup.children.length > 0) {
      const ch = this.hourDotsGroup.children.pop();
      if (ch instanceof THREE.Mesh) {
        ch.geometry.dispose();
      }
    }
    this.dotMaterial.dispose();
    disposeObjectResources(this.sunOrbGroup);
    disposeObjectResources(this.rayLine);
  }

  private createSolarArcLine(
    doy: number,
    colorHex: number,
    opacity: number,
    dashed: boolean
  ): THREE.Line {
    const pts: THREE.Vector3[] = [];
    if (this.site) {
      for (let m = 0; m <= 1440; m += 10) {
        const s = calcSolarPosition(
          doy,
          m / 60,
          this.site.lat,
          this.site.lon,
          this.site.tz
        );
        if (s.elevation >= -0.5) {
          pts.push(sunAnglesToVector(s.azimuth, Math.max(0, s.elevation), this.arcRadius));
        }
      }
    }

    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = dashed
      ? new THREE.LineDashedMaterial({
          color: colorHex,
          transparent: true,
          opacity,
          dashSize: 3.2,
          gapSize: 2.0,
        })
      : new THREE.LineBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity,
        });

    const line = new THREE.Line(geo, mat);
    if (dashed) {
      line.computeLineDistances();
    }
    return line;
  }

  private clearGroup(grp: THREE.Group): void {
    while (grp.children.length > 0) {
      const ch = grp.children.pop();
      if (ch) {
        disposeObjectResources(ch);
      }
    }
  }
}
