export type Direction = 'NORTH' | 'EAST' | 'SOUTH' | 'WEST';

export type PlaceableTrackType = 'straight' | 'curve' | 'bridge' | 'tunnel';

export type CellTrackType = PlaceableTrackType | 'start' | 'end';

export type TerrainType = 'grass' | 'river' | 'mountain';

export type WorldId = 'countryside' | 'river' | 'mountain' | 'forest';

export type RotationStep = 0 | 90 | 180 | 270;

export interface GridCoord {
  x: number;
  z: number;
}

export interface TrackPieceInstance {
  type: CellTrackType;
  rotation: RotationStep;
  fixed: boolean;
}

export interface GridCellData {
  x: number;
  z: number;
  terrain: TerrainType;
  piece: TrackPieceInstance | null;
  /** Whether a player is allowed to build on this cell (false for scenic-only cells if restricted, or true for all open non-fixed cells) */
  buildable: boolean;
}

export interface SolutionStep {
  x: number;
  z: number;
  type: PlaceableTrackType;
  rotation: RotationStep;
}

export interface LevelDefinition {
  id: number;
  world: WorldId;
  worldIndex: number; // 1..4
  levelInWorld: number;
  title: string;
  instruction: string;
  gridSize: 6 | 7;
  start: { x: number; z: number; exitDir: Direction };
  end: { x: number; z: number; entryDir: Direction };
  /** Terrain overrides (default is 'grass') */
  terrain: Array<{ x: number; z: number; type: TerrainType }>;
  /** Pre-placed fixed track sections (in addition to start & end stations) */
  fixedTracks: Array<{ x: number; z: number; type: PlaceableTrackType; rotation: RotationStep }>;
  /** Exact missing pieces that solve the puzzle */
  solution: SolutionStep[];
  /** Inventory given to the player (matches solution pieces) */
  inventory: Record<PlaceableTrackType, number>;
  /** Optional scenic river/mountain extensions outside the track path */
  scenicFeatures?: Array<{ x: number; z: number; type: TerrainType }>;
  /** Seed for deterministic tree/house/animal placement */
  decorSeed: number;
}

export interface WorldThemeMeta {
  id: WorldId;
  index: number;
  name: string;
  subtitle: string;
  levelRange: [number, number];
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  groundColor: string;
  accentColor: string;
  badgeBg: string;
  badgeText: string;
}

export const WORLD_THEMES: Record<WorldId, WorldThemeMeta> = {
  countryside: {
    id: 'countryside',
    index: 1,
    name: 'Happy Countryside',
    subtitle: 'Sunny meadows, flowers & cozy villages',
    levelRange: [1, 12],
    skyTop: '#56b4f5',
    skyHorizon: '#d6f0ff',
    fogColor: '#cceaff',
    groundColor: '#76c453',
    accentColor: '#22a052',
    badgeBg: '#e4f7e8',
    badgeText: '#166534',
  },
  river: {
    id: 'river',
    index: 2,
    name: 'River Adventure',
    subtitle: 'Sparkling rivers, wooden bridges & happy ducks',
    levelRange: [13, 25],
    skyTop: '#48a8f0',
    skyHorizon: '#cceeff',
    fogColor: '#c4e8fb',
    groundColor: '#67be5a',
    accentColor: '#0284c7',
    badgeBg: '#e0f2fe',
    badgeText: '#075985',
  },
  mountain: {
    id: 'mountain',
    index: 3,
    name: 'Mountain Express',
    subtitle: 'Alpine pines, stone tunnels & snowy peaks',
    levelRange: [26, 38],
    skyTop: '#6498e8',
    skyHorizon: '#e1ecff',
    fogColor: '#d9e7fa',
    groundColor: '#71ad63',
    accentColor: '#c2410c',
    badgeBg: '#ffedd5',
    badgeText: '#9a3412',
  },
  forest: {
    id: 'forest',
    index: 4,
    name: 'Magical Forest',
    subtitle: 'Glowing blossoms, butterflies & enchanted rails',
    levelRange: [39, 50],
    skyTop: '#6d7de6',
    skyHorizon: '#dfd8ff',
    fogColor: '#d7d1f7',
    groundColor: '#4fa876',
    accentColor: '#7c3aed',
    badgeBg: '#f3e8ff',
    badgeText: '#5b21b6',
  },
};

export const WORLD_LIST: WorldThemeMeta[] = [
  WORLD_THEMES.countryside,
  WORLD_THEMES.river,
  WORLD_THEMES.mountain,
  WORLD_THEMES.forest,
];

export const TRACK_TYPE_META: Record<
  PlaceableTrackType,
  {
    name: string;
    shortName: string;
    description: string;
    requiredTerrain: TerrainType;
    color: string;
  }
> = {
  straight: {
    name: 'Straight Track',
    shortName: 'Straight',
    description: 'Connects two opposite sides',
    requiredTerrain: 'grass',
    color: '#d97706',
  },
  curve: {
    name: 'Curved Track',
    shortName: 'Curve',
    description: 'Turns smoothly around corners',
    requiredTerrain: 'grass',
    color: '#2563eb',
  },
  bridge: {
    name: 'River Bridge',
    shortName: 'Bridge',
    description: 'Crosses sparkling rivers',
    requiredTerrain: 'river',
    color: '#dc2626',
  },
  tunnel: {
    name: 'Mountain Tunnel',
    shortName: 'Tunnel',
    description: 'Goes right through mountains',
    requiredTerrain: 'mountain',
    color: '#6b7280',
  },
};

export type CameraMode = 'angled' | 'top' | 'follow';
export type GraphicsQuality = 'low' | 'medium' | 'high';
