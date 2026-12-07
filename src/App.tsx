import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PROPERTIES } from './config/properties';
import {
  DEFAULT_EXPOSURE,
  EXPOSURE_MAX,
  EXPOSURE_MIN,
  type LampsMode,
  type LayerState,
  type MobileTab,
  type PropertyId,
  type SolarAppState,
  type SpeedMultiplier,
  type TelemetrySnapshot,
} from './types/solar';
import { SolarCanvas, type SolarCanvasHandle } from './components/SolarCanvas';
import { Loader } from './components/Loader';
import { DesktopSidebar } from './components/DesktopSidebar';
import { TelemetryHud } from './components/TelemetryHud';
import { InteriorBar } from './components/InteriorBar';
import { CompassWidget, type CompassWidgetHandle } from './components/CompassWidget';
import { MobileHud } from './components/MobileHud';
import { TooltipProvider } from './components/ui/tooltip';

function getInitialPropertyId(): PropertyId {
  const params = new URLSearchParams(window.location.search);
  const loc = params.get('local');
  if (loc === 'bellevue') return 'bellevue';
  return 'maripa';
}

function createInitialState(propertyId: PropertyId): SolarAppState {
  const prop = PROPERTIES[propertyId];
  return {
    propertyId,
    dayOfYear: 172, // 21 Jun (Solstício de Inverno)
    minutes: 570, // 09:30
    playing: false,
    speed: 1,
    selectedFloor: prop.defaultFloor ?? 0,
    lastActiveFloor: 6,
    selectedZone: prop.defaultZone ?? 'all',
    interiorMode: false,
    interiorRoom: prop.defaultWalkSpot,
    interiorFov: 82,
    interiorLampsMode: 'auto',
    showSolarPath: true,
    showNeighbors: true,
    showStreets: true,
    showHighlight: propertyId === 'maripa',
    hideRoofs: false,
    activeCamPreset: 'aerial',
    exposure: DEFAULT_EXPOSURE,
  };
}

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  sunPos: { elevation: 30, azimuth: 45, decl: -23.4 },
  sunriseSunset: { sunriseMin: 390, sunsetMin: 1050, dayLengthMin: 660 },
  facadeDiag: {},
  compassHeadingDeg: 0,
  compassCardinal: 'N',
};

const LAMPS_ORDER: LampsMode[] = ['auto', 'on', 'off'];

export const App: React.FC = () => {
  const [state, setState] = useState<SolarAppState>(() =>
    createInitialState(getInitialPropertyId())
  );
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(INITIAL_TELEMETRY);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>(null);
  const [loaderVisible, setLoaderVisible] = useState(true);

  const canvasRef = useRef<SolarCanvasHandle | null>(null);
  const compassRef = useRef<CompassWidgetHandle | null>(null);
  const property = PROPERTIES[state.propertyId];

  useEffect(() => {
    document.title = `Estudo Solar 3D — ${property.subtitle}`;
  }, [property.subtitle]);

  const handleReady = useCallback(() => {
    window.setTimeout(() => {
      setLoaderVisible(false);
    }, 350);
  }, []);

  const handleTelemetry = useCallback((snapshot: TelemetrySnapshot) => {
    setTelemetry(snapshot);
  }, []);

  const handleCompass = useCallback((headingDeg: number, cardinal: string) => {
    compassRef.current?.setHeading(headingDeg, cardinal);
  }, []);

  const handleTimeTick = useCallback((newMinutes: number) => {
    setState((prev) => ({ ...prev, minutes: newMinutes }));
  }, []);

  const handleChangeProperty = useCallback((nextId: PropertyId) => {
    const nextProp = PROPERTIES[nextId];
    setState((prev) => ({
      ...prev,
      propertyId: nextId,
      selectedFloor: nextProp.defaultFloor ?? 0,
      selectedZone: nextProp.defaultZone ?? 'all',
      interiorMode: false,
      interiorRoom: nextProp.defaultWalkSpot,
      showHighlight: nextId === 'maripa',
      hideRoofs: false,
      activeCamPreset: 'aerial',
    }));
    const url = new URL(window.location.href);
    if (nextId === 'maripa') {
      url.searchParams.delete('local');
    } else {
      url.searchParams.set('local', nextId);
    }
    window.history.replaceState({}, '', url.toString());
  }, []);

  const handleSetDayOfYear = useCallback((doy: number) => {
    const clamped = Math.max(1, Math.min(365, Math.round(doy)));
    setState((prev) => ({ ...prev, dayOfYear: clamped }));
  }, []);

  const handleSetMinutes = useCallback((minutes: number) => {
    const clamped = Math.max(0, Math.min(1439, Math.round(minutes)));
    setState((prev) => ({ ...prev, minutes: clamped }));
  }, []);

  const handleTogglePlay = useCallback(() => {
    setState((prev) => ({ ...prev, playing: !prev.playing }));
  }, []);

  const handleSetSpeed = useCallback((speed: SpeedMultiplier) => {
    setState((prev) => ({ ...prev, speed }));
  }, []);

  const handleSelectFloor = useCallback((floor: number) => {
    setState((prev) => {
      const clamped = Math.max(0, Math.min(12, floor));
      const nextLastActive = clamped > 0 ? clamped : prev.lastActiveFloor;
      const nextInterior = clamped === 0 ? false : prev.interiorMode;
      return {
        ...prev,
        selectedFloor: clamped,
        lastActiveFloor: nextLastActive,
        interiorMode: nextInterior,
      };
    });
  }, []);

  const handleSelectZone = useCallback((zoneKey: string) => {
    setState((prev) => ({
      ...prev,
      selectedZone: zoneKey,
      interiorMode: false,
      activeCamPreset: zoneKey === 'all' ? 'aerial' : zoneKey,
    }));
    canvasRef.current?.applyCameraPreset(zoneKey === 'all' ? 'aerial' : zoneKey, false);
  }, []);

  const handleToggleInterior = useCallback(() => {
    setState((prev) => {
      if (prev.interiorMode) {
        return {
          ...prev,
          interiorMode: false,
          activeCamPreset: 'aerial',
        };
      }
      const prop = PROPERTIES[prev.propertyId];
      const nextFloor =
        prop.mode === 'floors'
          ? prev.selectedFloor === 0
            ? prev.lastActiveFloor || 6
            : prev.selectedFloor
          : prev.selectedFloor;
      return {
        ...prev,
        selectedFloor: nextFloor,
        lastActiveFloor: prop.mode === 'floors' ? nextFloor : prev.lastActiveFloor,
        interiorMode: true,
        activeCamPreset: '',
      };
    });
    setMobileTab(null);
  }, []);

  const handleExitInterior = useCallback(() => {
    setState((prev) => ({
      ...prev,
      interiorMode: false,
      activeCamPreset: 'aerial',
    }));
  }, []);

  const handleSelectRoom = useCallback((roomKey: string) => {
    setState((prev) => ({ ...prev, interiorRoom: roomKey }));
    canvasRef.current?.moveToWalkSpot(roomKey, false);
  }, []);

  const handleToggleFov = useCallback(() => {
    setState((prev) => ({
      ...prev,
      interiorFov: prev.interiorFov === 82 ? 50 : 82,
    }));
  }, []);

  const handleCycleLamps = useCallback(() => {
    setState((prev) => {
      const idx = LAMPS_ORDER.indexOf(prev.interiorLampsMode);
      const next = LAMPS_ORDER[(idx + 1) % LAMPS_ORDER.length];
      return { ...prev, interiorLampsMode: next };
    });
  }, []);

  const handleApplyCamera = useCallback((presetKey: string) => {
    setState((prev) => ({
      ...prev,
      interiorMode: false,
      activeCamPreset: presetKey,
    }));
    canvasRef.current?.applyCameraPreset(presetKey, false);
  }, []);

  const handleToggleLayer = useCallback((key: keyof LayerState, value: boolean) => {
    setState((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleSetExposure = useCallback((exposure: number) => {
    const clamped = Math.max(EXPOSURE_MIN, Math.min(EXPOSURE_MAX, Math.round(exposure * 100) / 100));
    setState((prev) => ({ ...prev, exposure: clamped }));
  }, []);

  const handleAlignNorth = useCallback(() => {
    canvasRef.current?.alignCameraNorth();
  }, []);

  return (
    <TooltipProvider delayDuration={250}>
      <Loader visible={loaderVisible} subtitle={property.loaderSubtitle} />

      <SolarCanvas
        ref={canvasRef}
        state={state}
        onTelemetry={handleTelemetry}
        onCompass={handleCompass}
        onTimeTick={handleTimeTick}
        onReady={handleReady}
      />

      <DesktopSidebar
        property={property}
        state={state}
        collapsed={sidebarCollapsed}
        onToggleCollapsed={setSidebarCollapsed}
        onChangeProperty={handleChangeProperty}
        onSetDayOfYear={handleSetDayOfYear}
        onSetMinutes={handleSetMinutes}
        onTogglePlay={handleTogglePlay}
        onSetSpeed={handleSetSpeed}
        onSelectFloor={handleSelectFloor}
        onSelectZone={handleSelectZone}
        onToggleInterior={handleToggleInterior}
        onApplyCamera={handleApplyCamera}
        onToggleLayer={handleToggleLayer}
        onSetExposure={handleSetExposure}
      />

      <TelemetryHud property={property} state={state} telemetry={telemetry} />

      <InteriorBar
        property={property}
        state={state}
        onSelectFloor={handleSelectFloor}
        onSelectRoom={handleSelectRoom}
        onToggleFov={handleToggleFov}
        onCycleLamps={handleCycleLamps}
        onExitInterior={handleExitInterior}
      />

      <CompassWidget
        ref={compassRef}
        headingDeg={telemetry.compassHeadingDeg}
        cardinal={telemetry.compassCardinal}
        onAlignNorth={handleAlignNorth}
      />

      <MobileHud
        property={property}
        state={state}
        telemetry={telemetry}
        activeTab={mobileTab}
        onSetActiveTab={setMobileTab}
        onChangeProperty={handleChangeProperty}
        onSetDayOfYear={handleSetDayOfYear}
        onSetMinutes={handleSetMinutes}
        onTogglePlay={handleTogglePlay}
        onSetSpeed={handleSetSpeed}
        onSelectFloor={handleSelectFloor}
        onSelectZone={handleSelectZone}
        onToggleInterior={handleToggleInterior}
        onApplyCamera={handleApplyCamera}
        onToggleLayer={handleToggleLayer}
        onSetExposure={handleSetExposure}
      />
    </TooltipProvider>
  );
};

export default App;
