import React from 'react';
import type {
  FacadeStatus,
  PropertyConfig,
  SolarAppState,
  TelemetrySnapshot,
} from '../types/solar';

export interface TelemetryHudProps {
  property: PropertyConfig;
  state: SolarAppState;
  telemetry: TelemetrySnapshot;
}

const STATUS_LABELS: Record<FacadeStatus, string> = {
  direct: 'Sol Direto',
  partial: 'Sol Parcial',
  neighbor: 'Sombra Vizinho',
  self: 'Sombra Própria',
  night: 'Noite',
};

function formatMinutes(minutes: number): string {
  const total = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getSunPhaseLabel(elevation: number, minutes: number): string {
  if (elevation <= -4) return '🌙 Noite';
  if (elevation <= 2) return minutes < 720 ? '🌅 Alvorada' : '🌇 Crepúsculo';
  if (elevation <= 16) return minutes < 720 ? '🌤️ Amanhecer' : '🌅 Entardecer';
  if (minutes < 690) return '☀️ Manhã';
  if (minutes < 870) return '☀️ Meio-dia';
  return '☀️ Tarde';
}

export const TelemetryHud: React.FC<TelemetryHudProps> = ({
  property,
  state,
  telemetry,
}) => {
  const { sunPos, sunriseSunset, facadeDiag } = telemetry;
  const phaseLabel = getSunPhaseLabel(sunPos.elevation, state.minutes);

  const scopeLabel =
    property.mode === 'floors'
      ? state.selectedFloor === 0
        ? 'Prédio inteiro'
        : `${state.selectedFloor}º andar`
      : property.zones?.find((z) => z.key === state.selectedZone)?.label ?? 'Lote / Fachadas';

  return (
    <section id="telemetry-hud" className="glass" aria-label="Telemetria Solar">
      <div className="hud-top-row">
        <span className="section-title" style={{ margin: 0 }}>
          Telemetria Solar
        </span>
        <span id="sun-phase-badge" className="sun-phase-pill">
          {phaseLabel}
        </span>
      </div>

      <div className="metrics-grid">
        <div className="metric-box">
          <div className="metric-label">Azimute</div>
          <div className="metric-val" id="val-azimuth">
            {sunPos.azimuth.toFixed(1)}°
          </div>
        </div>
        <div className="metric-box">
          <div className="metric-label">Elevação</div>
          <div className="metric-val" id="val-elevation">
            {sunPos.elevation.toFixed(1)}°
          </div>
        </div>
        <div className="metric-box">
          <div className="metric-label">Nascer do Sol</div>
          <div className="metric-val" id="val-sunrise">
            {formatMinutes(sunriseSunset.sunriseMin)}
          </div>
        </div>
        <div className="metric-box">
          <div className="metric-label">Pôr do Sol</div>
          <div className="metric-val" id="val-sunset">
            {formatMinutes(sunriseSunset.sunsetMin)}
          </div>
        </div>
      </div>

      <div>
        <div className="section-title" style={{ marginBottom: 6 }}>
          <span>Diagnóstico das Fachadas</span>
          <span id="diag-scope" style={{ color: 'var(--cyan)', fontSize: 10 }}>
            {scopeLabel}
          </span>
        </div>
        <div className="facade-list" id="desktop-facade-list">
          {property.facades.map((facade) => {
            const diag = facadeDiag[facade.key];
            const status: FacadeStatus = diag?.status ?? 'self';
            return (
              <div className="facade-card" key={facade.key} data-facade={facade.key}>
                <div className="facade-head">
                  <span>{facade.key}</span>
                  <span className="facade-dir" title={facade.sublabel}>
                    {facade.sublabel}
                  </span>
                </div>
                <span className={`status-chip st-${status}`} id={`st-${facade.key}`}>
                  {STATUS_LABELS[status]}
                </span>
              </div>
            );
          })}
        </div>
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
    </section>
  );
};
