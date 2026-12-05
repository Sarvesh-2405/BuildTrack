import * as THREE from 'three';
import type { CellTrackType, PlaceableTrackType, WorldId } from '../data/trackTypes';
import type { ProceduralTextureSet } from './ProceduralTextures';
import { TILE_SIZE } from './PathFinder';

const RAIL_GAUGE_HALF = 0.42;
const RAIL_TOP_Y = 0.14;

export interface TrackMaterialsCache {
  woodMat: THREE.MeshStandardMaterial;
  steelMat: THREE.MeshStandardMaterial;
  ballastMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  bridgeRedMat: THREE.MeshStandardMaterial;
  bridgeDeckMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  mountainRockMat: THREE.MeshStandardMaterial;
  mountainSnowMat: THREE.MeshStandardMaterial;
  tunnelDarkMat: THREE.MeshStandardMaterial;
  stationWallMat: THREE.MeshStandardMaterial;
  stationStartRoofMat: THREE.MeshStandardMaterial;
  stationEndRoofMat: THREE.MeshStandardMaterial;
  lanternMat: THREE.MeshStandardMaterial;
  glowMat: THREE.MeshStandardMaterial;
  ghostValidMat: THREE.MeshStandardMaterial;
  ghostInvalidMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createTrackMaterials(
  textures: ProceduralTextureSet,
  world: WorldId,
): TrackMaterialsCache {
  const mountainColor =
    world === 'forest' ? 0x67658c : world === 'mountain' ? 0x7b8594 : 0x878e99;
  const snowColor = world === 'forest' ? 0xc0a6f5 : 0xf4f7fb;

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.78,
    metalness: 0.04,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xd8e0ea,
    roughness: 0.22,
    metalness: 0.86,
  });
  const ballastMat = new THREE.MeshStandardMaterial({
    color: 0xc2b299,
    roughness: 0.92,
    metalness: 0.0,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf4be3b,
    roughness: 0.28,
    metalness: 0.82,
  });
  const bridgeRedMat = new THREE.MeshStandardMaterial({
    color: 0xd93838,
    roughness: 0.42,
    metalness: 0.18,
  });
  const bridgeDeckMat = new THREE.MeshStandardMaterial({
    color: 0xb07d4f,
    map: textures.woodAlbedo,
    roughness: 0.75,
    metalness: 0.05,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.06,
    roughness: 0.86,
    metalness: 0.04,
  });
  const mountainRockMat = new THREE.MeshStandardMaterial({
    color: mountainColor,
    roughness: 0.88,
    metalness: 0.05,
    flatShading: true,
  });
  const mountainSnowMat = new THREE.MeshStandardMaterial({
    color: snowColor,
    roughness: 0.72,
    metalness: 0.02,
    flatShading: true,
  });
  const tunnelDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1b212c,
    roughness: 0.95,
    metalness: 0.0,
  });
  const stationWallMat = new THREE.MeshStandardMaterial({
    color: 0xfff3dc,
    roughness: 0.78,
    metalness: 0.02,
  });
  const stationStartRoofMat = new THREE.MeshStandardMaterial({
    color: 0x2b9348,
    roughness: 0.55,
    metalness: 0.08,
  });
  const stationEndRoofMat = new THREE.MeshStandardMaterial({
    color: 0xe63946,
    roughness: 0.48,
    metalness: 0.08,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfff3bf,
    emissive: 0xffc300,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffe066,
    emissive: 0xffbe0b,
    emissiveIntensity: 1.8,
    transparent: true,
    opacity: 0.0,
    roughness: 0.2,
  });
  const ghostValidMat = new THREE.MeshStandardMaterial({
    color: 0x38d9a9,
    emissive: 0x12b886,
    emissiveIntensity: 0.7,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const ghostInvalidMat = new THREE.MeshStandardMaterial({
    color: 0xff6b6b,
    emissive: 0xf03e3e,
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  const all = [
    woodMat,
    steelMat,
    ballastMat,
    brassMat,
    bridgeRedMat,
    bridgeDeckMat,
    stoneMat,
    mountainRockMat,
    mountainSnowMat,
    tunnelDarkMat,
    stationWallMat,
    stationStartRoofMat,
    stationEndRoofMat,
    lanternMat,
    glowMat,
    ghostValidMat,
    ghostInvalidMat,
  ];

  return {
    woodMat,
    steelMat,
    ballastMat,
    brassMat,
    bridgeRedMat,
    bridgeDeckMat,
    stoneMat,
    mountainRockMat,
    mountainSnowMat,
    tunnelDarkMat,
    stationWallMat,
    stationStartRoofMat,
    stationEndRoofMat,
    lanternMat,
    glowMat,
    ghostValidMat,
    ghostInvalidMat,
    dispose: () => {
      for (const m of all) m.dispose();
    },
  };
}

/**
 * Helper to create a curved quarter-circle rail tube centered at (+half, -half) connecting NORTH and EAST edges.
 */
function createQuarterArcRailGeometry(radius: number, halfTile: number): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const segs = 16;
  for (let i = 0; i <= segs; i++) {
    // Angle goes from PI (WEST of corner -> NORTH edge midpoint at (0, -half))
    // to PI/2 (SOUTH of corner -> EAST edge midpoint at (+half, 0))
    const a = Math.PI - (i / segs) * (Math.PI / 2);
    const x = halfTile + Math.cos(a) * radius;
    const z = -halfTile + Math.sin(a) * radius;
    pts.push(new THREE.Vector3(x, RAIL_TOP_Y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 18, 0.048, 8, false);
}

/**
 * Builds a complete 3D track tile group at base rotation 0°:
 * - straight / bridge / tunnel: EAST (-X -> +X) & WEST
 * - curve: NORTH (-Z) & EAST (+X)
 * - start / end: port on EAST (+X)
 */
export function buildTrackPieceGroup(
  type: CellTrackType,
  mats: TrackMaterialsCache,
  fixed: boolean,
  overrideMat?: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const half = TILE_SIZE / 2;
  const pick = (m: THREE.Material) => overrideMat ?? m;

  if (type === 'straight') {
    // Ballast bed
    const ballast = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_SIZE, 0.055, 1.38),
      pick(mats.ballastMat),
    );
    ballast.position.y = 0.028;
    ballast.receiveShadow = true;
    group.add(ballast);

    // 6 rounded wooden sleepers
    const sleeperGeo = new THREE.BoxGeometry(0.18, 0.075, 1.24);
    for (let i = 0; i < 6; i++) {
      const sx = -half + (i + 0.5) * (TILE_SIZE / 6);
      const sleeper = new THREE.Mesh(sleeperGeo, pick(mats.woodMat));
      sleeper.position.set(sx, 0.075, 0);
      sleeper.castShadow = !overrideMat;
      sleeper.receiveShadow = true;
      group.add(sleeper);
    }

    // Two glossy metallic rails
    const railGeo = new THREE.BoxGeometry(TILE_SIZE, 0.075, 0.085);
    for (const rz of [-RAIL_GAUGE_HALF, RAIL_GAUGE_HALF]) {
      const rail = new THREE.Mesh(railGeo, pick(mats.steelMat));
      rail.position.set(0, RAIL_TOP_Y, rz);
      rail.castShadow = !overrideMat;
      group.add(rail);
    }

    if (!overrideMat) {
      // Subtle completion glow bar
      const glow = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, 0.03, 0.96), mats.glowMat);
      glow.position.y = 0.11;
      group.add(glow);
    }
  } else if (type === 'curve') {
    // Curved ballast ribbon
    const ballastRing = new THREE.Mesh(
      new THREE.RingGeometry(half - 0.68, half + 0.68, 18, 1, Math.PI / 2, Math.PI / 2),
      pick(mats.ballastMat),
    );
    ballastRing.rotation.x = -Math.PI / 2;
    ballastRing.rotation.z = Math.PI; // Maps ring quarter into (-X, +Z) relative to corner (+half, -half)
    ballastRing.position.set(half, 0.04, -half);
    ballastRing.receiveShadow = true;
    group.add(ballastRing);

    // 6 radial wooden sleepers along the 90° arc
    const sleeperGeo = new THREE.BoxGeometry(1.22, 0.075, 0.17);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI - ((i + 0.5) / 6) * (Math.PI / 2);
      const sx = half + Math.cos(a) * half;
      const sz = -half + Math.sin(a) * half;
      const sleeper = new THREE.Mesh(sleeperGeo, pick(mats.woodMat));
      sleeper.position.set(sx, 0.075, sz);
      sleeper.rotation.y = -a;
      sleeper.castShadow = !overrideMat;
      sleeper.receiveShadow = true;
      group.add(sleeper);
    }

    // Inner and outer curved metallic rails
    const innerRail = new THREE.Mesh(
      createQuarterArcRailGeometry(half - RAIL_GAUGE_HALF, half),
      pick(mats.steelMat),
    );
    const outerRail = new THREE.Mesh(
      createQuarterArcRailGeometry(half + RAIL_GAUGE_HALF, half),
      pick(mats.steelMat),
    );
    innerRail.castShadow = !overrideMat;
    outerRail.castShadow = !overrideMat;
    group.add(innerRail, outerRail);

    if (!overrideMat) {
      const glowArc = new THREE.Mesh(
        new THREE.RingGeometry(half - 0.45, half + 0.45, 18, 1, Math.PI / 2, Math.PI / 2),
        mats.glowMat,
      );
      glowArc.rotation.x = -Math.PI / 2;
      glowArc.rotation.z = Math.PI;
      glowArc.position.set(half, 0.11, -half);
      group.add(glowArc);
    }
  } else if (type === 'bridge') {
    // Timber bridge deck spanning river
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_SIZE, 0.16, 1.46),
      pick(mats.bridgeDeckMat),
    );
    deck.position.y = 0.02;
    deck.castShadow = !overrideMat;
    deck.receiveShadow = true;
    group.add(deck);

    // Bridge piers dipping into river below
    const pierGeo = new THREE.BoxGeometry(0.32, 0.75, 1.32);
    for (const px of [-0.76, 0.76]) {
      const pier = new THREE.Mesh(pierGeo, pick(mats.stoneMat));
      pier.position.set(px, -0.38, 0);
      group.add(pier);
    }

    // Red toy railway truss side walls (left & right)
    const beamTopGeo = new THREE.BoxGeometry(TILE_SIZE - 0.12, 0.12, 0.12);
    const postGeo = new THREE.BoxGeometry(0.11, 0.62, 0.11);
    const diagGeo = new THREE.BoxGeometry(0.08, 0.74, 0.08);
    for (const side of [-1, 1]) {
      const sz = side * 0.72;
      const topRail = new THREE.Mesh(beamTopGeo, pick(mats.bridgeRedMat));
      topRail.position.set(0, 0.66, sz);
      topRail.castShadow = !overrideMat;
      group.add(topRail);

      for (const px of [-0.95, 0, 0.95]) {
        const post = new THREE.Mesh(postGeo, pick(mats.bridgeRedMat));
        post.position.set(px, 0.36, sz);
        post.castShadow = !overrideMat;
        group.add(post);
      }
      for (const [dx, rotZ] of [
        [-0.48, 0.65],
        [0.48, -0.65],
      ] as Array<[number, number]>) {
        const diag = new THREE.Mesh(diagGeo, pick(mats.bridgeRedMat));
        diag.position.set(dx, 0.36, sz);
        diag.rotation.z = rotZ;
        group.add(diag);
      }
    }

    // Sleepers + Steel Rails on bridge deck
    const sleeperGeo = new THREE.BoxGeometry(0.16, 0.06, 1.18);
    for (let i = 0; i < 6; i++) {
      const sx = -half + (i + 0.5) * (TILE_SIZE / 6);
      const sleeper = new THREE.Mesh(sleeperGeo, pick(mats.woodMat));
      sleeper.position.set(sx, 0.1, 0);
      group.add(sleeper);
    }
    const railGeo = new THREE.BoxGeometry(TILE_SIZE, 0.075, 0.085);
    for (const rz of [-RAIL_GAUGE_HALF, RAIL_GAUGE_HALF]) {
      const rail = new THREE.Mesh(railGeo, pick(mats.steelMat));
      rail.position.set(0, RAIL_TOP_Y + 0.01, rz);
      group.add(rail);
    }
  } else if (type === 'tunnel') {
    // Base sleepers & rails running straight through the tunnel
    const sleeperGeo = new THREE.BoxGeometry(0.18, 0.075, 1.24);
    for (let i = 0; i < 6; i++) {
      const sx = -half + (i + 0.5) * (TILE_SIZE / 6);
      const sleeper = new THREE.Mesh(sleeperGeo, pick(mats.woodMat));
      sleeper.position.set(sx, 0.075, 0);
      group.add(sleeper);
    }
    const railGeo = new THREE.BoxGeometry(TILE_SIZE, 0.075, 0.085);
    for (const rz of [-RAIL_GAUGE_HALF, RAIL_GAUGE_HALF]) {
      const rail = new THREE.Mesh(railGeo, pick(mats.steelMat));
      rail.position.set(0, RAIL_TOP_Y, rz);
      group.add(rail);
    }

    // Thick stone tunnel arch sleeve (open along X so the train glides right through!)
    const archShape = new THREE.Shape();
    archShape.moveTo(-1.02, 0);
    archShape.lineTo(-1.02, 1.05);
    archShape.absarc(0, 1.05, 1.02, Math.PI, 0, true);
    archShape.lineTo(1.02, 0);
    archShape.lineTo(0.68, 0);
    archShape.lineTo(0.68, 0.96);
    archShape.absarc(0, 0.96, 0.68, 0, Math.PI, false);
    archShape.lineTo(-0.68, 0);
    archShape.closePath();

    const tunnelGeo = new THREE.ExtrudeGeometry(archShape, {
      depth: TILE_SIZE - 0.16,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    tunnelGeo.rotateY(Math.PI / 2);
    tunnelGeo.translate(-(TILE_SIZE - 0.16) / 2, 0.02, 0);

    const archMesh = new THREE.Mesh(tunnelGeo, pick(mats.stoneMat));
    archMesh.castShadow = !overrideMat;
    archMesh.receiveShadow = true;
    group.add(archMesh);

    // Sculpted mountain ridge cap resting naturally atop the stone tunnel
    if (!overrideMat) {
      const peakA = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.35, 7), mats.mountainRockMat);
      peakA.position.set(0, 2.15, 0);
      peakA.scale.set(1.05, 0.85, 1.05);
      peakA.castShadow = true;
      group.add(peakA);

      const snowCap = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.56, 7), mats.mountainSnowMat);
      snowCap.position.set(0, 2.58, 0);
      group.add(snowCap);

      // Decorative rock shoulders flanking the arch sides (never blocking the track!)
      for (const side of [-1, 1]) {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), mats.mountainRockMat);
        rock.position.set(0, 0.62, side * 1.04);
        rock.scale.set(1.4, 1.15, 0.65);
        rock.castShadow = true;
        group.add(rock);
      }
    }
  } else if (type === 'start' || type === 'end') {
    const isStart = type === 'start';
    // Station track stub from center to +X edge
    const stubLen = half;
    const ballast = new THREE.Mesh(
      new THREE.BoxGeometry(stubLen + 0.5, 0.055, 1.38),
      mats.ballastMat,
    );
    ballast.position.set(stubLen * 0.35, 0.028, 0);
    ballast.receiveShadow = true;
    group.add(ballast);

    const sleeperGeo = new THREE.BoxGeometry(0.18, 0.075, 1.24);
    for (let i = 0; i < 4; i++) {
      const sleeper = new THREE.Mesh(sleeperGeo, mats.woodMat);
      sleeper.position.set(-0.2 + i * 0.42, 0.075, 0);
      group.add(sleeper);
    }
    const railGeo = new THREE.BoxGeometry(stubLen + 0.55, 0.075, 0.085);
    for (const rz of [-RAIL_GAUGE_HALF, RAIL_GAUGE_HALF]) {
      const rail = new THREE.Mesh(railGeo, mats.steelMat);
      rail.position.set(stubLen * 0.32, RAIL_TOP_Y, rz);
      group.add(rail);
    }

    // Wooden bumper stop behind the track at -X
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 1.12), mats.bridgeRedMat);
    bumper.position.set(-0.62, 0.24, 0);
    bumper.castShadow = true;
    group.add(bumper);

    // Charming Miniature Station Building placed cleanly beside the rails (behind tracks for camera readability)
    const stationHouse = new THREE.Group();
    stationHouse.position.set(-0.22, 0, isStart ? -1.12 : 1.12);
    if (!isStart) {
      stationHouse.rotation.y = Math.PI;
    }

    const platform = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.16, 0.78), mats.stoneMat);
    platform.position.y = 0.08;
    platform.receiveShadow = true;
    stationHouse.add(platform);

    const walls = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.78, 0.62), mats.stationWallMat);
    walls.position.y = 0.54;
    walls.castShadow = true;
    walls.receiveShadow = true;
    stationHouse.add(walls);

    // Pitched gabled roof
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(1.02, 0.56, 4),
      isStart ? mats.stationStartRoofMat : mats.stationEndRoofMat,
    );
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.16, 1, 0.74);
    roof.position.y = 1.18;
    roof.castShadow = true;
    stationHouse.add(roof);

    // Warm station windows & door
    const winMesh = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.3, 0.66), mats.lanternMat);
    winMesh.position.set(0, 0.62, 0);
    stationHouse.add(winMesh);

    const door = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.44, 0.08), mats.woodMat);
    door.position.set(0, 0.36, 0.3);
    stationHouse.add(door);

    // Station Lantern Post
    const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.92, 8), mats.steelMat);
    lampPost.position.set(0.7, 0.54, 0.28);
    stationHouse.add(lampPost);

    const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), mats.lanternMat);
    lampBulb.position.set(0.7, 1.02, 0.28);
    stationHouse.add(lampBulb);

    // Destination station golden pennant flag & welcoming goal arch over the rails
    if (!isStart) {
      const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.05, 8), mats.brassMat);
      flagPole.position.set(0, 1.72, 0);
      stationHouse.add(flagPole);

      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.04), mats.brassMat);
      flag.position.set(0.22, 2.12, 0);
      stationHouse.add(flag);

      // Welcoming wooden arch over the destination rails so the train rolls right under it!
      for (const az of [-0.74, 0.74]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.65, 8), mats.bridgeRedMat);
        post.position.set(0.68, 0.84, az);
        post.castShadow = true;
        group.add(post);
      }
      const archBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 1.66), mats.brassMat);
      archBeam.position.set(0.68, 1.72, 0);
      archBeam.castShadow = true;
      group.add(archBeam);
    }

    group.add(stationHouse);
  }

  // Subtle decorative brass pins on player-placed tracks vs fixed tracks
  if (!overrideMat && !fixed && type !== 'start' && type !== 'end') {
    group.userData.isPlayerPlaced = true;
  }

  return group;
}

export function buildGhostPiece(
  type: PlaceableTrackType,
  mats: TrackMaterialsCache,
  isValid: boolean,
): THREE.Group {
  return buildTrackPieceGroup(type, mats, false, isValid ? mats.ghostValidMat : mats.ghostInvalidMat);
}
