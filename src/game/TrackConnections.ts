import type {
  CellTrackType,
  Direction,
  GridCellData,
  PlaceableTrackType,
  RotationStep,
  TerrainType,
} from '../data/trackTypes';

/**
 * Coordinate system convention (matches Three.js XZ ground plane):
 * - NORTH = -Z (dz = -1)
 * - EAST  = +X (dx = +1)
 * - SOUTH = +Z (dz = +1)
 * - WEST  = -X (dx = -1)
 *
 * Rotation is clockwise in 90-degree increments when viewed from above (+Y looking down):
 * - 0°   : unchanged
 * - 90°  : NORTH -> EAST -> SOUTH -> WEST -> NORTH
 * - 180° : NORTH <-> SOUTH, EAST <-> WEST
 * - 270° : NORTH -> WEST -> SOUTH -> EAST -> NORTH
 */

const DIRECTION_ORDER: Direction[] = ['NORTH', 'EAST', 'SOUTH', 'WEST'];

export const DIRECTION_DELTAS: Record<Direction, { dx: number; dz: number }> = {
  NORTH: { dx: 0, dz: -1 },
  EAST: { dx: 1, dz: 0 },
  SOUTH: { dx: 0, dz: 1 },
  WEST: { dx: -1, dz: 0 },
};

export function normalizeRotation(deg: number): RotationStep {
  const normalized = ((Math.round(deg / 90) * 90) % 360 + 360) % 360;
  return normalized as RotationStep;
}

export function rotateDirectionCW(dir: Direction, rotation: RotationStep): Direction {
  const idx = DIRECTION_ORDER.indexOf(dir);
  const steps = (normalizeRotation(rotation) / 90) % 4;
  return DIRECTION_ORDER[(idx + steps) % 4];
}

export function rotatePieceCW(rotation: RotationStep): RotationStep {
  return normalizeRotation(rotation + 90);
}

export function getOppositeDirection(dir: Direction): Direction {
  const idx = DIRECTION_ORDER.indexOf(dir);
  return DIRECTION_ORDER[(idx + 2) % 4];
}

export function directionToRotation(dir: Direction): RotationStep {
  // Base station faces EAST at rotation 0°
  switch (dir) {
    case 'EAST':
      return 0;
    case 'SOUTH':
      return 90;
    case 'WEST':
      return 180;
    case 'NORTH':
      return 270;
  }
}

/**
 * Base connection ports at rotation = 0°:
 * - straight : EAST + WEST
 * - bridge   : EAST + WEST
 * - tunnel   : EAST + WEST
 * - curve    : NORTH + EAST
 * - start    : EAST (single exit port)
 * - end      : EAST (single entry port; rotated to face incoming track)
 */
const BASE_PORTS: Record<CellTrackType, Direction[]> = {
  straight: ['EAST', 'WEST'],
  bridge: ['EAST', 'WEST'],
  tunnel: ['EAST', 'WEST'],
  curve: ['NORTH', 'EAST'],
  start: ['EAST'],
  end: ['EAST'],
};

export function getTrackConnections(type: CellTrackType, rotation: RotationStep): Direction[] {
  const base = BASE_PORTS[type];
  return base.map((d) => rotateDirectionCW(d, rotation));
}

export function hasPort(type: CellTrackType, rotation: RotationStep, dir: Direction): boolean {
  return getTrackConnections(type, rotation).includes(dir);
}

/**
 * Determine which track type & rotation cleanly connects two distinct directions.
 */
export function getPieceForDirections(
  dirA: Direction,
  dirB: Direction,
  terrain: TerrainType = 'grass',
): { type: PlaceableTrackType; rotation: RotationStep } {
  const pair = new Set<Direction>([dirA, dirB]);
  const isEW = pair.has('EAST') && pair.has('WEST');
  const isNS = pair.has('NORTH') && pair.has('SOUTH');

  if (isEW || isNS) {
    const type: PlaceableTrackType =
      terrain === 'river' || terrain === 'ice' || terrain === 'valley'
        ? 'bridge'
        : terrain === 'mountain'
          ? 'tunnel'
          : 'straight';
    return { type, rotation: isEW ? 0 : 90 };
  }

  // Must be a 90° curve on grass
  if (pair.has('NORTH') && pair.has('EAST')) return { type: 'curve', rotation: 0 };
  if (pair.has('EAST') && pair.has('SOUTH')) return { type: 'curve', rotation: 90 };
  if (pair.has('SOUTH') && pair.has('WEST')) return { type: 'curve', rotation: 180 };
  if (pair.has('WEST') && pair.has('NORTH')) return { type: 'curve', rotation: 270 };

  throw new Error(`Invalid direction pair: ${dirA}, ${dirB}`);
}

/**
 * Terrain compatibility rules:
 * - river / ice / valley -> ONLY bridge
 * - mountain             -> ONLY tunnel
 * - grass                -> straight or curve
 */
export function canPlaceTrackOnTerrain(
  trackType: PlaceableTrackType,
  terrain: TerrainType,
): boolean {
  if (terrain === 'river' || terrain === 'ice' || terrain === 'valley') return trackType === 'bridge';
  if (terrain === 'mountain') return trackType === 'tunnel';
  return trackType === 'straight' || trackType === 'curve';
}

export function canPlaceTrackAtCell(
  cell: GridCellData | undefined,
  trackType: PlaceableTrackType,
): { valid: boolean; reason?: string } {
  if (!cell) return { valid: false, reason: 'Outside the railway board.' };
  if (cell.piece?.fixed) {
    return { valid: false, reason: 'This track is already fixed in place!' };
  }
  if (!canPlaceTrackOnTerrain(trackType, cell.terrain)) {
    if (cell.terrain === 'river') {
      return { valid: false, reason: 'Use a River Bridge to cross the water!' };
    }
    if (cell.terrain === 'ice') {
      return { valid: false, reason: 'Use a River Bridge to cross the frozen stream!' };
    }
    if (cell.terrain === 'valley') {
      return { valid: false, reason: 'Use a Bridge to span the deep valley!' };
    }
    if (cell.terrain === 'mountain') {
      return { valid: false, reason: 'Use a Mountain Tunnel to go through rock!' };
    }
    if (trackType === 'bridge') {
      return { valid: false, reason: 'Place the River Bridge on the blue river!' };
    }
    if (trackType === 'tunnel') {
      return { valid: false, reason: 'Place the Mountain Tunnel on the rocky mountain!' };
    }
    return { valid: false, reason: 'That track piece does not fit here.' };
  }
  return { valid: true };
}

/**
 * Convert a clockwise RotationStep (0, 90, 180, 270) to Three.js rotation.y (CCW radians).
 * Because Three.js +Y rotation rotates +X toward -Z (CCW when viewed from above),
 * clockwise rotation by R degrees equals rotation.y = -R * PI / 180.
 */
export function rotationStepToThreeY(rotation: RotationStep): number {
  return -(normalizeRotation(rotation) * Math.PI) / 180;
}

/**
 * Given a track cell's connections and the direction we ENTERED this cell from (relative to this cell's center),
 * returns the EXIT direction out of this cell.
 * Example: if we walked EAST into a cell, we entered through its WEST port.
 */
export function getExitDirection(
  type: CellTrackType,
  rotation: RotationStep,
  enteredPort: Direction,
): Direction | null {
  const ports = getTrackConnections(type, rotation);
  if (!ports.includes(enteredPort)) return null;
  if (ports.length === 1) return null; // Station endpoint
  const other = ports.find((p) => p !== enteredPort);
  return other ?? null;
}
