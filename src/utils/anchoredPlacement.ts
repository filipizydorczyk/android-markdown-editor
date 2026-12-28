export interface ItemRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BarSize {
  width: number;
  height: number;
}

const GAP = 12;
const MARGIN = 16;

// Places a bar centered under the anchor, or above it when it would not fit below.
export function placeAboveOrBelow(
  anchor: ItemRect,
  bar: BarSize,
  window: BarSize,
): { left: number; top: number } {
  const belowTop = anchor.y + anchor.height + GAP;
  const fitsBelow = belowTop + bar.height <= window.height - MARGIN;
  const top = fitsBelow ? belowTop : anchor.y - GAP - bar.height;
  const centeredLeft = anchor.x + anchor.width / 2 - bar.width / 2;
  const left = Math.min(
    Math.max(centeredLeft, MARGIN),
    window.width - bar.width - MARGIN,
  );
  return { left, top };
}
