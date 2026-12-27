import { readFileSync } from "node:fs";

// AOSUS uses two overlapping copies of pattern-2. Keep each stroke's
// geometry once, so a hover can highlight it independently in either copy.
export function calligraphy() {
  const svg = readFileSync("public/brand/pattern-2.svg", "utf8");
  const strokes = [...svg.matchAll(/\bd="([^"]+)"/g)];
  const defs = strokes
    .map(([, d], i) => `<path id="stroke-${i}" d="${d}"/>`)
    .join("");
  const drawing = strokes
    .map(
      (_, i) =>
        `<g class="glyph"><use href="#stroke-${i}"/><use class="accent" href="#stroke-${i}"/></g>`,
    )
    .join("");
  const layers = [0, 2703.4758].map(
    (x) =>
      `<g transform="translate(${x} 0) translate(-408.26273,-66.885986) matrix(0.13333333,0,0,-0.13333333,0,6666.6667)">${drawing}</g>`,
  );
  return `<div class="pattern" aria-hidden="true"><svg viewBox="0 0 5886.9516 6532.8936" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${layers.join("")}</svg></div>`;
}
