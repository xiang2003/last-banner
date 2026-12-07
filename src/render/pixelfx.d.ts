// Types for the parts of pixelfx (third_party/pixelfx, plain JavaScript) the game uses. The
// "pixelfx" and "pixelfx/fx/*" specifiers are aliases set in vite.config.ts.

declare module "pixelfx" {
  /** w × h pixels; `color` holds ABGR pixels, `light` additive glow. */
  export interface Frame {
    w: number;
    h: number;
    ox: number;
    oy: number;
    color: Uint32Array;
    light: Uint32Array;
  }

  export interface FxMeta {
    name: string;
    duration?: number;
    loop?: boolean;
    size?: [number, number];
    origin?: [number, number];
    options?: Record<string, unknown>;
  }

  export interface FxModule {
    meta: FxMeta;
  }

  /** Options every effect understands, plus its own (palette, reach, text…). */
  export interface FxOptions {
    x?: number;
    y?: number;
    flip?: boolean;
    angle?: number;
    seed?: number;
    palette?: readonly string[];
    light?: number;
    [key: string]: unknown;
  }

  export interface FxInstance {
    readonly meta: FxMeta;
    /** Read on every draw, so moving `x`/`y` moves the effect. */
    readonly options: FxOptions;
    readonly t: number;
    update(dt: number): void;
    draw(frame: Frame, layer?: "back" | "front"): void;
    stop(): void;
    done(): boolean;
  }

  export function createFrame(w: number, h: number, ox?: number, oy?: number): Frame;
  export function clearFrame(frame: Frame): Frame;
  export function createFx(mod: FxModule, options?: FxOptions): FxInstance;
  export function composite(
    frame: Frame,
    out: Uint8ClampedArray,
    bg?: number | Uint32Array | null,
    lightK?: number,
  ): Uint8ClampedArray;
}

declare module "pixelfx/fx/*" {
  import type { FxMeta } from "pixelfx";
  export const meta: FxMeta;
}
