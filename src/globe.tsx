import { useEffect, useRef, useState } from "react";
import { feature } from "topojson-client";
import land from "world-atlas/land-110m.json";
import { Pause, Play } from "lucide-react";

type Point = [number, number, number];
const rad = Math.PI / 180,
  tau = Math.PI * 2,
  radius = 264;
function sphere(lon: number, lat: number): Point {
  const c = Math.cos(lat * rad);
  return [
    c * Math.sin(lon * rad),
    Math.sin(lat * rad),
    c * Math.cos(lon * rad),
  ];
}
// Sample land at even distances on the sphere, once per page.
function surface() {
  const map = document.createElement("canvas");
  map.width = 1440;
  map.height = 720;
  const mask = map.getContext("2d")!;
  const shape: any = feature(land as any, land.objects.land as any);
  for (const polygon of shape.features[0].geometry.coordinates) {
    mask.beginPath();
    for (const ring of polygon) {
      ring.forEach(([x, y]: number[], i: number) =>
        i
          ? mask.lineTo(720 + 4 * x, 360 - 4 * y)
          : mask.moveTo(720 + 4 * x, 360 - 4 * y),
      );
      mask.closePath();
    }
    mask.fill("evenodd");
  }
  const pixels = mask.getImageData(0, 0, 1440, 720).data;
  const samples: Point[] = [];
  for (let lat = -86; lat < 86; lat += 0.89) {
    for (let lon = -180; lon < 180; lon += 0.89 / Math.cos(lat * rad)) {
      if (
        pixels[
          4 * (Math.floor(360 - 4 * lat) * 1440 + Math.floor(720 + 4 * lon)) + 3
        ] > 100
      )
        samples.push(sphere(lon, lat));
    }
  }
  return samples;
}
let continents: Point[];
// Lift great-circle connections above the surface with a sinusoidal altitude profile.
const cities = [
  [-0.12, 51.5],
  [31, 30],
  [55, 25],
  [73, 19],
  [104, 1],
  [37, -1],
  [3, 6],
  [116, 40],
  [139, 35],
  [-74, 40],
  [18, -34],
  [-46, -23],
  [37, 56],
  [77, 29],
  [-9, 39],
  [100, 14],
  [13, 52],
  [121, 31],
].map(([lon, lat]) => sphere(lon, lat));
const routes = [
  [0, 1],
  [0, 2],
  [0, 9],
  [0, 6],
  [6, 5],
  [1, 5],
  [1, 3],
  [2, 5],
  [2, 4],
  [2, 13],
  [3, 4],
  [4, 8],
  [7, 13],
  [0, 12],
  [12, 7],
  [6, 11],
  [5, 10],
  [4, 10],
  [0, 14],
  [13, 15],
  [15, 17],
  [16, 1],
  [6, 14],
].map(([a, b], i) => {
  const start = cities[a],
    end = cities[b];
  return Array.from({ length: 81 }, (_, j) => {
    const f = j / 80,
      point = start.map((v, k) => v * (1 - f) + end[k] * f);
    const factor =
      (1 + (0.1 + (i % 4) * 0.04) * Math.sin(f * Math.PI)) /
      Math.hypot(...point);
    return point.map((v) => v * factor) as Point;
  });
});
export default function Globe() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setPaused(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  const elapsed = useRef(0);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!;
    continents ??= surface();
    const scale = innerWidth < 700 ? 1.25 : 1.8,
      ox = 472,
      oy = 333;
    canvas.width = 960 * scale;
    canvas.height = 740 * scale;
    ctx.setTransform(scale, 0, 0, scale, ox * scale, oy * scale);
    const layer = document.createElement("canvas");
    layer.width = canvas.width;
    layer.height = canvas.height;
    const base = layer.getContext("2d")!;
    base.setTransform(scale, 0, 0, scale, ox * scale, oy * scale);
    function halo(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      stops: [number, string][],
    ) {
      const gradient = c.createRadialGradient(x, y, 0, x, y, r);
      for (const [f, tint] of stops) gradient.addColorStop(f, tint);
      c.fillStyle = gradient;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    let seed = 67;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 1150; i++) {
      const r = random() * 1.55;
      base.fillStyle = i % 5 ? "#abceff" : "#ffe7b3";
      base.globalAlpha = random() * 0.68;
      base.fillRect(random() * 960 - ox, random() * 740 - oy, r, r);
    }
    base.globalAlpha = 1;
    halo(base, 0, 0, 411, [
      [0, "#0d66ed"],
      [0.62, "#137affaa"],
      [0.73, "#1459c331"],
      [1, "#1647ac00"],
    ]);
    halo(base, -140, -182, 162, [
      [0, "#a6eaffbb"],
      [1, "#0466fc00"],
    ]);
    base.save();
    base.beginPath();
    base.arc(0, 0, radius, 0, tau);
    base.clip();
    base.fillStyle = "#020b1d";
    base.fillRect(-radius, -radius, 2 * radius, 2 * radius);
    halo(base, -135, -218, 521, [
      [0, "#2879d4"],
      [0.26, "#0e417d"],
      [0.57, "#071f46"],
      [0.95, "#01071a"],
    ]);
    halo(base, 0, 0, radius, [
      [0, "#00132b00"],
      [0.76, "#0444bb00"],
      [0.92, "#0266dc44"],
      [0.976, "#1e92ff77"],
      [0.995, "#94dfffce"],
      [1, "#e5faff"],
    ]);
    halo(base, 145, 157, 337, [
      [0, "#030619dd"],
      [1, "#05091400"],
    ]);
    base.restore();
    const tilt = 0.37,
      ct = Math.cos(tilt),
      st = Math.sin(tilt),
      roll = -0.2,
      cr = Math.cos(roll),
      sr = Math.sin(roll);
    const colors = [
      "#18417a",
      "#215594",
      "#2868ae",
      "#377ac1",
      "#4085cf",
      "#489de3",
      "#62b9f9",
      "#93d6ff",
      "#d8f4ff",
    ];
    let co = 1,
      si = 0;
    function project([x, y, z]: Point): Point {
      const u = x * co - z * si,
        v = z * co + x * si,
        w = st * v - ct * y;
      return [
        radius * (u * cr - w * sr),
        radius * (u * sr + w * cr),
        ct * v + st * y,
      ];
    }
    function lamp(x: number, y: number, size: number, gold: boolean) {
      const tint = gold ? "#ffca74" : "#48c8ff";
      halo(ctx, x, y, size * 6, [
        [0, "#ffffff"],
        [0.14, tint + "d0"],
        [0.43, tint + "37"],
        [1, tint + "00"],
      ]);
      ctx.beginPath();
      ctx.arc(x, y, size, 0, tau);
      ctx.fillStyle = gold ? "#fff8de" : "#e8faff";
      ctx.fill();
    }
    function orbit(
      t: number,
      angle: number,
      rx: number,
      ry: number,
      gold: boolean,
    ) {
      const a = Math.cos(angle),
        b = Math.sin(angle);
      function at(h: number): Point {
        const u = rx * Math.cos(h),
          v = ry * Math.sin(h);
        return [a * u - b * v, a * v + b * u, Math.sin(h)];
      }
      ctx.beginPath();
      for (let i = 0; i <= 240; i++) {
        const [x, y, z] = at((i * tau) / 240);
        if (z < 0 && x * x + y * y < radius * radius) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const grad = ctx.createLinearGradient(-rx, 0, rx, 0);
      grad.addColorStop(0, gold ? "#e1b47277" : "#589aff22");
      grad.addColorStop(0.5, gold ? "#f7d394" : "#53baffaa");
      grad.addColorStop(1, gold ? "#f6d39588" : "#78ccff55");
      ctx.strokeStyle = grad;
      ctx.lineWidth = gold ? 1.3 : 0.8;
      ctx.stroke();
      const [x, y, z] = at(t);
      if (z >= 0 || x * x + y * y > radius * radius)
        lamp(x, y, gold ? 4 : 2.5, gold);
    }
    function render(t: number) {
      const angle = (35 + t * 2.6) * rad;
      co = Math.cos(angle);
      si = Math.sin(angle);
      ctx.clearRect(-ox, -oy, 960, 740);
      ctx.drawImage(layer, -ox, -oy, 960, 740);
      ctx.lineWidth = 0.55;
      ctx.strokeStyle = "#83bcff40";
      for (let i = -90; i < 180; i += 15) {
        ctx.beginPath();
        for (let a = -180; a <= 180; a += 3) {
          const [x, y, z] = project(
            i < 90 ? sphere(a, i) : sphere((i - 90) * 2, a / 2),
          );
          if (z <= 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // Batch by illumination, shading the far hemisphere and clipping the hidden face.
      const buckets = colors.map(() => new Path2D());
      for (const point of continents) {
        const [x, y, z] = project(point);
        if (z < 0) continue;
        const index = Math.min(
          8,
          Math.max(
            0,
            Math.floor(3.3 - (x * 0.42 + y * 0.86) / 54 + 2 * (1 - z)),
          ),
        );
        const r = 0.72 + 0.54 * z;
        buckets[index].moveTo(x + r, y);
        buckets[index].arc(x, y, r, 0, tau);
      }
      buckets.forEach((path, i) => {
        ctx.fillStyle = colors[i];
        ctx.fill(path);
      });
      routes.forEach((path, i) => {
        const step = Math.floor(((t * 0.16 + i * 0.381) % 1) * 80);
        ctx.beginPath();
        let prev = false;
        for (let j = 0; j < path.length; j++) {
          const [x, y, z] = project(path[j]);
          const visible = z > 0 || x * x + y * y > radius * radius;
          if (visible && prev) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
          prev = visible;
        }
        ctx.strokeStyle = i % 3 ? "#7cc9ff99" : "#ffdb9dcc";
        ctx.lineWidth = i % 3 ? 0.85 : 1.15;
        ctx.stroke();
        const [x, y, z] = project(path[step]);
        if (z > 0) lamp(x, y, 1.35, i % 3 === 0);
      });
      cities.forEach((p, i) => {
        const [x, y, z] = project(p);
        if (z > 0.025)
          lamp(x, y, 2.85 + 0.42 * Math.sin(t * 1.4 + i), i % 3 !== 1);
      });
      orbit(0.11 * t + 2.75, -0.42, 394, 112, true);
      orbit(0.095 * t + 0.3, 0.48, 359, 118, false);
      orbit(t * 0.12 + 3.52, -0.44, 402, 120, false);
    }
    let frame = 0,
      last = 0,
      visible = true;
    function tick(now: number) {
      if (!last || now - last >= 40) {
        if (last) elapsed.current += Math.min(80, now - last) / 1000;
        last = now;
        render(elapsed.current);
      }
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      last = 0;
      if (!paused && visible && !document.hidden)
        frame = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sync();
    });
    observer.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    render(elapsed.current);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [paused]);
  return (
    <>
      <canvas className="globe" ref={ref} aria-hidden="true" />
      <button
        className="globe-control"
        aria-label={paused ? "Play globe animation" : "Pause globe animation"}
        title={paused ? "Play globe" : "Pause globe"}
        onClick={() => setPaused(!paused)}
      >
        {paused ? <Play /> : <Pause />}
      </button>
    </>
  );
}
