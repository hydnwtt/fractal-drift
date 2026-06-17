import { createContext, useContext } from 'react';
import type { Renderer } from '../engine/Renderer';

export const EngineContext = createContext<Renderer | null>(null);

export function useRenderer(): Renderer {
  const r = useContext(EngineContext);
  if (!r) throw new Error('Renderer not ready');
  return r;
}

export function useMaybeRenderer(): Renderer | null {
  return useContext(EngineContext);
}
