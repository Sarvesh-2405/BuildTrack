import * as THREE from 'three';
import { WORLD_THEMES, type LevelDefinition, type TerrainType, type WorldId } from '../data/trackTypes';
import type { BridgeLevelDefinition } from '../data/bridgeTypes';
import type { ProceduralTextureSet } from './ProceduralTextures';
import { gridToWorld, TILE_SIZE } from './PathFinder';

export interface AnimatedWorldHandle {
  group: THREE.Group;
  interactableTiles: THREE.Mesh[];
  update: (dt: number, elapsed: number) => void;
  spawnSmoke: (worldPos: THREE.Vector3, colorHex: string) => void;
  triggerCelebrationBurst: (center: THREE.Vector3) => void;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface CloudActor {
  mesh: THREE.Group;
  speed: number;
  baseY: number;
  phase: number;
}

interface FlyingActor {
  mesh: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  radius: number;
  speed: number;
  height: number;
  phase: number;
  centerX: number;
  centerZ: number;
}

interface AnimalActor {
  mesh: THREE.Group;
  baseY: number;
  phase: number;
  isDuck: boolean;
}

interface BoatActor {
  mesh: THREE.Group;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
}

interface FishActor {
  mesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  phase: number;
  speed: number;
}

interface SmokeParticle {
  active: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
}

interface ConfettiParticle {
  active: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * Computes stylized multi-layered undulating terrain height outside the flat puzzle board.
 */
function sampleLandscapeHeight(
  vx: number,
  vz: number,
  boardHalf: number,
  world: WorldId,
): number {
  const flatMargin = boardHalf + 3.2;
  const distFromBoard = Math.max(Math.abs(vx) - flatMargin, Math.abs(vz) - flatMargin, 0);
  if (distFromBoard <= 0) return -0.06;

  const ramp = Math.min(1, distFromBoard / 14);
  const farRamp = Math.min(1, Math.max(0, distFromBoard - 20) / 38);

  const rollingHills =
    (Math.sin(vx * 0.095 + 0.5) * Math.cos(vz * 0.088) * 0.5 + 0.52) *
    (world === 'mountain' ? 5.6 : world === 'snowy' ? 4.4 : world === 'forest' ? 3.2 : 2.8);

  const smallBumps =
    (Math.sin(vx * 0.22 - 1.1) * Math.sin(vz * 0.19 + 0.7) * 0.5 + 0.5) * 1.35;

  const distantRidge =
    (Math.sin(vx * 0.045 + vz * 0.032) * 0.5 + 0.5) *
    farRamp *
    (world === 'mountain' || world === 'snowy' ? 14.0 : 7.5);

  return -0.06 + (rollingHills + smallBumps) * ramp + distantRidge;
}

export function buildLivingWorld(
  world: WorldId,
  level: LevelDefinition | null,
  textures: ProceduralTextureSet,
  quality: 'low' | 'medium' | 'high',
  bridgeLevel: BridgeLevelDefinition | null = null,
): AnimatedWorldHandle {
  const theme = WORLD_THEMES[world];
  const group = new THREE.Group();
  const interactableTiles: THREE.Mesh[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const seed = bridgeLevel ? bridgeLevel.decorSeed : level ? level.decorSeed : 777;
  const rand = mulberry32(seed);
  const gridSize = bridgeLevel ? bridgeLevel.gridSize : level ? level.gridSize : 6;
  const boardHalf = (gridSize * TILE_SIZE) / 2;
  const isSnowy = world === 'snowy';

  // 1. EXPANDED 240x240m Undulating Landscape Ground (nearly 7x larger area, seamlessly blending to horizon!)
  const groundSegs = quality === 'low' ? 48 : 68;
  const groundGeo = trackGeo(new THREE.PlaneGeometry(240, 240, groundSegs, groundSegs));
  groundGeo.rotateX(-Math.PI / 2);
  const posAttr = groundGeo.attributes.position;

  // 0. Rich Storybook Sky Gradient Dome & Warm Glowing Sun Disc
  const skyDomeGeo = trackGeo(new THREE.SphereGeometry(165, 24, 14));
  const skyPos = skyDomeGeo.attributes.position;
  const skyColors = new Float32Array(skyPos.count * 3);
  const topCol = new THREE.Color(theme.skyTop);
  const horCol = new THREE.Color(theme.skyHorizon);
  const tmpCol = new THREE.Color();
  for (let i = 0; i < skyPos.count; i++) {
    const ny = THREE.MathUtils.clamp((skyPos.getY(i) + 15) / 150, 0, 1);
    tmpCol.copy(horCol).lerp(topCol, Math.pow(ny, 0.72));
    skyColors[i * 3] = tmpCol.r;
    skyColors[i * 3 + 1] = tmpCol.g;
    skyColors[i * 3 + 2] = tmpCol.b;
  }
  skyDomeGeo.setAttribute('color', new THREE.BufferAttribute(skyColors, 3));
  const skyDomeMat = trackMat(
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
  group.add(skyDome);

  // Warm Storybook Sun & Soft Halo
  const sunGroup = new THREE.Group();
  sunGroup.position.set(52, 46, -88);
  const sunCore = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(5.5, 16, 12)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: world === 'forest' ? 0xf3d9fa : 0xfff3b0,
        fog: false,
      }),
    ),
  );
  const sunHalo = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(9.2, 16, 12)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: world === 'forest' ? 0xd0bfff : 0xffe066,
        transparent: true,
        opacity: 0.24,
        fog: false,
        depthWrite: false,
      }),
    ),
  );
  sunGroup.add(sunCore, sunHalo);
  group.add(sunGroup);

  // Cheerful Floating Hot-Air Balloons in the Distant Sky (adds playful depth for kids!)
  const balloons: Array<{ mesh: THREE.Group; baseX: number; baseY: number; baseZ: number; phase: number; speed: number }> = [];
  const balloonPalettes = [
    [0xff595e, 0xffca3a],
    [0x3b82f6, 0x90e0ef],
    [0xa855f7, 0xff924c],
  ];
  const balloonCoords: Array<[number, number, number]> = [
    [-28, 17, -34],
    [32, 19, -40],
    [4, 22, -52],
  ];
  balloonCoords.forEach(([bx, by, bz], idx) => {
    const bGroup = new THREE.Group();
    const [colA, colB] = balloonPalettes[idx % balloonPalettes.length];
    const envMatA = trackMat(new THREE.MeshStandardMaterial({ color: colA, roughness: 0.45 }));
    const envMatB = trackMat(new THREE.MeshStandardMaterial({ color: colB, roughness: 0.45 }));
    const basketMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.85 }));

    const envelope = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.75, 14, 12)), envMatA);
    envelope.scale.set(1, 1.22, 1);
    envelope.position.y = 1.6;
    const stripeBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.74, 1.56, 0.72, 14)), envMatB);
    stripeBand.position.y = 1.5;
    const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.65, 0.45, 0.55, 10)), envMatB);
    neck.position.y = -0.22;
    const basket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.58, 0.76)), basketMat);
    basket.position.y = -1.1;
    bGroup.add(envelope, stripeBand, neck, basket);
    bGroup.position.set(bx, by, bz);
    group.add(bGroup);
    balloons.push({ mesh: bGroup, baseX: bx, baseY: by, baseZ: bz, phase: idx * 2.1, speed: 0.22 + idx * 0.05 });
  });

  // If this is a Bridge Builder level, depress the terrain directly under the bridge gap so the river/valley gorge is deeply visible!
  let gapMinX = 999;
  let gapMaxX = -999;
  let gapMinZ = 999;
  let gapMaxZ = -999;
  const isHorizontalLagoonBridge = bridgeLevel?.order === 10;
  const isCornerBayBridge = bridgeLevel?.order === 8;

  if (bridgeLevel) {
    for (const gc of bridgeLevel.gapCells) {
      const wp = gridToWorld(gc.x, gc.z, gridSize);
      gapMinX = Math.min(gapMinX, wp.x - TILE_SIZE * 0.52);
      gapMaxX = Math.max(gapMaxX, wp.x + TILE_SIZE * 0.52);
      gapMinZ = Math.min(gapMinZ, wp.z - TILE_SIZE * 0.52);
      gapMaxZ = Math.max(gapMaxZ, wp.z + TILE_SIZE * 0.52);
    }
  }

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    let y = sampleLandscapeHeight(vx, vz, boardHalf, world);

    if (bridgeLevel) {
      if (isHorizontalLagoonBridge && vz > gapMinZ - 1.2 && vz < gapMaxZ + 1.2 && Math.abs(vx) < 70) {
        const centerZ = (gapMinZ + gapMaxZ) * 0.5;
        const halfH = (gapMaxZ - gapMinZ) * 0.5 + 0.6;
        const d = Math.abs(vz - centerZ) / halfH;
        if (d < 1.15) {
          const carve = Math.cos(Math.min(1, d) * Math.PI * 0.5);
          y = Math.min(y, -0.06 - carve * 2.1);
        }
      } else if (isCornerBayBridge && vx > gapMinX - 0.8 && vz < gapMaxZ + 0.8 && vx < 70 && vz > -70) {
        const dx = Math.max(0, gapMinX - vx);
        const dz = Math.max(0, vz - gapMaxZ);
        const d = Math.hypot(dx, dz) / 1.4;
        if (d < 1.1) {
          const carve = Math.cos(Math.min(1, d) * Math.PI * 0.5);
          y = Math.min(y, -0.06 - carve * 2.0);
        }
      } else if (vx > gapMinX - 1.2 && vx < gapMaxX + 1.2 && Math.abs(vz) < 70) {
        const center = (gapMinX + gapMaxX) * 0.5;
        const halfW = (gapMaxX - gapMinX) * 0.5 + 0.5;
        const d = Math.abs(vx - center) / halfW;
        if (d < 1.15) {
          const carve = Math.cos(Math.min(1, d) * Math.PI * 0.5);
          y = Math.min(y, -0.06 - carve * 2.1);
        }
      }
    }
    posAttr.setY(i, y);
  }
  groundGeo.computeVertexNormals();

  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.groundColor),
      map: isSnowy ? null : textures.grassAlbedo,
      bumpMap: textures.grassBump,
      bumpScale: isSnowy ? 0.02 : 0.04,
      roughness: isSnowy ? 0.78 : 0.9,
      metalness: 0.0,
    }),
  );
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // Shared sparkling animated water material
  const waterColor =
    world === 'forest'
      ? 0xb5e8ff
      : isSnowy
        ? 0xa5e3ff
        : 0xffffff;
  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: waterColor,
      map: textures.waterAlbedo,
      roughness: isSnowy ? 0.12 : 0.18,
      metalness: isSnowy ? 0.25 : 0.14,
    }),
  );

  const stoneBankMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isSnowy ? 0xdbe7f2 : 0xb8a98e,
      map: textures.stoneAlbedo,
      roughness: 0.88,
    }),
  );

  // 2. Open Seamless Interactive Puzzle Grid (No Wooden Boundary Walls)
  const grassTileMatA = trackMat(
    new THREE.MeshStandardMaterial({
      color: isSnowy
        ? 0xdceeff
        : new THREE.Color(theme.groundColor).offsetHSL(0, 0.03, -0.02),
      roughness: isSnowy ? 0.75 : 0.92,
    }),
  );
  const grassTileMatB = trackMat(
    new THREE.MeshStandardMaterial({
      color: isSnowy
        ? 0xcce4fa
        : new THREE.Color(theme.groundColor).offsetHSL(0, 0.02, -0.055),
      roughness: isSnowy ? 0.78 : 0.92,
    }),
  );
  const tileGeo = trackGeo(new THREE.BoxGeometry(TILE_SIZE, 0.025, TILE_SIZE));

  if (level) {
    const terrainMap = new Map<string, TerrainType>();
    for (const t of level.terrain) {
      terrainMap.set(`${t.x},${t.z}`, t.type);
    }

    const mountainBaseMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: world === 'forest' ? 0x625a8c : isSnowy ? 0x90a4b8 : 0x76808f,
        roughness: 0.9,
        flatShading: true,
      }),
    );
    const mountainRockMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: world === 'forest' ? 0x56507d : isSnowy ? 0x7e92a8 : 0x6d7785,
        roughness: 0.88,
        flatShading: true,
      }),
    );
    const slotBorderMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffe066,
        emissive: 0xffb703,
        emissiveIntensity: 0.22,
        roughness: 0.45,
        transparent: true,
        opacity: 0.26,
      }),
    );
    // Show subtle low-opacity guide outlines ONLY on the first 3 onboarding levels!
    // On Levels 4+, guides stay hidden until the player clicks Hint.
    const showDefaultGuides = level.id <= 3;

    const solutionSet = new Set(level.solution.map((s) => `${s.x},${s.z}`));
    const fixedSet = new Set([
      `${level.start.x},${level.start.z}`,
      `${level.end.x},${level.end.z}`,
      ...level.fixedTracks.map((ft) => `${ft.x},${ft.z}`),
    ]);

    for (let z = 0; z < gridSize; z++) {
      for (let x = 0; x < gridSize; x++) {
        const wpos = gridToWorld(x, z, gridSize);
        const tType = terrainMap.get(`${x},${z}`) ?? 'grass';
        const isChecker = (x + z) % 2 === 0;

        let tileMesh: THREE.Mesh;
        if (tType === 'river' || tType === 'ice') {
          tileMesh = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(TILE_SIZE, 0.05, TILE_SIZE)),
            waterMat,
          );
          tileMesh.position.set(wpos.x, -0.07, wpos.z);
          const bankGeo = trackGeo(new THREE.BoxGeometry(TILE_SIZE, 0.12, 0.14));
          for (const sz of [-TILE_SIZE / 2 + 0.07, TILE_SIZE / 2 - 0.07]) {
            const b = new THREE.Mesh(bankGeo, stoneBankMat);
            b.position.set(wpos.x, -0.02, wpos.z + sz);
            group.add(b);
          }
        } else if (tType === 'mountain') {
          tileMesh = new THREE.Mesh(tileGeo, mountainBaseMat);
          tileMesh.position.set(wpos.x, -0.01, wpos.z);

          if (!solutionSet.has(`${x},${z}`) && !fixedSet.has(`${x},${z}`)) {
            const peak = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.95, 1.85, 7)), mountainRockMat);
            peak.position.set(wpos.x, 0.92, wpos.z);
            peak.castShadow = true;
            group.add(peak);

            const cap = new THREE.Mesh(
              trackGeo(new THREE.ConeGeometry(0.45, 0.62, 7)),
              trackMat(
                new THREE.MeshStandardMaterial({
                  color: world === 'forest' ? 0xd0bfff : 0xf8fbff,
                  roughness: 0.7,
                  flatShading: true,
                }),
              ),
            );
            cap.position.set(wpos.x, 1.56, wpos.z);
            group.add(cap);
          } else {
            for (const [ox, oz] of [
              [-0.82, -0.82],
              [0.82, -0.82],
              [-0.82, 0.82],
              [0.82, 0.82],
            ] as Array<[number, number]>) {
              const boulder = new THREE.Mesh(
                trackGeo(new THREE.DodecahedronGeometry(0.32, 0)),
                mountainRockMat,
              );
              boulder.position.set(wpos.x + ox, 0.16, wpos.z + oz);
              group.add(boulder);
            }
          }
        } else {
          tileMesh = new THREE.Mesh(tileGeo, isChecker ? grassTileMatA : grassTileMatB);
          tileMesh.position.set(wpos.x, -0.01, wpos.z);
        }

        tileMesh.receiveShadow = true;
        tileMesh.userData = { gridX: x, gridZ: z, terrain: tType };
        group.add(tileMesh);
        interactableTiles.push(tileMesh);

        if (showDefaultGuides && solutionSet.has(`${x},${z}`)) {
          const ring = new THREE.Mesh(
            trackGeo(new THREE.RingGeometry(0.76, 0.92, 4)),
            slotBorderMat,
          );
          ring.rotation.x = -Math.PI / 2;
          ring.rotation.z = Math.PI / 4;
          ring.position.set(wpos.x, 0.032, wpos.z);
          group.add(ring);
        }
      }
    }
  } else if (bridgeLevel) {
    // Bridge Builder Board: solid land banks surrounding a dramatic river, bending bay, lagoon, or mountain gorge!
    const gapXs = new Set(bridgeLevel.gapCells.map((c) => c.x));
    const gapKeySet = new Set(bridgeLevel.gapCells.map((c) => `${c.x},${c.z}`));
    const protectedLand = new Set<string>([
      `${bridgeLevel.start.x},${bridgeLevel.start.z}`,
      `${bridgeLevel.end.x},${bridgeLevel.end.z}`,
      ...bridgeLevel.approachCells.map((c) => `${c.x},${c.z}`),
    ]);
    const isDryValley =
      bridgeLevel.gapKind === 'deep_valley' || bridgeLevel.gapKind === 'mountain_gorge';

    const canyonMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: isSnowy ? 0x7d94ab : 0x6e6259,
        map: textures.stoneAlbedo,
        roughness: 0.92,
      }),
    );

    const isCellGapWater = (x: number, z: number): boolean => {
      if (gapKeySet.has(`${x},${z}`)) return true;
      if (protectedLand.has(`${x},${z}`)) return false;
      if (isHorizontalLagoonBridge) return z === 3;
      if (isCornerBayBridge) return x >= 2 && z <= 2;
      return gapXs.has(x);
    };

    for (let z = 0; z < gridSize; z++) {
      for (let x = 0; x < gridSize; x++) {
        const wpos = gridToWorld(x, z, gridSize);
        const isGapCell = isCellGapWater(x, z);
        const isChecker = (x + z) % 2 === 0;

        if (isGapCell) {
          // Deep river or rocky gorge floor
          const floor = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(TILE_SIZE + 0.04, 0.14, TILE_SIZE + 0.04)),
            isDryValley ? canyonMat : waterMat,
          );
          floor.position.set(wpos.x, isDryValley ? -1.48 : -1.18, wpos.z);
          floor.receiveShadow = true;
          group.add(floor);

          // Also add a sparkling stream ribbon at bottom of deep valleys
          if (isDryValley && x === bridgeLevel.gapCells[Math.floor(bridgeLevel.gapCells.length / 2)].x) {
            const stream = new THREE.Mesh(
              trackGeo(new THREE.BoxGeometry(1.15, 0.08, TILE_SIZE + 0.05)),
              waterMat,
            );
            stream.position.set(wpos.x, -1.36, wpos.z);
            group.add(stream);
          }
        } else {
          // Elevated embankment tile
          const bankBlock = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(TILE_SIZE - 0.06, 1.38, TILE_SIZE - 0.06)),
            stoneBankMat,
          );
          bankBlock.position.set(wpos.x, -0.72, wpos.z);
          bankBlock.receiveShadow = true;
          group.add(bankBlock);

          const topTile = new THREE.Mesh(tileGeo, isChecker ? grassTileMatA : grassTileMatB);
          topTile.position.set(wpos.x, -0.01, wpos.z);
          topTile.receiveShadow = true;
          group.add(topTile);
        }
      }
    }

    // Extend the bridge river/lagoon gracefully beyond the board!
    const gapCenterX = (gapMinX + gapMaxX) * 0.5;
    const gapCenterZ = (gapMinZ + gapMaxZ) * 0.5;
    const gapWidth = Math.max(TILE_SIZE * 2, gapMaxX - gapMinX + 0.2);
    const gapDepth = Math.max(TILE_SIZE * 1.4, gapMaxZ - gapMinZ + 0.2);
    if (!isDryValley) {
      if (isHorizontalLagoonBridge) {
        const extLagoon = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(128, gapDepth + 0.8)),
          waterMat,
        );
        extLagoon.rotation.x = -Math.PI / 2;
        extLagoon.position.set(0, -1.14, gapCenterZ);
        group.add(extLagoon);
      } else if (isCornerBayBridge) {
        const extBay = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(66, 66)),
          waterMat,
        );
        extBay.rotation.x = -Math.PI / 2;
        extBay.position.set(gapMinX + 33, -1.14, gapMaxZ - 33);
        group.add(extBay);
      } else {
        const extRiver = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(gapWidth, 128)),
          waterMat,
        );
        extRiver.rotation.x = -Math.PI / 2;
        extRiver.position.set(gapCenterX, -1.14, 0);
        group.add(extRiver);
      }
    }
  }

  // 3. Scenic Winding River & Sparkling Lake Beyond the Board + Cascading Waterfall!
  const lakeCenter = { x: boardHalf + 18, z: -boardHalf - 11 };
  const lakeMesh = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(14.5, 28)),
    waterMat,
  );
  lakeMesh.rotation.x = -Math.PI / 2;
  lakeMesh.scale.set(1.25, 0.85, 1);
  lakeMesh.position.set(lakeCenter.x, 0.08, lakeCenter.z);
  group.add(lakeMesh);

  // Winding scenic river flowing out from the lake across the eastern/northern valley
  const riverPts = [
    new THREE.Vector3(lakeCenter.x - 6, 0.06, lakeCenter.z + 5),
    new THREE.Vector3(boardHalf + 11, 0.06, -4),
    new THREE.Vector3(boardHalf + 14, 0.06, 11),
    new THREE.Vector3(boardHalf + 8, 0.06, 26),
    new THREE.Vector3(boardHalf + 18, 0.06, 46),
  ];
  const riverCurve = new THREE.CatmullRomCurve3(riverPts);
  const riverRibbonGeo = trackGeo(new THREE.TubeGeometry(riverCurve, 32, 2.2, 6, false));
  riverRibbonGeo.scale(1, 0.04, 1);
  const riverRibbon = new THREE.Mesh(riverRibbonGeo, waterMat);
  riverRibbon.position.y = 0.07;
  group.add(riverRibbon);

  // Scenic Rocky Cliff + Cascading Animated Waterfall feeding the lake!
  const waterfallGroup = new THREE.Group();
  const wfX = lakeCenter.x + 11.5;
  const wfZ = lakeCenter.z - 8.5;
  waterfallGroup.position.set(wfX, 0, wfZ);
  waterfallGroup.rotation.y = -Math.PI / 4;

  const cliffMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isSnowy ? 0x8ea3b8 : 0x778290,
      roughness: 0.9,
      flatShading: true,
    }),
  );
  const cliffLeft = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(4.4, 1)), cliffMat);
  cliffLeft.position.set(-3.2, 3.2, -1.2);
  cliffLeft.scale.set(1.1, 1.35, 0.9);
  const cliffRight = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(4.2, 1)), cliffMat);
  cliffRight.position.set(3.2, 3.0, -1.2);
  cliffRight.scale.set(1.1, 1.3, 0.9);
  const cliffBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 7.2, 3.2)), cliffMat);
  cliffBack.position.set(0, 3.4, -2.5);
  waterfallGroup.add(cliffLeft, cliffRight, cliffBack);

  const waterfallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7ce0ff,
      emissive: 0x29b6f6,
      emissiveIntensity: 0.28,
      map: textures.waterAlbedo,
      roughness: 0.15,
      transparent: true,
      opacity: 0.9,
    }),
  );
  const waterfallSheet = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.2, 6.8)),
    waterfallMat,
  );
  waterfallSheet.position.set(0, 3.4, -0.78);
  waterfallGroup.add(waterfallSheet);

  // Animated waterfall foam bubbles at plunge pool
  const foamPuffs: Array<{ mesh: THREE.Mesh; basePos: THREE.Vector3; phase: number }> = [];
  const foamMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.65,
      transparent: true,
      opacity: 0.85,
    }),
  );
  for (let i = 0; i < 8; i++) {
    const fm = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.45 + rand() * 0.25, 8, 6)), foamMat);
    const bp = new THREE.Vector3(-1.3 + (i / 7) * 2.6, 0.3, -0.35 + (rand() - 0.5) * 0.8);
    fm.position.copy(bp);
    waterfallGroup.add(fm);
    foamPuffs.push({ mesh: fm, basePos: bp, phase: rand() * Math.PI * 2 });
  }
  group.add(waterfallGroup);

  // 4. Bobbing Toy Sailboats on the Lake & Canal + Darting Fish!
  const boats: BoatActor[] = [];
  const hullMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe03131, roughness: 0.45 }));
  const hullBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1971c2, roughness: 0.45 }));
  const sailMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff9db, roughness: 0.6 }));
  const mastMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.8 }));

  const makeBoat = (blueHull: boolean) => {
    const b = new THREE.Group();
    const hull = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.1, 0.34, 2.0)),
      blueHull ? hullBlueMat : hullMat,
    );
    hull.position.y = 0.14;
    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 1.85, 6)), mastMat);
    mast.position.set(0, 1.08, 0.1);
    const sail = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.72, 1.45, 3)), sailMat);
    sail.position.set(0, 1.15, -0.05);
    sail.scale.set(0.25, 1, 1.0);
    b.add(hull, mast, sail);
    return b;
  };

  for (let i = 0; i < 2; i++) {
    const boat = makeBoat(i === 1);
    group.add(boat);
    boats.push({
      mesh: boat,
      centerX: lakeCenter.x,
      centerZ: lakeCenter.z,
      radiusX: 5.5 + i * 2.8,
      radiusZ: 3.8 + i * 2.0,
      speed: 0.24 - i * 0.06,
      phase: i * 2.8,
    });
  }

  // If Drawbridge challenge, add a cute canal boat gently bobbing in the canal just south of the drawbridge!
  if (bridgeLevel?.hasDrawbridge) {
    const canalBoat = makeBoat(true);
    const gapCx = (gapMinX + gapMaxX) * 0.5;
    canalBoat.position.set(gapCx, -1.12, boardHalf + 4.2);
    group.add(canalBoat);
    boats.push({
      mesh: canalBoat,
      centerX: gapCx,
      centerZ: boardHalf + 5.2,
      radiusX: 0.6,
      radiusZ: 2.2,
      speed: 0.45,
      phase: 0.5,
    });
  }

  // Jumping fish in the lake
  const fishes: FishActor[] = [];
  const fishMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xff922b, roughness: 0.3 }));
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 8, 6)), fishMat);
    f.scale.set(0.6, 0.7, 1.8);
    const fx = lakeCenter.x + (rand() - 0.5) * 12;
    const fz = lakeCenter.z + (rand() - 0.5) * 8;
    f.position.set(fx, -0.3, fz);
    group.add(f);
    fishes.push({ mesh: f, baseX: fx, baseZ: fz, phase: rand() * Math.PI * 2, speed: 1.4 + rand() * 0.6 });
  }

  // 5. Spinning Windmills & Rotating Water Wheel!
  const windmillBlades: THREE.Group[] = [];
  const windmillCount = world === 'countryside' ? 2 : 1;
  for (let i = 0; i < windmillCount; i++) {
    const wm = new THREE.Group();
    const wx = i === 0 ? -boardHalf - 9.5 : boardHalf + 11.5;
    const wz = i === 0 ? -boardHalf - 6.5 : boardHalf + 8.5;
    const wy = sampleLandscapeHeight(wx, wz, boardHalf, world);
    wm.position.set(wx, wy, wz);
    wm.rotation.y = i === 0 ? 0.55 : -0.65;

    const tower = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.85, 1.35, 4.4, 10)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xfff4e6, roughness: 0.8 })),
    );
    tower.position.y = 2.2;
    tower.castShadow = true;
    wm.add(tower);

    const roof = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(1.18, 1.35, 10)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xe03131, roughness: 0.55 })),
    );
    roof.position.y = 4.95;
    roof.castShadow = true;
    wm.add(roof);

    const hub = new THREE.Group();
    hub.position.set(0, 3.85, 1.05);
    const bladeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd99b5e, roughness: 0.7 }));
    const clothMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff3bf, roughness: 0.65 }));
    for (let b = 0; b < 4; b++) {
      const arm = new THREE.Group();
      arm.rotation.z = (b * Math.PI) / 2;
      const spar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 2.3, 0.08)), bladeMat);
      spar.position.y = 1.15;
      const cloth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 1.65, 0.04)), clothMat);
      cloth.position.set(0.26, 1.32, 0.03);
      arm.add(spar, cloth);
      hub.add(arm);
    }
    wm.add(hub);
    windmillBlades.push(hub);
    group.add(wm);
  }

  // Spinning wooden water wheel beside the river
  const waterWheelGroup = new THREE.Group();
  waterWheelGroup.position.set(boardHalf + 11.4, 0.9, 6.0);
  const wheelRotor = new THREE.Group();
  const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.78 }));
  const rimRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.1, 0.1, 8, 18)), wheelMat);
  wheelRotor.add(rimRing);
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    const paddle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.52, 0.65)), wheelMat);
    paddle.position.set(Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0);
    paddle.rotation.z = a;
    wheelRotor.add(paddle);
  }
  waterWheelGroup.add(wheelRotor);
  group.add(waterWheelGroup);

  // 6. EXPANDED Instanced Forests (Pine & Rounded Cartoon Trees spread far across the 240m world!)
  const treeCount = quality === 'low' ? 75 : quality === 'medium' ? 120 : 165;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.27, 1.35, 7));
  trunkGeo.translate(0, 0.66, 0);
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c5032, roughness: 0.88 }));

  const isPineWorld = world === 'mountain' || isSnowy;
  const foliageGeo = isPineWorld
    ? trackGeo(new THREE.ConeGeometry(1.05, 2.7, 7)).translate(0, 2.1, 0)
    : trackGeo(new THREE.DodecahedronGeometry(0.98, 1)).translate(0, 1.75, 0);
  const foliageMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      flatShading: true,
    }),
  );

  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const foliageInst = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
  trunksInst.castShadow = true;
  foliageInst.castShadow = true;
  foliageInst.receiveShadow = true;

  const treePalette =
    world === 'countryside'
      ? [0x47b854, 0x5fd15a, 0x399e4b, 0x82cf48]
      : world === 'river'
        ? [0x3fb56b, 0x52c77c, 0x2f9e62, 0x74cc5e]
        : world === 'mountain'
          ? [0x2d6a4f, 0x3a7d5c, 0x265c45, 0x4b8f6e]
          : isSnowy
            ? [0x2d6a5e, 0x3c7d70, 0xd9eefc, 0xe8f5ff]
            : [0x2ec4b6, 0x8b5cf6, 0x38b000, 0xd946ef];

  const isOverBridgeWater = (wx: number, wz: number): boolean => {
    if (!bridgeLevel) return false;
    if (isHorizontalLagoonBridge) return wz > gapMinZ - 2.6 && wz < gapMaxZ + 2.6;
    if (isCornerBayBridge) return wx > gapMinX - 2.6 && wz < gapMaxZ + 2.6;
    return wx > gapMinX - 2.6 && wx < gapMaxX + 2.6;
  };

  const treeTransforms: Array<{ x: number; y: number; z: number; s: number; phase: number }> = [];
  for (let i = 0; i < treeCount; i++) {
    let tx = 0;
    let tz = 0;
    let validSpot = false;
    for (let tries = 0; tries < 10; tries++) {
      const angle = rand() * Math.PI * 2;
      const minRadius = boardHalf + 3.8;
      const r = minRadius + Math.pow(rand(), 0.85) * 56;
      tx = Math.cos(angle) * r;
      tz = Math.sin(angle) * r;
      // Avoid placing trees inside the scenic lake or bridge water bays
      const distLake = Math.hypot(tx - lakeCenter.x, tz - lakeCenter.z);
      if (distLake > 15.5 && !isOverBridgeWater(tx, tz)) {
        validSpot = true;
        break;
      }
    }
    const ty = validSpot ? sampleLandscapeHeight(tx, tz, boardHalf, world) : -30;
    const s = 0.85 + rand() * 0.72;
    treeTransforms.push({ x: tx, y: ty, z: tz, s, phase: rand() * Math.PI * 2 });

    _dummy.position.set(tx, ty, tz);
    _dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    _dummy.scale.setScalar(s);
    _dummy.updateMatrix();
    trunksInst.setMatrixAt(i, _dummy.matrix);
    foliageInst.setMatrixAt(i, _dummy.matrix);

    const hex = treePalette[Math.floor(rand() * treePalette.length)];
    _color.setHex(hex);
    foliageInst.setColorAt(i, _color);
  }
  trunksInst.instanceMatrix.needsUpdate = true;
  foliageInst.instanceMatrix.needsUpdate = true;
  if (foliageInst.instanceColor) foliageInst.instanceColor.needsUpdate = true;
  trunksInst.computeBoundingSphere();
  foliageInst.computeBoundingSphere();
  group.add(trunksInst, foliageInst);

  // 7. Instanced Wildflowers / Snow Crystals / Bushes & Boulders
  const flowerCount = quality === 'low' ? 50 : 95;
  const flowerGeo = trackGeo(new THREE.SphereGeometry(0.18, 7, 6));
  const flowerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: world === 'forest' ? 0x6b21a8 : isSnowy ? 0x38bdf8 : 0x000000,
      emissiveIntensity: world === 'forest' ? 0.55 : isSnowy ? 0.25 : 0,
      roughness: 0.45,
    }),
  );
  const flowersInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerPalette =
    world === 'forest'
      ? [0xf472b6, 0x38bdf8, 0xfacc15, 0xc084fc]
      : isSnowy
        ? [0xbae6fd, 0xffffff, 0x7dd3fc, 0xfef08a]
        : [0xff6b6b, 0xffd43b, 0xffffff, 0xff922b, 0xda77f2];

  for (let i = 0; i < flowerCount; i++) {
    let fx = 0;
    let fz = 0;
    let ok = false;
    for (let tries = 0; tries < 8; tries++) {
      const angle = rand() * Math.PI * 2;
      const r = boardHalf + 1.8 + rand() * 34;
      fx = Math.cos(angle) * r;
      fz = Math.sin(angle) * r;
      const distLake = Math.hypot(fx - lakeCenter.x, fz - lakeCenter.z);
      if (distLake > 15.0 && !isOverBridgeWater(fx, fz)) {
        ok = true;
        break;
      }
    }
    const fy = ok ? sampleLandscapeHeight(fx, fz, boardHalf, world) + 0.14 : -30;
    _dummy.position.set(fx, fy, fz);
    _dummy.rotation.set(0, rand() * Math.PI, 0);
    _dummy.scale.setScalar(ok ? 0.75 + rand() * 0.75 : 0.001);
    _dummy.updateMatrix();
    flowersInst.setMatrixAt(i, _dummy.matrix);
    _color.setHex(flowerPalette[Math.floor(rand() * flowerPalette.length)]);
    flowersInst.setColorAt(i, _color);
  }
  flowersInst.instanceMatrix.needsUpdate = true;
  if (flowersInst.instanceColor) flowersInst.instanceColor.needsUpdate = true;
  flowersInst.computeBoundingSphere();
  group.add(flowersInst);

  // Cute wooden pasture fences flanking the cozy cottages
  const fenceMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb07d4f, roughness: 0.8 }));
  const fenceBarGeo = trackGeo(new THREE.BoxGeometry(2.4, 0.1, 0.1));
  const fencePostGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.62, 0.14));
  for (let f = 0; f < 4; f++) {
    const fg = new THREE.Group();
    const ang = (f / 4) * Math.PI * 2 + 0.9;
    const rad = boardHalf + 5.2;
    const fx = Math.cos(ang) * rad;
    const fz = Math.sin(ang) * rad;
    if (isOverBridgeWater(fx, fz)) continue;
    fg.position.set(fx, sampleLandscapeHeight(fx, fz, boardHalf, world) + 0.05, fz);
    fg.rotation.y = -ang;
    for (const px of [-1.1, 0, 1.1]) {
      const post = new THREE.Mesh(fencePostGeo, fenceMat);
      post.position.set(px, 0.3, 0);
      fg.add(post);
    }
    const topRail = new THREE.Mesh(fenceBarGeo, fenceMat);
    topRail.position.y = 0.5;
    const lowRail = new THREE.Mesh(fenceBarGeo, fenceMat);
    lowRail.position.y = 0.25;
    fg.add(topRail, lowRail);
    group.add(fg);
  }

  // 8. Storybook Cottages / Snowy Alpine Chalets & Grand Distant Mountain Range!
  const houseCount = 6;
  const wallColors = isSnowy
    ? [0xfff5e4, 0xf3e5d8, 0xe8f1fa, 0xffe8cc]
    : [0xfff4e6, 0xffe8cc, 0xe7f5ff, 0xf3d9fa];
  const roofColors = isSnowy
    ? [0xf8fbff, 0xe63946, 0x1d4ed8, 0xf8fbff]
    : [0xe03131, 0x1971c2, 0xf08c00, 0x7048e8];

  for (let i = 0; i < houseCount; i++) {
    const angle = (i / houseCount) * Math.PI * 2 + 0.45;
    const r = boardHalf + 6.8 + rand() * 11;
    const hx = Math.cos(angle) * r;
    const hz = Math.sin(angle) * r;
    if (Math.hypot(hx - lakeCenter.x, hz - lakeCenter.z) < 15) continue;
    if (isOverBridgeWater(hx, hz)) continue;

    const hy = sampleLandscapeHeight(hx, hz, boardHalf, world);
    const house = new THREE.Group();
    house.position.set(hx, hy + 0.04, hz);
    house.rotation.y = -angle + Math.PI / 2;

    const hBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.8, 1.35, 1.5)),
      trackMat(new THREE.MeshStandardMaterial({ color: wallColors[i % wallColors.length], roughness: 0.8 })),
    );
    hBody.position.y = 0.68;
    hBody.castShadow = true;
    house.add(hBody);

    const hRoof = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(1.5, 1.05, 4)),
      trackMat(new THREE.MeshStandardMaterial({ color: roofColors[i % roofColors.length], roughness: 0.55 })),
    );
    hRoof.rotation.y = Math.PI / 4;
    hRoof.position.y = 1.82;
    hRoof.castShadow = true;
    house.add(hRoof);

    const hWin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.5, 0.46, 1.54)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffd43b, emissiveIntensity: 0.48 })),
    );
    hWin.position.set(0, 0.8, 0);
    house.add(hWin);

    const hChim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.3, 0.72, 0.3)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb0543a, roughness: 0.85 })),
    );
    hChim.position.set(0.45, 1.9, 0.25);
    house.add(hChim);

    group.add(house);
  }

  // Grand distant mountain range framing the expanded 240m horizon!
  const peakCount = world === 'mountain' || isSnowy ? 20 : 14;
  const farPeakMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: world === 'forest' ? 0x6b6aa3 : isSnowy ? 0x8ba6c4 : 0x7c8ea8,
      roughness: 0.9,
      flatShading: true,
    }),
  );
  const farSnowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: world === 'forest' ? 0xd8c7ff : 0xf4f9ff,
      roughness: 0.72,
      flatShading: true,
    }),
  );
  for (let i = 0; i < peakCount; i++) {
    const a = (i / peakCount) * Math.PI * 2 + 0.15;
    const dist = 62 + rand() * 26;
    const h = (world === 'mountain' || isSnowy ? 22 : 14) + rand() * 12;
    const rad = 11 + rand() * 7;

    const mtn = new THREE.Group();
    mtn.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
    const cone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(rad, h, 7)), farPeakMat);
    cone.position.y = h / 2 - 1.0;
    mtn.add(cone);

    const snow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(rad * 0.46, h * 0.42, 7)), farSnowMat);
    snow.position.y = h * 0.8 - 1.0;
    mtn.add(snow);
    group.add(mtn);
  }

  // 9. Animated Puffy 3D Clouds across the wide sky
  const clouds: CloudActor[] = [];
  const cloudMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );
  const cloudCount = quality === 'low' ? 9 : 16;
  for (let i = 0; i < cloudCount; i++) {
    const cloud = new THREE.Group();
    const puffs = [
      [0, 0, 0, 1.5],
      [-1.3, -0.15, 0.1, 1.1],
      [1.35, -0.2, -0.1, 1.15],
      [0.4, 0.58, 0.15, 1.05],
      [-0.55, 0.45, -0.15, 0.95],
    ];
    for (const [px, py, pz, pr] of puffs) {
      const puff = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(pr, 9, 7)), cloudMat);
      puff.position.set(px, py, pz);
      cloud.add(puff);
    }
    const baseY = 14 + rand() * 8;
    cloud.position.set(-64 + rand() * 128, baseY, -54 + rand() * 90);
    cloud.scale.setScalar(0.95 + rand() * 0.85);
    group.add(cloud);
    clouds.push({ mesh: cloud, speed: 0.7 + rand() * 0.65, baseY, phase: rand() * Math.PI * 2 });
  }

  // 10. Animated Birds & Magical Butterflies
  const flyers: FlyingActor[] = [];
  const flyerCount = quality === 'low' ? 5 : 10;
  const isButterfly = world === 'forest';
  const wingGeo = trackGeo(new THREE.BoxGeometry(isButterfly ? 0.24 : 0.44, 0.04, isButterfly ? 0.28 : 0.16));
  const birdColors = isButterfly
    ? [0xff6b9d, 0x38bdf8, 0xfacc15, 0xc084fc]
    : [0xffffff, 0xffd43b, 0x74c0fc];

  for (let i = 0; i < flyerCount; i++) {
    const flyer = new THREE.Group();
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: birdColors[i % birdColors.length],
        emissive: isButterfly ? birdColors[i % birdColors.length] : 0x000000,
        emissiveIntensity: isButterfly ? 0.45 : 0,
        roughness: 0.45,
      }),
    );
    const body = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.1, 8, 6)), mat);
    body.scale.set(0.8, 0.7, 1.8);
    flyer.add(body);

    const wingL = new THREE.Mesh(wingGeo, mat);
    wingL.position.x = isButterfly ? -0.14 : -0.22;
    const wingR = new THREE.Mesh(wingGeo, mat);
    wingR.position.x = isButterfly ? 0.14 : 0.22;
    flyer.add(wingL, wingR);

    group.add(flyer);
    flyers.push({
      mesh: flyer,
      wingL,
      wingR,
      radius: isButterfly ? 3 + rand() * 9 : 10 + rand() * 14,
      speed: (isButterfly ? 0.9 : 0.42) + rand() * 0.35,
      height: isButterfly ? 1.6 + rand() * 2.5 : 7.0 + rand() * 5.0,
      phase: rand() * Math.PI * 2,
      centerX: (rand() - 0.5) * 14,
      centerZ: (rand() - 0.5) * 14,
    });
  }

  // 11. Cute Animated Idle Animals (Sheep, Ducks, Snowy Penguins!)
  const animals: AnimalActor[] = [];
  const animalCount = 6;
  const woolMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.9 }));
  const duckMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffd43b, roughness: 0.4 }));
  const beakMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf76707, roughness: 0.4 }));
  const darkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2d3436, roughness: 0.7 }));

  for (let i = 0; i < animalCount; i++) {
    const aGroup = new THREE.Group();
    const isDuck = world === 'river';
    if (isDuck) {
      const body = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.26, 10, 8)), duckMat);
      body.scale.set(1, 0.75, 1.3);
      body.position.y = 0.16;
      const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.17, 10, 8)), duckMat);
      head.position.set(0, 0.38, 0.22);
      const beak = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.07, 0.16, 6)).rotateX(Math.PI / 2), beakMat);
      beak.position.set(0, 0.36, 0.4);
      aGroup.add(body, head, beak);
    } else if (isSnowy) {
      // Adorable winter penguin!
      const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.55, 10)), darkMat);
      body.position.y = 0.28;
      const belly = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.19, 10, 8)), woolMat);
      belly.position.set(0, 0.26, 0.1);
      const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.17, 10, 8)), darkMat);
      head.position.set(0, 0.62, 0);
      const beak = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.06, 0.14, 6)).rotateX(Math.PI / 2), beakMat);
      beak.position.set(0, 0.6, 0.2);
      aGroup.add(body, belly, head, beak);
    } else {
      const body = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.32, 1)), woolMat);
      body.scale.set(1, 0.85, 1.25);
      body.position.y = 0.34;
      body.castShadow = true;
      const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 10, 8)), darkMat);
      head.position.set(0, 0.42, 0.36);
      const legGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 6));
      for (const [lx, lz] of [
        [-0.14, -0.18],
        [0.14, -0.18],
        [-0.14, 0.18],
        [0.14, 0.18],
      ] as Array<[number, number]>) {
        const leg = new THREE.Mesh(legGeo, darkMat);
        leg.position.set(lx, 0.12, lz);
        aGroup.add(leg);
      }
      aGroup.add(body, head);
    }

    const ang = (i / animalCount) * Math.PI * 2 + 1.1;
    const rad = boardHalf + 2.8 + rand() * 5.2;
    const ax = Math.cos(ang) * rad;
    const az = Math.sin(ang) * rad;
    if (isOverBridgeWater(ax, az)) continue;
    const ay = sampleLandscapeHeight(ax, az, boardHalf, world) + 0.04;
    aGroup.position.set(ax, ay, az);
    aGroup.rotation.y = rand() * Math.PI * 2;
    group.add(aGroup);
    animals.push({ mesh: aGroup, baseY: ay, phase: rand() * Math.PI * 2, isDuck });
  }

  // 12. Gentle Snowfall Particles for World 5 Snowy Wonderland!
  let snowInst: THREE.InstancedMesh | null = null;
  const snowFlakes: Array<{ x: number; y: number; z: number; spd: number; phase: number }> = [];
  if (isSnowy) {
    const snowCount = quality === 'low' ? 40 : 80;
    const snowGeo = trackGeo(new THREE.OctahedronGeometry(0.1, 0));
    const snowMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }),
    );
    snowInst = new THREE.InstancedMesh(snowGeo, snowMat, snowCount);
    snowInst.frustumCulled = false;
    for (let i = 0; i < snowCount; i++) {
      snowFlakes.push({
        x: (rand() - 0.5) * 44,
        y: rand() * 18,
        z: (rand() - 0.5) * 44,
        spd: 1.4 + rand() * 1.4,
        phase: rand() * Math.PI * 2,
      });
    }
    group.add(snowInst);
  }

  // 13. Zero-GC Pooled Volumetric Chimney Smoke
  const SMOKE_POOL_SIZE = 44;
  const smokeGeo = trackGeo(new THREE.DodecahedronGeometry(0.24, 1));
  const smokeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  const smokeInst = new THREE.InstancedMesh(smokeGeo, smokeMat, SMOKE_POOL_SIZE);
  smokeInst.frustumCulled = false;
  const smokePool: SmokeParticle[] = Array.from({ length: SMOKE_POOL_SIZE }, () => ({
    active: false,
    age: 0,
    life: 1.4,
    x: 0,
    y: -100,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    scale: 0,
  }));
  let smokeCursor = 0;
  for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
    _dummy.position.set(0, -100, 0);
    _dummy.scale.setScalar(0.001);
    _dummy.updateMatrix();
    smokeInst.setMatrixAt(i, _dummy.matrix);
  }
  smokeInst.instanceMatrix.needsUpdate = true;
  group.add(smokeInst);

  // 14. Zero-GC Pooled Celebration & Bridge Construction Sparkle Confetti Burst
  const CONFETTI_POOL = 54;
  const confettiGeo = trackGeo(new THREE.OctahedronGeometry(0.16, 0));
  const confettiMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x332200,
      roughness: 0.3,
    }),
  );
  const confettiInst = new THREE.InstancedMesh(confettiGeo, confettiMat, CONFETTI_POOL);
  confettiInst.frustumCulled = false;
  const confettiPalette = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0x9b5de5];
  const confettiPool: ConfettiParticle[] = Array.from({ length: CONFETTI_POOL }, () => ({
    active: false,
    age: 0,
    life: 2.0,
    x: 0,
    y: -100,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
  }));
  for (let i = 0; i < CONFETTI_POOL; i++) {
    _dummy.position.set(0, -100, 0);
    _dummy.scale.setScalar(0.001);
    _dummy.updateMatrix();
    confettiInst.setMatrixAt(i, _dummy.matrix);
    _color.setHex(confettiPalette[i % confettiPalette.length]);
    confettiInst.setColorAt(i, _color);
  }
  confettiInst.instanceMatrix.needsUpdate = true;
  if (confettiInst.instanceColor) confettiInst.instanceColor.needsUpdate = true;
  group.add(confettiInst);

  const spawnSmoke = (worldPos: THREE.Vector3, colorHex: string) => {
    const p = smokePool[smokeCursor];
    const idx = smokeCursor;
    smokeCursor = (smokeCursor + 1) % SMOKE_POOL_SIZE;
    p.active = true;
    p.age = 0;
    p.life = 1.25 + Math.random() * 0.5;
    p.x = worldPos.x + (Math.random() - 0.5) * 0.1;
    p.y = worldPos.y;
    p.z = worldPos.z + (Math.random() - 0.5) * 0.1;
    p.vx = (Math.random() - 0.5) * 0.35 + 0.15;
    p.vy = 1.25 + Math.random() * 0.45;
    p.vz = (Math.random() - 0.5) * 0.35;
    p.scale = 0.45;
    _color.set(colorHex);
    smokeInst.setColorAt(idx, _color);
    if (smokeInst.instanceColor) smokeInst.instanceColor.needsUpdate = true;
  };

  const triggerCelebrationBurst = (center: THREE.Vector3) => {
    for (let i = 0; i < CONFETTI_POOL; i++) {
      const p = confettiPool[i];
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.8;
      p.active = true;
      p.age = 0;
      p.life = 1.8 + Math.random() * 0.9;
      p.x = center.x + (Math.random() - 0.5) * 1.4;
      p.y = center.y + 1.0;
      p.z = center.z + (Math.random() - 0.5) * 1.4;
      p.vx = Math.cos(ang) * spd;
      p.vy = 5.0 + Math.random() * 4.2;
      p.vz = Math.sin(ang) * spd;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
    }
  };

  const update = (dt: number, elapsed: number) => {
    // Animate river & waterfall water flow
    textures.waterAlbedo.offset.x = (elapsed * 0.14) % 1;
    textures.waterAlbedo.offset.y = (elapsed * 0.18) % 1;

    // Waterfall plunge-pool foam pulsing
    for (const f of foamPuffs) {
      f.mesh.position.y = f.basePos.y + Math.sin(elapsed * 5.2 + f.phase) * 0.2;
      const sc = 0.85 + Math.sin(elapsed * 4.2 + f.phase) * 0.25;
      f.mesh.scale.setScalar(sc);
    }

    // Spinning windmill blades & water wheel
    for (const hub of windmillBlades) {
      hub.rotation.z -= dt * 0.85;
    }
    wheelRotor.rotation.z -= dt * 1.2;

    // Sailboats gliding & gently rocking
    for (const b of boats) {
      const a = elapsed * b.speed + b.phase;
      const bx = b.centerX + Math.cos(a) * b.radiusX;
      const bz = b.centerZ + Math.sin(a) * b.radiusZ;
      const vx = -Math.sin(a) * b.radiusX;
      const vz = Math.cos(a) * b.radiusZ;
      b.mesh.position.x = bx;
      b.mesh.position.z = bz;
      b.mesh.rotation.y = Math.atan2(vx, vz);
      b.mesh.rotation.z = Math.sin(elapsed * 2.1 + b.phase) * 0.08;
    }

    // Jumping fish arcs
    for (const f of fishes) {
      const cycle = (elapsed * f.speed + f.phase) % (Math.PI * 2);
      if (cycle < Math.PI * 0.45) {
        const u = cycle / (Math.PI * 0.45);
        f.mesh.visible = true;
        f.mesh.position.set(
          f.baseX + (u - 0.5) * 1.4,
          0.08 + Math.sin(u * Math.PI) * 0.95,
          f.baseZ,
        );
        f.mesh.rotation.x = -(u - 0.5) * 1.4;
      } else {
        f.mesh.visible = false;
      }
    }

    // Gentle tree foliage breeze sway
    for (let i = 0; i < treeTransforms.length; i++) {
      const t = treeTransforms[i];
      _dummy.position.set(t.x, t.y, t.z);
      _dummy.rotation.set(
        Math.sin(elapsed * 1.5 + t.phase) * 0.032,
        t.phase,
        Math.cos(elapsed * 1.2 + t.phase) * 0.032,
      );
      _dummy.scale.setScalar(t.s);
      _dummy.updateMatrix();
      foliageInst.setMatrixAt(i, _dummy.matrix);
    }
    foliageInst.instanceMatrix.needsUpdate = true;

    // Drifting clouds across wide sky
    for (const c of clouds) {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 74) c.mesh.position.x = -74;
      c.mesh.position.y = c.baseY + Math.sin(elapsed * 0.55 + c.phase) * 0.3;
    }

    // Gently bobbing hot-air balloons
    for (const b of balloons) {
      b.mesh.position.y = b.baseY + Math.sin(elapsed * 0.75 + b.phase) * 1.1;
      b.mesh.position.x = b.baseX + Math.sin(elapsed * b.speed + b.phase) * 3.5;
      b.mesh.rotation.y = Math.sin(elapsed * 0.4 + b.phase) * 0.35;
    }

    // Soaring birds & fluttering butterflies
    for (const f of flyers) {
      const ang = elapsed * f.speed + f.phase;
      const nx = f.centerX + Math.cos(ang) * f.radius;
      const nz = f.centerZ + Math.sin(ang) * f.radius;
      f.mesh.position.set(nx, f.height + Math.sin(elapsed * 2.4 + f.phase) * 0.35, nz);
      f.mesh.rotation.y = -ang;
      const flap = Math.sin(elapsed * (isButterfly ? 16 : 9) + f.phase) * 0.65;
      f.wingL.rotation.z = flap;
      f.wingR.rotation.z = -flap;
    }

    // Idle cute animals
    for (const a of animals) {
      a.mesh.position.y = a.baseY + Math.abs(Math.sin(elapsed * 2.2 + a.phase)) * (a.isDuck ? 0.06 : 0.1);
      a.mesh.rotation.y += Math.sin(elapsed * 0.7 + a.phase) * 0.25 * dt;
    }

    // Gentle snowfall in Snowy Wonderland
    if (snowInst) {
      for (let i = 0; i < snowFlakes.length; i++) {
        const s = snowFlakes[i];
        s.y -= s.spd * dt;
        if (s.y < 0.2) s.y = 18;
        _dummy.position.set(
          s.x + Math.sin(elapsed + s.phase) * 0.8,
          s.y,
          s.z + Math.cos(elapsed * 0.8 + s.phase) * 0.8,
        );
        _dummy.rotation.set(elapsed, elapsed * 0.7, 0);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        snowInst.setMatrixAt(i, _dummy.matrix);
      }
      snowInst.instanceMatrix.needsUpdate = true;
    }

    // Pooled chimney smoke
    let smokeDirty = false;
    for (let i = 0; i < SMOKE_POOL_SIZE; i++) {
      const p = smokePool[i];
      if (!p.active) continue;
      smokeDirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
      } else {
        const u = p.age / p.life;
        p.x += p.vx * dt;
        p.y += p.vy * dt * (1 - u * 0.4);
        p.z += p.vz * dt;
        const sc = (0.35 + u * 1.45) * (1 - Math.pow(u, 2.2));
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(p.age * 0.7, p.age * 0.5, 0);
        _dummy.scale.setScalar(Math.max(0.01, sc));
      }
      _dummy.updateMatrix();
      smokeInst.setMatrixAt(i, _dummy.matrix);
    }
    if (smokeDirty) smokeInst.instanceMatrix.needsUpdate = true;

    // Pooled confetti / sparkle bursts
    let confDirty = false;
    for (let i = 0; i < CONFETTI_POOL; i++) {
      const p = confettiPool[i];
      if (!p.active) continue;
      confDirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
      } else {
        p.vy -= 9.2 * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.1, p.y + p.vy * dt);
        p.z += p.vz * dt;
        p.rx += 5 * dt;
        p.ry += 4 * dt;
        const sc = 1 - p.age / p.life;
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(p.rx, p.ry, 0);
        _dummy.scale.setScalar(Math.max(0.01, sc));
      }
      _dummy.updateMatrix();
      confettiInst.setMatrixAt(i, _dummy.matrix);
    }
    if (confDirty) confettiInst.instanceMatrix.needsUpdate = true;
  };

  return {
    group,
    interactableTiles,
    update,
    spawnSmoke,
    triggerCelebrationBurst,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
