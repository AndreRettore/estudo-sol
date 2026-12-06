import React, { useState } from 'react';
import {
  Building2,
  Camera,
  ChevronDown,
  ChevronUp,
  Home,
  Lightbulb,
  LightbulbOff,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import type { LampsMode, PropertyConfig, SolarAppState } from '../types/solar';
import { cn } from '../lib/utils';

export interface InteriorBarProps {
  property: PropertyConfig;
  state: SolarAppState;
  onSelectFloor: (floor: number) => void;
  onSelectRoom: (roomKey: string) => void;
  onToggleFov: () => void;
  onCycleLamps: () => void;
  onExitInterior: () => void;
}

const LAMPS_LABELS: Record<LampsMode, string> = {
  auto: 'Auto',
  on: 'Ligadas',
  off: 'Desligadas',
};

export const InteriorBar: React.FC<InteriorBarProps> = ({
  property,
  state,
  onSelectFloor,
  onSelectRoom,
  onToggleFov,
  onCycleLamps,
  onExitInterior,
}) => {
  const [minimized, setMinimized] = useState(false);

  if (!state.interiorMode) {
    return null;
  }

  const maxFloors = property.numFloors ?? 12;
  const isFloors = property.mode === 'floors';
  const activeSpot = property.walkSpots.find((s) => s.key === state.interiorRoom);
  const titleText = isFloors
    ? `${state.selectedFloor}º Andar • ${property.interiorTitle}`
    : activeSpot
      ? `${property.interiorTitle} — ${activeSpot.label}`
      : property.interiorTitle;

  const isWideFov = state.interiorFov === 82;
  const isLampsOff = state.interiorLampsMode === 'off';

  return (
    <div
      id="interior-bar"
      className={cn(
        'fixed bottom-4 left-1/2 -translate-x-1/2 z-25 glass-panel rounded-2xl px-3.5 py-2.5 max-w-[calc(100vw-340px)] flex flex-col gap-2 transition-all duration-200',
        minimized && 'gap-0'
      )}
      role="region"
      aria-label="Controles do modo interior"
    >
      {/* Top control bar */}
      <div className="flex items-center gap-1.5 min-w-0">
        {/* Location / Floor Badge */}
        <div className="flex items-center gap-1.5 rounded-lg bg-amber-500/12 border border-amber-400/25 px-2.5 py-1 text-xs font-semibold text-amber-100 min-w-0">
          {isFloors ? (
            <Building2 className="h-3.5 w-3.5 shrink-0 text-amber-400" strokeWidth={1.75} />
          ) : (
            <Home className="h-3.5 w-3.5 shrink-0 text-amber-400" strokeWidth={1.75} />
          )}
          <span id="int-floor-title" className="truncate">
            {titleText}
          </span>
        </div>

        {/* Floor stepper */}
        {isFloors && (
          <div className="inline-flex items-center rounded-lg border border-white/10 bg-white/[0.04] p-0.5 shrink-0">
            <button
              type="button"
              id="int-floor-down"
              title="Andar abaixo"
              aria-label="Andar abaixo"
              disabled={state.selectedFloor <= 1}
              onClick={() => onSelectFloor(Math.max(1, state.selectedFloor - 1))}
              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-200 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <Minus className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
            <div className="h-3.5 w-px bg-white/10" />
            <button
              type="button"
              id="int-floor-up"
              title="Andar acima"
              aria-label="Andar acima"
              disabled={state.selectedFloor >= maxFloors}
              onClick={() => onSelectFloor(Math.min(maxFloors, state.selectedFloor + 1))}
              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-200 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        )}

        {/* FOV Lens toggle */}
        <button
          type="button"
          id="int-fov-toggle"
          title="Alternar lente grande-angular 0,5× ou 1×"
          onClick={onToggleFov}
          className={cn(
            'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-mono font-semibold transition-all shrink-0 cursor-pointer',
            isWideFov
              ? 'border-amber-400/45 bg-amber-500/18 text-amber-200 shadow-[0_0_10px_rgba(245,158,11,0.18)]'
              : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10 hover:text-white'
          )}
        >
          <Camera className="h-3 w-3" strokeWidth={1.75} />
          <span>{isWideFov ? '0,5×' : '1×'}</span>
        </button>

        {/* Interior Lamps toggle */}
        <button
          type="button"
          id="int-lamps-toggle"
          title="Alternar iluminação artificial interna"
          onClick={onCycleLamps}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-all shrink-0 cursor-pointer',
            state.interiorLampsMode === 'on'
              ? 'border-amber-400/45 bg-amber-500/18 text-amber-200'
              : state.interiorLampsMode === 'auto'
                ? 'border-white/12 bg-white/[0.06] text-slate-200 hover:bg-white/10'
                : 'border-white/10 bg-white/[0.03] text-slate-400 hover:bg-white/[0.08] hover:text-slate-200'
          )}
        >
          {isLampsOff ? (
            <LightbulbOff className="h-3.5 w-3.5 text-slate-400" strokeWidth={1.75} />
          ) : (
            <Lightbulb
              className={cn(
                'h-3.5 w-3.5',
                state.interiorLampsMode === 'on' ? 'text-amber-300' : 'text-amber-400/80'
              )}
              strokeWidth={1.75}
            />
          )}
          <span className="hidden sm:inline">{LAMPS_LABELS[state.interiorLampsMode]}</span>
        </button>

        {/* Minimize / Expand */}
        <button
          type="button"
          id="int-collapse-btn"
          title={minimized ? 'Expandir cômodos' : 'Recolher cômodos'}
          aria-label={minimized ? 'Expandir cômodos' : 'Recolher cômodos'}
          aria-expanded={!minimized}
          onClick={() => setMinimized((prev) => !prev)}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-300 transition-colors hover:bg-white/10 hover:text-white shrink-0 cursor-pointer"
        >
          {minimized ? (
            <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.75} />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
          )}
        </button>

        {/* Exit Interior Mode */}
        <button
          type="button"
          id="int-exit-btn"
          title="Sair do modo interior"
          aria-label="Sair do modo interior"
          onClick={onExitInterior}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-rose-400/35 bg-rose-500/14 text-rose-300 transition-colors hover:border-rose-400/60 hover:bg-rose-500/25 hover:text-rose-100 shrink-0 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      </div>

      {/* Room pills + keyboard hint */}
      {!minimized && (
        <>
          <div
            id="room-pills"
            className="hud-scroll flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {property.walkSpots.map((spot) => {
              const isActive = state.interiorRoom === spot.key;
              return (
                <button
                  type="button"
                  key={spot.key}
                  data-room={spot.key}
                  onClick={() => onSelectRoom(spot.key)}
                  className={cn(
                    'shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer whitespace-nowrap',
                    isActive
                      ? 'border-amber-400/55 bg-amber-500/20 text-amber-100 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
                      : 'border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/20 hover:bg-white/[0.09] hover:text-white'
                  )}
                >
                  {spot.label}
                </button>
              );
            })}
          </div>

          <div className="hidden sm:flex items-center justify-center gap-1.5 text-[10px] text-slate-400/90 leading-none pt-0.5 border-t border-white/[0.06]">
            <span>Arraste para olhar 360°</span>
            <span className="text-slate-600">•</span>
            <span className="inline-flex items-center gap-0.5">
              Use
              <kbd className="mx-0.5 rounded border border-white/15 bg-white/[0.07] px-1 py-0.5 font-mono text-[9px] text-slate-200">
                W
              </kbd>
              <kbd className="rounded border border-white/15 bg-white/[0.07] px-1 py-0.5 font-mono text-[9px] text-slate-200">
                A
              </kbd>
              <kbd className="rounded border border-white/15 bg-white/[0.07] px-1 py-0.5 font-mono text-[9px] text-slate-200">
                S
              </kbd>
              <kbd className="rounded border border-white/15 bg-white/[0.07] px-1 py-0.5 font-mono text-[9px] text-slate-200">
                D
              </kbd>
              para caminhar
            </span>
            <span className="text-slate-600">•</span>
            <span>Ajuste o horário para ver a luz entrar</span>
          </div>
        </>
      )}
    </div>
  );
};
