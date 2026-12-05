import type { Direction, RotationStep, WorldId } from './trackTypes';

export type BridgeDesignType =
  | 'wooden'
  | 'stone'
  | 'suspension'
  | 'steel'
  | 'rainbow'
  | 'drawbridge';

export type BridgePartType =
  | 'wooden_plank'
  | 'stone_block'
  | 'metal_beam'
  | 'bridge_pillar'
  | 'support_column'
  | 'suspension_cable'
  | 'bridge_tower'
  | 'bridge_rail'
  | 'bridge_railing'
  | 'rainbow_span'
  | 'drawbridge_leaf'
  | 'curved_bridge_deck'
  | 'curved_bridge_rail';

export type BridgeSlotCategory = 'support' | 'tower' | 'deck' | 'cable' | 'railing' | 'rail';

export interface BridgeSnapSlot {
  id: string;
  /** Grid coordinate of the gap cell this slot belongs to */
  gridX: number;
  gridZ: number;
  /** Offset relative to cell center in local bridge coordinates */
  offsetY: number;
  offsetZ: number;
  category: BridgeSlotCategory;
  /** Allowed part types that fit cleanly in this snap slot */
  acceptedParts: BridgePartType[];
  /** Required orientation (0 = East-West, 90 = North-South). Undefined means rotation-invariant (pillars/towers) */
  requiredRotation?: RotationStep;
  label: string;
}

export interface BridgeLevelDefinition {
  id: string; // e.g. 'bridge_1' .. 'bridge_7'
  order: number; // 1..7
  title: string;
  subtitle: string;
  instruction: string;
  world: WorldId;
  gapKind: 'small_river' | 'wide_river' | 'deep_valley' | 'mountain_gorge' | 'magical_river' | 'canal';
  recommendedDesign: BridgeDesignType;
  allowedDesigns: BridgeDesignType[];
  gridSize: 6 | 7;
  start: { x: number; z: number; exitDir: Direction };
  end: { x: number; z: number; entryDir: Direction };
  /** Fixed approach railway cells leading up to & away from the bridge gap */
  approachCells: Array<{ x: number; z: number; type: 'straight' | 'curve'; rotation: RotationStep }>;
  /** Ordered grid cells spanned by the bridge gap */
  gapCells: Array<{ x: number; z: number }>;
  /** Bridge orientation along the gap: 0 = East-West, 90 = North-South */
  bridgeRotation: RotationStep;
  /** All interactive snap-to-position construction slots for this bridge */
  slots: BridgeSnapSlot[];
  /** Available bridge parts inventory */
  inventory: Partial<Record<BridgePartType, number>>;
  /** Whether this challenge features a movable drawbridge that must be lowered before the train passes */
  hasDrawbridge?: boolean;
  decorSeed: number;
}

export interface BridgeDesignMeta {
  id: BridgeDesignType;
  name: string;
  shortName: string;
  tagline: string;
  accentColor: string;
  deckColor: string;
  supportColor: string;
  trimColor: string;
}

export const BRIDGE_DESIGNS: Record<BridgeDesignType, BridgeDesignMeta> = {
  wooden: {
    id: 'wooden',
    name: 'Wooden Bridge',
    shortName: 'Wooden',
    tagline: 'Cozy timber planks with sturdy log supports!',
    accentColor: '#b45309',
    deckColor: '#c28549',
    supportColor: '#8d572a',
    trimColor: '#e6b87d',
  },
  stone: {
    id: 'stone',
    name: 'Stone Bridge',
    shortName: 'Stone',
    tagline: 'Strong arched cobblestone bridge for deep valleys!',
    accentColor: '#64748b',
    deckColor: '#94a3b8',
    supportColor: '#768396',
    trimColor: '#cbd5e1',
  },
  suspension: {
    id: 'suspension',
    name: 'Suspension Bridge',
    shortName: 'Suspension',
    tagline: 'Tall scarlet towers with graceful hanging cables!',
    accentColor: '#dc2626',
    deckColor: '#64748b',
    supportColor: '#e03131',
    trimColor: '#ffd43b',
  },
  steel: {
    id: 'steel',
    name: 'Railway Steel Bridge',
    shortName: 'Steel',
    tagline: 'Mighty blue truss girders for mountain crossings!',
    accentColor: '#1d4ed8',
    deckColor: '#3b82f6',
    supportColor: '#1e40af',
    trimColor: '#fbbf24',
  },
  rainbow: {
    id: 'rainbow',
    name: 'Rainbow Bridge',
    shortName: 'Rainbow',
    tagline: 'Magical glowing rainbow bridge full of sparkles!',
    accentColor: '#9333ea',
    deckColor: '#ff6b9d',
    supportColor: '#f59f00',
    trimColor: '#ffd43b',
  },
  drawbridge: {
    id: 'drawbridge',
    name: 'Drawbridge',
    shortName: 'Drawbridge',
    tagline: 'Movable lift bridge that opens for boats and lowers for trains!',
    accentColor: '#ea580c',
    deckColor: '#d97706',
    supportColor: '#c92a2a',
    trimColor: '#ffe066',
  },
};

export const BRIDGE_DESIGN_LIST: BridgeDesignMeta[] = [
  BRIDGE_DESIGNS.wooden,
  BRIDGE_DESIGNS.stone,
  BRIDGE_DESIGNS.suspension,
  BRIDGE_DESIGNS.steel,
  BRIDGE_DESIGNS.rainbow,
  BRIDGE_DESIGNS.drawbridge,
];

export interface BridgePartMeta {
  id: BridgePartType;
  name: string;
  shortName: string;
  category: BridgeSlotCategory;
  rotatable: boolean;
  color: string;
  hintWord: string;
}

export const BRIDGE_PARTS_META: Record<BridgePartType, BridgePartMeta> = {
  bridge_pillar: {
    id: 'bridge_pillar',
    name: 'Bridge Pillar',
    shortName: 'Pillar',
    category: 'support',
    rotatable: false,
    color: '#9a6b3f',
    hintWord: 'support pillar',
  },
  support_column: {
    id: 'support_column',
    name: 'Support Column',
    shortName: 'Column',
    category: 'support',
    rotatable: false,
    color: '#64748b',
    hintWord: 'support column',
  },
  bridge_tower: {
    id: 'bridge_tower',
    name: 'Bridge Tower',
    shortName: 'Tower',
    category: 'tower',
    rotatable: false,
    color: '#dc2626',
    hintWord: 'bridge tower',
  },
  wooden_plank: {
    id: 'wooden_plank',
    name: 'Wooden Planks',
    shortName: 'Planks',
    category: 'deck',
    rotatable: true,
    color: '#c28549',
    hintWord: 'wooden planks',
  },
  stone_block: {
    id: 'stone_block',
    name: 'Stone Arch Block',
    shortName: 'Stone Arch',
    category: 'deck',
    rotatable: true,
    color: '#8c99ab',
    hintWord: 'stone arch',
  },
  metal_beam: {
    id: 'metal_beam',
    name: 'Metal Truss Beam',
    shortName: 'Steel Beam',
    category: 'deck',
    rotatable: true,
    color: '#2563eb',
    hintWord: 'metal beam',
  },
  rainbow_span: {
    id: 'rainbow_span',
    name: 'Rainbow Span',
    shortName: 'Rainbow',
    category: 'deck',
    rotatable: true,
    color: '#a855f7',
    hintWord: 'rainbow span',
  },
  drawbridge_leaf: {
    id: 'drawbridge_leaf',
    name: 'Drawbridge Deck',
    shortName: 'Lift Deck',
    category: 'deck',
    rotatable: true,
    color: '#ea580c',
    hintWord: 'drawbridge deck',
  },
  suspension_cable: {
    id: 'suspension_cable',
    name: 'Suspension Cable',
    shortName: 'Cable',
    category: 'cable',
    rotatable: true,
    color: '#eab308',
    hintWord: 'suspension cable',
  },
  bridge_railing: {
    id: 'bridge_railing',
    name: 'Bridge Railings',
    shortName: 'Railings',
    category: 'railing',
    rotatable: true,
    color: '#d97706',
    hintWord: 'bridge railings',
  },
  bridge_rail: {
    id: 'bridge_rail',
    name: 'Railway Track',
    shortName: 'Rail Track',
    category: 'rail',
    rotatable: true,
    color: '#475569',
    hintWord: 'railway track',
  },
  curved_bridge_deck: {
    id: 'curved_bridge_deck',
    name: 'Curved Bridge Turn',
    shortName: 'Bridge Turn',
    category: 'deck',
    rotatable: true,
    color: '#d97706',
    hintWord: 'curved bridge turn',
  },
  curved_bridge_rail: {
    id: 'curved_bridge_rail',
    name: 'Curved Bridge Rail',
    shortName: 'Curved Rail',
    category: 'rail',
    rotatable: true,
    color: '#334155',
    hintWord: 'curved bridge track',
  },
};

function makeSlotsForChallenge(
  gapCells: Array<{ x: number; z: number }>,
  rot: RotationStep,
  config: {
    supportPart?: BridgePartType;
    towerIndices?: number[];
    deckPart: BridgePartType;
    includeCables?: boolean;
    includeRailings?: boolean;
  },
): BridgeSnapSlot[] {
  const slots: BridgeSnapSlot[] = [];

  gapCells.forEach((cell, idx) => {
    // 1. Supports / Pillars / Columns beneath gap
    if (config.supportPart) {
      slots.push({
        id: `support_${idx}`,
        gridX: cell.x,
        gridZ: cell.z,
        offsetY: -0.35,
        offsetZ: 0,
        category: 'support',
        acceptedParts: [config.supportPart],
        label: `Support ${idx + 1}`,
      });
    }

    // 2. Suspension / Drawbridge Towers
    if (config.towerIndices?.includes(idx)) {
      slots.push({
        id: `tower_${idx}`,
        gridX: cell.x,
        gridZ: cell.z,
        offsetY: 0.75,
        offsetZ: 0,
        category: 'tower',
        acceptedParts: ['bridge_tower'],
        label: `Bridge Tower ${idx + 1}`,
      });
    }

    // 3. Primary Bridge Deck / Span
    slots.push({
      id: `deck_${idx}`,
      gridX: cell.x,
      gridZ: cell.z,
      offsetY: 0.04,
      offsetZ: 0,
      category: 'deck',
      acceptedParts: [config.deckPart],
      requiredRotation: rot,
      label: `Bridge Span ${idx + 1}`,
    });

    // 4. Optional Suspension Cables or Safety Railings
    if (config.includeCables) {
      slots.push({
        id: `cable_${idx}`,
        gridX: cell.x,
        gridZ: cell.z,
        offsetY: 0.92,
        offsetZ: 0,
        category: 'cable',
        acceptedParts: ['suspension_cable'],
        requiredRotation: rot,
        label: `Suspension Cable ${idx + 1}`,
      });
    }

    if (config.includeRailings) {
      slots.push({
        id: `railing_${idx}`,
        gridX: cell.x,
        gridZ: cell.z,
        offsetY: 0.34,
        offsetZ: 0,
        category: 'railing',
        acceptedParts: ['bridge_railing'],
        requiredRotation: rot,
        label: `Safety Railing ${idx + 1}`,
      });
    }

    // 5. Railway Track on top of the bridge
    slots.push({
      id: `rail_${idx}`,
      gridX: cell.x,
      gridZ: cell.z,
      offsetY: 0.14,
      offsetZ: 0,
      category: 'rail',
      acceptedParts: ['bridge_rail'],
      requiredRotation: rot,
      label: `Bridge Track ${idx + 1}`,
    });
  });

  return slots;
}

function tallyInventory(slots: BridgeSnapSlot[]): Partial<Record<BridgePartType, number>> {
  const inv: Partial<Record<BridgePartType, number>> = {};
  for (const s of slots) {
    const p = s.acceptedParts[0];
    inv[p] = (inv[p] ?? 0) + 1;
  }
  return inv;
}

const b1Slots = makeSlotsForChallenge(
  [
    { x: 2, z: 3 },
    { x: 3, z: 3 },
  ],
  0,
  { supportPart: 'bridge_pillar', deckPart: 'wooden_plank' },
);

const b2Slots = makeSlotsForChallenge(
  [
    { x: 2, z: 3 },
    { x: 3, z: 3 },
    { x: 4, z: 3 },
  ],
  0,
  { supportPart: 'bridge_pillar', deckPart: 'wooden_plank', includeRailings: true },
);

const b3Slots = makeSlotsForChallenge(
  [
    { x: 2, z: 3 },
    { x: 3, z: 3 },
    { x: 4, z: 3 },
  ],
  0,
  { supportPart: 'support_column', deckPart: 'stone_block', includeRailings: true },
);

const b4Slots = makeSlotsForChallenge(
  [
    { x: 2, z: 3 },
    { x: 3, z: 3 },
    { x: 4, z: 3 },
  ],
  0,
  { supportPart: 'support_column', deckPart: 'metal_beam' },
);

const b5Slots = makeSlotsForChallenge(
  [
    { x: 2, z: 3 },
    { x: 3, z: 3 },
    { x: 4, z: 3 },
  ],
  0,
  {
    supportPart: 'support_column',
    towerIndices: [0, 2],
    deckPart: 'metal_beam',
    includeCables: true,
  },
);

const b6Slots = makeSlotsForChallenge(
  [
    { x: 2, z: 3 },
    { x: 3, z: 3 },
    { x: 4, z: 3 },
  ],
  0,
  { supportPart: 'bridge_pillar', deckPart: 'rainbow_span', includeRailings: true },
);

const b7Slots = makeSlotsForChallenge(
  [
    { x: 2, z: 3 },
    { x: 3, z: 3 },
  ],
  0,
  {
    towerIndices: [0, 1],
    deckPart: 'drawbridge_leaf',
  },
);

interface CustomBridgeCellSpec {
  x: number;
  z: number;
  rot: RotationStep;
  supportPart?: BridgePartType;
  deckPart: BridgePartType;
  railPart: 'bridge_rail' | 'curved_bridge_rail';
}

function makeCustomRouteSlots(cells: CustomBridgeCellSpec[]): BridgeSnapSlot[] {
  const slots: BridgeSnapSlot[] = [];
  cells.forEach((cell, idx) => {
    if (cell.supportPart) {
      slots.push({
        id: `support_${idx}`,
        gridX: cell.x,
        gridZ: cell.z,
        offsetY: -0.35,
        offsetZ: 0,
        category: 'support',
        acceptedParts: [cell.supportPart],
        label: `Support ${idx + 1}`,
      });
    }
    slots.push({
      id: `deck_${idx}`,
      gridX: cell.x,
      gridZ: cell.z,
      offsetY: 0.04,
      offsetZ: 0,
      category: 'deck',
      acceptedParts: [cell.deckPart],
      requiredRotation: cell.rot,
      label: cell.deckPart === 'curved_bridge_deck' ? `Curved Span ${idx + 1}` : `Bridge Span ${idx + 1}`,
    });
    slots.push({
      id: `rail_${idx}`,
      gridX: cell.x,
      gridZ: cell.z,
      offsetY: 0.14,
      offsetZ: 0,
      category: 'rail',
      acceptedParts: [cell.railPart],
      requiredRotation: cell.rot,
      label: cell.railPart === 'curved_bridge_rail' ? `Curved Track ${idx + 1}` : `Bridge Track ${idx + 1}`,
    });
  });
  return slots;
}

const b8Slots = makeCustomRouteSlots([
  { x: 2, z: 1, rot: 0, supportPart: 'bridge_pillar', deckPart: 'wooden_plank', railPart: 'bridge_rail' },
  { x: 3, z: 1, rot: 180, supportPart: 'bridge_pillar', deckPart: 'curved_bridge_deck', railPart: 'curved_bridge_rail' },
  { x: 3, z: 2, rot: 90, supportPart: 'bridge_pillar', deckPart: 'wooden_plank', railPart: 'bridge_rail' },
]);

const b9Slots = makeCustomRouteSlots([
  { x: 2, z: 1, rot: 0, supportPart: 'support_column', deckPart: 'metal_beam', railPart: 'bridge_rail' },
  { x: 3, z: 1, rot: 180, supportPart: 'support_column', deckPart: 'curved_bridge_deck', railPart: 'curved_bridge_rail' },
  { x: 3, z: 2, rot: 90, supportPart: 'support_column', deckPart: 'metal_beam', railPart: 'bridge_rail' },
  { x: 3, z: 3, rot: 0, supportPart: 'support_column', deckPart: 'curved_bridge_deck', railPart: 'curved_bridge_rail' },
  { x: 4, z: 3, rot: 0, supportPart: 'support_column', deckPart: 'metal_beam', railPart: 'bridge_rail' },
]);

const b10Slots = makeCustomRouteSlots([
  { x: 1, z: 3, rot: 90, supportPart: 'bridge_pillar', deckPart: 'curved_bridge_deck', railPart: 'curved_bridge_rail' },
  { x: 2, z: 3, rot: 0, supportPart: 'bridge_pillar', deckPart: 'rainbow_span', railPart: 'bridge_rail' },
  { x: 3, z: 3, rot: 0, supportPart: 'bridge_pillar', deckPart: 'rainbow_span', railPart: 'bridge_rail' },
  { x: 4, z: 3, rot: 270, supportPart: 'bridge_pillar', deckPart: 'curved_bridge_deck', railPart: 'curved_bridge_rail' },
]);

/**
 * 10 Progressive Interactive Bridge Builder Challenges (Straight + Turning Curved Bridges)!
 */
export const BRIDGE_LEVELS: BridgeLevelDefinition[] = [
  {
    id: 'bridge_1',
    order: 1,
    title: 'Small River',
    subtitle: 'Build a simple Wooden Bridge with planks and supports!',
    instruction: 'Snap the Wooden Pillars, Planks, and Railway Tracks onto the river gap, then press Build Bridge!',
    world: 'countryside',
    gapKind: 'small_river',
    recommendedDesign: 'wooden',
    allowedDesigns: ['wooden', 'stone', 'rainbow'],
    gridSize: 6,
    start: { x: 0, z: 3, exitDir: 'EAST' },
    end: { x: 5, z: 3, entryDir: 'WEST' },
    approachCells: [
      { x: 1, z: 3, type: 'straight', rotation: 0 },
      { x: 4, z: 3, type: 'straight', rotation: 0 },
    ],
    gapCells: [
      { x: 2, z: 3 },
      { x: 3, z: 3 },
    ],
    bridgeRotation: 0,
    slots: b1Slots,
    inventory: tallyInventory(b1Slots),
    decorSeed: 501,
  },
  {
    id: 'bridge_2',
    order: 2,
    title: 'Wide River',
    subtitle: 'Span a wide sparkling river with sturdy supports and railings!',
    instruction: 'Place Pillars, Wooden Planks, Safety Railings, and Tracks across all 3 river spans!',
    world: 'river',
    gapKind: 'wide_river',
    recommendedDesign: 'wooden',
    allowedDesigns: ['wooden', 'steel', 'stone'],
    gridSize: 7,
    start: { x: 0, z: 3, exitDir: 'EAST' },
    end: { x: 6, z: 3, entryDir: 'WEST' },
    approachCells: [
      { x: 1, z: 3, type: 'straight', rotation: 0 },
      { x: 5, z: 3, type: 'straight', rotation: 0 },
    ],
    gapCells: [
      { x: 2, z: 3 },
      { x: 3, z: 3 },
      { x: 4, z: 3 },
    ],
    bridgeRotation: 0,
    slots: b2Slots,
    inventory: tallyInventory(b2Slots),
    decorSeed: 502,
  },
  {
    id: 'bridge_3',
    order: 3,
    title: 'Deep Valley',
    subtitle: 'Construct a mighty arched Stone Bridge across a rocky canyon!',
    instruction: 'Build strong Support Columns, Stone Arches, Railings, and Railway Tracks over the deep valley!',
    world: 'mountain',
    gapKind: 'deep_valley',
    recommendedDesign: 'stone',
    allowedDesigns: ['stone', 'steel', 'wooden'],
    gridSize: 7,
    start: { x: 0, z: 3, exitDir: 'EAST' },
    end: { x: 6, z: 3, entryDir: 'WEST' },
    approachCells: [
      { x: 1, z: 3, type: 'straight', rotation: 0 },
      { x: 5, z: 3, type: 'straight', rotation: 0 },
    ],
    gapCells: [
      { x: 2, z: 3 },
      { x: 3, z: 3 },
      { x: 4, z: 3 },
    ],
    bridgeRotation: 0,
    slots: b3Slots,
    inventory: tallyInventory(b3Slots),
    decorSeed: 503,
  },
  {
    id: 'bridge_4',
    order: 4,
    title: 'Mountain Crossing',
    subtitle: 'Assemble a Railway Steel Bridge over the icy alpine gorge!',
    instruction: 'Place the Support Columns, Steel Truss Beams, and Railway Tracks, then press Build Bridge!',
    world: 'snowy',
    gapKind: 'mountain_gorge',
    recommendedDesign: 'steel',
    allowedDesigns: ['steel', 'stone', 'suspension'],
    gridSize: 7,
    start: { x: 0, z: 3, exitDir: 'EAST' },
    end: { x: 6, z: 3, entryDir: 'WEST' },
    approachCells: [
      { x: 1, z: 3, type: 'straight', rotation: 0 },
      { x: 5, z: 3, type: 'straight', rotation: 0 },
    ],
    gapCells: [
      { x: 2, z: 3 },
      { x: 3, z: 3 },
      { x: 4, z: 3 },
    ],
    bridgeRotation: 0,
    slots: b4Slots,
    inventory: tallyInventory(b4Slots),
    decorSeed: 504,
  },
  {
    id: 'bridge_5',
    order: 5,
    title: 'Suspension Challenge',
    subtitle: 'Raise twin red towers and string glowing suspension cables!',
    instruction: 'Connect Support Columns, Bridge Towers, Metal Beams, Cables, and Railway Tracks!',
    world: 'river',
    gapKind: 'wide_river',
    recommendedDesign: 'suspension',
    allowedDesigns: ['suspension', 'steel'],
    gridSize: 7,
    start: { x: 0, z: 3, exitDir: 'EAST' },
    end: { x: 6, z: 3, entryDir: 'WEST' },
    approachCells: [
      { x: 1, z: 3, type: 'straight', rotation: 0 },
      { x: 5, z: 3, type: 'straight', rotation: 0 },
    ],
    gapCells: [
      { x: 2, z: 3 },
      { x: 3, z: 3 },
      { x: 4, z: 3 },
    ],
    bridgeRotation: 0,
    slots: b5Slots,
    inventory: tallyInventory(b5Slots),
    decorSeed: 505,
  },
  {
    id: 'bridge_6',
    order: 6,
    title: 'Magical River',
    subtitle: 'Create a shimmering Rainbow Bridge across the enchanted waters!',
    instruction: 'Place Star Pillars, Rainbow Spans, Railings, and Railway Tracks to light up the bridge!',
    world: 'forest',
    gapKind: 'magical_river',
    recommendedDesign: 'rainbow',
    allowedDesigns: ['rainbow', 'wooden', 'suspension'],
    gridSize: 7,
    start: { x: 0, z: 3, exitDir: 'EAST' },
    end: { x: 6, z: 3, entryDir: 'WEST' },
    approachCells: [
      { x: 1, z: 3, type: 'straight', rotation: 0 },
      { x: 5, z: 3, type: 'straight', rotation: 0 },
    ],
    gapCells: [
      { x: 2, z: 3 },
      { x: 3, z: 3 },
      { x: 4, z: 3 },
    ],
    bridgeRotation: 0,
    slots: b6Slots,
    inventory: tallyInventory(b6Slots),
    decorSeed: 506,
  },
  {
    id: 'bridge_7',
    order: 7,
    title: 'Drawbridge Puzzle',
    subtitle: 'Build a movable Drawbridge and lower it so the train can cross!',
    instruction: 'Assemble the Drawbridge Towers, Lift Decks, and Tracks — then press Build & Lower Drawbridge!',
    world: 'river',
    gapKind: 'canal',
    recommendedDesign: 'drawbridge',
    allowedDesigns: ['drawbridge'],
    gridSize: 6,
    start: { x: 0, z: 3, exitDir: 'EAST' },
    end: { x: 5, z: 3, entryDir: 'WEST' },
    approachCells: [
      { x: 1, z: 3, type: 'straight', rotation: 0 },
      { x: 4, z: 3, type: 'straight', rotation: 0 },
    ],
    gapCells: [
      { x: 2, z: 3 },
      { x: 3, z: 3 },
    ],
    bridgeRotation: 0,
    slots: b7Slots,
    inventory: tallyInventory(b7Slots),
    hasDrawbridge: true,
    decorSeed: 507,
  },
  {
    id: 'bridge_8',
    order: 8,
    title: 'Curved River Bend',
    subtitle: 'Build a turning 90° L-shaped bridge around a bending river!',
    instruction: 'Rotate and snap the Curved Bridge Turn & Curved Rail to bend across the river corner!',
    world: 'countryside',
    gapKind: 'wide_river',
    recommendedDesign: 'wooden',
    allowedDesigns: ['wooden', 'stone', 'rainbow'],
    gridSize: 6,
    start: { x: 0, z: 1, exitDir: 'EAST' },
    end: { x: 3, z: 4, entryDir: 'NORTH' },
    approachCells: [
      { x: 1, z: 1, type: 'straight', rotation: 0 },
      { x: 3, z: 3, type: 'straight', rotation: 90 },
    ],
    gapCells: [
      { x: 2, z: 1 },
      { x: 3, z: 1 },
      { x: 3, z: 2 },
    ],
    bridgeRotation: 0,
    slots: b8Slots,
    inventory: tallyInventory(b8Slots),
    decorSeed: 508,
  },
  {
    id: 'bridge_9',
    order: 9,
    title: 'S-Turn Canyon Bridge',
    subtitle: 'Weave a mighty steel S-curve viaduct across a winding mountain gorge!',
    instruction: 'Use two Curved Bridge Turns and Steel Beams to zigzag safely over the canyon!',
    world: 'mountain',
    gapKind: 'mountain_gorge',
    recommendedDesign: 'steel',
    allowedDesigns: ['steel', 'stone', 'wooden'],
    gridSize: 7,
    start: { x: 0, z: 1, exitDir: 'EAST' },
    end: { x: 6, z: 3, entryDir: 'WEST' },
    approachCells: [
      { x: 1, z: 1, type: 'straight', rotation: 0 },
      { x: 5, z: 3, type: 'straight', rotation: 0 },
    ],
    gapCells: [
      { x: 2, z: 1 },
      { x: 3, z: 1 },
      { x: 3, z: 2 },
      { x: 3, z: 3 },
      { x: 4, z: 3 },
    ],
    bridgeRotation: 0,
    slots: b9Slots,
    inventory: tallyInventory(b9Slots),
    decorSeed: 509,
  },
  {
    id: 'bridge_10',
    order: 10,
    title: 'Rainbow Lagoon Turn',
    subtitle: 'Arc a glowing curved Rainbow Bridge gracefully across an enchanted lagoon!',
    instruction: 'Connect two Curved Turns and Rainbow Spans to carry the train across the magical lagoon!',
    world: 'forest',
    gapKind: 'magical_river',
    recommendedDesign: 'rainbow',
    allowedDesigns: ['rainbow', 'wooden', 'stone'],
    gridSize: 7,
    start: { x: 1, z: 5, exitDir: 'NORTH' },
    end: { x: 4, z: 1, entryDir: 'SOUTH' },
    approachCells: [
      { x: 1, z: 4, type: 'straight', rotation: 90 },
      { x: 4, z: 2, type: 'straight', rotation: 90 },
    ],
    gapCells: [
      { x: 1, z: 3 },
      { x: 2, z: 3 },
      { x: 3, z: 3 },
      { x: 4, z: 3 },
    ],
    bridgeRotation: 0,
    slots: b10Slots,
    inventory: tallyInventory(b10Slots),
    decorSeed: 510,
  },
];

export function getBridgeLevelById(id: string): BridgeLevelDefinition {
  return BRIDGE_LEVELS.find((b) => b.id === id) ?? BRIDGE_LEVELS[0];
}
