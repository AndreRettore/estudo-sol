import React from 'react';
import { Sun } from 'lucide-react';
import { cn } from '../lib/utils';

export interface LoaderProps {
  visible: boolean;
  subtitle: string;
}

export const Loader: React.FC<LoaderProps> = ({ visible, subtitle }) => {
  return (
    <div
      id="loader"
      aria-hidden={!visible}
      className={cn(
        'fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#090d1a]/92 backdrop-blur-md transition-opacity duration-400',
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      )}
    >
      <div className="relative flex h-16 w-16 items-center justify-center">
        <div className="absolute inset-0 rounded-full bg-amber-500/15 blur-xl" />
        <div className="loader-spinner absolute inset-0 rounded-full border-2 border-white/10 border-t-amber-400 border-r-amber-400/40" />
        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-400/25 bg-amber-500/10 text-amber-400">
          <Sun className="h-5 w-5" strokeWidth={1.75} />
        </div>
      </div>

      <div className="flex flex-col items-center gap-1 px-6 text-center">
        <div className="text-sm font-semibold tracking-tight text-slate-50">
          Carregando Estudo Solar 3D...
        </div>
        <div className="text-xs text-slate-400">{subtitle}</div>
      </div>
    </div>
  );
};
