import type * as THREE from 'three';

export type PropertyId = 'maripa' | 'bellevue';
export type LampsMode = 'auto' | 'on' | 'off';
export type SpeedMultiplier = 0.5 | 1 | 2 | 4;
export type MobileTab = 'date' | 'floor' | 'cam' | 'info' | null;
export type FacadeStatus = 'direct' | 'partial' | 'neighbor' | 'self' | 'night';

export interface SiteConfig {
  lat: number;
  lon: number;
  tz: number;
  blockRotDeg: number;
  blockRotRad: number;
}

export interface SolarPosition {
  elevation: number;
  azimuth: number;
  decl: number;
}

export interface SunriseSunset {
  sunriseMin: number;
  sunsetMin: number;
  dayLengthMin: number;
}

export interface FacadeDiagnostic {
  status: FacadeStatus;
  ratio: number;
}

export interface FacadeMeta {
  key: string;
  label: string;
  sublabel: string;
}

export interface CameraPresetDef {
  key: string;
  label: string;
  shortLabel?: string;
}

export interface WalkSpotDef {
  key: string;
  label: string;
  posLocal: [number, number, number];
  lookLocal: [number, number, number];
}

export interface ZoneDef {
  key: string;
  label: string;
}

export interface WalkBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface PropertyConfig {
  id: PropertyId;
  selectLabel: string;
  title: string;
  subtitle: string;
  loaderSubtitle: string;
  mobileTitle: string;
  site: SiteConfig;
  mode: 'floors' | 'zones';
  numFloors?: number;
  defaultFloor?: number;
  zones?: ZoneDef[];
  defaultZone?: string;
  facades: FacadeMeta[];
  cameraPresets: CameraPresetDef[];
  walkSpots: WalkSpotDef[];
  defaultWalkSpot: string;
  walkBounds: WalkBounds;
  arcRadius: number;
  rayTargetLocal: [number, number, number];
  controlsMinDistance: number;
  controlsMaxDistance: number;
  initialTarget: [number, number, number];
  shadowHalfSpanExterior: number;
  shadowHalfSpanInterior: number;
  interiorTitle: string;
  interiorCtaLabel: string;
  interiorExitLabel: string;
  fourthLayerLabel: string;
  fourthLayerKey: 'showHighlight' | 'hideRoofs';
}

export interface LayerState {
  showSolarPath: boolean;
  showNeighbors: boolean;
  showStreets: boolean;
  showHighlight: boolean;
  hideRoofs: boolean;
}

export interface SolarAppState extends LayerState {
  propertyId: PropertyId;
  dayOfYear: number;
  minutes: number;
  playing: boolean;
  speed: SpeedMultiplier;
  selectedFloor: number; // 0 = whole building, 1..12 = floor
  lastActiveFloor: number;
  selectedZone: string;
  interiorMode: boolean;
  interiorRoom: string;
  interiorFov: 82 | 50;
  interiorLampsMode: LampsMode;
  activeCamPreset: string;
  exposure: number;
}

export const DEFAULT_EXPOSURE = 2.05;
export const EXPOSURE_MIN = 0.5;
export const EXPOSURE_MAX = 2.5;
export const EXPOSURE_STEP = 0.05;
export const SHOW_EXPOSURE_CONTROL = false;

export interface TelemetrySnapshot {
  sunPos: SolarPosition;
  sunriseSunset: SunriseSunset;
  facadeDiag: Record<string, FacadeDiagnostic>;
  compassHeadingDeg: number;
  compassCardinal: string;
}

export interface CameraTargetPair {
  pos: THREE.Vector3;
  look: THREE.Vector3;
}

export interface PropertySceneHandle {
  rootGroup: THREE.Group;
  blockGroup: THREE.Group;
  neighborsGroup: THREE.Group;
  streetLabelsGroup: THREE.Group;
  neighborOccluderMeshes: THREE.Object3D[];
  exteriorWindowMeshes: THREE.Mesh[];
  interiorPointLights: THREE.PointLight[];
  localToWorld(x: number, y: number, z: number): THREE.Vector3;
  getCameraPreset(presetKey: string, selectedFloor: number): CameraTargetPair;
  getWalkSpot(roomKey: string, selectedFloor: number): CameraTargetPair;
  evaluateFacades(
    sunDir: THREE.Vector3,
    elevation: number,
    selectedFloor: number
  ): Record<string, FacadeDiagnostic>;
  applyFloorState?(
    selectedFloor: number,
    interiorMode: boolean,
    showHighlight: boolean
  ): void;
  applyZoneState?(selectedZone: string, showHighlight: boolean): void;
  setRoofsHidden?(hidden: boolean): void;
  setHighlightVisible?(visible: boolean): void;
  dispose(): void;
}
