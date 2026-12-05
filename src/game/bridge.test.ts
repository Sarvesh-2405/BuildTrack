import test from 'node:test';
import assert from 'node:assert/strict';
import { BRIDGE_LEVELS } from '../data/bridgeTypes';
import {
  buildBridgePathSteps,
  calculateBridgeRewards,
  createInitialBridgeState,
  getBridgeHint,
  markBridgeBuilt,
  placeBridgePart,
  removeBridgePart,
  rotateBridgePart,
  selectBridgeDesign,
  setDrawbridgeLowered,
  validateBridgeConstruction,
} from './BridgeManager';
import { buildRailwayPath, sampleRailwayAtDistance } from './PathFinder';

test('all 10 Bridge Builder challenges (straight + curved turns) start incomplete, enforce part rules, validate stability, and build continuous paths', () => {
  assert.equal(BRIDGE_LEVELS.length, 10, 'Expected 10 progressive bridge challenges');

  for (const level of BRIDGE_LEVELS) {
    let state = createInitialBridgeState(level);

    // 1. Must start incomplete
    const initVal = validateBridgeConstruction(state);
    assert.equal(initVal.readyToBuild, false, `${level.id} must start unbuilt`);
    assert.ok(initVal.missingSlotIds.length === level.slots.length);

    // 2. Hint must suggest a valid slot
    const firstHint = getBridgeHint(state);
    assert.ok(firstHint !== null, `${level.id} should return a helpful hint`);

    // 3. Wrong part type in a slot must be rejected cleanly
    const railSlot = level.slots.find((s) => s.category === 'rail');
    const deckSlot = level.slots.find((s) => s.category === 'deck');
    assert.ok(railSlot && deckSlot);
    const badRes = placeBridgePart(state, railSlot.id, deckSlot.acceptedParts[0], 0);
    assert.equal(badRes.placed, false, `${level.id}: placing deck part into rail slot must fail`);

    // 4. Place all required parts with correct orientation
    for (const slot of level.slots) {
      const part = slot.acceptedParts[0];
      const rot = slot.requiredRotation ?? 0;
      const res = placeBridgePart(state, slot.id, part, rot);
      assert.equal(
        res.placed,
        true,
        `${level.id}: failed placing ${part} into ${slot.id}: ${res.reason}`,
      );
      state = res.state;
    }

    // 5. All inventory must now be 0
    const remainingTotal = Object.values(state.inventory).reduce((a, b) => a + (b ?? 0), 0);
    assert.equal(remainingTotal, 0, `${level.id}: all bridge parts should be used`);

    // 6. Validation must report stable, connected, ready to build
    const valid = validateBridgeConstruction(state);
    assert.equal(valid.readyToBuild, true, `${level.id}: ${valid.friendlyMessage}`);
    assert.equal(valid.stable, true);
    assert.equal(valid.connectedToBothSides, true);

    // 7. Mis-rotating a deck slot must fail validation!
    const rotated = rotateBridgePart(state, deckSlot.id);
    assert.equal(rotated.rotated, true);
    const afterMisrotate = validateBridgeConstruction(rotated.state);
    assert.equal(
      afterMisrotate.readyToBuild,
      false,
      `${level.id}: mis-rotated deck must invalidate bridge`,
    );
    assert.ok(afterMisrotate.misalignedSlotIds.includes(deckSlot.id));

    // 8. Removing a support/tower slot must fail stability validation!
    const supportOrTower = level.slots.find(
      (s) => s.category === 'support' || s.category === 'tower',
    );
    assert.ok(supportOrTower);
    const removed = removeBridgePart(state, supportOrTower.id);
    assert.equal(removed.removed, true);
    const afterRemove = validateBridgeConstruction(removed.state);
    assert.equal(afterRemove.readyToBuild, false);
    assert.equal(afterRemove.stable, false);

    // 9. Marking bridge built succeeds on complete state
    const builtRes = markBridgeBuilt(state);
    assert.equal(builtRes.built, true);
    state = builtRes.state;

    // 10. Drawbridge challenge requires lowering the drawbridge before train can cross!
    if (level.hasDrawbridge) {
      assert.equal(validateBridgeConstruction(state).drawbridgeReady, false);
      state = setDrawbridgeLowered(state, true);
      assert.equal(validateBridgeConstruction(state).drawbridgeReady, true);
    } else {
      assert.equal(validateBridgeConstruction(state).drawbridgeReady, true);
    }

    // 11. Continuous railway path across approach + bridge gap + destination must sample cleanly
    const steps = buildBridgePathSteps(level);
    assert.equal(steps[0].x, level.start.x);
    assert.equal(steps[0].z, level.start.z);
    assert.equal(steps[steps.length - 1].x, level.end.x);
    assert.equal(steps[steps.length - 1].z, level.end.z);
    assert.equal(steps.length, 2 + level.approachCells.length + level.gapCells.length);

    const pathData = buildRailwayPath(steps, level.gridSize);
    assert.ok(pathData.totalLength > 8, `${level.id} spline path should span the full railway`);
    const mid = sampleRailwayAtDistance(pathData, pathData.totalLength * 0.5);
    assert.ok(Number.isFinite(mid.x) && Number.isFinite(mid.z) && Number.isFinite(mid.yaw));
  }
});

test('bridge design switcher respects allowedDesigns and rewards calculate deterministically', () => {
  const b1 = BRIDGE_LEVELS[0];
  let st = createInitialBridgeState(b1);
  assert.equal(st.selectedDesign, 'wooden');
  st = selectBridgeDesign(st, 'rainbow');
  assert.equal(st.selectedDesign, 'rainbow');
  st = selectBridgeDesign(st, 'drawbridge'); // not allowed on b1
  assert.equal(st.selectedDesign, 'rainbow');

  assert.equal(calculateBridgeRewards(b1, 0, 0).stars, 3);
  assert.equal(calculateBridgeRewards(b1, 2, 1).stars, 2);
  assert.equal(calculateBridgeRewards(b1, 4, 2).stars, 1);
});
