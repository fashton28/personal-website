/**
 * Contract between the dither banner and the scene it renders.
 *
 * A scene maps a cell (u, v) to an "ink density" in [0, 1]. The banner then
 * thresholds that density against an ordered Bayer matrix, so a scene never
 * draws pixels itself - it only describes how much ink each spot should get.
 *
 * Coordinates: u runs 0..aspect left to right, v runs 0..1 top to bottom.
 */

export interface Pointer {
  /** Pointer position in scene coordinates. */
  u: number;
  v: number;
  /** 0 when the pointer is away, eases to 1 while it hovers the banner. */
  strength: number;
}

export interface SceneFrame {
  aspect: number;
  /** Banner height in cells; one cell is 1 / rows in scene units. */
  rows: number;
  /** Seconds since mount. */
  t: number;
  pointer: Pointer;
}

export interface Scene {
  /** Runs once per frame before sampling; returns the per-cell sampler. */
  prepare(frame: SceneFrame): (u: number, v: number) => number;
}
