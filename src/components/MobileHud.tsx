import React, { useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  Camera,
  DoorOpen,
  Eye,
  EyeOff,
  Home,
  Info,
  Layers,
  Pause,
  Play,
  Scale,
  Snowflake,
  Sun,
  X,
} from 'lucide-react';
import { PROPERTY_LIST } from '../config/properties';
import {
  SHOW_EXPOSURE_CONTROL,
  type FacadeStatus,
  type LayerState,
  type MobileTab,
  type PropertyConfig,
  type PropertyId,
  type SolarAppState,
  type SpeedMultiplier,
  type TelemetrySnapshot,
} from '../types/solar';
import { cn } from '../lib/utils';
import { Slider } from './ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import { Switch } from './ui/switch';
import { ExposureControl } from './ExposureControl';

export interface MobileHudProps {
  property: PropertyConfig;
  state: SolarAppState;
  telemetry: TelemetrySnapshot;
  activeTab: MobileTab;
  onSetActiveTab: (tab: MobileTab) => void;
  onChangeProperty: (id: PropertyId) => void;
  onSetDayOfYear: (doy: number) => void;
  onSetMinutes: (minutes: number) => void;
  onTogglePlay: () => void;
  onSetSpeed: (speed: SpeedMultiplier) => void;
  onSelectFloor: (floor: number) => void;
  onSelectZone: (zoneKey: string) => void;
  onToggleInterior: () => void;
  onApplyCamera: (presetKey: string) => void;
  onToggleLayer: (key: keyof LayerState, value: boolean) => void;
  onSetExposure: (exposure: number) => void;
}

const MONTHS_PT = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];
const SPEEDS: SpeedMultiplier[] = [0.5, 1, 2, 4];

const STATUS_LABELS: Record<FacadeStatus, string> = {
  direct: 'Sol Direto',
  partial: 'Sol Parcial',
  neighbor: 'Sombra Vizinho',
  self: 'Sombra Própria',
  night: 'Noite',
};

const STATUS_STYLES: Record<FacadeStatus, string> = {
  direct: 'border-amber-400/45 bg-amber-500/18 text-amber-200',
  partial: 'border-orange-400/40 bg-orange-500/15 text-orange-200',
  neighbor: 'border-violet-400/35 bg-violet-500/15 text-violet-200',
  self: 'border-slate-500/35 bg-slate-500/15 text-slate-300',
  night: 'border-indigo-500/30 bg-indigo-950/60 text-indigo-300',
};

function dayOfYearToDateParts(doy: number): { year: number; month: number; day: number } {
  const year = new Date().getFullYear();
  const d = new Date(year, 0, Math.max(1, Math.min(365, Math.round(doy))));
  return { year, month: d.getMonth() + 1, day: d.getDate() };
}

function datePartsToDayOfYear(month: number, day: number): number {
  const year = new Date().getFullYear();
  const start = new Date(year, 0, 0);
  const current = new Date(year, month - 1, day);
  const diff = current.getTime() - start.getTime();
  return Math.max(1, Math.min(365, Math.floor(diff / 86400000)));
}

function getTodayDayOfYear(): number {
  const now = new Date();
  return datePartsToDayOfYear(now.getMonth() + 1, now.getDate());
}

function formatDateShort(doy: number): string {
  const { month, day } = dayOfYearToDateParts(doy);
  return `${String(day).padStart(2, '0')}/${MONTHS_PT[month - 1]}`;
}

function formatDateInputValue(doy: number): string {
  const { year, month, day } = dayOfYearToDateParts(doy);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatMinutes(minutes: number): string {
  const total = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const MobileHud: React.FC<MobileHudProps> = ({
  property,
  state,
  telemetry,
  activeTab,
  onSetActiveTab,
  onChangeProperty,
  onSetDayOfYear,
  onSetMinutes,
  onTogglePlay,
  onSetSpeed,
  onSelectFloor,
  onSelectZone,
  onToggleInterior,
  onApplyCamera,
  onToggleLayer,
  onSetExposure,
}) => {
  const [hudHidden, setHudHidden] = useState(false);

  useEffect(() => {
    document.body.classList.toggle('m-hud-hidden', hudHidden);
    return () => {
      document.body.classList.remove('m-hud-hidden');
    };
  }, [hudHidden]);

  const dateShort = formatDateShort(state.dayOfYear);
  const dateInputVal = formatDateInputValue(state.dayOfYear);
  const timeText = formatMinutes(state.minutes);
  const numFloors = property.numFloors ?? 12;
  const targetFloor = state.selectedFloor > 0 ? state.selectedFloor : state.lastActiveFloor;
  const { sunPos, sunriseSunset, facadeDiag } = telemetry;

  const handleToggleTab = (tab: Exclude<MobileTab, null>) => {
    onSetActiveTab(activeTab === tab ? null : tab);
  };

  const handleCycleSpeed = () => {
    const idx = SPEEDS.indexOf(state.speed);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    onSetSpeed(next);
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.value) return;
    const parts = e.target.value.split('-').map(Number);
    if (parts.length === 3 && !Number.isNaN(parts[1]) && !Number.isNaN(parts[2])) {
      onSetDayOfYear(datePartsToDayOfYear(parts[1], parts[2]));
    }
  };

  const renderDrawerTitle = (): React.ReactNode => {
    if (activeTab === 'date') {
      return (
        <span className="inline-flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 text-amber-400" strokeWidth={1.75} />
          <span>Data &amp; Solstícios</span>
        </span>
      );
    }
    if (activeTab === 'floor') {
      return (
        <span className="inline-flex items-center gap-1.5">
          {property.mode === 'floors' ? (
            <Building2 className="h-3.5 w-3.5 text-amber-400" strokeWidth={1.75} />
          ) : (
            <Home className="h-3.5 w-3.5 text-amber-400" strokeWidth={1.75} />
          )}
          <span>
            {property.mode === 'floors'
              ? 'Andares & Interior 3D'
              : 'Setores do Lote & Passeio 3D'}
          </span>
        </span>
      );
    }
    if (activeTab === 'cam') {
      return (
        <span className="inline-flex items-center gap-1.5">
          <Camera className="h-3.5 w-3.5 text-amber-400" strokeWidth={1.75} />
          <span>Câmeras &amp; Camadas 3D</span>
        </span>
      );
    }
    if (activeTab === 'info') {
      const scope =
        property.mode === 'floors'
          ? state.selectedFloor > 0
            ? `${state.selectedFloor}º Andar`
            : 'Prédio'
          : property.zones?.find((z) => z.key === state.selectedZone)?.label ?? 'Lote';
      return (
        <span className="inline-flex items-center gap-1.5">
          <Sun className="h-3.5 w-3.5 text-amber-400" strokeWidth={1.75} />
          <span>Telemetria ({scope})</span>
        </span>
      );
    }
    return <span>Controles</span>;
  };

  return (
    <>
      {/* Mobile Top Bar */}
      <header
        id="mobile-topbar"
        className="mobile-hud-only glass-panel fixed top-2 left-2 right-2 z-22 rounded-xl px-2.5 py-2 items-center justify-between gap-2 transition-opacity duration-200"
      >
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-semibold text-slate-100 leading-tight">
            {property.mobileTitle}
          </div>
          <div className="truncate text-[10px] font-mono text-slate-400 leading-tight mt-0.5">
            <span id="m-date-short">{dateShort}</span>
            {' • '}
            <span id="m-az-el">
              Az {Math.round(sunPos.azimuth)}° El {Math.round(sunPos.elevation)}°
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Select
            value={property.id}
            onValueChange={(val) => onChangeProperty(val as PropertyId)}
          >
            <SelectTrigger
              aria-label="Selecionar local"
              className="h-7 w-auto max-w-[110px] rounded-lg px-2 py-1 text-[11px] font-medium"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {PROPERTY_LIST.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.mobileTitle}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div
            id="m-time-pill"
            className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-2 py-1 font-mono text-[11px] font-semibold tabular-nums text-amber-200 leading-none"
          >
            {timeText}
          </div>

          <button
            type="button"
            id="m-hud-toggle"
            title="Ocultar controles (tela limpa)"
            aria-label="Ocultar controles"
            onClick={() => {
              setHudHidden(true);
              onSetActiveTab(null);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </header>

      {/* Restore HUD Floating Button */}
      {hudHidden && (
        <button
          type="button"
          id="m-hud-restore"
          title="Mostrar controles"
          onClick={() => setHudHidden(false)}
          className="mobile-hud-only glass-panel fixed top-2 right-2 z-30 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-100 transition-all hover:border-amber-400/40 active:scale-95 cursor-pointer"
        >
          <Eye className="h-3.5 w-3.5 text-amber-400" strokeWidth={1.75} />
          <span>HUD</span>
        </button>
      )}

      {/* Mobile Expandable Bottom Sheet Drawer */}
      {activeTab !== null && (
        <div
          id="mobile-drawer"
          className="mobile-hud-only glass-panel fixed left-2 right-2 bottom-[106px] z-23 flex-col rounded-2xl max-h-[56vh] overflow-hidden transition-all duration-200"
        >
          <div className="flex items-center justify-between border-b border-white/10 px-3 py-2.5 shrink-0">
            <span
              id="m-drawer-title"
              className="text-xs font-semibold text-slate-100 truncate"
            >
              {renderDrawerTitle()}
            </span>
            <button
              type="button"
              id="m-drawer-close"
              aria-label="Fechar painel"
              onClick={() => onSetActiveTab(null)}
              className="flex h-6 w-6 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-slate-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          <div
            id="m-drawer-content"
            className="hud-scroll flex flex-col gap-3 overflow-y-auto p-3 min-w-0"
          >
            {activeTab === 'date' && (
              <>
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span
                    id="m-doy-lbl"
                    className="font-mono text-xs font-semibold text-slate-100 truncate"
                  >
                    {dateShort}{' '}
                    <span className="text-slate-400 font-normal">
                      (Dia {state.dayOfYear}/365)
                    </span>
                  </span>
                  <input
                    type="date"
                    id="m-date-input"
                    value={dateInputVal}
                    onChange={handleDateChange}
                    className="rounded-lg border border-white/12 bg-white/[0.06] px-2 py-1 font-mono text-[11px] text-slate-100 outline-none focus:border-amber-400/50"
                  />
                </div>

                <Slider
                  id="m-day-slider"
                  min={1}
                  max={365}
                  step={1}
                  value={[state.dayOfYear]}
                  onValueChange={([val]) => {
                    if (typeof val === 'number') onSetDayOfYear(val);
                  }}
                />

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSetDayOfYear(355)}
                    className={cn(
                      'inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-medium transition-all cursor-pointer',
                      state.dayOfYear === 355
                        ? 'border-amber-400/50 bg-amber-500/18 text-amber-100'
                        : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                    )}
                  >
                    <Sun className="h-3.5 w-3.5 text-amber-400 shrink-0" strokeWidth={1.75} />
                    <span className="truncate">Verão (21/Dez)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetDayOfYear(79)}
                    className={cn(
                      'inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-medium transition-all cursor-pointer',
                      state.dayOfYear === 79
                        ? 'border-amber-400/50 bg-amber-500/18 text-amber-100'
                        : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                    )}
                  >
                    <Scale className="h-3.5 w-3.5 text-sky-400 shrink-0" strokeWidth={1.75} />
                    <span className="truncate">Equinócio (20/Mar)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetDayOfYear(172)}
                    className={cn(
                      'inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-medium transition-all cursor-pointer',
                      state.dayOfYear === 172
                        ? 'border-amber-400/50 bg-amber-500/18 text-amber-100'
                        : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                    )}
                  >
                    <Snowflake className="h-3.5 w-3.5 text-indigo-400 shrink-0" strokeWidth={1.75} />
                    <span className="truncate">Inverno (21/Jun)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetDayOfYear(getTodayDayOfYear())}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[11px] font-medium text-slate-300 transition-all hover:bg-white/[0.08] cursor-pointer"
                  >
                    <Calendar className="h-3.5 w-3.5 text-emerald-400 shrink-0" strokeWidth={1.75} />
                    <span className="truncate">Hoje</span>
                  </button>
                </div>
              </>
            )}

            {activeTab === 'floor' && property.mode === 'floors' && (
              <>
                <button
                  type="button"
                  id="m-enter-floor-btn"
                  onClick={() => {
                    onToggleInterior();
                    onSetActiveTab(null);
                  }}
                  className={cn(
                    'flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer',
                    state.interiorMode
                      ? 'border-rose-400/45 bg-rose-500/18 text-rose-100 hover:bg-rose-500/25'
                      : 'border-amber-400/45 bg-gradient-to-r from-amber-500/25 to-orange-500/20 text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.18)] hover:from-amber-500/35 hover:to-orange-500/30'
                  )}
                >
                  {state.interiorMode ? (
                    <>
                      <X className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      <span className="truncate">
                        {property.interiorExitLabel} ({state.selectedFloor}º Andar)
                      </span>
                    </>
                  ) : (
                    <>
                      <DoorOpen className="h-4 w-4 shrink-0 text-amber-300" strokeWidth={1.75} />
                      <span className="truncate">
                        {property.interiorCtaLabel} — {targetFloor}º Andar
                      </span>
                    </>
                  )}
                </button>

                <div id="mobile-floor-grid" className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectFloor(0)}
                    className={cn(
                      'col-span-4 rounded-xl border px-2.5 py-2 text-xs font-medium transition-all cursor-pointer',
                      state.selectedFloor === 0
                        ? 'border-amber-400/50 bg-amber-500/18 text-amber-100'
                        : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                    )}
                  >
                    Prédio Inteiro
                  </button>
                  {Array.from({ length: numFloors }, (_, idx) => idx + 1).map((floor) => (
                    <button
                      type="button"
                      key={floor}
                      onClick={() => onSelectFloor(floor)}
                      className={cn(
                        'rounded-xl border py-2 font-mono text-xs font-medium transition-all cursor-pointer',
                        state.selectedFloor === floor
                          ? 'border-amber-400/50 bg-amber-500/18 text-amber-100'
                          : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                      )}
                    >
                      {floor}º
                    </button>
                  ))}
                </div>
              </>
            )}

            {activeTab === 'floor' && property.mode === 'zones' && (
              <>
                <button
                  type="button"
                  id="m-enter-walk-btn"
                  onClick={() => {
                    onToggleInterior();
                    onSetActiveTab(null);
                  }}
                  className={cn(
                    'flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer',
                    state.interiorMode
                      ? 'border-rose-400/45 bg-rose-500/18 text-rose-100 hover:bg-rose-500/25'
                      : 'border-amber-400/45 bg-gradient-to-r from-amber-500/25 to-orange-500/20 text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.18)]'
                  )}
                >
                  {state.interiorMode ? (
                    <>
                      <X className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      <span className="truncate">{property.interiorExitLabel}</span>
                    </>
                  ) : (
                    <>
                      <DoorOpen className="h-4 w-4 shrink-0 text-amber-300" strokeWidth={1.75} />
                      <span className="truncate">{property.interiorCtaLabel}</span>
                    </>
                  )}
                </button>

                <div id="mobile-zone-grid" className="grid grid-cols-2 gap-1.5">
                  {(property.zones ?? []).map((zone) => (
                    <button
                      type="button"
                      key={zone.key}
                      onClick={() => onSelectZone(zone.key)}
                      className={cn(
                        'rounded-xl border px-2.5 py-2 text-xs font-medium transition-all cursor-pointer truncate',
                        zone.key === 'all' && 'col-span-2',
                        state.selectedZone === zone.key
                          ? 'border-amber-400/50 bg-amber-500/18 text-amber-100'
                          : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                      )}
                    >
                      {zone.label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {activeTab === 'cam' && (
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  {property.cameraPresets.map((preset) => {
                    const isActive = !state.interiorMode && state.activeCamPreset === preset.key;
                    return (
                      <button
                        type="button"
                        key={preset.key}
                        onClick={() => {
                          onApplyCamera(preset.key);
                          onSetActiveTab(null);
                        }}
                        className={cn(
                          'rounded-xl border px-2.5 py-2 text-[11px] font-medium transition-all cursor-pointer truncate',
                          isActive
                            ? 'border-amber-400/50 bg-amber-500/18 text-amber-100'
                            : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                        )}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <Layers className="h-3 w-3 text-amber-400/80" strokeWidth={1.75} />
                    <span>Camadas 3D</span>
                  </div>

                  <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                    <span className="truncate">Trajetória Solar 3D</span>
                    <Switch
                      checked={state.showSolarPath}
                      onCheckedChange={(checked) => onToggleLayer('showSolarPath', checked)}
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                    <span className="truncate">
                      {property.mode === 'floors' ? 'Prédios Vizinhos' : 'Casas Vizinhas'}
                    </span>
                    <Switch
                      checked={state.showNeighbors}
                      onCheckedChange={(checked) => onToggleLayer('showNeighbors', checked)}
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                    <span className="truncate">Nomes das Ruas</span>
                    <Switch
                      checked={state.showStreets}
                      onCheckedChange={(checked) => onToggleLayer('showStreets', checked)}
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                    <span className="truncate">{property.fourthLayerLabel}</span>
                    <Switch
                      checked={state[property.fourthLayerKey]}
                      onCheckedChange={(checked) =>
                        onToggleLayer(property.fourthLayerKey, checked)
                      }
                    />
                  </label>

                  {SHOW_EXPOSURE_CONTROL && (
                    <div className="border-t border-white/[0.07] pt-1.5">
                      <ExposureControl
                        value={state.exposure}
                        onChange={onSetExposure}
                        sliderId="m-exposure-slider"
                        compact
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            {activeTab === 'info' && (
              <>
                {/* Solar telemetry metrics grid */}
                <div className="grid grid-cols-2 gap-2 min-w-0">
                  <div className="min-w-0 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 truncate">
                      Azimute
                    </div>
                    <div className="font-mono text-sm font-semibold text-slate-100 tabular-nums mt-0.5">
                      {sunPos.azimuth.toFixed(1)}°
                    </div>
                  </div>
                  <div className="min-w-0 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 truncate">
                      Elevação
                    </div>
                    <div className="font-mono text-sm font-semibold text-slate-100 tabular-nums mt-0.5">
                      {sunPos.elevation.toFixed(1)}°
                    </div>
                  </div>
                  <div className="min-w-0 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 truncate">
                      Nascer do Sol
                    </div>
                    <div className="font-mono text-sm font-semibold text-amber-200 tabular-nums mt-0.5">
                      {formatMinutes(sunriseSunset.sunriseMin)}
                    </div>
                  </div>
                  <div className="min-w-0 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 truncate">
                      Pôr do Sol
                    </div>
                    <div className="font-mono text-sm font-semibold text-orange-200 tabular-nums mt-0.5">
                      {formatMinutes(sunriseSunset.sunsetMin)}
                    </div>
                  </div>
                </div>

                {/* Facade diagnostic list */}
                <div className="flex flex-col gap-1.5 min-w-0">
                  {property.facades.map((facade) => {
                    const status: FacadeStatus = facadeDiag[facade.key]?.status ?? 'self';
                    return (
                      <div
                        key={facade.key}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2 min-w-0"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-slate-100 truncate">
                            {facade.key}
                          </div>
                          <div
                            className="text-[10px] text-slate-400 truncate"
                            title={facade.sublabel}
                          >
                            {facade.sublabel}
                          </div>
                        </div>
                        <span
                          className={cn(
                            'shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap',
                            STATUS_STYLES[status]
                          )}
                        >
                          {STATUS_LABELS[status]}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Solar arc legend */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-2.5 py-1.5 text-[10px] text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-3 rounded-full bg-[#fbbf24]" />
                    Dia atual
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-3 rounded-full bg-[#f97316]" />
                    Verão
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-3 rounded-full bg-[#38bdf8]" />
                    Equinócio
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-3 rounded-full bg-[#818cf8]" />
                    Inverno
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Mobile Bottom Dock */}
      <div
        id="mobile-bottom-dock"
        className="mobile-hud-only glass-panel fixed bottom-2 left-2 right-2 z-22 rounded-2xl p-2 flex-col gap-2 transition-opacity duration-200"
      >
        {/* Playback + Solar Time Slider Row */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            id="m-play-btn"
            title={state.playing ? 'Pausar simulação' : 'Iniciar simulação'}
            aria-label={state.playing ? 'Pausar simulação' : 'Iniciar simulação'}
            onClick={onTogglePlay}
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-all cursor-pointer',
              state.playing
                ? 'border-amber-400/55 bg-amber-500/22 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.28)]'
                : 'border-white/12 bg-white/[0.06] text-slate-100 hover:bg-white/12'
            )}
          >
            {state.playing ? (
              <Pause className="h-3.5 w-3.5 fill-current" strokeWidth={1.75} />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current translate-x-[0.5px]" strokeWidth={1.75} />
            )}
          </button>

          <Slider
            id="m-time-slider"
            variant="solar"
            min={0}
            max={1439}
            step={1}
            value={[Math.round(state.minutes)]}
            onValueChange={([val]) => {
              if (typeof val === 'number') onSetMinutes(val);
            }}
            className="flex-1"
            aria-label="Horário do dia"
          />

          <button
            type="button"
            id="m-speed-btn"
            title="Velocidade da simulação"
            onClick={handleCycleSpeed}
            className="h-8 min-w-[38px] shrink-0 rounded-xl border border-amber-400/35 bg-amber-500/14 px-2 font-mono text-[11px] font-semibold text-amber-200 transition-colors hover:bg-amber-500/22 cursor-pointer"
          >
            {state.speed}×
          </button>
        </div>

        {/* 4 Navigation Tabs */}
        <div className="grid grid-cols-4 gap-1">
          <button
            type="button"
            onClick={() => handleToggleTab('date')}
            className={cn(
              'flex flex-col items-center justify-center gap-0.5 rounded-xl border py-1.5 text-[10px] font-medium transition-all cursor-pointer',
              activeTab === 'date'
                ? 'border-amber-400/45 bg-amber-500/18 text-amber-100'
                : 'border-transparent bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
            )}
          >
            <Calendar className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Data</span>
          </button>

          <button
            type="button"
            onClick={() => handleToggleTab('floor')}
            className={cn(
              'flex flex-col items-center justify-center gap-0.5 rounded-xl border py-1.5 text-[10px] font-medium transition-all cursor-pointer',
              activeTab === 'floor'
                ? 'border-amber-400/45 bg-amber-500/18 text-amber-100'
                : 'border-transparent bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
            )}
          >
            {property.mode === 'floors' ? (
              <>
                <Building2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Andar</span>
              </>
            ) : (
              <>
                <Home className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Setor</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleToggleTab('cam')}
            className={cn(
              'flex flex-col items-center justify-center gap-0.5 rounded-xl border py-1.5 text-[10px] font-medium transition-all cursor-pointer',
              activeTab === 'cam'
                ? 'border-amber-400/45 bg-amber-500/18 text-amber-100'
                : 'border-transparent bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
            )}
          >
            <Camera className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Câmera</span>
          </button>

          <button
            type="button"
            onClick={() => handleToggleTab('info')}
            className={cn(
              'flex flex-col items-center justify-center gap-0.5 rounded-xl border py-1.5 text-[10px] font-medium transition-all cursor-pointer',
              activeTab === 'info'
                ? 'border-amber-400/45 bg-amber-500/18 text-amber-100'
                : 'border-transparent bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
            )}
          >
            <Info className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Solar</span>
          </button>
        </div>
      </div>
    </>
  );
};
