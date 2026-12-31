"use client";

import { useEffect } from "react";

type Point = [number, number];
interface ChartData {
  s: [string, Point[]][];
  xr: Point;
  box: [number, number, number, number, number, number];
  pct: boolean;
}

const SVG = "http://www.w3.org/2000/svg";
const REPLAY_MS = 2600;

/** Draws the strokes of a piece of handwriting again, one after the other. Returns a function that stops it. */
function replay(svg: SVGSVGElement): () => void {
  const paths = [...svg.querySelectorAll("path")];
  const lengths = paths.map((p) => p.getTotalLength());
  const total = lengths.reduce((a, b) => a + b, 0);
  const finish = () => paths.forEach((p) => p.removeAttribute("style"));
  const start = performance.now();
  let request = 0;

  const step = (now: number) => {
    let left = (Math.max(0, now - start) / REPLAY_MS) * total;
    if (left >= total) return finish();
    paths.forEach((p, i) => {
      const drawn = Math.min(lengths[i], Math.max(0, left));
      p.style.visibility = left > 0 ? "visible" : "hidden";
      p.style.strokeDasharray = `${lengths[i]} ${lengths[i] + 50}`;
      p.style.strokeDashoffset = String(lengths[i] - drawn);
      left -= lengths[i];
    });
    request = requestAnimationFrame(step);
  };
  step(start);
  return () => {
    cancelAnimationFrame(request);
    finish();
  };
}

/** Ramer-Douglas-Peucker: keeps the points needed to stay within `tolerance` of the original path. */
function simplify(points: Point[], tolerance: number): Point[] {
  if (points.length < 3) return points;
  const a = points[0];
  const b = points[points.length - 1];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSquared = dx * dx + dy * dy;
  let furthest = -1;
  let split = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const along = lengthSquared ? ((x - a[0]) * dx + (y - a[1]) * dy) / lengthSquared : 0;
    const t = Math.min(1, Math.max(0, along));
    const distance = Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
    if (distance > furthest) {
      furthest = distance;
      split = i;
    }
  }
  if (furthest <= tolerance) return [a, b];
  return [...simplify(points.slice(0, split + 1), tolerance).slice(0, -1), ...simplify(points.slice(split), tolerance)];
}

function setUpReplay(box: HTMLElement, signal: AbortSignal) {
  const button = box.parentElement?.querySelector<HTMLButtonElement>("[data-play]");
  let stops: (() => void)[] = [];
  const stop = () => stops.forEach((s) => s());
  const play = () => {
    stop();
    stops = [...box.querySelectorAll<SVGSVGElement>(".ink")].map(replay);
  };
  if (button) {
    button.hidden = false;
    button.addEventListener("click", play, { signal });
  }
  signal.addEventListener("abort", stop);
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const watcher = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      watcher.disconnect();
      play();
    },
    { threshold: 0.4 }
  );
  watcher.observe(box);
  signal.addEventListener("abort", () => watcher.disconnect());
}

function setUpFormat(box: HTMLElement, signal: AbortSignal) {
  const lines = [...box.querySelectorAll("li")];
  const strokes = [...box.querySelectorAll("path")];
  const pick = (n: number) =>
    [lines, strokes].forEach((list) => list.forEach((element, i) => element.classList.toggle("on", i === n)));
  lines.forEach((line, i) => {
    line.addEventListener("pointerenter", () => pick(i), { signal });
    line.addEventListener("click", () => pick(i), { signal });
  });
  pick(0);
}

function setUpThinning(box: HTMLElement, signal: AbortSignal) {
  const strokes: Point[][] = JSON.parse(box.dataset.thin ?? "[]");
  const svg = box.querySelector("svg");
  const input = box.querySelector("input");
  const output = box.querySelector("output");
  if (!svg || !input || !output) return;

  const all = strokes.flat();
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const [left, top] = [Math.min(...xs) - 24, Math.min(...ys) - 24];
  svg.setAttribute("viewBox", `${left} ${top} ${Math.max(...xs) - left + 24} ${Math.max(...ys) - top + 24}`);

  const add = (name: string, attributes: Record<string, string | number>) => {
    const element = document.createElementNS(SVG, name);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, String(value)));
    svg.append(element);
  };
  const path = (points: Point[]) => `M${points.map((p) => p.join(" ")).join("L")}`;
  const draw = () => {
    const tolerance = Number(input.value);
    const kept = strokes.map((s) => simplify(s, tolerance));
    svg.replaceChildren();
    strokes.forEach((s) => add("path", { d: path(s), class: "ink raw" }));
    kept.forEach((s) => add("path", { d: path(s), class: "ink cut" }));
    kept.flat().forEach(([cx, cy]) => add("circle", { cx, cy, r: 2.6 }));
    output.textContent = `${tolerance} units: ${kept.flat().length} of ${all.length} points`;
  };
  input.addEventListener("input", draw, { signal });
  draw();
}

function setUpChart(svg: SVGSVGElement, signal: AbortSignal) {
  const { s: series, xr, box, pct }: ChartData = JSON.parse(svg.dataset.chart ?? "");
  const [left, right, , , width] = box;
  const cross = svg.querySelector<SVGLineElement>(".cross");
  const plot = svg.parentElement;
  if (!cross || !plot) return;

  plot.querySelector(".tip")?.remove();
  const tip = document.createElement("div");
  tip.className = "tip";
  tip.hidden = true;
  plot.append(tip);

  const toX = (value: number) => left + ((value - xr[0]) / (xr[1] - xr[0])) * (width - left - right);
  const steps = [...new Set(series.flatMap(([, points]) => points.map((p) => p[0])))];
  const show = (event: PointerEvent) => {
    const bounds = svg.getBoundingClientRect();
    const at = ((event.clientX - bounds.left) / bounds.width) * width;
    const step = steps.reduce((best, v) => (Math.abs(toX(v) - at) < Math.abs(toX(best) - at) ? v : best));
    const rows = series.flatMap(([name, points]) => {
      const point = points.find((p) => p[0] === step);
      return point ? [`${name}: ${point[1]}${pct ? "%" : ""}`] : [];
    });
    tip.replaceChildren(
      ...[`Step ${step.toLocaleString("en-US")}`, ...rows].map((text) =>
        Object.assign(document.createElement("div"), { textContent: text })
      )
    );
    tip.hidden = false;
    cross.setAttribute("x1", String(toX(step)));
    cross.setAttribute("x2", String(toX(step)));
    cross.style.visibility = "visible";
    const x = (toX(step) / width) * bounds.width;
    const beside = x > bounds.width / 2 ? x - tip.offsetWidth - 10 : x + 10;
    tip.style.left = `${Math.max(0, Math.min(bounds.width - tip.offsetWidth, beside))}px`;
    tip.style.top = `${bounds.top - plot.getBoundingClientRect().top + 8}px`;
  };
  const hide = () => {
    tip.hidden = true;
    cross.style.visibility = "hidden";
  };
  svg.addEventListener("pointermove", show, { signal });
  svg.addEventListener("pointerdown", show, { signal });
  svg.addEventListener("pointerleave", hide, { signal });
}

/** Makes the figures of a post interactive. They are plain HTML from `posts/figures`, and readable without this. */
export function PostFigures() {
  useEffect(() => {
    const controller = new AbortController();
    const each = <T extends Element>(selector: string, setUp: (element: T, signal: AbortSignal) => void) =>
      document.querySelectorAll<T>(`.prose .fig ${selector}`).forEach((element) => setUp(element, controller.signal));
    each("[data-replay]", setUpReplay);
    each("[data-format]", setUpFormat);
    each("[data-thin]", setUpThinning);
    each("[data-chart]", setUpChart);
    return () => controller.abort();
  }, []);

  return null;
}
