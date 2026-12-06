import * as THREE from 'three';
import { MARIPA_CONFIG } from '../../config/properties';
import type {
  CameraTargetPair,
  FacadeDiagnostic,
  PropertySceneHandle,
} from '../../types/solar';
import {
  makeBasketballCourtTex,
  makeBuildingFacadeTex,
  makeSolarPanelTex,
  makeStreetLabelSprite,
  makeTennisCourtTex,
  makeTileTex,
  makeWoodFloorTex,
} from '../textures';

interface NeighborBuildingConfig {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotY?: number;
  wallColor: string;
  winColor?: string;
  winCols?: number;
  winRows?: number;
  accentStripe?: string | null;
  roofMat?: THREE.Material;
  parapetColor?: string;
  penthouse?: boolean;
  penthouseH?: number;
  pentOx?: number;
  pentOz?: number;
  solarPanels?: boolean;
  roofPool?: boolean;
  brownBay?: boolean;
}

interface WallOpeningX {
  x1: number;
  x2: number;
  sill: number;
  head: number;
}

interface WallOpeningZ {
  z1: number;
  z2: number;
  sill: number;
  head: number;
}

interface FacadeDef {
  id: 'NW' | 'NE' | 'SE' | 'SW';
  localNormal: THREE.Vector3;
  axis: 'x' | 'z';
  span: number;
  fixed: number;
}

interface InteriorRoomSpot {
  pos: [number, number, number];
  look: [number, number, number];
}

const BLDG = {
  width: 15.6, // along local X (SW-NE, parallel to Rua Maripá)
  depth: 24.8, // along local Z (NW-SE, perpendicular to Rua Maripá)
  balconyDepth: 2.2, // recessed balcony on NW (-Z) front
  groundHeight: 3.6, // pilotis / hall
  floorHeight: 3.0, // floor-to-floor height
  numFloors: 12,
  parapetHeight: 1.15,
  totalRoofY: 3.6 + 12 * 3.0, // 39.6 m
} as const;

const INTERIOR_ROOMS: Record<string, InteriorRoomSpot> = {
  sala: { pos: [-0.6, 1.65, -2.6], look: [0.4, 1.25, -10.8] },
  varanda: { pos: [-2.4, 1.65, -11.2], look: [3.2, 1.5, -11.4] },
  quartoNE: { pos: [2.8, 1.65, 1.2], look: [7.6, 1.45, 0.8] },
  suiteSE: { pos: [3.0, 1.65, 6.2], look: [4.8, 1.4, 12.2] },
  cozinhaSW: { pos: [-2.4, 1.65, 2.2], look: [-7.6, 1.45, 1.4] },
};

const UP_AXIS = new THREE.Vector3(0, 1, 0);

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material | THREE.Material[],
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

function disposeMaterial(
  mat: THREE.Material,
  disposedMaterials: Set<THREE.Material>,
  disposedTextures: Set<THREE.Texture>
): void {
  if (disposedMaterials.has(mat)) return;
  disposedMaterials.add(mat);

  const texMat = mat as THREE.Material & {
    map?: THREE.Texture | null;
    alphaMap?: THREE.Texture | null;
    aoMap?: THREE.Texture | null;
    bumpMap?: THREE.Texture | null;
    emissiveMap?: THREE.Texture | null;
    envMap?: THREE.Texture | null;
    lightMap?: THREE.Texture | null;
    metalnessMap?: THREE.Texture | null;
    normalMap?: THREE.Texture | null;
    roughnessMap?: THREE.Texture | null;
  };

  const textures = [
    texMat.map,
    texMat.alphaMap,
    texMat.aoMap,
    texMat.bumpMap,
    texMat.emissiveMap,
    texMat.envMap,
    texMat.lightMap,
    texMat.metalnessMap,
    texMat.normalMap,
    texMat.roughnessMap,
  ];

  for (const tex of textures) {
    if (tex && !disposedTextures.has(tex)) {
      disposedTextures.add(tex);
      tex.dispose();
    }
  }

  mat.dispose();
}

export function buildMaripaScene(): PropertySceneHandle {
  const { blockRotRad } = MARIPA_CONFIG.site;

  const rootGroup = new THREE.Group();

  // =========================================================================
  // 7. URBAN BLOCK GROUP (Rotated +30° to match exact real orientation)
  // =========================================================================
  const blockGroup = new THREE.Group();
  blockGroup.rotation.y = blockRotRad;
  rootGroup.add(blockGroup);

  // Base Terrain Plane (lighter natural green)
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x556b52,
    roughness: 0.94,
    metalness: 0.0,
  });
  const groundMesh = new THREE.Mesh(new THREE.CircleGeometry(460, 64), groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = -0.05;
  groundMesh.receiveShadow = true;
  rootGroup.add(groundMesh);

  // Urban Block Sidewalks, Streets & Courtyards
  const urbanGroup = new THREE.Group();
  blockGroup.add(urbanGroup);

  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.92 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xb8b3a8, roughness: 0.88 });
  const lotStoneMat = new THREE.MeshStandardMaterial({
    map: makeTileTex('#d2c7b4', '#b8ac98'),
    roughness: 0.86,
  });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x5d8a55, roughness: 0.93 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 });

  // Main residential block platform
  addBox(urbanGroup, 89, 0.24, 60, -5.5, 0.12, 14, sidewalkMat, false, true);
  // Moisés Garcia lot stone courtyard
  addBox(urbanGroup, 24.5, 0.28, 32, 0.5, 0.14, 1.5, lotStoneMat, false, true);

  // 4 Surrounding Streets
  // 1. Rua Maripá (NW, z = -22)
  addBox(urbanGroup, 210, 0.06, 12, -5, 0.03, -22, asphaltMat, false, true);
  // 2. Rua do Chumbo (SE, z = +49)
  addBox(urbanGroup, 210, 0.06, 10, -5, 0.03, 49, asphaltMat, false, true);
  // 3. Rua Pirapetinga (SW, x = -57) — offset -4mm to prevent intersection z-fighting
  addBox(urbanGroup, 14, 0.06, 195, -57, 0.026, 6, asphaltMat, false, true);
  // Red curb / bike-parking edge along Rua Pirapetinga
  addBox(
    urbanGroup,
    1.4,
    0.08,
    160,
    -51.2,
    0.044,
    10,
    new THREE.MeshStandardMaterial({ color: 0x993832, roughness: 0.85 }),
    false,
    true
  );
  // 4. Rua Professor Estêvão Pinto (NE, x = +45) — offset -4mm to prevent intersection z-fighting
  addBox(urbanGroup, 12, 0.06, 195, 45, 0.026, 6, asphaltMat, false, true);

  // Subtle dashed center lines on Rua Maripá & Rua Prof. Estêvão Pinto
  for (let x = -48; x <= 42; x += 9) {
    addBox(urbanGroup, 4, 0.02, 0.18, x, 0.072, -22, stripeMat, false, false);
  }
  for (let z = -45; z <= 65; z += 9) {
    addBox(urbanGroup, 0.18, 0.02, 4, 45, 0.072, z, stripeMat, false, false);
  }

  // Across Rua Maripá (NW Club Complex: Tennis Court, Basketball Court, Swimming Pool)
  addBox(urbanGroup, 94, 0.24, 52, -8, 0.12, -54, sidewalkMat, false, true);
  // Tennis Court
  const tennisMat = new THREE.MeshStandardMaterial({
    map: makeTennisCourtTex(),
    roughness: 0.85,
  });
  addBox(urbanGroup, 35, 0.3, 18.5, 9, 0.15, -42, tennisMat, false, true);
  // Basketball / Multi-sport Court
  const basketMat = new THREE.MeshStandardMaterial({
    map: makeBasketballCourtTex(),
    roughness: 0.85,
  });
  addBox(urbanGroup, 17, 0.3, 22, -19, 0.15, -41.5, basketMat, false, true);
  // Covered white-roof sports pavilion
  addBox(
    urbanGroup,
    13,
    5.2,
    17,
    -35.5,
    2.6,
    -40,
    new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.78 }),
    true,
    true
  );
  // Pool Deck & Blue Swimming Pool
  addBox(urbanGroup, 34, 0.28, 19, -5, 0.14, -64, lotStoneMat, false, true);
  const poolWaterMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.18,
    metalness: 0.15,
  });
  addBox(urbanGroup, 21, 0.32, 11.5, -4, 0.16, -64, poolWaterMat, false, true);

  // Rear small green court inside our block
  const miniCourtMat = new THREE.MeshStandardMaterial({ color: 0x3b7a57, roughness: 0.88 });
  addBox(urbanGroup, 12, 0.3, 17, -27, 0.15, 32, miniCourtMat, false, true);

  // Lush green park / garden patches
  addBox(urbanGroup, 20, 0.26, 14, -36, 0.13, -7, grassMat, false, true);
  addBox(urbanGroup, 40, 0.24, 34, 72, 0.12, 14, sidewalkMat, false, true);
  addBox(urbanGroup, 94, 0.24, 38, -2, 0.12, 74, sidewalkMat, false, true);
  addBox(urbanGroup, 36, 0.24, 96, -82, 0.12, 10, sidewalkMat, false, true);

  // Trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.95 });
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0x2d5a27, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0x3a6e32, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0x264d24, roughness: 0.9 }),
  ];
  const treeGroup = new THREE.Group();
  blockGroup.add(treeGroup);

  function addTree(x: number, z: number, scale = 1.0): void {
    const g = new THREE.Group();
    g.position.set(x, 0.2, z);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22 * scale, 0.32 * scale, 2.8 * scale, 6),
      trunkMat
    );
    trunk.position.y = 1.4 * scale;
    trunk.castShadow = true;
    g.add(trunk);

    const mat = leafMats[Math.abs(Math.round(x * 7 + z * 13)) % leafMats.length];
    const offsets: [number, number, number, number][] = [
      [0, 3.6, 0, 2.0],
      [1.1, 3.1, 0.6, 1.45],
      [-1.0, 3.2, -0.5, 1.5],
      [0.2, 4.4, -0.4, 1.35],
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

  const treeCoords: [number, number, number][] = [
    [-12, -14, 1.2],
    [-27, -13, 1.4],
    [-34, -12, 1.5],
    [-40, -14, 1.35],
    [-45, -8, 1.25],
    [14, -14, 1.1],
    [34, -14, 1.3],
    [38, -28, 1.4],
    [30, -32, 1.35],
    [-34, -29, 1.3],
    [-42, -28, 1.2],
    [52, -26, 1.6],
    [56, -18, 1.45],
    [53, 35, 1.25],
    [38, 22, 1.0],
    [19, 43, 1.1],
    [-18, 43, 1.15],
    [-46, 38, 1.25],
    [-47, 22, 1.15],
    [10, -29, 1.1],
  ];
  treeCoords.forEach(([tx, tz, sc]) => addTree(tx, tz, sc));

  // =========================================================================
  // 8. NEIGHBORING BUILDINGS (15 Buildings)
  // =========================================================================
  const neighborsGroup = new THREE.Group();
  blockGroup.add(neighborsGroup);
  const neighborOccluderMeshes: THREE.Object3D[] = [];

  const solarPanelTex = makeSolarPanelTex(false);
  const solarPanelMat = new THREE.MeshStandardMaterial({
    map: solarPanelTex,
    roughness: 0.35,
    metalness: 0.4,
  });
  const roofGrayMat = new THREE.MeshStandardMaterial({ color: 0x7a7f85, roughness: 0.9 });
  const roofTerracottaMat = new THREE.MeshStandardMaterial({ color: 0xb05b3b, roughness: 0.85 });

  function addNeighborBuilding(cfg: NeighborBuildingConfig): void {
    const g = new THREE.Group();
    g.position.set(cfg.x, 0.24, cfg.z);
    if (cfg.rotY) g.rotation.y = cfg.rotY;

    const facadeTex = makeBuildingFacadeTex(
      cfg.wallColor,
      cfg.winColor || '#263445',
      cfg.winCols || 4,
      cfg.winRows || Math.max(3, Math.round(cfg.h / 3.1)),
      cfg.accentStripe ?? null
    );
    const wallMat = new THREE.MeshStandardMaterial({
      map: facadeTex,
      roughness: 0.78,
      metalness: 0.05,
    });
    const topMat = cfg.roofMat || roofGrayMat;

    const mats: THREE.Material[] = [wallMat, wallMat, topMat, wallMat, wallMat, wallMat];
    const body = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d), mats);
    body.position.y = cfg.h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    neighborOccluderMeshes.push(body);

    // Parapet rim
    const parapetMat = new THREE.MeshStandardMaterial({
      color: cfg.parapetColor || cfg.wallColor,
      roughness: 0.8,
    });
    const ph = 0.85;
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.2, ph, 0.35), parapetMat);
    p1.position.set(0, cfg.h + ph / 2, -cfg.d / 2);
    const p2 = p1.clone();
    p2.position.z = cfg.d / 2;
    const p3 = new THREE.Mesh(new THREE.BoxGeometry(0.35, ph, cfg.d + 0.2), parapetMat);
    p3.position.set(-cfg.w / 2, cfg.h + ph / 2, 0);
    const p4 = p3.clone();
    p4.position.x = cfg.w / 2;
    [p1, p2, p3, p4].forEach((m) => {
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    });

    // Optional rooftop machine room
    if (cfg.penthouse !== false) {
      const pw = cfg.w * 0.38;
      const pd = cfg.d * 0.34;
      const ph2 = cfg.penthouseH || 2.8;
      const pent = new THREE.Mesh(new THREE.BoxGeometry(pw, ph2, pd), parapetMat);
      pent.position.set(cfg.pentOx || 0, cfg.h + ph2 / 2, cfg.pentOz || 0);
      pent.castShadow = true;
      pent.receiveShadow = true;
      g.add(pent);
      neighborOccluderMeshes.push(pent);
    }

    // Optional solar panels on roof
    if (cfg.solarPanels) {
      const sp = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w * 0.62, 0.25, cfg.d * 0.45),
        solarPanelMat
      );
      sp.position.set(0, cfg.h + 0.45, -cfg.d * 0.12);
      sp.rotation.x = 0.12;
      g.add(sp);
    }

    // Optional rooftop blue pool
    if (cfg.roofPool) {
      const pool = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 2.4), poolWaterMat);
      pool.position.set(cfg.w * 0.22, cfg.h + 0.2, cfg.d * 0.28);
      g.add(pool);
    }

    // Optional projecting brown vertical tower bay (the 20-story SW tower)
    if (cfg.brownBay) {
      const bayMat = new THREE.MeshStandardMaterial({ color: 0x7c5342, roughness: 0.72 });
      const bay = new THREE.Mesh(new THREE.BoxGeometry(5.6, cfg.h + 2.2, 7.2), bayMat);
      bay.position.set(-cfg.w * 0.42, (cfg.h + 2.2) / 2, -cfg.d * 0.22);
      bay.castShadow = true;
      bay.receiveShadow = true;
      g.add(bay);
      neighborOccluderMeshes.push(bay);
    }

    neighborsGroup.add(g);
  }

  // --- Same Block Neighbors ---
  // 1. Immediate SW 4-story white building
  addNeighborBuilding({
    x: -18.5,
    z: -1.5,
    w: 9.8,
    d: 24.5,
    h: 14.2,
    wallColor: '#dcd9d2',
    winColor: '#374151',
    winCols: 3,
    winRows: 4,
    penthouseH: 2.2,
  });
  // 2. GIANT 20-STORY TOWER (SW / Corner Rua Pirapetinga)
  addNeighborBuilding({
    x: -38.5,
    z: 12.0,
    w: 17.5,
    d: 25.5,
    h: 61.0,
    wallColor: '#d7cabd',
    winColor: '#25313e',
    winCols: 5,
    winRows: 19,
    accentStripe: '#7d5444',
    brownBay: true,
    penthouseH: 4.0,
    roofMat: roofGrayMat,
  });
  // 3. Rear-SW 4-story beige building
  addNeighborBuilding({
    x: -11.5,
    z: 31.5,
    w: 11.5,
    d: 20.0,
    h: 15.0,
    wallColor: '#cfc9be',
    winColor: '#323c47',
    winCols: 4,
    winRows: 5,
    penthouseH: 2.2,
  });
  // 4. Rear-SE 6-story brick-red / terracotta building
  addNeighborBuilding({
    x: 8.5,
    z: 30.0,
    w: 16.5,
    d: 20.5,
    h: 19.5,
    wallColor: '#a65a44',
    winColor: '#28313b',
    winCols: 5,
    winRows: 6,
    roofMat: roofTerracottaMat,
    penthouseH: 3.2,
  });
  // 5. NE-1 Modern charcoal/dark-gray 7-story building w/ solar panels
  addNeighborBuilding({
    x: 24.5,
    z: -6.5,
    w: 13.5,
    d: 17.5,
    h: 24.5,
    wallColor: '#4c5259',
    winColor: '#1e2f42',
    winCols: 4,
    winRows: 7,
    solarPanels: true,
    roofPool: true,
    penthouseH: 2.6,
    pentOz: 3.5,
  });
  // 6. NE-2 Warm taupe 6-story building w/ solar panels
  addNeighborBuilding({
    x: 26.5,
    z: 13.0,
    w: 13.0,
    d: 15.5,
    h: 21.5,
    wallColor: '#8d857b',
    winColor: '#24303e',
    winCols: 4,
    winRows: 6,
    solarPanels: true,
    roofPool: true,
    penthouseH: 2.4,
  });
  // 7. NE-3 Corner 6-story gray residential building
  addNeighborBuilding({
    x: 29.0,
    z: 32.0,
    w: 14.8,
    d: 17.5,
    h: 20.2,
    wallColor: '#989a9e',
    winColor: '#2d3748',
    winCols: 4,
    winRows: 6,
    roofMat: roofTerracottaMat,
    penthouseH: 2.0,
  });

  // --- Across Rua do Chumbo (SE Side) ---
  // 8. Tall 15-story light-gray tower
  addNeighborBuilding({
    x: 22.0,
    z: 68.0,
    w: 17.5,
    d: 21.0,
    h: 46.5,
    wallColor: '#cfd5dc',
    winColor: '#293748',
    winCols: 5,
    winRows: 14,
    roofPool: true,
    penthouseH: 3.5,
  });
  // 9. Mid-rise 6-story cream building across Rua do Chumbo
  addNeighborBuilding({
    x: -2.0,
    z: 66.0,
    w: 15.0,
    d: 17.0,
    h: 19.0,
    wallColor: '#d9d6cf',
    winColor: '#334155',
    winCols: 4,
    winRows: 6,
  });
  // 10. Low-mid building SW across Rua do Chumbo
  addNeighborBuilding({
    x: -24.0,
    z: 67.0,
    w: 16.0,
    d: 18.0,
    h: 22.0,
    wallColor: '#c4beb3',
    winColor: '#2f3a47',
    winCols: 4,
    winRows: 7,
  });

  // --- Across Rua Professor Estêvão Pinto (NE Side) ---
  // 11. Low terracotta-roof building NE
  addNeighborBuilding({
    x: 63.0,
    z: -12.0,
    w: 15.0,
    d: 18.0,
    h: 12.5,
    wallColor: '#d7cfc3',
    winColor: '#364150',
    winCols: 4,
    winRows: 4,
    roofMat: roofTerracottaMat,
    penthouse: false,
  });
  // 12. Low terracotta-roof building NE-SE
  addNeighborBuilding({
    x: 65.0,
    z: 12.0,
    w: 16.0,
    d: 19.0,
    h: 13.5,
    wallColor: '#cfc4b6',
    winColor: '#364150',
    winCols: 4,
    winRows: 4,
    roofMat: roofTerracottaMat,
  });
  // 13. Mid-high brown building NE-NW
  addNeighborBuilding({
    x: 68.0,
    z: -36.0,
    w: 18.0,
    d: 22.0,
    h: 31.0,
    wallColor: '#7a594e',
    winColor: '#242e3b',
    winCols: 5,
    winRows: 10,
  });

  // --- Across Rua Pirapetinga (SW Side) ---
  // 14. Long building across Rua Pirapetinga
  addNeighborBuilding({
    x: -78.0,
    z: 6.0,
    w: 22.0,
    d: 64.0,
    h: 19.5,
    wallColor: '#d4ccc2',
    winColor: '#2b3642',
    winCols: 6,
    winRows: 5,
    accentStripe: '#9a3c32',
    penthouseH: 2.5,
  });

  // --- Far WNW Tower past swimming pool ---
  // 15. Tall brown tower far WNW
  addNeighborBuilding({
    x: -36.0,
    z: -74.0,
    w: 18.0,
    d: 22.0,
    h: 48.0,
    wallColor: '#6f5c52',
    winColor: '#202b38',
    winCols: 5,
    winRows: 15,
    penthouseH: 3.5,
  });

  // =========================================================================
  // 9. EDIFÍCIO MOISÉS GARCIA (Target Building — 12 Floors + Detailed Roof)
  // =========================================================================
  const targetGroup = new THREE.Group();
  blockGroup.add(targetGroup);

  const mgWallMat = new THREE.MeshStandardMaterial({
    color: 0xeceae3,
    roughness: 0.72,
    metalness: 0.02,
  });
  const mgTrimMat = new THREE.MeshStandardMaterial({ color: 0xd9d4c7, roughness: 0.78 });
  const mgBalconySoffitMat = new THREE.MeshStandardMaterial({ color: 0xc99c74, roughness: 0.8 });
  const mgBalconyRailMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d5e,
    roughness: 0.2,
    metalness: 0.45,
    transparent: true,
    opacity: 0.52,
  });
  const mgFrameMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.45,
    metalness: 0.4,
  });
  const mgGlassMat = new THREE.MeshStandardMaterial({
    color: 0x263f59,
    roughness: 0.14,
    metalness: 0.72,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const mgRoofTerracottaMat = new THREE.MeshStandardMaterial({
    color: 0xc67c4e,
    roughness: 0.86,
  });
  const blueTankMat = new THREE.MeshStandardMaterial({
    color: 0x1d6ec2,
    roughness: 0.35,
    metalness: 0.12,
  });

  // Ground Floor / Pilotis (y = 0.24 .. 3.6)
  const groundFloorGroup = new THREE.Group();
  targetGroup.add(groundFloorGroup);
  addBox(
    groundFloorGroup,
    BLDG.width - 1.4,
    BLDG.groundHeight - 0.24,
    BLDG.depth - 2.6,
    0,
    0.24 + (BLDG.groundHeight - 0.24) / 2,
    0.4,
    new THREE.MeshStandardMaterial({ color: 0xc9c3b8, roughness: 0.85 })
  );
  // Entrance canopy facing Rua Maripá (NW, -Z)
  addBox(groundFloorGroup, 6.4, 0.32, 3.2, 0, 3.4, -BLDG.depth / 2 - 0.4, mgTrimMat);
  // Pilotis columns
  const colPositions: [number, number][] = [
    [-BLDG.width / 2 + 0.5, -BLDG.depth / 2 + 0.5],
    [BLDG.width / 2 - 0.5, -BLDG.depth / 2 + 0.5],
    [-BLDG.width / 2 + 0.5, BLDG.depth / 2 - 0.5],
    [BLDG.width / 2 - 0.5, BLDG.depth / 2 - 0.5],
    [-BLDG.width / 2 + 0.5, 0],
    [BLDG.width / 2 - 0.5, 0],
  ];
  colPositions.forEach(([cx, cz]) => {
    addBox(groundFloorGroup, 0.65, BLDG.groundHeight, 0.65, cx, BLDG.groundHeight / 2, cz, mgWallMat);
  });

  // Build all 12 Residential Floors individually (index 1..12)
  const floorGroups: THREE.Group[] = [];
  const exteriorWindowMeshes: THREE.Mesh[] = [];

  function createStandardFloor(floorNum: number): THREE.Group {
    const g = new THREE.Group();
    const yBase = BLDG.groundHeight + (floorNum - 1) * BLDG.floorHeight;
    g.position.y = yBase;

    const W = BLDG.width;
    const D = BLDG.depth;
    const H = BLDG.floorHeight;
    const balD = BLDG.balconyDepth;
    const mainD = D - balD;

    // Main floor volume (recessed from NW front by balconyDepth)
    addBox(g, W, H - 0.14, mainD, 0, (H - 0.14) / 2, balD / 2, mgWallMat, true, true);
    // Floor slab ledge (extends full depth including NW balcony)
    addBox(g, W + 0.18, 0.22, D + 0.12, 0, 0.11, 0, mgTrimMat, true, true);

    // NW Front Balcony (facing Rua Maripá, -Z) — inset 4mm from side/back faces to avoid z-fighting
    addBox(g, 0.34, H - 0.16, balD - 0.01, -W / 2 + 0.18, H / 2, -D / 2 + balD / 2 - 0.005, mgWallMat, true, true);
    addBox(g, 0.34, H - 0.16, balD - 0.01, W / 2 - 0.18, H / 2, -D / 2 + balD / 2 - 0.005, mgWallMat, true, true);
    // Balcony glass railing & top rail
    addBox(g, W - 0.5, 1.05, 0.08, 0, 0.72, -D / 2 + 0.08, mgBalconyRailMat, false, true);
    addBox(g, W - 0.4, 0.08, 0.14, 0, 1.26, -D / 2 + 0.08, mgFrameMat, true, true);
    // Warm soffit ceiling inside balcony
    addBox(g, W - 0.7, 0.06, balD - 0.15, 0, H - 0.06, -D / 2 + balD / 2, mgBalconySoffitMat, false, true);
    // Wide balcony sliding glass doors on recessed NW wall
    const balDoor = addBox(
      g,
      W * 0.68,
      2.15,
      0.12,
      0,
      1.28,
      -D / 2 + balD - 0.04,
      mgGlassMat,
      false,
      false
    );
    exteriorWindowMeshes.push(balDoor);
    addBox(g, W * 0.7, 0.08, 0.16, 0, 2.38, -D / 2 + balD - 0.04, mgFrameMat, false, false);

    // NE Long Facade Windows (+X side — 3 vertical window columns)
    const neZPositions = [-6.2, 0.8, 7.6];
    const neWidths = [3.6, 2.8, 3.4];
    neZPositions.forEach((wz, i) => {
      const win = addBox(g, 0.14, 1.35, neWidths[i], W / 2 + 0.02, 1.62, wz, mgGlassMat, false, false);
      exteriorWindowMeshes.push(win);
      addBox(g, 0.22, 0.1, neWidths[i] + 0.2, W / 2 + 0.04, 0.92, wz, mgFrameMat, false, false);
    });

    // SW Long Facade Windows (-X side)
    const swZPositions = [-5.8, 1.2, 7.4];
    const swWidths = [3.2, 2.4, 3.0];
    swZPositions.forEach((wz, i) => {
      const win = addBox(g, 0.14, 1.28, swWidths[i], -W / 2 - 0.02, 1.62, wz, mgGlassMat, false, false);
      exteriorWindowMeshes.push(win);
      addBox(g, 0.22, 0.1, swWidths[i] + 0.2, -W / 2 - 0.04, 0.96, wz, mgFrameMat, false, false);
    });

    // SE Rear Facade Windows (+Z side)
    [-3.8, 3.8].forEach((wx) => {
      const win = addBox(g, 3.8, 1.35, 0.14, wx, 1.62, D / 2 + 0.02, mgGlassMat, false, false);
      exteriorWindowMeshes.push(win);
      addBox(g, 4.0, 0.1, 0.22, wx, 0.92, D / 2 + 0.04, mgFrameMat, false, false);
    });

    targetGroup.add(g);
    return g;
  }

  for (let f = 1; f <= BLDG.numFloors; f++) {
    floorGroups[f] = createStandardFloor(f);
  }

  // Roof Structure (Terracotta deck + Raised NW-SW White Machine Room + 4 Blue Water Tanks)
  const roofGroup = new THREE.Group();
  roofGroup.position.y = BLDG.totalRoofY;
  targetGroup.add(roofGroup);

  addBox(roofGroup, BLDG.width + 0.24, 0.3, BLDG.depth + 0.18, 0, 0.15, 0, mgTrimMat, true, true);
  addBox(roofGroup, BLDG.width - 0.6, 0.16, BLDG.depth - 0.6, 0, 0.34, 0, mgRoofTerracottaMat, false, true);

  const ph = BLDG.parapetHeight;
  addBox(roofGroup, BLDG.width + 0.1, ph, 0.45, 0, ph / 2 + 0.2, -BLDG.depth / 2 + 0.2, mgRoofTerracottaMat);
  addBox(roofGroup, BLDG.width + 0.1, ph, 0.45, 0, ph / 2 + 0.2, BLDG.depth / 2 - 0.2, mgRoofTerracottaMat);
  addBox(roofGroup, 0.45, ph, BLDG.depth + 0.1, -BLDG.width / 2 + 0.2, ph / 2 + 0.2, 0, mgRoofTerracottaMat);
  addBox(roofGroup, 0.45, ph, BLDG.depth + 0.1, BLDG.width / 2 - 0.2, ph / 2 + 0.2, 0, mgRoofTerracottaMat);

  // Raised White Water-Tank / Elevator Penthouse
  const pentW = 7.4;
  const pentD = 10.6;
  const pentH = 4.0;
  const pentX = -2.4;
  const pentZ = -3.8;
  addBox(roofGroup, pentW, pentH, pentD, pentX, pentH / 2 + 0.3, pentZ, mgWallMat, true, true);
  addBox(roofGroup, pentW + 0.3, 0.8, 0.3, pentX, pentH + 0.6, pentZ - pentD / 2, mgWallMat);
  addBox(roofGroup, pentW + 0.3, 0.8, 0.3, pentX, pentH + 0.6, pentZ + pentD / 2, mgWallMat);
  addBox(roofGroup, 0.3, 0.8, pentD + 0.3, pentX - pentW / 2, pentH + 0.6, pentZ, mgWallMat);
  addBox(roofGroup, 0.3, 0.8, pentD + 0.3, pentX + pentW / 2, pentH + 0.6, pentZ, mgWallMat);

  // 4 Royal Blue Water Tanks (2x2 cluster)
  const tankOffsets: [number, number][] = [
    [-1.55, -1.55],
    [1.55, -1.55],
    [-1.55, 1.55],
    [1.55, 1.55],
  ];
  tankOffsets.forEach(([ox, oz]) => {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.32, 1.75, 18), blueTankMat);
    tank.position.set(pentX + ox, pentH + 0.95, pentZ + oz);
    tank.castShadow = true;
    tank.receiveShadow = true;
    roofGroup.add(tank);

    const lid = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.24, 0.24, 18), blueTankMat);
    lid.position.set(pentX + ox, pentH + 1.9, pentZ + oz);
    roofGroup.add(lid);
  });

  // =========================================================================
  // 10. WALKABLE DETAILED APARTMENT INTERIOR MODULE
  // =========================================================================
  const interiorGroup = new THREE.Group();
  interiorGroup.visible = false;
  targetGroup.add(interiorGroup);

  const interiorPointLights: THREE.PointLight[] = [];
  const woodFloorMat = new THREE.MeshStandardMaterial({
    map: makeWoodFloorTex(),
    roughness: 0.55,
    metalness: 0.04,
  });
  const balTileMat = new THREE.MeshStandardMaterial({
    map: makeTileTex('#d4cdc1', '#b4ac9e'),
    roughness: 0.68,
  });
  const kitchenTileMat = new THREE.MeshStandardMaterial({
    map: makeTileTex('#e2e5e9', '#c8cfd8'),
    roughness: 0.52,
  });
  const intWallMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.88 });
  const intCeilingMat = new THREE.MeshStandardMaterial({ color: 0xfafaf8, roughness: 0.92 });
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x5c6b7a, roughness: 0.88 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.85 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4b34, roughness: 0.62 });
  const rugMat = new THREE.MeshStandardMaterial({ color: 0xdad4c8, roughness: 0.96 });
  const bedSheetMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.9 });
  const bedBlanketMat = new THREE.MeshStandardMaterial({ color: 0x4b6a82, roughness: 0.92 });
  const counterMat = new THREE.MeshStandardMaterial({
    color: 0x2f353d,
    roughness: 0.35,
    metalness: 0.1,
  });
  const clearGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8eefc,
    transparent: true,
    opacity: 0.2,
    roughness: 0.08,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });

  function buildWalkableApartment(): void {
    const W = BLDG.width; // 15.6 (-7.8 .. +7.8)
    const D = BLDG.depth; // 24.8 (-12.4 .. +12.4)
    const H = BLDG.floorHeight; // 3.0
    const balD = BLDG.balconyDepth; // 2.2
    const t = 0.24; // exterior wall thickness

    // Floor Slabs (non-coplanar clearance)
    addBox(interiorGroup, W, 0.18, balD - 0.006, 0, 0.09, -D / 2 + balD / 2 - 0.003, balTileMat, true, true);
    addBox(interiorGroup, W, 0.18, D - balD - 0.006, 0, 0.09, balD / 2 + 0.003, woodFloorMat, true, true);
    addBox(interiorGroup, 6.2, 0.02, 11.8, -4.5, 0.195, 6.0, kitchenTileMat, false, true);

    // Ceiling slab (Casts true ceiling & overhang shadow)
    addBox(interiorGroup, W + 0.18, 0.22, D + 0.12, 0, H - 0.11, 0, intCeilingMat, true, true);

    function addWallWithOpeningsX(
      zPos: number,
      xStart: number,
      xEnd: number,
      openings: WallOpeningX[]
    ): void {
      const sorted = openings.slice().sort((a, b) => a.x1 - b.x1);
      let cursor = xStart;
      sorted.forEach((op) => {
        if (op.x1 > cursor + 0.02) {
          const segW = op.x1 - cursor;
          addBox(interiorGroup, segW, H - 0.18, t, cursor + segW / 2, H / 2, zPos, intWallMat, true, true);
        }
        const opW = op.x2 - op.x1;
        const opCx = (op.x1 + op.x2) / 2;
        if (op.sill > 0.18) {
          const sh = op.sill - 0.18;
          addBox(interiorGroup, opW, sh, t, opCx, 0.18 + sh / 2, zPos, intWallMat, true, true);
        }
        if (op.head < H - 0.18) {
          const lh = H - 0.18 - op.head;
          addBox(interiorGroup, opW, lh, t, opCx, op.head + lh / 2, zPos, intWallMat, true, true);
        }
        addBox(interiorGroup, opW, 0.06, t + 0.04, opCx, op.sill, zPos, mgFrameMat, true, true);
        addBox(interiorGroup, opW, 0.06, t + 0.04, opCx, op.head, zPos, mgFrameMat, true, true);
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(opW, op.head - op.sill), clearGlassMat);
        glass.position.set(opCx, (op.sill + op.head) / 2, zPos);
        interiorGroup.add(glass);
        cursor = op.x2;
      });
      if (xEnd > cursor + 0.02) {
        const segW = xEnd - cursor;
        addBox(interiorGroup, segW, H - 0.18, t, cursor + segW / 2, H / 2, zPos, intWallMat, true, true);
      }
    }

    function addWallWithOpeningsZ(
      xPos: number,
      zStart: number,
      zEnd: number,
      openings: WallOpeningZ[]
    ): void {
      const sorted = openings.slice().sort((a, b) => a.z1 - b.z1);
      let cursor = zStart;
      sorted.forEach((op) => {
        if (op.z1 > cursor + 0.02) {
          const segD = op.z1 - cursor;
          addBox(interiorGroup, t, H - 0.18, segD, xPos, H / 2, cursor + segD / 2, intWallMat, true, true);
        }
        const opD = op.z2 - op.z1;
        const opCz = (op.z1 + op.z2) / 2;
        if (op.sill > 0.18) {
          const sh = op.sill - 0.18;
          addBox(interiorGroup, t, sh, opD, xPos, 0.18 + sh / 2, opCz, intWallMat, true, true);
        }
        if (op.head < H - 0.18) {
          const lh = H - 0.18 - op.head;
          addBox(interiorGroup, t, lh, opD, xPos, op.head + lh / 2, opCz, intWallMat, true, true);
        }
        addBox(interiorGroup, t + 0.04, 0.06, opD, xPos, op.sill, opCz, mgFrameMat, true, true);
        addBox(interiorGroup, t + 0.04, 0.06, opD, xPos, op.head, opCz, mgFrameMat, true, true);
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(opD, op.head - op.sill), clearGlassMat);
        glass.rotation.y = Math.PI / 2;
        glass.position.set(xPos, (op.sill + op.head) / 2, opCz);
        interiorGroup.add(glass);
        cursor = op.z2;
      });
      if (zEnd > cursor + 0.02) {
        const segD = zEnd - cursor;
        addBox(interiorGroup, t, H - 0.18, segD, xPos, H / 2, cursor + segD / 2, intWallMat, true, true);
      }
    }

    // 1. NW Wall (Recessed behind balcony, z = -10.2)
    addWallWithOpeningsX(-D / 2 + balD, -W / 2, W / 2, [
      { x1: -5.4, x2: 5.4, sill: 0.18, head: 2.42 },
    ]);
    // Balcony side wing walls + glass balustrade
    addBox(interiorGroup, 0.3, H - 0.18, balD, -W / 2 + 0.15, H / 2, -D / 2 + balD / 2, mgWallMat, true, true);
    addBox(interiorGroup, 0.3, H - 0.18, balD, W / 2 - 0.15, H / 2, -D / 2 + balD / 2, mgWallMat, true, true);
    addBox(interiorGroup, W - 0.5, 1.04, 0.06, 0, 0.7, -D / 2 + 0.08, mgBalconyRailMat, false, true);
    addBox(interiorGroup, W - 0.4, 0.07, 0.12, 0, 1.24, -D / 2 + 0.08, mgFrameMat, true, true);

    // 2. SE Rear Wall (z = +12.4)
    addWallWithOpeningsX(D / 2 - t / 2, -W / 2, W / 2, [
      { x1: -5.7, x2: -1.9, sill: 0.92, head: 2.34 },
      { x1: 1.9, x2: 5.7, sill: 0.92, head: 2.34 },
    ]);

    // 3. NE Long Wall (x = +7.8)
    addWallWithOpeningsZ(W / 2 - t / 2, -D / 2 + balD, D / 2, [
      { z1: -8.0, z2: -4.2, sill: 0.92, head: 2.34 },
      { z1: -0.9, z2: 2.5, sill: 0.92, head: 2.34 },
      { z1: 5.8, z2: 9.4, sill: 0.92, head: 2.34 },
    ]);

    // 4. SW Long Wall (x = -7.8)
    addWallWithOpeningsZ(-W / 2 + t / 2, -D / 2 + balD, D / 2, [
      { z1: -7.6, z2: -4.2, sill: 0.92, head: 2.34 },
      { z1: -0.3, z2: 2.7, sill: 1.05, head: 2.3 },
      { z1: 5.8, z2: 9.0, sill: 1.05, head: 2.3 },
    ]);

    // Interior Partition Walls
    addBox(interiorGroup, 4.6, H - 0.2, 0.16, 5.4, H / 2, -1.8, intWallMat, true, true);
    addBox(interiorGroup, 4.4, H - 0.2, 0.16, -5.5, H / 2, -1.8, intWallMat, true, true);
    addBox(interiorGroup, 6.1, H - 0.2, 0.16, 4.6, H / 2, 4.4, intWallMat, true, true);
    addBox(interiorGroup, 0.16, H - 0.2, 4.2, 1.5, H / 2, 1.4, intWallMat, true, true);
    addBox(interiorGroup, 0.16, H - 0.2, 5.2, 1.5, H / 2, 9.6, intWallMat, true, true);
    addBox(interiorGroup, 0.16, H - 0.2, 6.2, -1.5, H / 2, 9.0, intWallMat, true, true);

    // --- Furniture ---
    // 1. Living Room (Sala de Estar/Jantar)
    addBox(interiorGroup, 4.8, 0.03, 3.6, 1.2, 0.2, -6.4, rugMat, false, true);
    // L-Shaped Modern Sofa
    addBox(interiorGroup, 3.2, 0.42, 0.95, 1.4, 0.4, -4.7, sofaMat, true, true);
    addBox(interiorGroup, 3.2, 0.48, 0.22, 1.4, 0.78, -4.3, sofaMat, true, true);
    addBox(interiorGroup, 0.95, 0.42, 1.9, 2.55, 0.4, -5.6, sofaMat, true, true);
    addBox(interiorGroup, 0.45, 0.32, 0.18, 0.6, 0.72, -4.55, cushionMat, true, true);
    addBox(interiorGroup, 0.45, 0.32, 0.18, 2.0, 0.72, -4.55, cushionMat, true, true);
    // Coffee Table
    addBox(interiorGroup, 1.35, 0.08, 0.8, 1.0, 0.56, -6.5, darkWoodMat, true, true);
    addBox(interiorGroup, 1.1, 0.36, 0.6, 1.0, 0.36, -6.5, counterMat, true, true);
    // Dining Table + 6 Chairs
    addBox(interiorGroup, 2.2, 0.08, 1.1, -4.2, 0.94, -6.2, darkWoodMat, true, true);
    addBox(interiorGroup, 1.5, 0.74, 0.45, -4.2, 0.55, -6.2, counterMat, true, true);
    [-4.9, -4.2, -3.5].forEach((cx) => {
      addBox(interiorGroup, 0.44, 0.46, 0.44, cx, 0.42, -5.4, mgTrimMat, true, true);
      addBox(interiorGroup, 0.44, 0.46, 0.44, cx, 0.42, -7.0, mgTrimMat, true, true);
    });

    // 2. Varanda NW Outdoor Furniture
    addBox(interiorGroup, 0.72, 0.42, 0.72, -2.8, 0.4, -11.3, darkWoodMat, true, true);
    addBox(interiorGroup, 0.72, 0.42, 0.72, 2.8, 0.4, -11.3, darkWoodMat, true, true);
    addBox(interiorGroup, 0.65, 0.46, 0.65, 0, 0.42, -11.3, darkWoodMat, true, true);
    // Potted plant on balcony
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.48, 10), roofTerracottaMat);
    pot.position.set(6.2, 0.44, -11.3);
    pot.castShadow = true;
    interiorGroup.add(pot);
    const plant = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 1), leafMats[0]);
    plant.position.set(6.2, 0.95, -11.3);
    plant.castShadow = true;
    interiorGroup.add(plant);

    // 3. Quarto NE
    addBox(interiorGroup, 1.75, 0.48, 2.05, 4.6, 0.43, 1.3, bedSheetMat, true, true);
    addBox(interiorGroup, 1.78, 0.24, 1.3, 4.6, 0.58, 1.65, bedBlanketMat, true, true);
    addBox(interiorGroup, 0.6, 0.52, 0.45, 6.2, 0.45, 0.2, darkWoodMat, true, true);

    // 4. Suíte Master SE
    addBox(interiorGroup, 2.0, 0.5, 2.15, 4.6, 0.44, 8.2, bedSheetMat, true, true);
    addBox(interiorGroup, 2.04, 0.26, 1.35, 4.6, 0.6, 8.6, cushionMat, true, true);
    addBox(interiorGroup, 1.5, 0.06, 0.68, 4.2, 0.92, 11.4, darkWoodMat, true, true);

    // 5. Cozinha SW
    addBox(interiorGroup, 0.72, 0.92, 5.4, -7.1, 0.64, 2.0, counterMat, true, true);
    addBox(interiorGroup, 2.8, 0.92, 0.72, -5.2, 0.64, 4.4, counterMat, true, true);

    // Warm Interior Ceiling Point Lights (decay = 0 to match r147 lighting intensities)
    const lampPositions: [number, number, number][] = [
      [0.4, 2.65, -6.2],
      [4.5, 2.65, 1.2],
      [4.5, 2.65, 8.2],
      [-4.5, 2.65, 2.0],
    ];
    const fixtureMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
    lampPositions.forEach(([lx, ly, lz]) => {
      const pt = new THREE.PointLight(0xffdfb0, 0, 14, 0);
      pt.position.set(lx, ly, lz);
      interiorGroup.add(pt);
      interiorPointLights.push(pt);

      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12), fixtureMat);
      disc.position.set(lx, 2.75, lz);
      interiorGroup.add(disc);
    });
  }
  buildWalkableApartment();

  // =========================================================================
  // 11. BUILDING / FLOOR HIGHLIGHT OVERLAY
  // =========================================================================
  const highlightGroup = new THREE.Group();
  targetGroup.add(highlightGroup);

  const baseOutlineBoxGeo = new THREE.BoxGeometry(
    BLDG.width + 0.9,
    BLDG.totalRoofY + 0.6,
    BLDG.depth + 0.9
  );
  const baseOutlineGeo = new THREE.EdgesGeometry(baseOutlineBoxGeo);
  baseOutlineBoxGeo.dispose();
  const baseOutlineMat = new THREE.LineBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.72,
  });
  const wholeBldgOutline = new THREE.LineSegments(baseOutlineGeo, baseOutlineMat);
  wholeBldgOutline.position.y = (BLDG.totalRoofY + 0.6) / 2;
  highlightGroup.add(wholeBldgOutline);

  const floorBandGroup = new THREE.Group();
  const bandGeo = new THREE.BoxGeometry(
    BLDG.width + 0.75,
    BLDG.floorHeight + 0.08,
    BLDG.depth + 0.75
  );
  const bandFillMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const bandFill = new THREE.Mesh(bandGeo, bandFillMat);
  const bandEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(bandGeo),
    new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.95 })
  );
  floorBandGroup.add(bandFill, bandEdges);
  floorBandGroup.visible = false;
  highlightGroup.add(floorBandGroup);

  // =========================================================================
  // 12. STREET LABELS
  // =========================================================================
  const streetLabelsGroup = new THREE.Group();
  blockGroup.add(streetLabelsGroup);

  const streetsMeta = [
    { name: 'Rua Maripá', x: -2, y: 2.8, z: -22 },
    { name: 'Rua do Chumbo', x: 2, y: 2.8, z: 49.5 },
    { name: 'Rua Pirapetinga', x: -57, y: 2.8, z: 10 },
    { name: 'Rua Prof. Estêvão Pinto', x: 45, y: 2.8, z: 12 },
  ];
  streetsMeta.forEach((s) => {
    const sp = makeStreetLabelSprite(s.name);
    sp.position.set(s.x, s.y, s.z);
    streetLabelsGroup.add(sp);
  });

  // =========================================================================
  // 14. REAL-TIME RAYCASTED FACADE INSOLATION DIAGNOSTICS
  // =========================================================================
  const raycaster = new THREE.Raycaster();
  raycaster.far = 260;

  const FACADES: FacadeDef[] = [
    {
      id: 'NW',
      localNormal: new THREE.Vector3(0, 0, -1),
      axis: 'x',
      span: BLDG.width * 0.72,
      fixed: -BLDG.depth / 2 - 0.35,
    },
    {
      id: 'NE',
      localNormal: new THREE.Vector3(1, 0, 0),
      axis: 'z',
      span: BLDG.depth * 0.72,
      fixed: BLDG.width / 2 + 0.35,
    },
    {
      id: 'SE',
      localNormal: new THREE.Vector3(0, 0, 1),
      axis: 'x',
      span: BLDG.width * 0.72,
      fixed: BLDG.depth / 2 + 0.35,
    },
    {
      id: 'SW',
      localNormal: new THREE.Vector3(-1, 0, 0),
      axis: 'z',
      span: BLDG.depth * 0.72,
      fixed: -BLDG.width / 2 - 0.35,
    },
  ];

  const qBlock = new THREE.Quaternion().setFromAxisAngle(UP_AXIS, blockRotRad);

  function evaluateFacades(
    sunDir: THREE.Vector3,
    elevation: number,
    selectedFloor: number
  ): Record<string, FacadeDiagnostic> {
    blockGroup.updateMatrixWorld(true);

    const sampleHeights =
      selectedFloor > 0
        ? [BLDG.groundHeight + (selectedFloor - 1) * BLDG.floorHeight + 1.5]
        : [
            BLDG.groundHeight + 1 * BLDG.floorHeight + 1.5, // 2º andar
            BLDG.groundHeight + 5 * BLDG.floorHeight + 1.5, // 6º andar
            BLDG.groundHeight + 10 * BLDG.floorHeight + 1.5, // 11º andar
          ];

    const result: Record<string, FacadeDiagnostic> = {};

    FACADES.forEach((fac) => {
      if (elevation <= 0.4) {
        result[fac.id] = { status: 'night', ratio: 0 };
        return;
      }

      const worldNormal = fac.localNormal.clone().applyQuaternion(qBlock).normalize();
      const dot = worldNormal.dot(sunDir);
      if (dot <= 0.025) {
        result[fac.id] = { status: 'self', ratio: 0 };
        return;
      }

      let total = 0;
      let unblocked = 0;
      const hSamples = [-0.36, 0, 0.36];
      for (const y of sampleHeights) {
        for (const f of hSamples) {
          total++;
          if (!neighborsGroup.visible) {
            unblocked++;
            continue;
          }
          const localPt =
            fac.axis === 'x'
              ? new THREE.Vector3(f * fac.span, y, fac.fixed)
              : new THREE.Vector3(fac.fixed, y, f * fac.span);
          const worldPt = localPt.applyMatrix4(blockGroup.matrixWorld);
          raycaster.set(worldPt, sunDir);
          const hits = raycaster.intersectObjects(neighborOccluderMeshes, false);
          if (hits.length === 0) unblocked++;
        }
      }

      const ratio = total > 0 ? unblocked / total : 0;
      const pct = Math.round(ratio * 100);
      if (pct >= 75) {
        result[fac.id] = { status: 'direct', ratio };
      } else if (pct > 0) {
        result[fac.id] = { status: 'partial', ratio };
      } else {
        result[fac.id] = { status: 'neighbor', ratio: 0 };
      }
    });

    return result;
  }

  // =========================================================================
  // HELPERS: COORDINATES, CAMERAS, WALK SPOTS, FLOOR VISIBILITY & DISPOSE
  // =========================================================================
  function localToWorld(x: number, y: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(x, y, z).applyAxisAngle(UP_AXIS, blockRotRad);
  }

  function getCameraPreset(presetKey: string, selectedFloor: number): CameraTargetPair {
    const focusY =
      selectedFloor > 0
        ? BLDG.groundHeight + (selectedFloor - 0.5) * BLDG.floorHeight
        : 20;

    switch (presetKey) {
      case 'top':
        return {
          pos: new THREE.Vector3(0, 168, 2.5),
          look: new THREE.Vector3(0, 0, 0),
        };
      case 'nw':
        return {
          pos: localToWorld(0, focusY + 8, -62),
          look: localToWorld(0, focusY, 0),
        };
      case 'ne':
        return {
          pos: localToWorld(64, focusY + 8, 0),
          look: localToWorld(0, focusY, 0),
        };
      case 'se':
        return {
          pos: localToWorld(0, focusY + 12, 66),
          look: localToWorld(0, focusY, 0),
        };
      case 'sw':
        return {
          pos: localToWorld(-66, focusY + 16, -6),
          look: localToWorld(0, focusY, 0),
        };
      case 'aerial':
      default:
        return {
          pos: localToWorld(28, 86, -86),
          look: localToWorld(-3, 14, 4),
        };
    }
  }

  function getWalkSpot(roomKey: string, selectedFloor: number): CameraTargetPair {
    const rm = INTERIOR_ROOMS[roomKey] ?? INTERIOR_ROOMS.sala;
    const floor = Math.max(1, Math.min(BLDG.numFloors, selectedFloor || 6));
    const floorY = BLDG.groundHeight + (floor - 1) * BLDG.floorHeight;
    const worldPos = localToWorld(rm.pos[0], floorY + rm.pos[1], rm.pos[2]);
    const worldDir = localToWorld(rm.look[0], floorY + rm.look[1], rm.look[2])
      .sub(worldPos)
      .normalize();
    const worldTarget = worldPos.clone().addScaledVector(worldDir, 0.45);
    return { pos: worldPos, look: worldTarget };
  }

  function applyFloorState(
    selectedFloor: number,
    interiorMode: boolean,
    showHighlight: boolean
  ): void {
    for (let f = 1; f <= BLDG.numFloors; f++) {
      floorGroups[f].visible = true;
    }

    if (interiorMode) {
      const f = Math.max(1, Math.min(BLDG.numFloors, selectedFloor || 6));
      floorGroups[f].visible = false;
      interiorGroup.visible = true;
      interiorGroup.position.y = BLDG.groundHeight + (f - 1) * BLDG.floorHeight;
      highlightGroup.visible = false;
    } else {
      interiorGroup.visible = false;
      highlightGroup.visible = showHighlight;
      if (selectedFloor > 0) {
        wholeBldgOutline.visible = false;
        floorBandGroup.visible = true;
        floorBandGroup.position.y =
          BLDG.groundHeight + (selectedFloor - 0.5) * BLDG.floorHeight;
      } else {
        wholeBldgOutline.visible = true;
        floorBandGroup.visible = false;
      }
    }
  }

  function setHighlightVisible(visible: boolean): void {
    highlightGroup.visible = visible;
  }

  function dispose(): void {
    const disposedGeometries = new Set<THREE.BufferGeometry>();
    const disposedMaterials = new Set<THREE.Material>();
    const disposedTextures = new Set<THREE.Texture>();

    rootGroup.traverse((obj) => {
      const renderable = obj as THREE.Object3D & {
        geometry?: THREE.BufferGeometry;
        material?: THREE.Material | THREE.Material[];
      };

      if (renderable.geometry && !disposedGeometries.has(renderable.geometry)) {
        disposedGeometries.add(renderable.geometry);
        renderable.geometry.dispose();
      }

      if (renderable.material) {
        if (Array.isArray(renderable.material)) {
          renderable.material.forEach((m) =>
            disposeMaterial(m, disposedMaterials, disposedTextures)
          );
        } else {
          disposeMaterial(renderable.material, disposedMaterials, disposedTextures);
        }
      }
    });
  }

  return {
    rootGroup,
    blockGroup,
    neighborsGroup,
    streetLabelsGroup,
    neighborOccluderMeshes,
    exteriorWindowMeshes,
    interiorPointLights,
    localToWorld,
    getCameraPreset,
    getWalkSpot,
    evaluateFacades,
    applyFloorState,
    setHighlightVisible,
    dispose,
  };
}
