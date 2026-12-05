import type {
  GridCellData,
  LevelDefinition,
  PlaceableTrackType,
  RotationStep,
  TerrainType,
} from '../data/trackTypes';
import {
  canPlaceTrackAtCell,
  directionToRotation,
  rotatePieceCW,
} from './TrackConnections';
import { getCell } from './TrackValidator';

export interface LevelBoardState {
  grid: GridCellData[][];
  inventory: Record<PlaceableTrackType, number>;
  movesCount: number;
  hintsUsed: number;
}

/**
 * Creates the initial playable grid and track inventory for a given level.
 */
export function createInitialBoard(level: LevelDefinition): LevelBoardState {
  const terrainLookup = new Map<string, TerrainType>();
  for (const t of level.terrain) {
    terrainLookup.set(`${t.x},${t.z}`, t.type);
  }

  const grid: GridCellData[][] = [];
  for (let z = 0; z < level.gridSize; z++) {
    const row: GridCellData[] = [];
    for (let x = 0; x < level.gridSize; x++) {
      const terrain = terrainLookup.get(`${x},${z}`) ?? 'grass';
      row.push({
        x,
        z,
        terrain,
        piece: null,
        buildable: true,
      });
    }
    grid.push(row);
  }

  // Place Start Station (fixed)
  grid[level.start.z][level.start.x].piece = {
    type: 'start',
    rotation: directionToRotation(level.start.exitDir),
    fixed: true,
  };
  grid[level.start.z][level.start.x].buildable = false;

  // Place Destination Station (fixed)
  grid[level.end.z][level.end.x].piece = {
    type: 'end',
    rotation: directionToRotation(level.end.entryDir),
    fixed: true,
  };
  grid[level.end.z][level.end.x].buildable = false;

  // Place fixed track sections
  for (const ft of level.fixedTracks) {
    grid[ft.z][ft.x].piece = {
      type: ft.type,
      rotation: ft.rotation,
      fixed: true,
    };
    grid[ft.z][ft.x].buildable = false;
  }

  return {
    grid,
    inventory: { ...level.inventory },
    movesCount: 0,
    hintsUsed: 0,
  };
}

function cloneGrid(grid: GridCellData[][]): GridCellData[][] {
  return grid.map((row) =>
    row.map((cell) => ({
      ...cell,
      piece: cell.piece ? { ...cell.piece } : null,
    })),
  );
}

/**
 * Places (or replaces) a player track piece on cell (x, z), returning any displaced player piece back to inventory.
 */
export function placeTrackOnBoard(
  board: LevelBoardState,
  x: number,
  z: number,
  type: PlaceableTrackType,
  rotation: RotationStep,
): { board: LevelBoardState; placed: boolean; replaced: boolean; reason?: string } {
  const cell = getCell(board.grid, x, z);
  const check = canPlaceTrackAtCell(cell, type);
  if (!check.valid || !cell) {
    return { board, placed: false, replaced: false, reason: check.reason };
  }

  // If replacing same piece type on same cell, allow even if inventory[type] === 0
  const existing = cell.piece;
  const isSameTypeReplace = existing && !existing.fixed && existing.type === type;
  if (!isSameTypeReplace && board.inventory[type] <= 0) {
    return { board, placed: false, replaced: false, reason: 'No more pieces of this type left!' };
  }

  const nextGrid = cloneGrid(board.grid);
  const nextInventory = { ...board.inventory };
  let replaced = false;

  if (existing && !existing.fixed && existing.type !== 'start' && existing.type !== 'end') {
    nextInventory[existing.type] += 1;
    replaced = true;
  }

  nextInventory[type] -= 1;
  nextGrid[z][x].piece = {
    type,
    rotation,
    fixed: false,
  };

  return {
    board: {
      ...board,
      grid: nextGrid,
      inventory: nextInventory,
      movesCount: board.movesCount + 1,
    },
    placed: true,
    replaced,
  };
}

/**
 * Rotates an already-placed non-fixed track piece clockwise by 90 degrees.
 */
export function rotatePlacedTrack(
  board: LevelBoardState,
  x: number,
  z: number,
): { board: LevelBoardState; rotated: boolean } {
  const cell = getCell(board.grid, x, z);
  if (!cell?.piece || cell.piece.fixed) {
    return { board, rotated: false };
  }
  const nextGrid = cloneGrid(board.grid);
  nextGrid[z][x].piece = {
    ...cell.piece,
    rotation: rotatePieceCW(cell.piece.rotation),
  };
  return {
    board: {
      ...board,
      grid: nextGrid,
      movesCount: board.movesCount + 1,
    },
    rotated: true,
  };
}

/**
 * Removes a player-placed track piece from cell (x, z) and returns it to inventory.
 */
export function removeTrackFromBoard(
  board: LevelBoardState,
  x: number,
  z: number,
): { board: LevelBoardState; removed: boolean } {
  const cell = getCell(board.grid, x, z);
  if (!cell?.piece || cell.piece.fixed) {
    return { board, removed: false };
  }
  const prevType = cell.piece.type;
  if (prevType === 'start' || prevType === 'end') {
    return { board, removed: false };
  }

  const nextGrid = cloneGrid(board.grid);
  const nextInventory = { ...board.inventory };
  nextInventory[prevType] += 1;
  nextGrid[z][x].piece = null;

  return {
    board: {
      ...board,
      grid: nextGrid,
      inventory: nextInventory,
    },
    removed: true,
  };
}

/**
 * Computes child-friendly star & coin rewards (always rewarding 1–3 stars, never punishing!).
 */
export function calculateLevelRewards(
  level: LevelDefinition,
  hintsUsed: number,
  movesCount: number,
): { stars: 1 | 2 | 3; coins: number } {
  const idealMoves = level.solution.length;
  let stars: 1 | 2 | 3 = 3;
  if (hintsUsed >= 2 || movesCount > idealMoves * 4 + 6) {
    stars = 1;
  } else if (hintsUsed === 1 || movesCount > idealMoves * 3 + 3) {
    stars = 2;
  }
  const coins = stars * 15 + level.worldIndex * 5;
  return { stars, coins };
}
