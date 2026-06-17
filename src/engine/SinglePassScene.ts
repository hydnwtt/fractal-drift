// Factory for single-pass scenes: one fragment shader drawn over a fullscreen
// triangle into the bound framebuffer. Handles the common uniforms (resolution,
// time, palette, audio, nav) so each scene only wires its own params.

import type { FrameContext, ParamDescriptor, Scene, SceneId } from './types';
import { Program } from './Program';
import { FullscreenTriangle, FULLSCREEN_VERT } from './fullscreen';
import { setPaletteUniforms } from './uniforms';
import type { SceneEntry } from '../scenes/registry';

export type SinglePassOpts = {
  id: SceneId;
  label: string;
  description: string;
  descriptors: ParamDescriptor[];
  frag: string;
  setUniforms?: (p: Program, ctx: FrameContext) => void;
};

export function singlePassEntry(opts: SinglePassOpts): SceneEntry {
  return {
    id: opts.id,
    label: opts.label,
    description: opts.description,
    passes: 'single',
    descriptors: opts.descriptors,
    create: (gl) => new SinglePassScene(gl, opts),
  };
}

class SinglePassScene implements Scene {
  id: SceneId;
  label: string;
  passes: 'single' = 'single';
  params: ParamDescriptor[];
  description: string;
  private gl: WebGL2RenderingContext;
  private program: Program;
  private tri: FullscreenTriangle;
  private opts: SinglePassOpts;

  constructor(gl: WebGL2RenderingContext, opts: SinglePassOpts) {
    this.gl = gl;
    this.opts = opts;
    this.id = opts.id;
    this.label = opts.label;
    this.description = opts.description;
    this.params = opts.descriptors;
    this.program = new Program(gl, FULLSCREEN_VERT, opts.frag, opts.id);
    this.tri = new FullscreenTriangle(gl);
  }

  init() {
    /* nothing extra */
  }
  resize() {
    /* resolution passed per-frame */
  }

  render(ctx: FrameContext) {
    const p = this.program.use();
    p.f2('uResolution', ctx.width, ctx.height)
      .f1('uTime', ctx.time)
      .f1('uDt', ctx.dt)
      .f1('uBass', ctx.audio.bass)
      .f1('uMid', ctx.audio.mid)
      .f1('uTreble', ctx.audio.treble)
      .f1('uBeat', ctx.audio.beatEnv)
      .f2('uCenter', ctx.nav.centerX, ctx.nav.centerY)
      .f1('uZoom', ctx.nav.zoom)
      .f2('uLook', ctx.nav.yaw, ctx.nav.pitch);
    setPaletteUniforms(p, ctx);
    this.opts.setUniforms?.(p, ctx);
    this.tri.draw();
  }

  dispose() {
    this.program.dispose();
    this.tri.dispose();
  }
}
