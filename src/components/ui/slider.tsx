import * as React from 'react';
import * as SliderPrimitive from '@radix-ui/react-slider';
import { cn } from '../../lib/utils';

export interface SliderProps
  extends React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> {
  variant?: 'default' | 'solar';
}

export const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  SliderProps
>(({ className, variant = 'default', ...props }, ref) => (
  <SliderPrimitive.Root
    ref={ref}
    className={cn(
      'relative flex w-full touch-none select-none items-center py-1.5 cursor-pointer group',
      className
    )}
    {...props}
  >
    <SliderPrimitive.Track
      className={cn(
        'relative h-1.5 w-full grow overflow-hidden rounded-full',
        variant === 'solar'
          ? 'solar-track-gradient ring-1 ring-white/15'
          : 'bg-white/12 ring-1 ring-white/[0.06]'
      )}
    >
      {variant === 'default' && (
        <SliderPrimitive.Range className="absolute h-full rounded-full bg-gradient-to-r from-amber-500/80 to-amber-400" />
      )}
    </SliderPrimitive.Track>
    <SliderPrimitive.Thumb
      className={cn(
        'block h-4 w-4 rounded-full border-2 border-white bg-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.65)] transition-transform duration-150',
        'hover:scale-115 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 focus-visible:ring-offset-1 focus-visible:ring-offset-slate-950',
        'active:scale-120 disabled:pointer-events-none disabled:opacity-50'
      )}
    />
  </SliderPrimitive.Root>
));
Slider.displayName = 'Slider';
