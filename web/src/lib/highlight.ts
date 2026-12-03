import type { BBox } from "./report";

/**
 * How far the evidence highlight boxes stand off the text, in screen pixels, for a page drawn at
 * `pxPerPt` pixels per PDF point. The border is drawn just outside each box.
 *
 * - Sides: 35% of the line height plus 1px. Nothing else is on the line, so there's room.
 * - Top and bottom: up to 30% of the line height, but the padding plus the border must fit in half
 *   the gap to the neighbouring line, so neither the line's own letters nor the next line's are
 *   touched. The gap is the one to the "line before" box when there is one (statements have even
 *   rows), otherwise a typical 55% of the line height.
 * - Border: 2px when the page is drawn large enough, otherwise 1px.
 * When a page is drawn very small (rows only a few pixels apart, as on a phone's full-page view), the
 * top and bottom padding shrinks towards 0 rather than letting the border reach the next line.
 */
export function highlightGeometry(
  boxes: BBox[],
  primary: number,
  pxPerPt: number,
): { padX: number; padY: number; border: number } {
  const key = boxes[primary];
  if (!key || !(pxPerPt > 0)) return { padX: 0, padY: 0, border: 1 };
  const lineH = key.bottom - key.top;
  const gaps = boxes
    .filter((_, i) => i !== primary)
    .map((b) => (b.bottom <= key.top ? key.top - b.bottom : b.top >= key.bottom ? b.top - key.bottom : 0))
    .filter((g) => g > 0);
  const gapPt = gaps.length > 0 ? Math.min(...gaps) : lineH * 0.55;
  const border = pxPerPt >= 1.8 ? 2 : 1;
  const halfGapPx = (gapPt / 2) * pxPerPt;
  const padY = Math.max(0, Math.min(lineH * 0.3 * pxPerPt, halfGapPx - border - 0.25));
  const padX = lineH * 0.35 * pxPerPt + 1;
  return { padX, padY, border };
}
