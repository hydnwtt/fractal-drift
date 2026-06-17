// Preset <-> URL hash. JSON -> deflate (pako) -> base64url in location.hash.

import pako from 'pako';
import type { Preset } from './schema';
import { useStore, type State } from '../store';
import { descriptorsForScene } from '../scenes/registry';

export function stateToPreset(s: State): Preset {
  // Only keep params relevant to the current scene to keep URLs short.
  const ids = new Set(descriptorsForScene(s.sceneId).map((d) => d.id));
  const params: Preset['params'] = {};
  for (const id of ids) if (s.params[id] !== undefined) params[id] = s.params[id];
  return {
    v: 1,
    scene: s.sceneId,
    params,
    palette: { id: s.palette.id, cycleSpeed: s.palette.cycleSpeed, phase: s.palette.phase },
    audio: { modulations: s.audio.modulations },
    rider: { enabled: s.rider.enabled, skin: s.rider.skin },
  };
}

export function applyPreset(p: Preset) {
  const st = useStore.getState();
  st.hydrate({
    sceneId: p.scene,
    params: { ...st.params, ...p.params },
    palette: { ...st.palette, ...p.palette, phase: p.palette.phase ?? 0 },
    audio: { ...st.audio, modulations: p.audio?.modulations ?? st.audio.modulations },
    rider: p.rider ? { ...st.rider, ...p.rider } : st.rider,
  });
}

function base64urlEncode(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64urlDecode(str: string): Uint8Array {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function encodePreset(p: Preset): string {
  const json = JSON.stringify(p);
  const deflated = pako.deflate(json);
  return base64urlEncode(deflated);
}

export function decodePreset(hash: string): Preset | null {
  try {
    const bytes = base64urlDecode(hash);
    const json = pako.inflate(bytes, { to: 'string' });
    const obj = JSON.parse(json);
    if (obj && obj.v === 1) return obj as Preset;
  } catch {
    /* malformed hash */
  }
  return null;
}

export function buildShareUrl(p: Preset): string {
  const enc = encodePreset(p);
  const base = `${location.origin}${location.pathname}`;
  return `${base}#p=${enc}`;
}

export function readHashPreset(): Preset | null {
  const h = location.hash;
  const m = /[#&]p=([^&]+)/.exec(h);
  if (!m) return null;
  return decodePreset(m[1]);
}
