import {
  BRIDGE_PARTS_META,
  type BridgeDesignType,
  type BridgeLevelDefinition,
  type BridgePartType,
  type BridgeSlotCategory,
  type BridgeSnapSlot,
} from '../data/bridgeTypes';
import type { Direction, RotationStep } from '../data/trackTypes';
import { normalizeRotation, rotatePieceCW } from './TrackConnections';
import type { PathCellStep } from './TrackValidator';

export interface PlacedBridgePart {
  slotId: string;
  partType: BridgePartType;
  rotation: RotationStep;
}

export interface BridgeBoardState {
  level: BridgeLevelDefinition;
  selectedDesign: BridgeDesignType;
  placedParts: Record<string, PlacedBridgePart>;
  inventory: Partial<Record<BridgePartType, number>>;
  /** True once the player presses "Build Bridge" on a valid assembled bridge */
  isBuilt: boolean;
  /** For drawbridge levels: starts open (false) until lowered by the player */
  drawbridgeLowered: boolean;
  mistakes: number;
  hintsUsed: number;
}

export interface BridgeValidationResult {
  readyToBuild: boolean;
  stable: boolean;
  connectedToBothSides: boolean;
  drawbridgeReady: boolean;
  placedCount: number;
  totalRequired: number;
  progressPercent: number;
  missingSlotIds: string[];
  misalignedSlotIds: string[];
  friendlyMessage: string;
}

export interface BridgeHintResult {
  slotId: string;
  partType: BridgePartType;
  rotation: RotationStep;
  message: string;
}

const CATEGORY_ORDER: BridgeSlotCategory[] = [
  'support',
  'tower',
  'deck',
  'cable',
  'railing',
  'rail',
];

/**
 * Checks whether a placed part's rotation aligns cleanly with a slot's required rotation.
 * Straight spans, cables, railings, and rails are symmetric every 180°,
 * whereas curved 90° bridge decks and curved rails have 4 distinct orientations (exact mod 360°).
 */
export function isBridgeRotationAligned(
  rotation: RotationStep,
  requiredRotation?: RotationStep,
  partType?: BridgePartType,
): boolean {
  if (requiredRotation === undefined) return true;
  if (partType === 'curved_bridge_deck' || partType === 'curved_bridge_rail') {
    return normalizeRotation(rotation) === normalizeRotation(requiredRotation);
  }
  return normalizeRotation(rotation) % 180 === normalizeRotation(requiredRotation) % 180;
}

export function createInitialBridgeState(level: BridgeLevelDefinition): BridgeBoardState {
  const inventory: Partial<Record<BridgePartType, number>> = {};
  for (const [k, v] of Object.entries(level.inventory)) {
    inventory[k as BridgePartType] = v ?? 0;
  }

  return {
    level,
    selectedDesign: level.recommendedDesign,
    placedParts: {},
    inventory,
    isBuilt: false,
    drawbridgeLowered: !level.hasDrawbridge,
    mistakes: 0,
    hintsUsed: 0,
  };
}

export function selectBridgeDesign(
  state: BridgeBoardState,
  design: BridgeDesignType,
): BridgeBoardState {
  if (!state.level.allowedDesigns.includes(design)) return state;
  return {
    ...state,
    selectedDesign: design,
  };
}

export function getSlotById(
  level: BridgeLevelDefinition,
  slotId: string,
): BridgeSnapSlot | undefined {
  return level.slots.find((s) => s.id === slotId);
}

export function canPlaceBridgePartOnSlot(
  state: BridgeBoardState,
  slotId: string,
  partType: BridgePartType,
): { valid: boolean; reason?: string } {
  if (state.isBuilt) {
    return { valid: false, reason: 'Your bridge is already built! Watch the train cross!' };
  }

  const slot = getSlotById(state.level, slotId);
  if (!slot) {
    return { valid: false, reason: 'Drop the bridge part onto a glowing construction spot!' };
  }

  const existing = state.placedParts[slotId];
  const available = state.inventory[partType] ?? 0;
  if (available <= 0 && existing?.partType !== partType) {
    return { valid: false, reason: `No ${BRIDGE_PARTS_META[partType].name} pieces left!` };
  }

  if (!slot.acceptedParts.includes(partType)) {
    const partMeta = BRIDGE_PARTS_META[partType];
    if (slot.category === 'support') {
      return { valid: false, reason: 'Place a Bridge Pillar or Support Column underneath first!' };
    }
    if (slot.category === 'tower') {
      return { valid: false, reason: 'This glowing tall spot is for a Bridge Tower!' };
    }
    if (slot.category === 'deck') {
      return { valid: false, reason: `This span needs a bridge deck piece — not ${partMeta.shortName}!` };
    }
    if (slot.category === 'cable') {
      return { valid: false, reason: 'Hook the Suspension Cable onto this upper spot!' };
    }
    if (slot.category === 'railing') {
      return { valid: false, reason: 'Snap the Safety Railings along the bridge edges!' };
    }
    if (slot.category === 'rail') {
      return { valid: false, reason: 'Place the Railway Track on top of the bridge!' };
    }
    return { valid: false, reason: 'That bridge part belongs in a different spot!' };
  }

  return { valid: true };
}

export function placeBridgePart(
  state: BridgeBoardState,
  slotId: string,
  partType: BridgePartType,
  rotation: RotationStep,
): { state: BridgeBoardState; placed: boolean; reason?: string } {
  const check = canPlaceBridgePartOnSlot(state, slotId, partType);
  if (!check.valid) {
    return {
      state: { ...state, mistakes: state.mistakes + 1 },
      placed: false,
      reason: check.reason,
    };
  }

  const slot = getSlotById(state.level, slotId)!;
  const nextInventory = { ...state.inventory };
  const nextPlaced = { ...state.placedParts };
  const existing = nextPlaced[slotId];

  if (existing) {
    nextInventory[existing.partType] = (nextInventory[existing.partType] ?? 0) + 1;
  }

  nextInventory[partType] = Math.max(0, (nextInventory[partType] ?? 0) - 1);

  // If the slot is rotation-invariant (pillars, towers), normalize to 0
  const finalRot: RotationStep =
    slot.requiredRotation === undefined ? 0 : normalizeRotation(rotation);

  nextPlaced[slotId] = {
    slotId,
    partType,
    rotation: finalRot,
  };

  return {
    state: {
      ...state,
      placedParts: nextPlaced,
      inventory: nextInventory,
    },
    placed: true,
  };
}

export function removeBridgePart(
  state: BridgeBoardState,
  slotId: string,
): { state: BridgeBoardState; removed: boolean } {
  if (state.isBuilt) return { state, removed: false };
  const existing = state.placedParts[slotId];
  if (!existing) return { state, removed: false };

  const nextPlaced = { ...state.placedParts };
  delete nextPlaced[slotId];

  const nextInventory = { ...state.inventory };
  nextInventory[existing.partType] = (nextInventory[existing.partType] ?? 0) + 1;

  return {
    state: {
      ...state,
      placedParts: nextPlaced,
      inventory: nextInventory,
    },
    removed: true,
  };
}

export function rotateBridgePart(
  state: BridgeBoardState,
  slotId: string,
): { state: BridgeBoardState; rotated: boolean } {
  if (state.isBuilt) return { state, rotated: false };
  const existing = state.placedParts[slotId];
  const slot = getSlotById(state.level, slotId);
  if (!existing || !slot || slot.requiredRotation === undefined) {
    return { state, rotated: false };
  }

  const nextPlaced = {
    ...state.placedParts,
    [slotId]: {
      ...existing,
      rotation: rotatePieceCW(existing.rotation),
    },
  };

  return {
    state: {
      ...state,
      placedParts: nextPlaced,
    },
    rotated: true,
  };
}

export function validateBridgeConstruction(state: BridgeBoardState): BridgeValidationResult {
  const { slots, hasDrawbridge } = state.level;
  const missingSlotIds: string[] = [];
  const misalignedSlotIds: string[] = [];

  const missingByCat: Record<BridgeSlotCategory, number> = {
    support: 0,
    tower: 0,
    deck: 0,
    cable: 0,
    railing: 0,
    rail: 0,
  };

  let placedCount = 0;

  for (const slot of slots) {
    const placed = state.placedParts[slot.id];
    if (!placed) {
      missingSlotIds.push(slot.id);
      missingByCat[slot.category] += 1;
      continue;
    }

    placedCount += 1;
    if (!isBridgeRotationAligned(placed.rotation, slot.requiredRotation, placed.partType)) {
      misalignedSlotIds.push(slot.id);
    }
  }

  const stable =
    missingByCat.support === 0 &&
    missingByCat.tower === 0 &&
    missingByCat.cable === 0;

  const connectedToBothSides =
    missingByCat.deck === 0 &&
    missingByCat.rail === 0 &&
    misalignedSlotIds.length === 0;

  const readyToBuild = missingSlotIds.length === 0 && misalignedSlotIds.length === 0;
  const drawbridgeReady = !hasDrawbridge || state.drawbridgeLowered;
  const progressPercent = slots.length > 0 ? Math.round((placedCount / slots.length) * 100) : 100;

  let friendlyMessage = 'Fantastic! Your bridge is ready!';

  if (missingByCat.support > 0) {
    friendlyMessage =
      missingByCat.support === 1
        ? 'One more support is needed!'
        : `Add ${missingByCat.support} more bridge supports underneath!`;
  } else if (missingByCat.tower > 0) {
    friendlyMessage =
      missingByCat.tower === 1
        ? 'One more Bridge Tower is needed!'
        : `Place ${missingByCat.tower} Bridge Towers to hold the bridge!`;
  } else if (missingByCat.deck > 0) {
    friendlyMessage =
      missingByCat.deck === 1
        ? 'One more bridge span is needed to connect both sides!'
        : `Connect ${missingByCat.deck} more bridge spans across the gap!`;
  } else if (missingByCat.cable > 0) {
    friendlyMessage =
      missingByCat.cable === 1
        ? 'Hook one more Suspension Cable to stabilize the bridge!'
        : `Attach ${missingByCat.cable} Suspension Cables to the towers!`;
  } else if (missingByCat.railing > 0) {
    friendlyMessage =
      missingByCat.railing === 1
        ? 'Add one more Safety Railing along the bridge!'
        : `Add ${missingByCat.railing} Safety Railings to keep the train safe!`;
  } else if (missingByCat.rail > 0) {
    friendlyMessage =
      missingByCat.rail === 1
        ? 'Place the last Railway Track on top of the bridge!'
        : `Lay ${missingByCat.rail} Railway Tracks across the bridge!`;
  } else if (misalignedSlotIds.length > 0) {
    friendlyMessage = 'Tap a glowing piece or press R to turn it so it lines up with the tracks!';
  } else if (hasDrawbridge && state.isBuilt && !state.drawbridgeLowered) {
    friendlyMessage = 'Great! Now press Lower Drawbridge so the train can cross!';
  }

  return {
    readyToBuild,
    stable,
    connectedToBothSides,
    drawbridgeReady,
    placedCount,
    totalRequired: slots.length,
    progressPercent,
    missingSlotIds,
    misalignedSlotIds,
    friendlyMessage,
  };
}

export function getBridgeHint(state: BridgeBoardState): BridgeHintResult | null {
  const { slots } = state.level;

  // First check missing slots in natural engineering order (support -> tower -> deck -> cable -> railing -> rail)
  for (const cat of CATEGORY_ORDER) {
    for (const slot of slots) {
      if (slot.category !== cat) continue;
      if (!state.placedParts[slot.id]) {
        const partType = slot.acceptedParts[0];
        const meta = BRIDGE_PARTS_META[partType];
        return {
          slotId: slot.id,
          partType,
          rotation: slot.requiredRotation ?? 0,
          message: `Try placing ${meta.name} in the glowing ${slot.label} spot!`,
        };
      }
    }
  }

  // Next check misaligned slots
  for (const slot of slots) {
    const placed = state.placedParts[slot.id];
    if (placed && !isBridgeRotationAligned(placed.rotation, slot.requiredRotation, placed.partType)) {
      return {
        slotId: slot.id,
        partType: placed.partType,
        rotation: slot.requiredRotation ?? 0,
        message: `Tap ${slot.label} to turn it so it lines up with the railway!`,
      };
    }
  }

  return null;
}

export function setDrawbridgeLowered(
  state: BridgeBoardState,
  lowered: boolean,
): BridgeBoardState {
  if (!state.level.hasDrawbridge) return state;
  return {
    ...state,
    drawbridgeLowered: lowered,
  };
}

export function markBridgeBuilt(state: BridgeBoardState): {
  state: BridgeBoardState;
  built: boolean;
  validation: BridgeValidationResult;
} {
  const validation = validateBridgeConstruction(state);
  if (!validation.readyToBuild) {
    return { state, built: false, validation };
  }
  return {
    state: {
      ...state,
      isBuilt: true,
    },
    built: true,
    validation,
  };
}

function stepDirBetween(a: { x: number; z: number }, b: { x: number; z: number }): Direction {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  if (dx === 1 && dz === 0) return 'EAST';
  if (dx === -1 && dz === 0) return 'WEST';
  if (dx === 0 && dz === 1) return 'SOUTH';
  if (dx === 0 && dz === -1) return 'NORTH';
  throw new Error(`Non-adjacent bridge railway step: (${a.x},${a.z}) -> (${b.x},${b.z})`);
}

/**
 * Builds the continuous ordered railway PathCellStep[] from the start station,
 * across the approach tracks, right over the constructed bridge spans, and into the destination station.
 * Uses the exact same PathCellStep interface consumed by PathFinder.ts!
 */
export function buildBridgePathSteps(level: BridgeLevelDefinition): PathCellStep[] {
  // Collect all cells on the route in geometric order from start -> end
  const allMid = [
    ...level.approachCells.map((c) => ({ x: c.x, z: c.z })),
    ...level.gapCells.map((c) => ({ x: c.x, z: c.z })),
  ];

  // Walk greedily from start along adjacent cells to end
  const ordered: Array<{ x: number; z: number }> = [{ x: level.start.x, z: level.start.z }];
  const remaining = new Map<string, { x: number; z: number }>();
  for (const c of allMid) {
    remaining.set(`${c.x},${c.z}`, c);
  }
  remaining.set(`${level.end.x},${level.end.z}`, { x: level.end.x, z: level.end.z });

  while (remaining.size > 0) {
    const cur = ordered[ordered.length - 1];
    let nextCell: { x: number; z: number } | undefined;
    for (const cand of remaining.values()) {
      if (Math.abs(cand.x - cur.x) + Math.abs(cand.z - cur.z) === 1) {
        nextCell = cand;
        break;
      }
    }
    if (!nextCell) break;
    ordered.push(nextCell);
    remaining.delete(`${nextCell.x},${nextCell.z}`);
  }

  const steps: PathCellStep[] = [];
  for (let i = 0; i < ordered.length; i++) {
    const cur = ordered[i];
    const enteredFrom = i > 0 ? stepDirBetween(cur, ordered[i - 1]) : null;
    const exitedTo = i < ordered.length - 1 ? stepDirBetween(cur, ordered[i + 1]) : null;
    steps.push({
      x: cur.x,
      z: cur.z,
      enteredFrom,
      exitedTo,
    });
  }

  return steps;
}

export function calculateBridgeRewards(
  level: BridgeLevelDefinition,
  mistakes: number,
  hintsUsed: number,
): { stars: 1 | 2 | 3; coins: number } {
  const penalty = mistakes * 0.5 + hintsUsed * 1.1;
  let stars: 1 | 2 | 3 = 3;
  if (penalty > 3) stars = 1;
  else if (penalty > 1.2) stars = 2;

  const coins = 20 + level.order * 5 + stars * 12;
  return { stars, coins };
}
