"use client";

import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

import { createBogotaScene, loadBogotaHeightmap } from "./bogota";
import type { Pointer, Scene } from "./scene";

/**
 * 8x8 ordered (Bayer) threshold matrix, normalized to (0, 1).
 * Built recursively: M(2n) = 4 * M(n) + offset, offsets [[0, 2], [3, 1]].
 */
const BAYER_8 = (() => {
  let m = [[0]];
  while (m.length < 8) {
    const n = m.length;
    const offsets = [
      [0, 2],
      [3, 1]
    ];
    m = Array.from({ length: n * 2 }, (_, y) =>
      Array.from({ length: n * 2 }, (_, x) => 4 * m[y % n][x % n] + offsets[Math.floor(y / n)][Math.floor(x / n)])
    );
  }
  return Float32Array.from(m.flat(), (v) => (v + 0.5) / 64);
})();

/**
 * Animated, dithered contour map of Bogota (see ./bogota.ts). Ink uses the theme
 * text color, off cells are transparent, and ink near the pointer is dithered
 * toward the hover color.
 */
export interface DitherBannerProps {
  /** Size of one dither cell in CSS pixels. */
  cell?: number;
  /** Ink color as a CSS custom property name. Off cells stay transparent. */
  ink?: string;
  /** Color that ink near the pointer is dithered toward (custom property or literal). */
  hover?: string;
  className?: string;
  label?: string;
}

/** Squared falloff radius of the hover tint, in scene units (banner height = 1). */
const HOVER_RADIUS_SQ = 0.3 * 0.3;

export function DitherBanner({
  cell = 2,
  ink = "--color-text",
  hover = "--dither-hover",
  className,
  label = "Animated contour map of Bogota, Colombia"
}: DitherBannerProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Hidden until the scene has something to draw; fades in via CSS.
    wrapper.dataset.ready = "false";
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let cols = 0;
    let rows = 0;
    let image: ImageData | null = null;
    let activeScene: Scene | null = null;
    let disposed = false;
    let inkRgb: [number, number, number] = [0, 0, 0];
    let hoverRgb: [number, number, number] = [22, 163, 74];
    let visible = true;
    let raf = 0;
    const start = performance.now();
    const pointer: Pointer = { u: 0, v: 0, strength: 0 };
    let pointerTarget = 0;

    const parser = document.createElement("canvas").getContext("2d");
    const resolveColor = (value: string): [number, number, number] => {
      const raw = value.startsWith("--")
        ? getComputedStyle(document.documentElement).getPropertyValue(value).trim()
        : value;
      if (!parser) return [0, 0, 0];
      parser.fillStyle = "#000";
      parser.fillStyle = raw;
      const hex = parser.fillStyle;
      if (hex.startsWith("#")) {
        return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
      }
      const parts = hex.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0];
      return [parts[0], parts[1], parts[2]];
    };

    const readColors = () => {
      inkRgb = resolveColor(ink);
      hoverRgb = resolveColor(hover);
    };

    const resize = () => {
      const rect = wrapper.getBoundingClientRect();
      const nextCols = Math.max(1, Math.ceil(rect.width / cell));
      const nextRows = Math.max(1, Math.ceil(rect.height / cell));
      if (nextCols === cols && nextRows === rows) return;
      cols = nextCols;
      rows = nextRows;
      canvas.width = cols;
      canvas.height = rows;
      canvas.style.width = `${cols * cell}px`;
      canvas.style.height = `${rows * cell}px`;
      image = ctx.createImageData(cols, rows);
      draw(performance.now());
    };

    const draw = (now: number) => {
      if (!image || !activeScene) return;
      const t = reducedMotion ? 8 : (now - start) / 1000;
      pointer.strength += (pointerTarget - pointer.strength) * 0.08;
      const aspect = cols / rows;
      const sample = activeScene.prepare({ aspect, rows, t, pointer });
      const px = image.data;
      const [ir, ig, ib] = inkRgb;
      const [hr, hg, hb] = hoverRgb;
      const tinting = pointer.strength > 0.01;
      for (let y = 0; y < rows; y++) {
        const v = (y + 0.5) / rows;
        const row = (y & 7) * 8;
        for (let x = 0; x < cols; x++) {
          const u = ((x + 0.5) / cols) * aspect;
          const i = (y * cols + x) * 4;
          // Off cells are transparent so the page background shows through.
          const on = sample(u, v) > BAYER_8[row + (x & 7)];
          px[i + 3] = on ? 255 : 0;
          if (!on) continue;
          // Near the pointer, dither ink cells into the hover color. The Bayer
          // lookup is offset by half a tile so the tint pattern doesn't line up
          // with the ink pattern.
          let tinted = false;
          if (tinting) {
            const du = u - pointer.u;
            const dv = v - pointer.v;
            const tint = pointer.strength * Math.exp(-(du * du + dv * dv) / HOVER_RADIUS_SQ);
            tinted = tint > BAYER_8[(((y + 4) & 7) << 3) + ((x + 4) & 7)];
          }
          px[i] = tinted ? hr : ir;
          px[i + 1] = tinted ? hg : ig;
          px[i + 2] = tinted ? hb : ib;
        }
      }
      ctx.putImageData(image, 0, 0);
    };

    const loop = (now: number) => {
      draw(now);
      if (visible && !document.hidden) raf = requestAnimationFrame(loop);
      else raf = 0;
    };

    const play = () => {
      if (reducedMotion || raf || !visible || document.hidden) return;
      raf = requestAnimationFrame(loop);
    };

    readColors();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(wrapper);

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      play();
    });
    intersection.observe(wrapper);

    // Repaint with the new palette when the theme flips.
    const themeObserver = new MutationObserver(() => {
      readColors();
      draw(performance.now());
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const onVisibility = () => play();
    document.addEventListener("visibilitychange", onVisibility);

    const onPointerMove = (event: PointerEvent) => {
      const rect = wrapper.getBoundingClientRect();
      pointer.u = ((event.clientX - rect.left) / rect.width) * (cols / rows);
      pointer.v = (event.clientY - rect.top) / rect.height;
      pointerTarget = 1;
      if (reducedMotion) draw(performance.now());
    };
    const onPointerLeave = () => {
      pointerTarget = 0;
    };
    wrapper.addEventListener("pointermove", onPointerMove);
    wrapper.addEventListener("pointerleave", onPointerLeave);

    loadBogotaHeightmap()
      .then((meters) => {
        if (disposed) return;
        activeScene = createBogotaScene(meters);
        draw(performance.now());
        wrapper.dataset.ready = "true";
      })
      .catch(() => {
        // Leave the banner empty rather than breaking the page.
      });

    play();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersection.disconnect();
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      wrapper.removeEventListener("pointermove", onPointerMove);
      wrapper.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [cell, ink, hover]);

  return (
    <div
      ref={wrapperRef}
      role="img"
      aria-label={label}
      className={cn(
        "dither-fade relative overflow-hidden opacity-0 transition-opacity duration-700 data-[ready=true]:opacity-100",
        className
      )}
    >
      <canvas ref={canvasRef} className="absolute left-0 top-0 block [image-rendering:pixelated]" />
    </div>
  );
}
