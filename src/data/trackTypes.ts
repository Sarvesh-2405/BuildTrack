export type Direction = 'NORTH' | 'EAST' | 'SOUTH' | 'WEST';

export type PlaceableTrackType = 'straight' | 'curve' | 'bridge' | 'tunnel';

export type CellTrackType = PlaceableTrackType | 'start' | 'end';

export type TerrainType = 'grass' | 'river' | 'mountain' | 'valley' | 'ice';

export type WorldId = 'countryside' | 'river' | 'mountain' | 'forest' | 'snowy';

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
  worldIndex: number; // 1..5
  levelInWorld: number;
  title: string;
  instruction: string;
  gridSize: 6 | 7;
  start: { x: number; z: number; exitDir: Direction };
  end: { x: number; z: number; entryDir: Direction };
  terrain: Array<{ x: number; z: number; type: TerrainType }>;
  fixedTracks: Array<{ x: number; z: number; type: PlaceableTrackType; rotation: RotationStep }>;
  solution: SolutionStep[];
  inventory: Record<PlaceableTrackType, number>;
  scenicFeatures?: Array<{ x: number; z: number; type: TerrainType }>;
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
    subtitle: 'Rolling green hills, windmills, rivers & cozy villages',
    levelRange: [1, 12],
    skyTop: '#4eaef5',
    skyHorizon: '#d4efff',
    fogColor: '#cdeaff',
    groundColor: '#6bbf4c',
    accentColor: '#22a052',
    badgeBg: '#e4f7e8',
    badgeText: '#166534',
  },
  river: {
    id: 'river',
    index: 2,
    name: 'River Adventure',
    subtitle: 'Winding rivers, waterfalls, lakes, boats & bridges',
    levelRange: [13, 25],
    skyTop: '#44a4f0',
    skyHorizon: '#cbeeff',
    fogColor: '#c3e7fa',
    groundColor: '#5eb855',
    accentColor: '#0284c7',
    badgeBg: '#e0f2fe',
    badgeText: '#075985',
  },
  mountain: {
    id: 'mountain',
    index: 3,
    name: 'Mountain Express',
    subtitle: 'Alpine pines, rocky ridges, stone tunnels & snowy peaks',
    levelRange: [26, 38],
    skyTop: '#5f94e8',
    skyHorizon: '#dfebff',
    fogColor: '#d7e5fa',
    groundColor: '#69a65d',
    accentColor: '#c2410c',
    badgeBg: '#ffedd5',
    badgeText: '#9a3412',
  },
  forest: {
    id: 'forest',
    index: 4,
    name: 'Magical Forest',
    subtitle: 'Glowing blossoms, butterflies, enchanted rivers & rainbow rails',
    levelRange: [39, 50],
    skyTop: '#6b7ae6',
    skyHorizon: '#ded7ff',
    fogColor: '#d5cff7',
    groundColor: '#48a171',
    accentColor: '#7c3aed',
    badgeBg: '#f3e8ff',
    badgeText: '#5b21b6',
  },
  snowy: {
    id: 'snowy',
    index: 5,
    name: 'Snowy Wonderland',
    subtitle: 'Snow-covered hills, frozen lakes, pine forests & cozy chalets',
    levelRange: [51, 60],
    skyTop: '#6cb2f2',
    skyHorizon: '#ebf6ff',
    fogColor: '#e4f2ff',
    groundColor: '#e9f4fc',
    accentColor: '#0369a1',
    badgeBg: '#e0f2fe',
    badgeText: '#0c4a6e',
  },
};

export const WORLD_LIST: WorldThemeMeta[] = [
  WORLD_THEMES.countryside,
  WORLD_THEMES.river,
  WORLD_THEMES.mountain,
  WORLD_THEMES.forest,
  WORLD_THEMES.snowy,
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
