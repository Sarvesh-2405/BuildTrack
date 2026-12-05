import type {
  Direction,
  LevelDefinition,
  PlaceableTrackType,
  RotationStep,
  SolutionStep,
  TerrainType,
  WorldId,
} from './trackTypes';
import { getPieceForDirections } from '../game/TrackConnections';

interface RawLevelBlueprint {
  id: number;
  world: WorldId;
  title: string;
  instruction: string;
  gridSize: 6 | 7;
  /** Ordered non-self-intersecting grid coordinates from start station to destination station */
  path: Array<[number, number]>;
  /** Indices along `path` (1..path.length-2) that are missing and must be placed by the player */
  missingIndices: number[];
  /** Indices along `path` (1..path.length-2) that have river terrain (must be straight segments) */
  riverIndices?: number[];
  /** Indices along `path` (1..path.length-2) that have mountain terrain (must be straight segments) */
  mountainIndices?: number[];
  /** Extra scenic river or mountain cells off-path so rivers flow naturally and peaks feel cohesive */
  extraTerrain?: Array<[number, number, TerrainType]>;
}

function stepDirection(from: [number, number], to: [number, number]): Direction {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  if (dx === 1 && dz === 0) return 'EAST';
  if (dx === -1 && dz === 0) return 'WEST';
  if (dx === 0 && dz === 1) return 'SOUTH';
  if (dx === 0 && dz === -1) return 'NORTH';
  throw new Error(`Non-adjacent path step from (${from[0]},${from[1]}) to (${to[0]},${to[1]})`);
}

function compileBlueprint(bp: RawLevelBlueprint, worldIndex: number, levelInWorld: number): LevelDefinition {
  const { path, gridSize } = bp;
  const riverSet = new Set(bp.riverIndices ?? []);
  const mountainSet = new Set(bp.mountainIndices ?? []);
  const missingSet = new Set(bp.missingIndices);

  const startCoord = path[0];
  const endCoord = path[path.length - 1];
  const startExitDir = stepDirection(path[0], path[1]);
  const endEntryDir = stepDirection(path[path.length - 1], path[path.length - 2]);

  const terrainMap = new Map<string, TerrainType>();
  const fixedTracks: Array<{ x: number; z: number; type: PlaceableTrackType; rotation: RotationStep }> = [];
  const solution: SolutionStep[] = [];
  const inventory: Record<PlaceableTrackType, number> = {
    straight: 0,
    curve: 0,
    bridge: 0,
    tunnel: 0,
  };

  for (let i = 1; i < path.length - 1; i++) {
    const [x, z] = path[i];
    const dirToPrev = stepDirection(path[i], path[i - 1]);
    const dirToNext = stepDirection(path[i], path[i + 1]);
    let cellTerrain: TerrainType = 'grass';
    if (riverSet.has(i)) cellTerrain = 'river';
    else if (mountainSet.has(i)) cellTerrain = 'mountain';

    if (cellTerrain !== 'grass') {
      terrainMap.set(`${x},${z}`, cellTerrain);
    }

    const piece = getPieceForDirections(dirToPrev, dirToNext, cellTerrain);

    if (missingSet.has(i)) {
      solution.push({ x, z, type: piece.type, rotation: piece.rotation });
      inventory[piece.type] += 1;
    } else {
      fixedTracks.push({ x, z, type: piece.type, rotation: piece.rotation });
    }
  }

  // Add natural scenic river extensions or mountain outcrops off the track
  const pathKeySet = new Set(path.map(([x, z]) => `${x},${z}`));
  if (bp.extraTerrain) {
    for (const [ex, ez, etype] of bp.extraTerrain) {
      if (ex >= 0 && ex < gridSize && ez >= 0 && ez < gridSize && !pathKeySet.has(`${ex},${ez}`)) {
        terrainMap.set(`${ex},${ez}`, etype);
      }
    }
  }

  // Also extend every river crossing cell 1-2 tiles perpendicular so rivers visibly flow beneath bridges!
  for (const rIdx of riverSet) {
    const [rx, rz] = path[rIdx];
    const dPrev = stepDirection(path[rIdx], path[rIdx - 1]);
    const isEW = dPrev === 'EAST' || dPrev === 'WEST';
    // If track runs East-West, river runs North-South!
    if (isEW) {
      for (let z = 0; z < gridSize; z++) {
        const k = `${rx},${z}`;
        if (!pathKeySet.has(k) && !terrainMap.has(k)) {
          terrainMap.set(k, 'river');
        }
      }
    } else {
      for (let x = 0; x < gridSize; x++) {
        const k = `${x},${rz}`;
        if (!pathKeySet.has(k) && !terrainMap.has(k)) {
          terrainMap.set(k, 'river');
        }
      }
    }
  }

  const terrain: Array<{ x: number; z: number; type: TerrainType }> = [];
  for (const [k, type] of terrainMap.entries()) {
    const [xStr, zStr] = k.split(',');
    terrain.push({ x: Number(xStr), z: Number(zStr), type });
  }

  return {
    id: bp.id,
    world: bp.world,
    worldIndex,
    levelInWorld,
    title: bp.title,
    instruction: bp.instruction,
    gridSize,
    start: { x: startCoord[0], z: startCoord[1], exitDir: startExitDir },
    end: { x: endCoord[0], z: endCoord[1], entryDir: endEntryDir },
    terrain,
    fixedTracks,
    solution,
    inventory,
    decorSeed: bp.id * 97 + 13,
  };
}

/**
 * 50 handcrafted, progressively designed, guaranteed-solvable railway puzzles across 4 worlds:
 * - World 1: Happy Countryside (Levels 1–12)
 * - World 2: River Adventure (Levels 13–25)
 * - World 3: Mountain Express (Levels 26–38)
 * - World 4: Magical Forest (Levels 39–50)
 */
const RAW_BLUEPRINTS: RawLevelBlueprint[] = [
  // =========================================================================
  // WORLD 1: HAPPY COUNTRYSIDE (Levels 1–12)
  // =========================================================================
  {
    id: 1,
    world: 'countryside',
    title: 'First Track!',
    instruction: 'Drag the Straight Track into the glowing empty spot!',
    gridSize: 6,
    path: [[1, 3], [2, 3], [3, 3], [4, 3]],
    missingIndices: [2],
  },
  {
    id: 2,
    world: 'countryside',
    title: 'Sunny Meadow Line',
    instruction: 'Place two Straight Tracks to connect the stations!',
    gridSize: 6,
    path: [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3]],
    missingIndices: [2, 3],
  },
  {
    id: 3,
    world: 'countryside',
    title: 'First Corner Turn',
    instruction: 'Use the Curved Track to turn the corner! Press R to turn it.',
    gridSize: 6,
    path: [[1, 4], [2, 4], [3, 4], [3, 3], [3, 2]],
    missingIndices: [2],
  },
  {
    id: 4,
    world: 'countryside',
    title: 'Daisy Lane Bend',
    instruction: 'Connect the straight rails and turn the curved track!',
    gridSize: 6,
    path: [[1, 1], [2, 1], [3, 1], [4, 1], [4, 2], [4, 3], [4, 4]],
    missingIndices: [2, 3],
  },
  {
    id: 5,
    world: 'countryside',
    title: 'Apple Orchard Zigzag',
    instruction: 'Place two Curved Tracks to weave past the apple trees!',
    gridSize: 6,
    path: [[0, 4], [1, 4], [2, 4], [2, 3], [2, 2], [3, 2], [4, 2], [5, 2]],
    missingIndices: [2, 4],
  },
  {
    id: 6,
    world: 'countryside',
    title: 'Cottage Courtyard',
    instruction: 'Connect the sunny route around the village garden!',
    gridSize: 6,
    path: [[1, 4], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [4, 1], [4, 2], [4, 3]],
    missingIndices: [2, 3, 5],
  },
  {
    id: 7,
    world: 'countryside',
    title: 'Clover Hill Curve',
    instruction: 'Build a smooth path down Clover Hill!',
    gridSize: 6,
    path: [[0, 1], [1, 1], [2, 1], [2, 2], [2, 3], [3, 3], [4, 3], [4, 4], [5, 4]],
    missingIndices: [2, 4, 6],
  },
  {
    id: 8,
    world: 'countryside',
    title: 'Windmill Loop',
    instruction: 'Rotate the curves to guide the train around the windmill!',
    gridSize: 6,
    path: [[0, 5], [1, 5], [2, 5], [3, 5], [3, 4], [3, 3], [2, 3], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1]],
    missingIndices: [3, 5, 7, 9],
  },
  {
    id: 9,
    world: 'countryside',
    title: 'Barn Yard Express',
    instruction: 'Fill the gaps to connect the cozy countryside stations!',
    gridSize: 6,
    path: [[1, 0], [1, 1], [1, 2], [2, 2], [3, 2], [4, 2], [4, 3], [4, 4], [3, 4], [2, 4]],
    missingIndices: [2, 3, 5, 7],
  },
  {
    id: 10,
    world: 'countryside',
    title: 'Buttercup Winding Way',
    instruction: 'Follow the winding meadow trail with curves and straights!',
    gridSize: 6,
    path: [[0, 2], [1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [3, 3], [3, 2], [3, 1], [4, 1], [5, 1]],
    missingIndices: [1, 3, 5, 7, 8],
  },
  {
    id: 11,
    world: 'countryside',
    title: 'Sunflower S-Curve',
    instruction: 'Twist and turn through the sunflower field!',
    gridSize: 6,
    path: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [5, 2]],
    missingIndices: [2, 4, 5, 7, 10, 12],
  },
  {
    id: 12,
    world: 'countryside',
    title: 'Countryside Grand Tour',
    instruction: 'Complete the big village railway to unlock River Adventure!',
    gridSize: 6,
    path: [[0, 4], [0, 3], [0, 2], [0, 1], [1, 1], [2, 1], [2, 2], [2, 3], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [4, 1], [5, 1]],
    missingIndices: [1, 3, 5, 8, 10, 13],
  },

  // =========================================================================
  // WORLD 2: RIVER ADVENTURE (Levels 13–25)
  // =========================================================================
  {
    id: 13,
    world: 'river',
    title: 'First River Bridge!',
    instruction: 'Drag the red River Bridge over the sparkling blue river!',
    gridSize: 6,
    path: [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3]],
    riverIndices: [3],
    missingIndices: [3],
  },
  {
    id: 14,
    world: 'river',
    title: 'Duck Pond Crossing',
    instruction: 'Place the River Bridge and Straight Track to cross the stream!',
    gridSize: 6,
    path: [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2]],
    riverIndices: [2],
    missingIndices: [2, 4],
  },
  {
    id: 15,
    world: 'river',
    title: 'Bridge & Bend',
    instruction: 'Cross the river and curve toward the lakeside station!',
    gridSize: 6,
    path: [[0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [4, 1]],
    riverIndices: [2],
    missingIndices: [2, 4, 5],
  },
  {
    id: 16,
    world: 'river',
    title: 'Northbound Stream',
    instruction: 'Turn the River Bridge upright so the train crosses North!',
    gridSize: 6,
    path: [[2, 5], [2, 4], [2, 3], [2, 2], [2, 1], [3, 1], [4, 1]],
    riverIndices: [2],
    missingIndices: [2, 4],
  },
  {
    id: 17,
    world: 'river',
    title: 'Twin Waterfalls',
    instruction: 'Build two sturdy bridges across the rushing creeks!',
    gridSize: 6,
    path: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [4, 2], [4, 3], [4, 4], [3, 4], [2, 4], [1, 4]],
    riverIndices: [2, 8],
    missingIndices: [2, 4, 7, 8],
  },
  {
    id: 18,
    world: 'river',
    title: 'Willow Bend Crossing',
    instruction: 'Weave along the riverbank and bridge the blue channel!',
    gridSize: 6,
    path: [[0, 5], [1, 5], [1, 4], [1, 3], [2, 3], [3, 3], [4, 3], [4, 2], [4, 1], [5, 1]],
    riverIndices: [5],
    missingIndices: [1, 3, 5, 7],
  },
  {
    id: 19,
    world: 'river',
    title: 'Pebble Creek Loop',
    instruction: 'Connect the curves and bridge to visit Pebble Creek!',
    gridSize: 6,
    path: [[1, 0], [1, 1], [1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [4, 1], [5, 1]],
    riverIndices: [2, 9],
    missingIndices: [2, 4, 7, 9, 10],
  },
  {
    id: 20,
    world: 'river',
    title: 'Lily Pad Passage',
    instruction: 'Guide the train smoothly across the wide river valley!',
    gridSize: 7,
    path: [[0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [3, 2], [2, 2], [1, 2], [1, 1], [1, 0]],
    riverIndices: [2, 8],
    missingIndices: [2, 4, 6, 8, 9],
  },
  {
    id: 21,
    world: 'river',
    title: 'Riverside Market',
    instruction: 'Cross the stream and curve neatly into Riverside Market!',
    gridSize: 7,
    path: [[0, 1], [1, 1], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5], [3, 5], [4, 5], [5, 5], [5, 4], [5, 3], [6, 3]],
    riverIndices: [4],
    missingIndices: [2, 4, 6, 9, 11],
  },
  {
    id: 22,
    world: 'river',
    title: 'Blue Lagoon Zigzag',
    instruction: 'Rotate bridges and curves to cross Blue Lagoon!',
    gridSize: 7,
    path: [[0, 6], [1, 6], [2, 6], [2, 5], [2, 4], [3, 4], [4, 4], [5, 4], [5, 3], [5, 2], [4, 2], [3, 2], [2, 2], [1, 2], [1, 1]],
    riverIndices: [6, 12],
    missingIndices: [2, 4, 6, 8, 10, 12],
  },
  {
    id: 23,
    world: 'river',
    title: 'Beaver Dam Detour',
    instruction: 'Take the scenic detour around the river bend!',
    gridSize: 7,
    path: [[0, 2], [1, 2], [1, 3], [1, 4], [1, 5], [2, 5], [3, 5], [4, 5], [4, 4], [4, 3], [4, 2], [4, 1], [5, 1], [6, 1]],
    riverIndices: [6, 10],
    missingIndices: [1, 4, 6, 7, 10, 11],
  },
  {
    id: 24,
    world: 'river',
    title: 'Triple Brook Bridges',
    instruction: 'Cross all three water channels on your river adventure!',
    gridSize: 7,
    path: [[0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [5, 4], [5, 3], [4, 3], [3, 3], [2, 3], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1]],
    riverIndices: [3, 9, 15],
    missingIndices: [3, 5, 7, 9, 11, 13, 15],
  },
  {
    id: 25,
    world: 'river',
    title: 'Grand Harbor Crossing',
    instruction: 'Complete the Harbor Bridge line to reach Mountain Express!',
    gridSize: 7,
    path: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [3, 2], [2, 2], [1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [5, 5], [5, 6], [6, 6]],
    riverIndices: [2, 8, 14],
    missingIndices: [2, 4, 6, 8, 9, 11, 14, 15],
  },

  // =========================================================================
  // WORLD 3: MOUNTAIN EXPRESS (Levels 26–38)
  // =========================================================================
  {
    id: 26,
    world: 'mountain',
    title: 'First Mountain Tunnel!',
    instruction: 'Drag the stone Mountain Tunnel right onto the rocky mountain!',
    gridSize: 6,
    path: [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3]],
    mountainIndices: [3],
    extraTerrain: [[3, 2, 'mountain'], [3, 4, 'mountain']],
    missingIndices: [3],
  },
  {
    id: 27,
    world: 'mountain',
    title: 'Pine Peak Pass',
    instruction: 'Connect the Mountain Tunnel and straight rails!',
    gridSize: 6,
    path: [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2]],
    mountainIndices: [2, 4],
    extraTerrain: [[2, 1, 'mountain'], [4, 3, 'mountain']],
    missingIndices: [2, 3, 4],
  },
  {
    id: 28,
    world: 'mountain',
    title: 'Echo Ridge Curve',
    instruction: 'Tunnel through Echo Ridge and curve into the alpine station!',
    gridSize: 6,
    path: [[0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [4, 1]],
    mountainIndices: [2],
    extraTerrain: [[2, 3, 'mountain'], [1, 1, 'mountain']],
    missingIndices: [2, 4, 6],
  },
  {
    id: 29,
    world: 'mountain',
    title: 'North Summit Tunnel',
    instruction: 'Rotate the Mountain Tunnel so the train drives North through the peak!',
    gridSize: 6,
    path: [[2, 5], [2, 4], [2, 3], [2, 2], [2, 1], [3, 1], [4, 1], [5, 1]],
    mountainIndices: [2],
    extraTerrain: [[1, 3, 'mountain'], [3, 3, 'mountain']],
    missingIndices: [2, 4, 6],
  },
  {
    id: 30,
    world: 'mountain',
    title: 'Bridge & Tunnel Duo',
    instruction: 'Use BOTH a River Bridge and a Mountain Tunnel on this route!',
    gridSize: 6,
    path: [[0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [3, 2], [2, 2], [1, 2], [0, 2]],
    riverIndices: [2],
    mountainIndices: [8],
    extraTerrain: [[2, 1, 'mountain']],
    missingIndices: [2, 4, 6, 8],
  },
  {
    id: 31,
    world: 'mountain',
    title: 'Snowy Switchback',
    instruction: 'Climb the snowy switchback through two stone tunnels!',
    gridSize: 6,
    path: [[0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [4, 4], [4, 3], [3, 3], [2, 3], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [4, 1]],
    mountainIndices: [2, 8],
    extraTerrain: [[2, 4, 'mountain'], [5, 2, 'mountain']],
    missingIndices: [2, 4, 6, 8, 11],
  },
  {
    id: 32,
    world: 'mountain',
    title: 'Alpine Gorge Crossing',
    instruction: 'Cross the icy river gorge and tunnel through the cliff!',
    gridSize: 7,
    path: [[0, 5], [1, 5], [2, 5], [3, 5], [3, 4], [3, 3], [3, 2], [4, 2], [5, 2], [6, 2]],
    riverIndices: [2],
    mountainIndices: [5, 8],
    extraTerrain: [[4, 3, 'mountain'], [5, 1, 'mountain']],
    missingIndices: [2, 3, 5, 6, 8],
  },
  {
    id: 33,
    world: 'mountain',
    title: 'Eagle Nest Railway',
    instruction: 'Twist around Eagle Peak and build the mountain tracks!',
    gridSize: 7,
    path: [[1, 6], [1, 5], [1, 4], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [5, 2], [5, 3], [5, 4], [4, 4], [3, 4]],
    mountainIndices: [3, 8, 11],
    extraTerrain: [[3, 2, 'mountain'], [6, 3, 'mountain']],
    missingIndices: [3, 5, 8, 9, 11, 12],
  },
  {
    id: 34,
    world: 'mountain',
    title: 'Crystal Creek Canyon',
    instruction: 'Combine curves, bridges, and tunnels through the canyon!',
    gridSize: 7,
    path: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [5, 2], [5, 3], [4, 3], [3, 3], [2, 3], [2, 4], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5]],
    riverIndices: [3],
    mountainIndices: [9, 14],
    extraTerrain: [[1, 4, 'mountain'], [4, 4, 'mountain']],
    missingIndices: [3, 5, 7, 9, 10, 12, 14],
  },
  {
    id: 35,
    world: 'mountain',
    title: 'Timberline Spiral',
    instruction: 'Curve inward through the mountain tunnels!',
    gridSize: 7,
    path: [[0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [5, 5], [5, 4], [5, 3], [5, 2], [5, 1], [4, 1], [3, 1], [2, 1], [2, 2], [2, 3], [3, 3]],
    mountainIndices: [3, 8, 12],
    extraTerrain: [[0, 2, 'mountain'], [6, 4, 'mountain']],
    missingIndices: [3, 5, 8, 10, 12, 13, 15],
  },
  {
    id: 36,
    world: 'mountain',
    title: 'Glacier Ridge Run',
    instruction: 'Connect every bend and tunnel across Glacier Ridge!',
    gridSize: 7,
    path: [[0, 3], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [4, 1], [4, 2], [4, 3], [4, 4], [4, 5], [5, 5], [6, 5], [6, 4], [6, 3], [6, 2]],
    mountainIndices: [5, 8],
    riverIndices: [9],
    extraTerrain: [[2, 4, 'mountain'], [3, 0, 'mountain']],
    missingIndices: [1, 3, 5, 6, 8, 9, 10, 12],
  },
  {
    id: 37,
    world: 'mountain',
    title: 'Twin Peak Express',
    instruction: 'Tunnel through both peaks and glide down to the valley!',
    gridSize: 7,
    path: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [3, 2], [3, 1], [3, 0], [4, 0], [5, 0], [5, 1], [5, 2], [5, 3], [5, 4], [4, 4], [3, 4], [2, 4], [1, 4], [1, 5], [1, 6]],
    mountainIndices: [4, 12, 16],
    extraTerrain: [[2, 1, 'mountain'], [6, 2, 'mountain'], [3, 5, 'mountain']],
    missingIndices: [2, 4, 5, 7, 9, 12, 13, 16],
  },
  {
    id: 38,
    world: 'mountain',
    title: 'Summit Grand Express',
    instruction: 'Master the Mountain Express to enter the Magical Forest!',
    gridSize: 7,
    path: [[0, 6], [0, 5], [0, 4], [1, 4], [2, 4], [3, 4], [3, 3], [3, 2], [2, 2], [1, 2], [1, 1], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [6, 5]],
    riverIndices: [13],
    mountainIndices: [4, 18],
    extraTerrain: [[2, 5, 'mountain'], [6, 2, 'mountain']],
    missingIndices: [2, 4, 5, 7, 9, 11, 13, 15, 18],
  },

  // =========================================================================
  // WORLD 4: MAGICAL FOREST (Levels 39–50)
  // =========================================================================
  {
    id: 39,
    world: 'forest',
    title: 'Fairy Blossom Gate',
    instruction: 'Welcome to Magical Forest! Connect the enchanted winding track!',
    gridSize: 6,
    path: [[0, 4], [1, 4], [2, 4], [2, 3], [2, 2], [3, 2], [4, 2], [4, 3], [4, 4], [5, 4]],
    missingIndices: [2, 4, 6, 8],
  },
  {
    id: 40,
    world: 'forest',
    title: 'Firefly Brook',
    instruction: 'Bridge the glowing brook and curve among the fairy blossoms!',
    gridSize: 6,
    path: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [4, 2], [4, 3], [3, 3], [2, 3], [1, 3], [1, 4], [1, 5], [2, 5], [3, 5]],
    riverIndices: [2, 8],
    missingIndices: [2, 4, 6, 8, 9, 11],
  },
  {
    id: 41,
    world: 'forest',
    title: 'Crystal Cavern Curve',
    instruction: 'Build the enchanted tunnel and guide the train through the glade!',
    gridSize: 6,
    path: [[0, 5], [0, 4], [0, 3], [0, 2], [0, 1], [1, 1], [2, 1], [3, 1], [3, 2], [3, 3], [3, 4], [4, 4], [5, 4], [5, 3], [5, 2]],
    mountainIndices: [2, 9],
    extraTerrain: [[1, 3, 'mountain'], [4, 2, 'mountain']],
    missingIndices: [2, 4, 7, 9, 10, 12],
  },
  {
    id: 42,
    world: 'forest',
    title: 'Butterfly Meadow Maze',
    instruction: 'Weave smoothly around the butterfly garden!',
    gridSize: 7,
    path: [[0, 5], [1, 5], [2, 5], [2, 4], [2, 3], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [4, 1], [4, 2], [4, 3], [4, 4], [4, 5], [5, 5], [6, 5]],
    riverIndices: [9],
    mountainIndices: [12],
    extraTerrain: [[5, 2, 'mountain']],
    missingIndices: [2, 4, 5, 7, 9, 10, 12, 14],
  },
  {
    id: 43,
    world: 'forest',
    title: 'Starlight Stream',
    instruction: 'Cross the shimmering river and tunnel beneath the glowing ridge!',
    gridSize: 7,
    path: [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [1, 4], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [5, 4], [5, 3], [6, 3]],
    riverIndices: [5],
    mountainIndices: [12],
    extraTerrain: [[4, 4, 'mountain']],
    missingIndices: [1, 3, 5, 6, 8, 10, 12, 14],
  },
  {
    id: 44,
    world: 'forest',
    title: 'Mushroom Hollow',
    instruction: 'Turn carefully through the glowing mushroom hollow!',
    gridSize: 7,
    path: [[0, 6], [1, 6], [1, 5], [1, 4], [2, 4], [3, 4], [3, 5], [3, 6], [4, 6], [5, 6], [5, 5], [5, 4], [5, 3], [5, 2], [4, 2], [3, 2], [2, 2], [2, 1], [2, 0]],
    mountainIndices: [11, 15],
    extraTerrain: [[6, 3, 'mountain'], [0, 2, 'mountain']],
    missingIndices: [1, 3, 5, 7, 9, 11, 13, 15, 16],
  },
  {
    id: 45,
    world: 'forest',
    title: 'Emerald Canopy Twist',
    instruction: 'Link the bridges and tunnels under the emerald canopy!',
    gridSize: 7,
    path: [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [4, 1], [4, 0], [5, 0], [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [5, 4], [4, 4], [3, 4], [2, 4], [1, 4], [1, 5], [1, 6]],
    riverIndices: [2, 15],
    mountainIndices: [11],
    extraTerrain: [[5, 3, 'mountain']],
    missingIndices: [2, 4, 6, 8, 11, 12, 15, 17],
  },
  {
    id: 46,
    world: 'forest',
    title: 'Moonbeam Switchback',
    instruction: 'Follow the moonbeam curves across the enchanted woods!',
    gridSize: 7,
    path: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2], [2, 1], [2, 0], [3, 0], [4, 0], [4, 1], [4, 2], [4, 3], [4, 4], [3, 4], [2, 4], [1, 4], [1, 5], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 6]],
    mountainIndices: [10, 19],
    extraTerrain: [[5, 2, 'mountain'], [3, 5, 'mountain']],
    missingIndices: [2, 4, 6, 8, 10, 12, 15, 17, 19],
  },
  {
    id: 47,
    world: 'forest',
    title: 'Whispering Falls Loop',
    instruction: 'Cross the magical waterfalls and curve around Whispering Grove!',
    gridSize: 7,
    path: [[0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [5, 4], [5, 3], [5, 2], [5, 1], [4, 1], [3, 1], [2, 1], [1, 1], [1, 2], [1, 3], [2, 3], [3, 3]],
    riverIndices: [3, 11],
    mountainIndices: [7],
    extraTerrain: [[6, 3, 'mountain']],
    missingIndices: [1, 3, 5, 7, 9, 11, 13, 15, 16],
  },
  {
    id: 48,
    world: 'forest',
    title: 'Enchanted Clover Trail',
    instruction: 'Connect all four corners of the Enchanted Clover Trail!',
    gridSize: 7,
    path: [[0, 3], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [3, 2], [3, 3], [3, 4], [3, 5], [2, 5], [1, 5], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [5, 5], [5, 4], [5, 3], [5, 2], [5, 1], [6, 1]],
    mountainIndices: [7, 19],
    extraTerrain: [[4, 3, 'mountain'], [6, 4, 'mountain']],
    missingIndices: [1, 3, 5, 7, 9, 11, 12, 16, 19, 21],
  },
  {
    id: 49,
    world: 'forest',
    title: 'Rainbow Glade Expedition',
    instruction: 'Use straights, curves, bridges, and tunnels on this grand journey!',
    gridSize: 7,
    path: [[0, 6], [0, 5], [0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [4, 5], [4, 6], [5, 6], [6, 6], [6, 5], [6, 4], [6, 3], [6, 2], [5, 2], [4, 2], [3, 2], [2, 2], [1, 2], [1, 1], [1, 0], [2, 0], [3, 0]],
    riverIndices: [4, 17],
    mountainIndices: [12],
    extraTerrain: [[5, 3, 'mountain']],
    missingIndices: [2, 4, 6, 8, 10, 12, 14, 17, 19, 21],
  },
  {
    id: 50,
    world: 'forest',
    title: 'The Grand Magical Railway!',
    instruction: 'Complete the ultimate 50th railway across the Magical Forest!',
    gridSize: 7,
    path: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [6, 1], [6, 2], [5, 2], [4, 2], [3, 2], [2, 2], [1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [6, 5], [6, 6], [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6]],
    riverIndices: [3, 11, 18, 25],
    mountainIndices: [7, 21],
    extraTerrain: [[5, 1, 'mountain'], [5, 5, 'mountain']],
    missingIndices: [3, 6, 7, 8, 11, 13, 15, 18, 20, 21, 22, 25],
  },
  // =========================================================================
  // WORLD 5: SNOWY WONDERLAND (Levels 51–60)
  // =========================================================================
  {
    id: 51,
    world: 'snowy',
    title: 'Snowflake Station',
    instruction: 'Welcome to Snowy Wonderland! Connect the tracks across the snowy meadow!',
    gridSize: 6,
    path: [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3]],
    riverIndices: [3],
    missingIndices: [2, 3],
  },
  {
    id: 52,
    world: 'snowy',
    title: 'Frosted Pine Bend',
    instruction: 'Curve past the snowy pine trees and cross the icy brook!',
    gridSize: 6,
    path: [[0, 4], [1, 4], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [4, 1]],
    riverIndices: [2],
    extraTerrain: [[1, 1, 'mountain'], [2, 1, 'mountain']],
    missingIndices: [2, 4, 6],
  },
  {
    id: 53,
    world: 'snowy',
    title: 'Icicle Ridge Tunnel',
    instruction: 'Tunnel straight through the snow-capped ridge!',
    gridSize: 6,
    path: [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [4, 3], [4, 4], [5, 4]],
    mountainIndices: [2],
    extraTerrain: [[2, 1, 'mountain'], [2, 3, 'mountain']],
    missingIndices: [2, 4, 6],
  },
  {
    id: 54,
    world: 'snowy',
    title: 'Frozen Creek Crossing',
    instruction: 'Bridge both sparkling winter streams to reach the cozy chalet!',
    gridSize: 6,
    path: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [4, 2], [4, 3], [4, 4], [3, 4], [2, 4], [1, 4]],
    riverIndices: [2, 8],
    extraTerrain: [[0, 5, 'mountain']],
    missingIndices: [2, 4, 7, 8],
  },
  {
    id: 55,
    world: 'snowy',
    title: 'Sleigh Bell Switchback',
    instruction: 'Turn smoothly through the snowy pines and mountain tunnel!',
    gridSize: 7,
    path: [[0, 5], [1, 5], [2, 5], [3, 5], [3, 4], [3, 3], [3, 2], [4, 2], [5, 2], [6, 2]],
    riverIndices: [2],
    mountainIndices: [5, 8],
    extraTerrain: [[4, 3, 'mountain'], [5, 1, 'mountain']],
    missingIndices: [2, 3, 5, 6, 8],
  },
  {
    id: 56,
    world: 'snowy',
    title: 'Glacier Lake Loop',
    instruction: 'Guide the winter express around the sparkling frozen lake!',
    gridSize: 7,
    path: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [5, 2], [5, 3], [4, 3], [3, 3], [2, 3], [2, 4], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5]],
    riverIndices: [3],
    mountainIndices: [9, 14],
    extraTerrain: [[1, 4, 'mountain'], [4, 4, 'mountain']],
    missingIndices: [3, 5, 7, 9, 12, 14],
  },
  {
    id: 57,
    world: 'snowy',
    title: 'Polar Pine Pass',
    instruction: 'Cross the icy river and tunnel through Polar Peak!',
    gridSize: 7,
    path: [[0, 6], [1, 6], [2, 6], [2, 5], [2, 4], [3, 4], [4, 4], [5, 4], [5, 3], [5, 2], [4, 2], [3, 2], [2, 2], [1, 2], [1, 1]],
    riverIndices: [6],
    mountainIndices: [12],
    extraTerrain: [[0, 2, 'mountain'], [6, 3, 'mountain']],
    missingIndices: [2, 4, 6, 7, 9, 12],
  },
  {
    id: 58,
    world: 'snowy',
    title: 'Aurora Valley Express',
    instruction: 'Connect bridges and tunnels beneath the glowing winter sky!',
    gridSize: 7,
    path: [[0, 3], [1, 3], [1, 2], [1, 1], [2, 1], [3, 1], [4, 1], [4, 2], [4, 3], [4, 4], [4, 5], [5, 5], [6, 5], [6, 4], [6, 3], [6, 2]],
    mountainIndices: [5, 8],
    riverIndices: [9],
    extraTerrain: [[2, 4, 'mountain'], [3, 0, 'mountain']],
    missingIndices: [1, 3, 5, 6, 8, 9, 12],
  },
  {
    id: 59,
    world: 'snowy',
    title: 'Snowdrift Spiral',
    instruction: 'Wind around the frosted peaks to reach the mountain lodge!',
    gridSize: 7,
    path: [[0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [5, 5], [5, 4], [5, 3], [5, 2], [5, 1], [4, 1], [3, 1], [2, 1], [2, 2], [2, 3], [3, 3]],
    riverIndices: [3, 12],
    mountainIndices: [8],
    extraTerrain: [[0, 2, 'mountain'], [6, 3, 'mountain']],
    missingIndices: [3, 5, 8, 10, 12, 13, 15],
  },
  {
    id: 60,
    world: 'snowy',
    title: 'Winter Wonderland Grand Finale!',
    instruction: 'Build the magnificent 60th railway across Snowy Wonderland!',
    gridSize: 7,
    path: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [6, 1], [6, 2], [5, 2], [4, 2], [3, 2], [2, 2], [1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [6, 5], [6, 6], [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6]],
    riverIndices: [3, 18],
    mountainIndices: [7, 11, 21, 25],
    extraTerrain: [[5, 1, 'mountain'], [5, 5, 'mountain']],
    missingIndices: [3, 6, 7, 11, 13, 15, 18, 21, 22, 25],
  },
];

const WORLD_INDEX_MAP: Record<WorldId, number> = {
  countryside: 1,
  river: 2,
  mountain: 3,
  forest: 4,
  snowy: 5,
};

const worldCounters: Record<WorldId, number> = {
  countryside: 0,
  river: 0,
  mountain: 0,
  forest: 0,
  snowy: 0,
};

export const LEVELS: LevelDefinition[] = RAW_BLUEPRINTS.map((bp) => {
  worldCounters[bp.world] += 1;
  return compileBlueprint(bp, WORLD_INDEX_MAP[bp.world], worldCounters[bp.world]);
});

export function getLevelById(id: number): LevelDefinition {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[0];
}

export function getLevelsByWorld(world: WorldId): LevelDefinition[] {
  return LEVELS.filter((l) => l.world === world);
}
