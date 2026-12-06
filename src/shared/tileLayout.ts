import type { LayoutMode, TileItem } from './types';

export interface SphericalTileSlot {
  /** Angular center longitude in radians (0 = front +Z face) */
  thetaCenter: number;
  /** Angular center latitude in radians (0 = equator, +PI/2 = north pole) */
  phiCenter: number;
  /** Angular width in radians */
  thetaSpan: number;
  /** Angular height in radians */
  phiSpan: number;
  /** Physical width / height ratio on the sphere surface at phiCenter */
  surfaceAspect: number;
  /** Row index (0 = top active row) */
  row: number;
  /** Column index */
  col: number;
  /** Assigned user tile, or null if structural dark sphere tile */
  tile: TileItem | null;
}

export interface ComputedGlobeLayout {
  modeUsed: 'square' | 'brick';
  rows: number;
  colsAround: number;
  slots: SphericalTileSlot[];
  summaryLabel: string;
}

export function isPerfectSquare(n: number): boolean {
  if (n <= 0) return false;
  const r = Math.round(Math.sqrt(n));
  return r * r === n;
}

/**
 * Distributes N user tiles into balanced row counts for brick or square arrangements.
 * Example for N=7 -> [2, 3, 2], N=10 -> [3, 4, 3], N=5 -> [2, 3], N=9 (square) -> [3, 3, 3].
 */
function distributeRows(count: number, mode: 'square' | 'brick'): number[] {
  if (count <= 0) return [];
  if (count === 1) return [1];
  if (count === 2) return [2];
  if (count === 3) return mode === 'brick' ? [2, 1] : [3];

  if (mode === 'square') {
    const side = Math.ceil(Math.sqrt(count));
    const rows = Math.ceil(count / side);
    const result: number[] = [];
    let remaining = count;
    for (let r = 0; r < rows; r++) {
      const take = Math.min(side, remaining);
      result.push(take);
      remaining -= take;
    }
    return result;
  }

  // Brick mode: balanced rows where alternating rows differ by 1 (e.g. 2-3-2, 3-4-3)
  // or equal rows offset by 0.5 tile width
  const approxRows = Math.max(2, Math.round(Math.sqrt(count * 0.85)));
  const clampedRows = Math.min(approxRows, 5);
  const base = Math.floor(count / clampedRows);
  const extra = count % clampedRows;

  const result: number[] = new Array(clampedRows).fill(base);
  // Center the extra tiles on middle rows for symmetric brick silhouette
  const mid = Math.floor(clampedRows / 2);
  for (let i = 0; i < extra; i++) {
    const offset = i % 2 === 0 ? Math.floor(i / 2) : -Math.ceil(i / 2);
    const idx = Math.max(0, Math.min(clampedRows - 1, mid + offset));
    result[idx] += 1;
  }

  // If all rows happened to be equal (e.g., 6 -> [3, 3]), that is still valid brick
  // because odd rows get a +0.5 column stagger!
  return result.filter((n) => n > 0);
}

/**
 * Builds a complete 360-degree spherical tile mosaic.
 * Active app/command tiles sit front-and-center (or wrap cleanly for large counts),
 * arranged in a crisp square grid when count is a perfect square (or square forced)
 * and a staggered running-bond brick layout when not a perfect square.
 * All remaining equatorial/mid-latitude faces are completed with dark structural tiles
 * so spinning the globe 360 degrees always reveals a cohesive architectural sphere.
 */
export function computeGlobeLayout(
  tiles: TileItem[],
  layoutMode: LayoutMode
): ComputedGlobeLayout {
  const count = tiles.length;
  const resolvedMode: 'square' | 'brick' =
    layoutMode === 'auto'
      ? isPerfectSquare(count) || count === 0
        ? 'square'
        : 'brick'
      : layoutMode;

  const activeRowCounts = distributeRows(count, resolvedMode);
  const maxActiveCols = activeRowCounts.length > 0 ? Math.max(...activeRowCounts) : 3;

  // Determine how many columns wrap around 360 degrees so each tile keeps ~1:1 spherical aspect
  // With 12 columns (30deg each) and 5 rings across +-72deg (28.8deg each), equator tiles are ~1:1 square
  const colsAround = Math.max(11, Math.min(14, maxActiveCols >= 7 ? maxActiveCols + 4 : 12));
  const totalRings = Math.max(activeRowCounts.length, 5);

  const thetaStep = (Math.PI * 2) / colsAround;
  // Span latitudes from -72 deg to +72 deg (leaving clean polar caps)
  const maxLat = (72 * Math.PI) / 180;
  const phiStep = (maxLat * 2) / totalRings;

  const startActiveRing = Math.floor((totalRings - activeRowCounts.length) / 2);

  // Build ring -> column -> tile lookup
  const slotAssignment = new Map<string, TileItem>();
  let tileCursor = 0;

  for (let r = 0; r < activeRowCounts.length; r++) {
    const ringIdx = startActiveRing + r;
    const rowLen = activeRowCounts[r];
    // Center row horizontally around column 0 (front face theta = 0)
    const startCol = -Math.floor((rowLen - 1) / 2);
    for (let c = 0; c < rowLen; c++) {
      if (tileCursor < tiles.length) {
        const wrappedCol = ((startCol + c) % colsAround + colsAround) % colsAround;
        slotAssignment.set(`${ringIdx}:${wrappedCol}`, tiles[tileCursor]);
        tileCursor++;
      }
    }
  }

  const slots: SphericalTileSlot[] = [];
  const gapFactor = 0.91; // Crisp recessed grout gap between tiles

  for (let ring = 0; ring < totalRings; ring++) {
    // Ring 0 is top (positive latitude), ring totalRings-1 is bottom (negative latitude)
    const phiCenter = maxLat - (ring + 0.5) * phiStep;
    const isStaggeredRow = resolvedMode === 'brick' && ring % 2 === 1;
    const brickShift = isStaggeredRow ? thetaStep * 0.5 : 0;

    // Slight horizontal centering correction for even-column active rows when in square mode
    const activeIdx = ring - startActiveRing;
    const activeCount =
      activeIdx >= 0 && activeIdx < activeRowCounts.length ? activeRowCounts[activeIdx] : 0;
    const evenCenterShift =
      resolvedMode === 'square' && activeCount > 0 && activeCount % 2 === 0
        ? -thetaStep * 0.5
        : resolvedMode === 'brick' && activeCount > 0 && activeCount % 2 === 0 && !isStaggeredRow
          ? -thetaStep * 0.5
          : 0;

    for (let col = 0; col < colsAround; col++) {
      // Signed column index around 0
      const signedCol = col <= colsAround / 2 ? col : col - colsAround;
      const thetaCenter = signedCol * thetaStep + brickShift + evenCenterShift;
      const assigned = slotAssignment.get(`${ring}:${col}`) ?? null;

      const thetaSpan = thetaStep * gapFactor;
      const phiSpan = phiStep * gapFactor;
      const surfaceAspect = Math.max(0.45, (thetaSpan * Math.cos(phiCenter)) / phiSpan);

      slots.push({
        thetaCenter,
        phiCenter,
        thetaSpan,
        phiSpan,
        surfaceAspect,
        row: ring,
        col,
        tile: assigned,
      });
    }
  }

  const summaryLabel =
    resolvedMode === 'square'
      ? `Square Grid (${activeRowCounts.join('x') || '0'})`
      : `Brick Layout (${activeRowCounts.join(' / ') || '0'})`;

  return {
    modeUsed: resolvedMode,
    rows: totalRings,
    colsAround,
    slots,
    summaryLabel,
  };
}
