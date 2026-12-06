import * as React from 'react';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cn } from '../../lib/utils';

export const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitive.Root
    ref={ref}
    className={cn(
      'peer inline-flex h-[18px] w-[34px] shrink-0 cursor-pointer items-center rounded-full border border-white/10 transition-colors duration-200',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60',
      'data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-400/60 data-[state=checked]:shadow-[0_0_10px_rgba(245,158,11,0.4)]',
      'data-[state=unchecked]:bg-white/15',
      'disabled:cursor-not-allowed disabled:opacity-50',
      className
    )}
    {...props}
  >
    <SwitchPrimitive.Thumb
      className={cn(
        'pointer-events-none block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform duration-200',
        'data-[state=checked]:translate-x-[17px] data-[state=unchecked]:translate-x-[1px]'
      )}
    />
  </SwitchPrimitive.Root>
));
Switch.displayName = 'Switch';
