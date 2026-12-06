import React from 'react';

export interface CompassWidgetProps {
  headingDeg: number;
  cardinal: string;
  onAlignNorth: () => void;
}

export const CompassWidget: React.FC<CompassWidgetProps> = ({
  headingDeg,
  cardinal,
  onAlignNorth,
}) => {
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onAlignNorth();
    }
  };

  return (
    <div
      id="compass-widget"
      className="glass"
      role="button"
      tabIndex={0}
      title="Clique para alinhar o Norte para cima"
      aria-label={`Bússola: ${Math.round(headingDeg)}° ${cardinal}. Clique para alinhar o Norte para cima.`}
      onClick={onAlignNorth}
      onKeyDown={handleKeyDown}
    >
      <div
        id="compass-dial"
        style={{ transform: `rotate(${-headingDeg}deg)` }}
      >
        <svg className="compass-svg" viewBox="0 0 100 100" aria-hidden="true">
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1.5"
          />
          <circle
            cx="50"
            cy="50"
            r="40"
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeDasharray="2 4"
            strokeWidth="1.5"
          />
          <polygon points="50,15 56,50 44,50" fill="#ef4444" />
          <polygon points="50,85 56,50 44,50" fill="rgba(226,232,240,0.45)" />
          <circle cx="50" cy="50" r="4.5" fill="#fff" />
          <text
            x="50"
            y="13"
            textAnchor="middle"
            fill="#f87171"
            fontSize="11"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            N
          </text>
          <text
            x="50"
            y="96"
            textAnchor="middle"
            fill="rgba(255,255,255,0.55)"
            fontSize="9"
            fontWeight="700"
            fontFamily="sans-serif"
          >
            S
          </text>
          <text
            x="91"
            y="53"
            textAnchor="middle"
            fill="rgba(255,255,255,0.55)"
            fontSize="9"
            fontWeight="700"
            fontFamily="sans-serif"
          >
            L
          </text>
          <text
            x="9"
            y="53"
            textAnchor="middle"
            fill="rgba(255,255,255,0.55)"
            fontSize="9"
            fontWeight="700"
            fontFamily="sans-serif"
          >
            O
          </text>
        </svg>
      </div>
      <div id="compass-heading-badge">
        {Math.round(headingDeg)}° {cardinal}
      </div>
    </div>
  );
};
