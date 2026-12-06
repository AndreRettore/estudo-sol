import React, { useState } from 'react';
import type { LampsMode, PropertyConfig, SolarAppState } from '../types/solar';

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
  auto: '💡 Auto',
  on: '💡 Ligadas',
  off: '💡 Desligadas',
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

  return (
    <div
      id="interior-bar"
      className={`glass visible${minimized ? ' minimized' : ''}`}
      role="region"
      aria-label="Controles do modo interior"
    >
      <div className="interior-top">
        <span className="interior-badge">
          🏠 <span id="int-floor-title">{titleText}</span>
        </span>

        {isFloors && (
          <>
            <button
              type="button"
              className="floor-step-btn"
              id="int-floor-down"
              title="Andar abaixo"
              disabled={state.selectedFloor <= 1}
              onClick={() => onSelectFloor(Math.max(1, state.selectedFloor - 1))}
            >
              −
            </button>
            <button
              type="button"
              className="floor-step-btn"
              id="int-floor-up"
              title="Andar acima"
              disabled={state.selectedFloor >= maxFloors}
              onClick={() => onSelectFloor(Math.min(maxFloors, state.selectedFloor + 1))}
            >
              +
            </button>
          </>
        )}

        <button
          type="button"
          className={`room-pill${state.interiorFov === 82 ? ' active' : ''}`}
          id="int-fov-toggle"
          title="Alternar lente grande-angular 0,5× (estilo iPhone) ou 1×"
          onClick={onToggleFov}
        >
          {state.interiorFov === 82 ? '0,5×' : '1×'}
        </button>

        <button
          type="button"
          className="room-pill"
          id="int-lamps-toggle"
          title="Alternar luzes artificiais internas"
          onClick={onCycleLamps}
        >
          {LAMPS_LABELS[state.interiorLampsMode]}
        </button>

        <button
          type="button"
          className="room-pill"
          id="int-collapse-btn"
          title="Recolher/expandir cômodos"
          aria-expanded={!minimized}
          onClick={() => setMinimized((prev) => !prev)}
        >
          {minimized ? '▴' : '▾'}
        </button>

        <button
          type="button"
          className="room-pill"
          id="int-exit-btn"
          title="Sair do modo interior"
          style={{ borderColor: 'rgba(251,113,133,0.6)', color: '#fecdd3' }}
          onClick={onExitInterior}
        >
          ✕
        </button>
      </div>

      <div className="room-pills" id="room-pills">
        {property.walkSpots.map((spot) => (
          <button
            type="button"
            key={spot.key}
            className={`room-pill${state.interiorRoom === spot.key ? ' active' : ''}`}
            data-room={spot.key}
            onClick={() => onSelectRoom(spot.key)}
          >
            {spot.label}
          </button>
        ))}
      </div>

      <div className="interior-hint">
        Arraste para olhar 360° • Use WASD / Setas para caminhar • Ajuste o horário para ver a luz entrar
      </div>
    </div>
  );
};
