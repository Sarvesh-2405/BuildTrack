import * as THREE from 'three';
import { WORLD_THEMES, type LevelDefinition, type TerrainType, type WorldId } from '../data/trackTypes';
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

export function buildLivingWorld(
  world: WorldId,
  level: LevelDefinition | null,
  textures: ProceduralTextureSet,
  quality: 'low' | 'medium' | 'high',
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

  const rand = mulberry32(level ? level.decorSeed : 777);
  const gridSize = level ? level.gridSize : 6;
  const boardHalf = (gridSize * TILE_SIZE) / 2;

  // 1. Extended Undulating Landscape Ground (88 x 88m) — flat under board, rolling gentle hills around perimeter!
  const groundGeo = trackGeo(new THREE.PlaneGeometry(92, 92, 42, 42));
  groundGeo.rotateX(-Math.PI / 2);
  const posAttr = groundGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const distFromBoard = Math.max(Math.abs(vx) - (boardHalf + 1.8), Math.abs(vz) - (boardHalf + 1.8), 0);
    if (distFromBoard > 0) {
      const hillFactor = Math.min(1, distFromBoard / 10);
      const heightBoost = world === 'mountain' ? 4.8 : world === 'forest' ? 2.4 : 2.1;
      const h =
        (Math.sin(vx * 0.14 + 0.5) * Math.cos(vz * 0.13) * 0.5 + 0.55) *
        hillFactor *
        heightBoost;
      posAttr.setY(i, -0.06 + h);
    } else {
      posAttr.setY(i, -0.06);
    }
  }
  groundGeo.computeVertexNormals();

  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(theme.groundColor),
      map: textures.grassAlbedo,
      bumpMap: textures.grassBump,
      bumpScale: 0.04,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // 2. Toy Wooden Board Frame & Interactive Puzzle Grid Cells
  const terrainMap = new Map<string, TerrainType>();
  if (level) {
    for (const t of level.terrain) {
      terrainMap.set(`${t.x},${t.z}`, t.type);
    }
  }

  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.waterAlbedo,
      roughness: 0.18,
      metalness: 0.12,
    }),
  );

  if (level) {
    // Warm wooden railway tabletop trim around the puzzle grid
    const frameW = gridSize * TILE_SIZE + 0.7;
    const frameMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.woodAlbedo,
        roughness: 0.72,
        metalness: 0.04,
      }),
    );
    const rimThickness = 0.34;
    const rimH = 0.24;
    const rimGeos = [
      { w: frameW, d: rimThickness, x: 0, z: -frameW / 2 + rimThickness / 2 },
      { w: frameW, d: rimThickness, x: 0, z: frameW / 2 - rimThickness / 2 },
      { w: rimThickness, d: frameW - rimThickness * 2, x: -frameW / 2 + rimThickness / 2, z: 0 },
      { w: rimThickness, d: frameW - rimThickness * 2, x: frameW / 2 - rimThickness / 2, z: 0 },
    ];
    for (const r of rimGeos) {
      const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(r.w, rimH, r.d)), frameMat);
      m.position.set(r.x, 0.04, r.z);
      m.receiveShadow = true;
      m.castShadow = true;
      group.add(m);
    }

    const tileGeo = trackGeo(new THREE.BoxGeometry(TILE_SIZE - 0.08, 0.04, TILE_SIZE - 0.08));
    const grassTileMatA = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(theme.groundColor).offsetHSL(0, 0.06, -0.08),
        roughness: 0.92,
      }),
    );
    const grassTileMatB = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(theme.groundColor).offsetHSL(0, 0.03, -0.13),
        roughness: 0.92,
      }),
    );
    const mountainBaseMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: world === 'forest' ? 0x625a8c : 0x76808f,
        roughness: 0.9,
        flatShading: true,
      }),
    );
    const mountainRockMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: world === 'forest' ? 0x56507d : 0x6d7785,
        roughness: 0.88,
        flatShading: true,
      }),
    );
    const slotBorderMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffe066,
        emissive: 0xffb703,
        emissiveIntensity: 0.48,
        roughness: 0.45,
        transparent: true,
        opacity: 0.85,
      }),
    );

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
        if (tType === 'river') {
          tileMesh = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(TILE_SIZE, 0.05, TILE_SIZE)),
            waterMat,
          );
          tileMesh.position.set(wpos.x, -0.07, wpos.z);
          // Riverbank stone borders
          const bankGeo = trackGeo(new THREE.BoxGeometry(TILE_SIZE, 0.12, 0.14));
          const bankMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb8a98e, roughness: 0.9 }));
          for (const sz of [-TILE_SIZE / 2 + 0.07, TILE_SIZE / 2 - 0.07]) {
            const b = new THREE.Mesh(bankGeo, bankMat);
            b.position.set(wpos.x, -0.02, wpos.z + sz);
            group.add(b);
          }
        } else if (tType === 'mountain') {
          tileMesh = new THREE.Mesh(tileGeo, mountainBaseMat);
          tileMesh.position.set(wpos.x, -0.01, wpos.z);

          // Off-path scenic mountain peaks vs buildable tunnel rock outcrops
          if (!solutionSet.has(`${x},${z}`) && !fixedSet.has(`${x},${z}`)) {
            const peak = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.95, 1.85, 7)), mountainRockMat);
            peak.position.set(wpos.x, 0.92, wpos.z);
            peak.castShadow = true;
            group.add(peak);

            const cap = new THREE.Mesh(
              trackGeo(new THREE.ConeGeometry(0.42, 0.56, 7)),
              trackMat(new THREE.MeshStandardMaterial({ color: world === 'forest' ? 0xd0bfff : 0xf8f9fa, roughness: 0.7, flatShading: true })),
            );
            cap.position.set(wpos.x, 1.56, wpos.z);
            group.add(cap);
          } else {
            // Subtle rocky boulders at the corners signaling a tunnel goes here!
            for (const [ox, oz] of [
              [-0.82, -0.82],
              [0.82, -0.82],
              [-0.82, 0.82],
              [0.82, 0.82],
            ] as Array<[number, number]>) {
              const boulder = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.32, 0)), mountainRockMat);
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

        // Gentle guiding corner frame on empty solution slots so young children spot missing spots naturally!
        if (solutionSet.has(`${x},${z}`)) {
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
  }

  // 3. Instanced Perimeter Trees (Multi-part: Trunk InstancedMesh + Foliage InstancedMesh with color/scale variation)
  const treeCount = quality === 'low' ? 36 : quality === 'medium' ? 58 : 82;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.26, 1.25, 8));
  trunkGeo.translate(0, 0.62, 0);
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c5032, roughness: 0.88 }));

  const foliageGeo =
    world === 'mountain'
      ? trackGeo(new THREE.ConeGeometry(0.95, 2.35, 7)).translate(0, 1.95, 0)
      : trackGeo(new THREE.DodecahedronGeometry(0.92, 1)).translate(0, 1.65, 0);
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
          : [0x2ec4b6, 0x8b5cf6, 0x38b000, 0xd946ef];

  const treeTransforms: Array<{ x: number; y: number; z: number; s: number; phase: number }> = [];
  for (let i = 0; i < treeCount; i++) {
    const angle = rand() * Math.PI * 2;
    const minRadius = boardHalf + 3.2;
    const r = minRadius + rand() * 19;
    const tx = Math.cos(angle) * r;
    const tz = Math.sin(angle) * r;
    const distOut = Math.max(Math.abs(tx) - (boardHalf + 1.8), Math.abs(tz) - (boardHalf + 1.8), 0);
    const hillFactor = Math.min(1, distOut / 10);
    const heightBoost = world === 'mountain' ? 4.8 : world === 'forest' ? 2.4 : 2.1;
    const ty =
      distOut > 0
        ? -0.06 + (Math.sin(tx * 0.14 + 0.5) * Math.cos(tz * 0.13) * 0.5 + 0.55) * hillFactor * heightBoost
        : -0.06;
    const s = 0.85 + rand() * 0.45;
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

  // 4. Instanced Wildflowers / Glowing Magical Mushrooms
  const flowerCount = quality === 'low' ? 40 : 75;
  const flowerGeo = trackGeo(new THREE.SphereGeometry(0.16, 7, 6));
  const flowerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: world === 'forest' ? 0x6b21a8 : 0x000000,
      emissiveIntensity: world === 'forest' ? 0.55 : 0,
      roughness: 0.45,
    }),
  );
  const flowersInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerPalette =
    world === 'forest'
      ? [0xf472b6, 0x38bdf8, 0xfacc15, 0xc084fc]
      : [0xff6b6b, 0xffd43b, 0xffffff, 0xff922b, 0xda77f2];

  for (let i = 0; i < flowerCount; i++) {
    const angle = rand() * Math.PI * 2;
    const r = boardHalf + 1.4 + rand() * 14;
    const fx = Math.cos(angle) * r;
    const fz = Math.sin(angle) * r;
    const distOut = Math.max(Math.abs(fx) - (boardHalf + 1.8), Math.abs(fz) - (boardHalf + 1.8), 0);
    const hillFactor = Math.min(1, distOut / 10);
    const heightBoost = world === 'mountain' ? 4.8 : world === 'forest' ? 2.4 : 2.1;
    const fy =
      distOut > 0
        ? 0.08 + (Math.sin(fx * 0.14 + 0.5) * Math.cos(fz * 0.13) * 0.5 + 0.55) * hillFactor * heightBoost
        : 0.08;
    _dummy.position.set(fx, fy, fz);
    _dummy.rotation.set(0, rand() * Math.PI, 0);
    _dummy.scale.setScalar(0.7 + rand() * 0.7);
    _dummy.updateMatrix();
    flowersInst.setMatrixAt(i, _dummy.matrix);
    _color.setHex(flowerPalette[Math.floor(rand() * flowerPalette.length)]);
    flowersInst.setColorAt(i, _color);
  }
  flowersInst.instanceMatrix.needsUpdate = true;
  if (flowersInst.instanceColor) flowersInst.instanceColor.needsUpdate = true;
  flowersInst.computeBoundingSphere();
  group.add(flowersInst);

  // 5. Storybook Cottages & Distant Scenic Mountains
  const houseCount = world === 'mountain' ? 3 : 4;
  const wallColors = [0xfff4e6, 0xffe8cc, 0xe7f5ff, 0xf3d9fa];
  const roofColors = [0xe03131, 0x1971c2, 0xf08c00, 0x7048e8];
  for (let i = 0; i < houseCount; i++) {
    const angle = (i / houseCount) * Math.PI * 2 + 0.55;
    const r = boardHalf + 5.6 + rand() * 3.5;
    const hx = Math.cos(angle) * r;
    const hz = Math.sin(angle) * r;

    const house = new THREE.Group();
    house.position.set(hx, 0.35, hz);
    house.rotation.y = -angle + Math.PI / 2;

    const hBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.6, 1.2, 1.4)),
      trackMat(new THREE.MeshStandardMaterial({ color: wallColors[i % wallColors.length], roughness: 0.8 })),
    );
    hBody.position.y = 0.6;
    hBody.castShadow = true;
    house.add(hBody);

    const hRoof = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(1.35, 0.95, 4)),
      trackMat(new THREE.MeshStandardMaterial({ color: roofColors[i % roofColors.length], roughness: 0.55 })),
    );
    hRoof.rotation.y = Math.PI / 4;
    hRoof.position.y = 1.65;
    hRoof.castShadow = true;
    house.add(hRoof);

    const hWin = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.45, 0.42, 1.44)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffd43b, emissiveIntensity: 0.4 })),
    );
    hWin.position.set(0, 0.72, 0);
    house.add(hWin);

    const hChim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.65, 0.28)),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xb0543a, roughness: 0.85 })),
    );
    hChim.position.set(0.42, 1.75, 0.25);
    house.add(hChim);

    group.add(house);
  }

  // Distant scenic mountain range framing the horizon
  const peakCount = world === 'mountain' ? 14 : 9;
  const farPeakMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: world === 'forest' ? 0x6b6aa3 : 0x7c8ea8,
      roughness: 0.9,
      flatShading: true,
    }),
  );
  const farSnowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: world === 'forest' ? 0xd8c7ff : 0xf4f8fc,
      roughness: 0.75,
      flatShading: true,
    }),
  );
  for (let i = 0; i < peakCount; i++) {
    const a = (i / peakCount) * Math.PI * 2 + 0.2;
    const dist = 30 + rand() * 8;
    const h = (world === 'mountain' ? 11 : 7) + rand() * 5;
    const rad = 5.5 + rand() * 3.5;

    const mtn = new THREE.Group();
    mtn.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
    const cone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(rad, h, 7)), farPeakMat);
    cone.position.y = h / 2 - 0.5;
    mtn.add(cone);

    const snow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(rad * 0.42, h * 0.36, 7)), farSnowMat);
    snow.position.y = h * 0.82 - 0.5;
    mtn.add(snow);
    group.add(mtn);
  }

  // 6. Animated Puffy 3D Clouds
  const clouds: CloudActor[] = [];
  const cloudMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );
  const cloudCount = quality === 'low' ? 6 : 10;
  for (let i = 0; i < cloudCount; i++) {
    const cloud = new THREE.Group();
    const puffs = [
      [0, 0, 0, 1.3],
      [-1.1, -0.15, 0.1, 0.95],
      [1.15, -0.2, -0.1, 1.0],
      [0.35, 0.5, 0.15, 0.9],
      [-0.5, 0.4, -0.15, 0.85],
    ];
    for (const [px, py, pz, pr] of puffs) {
      const puff = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(pr, 10, 8)), cloudMat);
      puff.position.set(px, py, pz);
      cloud.add(puff);
    }
    const baseY = 12 + rand() * 5;
    cloud.position.set(-28 + rand() * 56, baseY, -24 + rand() * 36);
    cloud.scale.setScalar(0.85 + rand() * 0.65);
    group.add(cloud);
    clouds.push({ mesh: cloud, speed: 0.55 + rand() * 0.5, baseY, phase: rand() * Math.PI * 2 });
  }

  // 7. Animated Birds / Magical Butterflies
  const flyers: FlyingActor[] = [];
  const flyerCount = quality === 'low' ? 4 : 8;
  const isButterfly = world === 'forest';
  const wingGeo = trackGeo(new THREE.BoxGeometry(isButterfly ? 0.24 : 0.42, 0.04, isButterfly ? 0.28 : 0.16));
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
      radius: isButterfly ? 2.5 + rand() * 7 : 8 + rand() * 9,
      speed: (isButterfly ? 0.9 : 0.42) + rand() * 0.35,
      height: isButterfly ? 1.5 + rand() * 2.4 : 6.5 + rand() * 4.5,
      phase: rand() * Math.PI * 2,
      centerX: (rand() - 0.5) * 6,
      centerZ: (rand() - 0.5) * 6,
    });
  }

  // 8. Cute Animated Idle Animals (Fluffy Sheep, Yellow Ducks, Woodland Bunnies)
  const animals: AnimalActor[] = [];
  const animalCount = 5;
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
    } else {
      // Adorable fluffy cartoon sheep / bunny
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
    const rad = boardHalf + 2.2 + rand() * 3.2;
    const ax = Math.cos(ang) * rad;
    const az = Math.sin(ang) * rad;
    aGroup.position.set(ax, 0.02, az);
    aGroup.rotation.y = rand() * Math.PI * 2;
    group.add(aGroup);
    animals.push({ mesh: aGroup, baseY: 0.02, phase: rand() * Math.PI * 2, isDuck });
  }

  // 9. Zero-GC Pooled Volumetric Chimney Smoke (InstancedMesh ring buffer)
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

  // 10. Zero-GC Pooled Celebration Confetti Burst
  const CONFETTI_POOL = 48;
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
    smokeInst.setColorAt(smokeCursor === 0 ? SMOKE_POOL_SIZE - 1 : smokeCursor - 1, _color);
    if (smokeInst.instanceColor) smokeInst.instanceColor.needsUpdate = true;
  };

  const triggerCelebrationBurst = (center: THREE.Vector3) => {
    for (let i = 0; i < CONFETTI_POOL; i++) {
      const p = confettiPool[i];
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.5;
      p.active = true;
      p.age = 0;
      p.life = 1.8 + Math.random() * 0.9;
      p.x = center.x + (Math.random() - 0.5) * 1.2;
      p.y = center.y + 1.0;
      p.z = center.z + (Math.random() - 0.5) * 1.2;
      p.vx = Math.cos(ang) * spd;
      p.vy = 5.0 + Math.random() * 4.0;
      p.vz = Math.sin(ang) * spd;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
    }
  };

  const update = (dt: number, elapsed: number) => {
    // Animate river water flow
    textures.waterAlbedo.offset.x = (elapsed * 0.14) % 1;
    textures.waterAlbedo.offset.y = (elapsed * 0.08) % 1;

    // Gentle tree foliage breeze sway
    for (let i = 0; i < treeTransforms.length; i++) {
      const t = treeTransforms[i];
      _dummy.position.set(t.x, t.y, t.z);
      _dummy.rotation.set(
        Math.sin(elapsed * 1.6 + t.phase) * 0.035,
        t.phase,
        Math.cos(elapsed * 1.3 + t.phase) * 0.035,
      );
      _dummy.scale.setScalar(t.s);
      _dummy.updateMatrix();
      foliageInst.setMatrixAt(i, _dummy.matrix);
    }
    foliageInst.instanceMatrix.needsUpdate = true;

    // Drifting clouds
    for (const c of clouds) {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 34) c.mesh.position.x = -34;
      c.mesh.position.y = c.baseY + Math.sin(elapsed * 0.6 + c.phase) * 0.25;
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

    // Idle cute animals gently hopping / bobbing
    for (const a of animals) {
      a.mesh.position.y = a.baseY + Math.abs(Math.sin(elapsed * 2.2 + a.phase)) * (a.isDuck ? 0.06 : 0.1);
      a.mesh.rotation.y += Math.sin(elapsed * 0.7 + a.phase) * 0.25 * dt;
    }

    // Update pooled chimney smoke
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

    // Update pooled celebration confetti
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
