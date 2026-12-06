import React from 'react';
import { Compass, Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import { cn } from '../lib/utils';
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

const STATUS_META: Record<
  FacadeStatus,
  { label: string; chipClass: string; dotClass: string }
> = {
  direct: {
    label: 'Sol Direto',
    chipClass: 'border-amber-400/35 bg-amber-500/15 text-amber-200',
    dotClass: 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.85)]',
  },
  partial: {
    label: 'Sol Parcial',
    chipClass: 'border-orange-400/30 bg-orange-500/12 text-orange-200',
    dotClass: 'bg-orange-400',
  },
  neighbor: {
    label: 'Sombra Vizinho',
    chipClass: 'border-rose-400/30 bg-rose-500/12 text-rose-200',
    dotClass: 'bg-rose-400',
  },
  self: {
    label: 'Sombra Própria',
    chipClass: 'border-slate-500/30 bg-slate-500/15 text-slate-300',
    dotClass: 'bg-slate-400',
  },
  night: {
    label: 'Noite',
    chipClass: 'border-indigo-400/25 bg-indigo-500/12 text-indigo-300',
    dotClass: 'bg-indigo-400',
  },
};

interface SunPhaseInfo {
  label: string;
  kind: 'night' | 'sunrise' | 'sunset' | 'sun';
  pillClass: string;
}

function formatMinutes(minutes: number): string {
  const total = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getSunPhase(elevation: number, minutes: number): SunPhaseInfo {
  if (elevation <= -4) {
    return {
      label: 'Noite',
      kind: 'night',
      pillClass: 'border-indigo-400/30 bg-indigo-500/15 text-indigo-200',
    };
  }
  if (elevation <= 2) {
    return minutes < 720
      ? {
          label: 'Alvorada',
          kind: 'sunrise',
          pillClass: 'border-orange-400/30 bg-orange-500/15 text-orange-200',
        }
      : {
          label: 'Crepúsculo',
          kind: 'sunset',
          pillClass: 'border-orange-400/30 bg-orange-500/15 text-orange-200',
        };
  }
  if (elevation <= 16) {
    return minutes < 720
      ? {
          label: 'Amanhecer',
          kind: 'sunrise',
          pillClass: 'border-amber-400/30 bg-amber-500/15 text-amber-200',
        }
      : {
          label: 'Entardecer',
          kind: 'sunset',
          pillClass: 'border-orange-400/30 bg-orange-500/15 text-orange-200',
        };
  }
  if (minutes < 690) {
    return {
      label: 'Manhã',
      kind: 'sun',
      pillClass: 'border-amber-400/35 bg-amber-500/15 text-amber-200',
    };
  }
  if (minutes < 870) {
    return {
      label: 'Meio-dia',
      kind: 'sun',
      pillClass: 'border-amber-300/40 bg-amber-400/20 text-amber-100',
    };
  }
  return {
    label: 'Tarde',
    kind: 'sun',
    pillClass: 'border-amber-400/35 bg-amber-500/15 text-amber-200',
  };
}

function renderPhaseIcon(kind: SunPhaseInfo['kind']): React.ReactNode {
  switch (kind) {
    case 'night':
      return <Moon className="h-3 w-3 shrink-0" strokeWidth={1.75} />;
    case 'sunrise':
      return <Sunrise className="h-3 w-3 shrink-0" strokeWidth={1.75} />;
    case 'sunset':
      return <Sunset className="h-3 w-3 shrink-0" strokeWidth={1.75} />;
    case 'sun':
      return <Sun className="h-3 w-3 shrink-0" strokeWidth={1.75} />;
  }
}

export const TelemetryHud: React.FC<TelemetryHudProps> = ({
  property,
  state,
  telemetry,
}) => {
  const { sunPos, sunriseSunset, facadeDiag } = telemetry;
  const phase = getSunPhase(sunPos.elevation, state.minutes);

  const scopeLabel =
    property.mode === 'floors'
      ? state.selectedFloor === 0
        ? 'Prédio inteiro'
        : `${state.selectedFloor}º andar`
      : property.zones?.find((z) => z.key === state.selectedZone)?.label ?? 'Lote / Fachadas';

  return (
    <section
      id="telemetry-hud"
      aria-label="Telemetria Solar"
      className="desktop-hud glass-panel fixed top-3.5 right-3.5 w-[304px] rounded-2xl p-3.5 z-20 flex-col gap-3"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-400">
          <Compass className="h-3.5 w-3.5 text-amber-400/90" strokeWidth={1.75} />
          Telemetria Solar
        </span>

        <span
          id="sun-phase-badge"
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
            phase.pillClass
          )}
        >
          {renderPhaseIcon(phase.kind)}
          <span>{phase.label}</span>
        </span>
      </div>

      {/* 2x2 Metrics */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-2.5 py-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
            Azimute
          </div>
          <div
            id="val-azimuth"
            className="mt-0.5 font-mono text-[15px] font-semibold tracking-tight tabular-nums text-slate-50"
          >
            {sunPos.azimuth.toFixed(1)}°
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-2.5 py-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
            Elevação
          </div>
          <div
            id="val-elevation"
            className="mt-0.5 font-mono text-[15px] font-semibold tracking-tight tabular-nums text-slate-50"
          >
            {sunPos.elevation.toFixed(1)}°
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-2.5 py-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
            Nascer do Sol
          </div>
          <div
            id="val-sunrise"
            className="mt-0.5 font-mono text-[15px] font-semibold tracking-tight tabular-nums text-slate-50"
          >
            {formatMinutes(sunriseSunset.sunriseMin)}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] px-2.5 py-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
            Pôr do Sol
          </div>
          <div
            id="val-sunset"
            className="mt-0.5 font-mono text-[15px] font-semibold tracking-tight tabular-nums text-slate-50"
          >
            {formatMinutes(sunriseSunset.sunsetMin)}
          </div>
        </div>
      </div>

      {/* Diagnóstico das Fachadas */}
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
            Diagnóstico das Fachadas
          </span>
          <span
            id="diag-scope"
            className="max-w-[112px] truncate rounded-md border border-cyan-400/25 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-medium text-cyan-300"
            title={scopeLabel}
          >
            {scopeLabel}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5" id="desktop-facade-list">
          {property.facades.map((facade) => {
            const diag = facadeDiag[facade.key];
            const status: FacadeStatus = diag?.status ?? 'self';
            const meta = STATUS_META[status];

            return (
              <div
                key={facade.key}
                data-facade={facade.key}
                className="flex min-w-0 flex-col gap-1.5 overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.03] p-2"
              >
                <div className="min-w-0">
                  <div className="font-mono text-xs font-bold tracking-tight text-slate-100">
                    {facade.key}
                  </div>
                  <div
                    className="truncate text-[10px] text-slate-400"
                    title={facade.sublabel}
                  >
                    {facade.sublabel}
                  </div>
                </div>

                <span
                  id={`st-${facade.key}`}
                  className={cn(
                    'inline-flex w-fit max-w-full items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold',
                    meta.chipClass
                  )}
                >
                  <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', meta.dotClass)} />
                  <span className="truncate">{meta.label}</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Solar Arc Legend */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/[0.07] pt-2.5 text-[10px] text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-[3px] w-3 rounded-full bg-[#fbbf24]" />
          Dia atual
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-[3px] w-3 rounded-full bg-[#f97316]" />
          Verão
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-[3px] w-3 rounded-full bg-[#38bdf8]" />
          Equinócio
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-[3px] w-3 rounded-full bg-[#818cf8]" />
          Inverno
        </span>
      </div>
    </section>
  );
};
