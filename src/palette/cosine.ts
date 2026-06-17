// IQ cosine palettes: color(t) = a + b*cos(2pi*(c*t + d)).
// Ported set from the prototype (Appendix A) plus extras.

export type CosinePalette = {
  id: string;
  label: string;
  a: [number, number, number];
  b: [number, number, number];
  c: [number, number, number];
  d: [number, number, number];
};

export const PALETTES: CosinePalette[] = [
  {
    id: 'aurora',
    label: 'Aurora',
    a: [0.5, 0.5, 0.5],
    b: [0.5, 0.5, 0.5],
    c: [1.0, 1.0, 1.0],
    d: [0.0, 0.33, 0.67],
  },
  {
    id: 'lagoon',
    label: 'Lagoon',
    a: [0.5, 0.5, 0.5],
    b: [0.5, 0.5, 0.5],
    c: [1.0, 1.0, 0.5],
    d: [0.8, 0.9, 0.3],
  },
  {
    id: 'neon',
    label: 'Neon',
    a: [0.5, 0.5, 0.5],
    b: [0.5, 0.5, 0.5],
    c: [2.0, 1.0, 0.0],
    d: [0.5, 0.2, 0.25],
  },
  {
    id: 'plasma',
    label: 'Plasma',
    a: [0.8, 0.5, 0.4],
    b: [0.2, 0.4, 0.2],
    c: [2.0, 1.0, 1.0],
    d: [0.0, 0.25, 0.25],
  },
  {
    id: 'ember',
    label: 'Ember',
    a: [0.5, 0.35, 0.25],
    b: [0.5, 0.35, 0.2],
    c: [1.0, 1.0, 1.0],
    d: [0.0, 0.1, 0.2],
  },
  {
    id: 'voltage',
    label: 'Voltage',
    a: [0.5, 0.5, 0.5],
    b: [0.5, 0.5, 0.5],
    c: [1.0, 0.7, 0.4],
    d: [0.0, 0.15, 0.2],
  },
  {
    id: 'mint',
    label: 'Mint',
    a: [0.45, 0.55, 0.5],
    b: [0.4, 0.4, 0.4],
    c: [1.0, 1.0, 1.0],
    d: [0.5, 0.55, 0.6],
  },
  {
    id: 'bruise',
    label: 'Bruise',
    a: [0.5, 0.4, 0.55],
    b: [0.5, 0.4, 0.5],
    c: [1.0, 1.0, 1.0],
    d: [0.3, 0.5, 0.85],
  },
];

export const DEFAULT_PALETTE = PALETTES[0].id;

export function getPalette(id: string): CosinePalette {
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0];
}
