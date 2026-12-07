import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { SolarEngine } from '../engine/SolarEngine';
import type { SolarAppState, TelemetrySnapshot } from '../types/solar';

export interface SolarCanvasHandle {
  applyCameraPreset: (presetKey: string, instant?: boolean) => void;
  moveToWalkSpot: (roomKey: string, instant?: boolean) => void;
  alignCameraNorth: () => void;
}

export interface SolarCanvasProps {
  state: SolarAppState;
  onTelemetry: (snapshot: TelemetrySnapshot) => void;
  onCompass?: (headingDeg: number, cardinal: string) => void;
  onTimeTick: (newMinutes: number) => void;
  onReady: () => void;
  ref?: React.Ref<SolarCanvasHandle>;
}

export const SolarCanvas = React.forwardRef<SolarCanvasHandle, SolarCanvasProps>(
  function SolarCanvas({ state, onTelemetry, onCompass, onTimeTick, onReady }, ref) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const engineRef = useRef<SolarEngine | null>(null);
    const prevStateRef = useRef<SolarAppState | null>(null);
    const callbacksRef = useRef({ onTelemetry, onCompass, onTimeTick, onReady });
    callbacksRef.current = { onTelemetry, onCompass, onTimeTick, onReady };

    useImperativeHandle(
      ref,
      () => ({
        applyCameraPreset: (presetKey: string, instant = false) => {
          engineRef.current?.applyCameraPreset(presetKey, instant);
        },
        moveToWalkSpot: (roomKey: string, instant = false) => {
          engineRef.current?.moveToWalkSpot(roomKey, instant);
        },
        alignCameraNorth: () => {
          engineRef.current?.alignCameraNorth();
        },
      }),
      []
    );

    // Mount engine once
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const engine = new SolarEngine(container, state, {
        onTelemetry: (snap) => callbacksRef.current.onTelemetry(snap),
        onCompass: (headingDeg, cardinal) => callbacksRef.current.onCompass?.(headingDeg, cardinal),
        onTimeTick: (mins) => callbacksRef.current.onTimeTick(mins),
        onReady: () => callbacksRef.current.onReady(),
      });
      engineRef.current = engine;
      prevStateRef.current = { ...state };

      return () => {
        engine.dispose();
        engineRef.current = null;
        prevStateRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Sync state changes to engine
    useEffect(() => {
      const engine = engineRef.current;
      if (!engine) return;
      const prev = prevStateRef.current;

      if (prev && prev.propertyId !== state.propertyId) {
        engine.loadProperty(state.propertyId, state);
      } else {
        engine.syncState(state, prev);
      }
      prevStateRef.current = { ...state };
    }, [state]);

    return <div id="canvas-container" ref={containerRef} />;
  }
);
