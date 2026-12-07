import React from 'react';
import {
  Box,
  Building2,
  Calendar,
  Camera,
  Clock,
  DoorOpen,
  Grid3x3,
  Home,
  Layers,
  LogOut,
  Pause,
  Play,
  Scale,
  SlidersHorizontal,
  Snowflake,
  Sun,
  X,
} from 'lucide-react';
import { PROPERTY_LIST } from '../config/properties';
import { cn } from '../lib/utils';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import { Slider } from './ui/slider';
import { Switch } from './ui/switch';
import { ExposureControl } from './ExposureControl';
import {
  SHOW_EXPOSURE_CONTROL,
  type LayerState,
  type PropertyConfig,
  type PropertyId,
  type SolarAppState,
  type SpeedMultiplier,
} from '../types/solar';

export interface DesktopSidebarProps {
  property: PropertyConfig;
  state: SolarAppState;
  collapsed: boolean;
  onToggleCollapsed: (collapsed: boolean) => void;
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

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  property,
  state,
  collapsed,
  onToggleCollapsed,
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
  const dateShort = formatDateShort(state.dayOfYear);
  const dateInputValue = formatDateInputValue(state.dayOfYear);
  const timeText = formatMinutes(state.minutes);
  const numFloors = property.numFloors ?? 12;
  const targetFloor = state.selectedFloor > 0 ? state.selectedFloor : state.lastActiveFloor;
  const activeZoneLabel =
    property.zones?.find((z) => z.key === state.selectedZone)?.label ?? 'Lote Completo';

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.value) return;
    const parts = e.target.value.split('-').map(Number);
    if (parts.length === 3 && !Number.isNaN(parts[1]) && !Number.isNaN(parts[2])) {
      onSetDayOfYear(datePartsToDayOfYear(parts[1], parts[2]));
    }
  };

  return (
    <>
      <button
        type="button"
        id="btn-open-sidebar"
        title="Abrir painel de controles"
        onClick={() => onToggleCollapsed(false)}
        className={cn(
          'desktop-hud glass-panel fixed top-3.5 left-3.5 z-20 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-100',
          'transition-all duration-200 hover:border-white/20 hover:bg-white/[0.08] cursor-pointer',
          collapsed
            ? 'translate-x-0 opacity-100'
            : '-translate-x-4 opacity-0 pointer-events-none'
        )}
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400" strokeWidth={1.75} />
        <span>Controles</span>
      </button>

      <aside
        id="sidebar"
        className={cn(
          'desktop-hud glass-panel fixed top-3.5 left-3.5 bottom-3.5 w-[316px] rounded-2xl z-20 flex-col overflow-hidden transition-all duration-300',
          collapsed
            ? '-translate-x-[340px] opacity-0 pointer-events-none'
            : 'translate-x-0 opacity-100'
        )}
      >
        {/* Header */}
        <div className="shrink-0 border-b border-white/[0.08] px-4 pt-3.5 pb-3.5">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/15 text-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.18)]">
                <Sun className="h-4 w-4" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-[13.5px] font-semibold tracking-tight text-slate-50 leading-tight">
                  {property.title}
                </h1>
                <p className="mt-0.5 truncate text-[11px] text-slate-400">
                  {property.subtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              id="btn-close-sidebar"
              title="Recolher painel"
              aria-label="Recolher painel"
              onClick={() => onToggleCollapsed(true)}
              className="shrink-0 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-slate-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          <div className="mt-3">
            <Select
              value={property.id}
              onValueChange={(value) => onChangeProperty(value as PropertyId)}
            >
              <SelectTrigger
                data-testid="location-select"
                aria-label="Selecionar local"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PROPERTY_LIST.map((item) => {
                  const Icon = item.id === 'maripa' ? Building2 : Home;
                  return (
                    <SelectItem key={item.id} value={item.id}>
                      <span className="inline-flex items-center gap-2">
                        <Icon
                          className="h-3.5 w-3.5 shrink-0 text-amber-400/90"
                          strokeWidth={1.75}
                        />
                        <span className="truncate">{item.selectLabel}</span>
                      </span>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="hud-scroll flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
          {/* Data do Estudo */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                <Calendar className="h-3 w-3 text-slate-400" strokeWidth={1.75} />
                Data do Estudo
              </span>
              <span
                id="doy-label"
                className="font-mono text-[11px] font-medium tabular-nums text-slate-200"
              >
                {dateShort} (Dia {state.dayOfYear})
              </span>
            </div>

            <input
              type="date"
              id="date-input"
              value={dateInputValue}
              onChange={handleDateChange}
              className="w-full rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 font-mono text-xs text-slate-100 transition-colors hover:border-white/20 focus:border-amber-400/50 focus:outline-none focus:ring-1 focus:ring-amber-400/40"
            />

            <Slider
              id="day-slider"
              aria-label="Dia do ano"
              min={1}
              max={365}
              step={1}
              value={[state.dayOfYear]}
              onValueChange={([val]) => {
                if (val !== undefined) onSetDayOfYear(val);
              }}
            />

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onSetDayOfYear(355)}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-all cursor-pointer',
                  state.dayOfYear === 355
                    ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                    : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/15 hover:bg-white/[0.07] hover:text-slate-100'
                )}
              >
                <Sun className="h-3 w-3 shrink-0 text-amber-400" strokeWidth={1.75} />
                <span className="truncate">Verão (21/Dez)</span>
              </button>

              <button
                type="button"
                onClick={() => onSetDayOfYear(79)}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-all cursor-pointer',
                  state.dayOfYear === 79
                    ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                    : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/15 hover:bg-white/[0.07] hover:text-slate-100'
                )}
              >
                <Scale className="h-3 w-3 shrink-0 text-sky-400" strokeWidth={1.75} />
                <span className="truncate">Equinócio (20/Mar)</span>
              </button>

              <button
                type="button"
                onClick={() => onSetDayOfYear(172)}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-all cursor-pointer',
                  state.dayOfYear === 172
                    ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                    : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/15 hover:bg-white/[0.07] hover:text-slate-100'
                )}
              >
                <Snowflake className="h-3 w-3 shrink-0 text-indigo-300" strokeWidth={1.75} />
                <span className="truncate">Inverno (21/Jun)</span>
              </button>

              <button
                type="button"
                onClick={() => onSetDayOfYear(getTodayDayOfYear())}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1.5 text-[11px] font-medium text-slate-300 transition-all hover:border-white/15 hover:bg-white/[0.07] hover:text-slate-100 cursor-pointer"
              >
                <Calendar className="h-3 w-3 shrink-0 text-slate-400" strokeWidth={1.75} />
                <span className="truncate">Hoje</span>
              </button>
            </div>
          </section>

          {/* Horário & Animação */}
          <section className="space-y-2.5 border-t border-white/[0.07] pt-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                <Clock className="h-3 w-3 text-slate-400" strokeWidth={1.75} />
                Horário (BRT / UTC-3)
              </span>
              <span
                id="time-display"
                className="rounded-md border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-amber-300"
              >
                {timeText}
              </span>
            </div>

            <Slider
              id="time-slider"
              aria-label="Horário do dia"
              variant="solar"
              min={0}
              max={1439}
              step={1}
              value={[Math.round(state.minutes)]}
              onValueChange={([val]) => {
                if (val !== undefined) onSetMinutes(val);
              }}
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                id="play-btn"
                onClick={onTogglePlay}
                className={cn(
                  'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                  state.playing
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-200 shadow-[0_0_14px_rgba(245,158,11,0.18)]'
                    : 'border-white/12 bg-white/[0.06] text-slate-100 hover:border-white/20 hover:bg-white/[0.11]'
                )}
              >
                {state.playing ? (
                  <>
                    <Pause className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Pausar</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Reproduzir</span>
                  </>
                )}
              </button>

              <div
                className="inline-flex items-center rounded-lg border border-white/10 bg-slate-950/60 p-0.5"
                role="group"
                aria-label="Velocidade de animação"
              >
                {SPEEDS.map((spd) => (
                  <button
                    type="button"
                    key={spd}
                    onClick={() => onSetSpeed(spd)}
                    className={cn(
                      'rounded-md px-2 py-1 font-mono text-[11px] font-medium transition-all cursor-pointer',
                      state.speed === spd
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'text-slate-400 hover:text-slate-200'
                    )}
                  >
                    {spd}×
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Análise por Andar ou Setores do Lote */}
          {property.mode === 'floors' ? (
            <section className="space-y-2.5 border-t border-white/[0.07] pt-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                  <Layers className="h-3 w-3 text-slate-400" strokeWidth={1.75} />
                  Análise por Andar
                </span>
                <span
                  id="floor-label"
                  className="text-[11px] font-semibold text-cyan-300"
                >
                  {state.selectedFloor === 0 ? 'Prédio Inteiro' : `${state.selectedFloor}º Andar`}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5" id="desktop-floor-grid">
                <button
                  type="button"
                  onClick={() => onSelectFloor(0)}
                  className={cn(
                    'col-span-4 rounded-lg border py-1.5 text-[11px] font-semibold transition-all cursor-pointer',
                    state.selectedFloor === 0
                      ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.12)]'
                      : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/15 hover:bg-white/[0.07] hover:text-white'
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
                      'rounded-lg border py-1.5 font-mono text-[11px] font-medium transition-all cursor-pointer',
                      state.selectedFloor === floor
                        ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.12)]'
                        : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/15 hover:bg-white/[0.07] hover:text-white'
                    )}
                  >
                    {floor}º
                  </button>
                ))}
              </div>

              <button
                type="button"
                id="btn-enter-floor"
                onClick={onToggleInterior}
                className={cn(
                  'inline-flex w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-all cursor-pointer',
                  state.interiorMode
                    ? 'border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                    : 'border-cyan-300/30 bg-gradient-to-r from-sky-500 to-cyan-500 text-slate-950 shadow-[0_6px_20px_rgba(14,165,233,0.28)] hover:from-sky-400 hover:to-cyan-400'
                )}
              >
                {state.interiorMode ? (
                  <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                ) : (
                  <DoorOpen className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                )}
                <span id="enter-floor-text" className="truncate">
                  {state.interiorMode
                    ? `${property.interiorExitLabel} (${state.selectedFloor}º Andar)`
                    : `${property.interiorCtaLabel} — ${targetFloor}º Andar`}
                </span>
              </button>
            </section>
          ) : (
            <section className="space-y-2.5 border-t border-white/[0.07] pt-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                  <Grid3x3 className="h-3 w-3 text-slate-400" strokeWidth={1.75} />
                  Setores do Lote
                </span>
                <span
                  id="zone-label"
                  className="truncate text-[11px] font-semibold text-cyan-300"
                >
                  {activeZoneLabel}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5" id="desktop-zone-grid">
                {(property.zones ?? []).map((zone) => (
                  <button
                    type="button"
                    key={zone.key}
                    onClick={() => onSelectZone(zone.key)}
                    className={cn(
                      'rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-all cursor-pointer truncate',
                      zone.key === 'all' && 'col-span-2 font-semibold',
                      state.selectedZone === zone.key
                        ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.12)]'
                        : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/15 hover:bg-white/[0.07] hover:text-white'
                    )}
                  >
                    {zone.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                id="btn-enter-walk"
                onClick={onToggleInterior}
                className={cn(
                  'inline-flex w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-all cursor-pointer',
                  state.interiorMode
                    ? 'border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                    : 'border-cyan-300/30 bg-gradient-to-r from-sky-500 to-cyan-500 text-slate-950 shadow-[0_6px_20px_rgba(14,165,233,0.28)] hover:from-sky-400 hover:to-cyan-400'
                )}
              >
                {state.interiorMode ? (
                  <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                ) : (
                  <DoorOpen className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                )}
                <span id="enter-walk-text" className="truncate">
                  {state.interiorMode ? property.interiorExitLabel : property.interiorCtaLabel}
                </span>
              </button>
            </section>
          )}

          {/* Câmeras Rápidas */}
          <section className="space-y-2.5 border-t border-white/[0.07] pt-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                <Camera className="h-3 w-3 text-slate-400" strokeWidth={1.75} />
                Câmeras Rápidas
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {property.cameraPresets.map((preset) => {
                const isActive = !state.interiorMode && state.activeCamPreset === preset.key;
                return (
                  <button
                    type="button"
                    key={preset.key}
                    onClick={() => onApplyCamera(preset.key)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-all cursor-pointer min-w-0',
                      isActive
                        ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                        : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/15 hover:bg-white/[0.07] hover:text-slate-100'
                    )}
                  >
                    <Camera
                      className={cn(
                        'h-3 w-3 shrink-0',
                        isActive ? 'text-amber-400' : 'text-slate-500'
                      )}
                      strokeWidth={1.75}
                    />
                    <span className="truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Camadas 3D */}
          <section className="space-y-1.5 border-t border-white/[0.07] pt-3.5 pb-1">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                <Box className="h-3 w-3 text-slate-400" strokeWidth={1.75} />
                Camadas 3D
              </span>
            </div>

            <label
              htmlFor="toggle-solar-path"
              className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-xs text-slate-200 transition-colors hover:bg-white/[0.04] cursor-pointer"
            >
              <span>Trajetória Solar 3D</span>
              <Switch
                id="toggle-solar-path"
                checked={state.showSolarPath}
                onCheckedChange={(checked) => onToggleLayer('showSolarPath', checked)}
              />
            </label>

            <label
              htmlFor="toggle-neighbors"
              className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-xs text-slate-200 transition-colors hover:bg-white/[0.04] cursor-pointer"
            >
              <span>{property.mode === 'floors' ? 'Prédios Vizinhos' : 'Casas Vizinhas'}</span>
              <Switch
                id="toggle-neighbors"
                checked={state.showNeighbors}
                onCheckedChange={(checked) => onToggleLayer('showNeighbors', checked)}
              />
            </label>

            <label
              htmlFor="toggle-streets"
              className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-xs text-slate-200 transition-colors hover:bg-white/[0.04] cursor-pointer"
            >
              <span>Nomes das Ruas</span>
              <Switch
                id="toggle-streets"
                checked={state.showStreets}
                onCheckedChange={(checked) => onToggleLayer('showStreets', checked)}
              />
            </label>

            <label
              htmlFor="toggle-fourth-layer"
              className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-xs text-slate-200 transition-colors hover:bg-white/[0.04] cursor-pointer"
            >
              <span>{property.fourthLayerLabel}</span>
              <Switch
                id="toggle-fourth-layer"
                checked={state[property.fourthLayerKey]}
                onCheckedChange={(checked) => onToggleLayer(property.fourthLayerKey, checked)}
              />
            </label>

            {SHOW_EXPOSURE_CONTROL && (
              <div className="mt-1.5 rounded-lg border border-white/[0.07] bg-white/[0.025] px-2.5 py-2">
                <ExposureControl
                  value={state.exposure}
                  onChange={onSetExposure}
                  sliderId="exposure-slider"
                />
              </div>
            )}
          </section>
        </div>
      </aside>
    </>
  );
};
