import type { Direction } from '../data/trackTypes';
import type { PathCellStep } from './TrackValidator';

export interface WorldPoint2D {
  x: number;
  z: number;
}

export interface RailwaySample {
  x: number;
  z: number;
  /** Normalized forward tangent vector on XZ plane */
  tx: number;
  tz: number;
  /** Yaw heading in radians (rotation.y for a train whose nose points along +X or +Z — here +Z forward: atan2(tx, tz)) */
  yaw: number;
  /** Cumulative distance along the railway in world units */
  distance: number;
  /** Index of the grid step this sample belongs to */
  stepIndex: number;
}

export interface RailwayPathData {
  samples: RailwaySample[];
  totalLength: number;
  cellSize: number;
  gridSize: number;
}

export const TILE_SIZE = 2.4;

/**
 * Converts grid coordinate (gx, gz) to centered Three.js world position (wx, wz).
 */
export function gridToWorld(gx: number, gz: number, gridSize: number, tileSize = TILE_SIZE): WorldPoint2D {
  const half = (gridSize - 1) / 2;
  return {
    x: (gx - half) * tileSize,
    z: (gz - half) * tileSize,
  };
}

/**
 * Returns the local offset from cell center to the midpoint of a port edge.
 */
function portEdgeOffset(dir: Direction, halfTile: number): WorldPoint2D {
  switch (dir) {
    case 'NORTH':
      return { x: 0, z: -halfTile };
    case 'EAST':
      return { x: halfTile, z: 0 };
    case 'SOUTH':
      return { x: 0, z: halfTile };
    case 'WEST':
      return { x: -halfTile, z: 0 };
  }
}

/**
 * Builds an exact, smooth world-space railway curve from the validated ordered grid steps.
 * - Straight cells follow exact straight segments from entry edge -> exit edge.
 * - Curved cells follow exact circular quarter-arcs of radius tileSize / 2 centered at the inner corner!
 * - Start station starts at cell center and exits smoothly through its exit edge.
 * - End station enters through its entry edge and stops cleanly at the station center.
 */
export function buildRailwayPath(
  steps: PathCellStep[],
  gridSize: number,
  tileSize = TILE_SIZE,
  subdivisionsPerTile = 16,
): RailwayPathData {
  if (steps.length < 2) {
    return { samples: [], totalLength: 0, cellSize: tileSize, gridSize };
  }

  const half = tileSize / 2;
  const rawPoints: Array<{ x: number; z: number; stepIndex: number }> = [];

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const center = gridToWorld(step.x, step.z, gridSize, tileSize);

    // Start station: center -> exit edge
    if (i === 0 && step.exitedTo) {
      const outOff = portEdgeOffset(step.exitedTo, half);
      const count = Math.max(6, Math.floor(subdivisionsPerTile / 2));
      for (let s = 0; s <= count; s++) {
        const t = s / count;
        rawPoints.push({
          x: center.x + outOff.x * t,
          z: center.z + outOff.z * t,
          stepIndex: i,
        });
      }
      continue;
    }

    // End station: entry edge -> center
    if (i === steps.length - 1 && step.enteredFrom) {
      const inOff = portEdgeOffset(step.enteredFrom, half);
      const count = Math.max(6, Math.floor(subdivisionsPerTile / 2));
      for (let s = 1; s <= count; s++) {
        const t = s / count;
        rawPoints.push({
          x: center.x + inOff.x * (1 - t),
          z: center.z + inOff.z * (1 - t),
          stepIndex: i,
        });
      }
      continue;
    }

    // Intermediate track tile: enteredFrom edge -> exitedTo edge
    if (step.enteredFrom && step.exitedTo) {
      const inOff = portEdgeOffset(step.enteredFrom, half);
      const outOff = portEdgeOffset(step.exitedTo, half);

      const isStraight =
        (step.enteredFrom === 'EAST' && step.exitedTo === 'WEST') ||
        (step.enteredFrom === 'WEST' && step.exitedTo === 'EAST') ||
        (step.enteredFrom === 'NORTH' && step.exitedTo === 'SOUTH') ||
        (step.enteredFrom === 'SOUTH' && step.exitedTo === 'NORTH');

      if (isStraight) {
        for (let s = 1; s <= subdivisionsPerTile; s++) {
          const t = s / subdivisionsPerTile;
          rawPoints.push({
            x: center.x + inOff.x + (outOff.x - inOff.x) * t,
            z: center.z + inOff.z + (outOff.z - inOff.z) * t,
            stepIndex: i,
          });
        }
      } else {
        // Exact quarter-circle arc!
        // The pivot corner of a curve connecting two adjacent edges is (inOff.x + outOff.x, inOff.z + outOff.z)
        const cornerX = center.x + inOff.x + outOff.x;
        const cornerZ = center.z + inOff.z + outOff.z;
        const startX = center.x + inOff.x;
        const startZ = center.z + inOff.z;
        const endX = center.x + outOff.x;
        const endZ = center.z + outOff.z;

        const a0 = Math.atan2(startZ - cornerZ, startX - cornerX);
        const a1 = Math.atan2(endZ - cornerZ, endX - cornerX);

        let deltaA = a1 - a0;
        while (deltaA > Math.PI) deltaA -= Math.PI * 2;
        while (deltaA < -Math.PI) deltaA += Math.PI * 2;

        for (let s = 1; s <= subdivisionsPerTile; s++) {
          const t = s / subdivisionsPerTile;
          const angle = a0 + deltaA * t;
          rawPoints.push({
            x: cornerX + Math.cos(angle) * half,
            z: cornerZ + Math.sin(angle) * half,
            stepIndex: i,
          });
        }
      }
    }
  }

  // Compute cumulative arc length & smooth tangents
  const samples: RailwaySample[] = [];
  let totalLength = 0;

  for (let i = 0; i < rawPoints.length; i++) {
    const p = rawPoints[i];
    if (i > 0) {
      const prev = rawPoints[i - 1];
      totalLength += Math.hypot(p.x - prev.x, p.z - prev.z);
    }

    const pPrev = rawPoints[Math.max(0, i - 1)];
    const pNext = rawPoints[Math.min(rawPoints.length - 1, i + 1)];
    let dx = pNext.x - pPrev.x;
    let dz = pNext.z - pPrev.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;

    samples.push({
      x: p.x,
      z: p.z,
      tx: dx,
      tz: dz,
      yaw: Math.atan2(dx, dz),
      distance: totalLength,
      stepIndex: p.stepIndex,
    });
  }

  return {
    samples,
    totalLength,
    cellSize: tileSize,
    gridSize,
  };
}

/**
 * Samples the railway path smoothly at a given arc-length distance (in world units).
 * Uses binary search + linear interpolation with shortest-angle yaw blending.
 */
export function sampleRailwayAtDistance(
  pathData: RailwayPathData,
  distance: number,
): RailwaySample {
  const { samples, totalLength } = pathData;
  if (samples.length === 0) {
    return { x: 0, z: 0, tx: 1, tz: 0, yaw: Math.PI / 2, distance: 0, stepIndex: 0 };
  }
  if (distance <= 0) return samples[0];
  if (distance >= totalLength) return samples[samples.length - 1];

  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].distance <= distance) lo = mid;
    else hi = mid;
  }

  const a = samples[lo];
  const b = samples[hi];
  const segLen = b.distance - a.distance;
  const t = segLen > 1e-6 ? (distance - a.distance) / segLen : 0;

  const txRaw = a.tx + (b.tx - a.tx) * t;
  const tzRaw = a.tz + (b.tz - a.tz) * t;
  const tLen = Math.hypot(txRaw, tzRaw) || 1;
  const tx = txRaw / tLen;
  const tz = tzRaw / tLen;

  return {
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
    tx,
    tz,
    yaw: Math.atan2(tx, tz),
    distance,
    stepIndex: t < 0.5 ? a.stepIndex : b.stepIndex,
  };
}
