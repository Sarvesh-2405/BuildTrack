import type {
  Direction,
  GridCellData,
  GridCoord,
  LevelDefinition,
  PlaceableTrackType,
  RotationStep,
} from '../data/trackTypes';
import {
  DIRECTION_DELTAS,
  getOppositeDirection,
  getTrackConnections,
  hasPort,
} from './TrackConnections';

export interface PathCellStep {
  x: number;
  z: number;
  enteredFrom: Direction | null; // port on this cell where train enters (null for start)
  exitedTo: Direction | null; // port on this cell where train leaves (null for end)
}

export interface ValidationIssue {
  x: number;
  z: number;
  kind: 'gap' | 'mismatch' | 'dead_end' | 'disconnected_extra';
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  /** Ordered sequence of cells from Start Station to Destination Station when valid */
  path: PathCellStep[];
  /** Reachable cells from start before hitting a gap or dead end */
  reachableCells: GridCoord[];
  /** Specific issues found to guide the child gently */
  issues: ValidationIssue[];
  /** Friendly child-facing message */
  friendlyMessage: string;
}

export interface HintSuggestion {
  x: number;
  z: number;
  type: PlaceableTrackType;
  rotation: RotationStep;
  action: 'place' | 'rotate' | 'replace';
  message: string;
}

export function getCell(
  grid: GridCellData[][],
  x: number,
  z: number,
): GridCellData | undefined {
  if (z < 0 || z >= grid.length) return undefined;
  const row = grid[z];
  if (x < 0 || x >= row.length) return undefined;
  return row[x];
}

/**
 * Validates the railway using real BFS/DFS graph traversal:
 * 1. Builds connectivity only where neighboring cells have matching opposite ports.
 * 2. Verifies a continuous traversable path from Start Station to Destination Station.
 * 3. Checks that every placed track along the route connects cleanly without dead ends or dangling ports.
 * 4. Returns precise diagnostics if incomplete so Check Track & visual feedback are helpful.
 */
export function validateRailway(
  grid: GridCellData[][],
  level: LevelDefinition,
): ValidationResult {
  const startCell = getCell(grid, level.start.x, level.start.z);
  const endCell = getCell(grid, level.end.x, level.end.z);

  if (!startCell?.piece || !endCell?.piece) {
    return {
      valid: false,
      path: [],
      reachableCells: [],
      issues: [],
      friendlyMessage: 'The railway stations are getting ready!',
    };
  }

  const keyOf = (x: number, z: number) => `${x},${z}`;
  const startKey = keyOf(level.start.x, level.start.z);
  const endKey = keyOf(level.end.x, level.end.z);

  // BFS from start station following strictly mutual (matching) port connections
  interface QueueNode {
    x: number;
    z: number;
    enteredFrom: Direction | null;
  }

  const queue: QueueNode[] = [{ x: level.start.x, z: level.start.z, enteredFrom: null }];
  const visited = new Set<string>([startKey]);
  const parent = new Map<
    string,
    { prevKey: string | null; x: number; z: number; enteredFrom: Direction | null; viaDir: Direction | null }
  >();
  parent.set(startKey, {
    prevKey: null,
    x: level.start.x,
    z: level.start.z,
    enteredFrom: null,
    viaDir: null,
  });

  const reachableCells: GridCoord[] = [];
  const issues: ValidationIssue[] = [];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    reachableCells.push({ x: curr.x, z: curr.z });

    const cell = getCell(grid, curr.x, curr.z);
    if (!cell?.piece) continue;

    const ports = getTrackConnections(cell.piece.type, cell.piece.rotation);

    for (const dir of ports) {
      if (dir === curr.enteredFrom) continue; // Don't walk straight back where we came from

      const delta = DIRECTION_DELTAS[dir];
      const nx = curr.x + delta.dx;
      const nz = curr.z + delta.dz;
      const neighbor = getCell(grid, nx, nz);
      const neededNeighborPort = getOppositeDirection(dir);

      if (!neighbor) {
        issues.push({
          x: curr.x,
          z: curr.z,
          kind: 'dead_end',
          message: 'Oops! That track points off the edge of the board. Try turning it!',
        });
        continue;
      }

      if (!neighbor.piece) {
        issues.push({
          x: nx,
          z: nz,
          kind: 'gap',
          message:
            neighbor.terrain === 'river'
              ? 'Place a River Bridge across the blue water!'
              : neighbor.terrain === 'mountain'
                ? 'Place a Mountain Tunnel through the rocky hill!'
                : 'Almost there! Place a track piece in the glowing empty space!',
        });
        continue;
      }

      if (!hasPort(neighbor.piece.type, neighbor.piece.rotation, neededNeighborPort)) {
        issues.push({
          x: nx,
          z: nz,
          kind: 'mismatch',
          message: 'Turn the track piece so the rails connect smoothly!',
        });
        continue;
      }

      const nKey = keyOf(nx, nz);
      if (!visited.has(nKey)) {
        visited.add(nKey);
        parent.set(nKey, {
          prevKey: keyOf(curr.x, curr.z),
          x: nx,
          z: nz,
          enteredFrom: neededNeighborPort,
          viaDir: dir,
        });
        queue.push({ x: nx, z: nz, enteredFrom: neededNeighborPort });
      }
    }
  }

  // Check if destination station was reached
  if (!visited.has(endKey)) {
    const primaryIssue = issues[0];
    return {
      valid: false,
      path: [],
      reachableCells,
      issues,
      friendlyMessage:
        primaryIssue?.message ?? 'Connect the tracks all the way to the destination station!',
    };
  }

  // Reconstruct ordered path from start -> end
  const rawNodes: Array<{
    x: number;
    z: number;
    enteredFrom: Direction | null;
    viaDir: Direction | null;
  }> = [];
  let cursor: string | null = endKey;
  while (cursor) {
    const info = parent.get(cursor);
    if (!info) break;
    rawNodes.push({
      x: info.x,
      z: info.z,
      enteredFrom: info.enteredFrom,
      viaDir: info.viaDir,
    });
    cursor = info.prevKey;
  }
  rawNodes.reverse();

  const path: PathCellStep[] = rawNodes.map((node, i) => {
    const next = rawNodes[i + 1];
    return {
      x: node.x,
      z: node.z,
      enteredFrom: node.enteredFrom,
      exitedTo: next ? next.viaDir : null,
    };
  });

  // Verify every cell on the reconstructed path has valid mutual links and no broken ports
  for (let i = 0; i < path.length; i++) {
    const step = path[i];
    const cell = getCell(grid, step.x, step.z);
    if (!cell?.piece) {
      return {
        valid: false,
        path: [],
        reachableCells,
        issues,
        friendlyMessage: 'There is still a missing piece on the railway!',
      };
    }
    const ports = getTrackConnections(cell.piece.type, cell.piece.rotation);
    if (i === 0) {
      if (cell.piece.type !== 'start' || !step.exitedTo || !ports.includes(step.exitedTo)) {
        return {
          valid: false,
          path: [],
          reachableCells,
          issues,
          friendlyMessage: 'Connect a track right in front of the starting station!',
        };
      }
    } else if (i === path.length - 1) {
      if (cell.piece.type !== 'end' || !step.enteredFrom || !ports.includes(step.enteredFrom)) {
        return {
          valid: false,
          path: [],
          reachableCells,
          issues,
          friendlyMessage: 'Connect the last track smoothly into the destination station!',
        };
      }
    } else {
      if (
        !step.enteredFrom ||
        !step.exitedTo ||
        !ports.includes(step.enteredFrom) ||
        !ports.includes(step.exitedTo)
      ) {
        return {
          valid: false,
          path: [],
          reachableCells,
          issues,
          friendlyMessage: 'One of the tracks needs to be turned to connect!',
        };
      }
    }
  }

  return {
    valid: true,
    path,
    reachableCells,
    issues: [],
    friendlyMessage: 'Amazing! You Built the Railway!',
  };
}

/**
 * Checks whether two track pieces with given types & rotations are functionally equivalent
 * (e.g., a straight piece at 0° and 180° have the exact same EAST+WEST connections!).
 */
export function areTrackOrientationsEquivalent(
  typeA: PlaceableTrackType,
  rotA: RotationStep,
  typeB: PlaceableTrackType,
  rotB: RotationStep,
): boolean {
  if (typeA !== typeB) return false;
  const portsA = getTrackConnections(typeA, rotA);
  const portsB = getTrackConnections(typeB, rotB);
  return portsA.length === portsB.length && portsA.every((p) => portsB.includes(p));
}

/**
 * Produces a gentle, actionable hint by inspecting the current board against the level's predefined solution.
 */
export function getNextHint(
  grid: GridCellData[][],
  level: LevelDefinition,
): HintSuggestion | null {
  // First check if a player placed a wrong piece on a solution cell or wrong rotation
  for (const sol of level.solution) {
    const cell = getCell(grid, sol.x, sol.z);
    if (!cell) continue;

    if (!cell.piece) {
      const pieceLabel =
        sol.type === 'straight'
          ? 'Straight Track'
          : sol.type === 'curve'
            ? 'Curved Track'
            : sol.type === 'bridge'
              ? 'River Bridge'
              : 'Mountain Tunnel';
      return {
        x: sol.x,
        z: sol.z,
        type: sol.type,
        rotation: sol.rotation,
        action: 'place',
        message: `Try placing a ${pieceLabel} on the golden glowing square!`,
      };
    }

    if (cell.piece.type !== sol.type && !cell.piece.fixed) {
      const pieceLabel =
        sol.type === 'straight'
          ? 'Straight Track'
          : sol.type === 'curve'
            ? 'Curved Track'
            : sol.type === 'bridge'
              ? 'River Bridge'
              : 'Mountain Tunnel';
      return {
        x: sol.x,
        z: sol.z,
        type: sol.type,
        rotation: sol.rotation,
        action: 'replace',
        message: `Swap the highlighted piece for a ${pieceLabel}!`,
      };
    }

    if (
      !cell.piece.fixed &&
      cell.piece.type === sol.type &&
      !areTrackOrientationsEquivalent(cell.piece.type, cell.piece.rotation, sol.type, sol.rotation)
    ) {
      return {
        x: sol.x,
        z: sol.z,
        type: sol.type,
        rotation: sol.rotation,
        action: 'rotate',
        message: 'Tap or rotate the glowing track piece so the rails line up!',
      };
    }
  }

  return null;
}
