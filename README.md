# Fractal Drift

A real-time, GPU-driven psychedelic fractal visualizer for the web. Built to be
watched fullscreen with music: every fractal family animates continuously,
parameters can be driven by live audio, and any moment can be exported as an
image or video.

WebGL2 · React 18 · TypeScript · Vite · Tailwind · Zustand

## Quick start

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build to dist/
npm run preview  # serve the production build
```

Requires a browser with **WebGL2** (recent Chrome, Edge, Firefox, Safari). The
app fails gracefully with a message if WebGL2 is unavailable.

## Scenes

| # | Scene | What it is |
|---|-------|-----------|
| 1 | **Escape** | Mandelbrot/Julia, Burning Ship, Multibrot, Phoenix, Celtic, Newton — smooth iteration coloring + orbit traps. Drag to pan, wheel to zoom. |
| 2 | **Kaleido** | Radial-mirror kaleidoscope with log-polar infinite zoom. Procedural FBM, or feed an image / video / webcam. |
| 3 | **Tunnel** | Winding kaleido tube flying toward a swaying vanishing point. Drives the Rider overlay. |
| 4 | **Folding** | Space-folding fractals — Kali set, Mandelbox-2D, Apollonian gasket. |
| 5 | **Raymarch** | 3D fly-through of a distance estimator — Mandelbulb, Mandelbox, Quaternion Julia. Drag to look around. |
| 6 | **Living** | Feedback simulations — Gray-Scott reaction-diffusion + curl-noise dye flow. |
| 7 | **Flames** | Fractal flames via the chaos game — weighted affine IFS + nonlinear variations, log-density tone-mapped. |

## Audio-reactive engine ("Dancing Flames")

Enable a **mic** or load an **audio file** in the Audio panel. The analyser
derives `bass / mid / treble / rms / beat` bands, and a modulation matrix routes
any band onto any modulatable parameter (`add` or `mult`). 2–3 sensible default
routes load per scene so it's reactive immediately.

## Presets, share & discovery

- **Library** — curated starter presets per scene.
- **Share** — current state is deflate-compressed (pako) into the URL hash;
  opening the link reproduces the scene exactly.
- **Surprise** — randomize within sane ranges. **Mutate** — jitter the current
  preset for nearby variations.

## Export

- **PNG** at 1×/2×/4× supersample (offscreen, independent of display DPR).
- **WebM** via `canvas.captureStream()` + `MediaRecorder` (vp9 when supported).
  Captures at display resolution in real time; true offline hi-res render is a
  desktop-wrapper stretch goal.

## Keyboard shortcuts

`Space` play/pause · `H` hide UI · `S` save PNG · `R` record · `1–7` scenes ·
`←/→` palette · `M` mutate · `F` fullscreen · double-click canvas = fullscreen.

## Architecture

```
src/
  engine/     Renderer (RAF loop, post chain, nav, media), Program, RenderTargets,
              fullscreen triangle, SinglePassScene factory, bloom post
  scenes/     one folder per family; registry.ts wires them up
  shaders/lib common GLSL chunks (hash, noise, fbm, palette, symmetry) as strings
  audio/      AudioEngine (bands + beat) + modulation matrix
  palette/    IQ cosine palettes
  presets/    schema, URL serialize, library, mutate
  export/     png + webm
  overlay/    Rider character (SVG)
  ui/         glassmorphic console generated from ParamDescriptor[]
  store.ts    single Zustand store (render-loop state stays out of React)
```

The **`ParamDescriptor`** is the single source of truth for each parameter — it
generates the UI control, the preset schema entry, and the audio-modulation
target list. The **`Scene`** interface lets every family plug into the renderer
the same way (single-pass / feedback / accumulate).

### Notes & known limitations

- StrictMode is intentionally disabled (the renderer owns imperative GL resources
  and a RAF loop; the dev-only double-mount just creates a redundant context).
- Flames is a faithful-but-simplified chaos-game engine: one nonlinear variation
  per transform, with curated presets rather than a full flame authoring graph.
- The Rider is a 2D composited overlay (no true occlusion/lighting).
- Float blending (flames/living) needs `EXT_float_blend`; available on all
  current desktop GPUs.

GLSL library chunks are composed as TypeScript template strings rather than via a
`#include` preprocessor plugin — no build dependency, fully type-checked imports.
