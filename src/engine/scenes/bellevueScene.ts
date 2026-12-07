import * as THREE from 'three';
import { BELLEVUE_CONFIG } from '../../config/properties';
import type {
  CameraTargetPair,
  FacadeDiagnostic,
  PropertySceneHandle,
} from '../../types/solar';
import {
  makeColonialTileTex,
  makeFlagstoneTex,
  makeSocietyCourtTex,
  makeSolarPanelTex,
  makeStoneWallTex,
  makeStreetLabelSprite,
  makeWoodFloorTex,
} from '../textures';

interface WallOpening {
  a: number;
  b: number;
  y0: number;
  y1: number;
  glass?: boolean;
}

interface NeighborHouseConfig {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  roofH?: number;
  wallColor?: number;
  roofMat?: THREE.Material;
  ridgeAxis?: 'x' | 'z';
  rotY?: number;
  flatRoof?: boolean;
}

interface FacadeSpec {
  id: string;
  localNormal: THREE.Vector3;
  cx: number;
  cz: number;
  axis: 'x' | 'z';
  span: number;
}

interface ZoneBounds {
  x: number;
  z: number;
  w: number;
  d: number;
}

const SITE = BELLEVUE_CONFIG.site;

const LOT = {
  width: 22.0, // E-W: x in [-11, +11]
  depth: 45.5, // N-S: z in [-23, +22.5]
  houseCenterX: -1.0,
  houseCenterZ: -6.8,
  houseW: 13.2,
  houseD: 9.4,
  houseH: 3.1,
} as const;

const ZONE_BOUNDS: Record<string, ZoneBounds> = {
  all: { x: 0, z: -0.25, w: 22.6, d: 46.1 },
  casa: { x: -1.0, z: -6.8, w: 17.6, d: 11.6 },
  edicula: { x: -1.5, z: -17.5, w: 18.0, d: 9.8 },
  quadra: { x: -2.0, z: 5.5, w: 18.2, d: 10.6 },
  garagem: { x: -2.5, z: 16.6, w: 16.5, d: 11.2 },
};

const ZONE_CAM_META: Record<
  string,
  { pos: [number, number, number]; look: [number, number, number] }
> = {
  all: { pos: [-28, 38, 48], look: [1, 2.5, -3] },
  casa: { pos: [-13, 13, 9], look: [-1, 3.2, -6.8] },
  edicula: { pos: [-16, 14, -29], look: [-1.5, 2.5, -16.5] },
  quadra: { pos: [-18, 14, 18], look: [-1.5, 1.0, 6.0] },
  garagem: { pos: [11, 12, 30], look: [-4.5, 2.2, 16.0] },
};

export function buildBellevueScene(): PropertySceneHandle {
  // =========================================================================
  // 1. SCENE GROUPS, TERRAIN, HILLS & GEOMETRY HELPERS
  // =========================================================================
  const rootGroup = new THREE.Group();

  const blockGroup = new THREE.Group();
  blockGroup.rotation.y = SITE.blockRotRad;
  rootGroup.add(blockGroup);

  // Base Terrain Plane (lush Vila Castela green ground — lighter natural tone)
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x567848,
    roughness: 0.95,
    metalness: 0.0,
  });
  const groundMesh = new THREE.Mesh(new THREE.CircleGeometry(480, 64), groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = -0.05;
  groundMesh.receiveShadow = true;
  rootGroup.add(groundMesh);

  // Subtle Distant Nova Lima / Vila Castela Hills
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x4c6e44, roughness: 0.97 });
  const hillsData: Array<[number, number, number, number]> = [
    [-140, -195, 110, 38],
    [20, -220, 145, 52],
    [175, -185, 120, 44],
    [-210, -40, 95, 30],
    [220, -20, 105, 34],
  ];
  hillsData.forEach(([hx, hz, hr, hh]) => {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 7), hillMat);
    hill.position.set(hx, hh * 0.42 - 2, hz);
    hill.scale.set(1.4, 1, 0.9);
    rootGroup.add(hill);
  });

  const urbanGroup = new THREE.Group();
  blockGroup.add(urbanGroup);

  function addBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    cast = true,
    receive = true
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
    return mesh;
  }

  // Authentic 4-slope Hipped Roof ("Telhado 4 Águas") with overhanging eaves & ridge cap
  function addHippedRoof(
    parent: THREE.Object3D,
    w: number,
    d: number,
    h: number,
    x: number,
    y: number,
    z: number,
    roofMat: THREE.Material,
    fasciaMat: THREE.Material,
    ridgeAxis: 'x' | 'z' = 'x',
    addOccluderList: THREE.Object3D[] | null = null
  ): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, y, z);

    // Eave fascia board (sits cleanly above interior ceiling slab)
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), fasciaMat);
    fascia.position.y = 0.16;
    fascia.castShadow = true;
    fascia.receiveShadow = true;
    g.add(fascia);

    const hw = w / 2;
    const hd = d / 2;
    let rx = 0;
    let rz = 0;
    if (ridgeAxis === 'x' && w > d) rx = Math.max(0, (w - d) * 0.5);
    else if (ridgeAxis === 'z' && d > w) rz = Math.max(0, (d - w) * 0.5);
    else if (w > d) rx = (w - d) * 0.5;
    else rz = (d - w) * 0.5;

    type Pt3 = [number, number, number];
    const p0: Pt3 = [-hw, 0.14, -hd];
    const p1: Pt3 = [hw, 0.14, -hd];
    const p2: Pt3 = [hw, 0.14, hd];
    const p3: Pt3 = [-hw, 0.14, hd];
    const r0: Pt3 = [-rx, h, -rz];
    const r1: Pt3 = [rx, h, rz];

    const positions: number[] = [];
    const uvs: number[] = [];
    function pushTri(a: Pt3, b: Pt3, c: Pt3): void {
      positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      uvs.push(
        a[0] * 0.18,
        a[2] * 0.18,
        b[0] * 0.18,
        b[2] * 0.18,
        c[0] * 0.18,
        c[2] * 0.18
      );
    }
    function pushQuad(a: Pt3, b: Pt3, c: Pt3, dPt: Pt3): void {
      pushTri(a, b, c);
      pushTri(a, c, dPt);
    }

    if (rx >= rz) {
      // Ridge runs East-West (X): r0 = West, r1 = East
      pushQuad(p0, r0, r1, p1); // North slope
      pushQuad(p2, r1, r0, p3); // South slope
      pushTri(p3, r0, p0); // West hip
      pushTri(p1, r1, p2); // East hip
    } else {
      // Ridge runs North-South (Z): r0 = North, r1 = South
      pushQuad(p0, p3, r1, r0); // West slope
      pushQuad(p1, r0, r1, p2); // East slope
      pushTri(p0, r0, p1); // North hip
      pushTri(p2, r1, p3); // South hip
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();

    const roofMesh = new THREE.Mesh(geo, roofMat);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    g.add(roofMesh);
    if (addOccluderList) addOccluderList.push(roofMesh);

    // Ridge cap beam
    const ridgeLen = Math.hypot(r1[0] - r0[0], r1[2] - r0[2]) + 0.3;
    const ridgeCap = new THREE.Mesh(
      new THREE.BoxGeometry(
        rx >= rz ? ridgeLen : 0.28,
        0.18,
        rx >= rz ? 0.28 : ridgeLen
      ),
      fasciaMat
    );
    ridgeCap.position.set(0, h + 0.04, 0);
    g.add(ridgeCap);

    parent.add(g);
    return g;
  }

  // Shared Materials
  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.92 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xc8c2b7, roughness: 0.88 });
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x5d8b46, roughness: 0.93 });
  const lawnBrightMat = new THREE.MeshStandardMaterial({ color: 0x699850, roughness: 0.92 });
  const patioStoneMat = new THREE.MeshStandardMaterial({
    map: makeFlagstoneTex('#cfc6b8', '#bab0a0'),
    roughness: 0.86,
  });
  const whiteWallMat = new THREE.MeshStandardMaterial({ color: 0xebe8e1, roughness: 0.82 });
  const creamWallMat = new THREE.MeshStandardMaterial({ color: 0xe3dacb, roughness: 0.8 });
  const stoneWallMat = new THREE.MeshStandardMaterial({
    map: makeStoneWallTex(),
    roughness: 0.92,
  });
  const redWallMat = new THREE.MeshStandardMaterial({ color: 0x99261b, roughness: 0.78 });
  const yellowWallMat = new THREE.MeshStandardMaterial({ color: 0xc99316, roughness: 0.8 });
  const greenDoorMat = new THREE.MeshStandardMaterial({ color: 0x56842c, roughness: 0.78 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.8 });
  const mediumWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.82 });
  const metalWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.42,
    metalness: 0.35,
  });
  const silverMetalMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.3,
    metalness: 0.65,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.55,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x263f59,
    roughness: 0.15,
    metalness: 0.7,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const colonialRoofMat = new THREE.MeshStandardMaterial({
    map: makeColonialTileTex('#d5a770', '#ba8249', '#6d4726'),
    roughness: 0.86,
  });
  const terracottaRoofMat = new THREE.MeshStandardMaterial({
    map: makeColonialTileTex('#b85b3f', '#9c452b', '#5c2415'),
    roughness: 0.86,
  });
  const solarThermalMat = new THREE.MeshStandardMaterial({
    map: makeSolarPanelTex(false),
    roughness: 0.25,
    metalness: 0.45,
  });
  const solarPVMat = new THREE.MeshStandardMaterial({
    map: makeSolarPanelTex(true),
    roughness: 0.25,
    metalness: 0.5,
  });
  const poolTurquoiseMat = new THREE.MeshStandardMaterial({
    color: 0x2ca5a0,
    roughness: 0.14,
    metalness: 0.15,
  });
  const poolCyanMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.14,
    metalness: 0.15,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 });
  const yellowStripeMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.8 });

  // =========================================================================
  // 2. STREETS & VEGETATION (Rua Bellevue + Diagonal West Cross Street)
  // =========================================================================
  addBox(urbanGroup, 190, 0.08, 9.2, 5, 0.04, 27.2, asphaltMat, false, true);
  addBox(urbanGroup, 190, 0.17, 1.8, 5, 0.085, 22.1, sidewalkMat, false, true);
  addBox(urbanGroup, 190, 0.17, 2.0, 5, 0.085, 32.6, sidewalkMat, false, true);
  for (let x = -65; x <= 75; x += 8) {
    addBox(urbanGroup, 3.6, 0.02, 0.16, x, 0.092, 27.2, stripeMat, false, false);
  }
  addBox(urbanGroup, 1.8, 0.024, 8.8, 2.5, 0.106, 27.2, yellowStripeMat, false, false);

  // Diagonal Cross Street on the West (Rua San Marino) — offset -5mm below Rua Bellevue
  const crossRoad = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.08, 92), asphaltMat);
  crossRoad.position.set(-44.5, 0.035, -10);
  crossRoad.rotation.y = THREE.MathUtils.degToRad(-24);
  crossRoad.receiveShadow = true;
  urbanGroup.add(crossRoad);

  // Trees & Palm Trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.95 });
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6b5c4d, roughness: 0.92 });
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0x2e5e25, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0x3e752f, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0x538c34, roughness: 0.88 }),
  ];
  const palmLeafMat = new THREE.MeshStandardMaterial({
    color: 0x2f6327,
    roughness: 0.82,
    side: THREE.DoubleSide,
  });

  const treeGroup = new THREE.Group();
  blockGroup.add(treeGroup);
  const neighborOccluderMeshes: THREE.Object3D[] = [];

  function addTree(x: number, z: number, scale = 1.0, bright = false): void {
    const g = new THREE.Group();
    g.position.set(x, 0.15, z);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 2.2 * scale, 6),
      trunkMat
    );
    trunk.position.y = 1.1 * scale;
    trunk.castShadow = true;
    g.add(trunk);

    const mat = bright
      ? leafMats[2]
      : leafMats[Math.abs(Math.round(x * 7 + z * 13)) % leafMats.length];
    const offsets: Array<[number, number, number, number]> = [
      [0, 3.0, 0, 1.8],
      [0.9, 2.6, 0.5, 1.3],
      [-0.9, 2.7, -0.4, 1.35],
      [0.1, 3.6, -0.3, 1.15],
    ];
    offsets.forEach(([ox, oy, oz, r]) => {
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(r * scale, 1), mat);
      crown.position.set(ox * scale, oy * scale, oz * scale);
      crown.scale.y = 0.82;
      crown.castShadow = true;
      crown.receiveShadow = true;
      g.add(crown);
    });
    treeGroup.add(g);
  }

  function addPalmTree(
    x: number,
    z: number,
    height = 9.5,
    scale = 1.0,
    occluder = false
  ): void {
    const g = new THREE.Group();
    g.position.set(x, 0.15, z);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2 * scale, 0.34 * scale, height, 8),
      palmTrunkMat
    );
    trunk.position.y = height / 2;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    g.add(trunk);

    const crownY = height - 0.2;
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2 + x * 0.3;
      const frondGroup = new THREE.Group();
      frondGroup.position.set(0, crownY, 0);
      frondGroup.rotation.y = angle;
      const frond = new THREE.Mesh(
        new THREE.BoxGeometry(0.65 * scale, 0.1, 4.2 * scale),
        palmLeafMat
      );
      frond.position.set(0, 0.2, 2.0 * scale);
      frond.rotation.x = 0.28 + (i % 2) * 0.14;
      frond.castShadow = true;
      frondGroup.add(frond);
      if (occluder) neighborOccluderMeshes.push(frond);
      g.add(frondGroup);
    }
    treeGroup.add(g);
  }

  function addCar(
    parent: THREE.Object3D,
    x: number,
    z: number,
    rotY = 0,
    colorHex = 0xd1d5db
  ): void {
    const g = new THREE.Group();
    g.position.set(x, 0.18, z);
    g.rotation.y = rotY;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.32,
      metalness: 0.55,
    });
    addBox(g, 1.85, 0.65, 4.1, 0, 0.52, 0, bodyMat);
    addBox(g, 1.62, 0.55, 2.1, 0, 1.05, -0.15, glassMat);
    parent.add(g);
  }

  // =========================================================================
  // 3. TARGET PROPERTY: RUA BELLEVUE
  // =========================================================================
  const targetGroup = new THREE.Group();
  blockGroup.add(targetGroup);

  const zoneGroups = {
    casa: new THREE.Group(),
    edicula: new THREE.Group(),
    quadra: new THREE.Group(),
    garagem: new THREE.Group(),
  };
  Object.values(zoneGroups).forEach((zg) => targetGroup.add(zg));

  // Lot Ground Base (Front & middle lush lawn + rear stone patio — ends cleanly behind front wall z=22.35)
  addBox(targetGroup, LOT.width, 0.19, 45.35, 0, 0.095, -0.325, lawnMat, false, true);
  // Stone patio around Main House, Edícula & East corridor
  addBox(targetGroup, 20.6, 0.22, 18.8, -0.2, 0.11, -11.4, patioStoneMat, false, true);
  // Flagstone driveway at SW gate -> Garage
  addBox(zoneGroups.garagem, 7.6, 0.22, 6.4, -6.4, 0.11, 19.2, patioStoneMat, false, true);

  // Perimeter Walls of Target Lot
  addBox(targetGroup, 0.32, 2.7, LOT.depth, -11.0, 1.35, -0.25, whiteWallMat);
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(22.2, 3.0, 0.34), whiteWallMat);
  rearWall.position.set(0, 1.5, -22.9);
  rearWall.rotation.y = THREE.MathUtils.degToRad(-3.5);
  rearWall.castShadow = true;
  rearWall.receiveShadow = true;
  targetGroup.add(rearWall);
  // East rustic stone retaining wall
  addBox(targetGroup, 0.45, 2.3, 21.0, 9.8, 1.15, -10.5, stoneWallMat);
  // East tall outer boundary white wall
  addBox(targetGroup, 0.34, 3.4, LOT.depth, 11.1, 1.7, -0.25, whiteWallMat);
  // South street-front wall along Rua Bellevue
  addBox(targetGroup, 2.6, 2.4, 0.32, -9.8, 1.2, 22.4, whiteWallMat);
  addBox(targetGroup, 15.2, 2.4, 0.32, 3.4, 1.2, 22.4, whiteWallMat);
  // Dark metal driveway gate
  addBox(zoneGroups.garagem, 4.1, 2.1, 0.12, -6.4, 1.05, 22.4, darkMetalMat);

  // =========================================================================
  // 4. INTERIOR MATERIALS, FURNITURE HELPERS & WALKABLE FLOOR PLANS
  // =========================================================================
  const intWallMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.88 });
  const intCeilingMat = new THREE.MeshStandardMaterial({ color: 0xf8f9fb, roughness: 0.92 });
  const woodFloorMat = new THREE.MeshStandardMaterial({
    map: makeWoodFloorTex(),
    roughness: 0.62,
  });
  const porcelainFloorMat = new THREE.MeshStandardMaterial({
    map: makeFlagstoneTex('#e9e4dc', '#dfd9cf'),
    roughness: 0.45,
  });
  const bathTileMat = new THREE.MeshStandardMaterial({
    map: makeFlagstoneTex('#dce3e8', '#cfd8df'),
    roughness: 0.38,
  });
  const intGlassMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0xd9d3c7, roughness: 0.9 });
  const greenChairMat = new THREE.MeshStandardMaterial({ color: 0x2f8f3b, roughness: 0.85 });
  const bedSheetBlueMat = new THREE.MeshStandardMaterial({ color: 0x7da7d9, roughness: 0.85 });
  const bedSheetOliveMat = new THREE.MeshStandardMaterial({ color: 0x6f7356, roughness: 0.86 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
  const wardrobeMat = new THREE.MeshStandardMaterial({ color: 0xe7e1d6, roughness: 0.72 });
  const graniteMat = new THREE.MeshStandardMaterial({
    color: 0x2a2d32,
    roughness: 0.32,
    metalness: 0.25,
  });
  const lampFixtureMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e7,
    emissive: 0xffe4a8,
    emissiveIntensity: 0.4,
    roughness: 0.4,
  });

  const interiorPointLights: THREE.PointLight[] = [];
  const roofToggleGroups: THREE.Group[] = [];

  function addCeilingLight(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    distance = 8.5
  ): void {
    const fixture = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.06, 14),
      lampFixtureMat
    );
    fixture.position.set(x, y, z);
    parent.add(fixture);
    // decay = 0 for visual parity with Three.js r147
    const pt = new THREE.PointLight(0xffe7bd, 0, distance, 0);
    pt.position.set(x, y - 0.18, z);
    parent.add(pt);
    interiorPointLights.push(pt);
  }

  // Hollow wall builders with real window & doorway cutouts (zero coplanar overlap)
  function addWallWithOpeningsX(
    parent: THREE.Object3D,
    yBase: number,
    wallH: number,
    zPos: number,
    xStart: number,
    xEnd: number,
    openings: WallOpening[],
    thick: number,
    isExt: false | 'north' | 'south'
  ): void {
    const sorted = [...openings].sort((a, b) => a.a - b.a);
    const effH = isExt ? wallH : wallH - 0.008;
    let cursor = xStart;
    const pushSeg = (xa: number, xb: number, y0: number, y1: number): void => {
      const len = xb - xa;
      const h = y1 - y0;
      if (len <= 0.02 || h <= 0.02) return;
      const cx = (xa + xb) / 2;
      const cy = yBase + (y0 + y1) / 2;
      if (isExt) {
        const halfT = thick / 2;
        const outSign = isExt === 'north' ? -1 : 1;
        addBox(parent, len, h, halfT, cx, cy, zPos + (outSign * halfT) / 2, redWallMat, true, true);
        // Inner white lining slightly inset so it never z-fights at exterior corners
        const inInset = Math.min(0.098, len * 0.2);
        const inXa = xa + (xa === xStart ? inInset : 0);
        const inXb = xb - (xb === xEnd ? inInset : 0);
        const inLen = inXb - inXa;
        if (inLen > 0.02) {
          addBox(
            parent,
            inLen,
            h - 0.003,
            halfT - 0.004,
            (inXa + inXb) / 2,
            cy - 0.0015,
            zPos - (outSign * (halfT - 0.002)) / 2,
            intWallMat,
            true,
            true
          );
        }
      } else {
        addBox(parent, len, h, thick, cx, cy, zPos, intWallMat, true, true);
      }
    };
    for (const op of sorted) {
      if (op.a > cursor) pushSeg(cursor, op.a, 0, effH);
      if (op.y0 > 0) pushSeg(op.a, op.b, 0, op.y0);
      if (op.y1 < effH) pushSeg(op.a, op.b, op.y1, effH);
      if (op.glass) {
        const w = op.b - op.a;
        const h = op.y1 - op.y0;
        const cx = (op.a + op.b) / 2;
        const cy = yBase + (op.y0 + op.y1) / 2;
        addBox(parent, w, 0.06, thick + 0.02, cx, yBase + op.y0 + 0.03, zPos, darkWoodMat, false, false);
        addBox(parent, w, 0.06, thick + 0.02, cx, yBase + op.y1 - 0.03, zPos, darkWoodMat, false, false);
        const vH = Math.max(0.02, h - 0.124);
        addBox(parent, 0.06, vH, thick + 0.016, op.a + 0.03, cy, zPos, darkWoodMat, false, false);
        addBox(parent, 0.06, vH, thick + 0.016, op.b - 0.03, cy, zPos, darkWoodMat, false, false);
        addBox(parent, w - 0.12, vH, 0.03, cx, cy, zPos, intGlassMat, false, false);
      }
      cursor = op.b;
    }
    if (cursor < xEnd) pushSeg(cursor, xEnd, 0, effH);
  }

  function addWallWithOpeningsZ(
    parent: THREE.Object3D,
    yBase: number,
    wallH: number,
    xPos: number,
    zStart: number,
    zEnd: number,
    openings: WallOpening[],
    thick: number,
    isExt: false | 'west' | 'east'
  ): void {
    const sorted = [...openings].sort((a, b) => a.a - b.a);
    const effH = isExt ? wallH - 0.004 : wallH - 0.014;
    let cursor = zStart;
    const pushSeg = (za: number, zb: number, y0: number, y1: number): void => {
      const len = zb - za;
      const h = y1 - y0;
      if (len <= 0.02 || h <= 0.02) return;
      const cz = (za + zb) / 2;
      const cy = yBase + (y0 + y1) / 2;
      if (isExt) {
        const halfT = thick / 2;
        const outSign = isExt === 'west' ? -1 : 1;
        addBox(parent, halfT, h, len, xPos + (outSign * halfT) / 2, cy, cz, redWallMat, true, true);
        addBox(
          parent,
          halfT - 0.004,
          h - 0.003,
          len,
          xPos - (outSign * (halfT - 0.002)) / 2,
          cy - 0.0015,
          cz,
          intWallMat,
          true,
          true
        );
      } else {
        addBox(parent, thick, h, len, xPos, cy, cz, intWallMat, true, true);
      }
    };
    for (const op of sorted) {
      if (op.a > cursor) pushSeg(cursor, op.a, 0, effH);
      if (op.y0 > 0) pushSeg(op.a, op.b, 0, op.y0);
      if (op.y1 < effH) pushSeg(op.a, op.b, op.y1, effH);
      if (op.glass) {
        const w = op.b - op.a;
        const h = op.y1 - op.y0;
        const cz = (op.a + op.b) / 2;
        const cy = yBase + (op.y0 + op.y1) / 2;
        addBox(parent, thick + 0.02, 0.06, w, xPos, yBase + op.y0 + 0.03, cz, darkWoodMat, false, false);
        addBox(parent, thick + 0.02, 0.06, w, xPos, yBase + op.y1 - 0.03, cz, darkWoodMat, false, false);
        const vH = Math.max(0.02, h - 0.124);
        addBox(parent, thick + 0.016, vH, 0.06, xPos, cy, op.a + 0.03, darkWoodMat, false, false);
        addBox(parent, thick + 0.016, vH, 0.06, xPos, cy, op.b - 0.03, darkWoodMat, false, false);
        addBox(parent, 0.03, vH, w - 0.12, xPos, cy, cz, intGlassMat, false, false);
      }
      cursor = op.b;
    }
    if (cursor < zEnd) pushSeg(cursor, zEnd, 0, effH);
  }

  function addBed(
    parent: THREE.Object3D,
    x: number,
    yBase: number,
    z: number,
    w: number,
    d: number,
    rotY: number,
    sheetMat: THREE.Material
  ): void {
    const g = new THREE.Group();
    g.position.set(x, yBase, z);
    g.rotation.y = rotY;
    addBox(g, w, 0.28, d, 0, 0.18, 0, darkWoodMat);
    addBox(g, w - 0.08, 0.24, d - 0.08, 0, 0.44, 0, sheetMat);
    addBox(g, w, 0.95, 0.1, 0, 0.52, -d / 2 + 0.05, darkWoodMat);
    if (w > 1.3) {
      addBox(g, w * 0.4, 0.14, 0.36, -w * 0.23, 0.62, -d / 2 + 0.34, pillowMat);
      addBox(g, w * 0.4, 0.14, 0.36, w * 0.23, 0.62, -d / 2 + 0.34, pillowMat);
    } else {
      addBox(g, w * 0.68, 0.14, 0.36, 0, 0.62, -d / 2 + 0.34, pillowMat);
    }
    parent.add(g);
  }

  // --- ZONE 1: CASA PRINCIPAL (13,20 m x 9,40 m) ---
  const casaG = zoneGroups.casa;
  const hX = LOT.houseCenterX;
  const hZ = LOT.houseCenterZ;
  const hW = LOT.houseW;
  const hD = LOT.houseD;
  const hH = LOT.houseH;
  const px0 = hX - hW / 2; // -7.60
  const pz0 = hZ - hD / 2; // -11.50
  const yFloor = 0.24;
  const mx = (cm: number): number => px0 + cm / 100;
  const mz = (cm: number): number => pz0 + cm / 100;

  // Room Floors — strictly non-overlapping rectangles fitted to the Revit plan (1320 x 940 cm)
  addBox(casaG, 4.25, 0.08, 3.45, mx(230), yFloor - 0.02, mz(190), woodFloorMat, false, true); // Suíte main (x=18..442, z=18..363)
  addBox(casaG, 0.7, 0.08, 0.72, mx(53), yFloor - 0.02, mz(400), woodFloorMat, false, true); // Suíte SW recess (x=18..88, z=364..436)
  addBox(casaG, 4.3, 0.08, 3.45, mx(670), yFloor - 0.02, mz(190), woodFloorMat, false, true); // Quarto Pedro (x=455..885, z=18..363)
  addBox(casaG, 4.02, 0.08, 2.84, mx(1100), yFloor - 0.02, mz(160), woodFloorMat, false, true); // Quarto Mariana (x=899..1301, z=18..302)
  addBox(casaG, 0.94, 0.08, 0.62, mx(947), yFloor - 0.02, mz(334), woodFloorMat, false, true); // Hall Q. Mariana (x=900..994, z=303..365)
  addBox(casaG, 1.62, 0.08, 3.6, mx(198), yFloor - 0.02, mz(552), bathTileMat, false, true); // Banho Suíte (x=117..279, z=372..732)
  addBox(casaG, 3.0, 0.08, 1.04, mx(1152), yFloor - 0.02, mz(362), bathTileMat, false, true); // Banheiro Social upper (x=1002..1302, z=310..414)
  addBox(casaG, 2.0, 0.08, 0.62, mx(1102), yFloor - 0.02, mz(446), bathTileMat, false, true); // Banheiro Social lower (x=1002..1202, z=415..477)
  addBox(casaG, 7.1, 0.08, 1.08, mx(640), yFloor - 0.02, mz(422), porcelainFloorMat, false, true); // Corredor + Hall Suíte (x=285..995, z=368..476)
  addBox(casaG, 6.46, 0.08, 2.55, mx(608), yFloor - 0.02, mz(606), porcelainFloorMat, false, true); // Sala upper (x=285..931, z=479..734)
  addBox(casaG, 7.15, 0.08, 1.9, mx(574), yFloor - 0.02, mz(830), porcelainFloorMat, false, true); // Sala lower (x=217..932, z=735..925)
  addBox(casaG, 2.66, 0.08, 2.52, mx(1070), yFloor - 0.02, mz(605), porcelainFloorMat, false, true); // Cozinha (x=937..1203, z=479..731)
  addBox(casaG, 1.68, 0.08, 1.92, mx(1022), yFloor - 0.02, mz(829), porcelainFloorMat, false, true); // Hall Cozinha (x=938..1106, z=733..925)

  // Exterior Walls of Casa Principal (Red outside, White inside — trimmed cleanly at corners)
  // North facade (z = 10, x = 0..1320)
  addWallWithOpeningsX(
    casaG,
    yFloor,
    hH,
    mz(10),
    mx(0),
    mx(1320),
    [
      { a: mx(137), b: mx(325), y0: 0.95, y1: 2.25, glass: true }, // Janela Suíte
      { a: mx(574), b: mx(763), y0: 0.95, y1: 2.25, glass: true }, // Janela Quarto Pedro
      { a: mx(1007), b: mx(1195), y0: 0.95, y1: 2.25, glass: true }, // Janela Quarto Mariana
    ],
    0.2,
    'north'
  );

  // West facade (stepped: Suíte -> Banho Suíte -> Sala; Z-walls stop cleanly at X-wall faces)
  addWallWithOpeningsZ(casaG, yFloor, hH, mx(10), mz(20.5), mz(429.5), [], 0.2, 'west');
  addWallWithOpeningsX(casaG, yFloor, hH, mz(440), mx(0), mx(120), [], 0.2, 'south');
  addWallWithOpeningsZ(casaG, yFloor, hH, mx(110), mz(450.5), mz(724.5), [], 0.2, 'west');
  addWallWithOpeningsX(casaG, yFloor, hH, mz(735), mx(100), mx(220), [], 0.2, 'south');
  addWallWithOpeningsZ(
    casaG,
    yFloor,
    hH,
    mx(210),
    mz(745.5),
    mz(919.5),
    [{ a: mz(781), b: mz(885), y0: 0.9, y1: 2.25, glass: true }], // Janela lateral Sala
    0.2,
    'west'
  );

  // South facade (local +Z, facing Quadra / Rua Bellevue: x = 200..1120)
  addWallWithOpeningsX(
    casaG,
    yFloor,
    hH,
    mz(930),
    mx(200),
    mx(1120),
    [{ a: mx(523), b: mx(711), y0: 0.04, y1: 2.3, glass: true }], // Porta de correr Sala -> Varanda/Quadra
    0.2,
    'south'
  );

  // East facade (stepped: Quarto Mariana + Banheiro -> Cozinha -> Hall Cozinha)
  addWallWithOpeningsZ(casaG, yFloor, hH, mx(1310), mz(20.5), mz(409.5), [], 0.2, 'east');
  addWallWithOpeningsX(casaG, yFloor, hH, mz(420), mx(1200), mx(1320), [], 0.2, 'south');
  addWallWithOpeningsZ(
    casaG,
    yFloor,
    hH,
    mx(1210),
    mz(430.5),
    mz(724.5),
    [{ a: mz(505), b: mz(708), y0: 1.05, y1: 2.2, glass: true }], // Janelão Cozinha
    0.2,
    'east'
  );
  addWallWithOpeningsX(casaG, yFloor, hH, mz(735), mx(1100), mx(1220), [], 0.2, 'south');
  addWallWithOpeningsZ(
    casaG,
    yFloor,
    hH,
    mx(1110),
    mz(745.5),
    mz(919.5),
    [{ a: mz(752), b: mz(850), y0: 0.0, y1: 2.15 }], // Porta externa Cozinha -> Varanda Leste
    0.2,
    'east'
  );

  // Interior Partitions of Casa Principal (trimmed 0.5cm from perpendicular faces -> zero z-fighting)
  // Suíte / Quarto Pedro divider (extends to z=470, with Suíte entry door at z=385..465)
  addWallWithOpeningsZ(
    casaG,
    yFloor,
    hH,
    mx(447.5),
    mz(20.5),
    mz(470),
    [{ a: mz(385), b: mz(465), y0: 0, y1: 2.15 }], // Porta da Suíte
    0.15,
    false
  );
  // Quarto Pedro / Quarto Mariana divider
  addWallWithOpeningsZ(casaG, yFloor, hH, mx(892.5), mz(20.5), mz(358.5), [], 0.15, false);

  // Suíte / Banho Suíte upper corner walls
  addWallWithOpeningsZ(casaG, yFloor, hH, mx(90), mz(372.5), mz(429.5), [], 0.12, false);
  addWallWithOpeningsX(casaG, yFloor, hH, mz(366), mx(84), mx(300), [], 0.12, false);
  addWallWithOpeningsX(casaG, yFloor, hH, mz(366), mx(384), mx(439.5), [], 0.12, false);

  // Banho Suíte right wall (doorway at z=385..465, solid below along Sala)
  addWallWithOpeningsZ(
    casaG,
    yFloor,
    hH,
    mx(282),
    mz(372.5),
    mz(727),
    [{ a: mz(385), b: mz(465), y0: 0, y1: 2.15 }], // Porta Banho Suíte
    0.14,
    false
  );
  // Banho Suíte bottom interior wall segment (x=220.5..289)
  addWallWithOpeningsX(casaG, yFloor, hH, mz(735), mx(220.5), mx(289), [], 0.15, false);

  // Quarto Pedro / Corredor horizontal wall (door at left x=460..538)
  addWallWithOpeningsX(
    casaG,
    yFloor,
    hH,
    mz(366),
    mx(455.5),
    mx(990.5),
    [
      { a: mx(460), b: mx(538), y0: 0, y1: 2.15 }, // Porta Quarto Pedro
      { a: mx(908), b: mx(988), y0: 0, y1: 2.15 }, // Porta Quarto Mariana
    ],
    0.14,
    false
  );
  addWallWithOpeningsX(casaG, yFloor, hH, mz(306), mx(994), mx(1299.5), [], 0.15, false);

  // Banheiro Social (4 m²): lavabo entry at x=998 + inner divider at x=1104
  addWallWithOpeningsZ(
    casaG,
    yFloor,
    hH,
    mx(998),
    mz(314),
    mz(470),
    [{ a: mz(375), b: mz(455), y0: 0, y1: 2.15 }], // Entrada Banheiro Social (90 cm lavabo)
    0.14,
    false
  );
  addWallWithOpeningsZ(
    casaG,
    yFloor,
    hH,
    mx(1104),
    mz(314),
    mz(470),
    [{ a: mz(375), b: mz(445), y0: 0, y1: 2.15 }], // Passagem Lavabo -> Box Banheiro
    0.14,
    false
  );

  // Corredor / Sala & Banheiro / Cozinha horizontal wall (z=478)
  addWallWithOpeningsX(casaG, yFloor, hH, mz(478), mx(289.5), mx(585), [], 0.15, false);
  addWallWithOpeningsX(casaG, yFloor, hH, mz(478), mx(830), mx(1199.5), [], 0.15, false);

  // Sala / Cozinha vertical wall (x=935, z=486..919.5)
  addWallWithOpeningsZ(
    casaG,
    yFloor,
    hH,
    mx(935),
    mz(486),
    mz(919.5),
    [
      { a: mz(523), b: mz(720), y0: 0.04, y1: 2.25, glass: true }, // Porta/janela de correr Sala <-> Cozinha
      { a: mz(762), b: mz(861), y0: 0, y1: 2.25 }, // Passagem aberta Sala <-> Hall Cozinha
    ],
    0.18,
    false
  );

  // Interior Furniture of Casa Principal (matching Revit floorplan)
  // 1. Sala (28,5 m²)
  addBox(casaG, 2.75, 0.42, 0.92, mx(480), yFloor + 0.21, mz(862), sofaMat);
  addBox(casaG, 2.75, 0.44, 0.22, mx(480), yFloor + 0.56, mz(898), sofaMat);
  addBox(casaG, 0.78, 0.45, 0.78, mx(335), yFloor + 0.23, mz(605), greenChairMat);
  addBox(casaG, 0.78, 0.45, 0.78, mx(335), yFloor + 0.23, mz(705), greenChairMat);
  addBox(casaG, 1.45, 0.52, 0.38, mx(470), yFloor + 0.26, mz(505), mediumWoodMat);
  addBox(casaG, 1.25, 0.72, 0.06, mx(470), yFloor + 1.05, mz(490), darkMetalMat);
  // Dining table + 6 chairs
  addBox(casaG, 1.05, 0.07, 1.95, mx(775), yFloor + 0.76, mz(675), mediumWoodMat);
  addBox(casaG, 0.14, 0.74, 1.2, mx(775), yFloor + 0.37, mz(675), darkWoodMat);
  [-0.55, 0, 0.55].forEach((dz) => {
    addBox(casaG, 0.42, 0.46, 0.42, mx(710), yFloor + 0.23, mz(675) + dz, mediumWoodMat);
    addBox(casaG, 0.42, 0.46, 0.42, mx(840), yFloor + 0.23, mz(675) + dz, mediumWoodMat);
  });
  // 2. Suíte (16,5 m²)
  addBed(casaG, mx(130), yFloor, mz(200), 1.65, 2.05, Math.PI / 2, bedSheetOliveMat);
  addBox(casaG, 0.45, 0.52, 0.45, mx(48), yFloor + 0.26, mz(75), darkWoodMat);
  addBox(casaG, 0.45, 0.52, 0.45, mx(48), yFloor + 0.26, mz(325), darkWoodMat);
  addBox(casaG, 0.55, 2.4, 2.45, mx(408), yFloor + 1.2, mz(165), wardrobeMat);
  // 3. Quarto Pedro (14,5 m²)
  addBed(casaG, mx(675), yFloor, mz(255), 1.15, 1.95, Math.PI, bedSheetBlueMat);
  addBox(casaG, 0.55, 2.35, 2.25, mx(485), yFloor + 1.18, mz(155), wardrobeMat);
  addBox(casaG, 1.45, 0.75, 0.55, mx(745), yFloor + 0.38, mz(55), mediumWoodMat);
  addBox(casaG, 0.65, 0.52, 0.48, mx(585), yFloor + 0.26, mz(330), darkWoodMat);
  // 4. Quarto Mariana (11,7 m²)
  addBed(casaG, mx(1175), yFloor, mz(245), 1.0, 1.9, -Math.PI / 2, bedSheetBlueMat);
  addBox(casaG, 0.55, 2.35, 2.15, mx(928), yFloor + 1.18, mz(145), wardrobeMat);
  // 5. Cozinha (9 m²)
  addBox(casaG, 0.62, 0.9, 2.25, mx(1168), yFloor + 0.45, mz(600), graniteMat);
  addBox(casaG, 0.7, 1.85, 0.7, mx(982), yFloor + 0.92, mz(525), silverMetalMat);
  // 6. Banho Suíte & Banheiro Social vanities
  addBox(casaG, 0.52, 0.85, 1.35, mx(246), yFloor + 0.42, mz(590), graniteMat);
  addBox(casaG, 0.85, 0.85, 0.48, mx(1050), yFloor + 0.42, mz(340), graniteMat);

  // Exterior patio furniture
  addBox(casaG, 0.55, 0.48, 1.8, mx(1355), 0.46, hZ - 1.2, mediumWoodMat);
  addBox(casaG, 1.3, 0.78, 1.9, mx(1510), 0.6, hZ + 2.2, darkWoodMat);

  // Dark veranda / pergola awning along South facade
  addBox(casaG, hW - 0.4, 0.18, 1.7, hX, 2.85, hZ + hD / 2 + 0.85, darkWoodMat);
  for (let px = -5.8; px <= 5.8; px += 2.9) {
    addBox(casaG, 0.18, 2.75, 0.18, hX + px, 1.5, hZ + hD / 2 + 1.55, darkWoodMat);
  }

  // Main House Toggleable Roof + Ceiling + Interior Lights + Solar Heater
  const mainRoofGroup = new THREE.Group();
  casaG.add(mainRoofGroup);
  roofToggleGroups.push(mainRoofGroup);
  addBox(
    mainRoofGroup,
    hW - 0.1,
    0.1,
    hD - 0.1,
    hX,
    yFloor + hH + 0.03,
    hZ,
    intCeilingMat,
    true,
    false
  );
  const mainLampCoords: Array<[number, number]> = [
    [mx(700), mz(700)],
    [mx(230), mz(220)],
    [mx(670), mz(190)],
    [mx(1100), mz(160)],
    [mx(1140), mz(600)],
    [mx(290), mz(580)],
  ];
  mainLampCoords.forEach(([lx, lz]) =>
    addCeilingLight(mainRoofGroup, lx, yFloor + hH - 0.03, lz, 9.0)
  );

  // 4-slope Colonial Tile Hipped Roof on Main House
  addHippedRoof(
    mainRoofGroup,
    hW + 1.8,
    hD + 1.8,
    2.75,
    hX,
    yFloor + hH,
    hZ,
    colonialRoofMat,
    darkWoodMat,
    'x'
  );

  // Solar Water Heater (3 glass collector panels + silver cylindrical boiler tank)
  const solarPanelGroup = new THREE.Group();
  solarPanelGroup.position.set(hX + 0.2, yFloor + hH + 1.75, hZ - 2.35);
  solarPanelGroup.rotation.x = THREE.MathUtils.degToRad(-27);
  addBox(solarPanelGroup, 3.6, 0.1, 2.1, 0, 0, 0, silverMetalMat);
  addBox(solarPanelGroup, 3.35, 0.12, 1.88, 0, 0.03, 0, solarThermalMat);
  mainRoofGroup.add(solarPanelGroup);

  const boiler = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 2.1, 16),
    silverMetalMat
  );
  boiler.rotation.z = Math.PI / 2;
  boiler.position.set(hX + 0.2, yFloor + hH + 2.65, hZ - 0.9);
  boiler.castShadow = true;
  mainRoofGroup.add(boiler);

  // Elevated Cylindrical White Water Tank Tower (Caixa d'Água)
  const wtX = 9.0;
  const wtZ = -7.2;
  const wtBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.48, 4.6, 16),
    metalWhiteMat
  );
  wtBase.position.set(wtX, 2.4, wtZ);
  wtBase.castShadow = true;
  casaG.add(wtBase);
  const wtTank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 0.92, 2.1, 18),
    metalWhiteMat
  );
  wtTank.position.set(wtX, 5.65, wtZ);
  wtTank.castShadow = true;
  casaG.add(wtTank);
  addBox(casaG, 3.8, 0.22, 0.45, wtX - 2.0, 4.85, wtZ, silverMetalMat);

  // --- ZONE 2: CASA DOS FUNDOS / EDÍCULA (14,20 m x 4,04 m — exact Revit plan) ---
  const edicG = zoneGroups.edicula;
  const ex0 = -8.1;
  const ez0 = -17.8;
  const eH = 2.85;
  const ex = (cm: number): number => ex0 + cm / 100;
  const ez = (cm: number): number => ez0 + cm / 100;

  // Room floors inside Edícula (strictly non-overlapping rectangles)
  addBox(edicG, 4.08, 0.08, 1.62, ex(222), yFloor - 0.02, ez(101), woodFloorMat, false, true); // Escritório upper (x=18..426, z=20..182)
  addBox(edicG, 4.42, 0.08, 2.02, ex(239), yFloor - 0.02, ez(283), woodFloorMat, false, true); // Escritório lower (x=18..460, z=182..384)
  addBox(edicG, 1.0, 0.08, 1.6, ex(482), yFloor - 0.02, ez(101), bathTileMat, false, true); // Banheiro 1,5 m² (x=432..532, z=21..181)
  addBox(edicG, 3.16, 0.08, 1.62, ex(697), yFloor - 0.02, ez(101), woodFloorMat, false, true); // Quarto André upper (x=539..855, z=20..182)
  addBox(edicG, 3.88, 0.08, 2.02, ex(661), yFloor - 0.02, ez(283), woodFloorMat, false, true); // Quarto André lower (x=467..855, z=182..384)
  addBox(edicG, 2.64, 0.08, 2.22, ex(993), yFloor - 0.02, ez(131), woodFloorMat, false, true); // Gilvana (x=861..1125, z=20..242)
  addBox(edicG, 3.64, 0.08, 1.38, ex(1044), yFloor - 0.02, ez(315), bathTileMat, false, true); // Banheiros 2,4 + 2,0 m² (x=862..1226, z=246..384)
  addBox(edicG, 2.68, 0.08, 2.22, ex(1266), yFloor - 0.02, ez(131), porcelainFloorMat, false, true); // Lavanderia upper (x=1132..1400, z=20..242)
  addBox(edicG, 1.66, 0.08, 1.4, ex(1317), yFloor - 0.02, ez(314), porcelainFloorMat, false, true); // Lavanderia lower (x=1234..1400, z=244..384)

  // Exterior walls of Edícula (trimmed cleanly at corners)
  addWallWithOpeningsX(edicG, yFloor, eH, ez(10), ex(0), ex(1420), [], 0.2, 'north');
  addWallWithOpeningsZ(edicG, yFloor, eH, ex(10), ez(20.5), ez(383.5), [], 0.2, 'west');
  addWallWithOpeningsZ(edicG, yFloor, eH, ex(1410), ez(20.5), ez(383.5), [], 0.2, 'east');
  addWallWithOpeningsX(
    edicG,
    yFloor,
    eH,
    ez(394),
    ex(0),
    ex(1420),
    [
      { a: ex(140), b: ex(233), y0: 0.0, y1: 2.15, glass: true },
      { a: ex(233), b: ex(326), y0: 0.9, y1: 2.15, glass: true },
      { a: ex(597), b: ex(691), y0: 0.0, y1: 2.15, glass: true },
      { a: ex(691), b: ex(785), y0: 0.9, y1: 2.15, glass: true },
    ],
    0.2,
    'south'
  );

  // Interior Partitions of Edícula (trimmed 0.5cm from perpendicular faces -> zero z-fighting)
  addWallWithOpeningsZ(
    edicG,
    yFloor,
    eH,
    ex(430),
    ez(20.5),
    ez(175),
    [{ a: ez(91), b: ez(167), y0: 0, y1: 2.1 }], // Porta Escritório -> 1,5 m²
    0.13,
    false
  );
  addWallWithOpeningsZ(edicG, yFloor, eH, ex(535), ez(20.5), ez(175), [], 0.13, false);
  addWallWithOpeningsX(edicG, yFloor, eH, ez(182), ex(424), ex(541), [], 0.13, false);
  addWallWithOpeningsZ(edicG, yFloor, eH, ex(463), ez(189), ez(383.5), [], 0.14, false);

  addWallWithOpeningsZ(
    edicG,
    yFloor,
    eH,
    ex(858),
    ez(20.5),
    ez(383.5),
    [{ a: ez(300), b: ez(374), y0: 0, y1: 2.1 }], // Porta Quarto André -> Banheiro 2,4 m²
    0.14,
    false
  );

  addWallWithOpeningsX(edicG, yFloor, eH, ez(244), ex(865.5), ex(1121), [], 0.13, false);
  addWallWithOpeningsZ(edicG, yFloor, eH, ex(1054), ez(251), ez(383.5), [], 0.13, false);

  addWallWithOpeningsZ(
    edicG,
    yFloor,
    eH,
    ex(1128),
    ez(20.5),
    ez(237),
    [{ a: ez(154), b: ez(234), y0: 0, y1: 2.1 }], // Porta Lavanderia -> Gilvana
    0.13,
    false
  );

  addWallWithOpeningsZ(edicG, yFloor, eH, ex(1230), ez(251), ez(383.5), [], 0.13, false);
  addWallWithOpeningsX(
    edicG,
    yFloor,
    eH,
    ez(244),
    ex(1121.5),
    ex(1236),
    [{ a: ex(1135), b: ex(1215), y0: 0, y1: 2.1 }], // Porta Lavanderia -> Banheiro 2,0 m²
    0.13,
    false
  );

  // Interior Furniture of Casa dos Fundos
  // Escritório Eugenio
  addBox(edicG, 2.0, 0.76, 0.85, ex(220), yFloor + 0.38, ez(150), mediumWoodMat);
  addBox(edicG, 0.56, 0.9, 0.56, ex(220), yFloor + 0.45, ez(85), darkMetalMat);
  addBox(edicG, 0.42, 2.1, 2.1, ex(45), yFloor + 1.05, ez(200), mediumWoodMat);
  // Quarto André
  addBed(edicG, ex(695), yFloor, ez(130), 1.35, 1.95, 0, bedSheetBlueMat);
  addBox(edicG, 0.55, 2.25, 1.65, ex(820), yFloor + 1.12, ez(180), wardrobeMat);
  // Gilvana
  addBed(edicG, ex(995), yFloor, ez(105), 0.95, 1.85, Math.PI / 2, bedSheetOliveMat);
  addBox(edicG, 0.5, 2.1, 1.05, ex(892), yFloor + 1.05, ez(110), wardrobeMat);
  // Lavanderia
  addBox(edicG, 2.1, 0.88, 0.6, ex(1275), yFloor + 0.44, ez(52), graniteMat);
  addBox(edicG, 0.66, 0.88, 0.64, ex(1355), yFloor + 0.44, ez(175), metalWhiteMat);

  // Edícula Toggleable Roof + Ceiling + Interior Lights + Satellite Dish
  const edicRoofGroup = new THREE.Group();
  edicG.add(edicRoofGroup);
  roofToggleGroups.push(edicRoofGroup);
  addBox(
    edicRoofGroup,
    14.1,
    0.1,
    3.96,
    -1.0,
    yFloor + eH + 0.03,
    ez(202),
    intCeilingMat,
    true,
    false
  );
  [ex(225), ex(660), ex(990), ex(1285)].forEach((lx) =>
    addCeilingLight(edicRoofGroup, lx, yFloor + eH - 0.03, ez(195), 7.5)
  );
  addHippedRoof(
    edicRoofGroup,
    16.0,
    5.6,
    1.65,
    -1.0,
    yFloor + eH,
    ez(202),
    colonialRoofMat,
    darkWoodMat,
    'x'
  );
  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.1, 0.16, 12),
    metalWhiteMat
  );
  dish.position.set(1.2, 3.65, -18.3);
  dish.rotation.x = 0.7;
  edicRoofGroup.add(dish);

  // Far NW Utility / Workshop Shed (Mustard-yellow wall, green door, white roof, 2 ventilators)
  addBox(edicG, 8.0, 2.55, 3.2, -6.4, 0.22 + 1.275, -20.6, yellowWallMat);
  addBox(edicG, 2.2, 2.35, 0.14, -9.1, 1.4, -18.96, greenDoorMat);
  addBox(edicG, 8.4, 0.16, 3.6, -6.4, 0.22 + 2.62, -20.6, metalWhiteMat);
  [-8.2, -4.8].forEach((vx) => {
    const vent = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 10), silverMetalMat);
    vent.position.set(vx, 3.22, -20.6);
    vent.castShadow = true;
    edicG.add(vent);
  });

  // --- ZONE 3: QUADRA POLIESPORTIVA + QUIOSQUE ---
  const quadraG = zoneGroups.quadra;
  const courtMat = new THREE.MeshStandardMaterial({
    map: makeSocietyCourtTex(),
    roughness: 0.85,
  });
  addBox(quadraG, 15.8, 0.24, 8.2, -1.5, 0.12, 6.0, courtMat, false, true);

  // Soccer Goals (West & East ends of court)
  const netMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.35,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  function addSoccerGoal(gx: number, gz: number, facingDir: number): void {
    const gg = new THREE.Group();
    gg.position.set(gx, 0.24, gz);
    addBox(gg, 0.09, 2.0, 0.09, 0, 1.0, -1.35, metalWhiteMat);
    addBox(gg, 0.09, 2.0, 0.09, 0, 1.0, 1.35, metalWhiteMat);
    addBox(gg, 0.09, 0.09, 2.78, 0, 2.0, 0, metalWhiteMat);
    const net = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.95, 2.65), netMat);
    net.position.set(-facingDir * 0.48, 0.98, 0);
    gg.add(net);
    quadraG.add(gg);
  }
  addSoccerGoal(-8.8, 6.0, 1);
  addSoccerGoal(5.8, 6.0, -1);

  // Tall Floodlight Pole on North edge of court
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 7.2, 8), darkMetalMat);
  pole.position.set(-2.2, 3.8, 1.8);
  pole.castShadow = true;
  quadraG.add(pole);
  addBox(quadraG, 1.2, 0.18, 0.35, -2.2, 7.3, 2.0, darkMetalMat);

  // Octagonal Gazebo (Quiosque)
  const gzX = -9.0;
  const gzZ = -2.4;
  const gzFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(1.8, 1.9, 0.22, 8),
    patioStoneMat
  );
  gzFloor.position.set(gzX, 0.15, gzZ);
  quadraG.add(gzFloor);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addBox(
      quadraG,
      0.14,
      2.4,
      0.14,
      gzX + Math.cos(a) * 1.45,
      1.35,
      gzZ + Math.sin(a) * 1.45,
      darkWoodMat
    );
  }
  const gzRoof = new THREE.Mesh(new THREE.ConeGeometry(2.25, 1.45, 8), darkWoodMat);
  gzRoof.position.set(gzX, 3.2, gzZ);
  gzRoof.castShadow = true;
  gzRoof.receiveShadow = true;
  quadraG.add(gzRoof);

  // --- ZONE 4: GARAGEM / ANEXO FRONTAL & JARDIM ---
  const garG = zoneGroups.garagem;
  addBox(garG, 6.6, 2.9, 5.6, -6.5, 0.22 + 1.45, 14.8, creamWallMat);
  addHippedRoof(garG, 7.9, 6.8, 1.85, -6.5, 0.22 + 2.9, 14.8, colonialRoofMat, darkWoodMat, 'x');
  addCar(garG, -6.5, 19.6, THREE.MathUtils.degToRad(-12), 0xd8dee6);

  // Ornamental trees & shrubs inside target lot
  addTree(1.2, 16.5, 0.85, true);
  addTree(6.8, 17.5, 0.72, false);
  addTree(-9.6, 11.2, 0.78, false);
  addTree(-9.8, 16.8, 0.65, true);
  addTree(-9.5, -6.2, 0.68, true);
  addTree(-9.2, -10.5, 0.82, false);

  // Highlight Frame for Target Lot / Selected Zone
  const highlightGroup = new THREE.Group();
  blockGroup.add(highlightGroup);
  const hlMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.75,
  });
  let highlightMesh: THREE.Group | null = null;
  let currentZone = BELLEVUE_CONFIG.defaultZone ?? 'all';
  let currentShowHighlight = true;

  function clearHighlightMesh(): void {
    if (!highlightMesh) return;
    highlightMesh.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
    highlightGroup.remove(highlightMesh);
    highlightMesh = null;
  }

  function rebuildZoneHighlight(): void {
    clearHighlightMesh();
    if (!currentShowHighlight) return;

    const bounds = ZONE_BOUNDS[currentZone] ?? ZONE_BOUNDS.all;
    const t = 0.26;
    const y = 0.32;
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(bounds.w, 0.14, t), hlMat);
    b1.position.set(bounds.x, y, bounds.z - bounds.d / 2);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(bounds.w, 0.14, t), hlMat);
    b2.position.set(bounds.x, y, bounds.z + bounds.d / 2);
    const b3 = new THREE.Mesh(new THREE.BoxGeometry(t, 0.14, bounds.d), hlMat);
    b3.position.set(bounds.x - bounds.w / 2, y, bounds.z);
    const b4 = new THREE.Mesh(new THREE.BoxGeometry(t, 0.14, bounds.d), hlMat);
    b4.position.set(bounds.x + bounds.w / 2, y, bounds.z);

    const g = new THREE.Group();
    g.add(b1, b2, b3, b4);
    highlightMesh = g;
    highlightGroup.add(g);
  }

  rebuildZoneHighlight();

  // =========================================================================
  // 5. NEIGHBORING HOUSES (5 Blocks)
  // =========================================================================
  const neighborsGroup = new THREE.Group();
  blockGroup.add(neighborsGroup);

  function addNeighborHouse(cfg: NeighborHouseConfig): THREE.Group {
    const g = new THREE.Group();
    g.position.set(cfg.x, 0.18, cfg.z);
    if (cfg.rotY) g.rotation.y = cfg.rotY;

    const wMat = new THREE.MeshStandardMaterial({
      color: cfg.wallColor ?? 0xe5e0d5,
      roughness: 0.8,
    });
    const body = addBox(g, cfg.w, cfg.h, cfg.d, 0, cfg.h / 2, 0, wMat);
    neighborOccluderMeshes.push(body);

    if (cfg.flatRoof) {
      addBox(g, cfg.w + 0.3, 0.35, cfg.d + 0.3, 0, cfg.h + 0.18, 0, whiteWallMat);
    } else {
      addHippedRoof(
        g,
        cfg.w + 1.2,
        cfg.d + 1.2,
        cfg.roofH ?? 2.4,
        0,
        cfg.h,
        0,
        cfg.roofMat ?? colonialRoofMat,
        darkWoodMat,
        cfg.ridgeAxis ?? 'x',
        neighborOccluderMeshes
      );
    }
    neighborsGroup.add(g);
    return g;
  }

  // --- 1. EAST NEIGHBOR (lawn trimmed cleanly behind sidewalk z=21.15) ---
  addBox(neighborsGroup, 20.5, 0.16, 43.8, 21.6, 0.08, -0.75, lawnBrightMat, false, true);
  addBox(neighborsGroup, 16.5, 0.2, 14.0, 22.0, 0.1, -14.0, patioStoneMat, false, true);
  addBox(neighborsGroup, 7.5, 0.2, 9.0, 15.6, 0.1, 18.0, patioStoneMat, false, true);
  addNeighborHouse({ x: 21.8, z: 0.5, w: 13.0, d: 15.5, h: 6.2, roofH: 3.1, wallColor: 0xeae5db, ridgeAxis: 'z' });
  addNeighborHouse({ x: 23.0, z: 9.2, w: 11.5, d: 8.6, h: 5.8, roofH: 2.5, wallColor: 0xeae5db, ridgeAxis: 'x' });
  addNeighborHouse({ x: 15.8, z: 11.5, w: 6.2, d: 7.4, h: 3.6, roofH: 1.7, wallColor: 0xeae5db, ridgeAxis: 'z' });
  [-2.5, 4.8].forEach((pz) => {
    const pv = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 5.4), solarPVMat);
    pv.position.set(27.2, 7.6, pz);
    pv.rotation.z = THREE.MathUtils.degToRad(-24);
    neighborsGroup.add(pv);
  });
  addNeighborHouse({ x: 13.6, z: -14.2, w: 4.2, d: 13.5, h: 3.1, roofH: 1.4, wallColor: 0xe6e0d5, ridgeAxis: 'z' });
  addBox(neighborsGroup, 6.2, 0.26, 6.8, 20.8, 0.13, -14.5, poolTurquoiseMat, false, true);
  addNeighborHouse({ x: 28.0, z: -17.8, w: 6.8, d: 6.8, h: 3.0, roofH: 1.7, wallColor: 0xe6e0d5, ridgeAxis: 'x' });
  addPalmTree(11.6, 1.2, 10.5, 1.15, true);
  addPalmTree(11.6, -7.2, 11.0, 1.1, true);
  addPalmTree(11.6, -19.2, 9.2, 0.95, true);
  addPalmTree(22.5, -19.8, 8.5, 0.9, false);

  // --- 2. FAR-EAST NEIGHBOR (lawn trimmed cleanly behind sidewalk z=21.15) ---
  addBox(neighborsGroup, 20.0, 0.16, 43.6, 42.5, 0.08, -0.65, lawnMat, false, true);
  addBox(neighborsGroup, 12.0, 0.2, 12.0, 39.5, 0.1, -4.5, patioStoneMat, false, true);
  addNeighborHouse({ x: 43.2, z: 8.5, w: 14.5, d: 12.2, h: 6.0, roofH: 2.9, wallColor: 0xe8e3d8, ridgeAxis: 'x' });
  addBox(neighborsGroup, 4.0, 0.26, 7.6, 38.8, 0.13, -4.5, poolCyanMat, false, true);
  addNeighborHouse({ x: 45.8, z: -5.5, w: 5.2, d: 5.5, h: 2.9, roofH: 1.5, wallColor: 0xe5dfd4, ridgeAxis: 'x' });
  addNeighborHouse({ x: 45.2, z: -15.5, w: 10.5, d: 8.2, h: 4.5, roofH: 2.2, wallColor: 0xe8e3d8, ridgeAxis: 'x' });

  // --- 3. WEST-SOUTH NEIGHBOR (lawn trimmed cleanly behind sidewalk z=21.15) ---
  addBox(neighborsGroup, 26.0, 0.16, 20.9, -24.5, 0.08, 10.7, lawnMat, false, true);
  addNeighborHouse({ x: -21.5, z: 9.8, w: 16.5, d: 10.2, h: 4.8, roofH: 2.5, wallColor: 0xe6dfd3, ridgeAxis: 'x' });
  addNeighborHouse({ x: -16.0, z: 12.2, w: 7.5, d: 10.5, h: 4.4, roofH: 2.1, wallColor: 0xe6dfd3, ridgeAxis: 'z' });
  addNeighborHouse({ x: -32.2, z: 8.8, w: 7.5, d: 5.8, h: 3.4, roofH: 1.6, wallColor: 0xe6dfd3, ridgeAxis: 'x' });
  const wsSolar = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.12, 1.4), solarPVMat);
  wsSolar.position.set(-22.0, 6.2, 5.8);
  wsSolar.rotation.x = THREE.MathUtils.degToRad(-24);
  neighborsGroup.add(wsSolar);
  const kidneyPool = new THREE.Mesh(
    new THREE.CylinderGeometry(3.8, 3.8, 0.26, 20),
    poolTurquoiseMat
  );
  kidneyPool.position.set(-34.8, 0.13, 15.2);
  kidneyPool.scale.set(1.15, 1, 0.85);
  neighborsGroup.add(kidneyPool);

  // --- 4. WEST-NORTH NEIGHBOR (lawn trimmed cleanly behind West-South z=0.20) ---
  addBox(neighborsGroup, 23.0, 0.16, 22.2, -23.0, 0.08, -10.95, lawnBrightMat, false, true);
  addNeighborHouse({ x: -21.2, z: -9.5, w: 11.5, d: 18.2, h: 5.4, roofH: 2.6, wallColor: 0xebe6dc, ridgeAxis: 'z' });
  addBox(neighborsGroup, 2.8, 0.14, 2.6, -21.2, 7.6, -11.5, solarPVMat);
  addBox(neighborsGroup, 2.4, 1.6, 2.6, -20.0, 7.5, -5.5, metalWhiteMat);
  const diagPool = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.26, 10.5), poolCyanMat);
  diagPool.position.set(-34.5, 0.13, -4.5);
  diagPool.rotation.y = THREE.MathUtils.degToRad(-24);
  neighborsGroup.add(diagPool);

  // --- 5. NORTH / REAR NEIGHBORS ---
  addNeighborHouse({
    x: -4.5,
    z: -30.5,
    w: 12.5,
    d: 9.0,
    h: 4.2,
    roofH: 2.2,
    wallColor: 0x8f8a85,
    roofMat: terracottaRoofMat,
    ridgeAxis: 'x',
  });
  addNeighborHouse({
    x: 16.0,
    z: -29.8,
    w: 10.5,
    d: 7.2,
    h: 3.8,
    roofH: 1.9,
    wallColor: 0xdcd6cb,
    roofMat: terracottaRoofMat,
    ridgeAxis: 'x',
  });
  addNeighborHouse({
    x: 35.5,
    z: -31.5,
    w: 13.5,
    d: 10.5,
    h: 7.4,
    roofH: 2.2,
    wallColor: 0xf4f5f7,
    ridgeAxis: 'x',
  });

  // Street Trees & Parked Cars along Rua Bellevue
  const streetTrees: Array<[number, number, number, boolean]> = [
    [-34, 22.8, 1.25, false],
    [-28, 22.8, 1.15, false],
    [-22, 22.5, 1.2, false],
    [-14, 22.6, 1.1, false],
    [-5, 22.6, 1.05, true],
    [0.5, 22.8, 1.35, true],
    [6.5, 22.8, 1.15, true],
    [18.5, 22.8, 1.45, true],
    [26, 22.6, 0.9, false],
    [-18, 33.8, 1.45, false],
    [12, 34.0, 1.15, false],
    [-38, -14, 1.15, false],
    [-33, -24, 1.1, false],
  ];
  streetTrees.forEach(([tx, tz, sc, br]) => addTree(tx, tz, sc, br));

  addCar(urbanGroup, -8.5, 24.4, Math.PI / 2, 0x334155);
  addCar(urbanGroup, 26.5, 29.2, Math.PI / 2, 0x1e293b);

  // =========================================================================
  // 6. FLOATING STREET LABELS
  // =========================================================================
  const streetLabelsGroup = new THREE.Group();
  blockGroup.add(streetLabelsGroup);
  const streetLabelDefs: Array<[string, number, number, number]> = [
    ['Rua Bellevue', 0, 27.2, 4.5],
    ['Rua San Marino', -44.5, -6, 4.5],
  ];
  streetLabelDefs.forEach(([txt, lx, lz, ly]) => {
    const sp = makeStreetLabelSprite(txt);
    sp.scale.set(16, 3.0, 1);
    sp.position.set(lx, ly || 6.5, lz);
    streetLabelsGroup.add(sp);
  });

  // =========================================================================
  // 7. COORDINATES, CAMERAS, WALK SPOTS & FACADE DIAGNOSTICS
  // =========================================================================
  const yAxis = new THREE.Vector3(0, 1, 0);

  function localToWorld(x: number, y: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(x, y, z).applyAxisAngle(yAxis, SITE.blockRotRad);
  }

  const WALK_SPOTS: Record<
    string,
    { pos: [number, number, number]; look: [number, number, number] }
  > = {
    sala: { pos: [mx(520), 1.68, mz(790)], look: [mx(760), 1.45, mz(610)] },
    cozinha: { pos: [mx(1055), 1.68, mz(660)], look: [mx(1185), 1.4, mz(580)] },
    suite: { pos: [mx(335), 1.68, mz(315)], look: [mx(145), 1.35, mz(190)] },
    banhoSuite: { pos: [mx(195), 1.68, mz(500)], look: [mx(195), 1.38, mz(660)] },
    quarto1: { pos: [mx(555), 1.68, mz(310)], look: [mx(725), 1.38, mz(145)] },
    quarto2: { pos: [mx(995), 1.68, mz(235)], look: [mx(1195), 1.35, mz(145)] },
    escritorio: { pos: [ex(260), 1.68, ez(305)], look: [ex(210), 1.4, ez(130)] },
    quarto3: { pos: [ex(640), 1.68, ez(305)], look: [ex(690), 1.35, ez(130)] },
    quarto4: { pos: [ex(990), 1.68, ez(150)], look: [ex(990), 1.35, ez(50)] },
    lavanderia: { pos: [ex(1310), 1.68, ez(300)], look: [ex(1265), 1.38, ez(90)] },
    varanda: { pos: [mx(600), 1.72, mz(1060)], look: [mx(620), 1.6, mz(720)] },
  };

  function getCameraPreset(presetKey: string, _selectedFloor: number): CameraTargetPair {
    switch (presetKey) {
      case 'aerial':
        return {
          pos: localToWorld(-28, 38, 48),
          look: localToWorld(1, 2.5, -3),
        };
      case 'top':
        return {
          pos: new THREE.Vector3(0, 88, 1.5),
          look: new THREE.Vector3(0, 0, 0),
        };
      case 'ene':
        return {
          pos: localToWorld(-1, 16, 46),
          look: localToWorld(-1, 3, -4),
        };
      case 'oso':
        return {
          pos: localToWorld(-1, 18, -46),
          look: localToWorld(-1, 3, -6),
        };
      case 'nno':
        return {
          pos: localToWorld(46, 19, -2),
          look: localToWorld(-1, 3, -4),
        };
      case 'sse':
        return {
          pos: localToWorld(-46, 19, -2),
          look: localToWorld(-1, 3, -4),
        };
      default: {
        const zoneCam = ZONE_CAM_META[presetKey];
        if (zoneCam) {
          return {
            pos: localToWorld(zoneCam.pos[0], zoneCam.pos[1], zoneCam.pos[2]),
            look: localToWorld(zoneCam.look[0], zoneCam.look[1], zoneCam.look[2]),
          };
        }
        return {
          pos: localToWorld(-28, 38, 48),
          look: localToWorld(1, 2.5, -3),
        };
      }
    }
  }

  function getWalkSpot(roomKey: string, _selectedFloor: number): CameraTargetPair {
    const sp = WALK_SPOTS[roomKey] ?? WALK_SPOTS.sala;
    const pos = localToWorld(sp.pos[0], sp.pos[1], sp.pos[2]);
    const lookWorld = localToWorld(sp.look[0], sp.look[1], sp.look[2]);
    const dir = lookWorld.sub(pos).normalize();
    const look = pos.clone().addScaledVector(dir, 0.35);
    return { pos, look };
  }

  // Real-time Raycasted Facade Insolation Diagnostics
  const raycaster = new THREE.Raycaster();
  raycaster.far = 220;

  const FACADES: FacadeSpec[] = [
    {
      id: 'ENE',
      localNormal: new THREE.Vector3(0, 0, 1),
      cx: LOT.houseCenterX,
      cz: LOT.houseCenterZ + LOT.houseD / 2 + 0.5,
      axis: 'x',
      span: 11,
    },
    {
      id: 'NNO',
      localNormal: new THREE.Vector3(1, 0, 0),
      cx: LOT.houseCenterX + LOT.houseW / 2 + 0.5,
      cz: LOT.houseCenterZ,
      axis: 'z',
      span: 7,
    },
    {
      id: 'OSO',
      localNormal: new THREE.Vector3(0, 0, -1),
      cx: LOT.houseCenterX,
      cz: LOT.houseCenterZ - LOT.houseD / 2 - 0.5,
      axis: 'x',
      span: 11,
    },
    {
      id: 'SSE',
      localNormal: new THREE.Vector3(-1, 0, 0),
      cx: LOT.houseCenterX - LOT.houseW / 2 - 0.5,
      cz: LOT.houseCenterZ,
      axis: 'z',
      span: 7,
    },
  ];

  const qBlock = new THREE.Quaternion().setFromAxisAngle(yAxis, SITE.blockRotRad);

  function evaluateFacades(
    sunDir: THREE.Vector3,
    elevation: number,
    _selectedFloor: number
  ): Record<string, FacadeDiagnostic> {
    blockGroup.updateMatrixWorld(true);
    const sampleHeights = [1.4, 2.7];
    const hSamples = [-0.36, 0, 0.36];
    const results: Record<string, FacadeDiagnostic> = {};
    const showNeighbors = neighborsGroup.visible;

    FACADES.forEach((fac) => {
      if (elevation <= 0.4) {
        results[fac.id] = { status: 'night', ratio: 0 };
        return;
      }
      const worldNormal = fac.localNormal.clone().applyQuaternion(qBlock).normalize();
      const dot = worldNormal.dot(sunDir);
      if (dot <= 0.025) {
        results[fac.id] = { status: 'self', ratio: 0 };
        return;
      }

      let total = 0;
      let unblocked = 0;
      for (const y of sampleHeights) {
        for (const f of hSamples) {
          total++;
          if (!showNeighbors) {
            unblocked++;
            continue;
          }
          const localPt =
            fac.axis === 'x'
              ? new THREE.Vector3(fac.cx + f * fac.span, y, fac.cz)
              : new THREE.Vector3(fac.cx, y, fac.cz + f * fac.span);
          const worldPt = localPt.applyMatrix4(blockGroup.matrixWorld);
          raycaster.set(worldPt, sunDir);
          const hits = raycaster.intersectObjects(neighborOccluderMeshes, false);
          if (hits.length === 0) unblocked++;
        }
      }

      const ratio = total > 0 ? unblocked / total : 0;
      const pct = Math.round(ratio * 100);
      if (pct >= 75) {
        results[fac.id] = { status: 'direct', ratio };
      } else if (pct > 0) {
        results[fac.id] = { status: 'partial', ratio };
      } else {
        results[fac.id] = { status: 'neighbor', ratio: 0 };
      }
    });

    return results;
  }

  function applyZoneState(selectedZone: string, showHighlight: boolean): void {
    if (currentZone === selectedZone && currentShowHighlight === showHighlight) return;
    currentZone = selectedZone;
    currentShowHighlight = showHighlight;
    rebuildZoneHighlight();
  }

  function setRoofsHidden(hidden: boolean): void {
    roofToggleGroups.forEach((g) => {
      g.visible = !hidden;
    });
  }

  function setHighlightVisible(visible: boolean): void {
    if (currentShowHighlight === visible) return;
    currentShowHighlight = visible;
    rebuildZoneHighlight();
  }

  function dispose(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();

    const collectMaterial = (mat: THREE.Material): void => {
      if (materials.has(mat)) return;
      materials.add(mat);
      const record = mat as unknown as Record<string, unknown>;
      for (const key of [
        'map',
        'normalMap',
        'roughnessMap',
        'metalnessMap',
        'emissiveMap',
        'alphaMap',
        'aoMap',
        'bumpMap',
      ]) {
        const val = record[key];
        if (val instanceof THREE.Texture) {
          textures.add(val);
        }
      }
    };

    rootGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
        if (obj instanceof THREE.Mesh && obj.geometry) {
          geometries.add(obj.geometry);
        }
        const mat = obj.material;
        if (Array.isArray(mat)) {
          mat.forEach(collectMaterial);
        } else if (mat) {
          collectMaterial(mat);
        }
      }
    });

    collectMaterial(hlMat);

    textures.forEach((tex) => tex.dispose());
    materials.forEach((mat) => mat.dispose());
    geometries.forEach((geo) => geo.dispose());
  }

  return {
    rootGroup,
    blockGroup,
    neighborsGroup,
    streetLabelsGroup,
    neighborOccluderMeshes,
    exteriorWindowMeshes: [],
    interiorPointLights,
    localToWorld,
    getCameraPreset,
    getWalkSpot,
    evaluateFacades,
    applyZoneState,
    setRoofsHidden,
    setHighlightVisible,
    dispose,
  };
}
