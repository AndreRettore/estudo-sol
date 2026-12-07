import React from 'react';
import { RotateCcw, Sun } from 'lucide-react';
import {
  DEFAULT_EXPOSURE,
  EXPOSURE_MAX,
  EXPOSURE_MIN,
  EXPOSURE_STEP,
} from '../types/solar';
import { cn } from '../lib/utils';
import { Slider } from './ui/slider';

export interface ExposureControlProps {
  value: number;
  onChange: (value: number) => void;
  sliderId?: string;
  compact?: boolean;
}

/**
 * Shared tone-mapping exposure slider with value readout and reset-to-default action.
 */
export const ExposureControl: React.FC<ExposureControlProps> = ({
  value,
  onChange,
  sliderId = 'exposure-slider',
  compact = false,
}) => {
  const isCustom = Math.abs(value - DEFAULT_EXPOSURE) > 0.01;

  return (
    <div className={cn('space-y-1.5', compact ? 'pt-1' : 'pt-1.5')}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
          <Sun className="h-3 w-3 text-amber-400/90" strokeWidth={1.75} />
          <span>Exposição</span>
        </span>

        <div className="flex items-center gap-1.5">
          {isCustom && (
            <button
              type="button"
              title={`Restaurar padrão (${DEFAULT_EXPOSURE.toFixed(2)})`}
              aria-label="Restaurar exposição padrão"
              onClick={() => onChange(DEFAULT_EXPOSURE)}
              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-slate-300 transition-colors hover:border-white/20 hover:bg-white/[0.08] hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-2.5 w-2.5" strokeWidth={1.75} />
              <span>Padrão</span>
            </button>
          )}
          <span
            data-testid={`${sliderId}-value`}
            className="rounded-md border border-amber-400/30 bg-amber-500/12 px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-amber-200"
          >
            {value.toFixed(2)}
          </span>
        </div>
      </div>

      <Slider
        id={sliderId}
        aria-label="Exposição da cena 3D"
        min={EXPOSURE_MIN}
        max={EXPOSURE_MAX}
        step={EXPOSURE_STEP}
        value={[value]}
        onValueChange={([val]) => {
          if (typeof val === 'number') onChange(val);
        }}
      />
    </div>
  );
};
