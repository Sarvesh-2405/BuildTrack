import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../data/levels';
import {
  canPlaceTrackOnTerrain,
  getOppositeDirection,
  getTrackConnections,
  rotateDirectionCW,
  rotatePieceCW,
} from './TrackConnections';
import { getNextHint, validateRailway } from './TrackValidator';
import {
  calculateLevelRewards,
  createInitialBoard,
  placeTrackOnBoard,
  removeTrackFromBoard,
  rotatePlacedTrack,
} from './LevelManager';
import { buildRailwayPath, sampleRailwayAtDistance } from './PathFinder';

test('direction & track rotation math is exact across all 4 orientations', () => {
  assert.equal(rotateDirectionCW('NORTH', 0), 'NORTH');
  assert.equal(rotateDirectionCW('NORTH', 90), 'EAST');
  assert.equal(rotateDirectionCW('NORTH', 180), 'SOUTH');
  assert.equal(rotateDirectionCW('NORTH', 270), 'WEST');
  assert.equal(getOppositeDirection('EAST'), 'WEST');
  assert.equal(getOppositeDirection('NORTH'), 'SOUTH');

  assert.deepEqual(getTrackConnections('straight', 0), ['EAST', 'WEST']);
  assert.deepEqual(getTrackConnections('straight', 90), ['SOUTH', 'NORTH']);
  assert.deepEqual(getTrackConnections('bridge', 90), ['SOUTH', 'NORTH']);
  assert.deepEqual(getTrackConnections('tunnel', 0), ['EAST', 'WEST']);

  assert.deepEqual(getTrackConnections('curve', 0), ['NORTH', 'EAST']);
  assert.deepEqual(getTrackConnections('curve', 90), ['EAST', 'SOUTH']);
  assert.deepEqual(getTrackConnections('curve', 180), ['SOUTH', 'WEST']);
  assert.deepEqual(getTrackConnections('curve', 270), ['WEST', 'NORTH']);

  assert.equal(rotatePieceCW(270), 0);
});

test('terrain compatibility enforces bridge on river, tunnel on mountain, straight/curve on grass', () => {
  assert.equal(canPlaceTrackOnTerrain('straight', 'grass'), true);
  assert.equal(canPlaceTrackOnTerrain('curve', 'grass'), true);
  assert.equal(canPlaceTrackOnTerrain('bridge', 'grass'), false);
  assert.equal(canPlaceTrackOnTerrain('tunnel', 'grass'), false);

  assert.equal(canPlaceTrackOnTerrain('bridge', 'river'), true);
  assert.equal(canPlaceTrackOnTerrain('straight', 'river'), false);
  assert.equal(canPlaceTrackOnTerrain('curve', 'river'), false);

  assert.equal(canPlaceTrackOnTerrain('tunnel', 'mountain'), true);
  assert.equal(canPlaceTrackOnTerrain('straight', 'mountain'), false);
  assert.equal(canPlaceTrackOnTerrain('bridge', 'mountain'), false);
});

test('all 60 levels exist across 5 worlds, start unsolved, solve cleanly with predefined solution, and fail if broken', () => {
  assert.equal(LEVELS.length, 60, 'Expected exactly 60 levels');

  // Verify world distribution
  const byWorld = new Map<string, number>();
  for (const lvl of LEVELS) {
    byWorld.set(lvl.world, (byWorld.get(lvl.world) ?? 0) + 1);
  }
  assert.equal(byWorld.get('countryside'), 12);
  assert.equal(byWorld.get('river'), 13);
  assert.equal(byWorld.get('mountain'), 13);
  assert.equal(byWorld.get('forest'), 12);
  assert.equal(byWorld.get('snowy'), 10);

  for (const level of LEVELS) {
    assert.ok(level.solution.length >= 1, `Level ${level.id} must have at least 1 missing piece`);

    // 1. Initial board must NOT already be solved
    let board = createInitialBoard(level);
    const initialValidation = validateRailway(board.grid, level);
    assert.equal(
      initialValidation.valid,
      false,
      `Level ${level.id} (${level.title}) should start incomplete`,
    );

    // 2. Hint must point to a valid solution step on initial board
    const hint = getNextHint(board.grid, level);
    assert.ok(hint !== null, `Level ${level.id} should provide an actionable hint`);

    // 3. Apply every predefined solution step via real placement logic
    for (const step of level.solution) {
      const res = placeTrackOnBoard(board, step.x, step.z, step.type, step.rotation);
      assert.equal(
        res.placed,
        true,
        `Level ${level.id}: failed placing ${step.type} at (${step.x},${step.z}) - ${res.reason}`,
      );
      board = res.board;
    }

    // 4. All inventory should be cleanly used
    assert.equal(
      board.inventory.straight +
        board.inventory.curve +
        board.inventory.bridge +
        board.inventory.tunnel,
      0,
      `Level ${level.id}: all inventory pieces should be placed by solution`,
    );

    // 5. BFS validation MUST succeed and produce a continuous path from start to end
    const solved = validateRailway(board.grid, level);
    assert.equal(
      solved.valid,
      true,
      `Level ${level.id} (${level.title}) solution failed validation: ${solved.friendlyMessage}`,
    );
    assert.equal(solved.path[0].x, level.start.x);
    assert.equal(solved.path[0].z, level.start.z);
    assert.equal(solved.path[solved.path.length - 1].x, level.end.x);
    assert.equal(solved.path[solved.path.length - 1].z, level.end.z);

    // 6. Smooth railway path sampler must produce continuous monotonic samples
    const pathData = buildRailwayPath(solved.path, level.gridSize);
    assert.ok(pathData.totalLength > 1, `Level ${level.id} path length should be > 1`);
    const midSample = sampleRailwayAtDistance(pathData, pathData.totalLength * 0.5);
    assert.ok(Number.isFinite(midSample.x) && Number.isFinite(midSample.z));
    assert.ok(Number.isFinite(midSample.yaw));

    // 7. Removing a required solution piece MUST break validation
    const firstStep = level.solution[0];
    const removedRes = removeTrackFromBoard(board, firstStep.x, firstStep.z);
    assert.equal(removedRes.removed, true);
    const afterRemove = validateRailway(removedRes.board.grid, level);
    assert.equal(
      afterRemove.valid,
      false,
      `Level ${level.id}: removing a required piece must invalidate the railway`,
    );

    // 8. Rotating a required piece by 90° MUST break validation
    const rotatedRes = rotatePlacedTrack(board, firstStep.x, firstStep.z);
    assert.equal(rotatedRes.rotated, true);
    const afterRotate = validateRailway(rotatedRes.board.grid, level);
    assert.equal(
      afterRotate.valid,
      false,
      `Level ${level.id}: mis-rotating a required piece must invalidate the railway`,
    );
  }
});

test('star reward calculation is generous and deterministic', () => {
  const level1 = LEVELS[0];
  assert.equal(calculateLevelRewards(level1, 0, 1).stars, 3);
  assert.equal(calculateLevelRewards(level1, 1, 2).stars, 2);
  assert.equal(calculateLevelRewards(level1, 2, 3).stars, 1);
});
