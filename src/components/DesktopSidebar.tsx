import React from 'react';
import { PROPERTY_LIST } from '../config/properties';
import type {
  LayerState,
  PropertyConfig,
  PropertyId,
  SolarAppState,
  SpeedMultiplier,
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
        className={`glass${collapsed ? ' visible' : ''}`}
        title="Abrir painel de controles"
        onClick={() => onToggleCollapsed(false)}
      >
        <span>☰</span> Controles
      </button>

      <aside id="sidebar" className={`glass${collapsed ? ' collapsed' : ''}`}>
        <div className="sidebar-header">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="brand-title">
              <span className="brand-dot" />
              {property.title}
            </div>
            <div className="brand-sub">{property.subtitle}</div>
            <select
              className="loc-select"
              aria-label="Selecionar local"
              value={property.id}
              onChange={(e) => onChangeProperty(e.target.value as PropertyId)}
            >
              {PROPERTY_LIST.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.selectLabel}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            id="btn-close-sidebar"
            className="icon-btn"
            title="Recolher painel"
            onClick={() => onToggleCollapsed(true)}
          >
            ✕
          </button>
        </div>

        <div className="sidebar-body">
          {/* Data & Solstícios */}
          <div className="section">
            <div className="section-title">
              <span>Data do Estudo</span>
              <span
                id="doy-label"
                style={{ color: '#fff', fontVariantNumeric: 'tabular-nums' }}
              >
                {dateShort} (Dia {state.dayOfYear})
              </span>
            </div>
            <div className="control-row">
              <input
                type="date"
                id="date-input"
                style={{ flex: 1 }}
                value={dateInputValue}
                onChange={handleDateChange}
              />
            </div>
            <input
              type="range"
              id="day-slider"
              min={1}
              max={365}
              value={state.dayOfYear}
              onChange={(e) => onSetDayOfYear(Number(e.target.value))}
            />
            <div className="btn-grid-2">
              <button
                type="button"
                className={`pill-btn${state.dayOfYear === 355 ? ' active' : ''}`}
                onClick={() => onSetDayOfYear(355)}
              >
                ☀️ Verão (21/Dez)
              </button>
              <button
                type="button"
                className={`pill-btn${state.dayOfYear === 79 ? ' active' : ''}`}
                onClick={() => onSetDayOfYear(79)}
              >
                ⚖️ Equinócio (20/Mar)
              </button>
              <button
                type="button"
                className={`pill-btn${state.dayOfYear === 172 ? ' active' : ''}`}
                onClick={() => onSetDayOfYear(172)}
              >
                ❄️ Inverno (21/Jun)
              </button>
              <button
                type="button"
                className="pill-btn"
                onClick={() => onSetDayOfYear(getTodayDayOfYear())}
              >
                📅 Hoje
              </button>
            </div>
          </div>

          {/* Horário & Animação */}
          <div className="section">
            <div className="section-title">
              <span>Horário (BRT / UTC-3)</span>
              <span id="time-display" className="value-badge">
                {timeText}
              </span>
            </div>
            <input
              type="range"
              id="time-slider"
              min={0}
              max={1439}
              step={1}
              value={Math.round(state.minutes)}
              onChange={(e) => onSetMinutes(Number(e.target.value))}
            />
            <div className="playback-row">
              <button
                type="button"
                id="play-btn"
                className={`play-btn${state.playing ? ' playing' : ''}`}
                onClick={onTogglePlay}
              >
                {state.playing ? '⏸ Pausar' : '▶ Reproduzir'}
              </button>
              <div className="speed-group">
                {SPEEDS.map((spd) => (
                  <button
                    type="button"
                    key={spd}
                    className={`speed-btn${state.speed === spd ? ' active' : ''}`}
                    onClick={() => onSetSpeed(spd)}
                  >
                    {spd}×
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Análise por Andar ou Setores do Lote */}
          {property.mode === 'floors' ? (
            <div className="section">
              <div className="section-title">
                <span>Análise por Andar</span>
                <span id="floor-label" style={{ color: 'var(--cyan)', fontWeight: 700 }}>
                  {state.selectedFloor === 0 ? 'Prédio Inteiro' : `${state.selectedFloor}º Andar`}
                </span>
              </div>
              <div className="floor-grid" id="desktop-floor-grid">
                <button
                  type="button"
                  className={`floor-btn full-span${state.selectedFloor === 0 ? ' active' : ''}`}
                  onClick={() => onSelectFloor(0)}
                >
                  Prédio Inteiro
                </button>
                {Array.from({ length: numFloors }, (_, idx) => idx + 1).map((floor) => (
                  <button
                    type="button"
                    key={floor}
                    className={`floor-btn${state.selectedFloor === floor ? ' active' : ''}`}
                    onClick={() => onSelectFloor(floor)}
                  >
                    {floor}º
                  </button>
                ))}
              </div>
              <button
                type="button"
                id="btn-enter-floor"
                className={`cta-btn${state.interiorMode ? ' inside-active' : ''}`}
                onClick={onToggleInterior}
              >
                <span>{state.interiorMode ? '✕' : '🏠'}</span>
                <span id="enter-floor-text">
                  {state.interiorMode
                    ? `${property.interiorExitLabel} (${state.selectedFloor}º Andar)`
                    : `${property.interiorCtaLabel} — ${targetFloor}º Andar`}
                </span>
              </button>
            </div>
          ) : (
            <div className="section">
              <div className="section-title">
                <span>Setores do Lote</span>
                <span id="zone-label" style={{ color: 'var(--cyan)', fontWeight: 700 }}>
                  {activeZoneLabel}
                </span>
              </div>
              <div className="zone-grid" id="desktop-zone-grid">
                {(property.zones ?? []).map((zone) => (
                  <button
                    type="button"
                    key={zone.key}
                    className={`floor-btn${zone.key === 'all' ? ' full-span' : ''}${state.selectedZone === zone.key ? ' active' : ''}`}
                    onClick={() => onSelectZone(zone.key)}
                  >
                    {zone.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                id="btn-enter-walk"
                className={`cta-btn${state.interiorMode ? ' inside-active' : ''}`}
                onClick={onToggleInterior}
              >
                <span>{state.interiorMode ? '✕' : '🏠'}</span>
                <span id="enter-walk-text">
                  {state.interiorMode ? property.interiorExitLabel : property.interiorCtaLabel}
                </span>
              </button>
            </div>
          )}

          {/* Câmeras Rápidas */}
          <div className="section">
            <div className="section-title">
              <span>Câmeras Rápidas</span>
            </div>
            <div className="btn-grid-2">
              {property.cameraPresets.map((preset) => (
                <button
                  type="button"
                  key={preset.key}
                  className={`pill-btn${!state.interiorMode && state.activeCamPreset === preset.key ? ' active' : ''}`}
                  onClick={() => onApplyCamera(preset.key)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Camadas 3D */}
          <div className="section">
            <div className="section-title">
              <span>Camadas 3D</span>
            </div>
            <div className="toggle-list">
              <label className="toggle-item">
                <span>Trajetória Solar 3D</span>
                <input
                  type="checkbox"
                  id="toggle-solar-path"
                  checked={state.showSolarPath}
                  onChange={(e) => onToggleLayer('showSolarPath', e.target.checked)}
                />
                <span className="switch" />
              </label>

              <label className="toggle-item">
                <span>{property.mode === 'floors' ? 'Prédios Vizinhos' : 'Casas Vizinhas'}</span>
                <input
                  type="checkbox"
                  id="toggle-neighbors"
                  checked={state.showNeighbors}
                  onChange={(e) => onToggleLayer('showNeighbors', e.target.checked)}
                />
                <span className="switch" />
              </label>

              <label className="toggle-item">
                <span>Nomes das Ruas</span>
                <input
                  type="checkbox"
                  id="toggle-streets"
                  checked={state.showStreets}
                  onChange={(e) => onToggleLayer('showStreets', e.target.checked)}
                />
                <span className="switch" />
              </label>

              <label className="toggle-item">
                <span>{property.fourthLayerLabel}</span>
                <input
                  type="checkbox"
                  id="toggle-fourth-layer"
                  checked={state[property.fourthLayerKey]}
                  onChange={(e) => onToggleLayer(property.fourthLayerKey, e.target.checked)}
                />
                <span className="switch" />
              </label>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
