import { gdiPenData } from './gdi-round-pen-data.mjs';
import { gdiImportedPenData } from './gdi-round-pen-imported.mjs';

// Round pen contacts use a half-pixel lattice. The cap measurements
// are already inset by one 28.4 unit toward an integer join center.
export const outsideOffset = value => value + Math.sign(value);
export const penSupport = value => Math.sign(value) * 8 * Math.floor((Math.abs(outsideOffset(value)) + 4) / 8);

const measured = new Map();
export function measuredRoundPen(width) {
  const input = width <= 50 ? gdiPenData[width - 2] : gdiImportedPenData[width - 51];
  if (!input) return null;
  if (!measured.has(width)) {
    const points = input.map(([, , x, y]) => [penSupport(x), penSupport(y), x, y]);
    // A straight-line probe can report a separate contact at the same
    // support as the finer arc vertex. The cap visits the arc vertex.
    measured.set(width, points.filter(([x, y, a, b]) =>
      x !== a || y !== b ||
      !points.some(([u, v, c, d]) => u === x && v === y && (c !== x || d !== y))));
  }
  return measured.get(width);
}
