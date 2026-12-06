import React, { useEffect, useState } from 'react';
import { PROPERTY_LIST } from '../config/properties';
import type {
  FacadeStatus,
  LayerState,
  MobileTab,
  PropertyConfig,
  PropertyId,
  SolarAppState,
  SpeedMultiplier,
  TelemetrySnapshot,
} from '../types/solar';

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

  const getDrawerTitle = (): string => {
    if (activeTab === 'date') return '📅 Data & Solstícios';
    if (activeTab === 'floor') {
      return property.mode === 'floors'
        ? '🏢 Andares & Interior 3D'
        : '🏡 Setores do Lote & Passeio 3D';
    }
    if (activeTab === 'cam') return '📷 Câmeras & Camadas 3D';
    if (activeTab === 'info') {
      const scope =
        property.mode === 'floors'
          ? state.selectedFloor > 0
            ? `${state.selectedFloor}º Andar`
            : 'Prédio'
          : property.zones?.find((z) => z.key === state.selectedZone)?.label ?? 'Lote';
      return `☀️ Telemetria (${scope})`;
    }
    return 'Controles';
  };

  return (
    <>
      {/* Mobile Top Bar */}
      <header id="mobile-topbar" className="glass">
        <div className="m-title-wrap">
          <div className="m-title">{property.mobileTitle}</div>
          <div className="m-sub">
            <span id="m-date-short">{dateShort}</span> •{' '}
            <span id="m-az-el">
              Az {Math.round(sunPos.azimuth)}° El {Math.round(sunPos.elevation)}°
            </span>
          </div>
        </div>
        <select
          className="m-loc-select"
          aria-label="Selecionar local"
          value={property.id}
          onChange={(e) => onChangeProperty(e.target.value as PropertyId)}
        >
          {PROPERTY_LIST.map((item) => (
            <option key={item.id} value={item.id}>
              {item.mobileTitle}
            </option>
          ))}
        </select>
        <div className="m-sun-pill" id="m-time-pill">
          {timeText}
        </div>
        <button
          type="button"
          id="m-hud-toggle"
          className="m-hud-btn"
          title="Ocultar controles (tela limpa)"
          aria-label="Ocultar controles"
          onClick={() => {
            setHudHidden(true);
            onSetActiveTab(null);
          }}
        >
          👁️
        </button>
      </header>

      <button
        type="button"
        id="m-hud-restore"
        className="glass"
        title="Mostrar controles"
        onClick={() => setHudHidden(false)}
      >
        👁️ Controles
      </button>

      {/* Mobile Expandable Drawer */}
      <div id="mobile-drawer" className={`glass${activeTab ? ' open' : ''}`}>
        <div className="m-drawer-header">
          <span id="m-drawer-title">{getDrawerTitle()}</span>
          <button
            type="button"
            id="m-drawer-close"
            className="icon-btn"
            style={{ width: 26, height: 26 }}
            aria-label="Fechar painel"
            onClick={() => onSetActiveTab(null)}
          >
            ✕
          </button>
        </div>

        <div className="m-drawer-content" id="m-drawer-content">
          {activeTab === 'date' && (
            <>
              <div className="control-row">
                <span id="m-doy-lbl" style={{ fontWeight: 600 }}>
                  {dateShort} (Dia {state.dayOfYear}/365)
                </span>
                <input
                  type="date"
                  id="m-date-input"
                  value={dateInputVal}
                  onChange={handleDateChange}
                />
              </div>
              <input
                type="range"
                id="m-day-slider"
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
            </>
          )}

          {activeTab === 'floor' && property.mode === 'floors' && (
            <>
              <button
                type="button"
                id="m-enter-floor-btn"
                className={`cta-btn${state.interiorMode ? ' inside-active' : ''}`}
                onClick={() => {
                  onToggleInterior();
                  onSetActiveTab(null);
                }}
              >
                {state.interiorMode
                  ? `✕ ${property.interiorExitLabel} (${state.selectedFloor}º Andar)`
                  : `🏠 ${property.interiorCtaLabel} — ${targetFloor}º Andar`}
              </button>
              <div className="floor-grid" id="mobile-floor-grid">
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
            </>
          )}

          {activeTab === 'floor' && property.mode === 'zones' && (
            <>
              <button
                type="button"
                id="m-enter-walk-btn"
                className={`cta-btn${state.interiorMode ? ' inside-active' : ''}`}
                onClick={() => {
                  onToggleInterior();
                  onSetActiveTab(null);
                }}
              >
                {state.interiorMode
                  ? `✕ ${property.interiorExitLabel}`
                  : `🏠 ${property.interiorCtaLabel}`}
              </button>
              <div className="zone-grid" id="mobile-zone-grid">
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
            </>
          )}

          {activeTab === 'cam' && (
            <>
              <div className="btn-grid-2">
                {property.cameraPresets.map((preset) => (
                  <button
                    type="button"
                    key={preset.key}
                    className={`pill-btn${!state.interiorMode && state.activeCamPreset === preset.key ? ' active' : ''}`}
                    onClick={() => {
                      onApplyCamera(preset.key);
                      onSetActiveTab(null);
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="toggle-list">
                <label className="toggle-item">
                  <span>Trajetória Solar 3D</span>
                  <input
                    type="checkbox"
                    checked={state.showSolarPath}
                    onChange={(e) => onToggleLayer('showSolarPath', e.target.checked)}
                  />
                  <span className="switch" />
                </label>
                <label className="toggle-item">
                  <span>{property.mode === 'floors' ? 'Prédios Vizinhos' : 'Casas Vizinhas'}</span>
                  <input
                    type="checkbox"
                    checked={state.showNeighbors}
                    onChange={(e) => onToggleLayer('showNeighbors', e.target.checked)}
                  />
                  <span className="switch" />
                </label>
                <label className="toggle-item">
                  <span>Nomes das Ruas</span>
                  <input
                    type="checkbox"
                    checked={state.showStreets}
                    onChange={(e) => onToggleLayer('showStreets', e.target.checked)}
                  />
                  <span className="switch" />
                </label>
                <label className="toggle-item">
                  <span>{property.fourthLayerLabel}</span>
                  <input
                    type="checkbox"
                    checked={state[property.fourthLayerKey]}
                    onChange={(e) => onToggleLayer(property.fourthLayerKey, e.target.checked)}
                  />
                  <span className="switch" />
                </label>
              </div>
            </>
          )}

          {activeTab === 'info' && (
            <>
              <div className="metrics-grid">
                <div className="metric-box">
                  <div className="metric-label">Azimute</div>
                  <div className="metric-val">{sunPos.azimuth.toFixed(1)}°</div>
                </div>
                <div className="metric-box">
                  <div className="metric-label">Elevação</div>
                  <div className="metric-val">{sunPos.elevation.toFixed(1)}°</div>
                </div>
                <div className="metric-box">
                  <div className="metric-label">Nascer do Sol</div>
                  <div className="metric-val">{formatMinutes(sunriseSunset.sunriseMin)}</div>
                </div>
                <div className="metric-box">
                  <div className="metric-label">Pôr do Sol</div>
                  <div className="metric-val">{formatMinutes(sunriseSunset.sunsetMin)}</div>
                </div>
              </div>

              <div className="facade-list">
                {property.facades.map((facade) => {
                  const status: FacadeStatus = facadeDiag[facade.key]?.status ?? 'self';
                  return (
                    <div className="facade-card" key={facade.key}>
                      <div className="facade-head">
                        <span>{facade.key}</span>
                        <span className="facade-dir" title={facade.sublabel}>
                          {facade.sublabel}
                        </span>
                      </div>
                      <span className={`status-chip st-${status}`}>
                        {STATUS_LABELS[status]}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="arc-legend">
                <span className="legend-item">
                  <span className="legend-line" style={{ background: '#fbbf24' }} />
                  Dia atual
                </span>
                <span className="legend-item">
                  <span className="legend-line" style={{ background: '#f97316' }} />
                  Verão
                </span>
                <span className="legend-item">
                  <span className="legend-line" style={{ background: '#38bdf8' }} />
                  Equinócio
                </span>
                <span className="legend-item">
                  <span className="legend-line" style={{ background: '#818cf8' }} />
                  Inverno
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Mobile Bottom Dock */}
      <div id="mobile-bottom-dock" className="glass">
        <div className="m-time-row">
          <button
            type="button"
            id="m-play-btn"
            className={`m-play-btn${state.playing ? ' playing' : ''}`}
            title="Play/Pause"
            onClick={onTogglePlay}
          >
            {state.playing ? '⏸' : '▶'}
          </button>
          <input
            type="range"
            id="m-time-slider"
            min={0}
            max={1439}
            step={1}
            value={Math.round(state.minutes)}
            style={{ flex: 1 }}
            onChange={(e) => onSetMinutes(Number(e.target.value))}
          />
          <button
            type="button"
            id="m-speed-btn"
            className="speed-btn active"
            style={{ minWidth: 34 }}
            onClick={handleCycleSpeed}
          >
            {state.speed}×
          </button>
        </div>
        <div className="m-nav-tabs">
          <button
            type="button"
            className={`m-tab-btn${activeTab === 'date' ? ' active' : ''}`}
            onClick={() => handleToggleTab('date')}
          >
            📅 Data
          </button>
          <button
            type="button"
            className={`m-tab-btn${activeTab === 'floor' ? ' active' : ''}`}
            onClick={() => handleToggleTab('floor')}
          >
            {property.mode === 'floors' ? '🏢 Andar' : '🏡 Setor'}
          </button>
          <button
            type="button"
            className={`m-tab-btn${activeTab === 'cam' ? ' active' : ''}`}
            onClick={() => handleToggleTab('cam')}
          >
            📷 Vistas
          </button>
          <button
            type="button"
            className={`m-tab-btn${activeTab === 'info' ? ' active' : ''}`}
            onClick={() => handleToggleTab('info')}
          >
            ☀️ Sol
          </button>
        </div>
      </div>
    </>
  );
};
