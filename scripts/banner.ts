import opentype from "opentype.js";
import { theme, type Mode } from "./theme";

const width = 880;
const height = 220;
const center = width / 2;

const displayName = "Ikaleio";
const pronouns = "He / His";
const monoStack = `"Geist Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;

// Below this rendered width the 20px pronoun line would drop under 11px on screen.
const narrowBreakpoint = 520;

const nameSize = 60;
const nameLetterSpacing = -1.5;
const nameBaseline = 112;
const pronounsBaseline = 150;

const fontPath = Bun.resolveSync("@fontsource/geist-mono/files/geist-mono-latin-600-normal.woff", import.meta.dir);
const font = opentype.parse(await Bun.file(fontPath).arrayBuffer());

/** Outlines `text` from `x` on the name baseline and returns the path and where the pen stopped. */
function outline(text: string, x: number): { path: opentype.Path; end: number } {
  const scale = nameSize / font.unitsPerEm;
  const path = new opentype.Path();
  let pen = x;
  let previous: opentype.Glyph | undefined;
  for (const glyph of font.stringToGlyphs(text)) {
    if (previous) pen += font.getKerningValue(previous, glyph) * scale + nameLetterSpacing;
    path.extend(glyph.getPath(pen, nameBaseline, nameSize));
    pen += (glyph.advanceWidth ?? 0) * scale;
    previous = glyph;
  }
  return { path, end: pen + nameLetterSpacing };
}

function serialize(path: opentype.Path): string {
  return path.commands
    .map((command) => {
      // opentype.js 2.0.0's toPathData writes NaN into some curves, and getPath drops Z, so serialize here.
      if (command.type === "Z") return "";
      const control = command.type === "Q" ? `${command.x1.toFixed(2)} ${command.y1.toFixed(2)} ` : "";
      return `${command.type === "M" ? "Z" : ""}${command.type}${control}${command.x.toFixed(2)} ${command.y.toFixed(2)}`;
    })
    .join("")
    .slice(1)
    .concat("Z");
}

// The name and its trailing cursor are centered as one mark, like `ikaleio_` in the ikale.io nav.
const probe = outline(displayName, 0);
const probeCursor = outline("_", probe.end).path.getBoundingBox();
const nameLeft = center - (probeCursor.x2 - probe.path.getBoundingBox().x1) / 2 - probe.path.getBoundingBox().x1;
const name = outline(displayName, nameLeft);
const namePath = serialize(name.path);
const cursorPath = serialize(outline("_", name.end).path);

function mix(from: string, to: string, amount: number): string {
  const channels = [1, 3, 5].map((i) => {
    const start = parseInt(from.slice(i, i + 2), 16);
    const end = parseInt(to.slice(i, i + 2), 16);
    return Math.round(start * (1 - amount) + end * amount)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${channels.join("")}`;
}

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// 0 behind the text, 1 at the corners; the floor stays under a quarter of peak opacity.
function fieldIntensity(x: number, y: number): number {
  const edge = Math.cbrt(Math.abs((x - center) / center) ** 3 + Math.abs((y - height / 2) / (height / 2)) ** 3);
  return 0.15 + 0.85 * smoothstep(0.62, 1.1, edge);
}

// The one soft primary region, at most 25% mix.
function tintAmount(x: number, y: number): number {
  return 0.25 * Math.exp(-(((x - 720) / 170) ** 2 + ((y - 190) / 110) ** 2));
}

const bayer = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const opacitySteps = 6;
const tintSteps = 4;

function dotField(mode: Mode): string {
  const { foreground, primary } = theme[mode];
  const peak = mode === "light" ? 0.22 : 0.34;
  const buckets = new Map<string, { opacity: number; tint: number; d: string; lastX: number; lastY: number }>();

  for (let row = 0; row < height / 4; row++) {
    for (let column = 0; column < width / 4; column++) {
      const x = column * 4 + 1;
      const y = row * 4 + 2;
      const intensity = fieldIntensity(x + 1, y);
      if (intensity < (bayer[row % 4]![column % 4]! + 0.5) / 16) continue;

      const opacity = Math.max(1, Math.floor(intensity * opacitySteps));
      const tint = Math.floor((tintAmount(x + 1, y) / 0.25) * tintSteps);
      const key = `${opacity}-${tint}`;
      const bucket = buckets.get(key) ?? { opacity, tint, d: "", lastX: 0, lastY: -1 };
      // Each dot is a 2-wide, 2-thick stroke segment, which keeps the file small.
      bucket.d += bucket.lastY === y ? `m${x - bucket.lastX} 0h2` : `M${x} ${y}h2`;
      bucket.lastX = x + 2;
      bucket.lastY = y;
      buckets.set(key, bucket);
    }
  }

  return [...buckets.values()]
    .map((bucket) => {
      const stroke = mix(foreground, primary, (bucket.tint / tintSteps) * 0.25);
      const opacity = ((bucket.opacity / opacitySteps) * peak).toFixed(3);
      return `<path stroke="${stroke}" stroke-opacity="${opacity}" d="${bucket.d}"/>`;
    })
    .join("");
}

export function banner(mode: Mode): string {
  const { background, foreground, mutedForeground, border, primary } = theme[mode];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title">
<title id="title">${displayName}. ${pronouns}</title>
<style>
.halo{stroke:${background};stroke-width:4px;stroke-linejoin:round;paint-order:stroke}
.pronouns{font-family:${monoStack};font-size:20px;font-weight:500;fill:${mutedForeground};text-anchor:middle}
.cursor{animation:blink 1.1s steps(1) infinite}
@keyframes blink{50%{opacity:0}}
@media (prefers-reduced-motion:reduce){.cursor{animation:none}}
@media (max-width:${narrowBreakpoint}px){
.field{opacity:.4}
.name{transform:translateY(-8px)}
.pronouns{font-size:32px;transform:translateY(8px)}
}
</style>
<rect width="${width}" height="${height}" fill="${background}"/>
<g class="field" fill="none" stroke-width="2">${dotField(mode)}</g>
<rect x=".5" y=".5" width="${width - 1}" height="${height - 1}" fill="none" stroke="${border}"/>
<g class="name">
<path class="halo" d="${namePath}" fill="${foreground}"/>
<path class="halo cursor" d="${cursorPath}" fill="${primary}"/>
</g>
<text class="pronouns halo" x="${center}" y="${pronounsBaseline}">${pronouns}</text>
</svg>
`;
}
