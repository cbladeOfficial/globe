import type { LayoutMode, TileItem } from './types';

/** Maximum readable tiles displayed simultaneously on the 3D sphere (5 rings x 12 columns) */
export const MAX_SPHERE_TILES = 60;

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
  sphereTileIds: Set<string>;
  overflowTiles: TileItem[];
  summaryLabel: string;
}

export function isPerfectSquare(n: number): boolean {
  if (n <= 0) return false;
  const r = Math.round(Math.sqrt(n));
  return r * r === n;
}

/**
 * Partitions all shortcuts into tiles shown on the 3D sphere (pinned, up to MAX_SPHERE_TILES)
 * and overflow/search-only tiles accessible via the centered search bar.
 */
export function partitionSphereAndOverflowTiles(tiles: TileItem[]): {
  sphereTiles: TileItem[];
  overflowTiles: TileItem[];
} {
  const sphereTiles: TileItem[] = [];
  const overflowTiles: TileItem[] = [];

  for (const tile of tiles) {
    if (tile.pinned !== false && sphereTiles.length < MAX_SPHERE_TILES) {
      sphereTiles.push(tile);
    } else {
      overflowTiles.push(tile);
    }
  }

  return { sphereTiles, overflowTiles };
}

/**
 * Distributes N sphere tiles into balanced row counts across up to 5 equatorial/mid-latitude rings
 * and up to 12 columns per ring so every tile stays readable and ~1:1 square.
 */
function distributeRows(count: number, mode: 'square' | 'brick', maxCols: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [1];
  if (count === 2) return [2];
  if (count === 3) return mode === 'brick' ? [2, 1] : [3];

  // For larger counts (> 25) or when square side exceeds 5 rings, fill up to 5 balanced rings
  if (count > 25) {
    const rows = 5;
    const base = Math.floor(count / rows);
    const extra = count % rows;
    const result = new Array(rows).fill(Math.min(maxCols, base));
    const mid = Math.floor(rows / 2);
    for (let i = 0; i < extra; i++) {
      const offset = i % 2 === 0 ? Math.floor(i / 2) : -Math.ceil(i / 2);
      const idx = Math.max(0, Math.min(rows - 1, mid + offset));
      if (result[idx] < maxCols) {
        result[idx] += 1;
      }
    }
    return result;
  }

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

  // Brick mode (4..25): balanced symmetric rows where alternating rows shift by 0.5 column
  const approxRows = Math.max(2, Math.round(Math.sqrt(count * 0.85)));
  const clampedRows = Math.min(approxRows, 5);
  const base = Math.floor(count / clampedRows);
  const extra = count % clampedRows;

  const result: number[] = new Array(clampedRows).fill(base);
  const mid = Math.floor(clampedRows / 2);
  for (let i = 0; i < extra; i++) {
    const offset = i % 2 === 0 ? Math.floor(i / 2) : -Math.ceil(i / 2);
    const idx = Math.max(0, Math.min(clampedRows - 1, mid + offset));
    result[idx] += 1;
  }

  return result.filter((n) => n > 0);
}

/**
 * Builds a complete 360-degree spherical tile mosaic using adaptive ring density up to MAX_SPHERE_TILES.
 * Any additional or unpinned shortcuts remain indexed for instant search launch.
 */
export function computeGlobeLayout(
  tiles: TileItem[],
  layoutMode: LayoutMode,
  tileGap = 0.09
): ComputedGlobeLayout {
  const { sphereTiles, overflowTiles } = partitionSphereAndOverflowTiles(tiles);
  const count = sphereTiles.length;

  const resolvedMode: 'square' | 'brick' =
    layoutMode === 'auto'
      ? isPerfectSquare(count) || count === 0
        ? 'square'
        : 'brick'
      : layoutMode;

  const colsAround = 12;
  const totalRings = 5;
  const activeRowCounts = distributeRows(count, resolvedMode, colsAround);

  const thetaStep = (Math.PI * 2) / colsAround;
  // Span latitudes from -72 deg to +72 deg (144 deg / 5 = 28.8 deg per ring; 30 x 28.8 ~ 1:1 square)
  const maxLat = (72 * Math.PI) / 180;
  const phiStep = (maxLat * 2) / totalRings;

  const startActiveRing = Math.floor((totalRings - activeRowCounts.length) / 2);

  const slotAssignment = new Map<string, TileItem>();
  const sphereTileIds = new Set<string>();
  let tileCursor = 0;

  for (let r = 0; r < activeRowCounts.length; r++) {
    const ringIdx = startActiveRing + r;
    const rowLen = activeRowCounts[r];
    const startCol = -Math.floor((rowLen - 1) / 2);
    for (let c = 0; c < rowLen; c++) {
      if (tileCursor < sphereTiles.length) {
        const wrappedCol = ((startCol + c) % colsAround + colsAround) % colsAround;
        const assigned = sphereTiles[tileCursor];
        slotAssignment.set(`${ringIdx}:${wrappedCol}`, assigned);
        sphereTileIds.add(assigned.id);
        tileCursor++;
      }
    }
  }

  const slots: SphericalTileSlot[] = [];
  const clampedGap = Math.max(0.02, Math.min(0.18, tileGap));
  const gapFactor = 1 - clampedGap;

  for (let ring = 0; ring < totalRings; ring++) {
    const phiCenter = maxLat - (ring + 0.5) * phiStep;
    const isStaggeredRow = resolvedMode === 'brick' && ring % 2 === 1;
    const brickShift = isStaggeredRow ? thetaStep * 0.5 : 0;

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

  const baseLabel =
    count === 0
      ? 'Empty Sphere'
      : resolvedMode === 'square'
        ? `Square Grid (${activeRowCounts.join('x')})`
        : `Brick Layout (${activeRowCounts.join(' / ')})`;

  const summaryLabel =
    overflowTiles.length > 0
      ? `${baseLabel} + ${overflowTiles.length} Search-Only`
      : baseLabel;

  return {
    modeUsed: resolvedMode,
    rows: totalRings,
    colsAround,
    slots,
    sphereTileIds,
    overflowTiles,
    summaryLabel,
  };
}
