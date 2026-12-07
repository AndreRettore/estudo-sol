import React, { useImperativeHandle, useRef } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

export interface CompassWidgetHandle {
  setHeading: (headingDeg: number, cardinal: string) => void;
}

export interface CompassWidgetProps {
  headingDeg: number;
  cardinal: string;
  onAlignNorth: () => void;
}

const MAJOR_TICKS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

function formatCompassText(headingDeg: number, cardinal: string): string {
  const rounded = ((Math.round(headingDeg) % 360) + 360) % 360;
  return `${rounded}° ${cardinal}`;
}

export const CompassWidget = React.forwardRef<CompassWidgetHandle, CompassWidgetProps>(
  function CompassWidget({ headingDeg, cardinal, onAlignNorth }, ref) {
    const widgetRef = useRef<HTMLDivElement | null>(null);
    const dialRef = useRef<HTMLDivElement | null>(null);
    const badgeRef = useRef<HTMLDivElement | null>(null);
    const lastRoundedRef = useRef<number>(((Math.round(headingDeg) % 360) + 360) % 360);

    useImperativeHandle(
      ref,
      () => ({
        setHeading: (nextHeadingDeg: number, nextCardinal: string) => {
          if (dialRef.current) {
            dialRef.current.style.transform = `rotate(${-nextHeadingDeg}deg)`;
          }
          const rounded = ((Math.round(nextHeadingDeg) % 360) + 360) % 360;
          if (rounded !== lastRoundedRef.current) {
            lastRoundedRef.current = rounded;
            const text = `${rounded}° ${nextCardinal}`;
            if (badgeRef.current) {
              badgeRef.current.textContent = text;
            }
            if (widgetRef.current) {
              widgetRef.current.setAttribute(
                'aria-label',
                `Bússola: ${text}. Clique para alinhar o Norte para cima.`
              );
            }
          }
        },
      }),
      []
    );

    const initialText = formatCompassText(headingDeg, cardinal);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onAlignNorth();
      }
    };

    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            ref={widgetRef}
            id="compass-widget"
            className="fixed bottom-4 right-4 w-[76px] h-[76px] rounded-full glass-panel z-20 flex items-center justify-center cursor-pointer transition-transform duration-200 hover:scale-105 hover:border-amber-400/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 group"
            role="button"
            tabIndex={0}
            aria-label={`Bússola: ${initialText}. Clique para alinhar o Norte para cima.`}
            onClick={onAlignNorth}
            onKeyDown={handleKeyDown}
          >
            <div
              ref={dialRef}
              id="compass-dial"
              className="w-full h-full flex items-center justify-center will-change-transform"
              style={{ transform: `rotate(${-headingDeg}deg)` }}
            >
              <svg
                className="w-[88%] h-[88%] overflow-visible"
                viewBox="0 0 100 100"
                aria-hidden="true"
              >
                {/* Outer hairline ring */}
                <circle
                  cx="50"
                  cy="50"
                  r="46"
                  fill="none"
                  stroke="rgba(255,255,255,0.15)"
                  strokeWidth="1"
                />

                {/* Inner subtle dashed ring */}
                <circle
                  cx="50"
                  cy="50"
                  r="37"
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeDasharray="1.5 3.5"
                  strokeWidth="1"
                />

                {/* Graduated ticks every 30° */}
                {MAJOR_TICKS.map((deg) => {
                  const isCardinal = deg % 90 === 0;
                  return (
                    <line
                      key={deg}
                      x1="50"
                      y1={isCardinal ? 4 : 5}
                      x2="50"
                      y2={isCardinal ? 9.5 : 8}
                      stroke={
                        deg === 0
                          ? '#f43f5e'
                          : isCardinal
                            ? 'rgba(226,232,240,0.45)'
                            : 'rgba(255,255,255,0.2)'
                      }
                      strokeWidth={isCardinal ? '1.5' : '1'}
                      strokeLinecap="round"
                      transform={`rotate(${deg} 50 50)`}
                    />
                  );
                })}

                {/* North needle (rose-500) */}
                <polygon points="50,18 55.5,50 44.5,50" fill="#f43f5e" />
                {/* North needle facet highlight */}
                <polygon points="50,18 55.5,50 50,50" fill="rgba(255,255,255,0.18)" />

                {/* South needle (slate) */}
                <polygon points="50,82 55.5,50 44.5,50" fill="rgba(148,163,184,0.42)" />
                <polygon points="50,82 44.5,50 50,50" fill="rgba(15,23,42,0.25)" />

                {/* Center pivot */}
                <circle
                  cx="50"
                  cy="50"
                  r="4.2"
                  fill="#0f172a"
                  stroke="rgba(255,255,255,0.85)"
                  strokeWidth="1.6"
                />
                <circle cx="50" cy="50" r="1.4" fill="#fbbf24" />

                {/* Cardinal labels */}
                <text
                  x="50"
                  y="16"
                  textAnchor="middle"
                  fill="#fb7185"
                  fontSize="10.5"
                  fontWeight="800"
                  fontFamily="var(--font-sans), sans-serif"
                >
                  N
                </text>
                <text
                  x="50"
                  y="93"
                  textAnchor="middle"
                  fill="rgba(203,213,225,0.65)"
                  fontSize="8.5"
                  fontWeight="700"
                  fontFamily="var(--font-sans), sans-serif"
                >
                  S
                </text>
                <text
                  x="89.5"
                  y="53"
                  textAnchor="middle"
                  fill="rgba(203,213,225,0.65)"
                  fontSize="8.5"
                  fontWeight="700"
                  fontFamily="var(--font-sans), sans-serif"
                >
                  L
                </text>
                <text
                  x="10.5"
                  y="53"
                  textAnchor="middle"
                  fill="rgba(203,213,225,0.65)"
                  fontSize="8.5"
                  fontWeight="700"
                  fontFamily="var(--font-sans), sans-serif"
                >
                  O
                </text>
              </svg>
            </div>

            {/* Heading badge */}
            <div
              ref={badgeRef}
              id="compass-heading-badge"
              className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/15 bg-slate-950/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none text-slate-100 shadow-md backdrop-blur-md transition-colors group-hover:border-amber-400/40 group-hover:text-amber-200"
            >
              {initialText}
            </div>
          </div>
        </TooltipTrigger>
        <TooltipContent side="left">
          Clique para alinhar o Norte para cima
        </TooltipContent>
      </Tooltip>
    );
  }
);
