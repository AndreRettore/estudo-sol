import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PROPERTIES } from '../config/properties';
import type {
  FacadeDiagnostic,
  PropertyConfig,
  PropertyId,
  PropertySceneHandle,
  SolarAppState,
  SolarPosition,
  SunriseSunset,
  TelemetrySnapshot,
} from '../types/solar';
import { createSkyDome, type SkyDomeHandle } from './skyDome';
import {
  calcSolarPosition,
  calcSunriseSunset,
  headingToCardinal,
  sunAnglesToVector,
} from './solarMath';
import { SolarPath3D } from './solarPath3D';
import { buildMaripaScene } from './scenes/maripaScene';
import { buildBellevueScene } from './scenes/bellevueScene';

export interface SolarEngineCallbacks {
  onTelemetry: (snapshot: TelemetrySnapshot) => void;
  onCompass?: (headingDeg: number, cardinal: string) => void;
  onTimeTick: (newMinutes: number) => void;
  onReady?: () => void;
}

interface CameraAnimation {
  startTime: number;
  duration: number;
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  onComplete: (() => void) | null;
}

const EXTERIOR_FOV = 46;
const EXTERIOR_ROTATE_SPEED = 1.0;
const INTERIOR_ROTATE_SPEED = -0.45;
const MARIPA_GROUND_HEIGHT = 3.8;
const MARIPA_FLOOR_HEIGHT = 3.0;

// Scratch vectors & colors to avoid per-frame allocations
const _camFwd = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _walkForward = new THREE.Vector3();
const _walkRight = new THREE.Vector3();
const _walkDelta = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);

const _topCol = new THREE.Color();
const _horCol = new THREE.Color();
const _sunCol = new THREE.Color();
const _tmpColA = new THREE.Color();
const _tmpColB = new THREE.Color();
const _whiteCol = new THREE.Color(0xffffff);

export class SolarEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: SolarEngineCallbacks;

  private readonly scene: THREE.Scene;
  private readonly fog: THREE.FogExp2;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;

  private readonly skyDome: SkyDomeHandle;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly ambientFill: THREE.AmbientLight;
  private readonly solarPath: SolarPath3D;

  private activeScene: PropertySceneHandle | null = null;
  private activeConfig: PropertyConfig;
  private state: SolarAppState;

  private camAnim: CameraAnimation | null = null;
  private readonly keysPressed: Record<string, boolean> = {};

  private rafId: number | null = null;
  private prevTime = 0;
  private disposed = false;

  // Cached telemetry state for throttled compass updates
  private lastSunPos: SolarPosition = { elevation: 45, azimuth: 0, decl: 0 };
  private lastSunriseSunset: SunriseSunset = {
    sunriseMin: 360,
    sunsetMin: 1080,
    dayLengthMin: 720,
  };
  private lastFacadeDiag: Record<string, FacadeDiagnostic> = {};
  private lastCompassHeadingDeg = -999;

  private readonly boundResize: () => void;
  private readonly boundKeyDown: (e: KeyboardEvent) => void;
  private readonly boundKeyUp: (e: KeyboardEvent) => void;
  private readonly boundControlStart: () => void;

  constructor(
    container: HTMLElement,
    initialState: SolarAppState,
    callbacks: SolarEngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.state = { ...initialState };
    this.activeConfig = PROPERTIES[initialState.propertyId];

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const isMobile = width <= 768;

    // Scene & Fog
    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xc8dcf0, 0.0014);
    this.scene.fog = this.fog;

    // WebGLRenderer (Three.js v0.170.0)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.75 : 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = initialState.exposure;
    container.appendChild(this.renderer.domElement);

    // Camera & OrbitControls
    this.camera = new THREE.PerspectiveCamera(EXTERIOR_FOV, width / height, 0.4, 1600);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = this.activeConfig.controlsMinDistance;
    this.controls.maxDistance = this.activeConfig.controlsMaxDistance;
    this.controls.rotateSpeed = EXTERIOR_ROTATE_SPEED;
    this.controls.target.set(
      this.activeConfig.initialTarget[0],
      this.activeConfig.initialTarget[1],
      this.activeConfig.initialTarget[2]
    );

    // Atmospheric Sky Dome
    this.skyDome = createSkyDome();
    this.scene.add(this.skyDome.mesh);

    // Physically Coherent Sun + Bounce + Ambient Lighting
    this.sunLight = new THREE.DirectionalLight(0xfff6e5, 2.2);
    this.sunLight.castShadow = true;
    const shadowRes = isMobile ? 2048 : 4096;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 420;
    const initSpan = this.activeConfig.shadowHalfSpanExterior;
    this.sunLight.shadow.camera.left = -initSpan;
    this.sunLight.shadow.camera.right = initSpan;
    this.sunLight.shadow.camera.top = initSpan;
    this.sunLight.shadow.camera.bottom = -initSpan;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.035;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(0x9bc8ff, 0x6f6255, 0.72);
    this.scene.add(this.hemiLight);

    this.ambientFill = new THREE.AmbientLight(0x8ba3c7, 0.22);
    this.scene.add(this.ambientFill);

    // 3D Solar Trajectory & Compass Ring
    this.solarPath = new SolarPath3D();
    this.scene.add(this.solarPath.group);

    // Event listeners
    this.boundResize = () => this.resize();
    this.boundKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      this.keysPressed[e.code] = true;
    };
    this.boundKeyUp = (e: KeyboardEvent) => {
      this.keysPressed[e.code] = false;
    };
    this.boundControlStart = () => {
      this.camAnim = null;
    };

    window.addEventListener('resize', this.boundResize);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    this.controls.addEventListener('start', this.boundControlStart);

    // Build initial property scene
    this.loadProperty(initialState.propertyId, initialState);

    // Start animation loop
    this.prevTime = performance.now();
    this.animate(this.prevTime);

    // Notify ready after initial render
    requestAnimationFrame(() => {
      if (!this.disposed) {
        this.callbacks.onReady?.();
      }
    });
  }

  public loadProperty(propertyId: PropertyId, state: SolarAppState): void {
    this.camAnim = null;
    this.state = { ...state, propertyId };
    this.activeConfig = PROPERTIES[propertyId];

    // Cleanly dispose previous property scene
    if (this.activeScene) {
      this.scene.remove(this.activeScene.rootGroup);
      this.activeScene.dispose();
      this.activeScene = null;
    }

    // Build new property scene
    const handle = propertyId === 'maripa' ? buildMaripaScene() : buildBellevueScene();
    this.activeScene = handle;
    this.scene.add(handle.rootGroup);

    // Rebuild solar path for new coordinates & arc radius
    const rayTargetWorld = this.computeRayTargetWorld();
    this.solarPath.rebuildForSite(
      this.activeConfig.site,
      this.activeConfig.arcRadius,
      rayTargetWorld,
      this.state.dayOfYear
    );

    // Apply layers & scene modes
    this.applySceneLayersAndModes(this.state);

    // Configure camera & controls
    if (this.state.interiorMode) {
      this.applyInteriorControls(this.state.interiorFov);
      this.moveToWalkSpot(this.state.interiorRoom, true);
    } else {
      this.applyExteriorControls();
      this.applyCameraPreset(this.state.activeCamPreset || 'aerial', true);
    }

    // Update solar lighting, shadows, facade diagnostics & telemetry
    this.renderer.toneMappingExposure = this.state.exposure;
    this.updateAtmosphereAndSun();
    this.emitCompass(true);
  }

  public syncState(nextState: SolarAppState, prevState: SolarAppState | null): void {
    if (this.disposed) return;

    if (!prevState || nextState.propertyId !== prevState.propertyId) {
      this.loadProperty(nextState.propertyId, nextState);
      return;
    }

    const enginePrev = this.state;
    this.state = { ...nextState };

    const enteredInterior = !enginePrev.interiorMode && nextState.interiorMode;
    const exitedInterior = enginePrev.interiorMode && !nextState.interiorMode;

    const layersOrModeChanged =
      nextState.showSolarPath !== enginePrev.showSolarPath ||
      nextState.showNeighbors !== enginePrev.showNeighbors ||
      nextState.showStreets !== enginePrev.showStreets ||
      nextState.showHighlight !== enginePrev.showHighlight ||
      nextState.hideRoofs !== enginePrev.hideRoofs ||
      nextState.selectedFloor !== enginePrev.selectedFloor ||
      nextState.selectedZone !== enginePrev.selectedZone ||
      nextState.interiorMode !== enginePrev.interiorMode;

    if (enteredInterior) {
      this.applyInteriorControls(nextState.interiorFov);
      this.applySceneLayersAndModes(nextState);
      this.moveToWalkSpot(nextState.interiorRoom, false);
    } else if (exitedInterior) {
      this.applyExteriorControls();
      this.applySceneLayersAndModes(nextState);
      this.applyCameraPreset(nextState.activeCamPreset || 'aerial', false);
    } else {
      if (nextState.interiorMode && nextState.interiorFov !== enginePrev.interiorFov) {
        this.camera.fov = nextState.interiorFov;
        this.camera.updateProjectionMatrix();
      }

      if (nextState.interiorMode && nextState.interiorRoom !== enginePrev.interiorRoom) {
        this.moveToWalkSpot(nextState.interiorRoom, false);
      }

      if (
        nextState.interiorMode &&
        this.activeConfig.mode === 'floors' &&
        nextState.selectedFloor !== enginePrev.selectedFloor &&
        nextState.selectedFloor > 0
      ) {
        this.moveToWalkSpot(nextState.interiorRoom, false);
      }

      if (layersOrModeChanged) {
        this.applySceneLayersAndModes(nextState);
      }
    }

    if (nextState.dayOfYear !== enginePrev.dayOfYear) {
      this.solarPath.rebuildDayArc(nextState.dayOfYear);
    }

    if (Math.abs(nextState.exposure - enginePrev.exposure) > 1e-4) {
      this.renderer.toneMappingExposure = nextState.exposure;
    }

    const needsSunUpdate =
      nextState.dayOfYear !== enginePrev.dayOfYear ||
      Math.abs(nextState.minutes - enginePrev.minutes) > 1e-4 ||
      nextState.selectedFloor !== enginePrev.selectedFloor ||
      nextState.selectedZone !== enginePrev.selectedZone ||
      nextState.interiorMode !== enginePrev.interiorMode ||
      nextState.hideRoofs !== enginePrev.hideRoofs ||
      nextState.interiorLampsMode !== enginePrev.interiorLampsMode ||
      nextState.showNeighbors !== enginePrev.showNeighbors;

    if (needsSunUpdate) {
      this.updateAtmosphereAndSun();
    }
  }

  public applyCameraPreset(presetKey: string, instant = false): void {
    if (!this.activeScene) return;

    if (!this.state.interiorMode) {
      this.applyExteriorControls();
    }

    const pair = this.activeScene.getCameraPreset(presetKey, this.state.selectedFloor);
    if (instant) {
      this.camAnim = null;
      this.camera.position.copy(pair.pos);
      this.controls.target.copy(pair.look);
      this.controls.update();
    } else {
      this.flyTo(pair.pos, pair.look, 720);
    }
  }

  public moveToWalkSpot(roomKey: string, instant = false): void {
    if (!this.activeScene) return;

    const pair = this.activeScene.getWalkSpot(roomKey, this.state.selectedFloor);
    const dir = pair.look.clone().sub(pair.pos);
    if (dir.lengthSq() < 1e-6) {
      dir.set(0, 0, -1);
    } else {
      dir.normalize();
    }
    // Place orbit target ~0.42m in front of camera so dragging rotates 360° smoothly in-place
    const target = pair.pos.clone().addScaledVector(dir, 0.42);

    if (instant) {
      this.camAnim = null;
      this.camera.position.copy(pair.pos);
      this.controls.target.copy(target);
      this.controls.update();
    } else {
      this.flyTo(pair.pos, target, 550);
    }
  }

  public alignCameraNorth(): void {
    if (this.state.interiorMode) {
      const northTarget = this.camera.position.clone().add(new THREE.Vector3(0, 0, -0.45));
      this.flyTo(this.camera.position.clone(), northTarget, 450);
    } else {
      const offset = this.camera.position.clone().sub(this.controls.target);
      const horiz = Math.max(1.5, Math.hypot(offset.x, offset.z));
      const newPos = this.controls.target.clone().add(new THREE.Vector3(0, offset.y, horiz));
      this.flyTo(newPos, this.controls.target.clone(), 550);
    }
  }

  public resize(): void {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width <= 0 || height <= 0) return;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, width <= 768 ? 1.75 : 2)
    );
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    this.controls.removeEventListener('start', this.boundControlStart);

    if (this.activeScene) {
      this.scene.remove(this.activeScene.rootGroup);
      this.activeScene.dispose();
      this.activeScene = null;
    }

    this.scene.remove(this.solarPath.group);
    this.solarPath.dispose();

    this.scene.remove(this.skyDome.mesh);
    this.skyDome.dispose();

    this.controls.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  private applyExteriorControls(): void {
    this.camera.fov = EXTERIOR_FOV;
    this.camera.near = 0.4;
    this.camera.updateProjectionMatrix();
    this.controls.minPolarAngle = 0.04;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = this.activeConfig.controlsMinDistance;
    this.controls.maxDistance = this.activeConfig.controlsMaxDistance;
    this.controls.enableZoom = true;
    this.controls.enablePan = true;
    this.controls.rotateSpeed = EXTERIOR_ROTATE_SPEED;
  }

  private applyInteriorControls(fov: 82 | 50): void {
    this.camera.fov = fov;
    this.camera.near = 0.12;
    this.camera.updateProjectionMatrix();
    this.controls.minDistance = 0.15;
    this.controls.maxDistance = 1.0;
    this.controls.minPolarAngle = Math.PI * 0.12;
    this.controls.maxPolarAngle = Math.PI * 0.88;
    this.controls.enableZoom = false;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = INTERIOR_ROTATE_SPEED;
  }

  private applySceneLayersAndModes(state: SolarAppState): void {
    if (!this.activeScene) return;

    this.solarPath.setVisible(state.showSolarPath);
    this.solarPath.setCardinalBadgesVisible(!state.interiorMode);
    this.activeScene.neighborsGroup.visible = state.showNeighbors;
    this.activeScene.streetLabelsGroup.visible = state.showStreets && !state.interiorMode;

    this.activeScene.applyFloorState?.(
      state.selectedFloor,
      state.interiorMode,
      state.showHighlight
    );
    this.activeScene.applyZoneState?.(state.selectedZone, state.showHighlight);
    this.activeScene.setRoofsHidden?.(state.hideRoofs);
    this.activeScene.setHighlightVisible?.(state.showHighlight && !state.interiorMode);
  }

  private computeRayTargetWorld(): THREE.Vector3 {
    if (!this.activeScene) {
      return new THREE.Vector3(0, 18, 0);
    }
    if (this.activeConfig.mode === 'floors' && this.state.selectedFloor > 0) {
      const targetY =
        MARIPA_GROUND_HEIGHT + (this.state.selectedFloor - 0.5) * MARIPA_FLOOR_HEIGHT;
      return this.activeScene.localToWorld(0, targetY, 0);
    }
    const [rx, ry, rz] = this.activeConfig.rayTargetLocal;
    return this.activeScene.localToWorld(rx, ry, rz);
  }

  private updateAtmosphereAndSun(): void {
    if (!this.activeScene) return;

    const { site } = this.activeConfig;
    const hourDec = this.state.minutes / 60;
    const pos = calcSolarPosition(
      this.state.dayOfYear,
      hourDec,
      site.lat,
      site.lon,
      site.tz
    );
    const sunTimes = calcSunriseSunset(this.state.dayOfYear, site);
    const sunDir = sunAnglesToVector(pos.azimuth, pos.elevation, 1).normalize();

    const rayTargetWorld = this.computeRayTargetWorld();
    this.solarPath.updateSunPosition(
      sunDir,
      pos.elevation,
      rayTargetWorld,
      this.state.interiorMode
    );

    // Dynamic Atmospheric Palette based on Solar Elevation
    const el = pos.elevation;
    let sunInt = 0;
    let hemiInt = 0.5;
    let nightFactor = 0;

    if (el <= -6) {
      // Deep Night
      _topCol.setHex(0x060b19);
      _horCol.setHex(0x131d36);
      _sunCol.setHex(0x7ca2d6);
      sunInt = 0.28;
      hemiInt = 0.26;
      nightFactor = 1.0;
    } else if (el <= 2) {
      // Twilight -> Sunrise / Sunset
      const t = (el + 6) / 8;
      _topCol.lerpColors(_tmpColA.setHex(0x0a1329), _tmpColB.setHex(0x2d4d85), t);
      _horCol.lerpColors(_tmpColA.setHex(0x28243d), _tmpColB.setHex(0xf08c55), t);
      _sunCol.lerpColors(_tmpColA.setHex(0x9cb4e0), _tmpColB.setHex(0xff8e42), t);
      sunInt = 0.25 + t * 1.15;
      hemiInt = 0.28 + t * 0.26;
      nightFactor = 1.0 - t;
    } else if (el <= 18) {
      // Golden Hour -> Morning / Afternoon
      const t = (el - 2) / 16;
      _topCol.lerpColors(_tmpColA.setHex(0x2d4d85), _tmpColB.setHex(0x2665be), t);
      _horCol.lerpColors(_tmpColA.setHex(0xf08c55), _tmpColB.setHex(0xbcdcf7), t);
      _sunCol.lerpColors(_tmpColA.setHex(0xffa654), _tmpColB.setHex(0xfff4de), t);
      sunInt = 1.4 + t * 1.15;
      hemiInt = 0.54 + t * 0.26;
      nightFactor = 0;
    } else {
      // Crisp High Daylight
      const t = Math.min(1, (el - 18) / 55);
      _topCol.lerpColors(_tmpColA.setHex(0x2665be), _tmpColB.setHex(0x1b56b0), t);
      _horCol.lerpColors(_tmpColA.setHex(0xbcdcf7), _tmpColB.setHex(0xcde5fa), t);
      _sunCol.lerpColors(_tmpColA.setHex(0xfff4de), _tmpColB.setHex(0xfffaf0), t);
      sunInt = 2.55 + t * 0.35;
      hemiInt = 0.8 + t * 0.08;
      nightFactor = 0;
    }

    this.skyDome.uniforms.uTopColor.value.copy(_topCol);
    this.skyDome.uniforms.uHorizonColor.value.copy(_horCol);
    this.skyDome.uniforms.uSunDir.value.copy(sunDir);
    this.skyDome.uniforms.uSunColor.value.copy(_sunCol);
    this.skyDome.uniforms.uNightFactor.value = nightFactor;
    this.fog.color.copy(_horCol);

    // Directional Sun / Moon Light
    if (el > 0.2) {
      const lightDist = this.activeConfig.mode === 'floors' ? 190 : 170;
      const lightPos = sunAnglesToVector(pos.azimuth, Math.max(1.5, el), lightDist);
      this.sunLight.position.copy(lightPos);
      this.sunLight.color.copy(_sunCol);
      this.sunLight.intensity = sunInt;
    } else {
      this.sunLight.position.set(-70, 120, 80);
      this.sunLight.color.setHex(0x88aad9);
      this.sunLight.intensity = 0.26;
    }

    // Shadow frustum focus
    if (this.state.interiorMode) {
      if (this.activeConfig.mode === 'floors' && this.state.selectedFloor > 0) {
        const floorY =
          MARIPA_GROUND_HEIGHT +
          (this.state.selectedFloor - 1) * MARIPA_FLOOR_HEIGHT +
          1.5;
        this.sunLight.target.position.set(0, floorY, 0);
      } else {
        const [rx, , rz] = this.activeConfig.rayTargetLocal;
        this.sunLight.target.position.copy(this.activeScene.localToWorld(rx, 1.5, rz));
      }
    } else {
      const [tx, ty, tz] = this.activeConfig.initialTarget;
      this.sunLight.target.position.set(tx, ty, tz);
    }

    const halfSpan = this.state.interiorMode
      ? this.activeConfig.shadowHalfSpanInterior
      : this.activeConfig.shadowHalfSpanExterior;

    if (this.sunLight.shadow.camera.right !== halfSpan) {
      this.sunLight.shadow.camera.left = -halfSpan;
      this.sunLight.shadow.camera.right = halfSpan;
      this.sunLight.shadow.camera.top = halfSpan;
      this.sunLight.shadow.camera.bottom = -halfSpan;
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }

    const isZones = this.activeConfig.mode === 'zones';
    this.hemiLight.intensity = this.state.interiorMode
      ? hemiInt * (isZones ? 0.62 : 0.52)
      : hemiInt;
    this.hemiLight.color.copy(_horCol).lerp(_whiteCol, 0.35);
    this.hemiLight.groundColor.setHex(
      nightFactor > 0.6 ? 0x1e2536 : isZones ? 0x5c644d : 0x6b6054
    );
    this.ambientFill.intensity = this.state.interiorMode
      ? (isZones ? 0.3 : 0.18) - nightFactor * (isZones ? 0.12 : 0.1)
      : 0.24 - nightFactor * 0.08;

    // Night window warm emissive glow on exterior glass
    const winGlow = nightFactor > 0.35 ? (nightFactor - 0.35) * (isZones ? 0.85 : 0.7) : 0;
    for (const mesh of this.activeScene.exteriorWindowMeshes) {
      const mat = mesh.material;
      if (
        mat instanceof THREE.MeshStandardMaterial ||
        mat instanceof THREE.MeshPhysicalMaterial
      ) {
        mat.emissive.setHex(0xffc978);
        mat.emissiveIntensity = winGlow;
      }
    }

    // Interior ceiling warm lamps
    let lampInt = 0;
    const lampsActive = this.state.interiorMode || (isZones && this.state.hideRoofs);
    if (lampsActive) {
      if (this.state.interiorLampsMode === 'on') {
        lampInt = 0.95;
      } else if (this.state.interiorLampsMode === 'auto') {
        const threshold = isZones ? 12 : 10;
        const daytimeFloor = isZones ? 0.28 : 0.08;
        lampInt = el < threshold ? Math.min(0.95, (threshold - el) / 14) : daytimeFloor;
      }
    }
    for (const pt of this.activeScene.interiorPointLights) {
      pt.intensity = lampInt;
    }

    // Facade Raycast Diagnostics
    const facadeDiag = this.activeScene.evaluateFacades(
      sunDir,
      el,
      this.state.selectedFloor
    );

    this.lastSunPos = pos;
    this.lastSunriseSunset = sunTimes;
    this.lastFacadeDiag = facadeDiag;
    this.renderer.shadowMap.needsUpdate = true;

    this.emitTelemetry();
  }

  private flyTo(
    targetPos: THREE.Vector3,
    targetLook: THREE.Vector3,
    durationMs = 700,
    onComplete: (() => void) | null = null
  ): void {
    this.camAnim = {
      startTime: performance.now(),
      duration: durationMs,
      fromPos: this.camera.position.clone(),
      toPos: targetPos.clone(),
      fromTarget: this.controls.target.clone(),
      toTarget: targetLook.clone(),
      onComplete,
    };
  }

  private updateInteriorWalk(dt: number): void {
    if (!this.state.interiorMode || this.camAnim) return;

    const moveSpeed = 3.2 * dt;
    this.camera.getWorldDirection(_walkForward);
    _walkForward.y = 0;
    if (_walkForward.lengthSq() < 1e-5) return;
    _walkForward.normalize();
    _walkRight.crossVectors(_walkForward, _yAxis).normalize();

    _walkDelta.set(0, 0, 0);
    if (this.keysPressed['KeyW'] || this.keysPressed['ArrowUp']) {
      _walkDelta.addScaledVector(_walkForward, moveSpeed);
    }
    if (this.keysPressed['KeyS'] || this.keysPressed['ArrowDown']) {
      _walkDelta.addScaledVector(_walkForward, -moveSpeed);
    }
    if (this.keysPressed['KeyD'] || this.keysPressed['ArrowRight']) {
      _walkDelta.addScaledVector(_walkRight, moveSpeed);
    }
    if (this.keysPressed['KeyA'] || this.keysPressed['ArrowLeft']) {
      _walkDelta.addScaledVector(_walkRight, -moveSpeed);
    }

    if (_walkDelta.lengthSq() > 0) {
      const nextWorld = this.camera.position.clone().add(_walkDelta);
      const rotRad = this.activeConfig.site.blockRotRad;
      const bounds = this.activeConfig.walkBounds;

      const localPt = nextWorld.clone().applyAxisAngle(_yAxis, -rotRad);
      localPt.x = THREE.MathUtils.clamp(localPt.x, bounds.minX, bounds.maxX);
      localPt.z = THREE.MathUtils.clamp(localPt.z, bounds.minZ, bounds.maxZ);

      const clampedWorld = localPt.applyAxisAngle(_yAxis, rotRad);
      const actualDelta = clampedWorld.sub(this.camera.position);
      this.camera.position.add(actualDelta);
      this.controls.target.add(actualDelta);
    }
  }

  private computeCompassHeadingDeg(): number {
    this.camera.getWorldDirection(_camFwd);
    const hLen = Math.hypot(_camFwd.x, _camFwd.z);
    let headingRad: number;
    if (hLen < 0.05) {
      // Near pure top-down: use camera up vector to determine North orientation
      _camUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
      headingRad = Math.atan2(_camUp.x, -_camUp.z);
    } else {
      headingRad = Math.atan2(_camFwd.x, -_camFwd.z);
    }
    return (THREE.MathUtils.radToDeg(headingRad) + 360) % 360;
  }

  private emitCompass(force: boolean): void {
    const headingDeg = this.computeCompassHeadingDeg();
    if (!force && Math.abs(headingDeg - this.lastCompassHeadingDeg) < 0.05) {
      return;
    }
    this.lastCompassHeadingDeg = headingDeg;
    this.callbacks.onCompass?.(headingDeg, headingToCardinal(headingDeg));
  }

  private emitTelemetry(): void {
    const headingDeg = this.computeCompassHeadingDeg();
    this.lastCompassHeadingDeg = headingDeg;

    this.callbacks.onTelemetry({
      sunPos: this.lastSunPos,
      sunriseSunset: this.lastSunriseSunset,
      facadeDiag: this.lastFacadeDiag,
      compassHeadingDeg: headingDeg,
      compassCardinal: headingToCardinal(headingDeg),
    });
  }

  private animate = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(0.05, Math.max(0, (now - this.prevTime) / 1000));
    this.prevTime = now;

    // Animated time-of-day playback (1x = 24 simulated minutes/sec)
    if (this.state.playing) {
      const nextMinutes = (((this.state.minutes + dt * 24 * this.state.speed) % 1440) + 1440) % 1440;
      this.state.minutes = nextMinutes;
      this.updateAtmosphereAndSun();
      this.callbacks.onTimeTick(nextMinutes);
    }

    // Smooth camera fly-to transition
    if (this.camAnim) {
      const tRaw = (now - this.camAnim.startTime) / this.camAnim.duration;
      const t = Math.min(1, Math.max(0, tRaw));
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.camAnim.fromPos, this.camAnim.toPos, ease);
      this.controls.target.lerpVectors(
        this.camAnim.fromTarget,
        this.camAnim.toTarget,
        ease
      );
      if (t >= 1) {
        const cb = this.camAnim.onComplete;
        this.camAnim = null;
        if (cb) cb();
      }
    }

    this.updateInteriorWalk(dt);
    this.controls.update();
    this.emitCompass(false);
    this.renderer.render(this.scene, this.camera);
  };
}
