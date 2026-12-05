import * as THREE from 'three';
import {
  BRIDGE_DESIGNS,
  type BridgeDesignType,
  type BridgeLevelDefinition,
  type BridgePartType,
  type BridgeSlotCategory,
  type BridgeSnapSlot,
} from '../data/bridgeTypes';
import type { ProceduralTextureSet } from './ProceduralTextures';
import { gridToWorld, TILE_SIZE } from './PathFinder';

const RAIL_GAUGE_HALF = 0.42;
const RAIL_TOP_Y = 0.14;

export interface BridgeMaterialsCache {
  woodMat: THREE.MeshStandardMaterial;
  darkWoodMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  steelBlueMat: THREE.MeshStandardMaterial;
  suspensionRedMat: THREE.MeshStandardMaterial;
  drawbridgeOrangeMat: THREE.MeshStandardMaterial;
  cableGoldMat: THREE.MeshStandardMaterial;
  railSteelMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  rainbowMats: THREE.MeshStandardMaterial[];
  ghostValidMat: THREE.MeshStandardMaterial;
  ghostInvalidMat: THREE.MeshStandardMaterial;
  slotMats: Record<BridgeSlotCategory, THREE.MeshStandardMaterial>;
  hintHighlightMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createBridgeMaterials(textures: ProceduralTextureSet): BridgeMaterialsCache {
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xd99b5e,
    map: textures.woodAlbedo,
    bumpMap: textures.woodBump,
    bumpScale: 0.04,
    roughness: 0.72,
    metalness: 0.04,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x8f5b2e,
    map: textures.woodAlbedo,
    roughness: 0.78,
    metalness: 0.04,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xc2ccd9,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.06,
    roughness: 0.85,
    metalness: 0.04,
  });
  const steelBlueMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.34,
    metalness: 0.65,
  });
  const suspensionRedMat = new THREE.MeshStandardMaterial({
    color: 0xe03131,
    roughness: 0.38,
    metalness: 0.32,
  });
  const drawbridgeOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    roughness: 0.4,
    metalness: 0.35,
  });
  const cableGoldMat = new THREE.MeshStandardMaterial({
    color: 0xffd43b,
    emissive: 0xf59f00,
    emissiveIntensity: 0.18,
    roughness: 0.28,
    metalness: 0.78,
  });
  const railSteelMat = new THREE.MeshStandardMaterial({
    color: 0xdce4ee,
    roughness: 0.22,
    metalness: 0.88,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf5b72f,
    roughness: 0.28,
    metalness: 0.82,
  });

  const rainbowColors = [0xff595e, 0xff924c, 0xffca3a, 0x52b788, 0x3b82f6, 0x9b5de5];
  const rainbowMats = rainbowColors.map(
    (c) =>
      new THREE.MeshStandardMaterial({
        color: c,
        emissive: c,
        emissiveIntensity: 0.22,
        roughness: 0.28,
        metalness: 0.15,
      }),
  );

  const ghostValidMat = new THREE.MeshStandardMaterial({
    color: 0x20c997,
    emissive: 0x12b886,
    emissiveIntensity: 0.72,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const ghostInvalidMat = new THREE.MeshStandardMaterial({
    color: 0xff6b6b,
    emissive: 0xf03e3e,
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });

  const makeSlotMat = (hex: number) =>
    new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 0.28,
      transparent: true,
      opacity: 0.26,
      roughness: 0.35,
      depthWrite: false,
    });

  const slotMats: Record<BridgeSlotCategory, THREE.MeshStandardMaterial> = {
    support: makeSlotMat(0xf59f00),
    tower: makeSlotMat(0xfa5252),
    deck: makeSlotMat(0x339af0),
    cable: makeSlotMat(0xfcc419),
    railing: makeSlotMat(0xff922b),
    rail: makeSlotMat(0x20c997),
  };

  const hintHighlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff066,
    emissive: 0xffc300,
    emissiveIntensity: 1.0,
    transparent: true,
    opacity: 0.85,
    roughness: 0.2,
    depthWrite: false,
  });

  const all: THREE.Material[] = [
    woodMat,
    darkWoodMat,
    stoneMat,
    steelBlueMat,
    suspensionRedMat,
    drawbridgeOrangeMat,
    cableGoldMat,
    railSteelMat,
    brassMat,
    ...rainbowMats,
    ghostValidMat,
    ghostInvalidMat,
    ...Object.values(slotMats),
    hintHighlightMat,
  ];

  return {
    woodMat,
    darkWoodMat,
    stoneMat,
    steelBlueMat,
    suspensionRedMat,
    drawbridgeOrangeMat,
    cableGoldMat,
    railSteelMat,
    brassMat,
    rainbowMats,
    ghostValidMat,
    ghostInvalidMat,
    slotMats,
    hintHighlightMat,
    dispose: () => {
      for (const m of all) m.dispose();
    },
  };
}

function getDesignPrimaryMat(
  design: BridgeDesignType,
  mats: BridgeMaterialsCache,
): THREE.MeshStandardMaterial {
  switch (design) {
    case 'wooden':
      return mats.woodMat;
    case 'stone':
      return mats.stoneMat;
    case 'suspension':
      return mats.suspensionRedMat;
    case 'steel':
      return mats.steelBlueMat;
    case 'rainbow':
      return mats.rainbowMats[5];
    case 'drawbridge':
      return mats.drawbridgeOrangeMat;
  }
}

/**
 * Builds an interactive 3D bridge construction part at local origin (0,0,0), oriented along X (0° = East-West).
 * All bridge deck parts maintain deck top around y = 0.08, and bridge_rail sits with rail tops at y = 0.14!
 */
export function buildBridgePartGroup(
  partType: BridgePartType,
  design: BridgeDesignType,
  mats: BridgeMaterialsCache,
  options?: {
    overrideMat?: THREE.Material;
    leafSide?: -1 | 1; // -1 = hinged on West (-X), +1 = hinged on East (+X) for drawbridge
  },
): THREE.Group {
  const group = new THREE.Group();
  const half = TILE_SIZE / 2;
  const overrideMat = options?.overrideMat;
  const pick = (m: THREE.Material) => overrideMat ?? m;
  const designMat = getDesignPrimaryMat(design, mats);

  if (partType === 'bridge_pillar') {
    const pillarMat = design === 'rainbow' ? mats.brassMat : mats.darkWoodMat;
    // Two sturdy river log piers + crossbeam brace + stone footings
    for (const pz of [-0.52, 0.52]) {
      const log = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.27, 1.48, 10),
        pick(pillarMat),
      );
      log.position.set(0, -0.72, pz);
      log.castShadow = !overrideMat;
      group.add(log);

      const foot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, 0.24, 10),
        pick(mats.stoneMat),
      );
      foot.position.set(0, -1.36, pz);
      group.add(foot);
    }

    // Horizontal timber cap beam supporting the deck
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.2, 1.56),
      pick(design === 'rainbow' ? mats.rainbowMats[2] : mats.woodMat),
    );
    cap.position.set(0, -0.06, 0);
    cap.castShadow = !overrideMat;
    group.add(cap);

    // X-brace between pillars
    for (const rotX of [0.58, -0.58]) {
      const brace = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 1.15, 0.12),
        pick(pillarMat),
      );
      brace.position.set(0, -0.68, 0);
      brace.rotation.x = rotX;
      group.add(brace);
    }
  } else if (partType === 'support_column') {
    const colMat = design === 'steel' ? mats.steelBlueMat : mats.stoneMat;
    // Massive arched masonry or steel twin column pier
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.32, 1.72), pick(mats.stoneMat));
    plinth.position.set(0, -1.36, 0);
    group.add(plinth);

    for (const pz of [-0.46, 0.46]) {
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.24, 0.52), pick(colMat));
      shaft.position.set(0, -0.66, pz);
      shaft.castShadow = !overrideMat;
      group.add(shaft);
    }

    const capital = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 1.66), pick(colMat));
    capital.position.set(0, -0.06, 0);
    capital.castShadow = !overrideMat;
    group.add(capital);
  } else if (partType === 'bridge_tower') {
    const towerMat =
      design === 'drawbridge'
        ? mats.suspensionRedMat
        : design === 'steel'
          ? mats.steelBlueMat
          : mats.suspensionRedMat;
    const towerH = design === 'drawbridge' ? 2.45 : 3.2;

    // Two tall vertical tower legs straddling the track safely at z = ±0.92
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, towerH, 0.32), pick(towerMat));
      leg.position.set(0, towerH / 2 - 1.0, side * 0.92);
      leg.castShadow = !overrideMat;
      group.add(leg);

      // Golden finial crown atop each tower leg
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), pick(mats.brassMat));
      crown.position.set(0, towerH - 0.94, side * 0.92);
      group.add(crown);

      // Base concrete pier
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.52), pick(mats.stoneMat));
      base.position.set(0, -1.12, side * 0.92);
      group.add(base);
    }

    // High overhead portal crossbeams (at y = 1.95+, well above the 1.4m tall train!)
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 2.1), pick(towerMat));
    topBeam.position.set(0, towerH - 1.15, 0);
    topBeam.castShadow = !overrideMat;
    group.add(topBeam);

    const midPortal = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 1.84), pick(mats.brassMat));
    midPortal.position.set(0, towerH - 1.62, 0);
    group.add(midPortal);

    // For drawbridge towers, add charming spinning brass counterweight gear wheels!
    if (design === 'drawbridge') {
      for (const side of [-1, 1]) {
        const gear = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.28, 0.1, 12),
          pick(mats.brassMat),
        );
        gear.rotation.x = Math.PI / 2;
        gear.position.set(0, 1.25, side * 1.12);
        gear.name = 'drawbridgeGear';
        group.add(gear);
      }
    }
  } else if (partType === 'wooden_plank') {
    const deckMat = design === 'stone' ? mats.stoneMat : design === 'rainbow' ? mats.rainbowMats[1] : mats.woodMat;
    // Two longitudinal timber stringers
    for (const sz of [-0.64, 0.64]) {
      const stringer = new THREE.Mesh(
        new THREE.BoxGeometry(TILE_SIZE, 0.14, 0.16),
        pick(mats.darkWoodMat),
      );
      stringer.position.set(0, -0.02, sz);
      stringer.castShadow = !overrideMat;
      group.add(stringer);
    }
    // 8 warm wooden deck planks laid side-by-side
    const plankCount = 8;
    const plankW = TILE_SIZE / plankCount - 0.04;
    for (let i = 0; i < plankCount; i++) {
      const px = -half + (i + 0.5) * (TILE_SIZE / plankCount);
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(plankW, 0.1, 1.54),
        pick(deckMat),
      );
      plank.position.set(px, 0.04, 0);
      plank.castShadow = !overrideMat;
      plank.receiveShadow = true;
      group.add(plank);
    }
  } else if (partType === 'stone_block') {
    const archMat = design === 'wooden' ? mats.woodMat : design === 'steel' ? mats.steelBlueMat : mats.stoneMat;
    // Sculpted stone bridge arch extruded along Z (spanning full TILE_SIZE along X)
    const archShape = new THREE.Shape();
    archShape.moveTo(-half, -0.65);
    archShape.lineTo(-half, 0.08);
    archShape.lineTo(half, 0.08);
    archShape.lineTo(half, -0.65);
    archShape.lineTo(half - 0.26, -0.65);
    archShape.absarc(0, -0.65, half - 0.26, 0, Math.PI, false);
    archShape.lineTo(-half, -0.65);
    archShape.closePath();

    const archGeo = new THREE.ExtrudeGeometry(archShape, {
      depth: 1.56,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    archGeo.translate(0, 0, -0.78);
    const archMesh = new THREE.Mesh(archGeo, pick(archMat));
    archMesh.castShadow = !overrideMat;
    archMesh.receiveShadow = true;
    group.add(archMesh);

    // Decorative stone keystone trim along both flanks
    for (const side of [-1, 1]) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, 0.12, 0.14), pick(mats.brassMat));
      trim.position.set(0, 0.04, side * 0.8);
      group.add(trim);
    }
  } else if (partType === 'metal_beam') {
    const trussMat =
      design === 'suspension'
        ? mats.suspensionRedMat
        : design === 'stone'
          ? mats.stoneMat
          : mats.steelBlueMat;

    // Solid metallic bridge deck slab
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_SIZE, 0.16, 1.56),
      pick(mats.stoneMat),
    );
    slab.position.set(0, 0.0, 0);
    slab.castShadow = !overrideMat;
    slab.receiveShadow = true;
    group.add(slab);

    // Steel truss side girders with diagonal cross bracing (z = ±0.78)
    for (const side of [-1, 1]) {
      const sz = side * 0.78;
      const bottomChord = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, 0.12, 0.12), pick(trussMat));
      bottomChord.position.set(0, 0.08, sz);
      group.add(bottomChord);

      const topChord = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, 0.12, 0.12), pick(trussMat));
      topChord.position.set(0, 0.88, sz);
      topChord.castShadow = !overrideMat;
      group.add(topChord);

      for (const px of [-1.06, 0, 1.06]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.82, 0.11), pick(trussMat));
        post.position.set(px, 0.48, sz);
        post.castShadow = !overrideMat;
        group.add(post);
      }

      for (const [dx, rz] of [
        [-0.53, 0.64],
        [0.53, -0.64],
      ] as Array<[number, number]>) {
        const diag = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.02, 0.09), pick(mats.brassMat));
        diag.position.set(dx, 0.48, sz);
        diag.rotation.z = rz;
        group.add(diag);
      }
    }
  } else if (partType === 'rainbow_span') {
    // 6 luminous rainbow stripes forming a magical glowing bridge deck!
    const stripeW = TILE_SIZE / 6;
    for (let i = 0; i < 6; i++) {
      const sx = -half + (i + 0.5) * stripeW;
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(stripeW + 0.01, 0.16, 1.56),
        pick(mats.rainbowMats[i]),
      );
      band.position.set(sx, 0.0, 0);
      band.castShadow = !overrideMat;
      band.receiveShadow = true;
      group.add(band);
    }

    // Decorative golden rainbow side arches underneath
    for (const side of [-1, 1]) {
      const glowTrim = new THREE.Mesh(
        new THREE.BoxGeometry(TILE_SIZE, 0.08, 0.1),
        pick(mats.cableGoldMat),
      );
      glowTrim.position.set(0, 0.06, side * 0.8);
      group.add(glowTrim);
    }
  } else if (partType === 'drawbridge_leaf') {
    // Movable hinged bridge leaf! Pivot is placed at outer hinge edge so rotating Z lifts it up cleanly!
    const sideSign = options?.leafSide ?? -1; // -1 = left leaf (hinge at -half), +1 = right leaf (hinge at +half)
    const pivot = new THREE.Group();
    pivot.name = 'drawbridgeLeafPivot';
    pivot.position.set(sideSign * half, 0.02, 0);
    pivot.userData.leafSide = sideSign;

    const leafBody = new THREE.Group();
    leafBody.position.set(-sideSign * half, 0, 0);

    // Orange-and-gold movable steel deck
    const leafDeck = new THREE.Mesh(
      new THREE.BoxGeometry(TILE_SIZE - 0.06, 0.15, 1.52),
      pick(mats.drawbridgeOrangeMat),
    );
    leafDeck.position.set(0, 0, 0);
    leafDeck.castShadow = !overrideMat;
    leafDeck.receiveShadow = true;
    leafBody.add(leafDeck);

    // Yellow-and-red safety stripes along side rails
    for (const side of [-1, 1]) {
      const guard = new THREE.Mesh(
        new THREE.BoxGeometry(TILE_SIZE - 0.1, 0.12, 0.1),
        pick(mats.brassMat),
      );
      guard.position.set(0, 0.42, side * 0.74);
      leafBody.add(guard);

      for (const px of [-0.85, 0, 0.85]) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.42, 0.08),
          pick(mats.suspensionRedMat),
        );
        post.position.set(px, 0.22, side * 0.74);
        leafBody.add(post);
      }
    }

    // Hinge cylinder axle at outer edge
    const hinge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 1.72, 10),
      pick(mats.railSteelMat),
    );
    hinge.rotation.x = Math.PI / 2;
    hinge.position.set(0, 0, 0);
    pivot.add(hinge);

    pivot.add(leafBody);
    group.add(pivot);
  } else if (partType === 'suspension_cable') {
    // Graceful catenary suspension cable + vertical suspender hangers along both flanks (z = ±0.92)
    for (const side of [-1, 1]) {
      const sz = side * 0.92;
      const pts: THREE.Vector3[] = [];
      const segs = 12;
      for (let i = 0; i <= segs; i++) {
        const u = i / segs; // 0..1
        const x = -half + u * TILE_SIZE;
        const dip = Math.sin(u * Math.PI) * 0.48;
        const y = 1.95 - dip;
        pts.push(new THREE.Vector3(x, y, sz));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const mainCable = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 14, 0.055, 8, false),
        pick(mats.cableGoldMat),
      );
      mainCable.castShadow = !overrideMat;
      mainCable.name = 'suspensionCableMesh';
      group.add(mainCable);

      // 4 vertical hanger cables dropping down to the deck girder
      for (let i = 1; i <= 4; i++) {
        const u = i / 5;
        const x = -half + u * TILE_SIZE;
        const topY = 1.95 - Math.sin(u * Math.PI) * 0.48;
        const h = topY - 0.1;
        const hanger = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.024, h, 6),
          pick(mats.railSteelMat),
        );
        hanger.position.set(x, 0.1 + h / 2, sz);
        group.add(hanger);
      }
    }
  } else if (partType === 'bridge_railing') {
    const railMat =
      design === 'rainbow'
        ? mats.cableGoldMat
        : design === 'stone'
          ? mats.stoneMat
          : designMat;

    for (const side of [-1, 1]) {
      const sz = side * 0.78;
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, 0.09, 0.09), pick(railMat));
      topBar.position.set(0, 0.56, sz);
      topBar.castShadow = !overrideMat;
      group.add(topBar);

      const midBar = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE, 0.06, 0.06), pick(railMat));
      midBar.position.set(0, 0.32, sz);
      group.add(midBar);

      for (const px of [-1.02, -0.34, 0.34, 1.02]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.54, 0.09), pick(railMat));
        post.position.set(px, 0.3, sz);
        post.castShadow = !overrideMat;
        group.add(post);
      }
    }
  } else if (partType === 'bridge_rail') {
    // Sleepers + gleaming steel rails sitting cleanly at RAIL_TOP_Y = 0.14!
    const sleeperGeo = new THREE.BoxGeometry(0.16, 0.06, 1.18);
    for (let i = 0; i < 6; i++) {
      const sx = -half + (i + 0.5) * (TILE_SIZE / 6);
      const sleeper = new THREE.Mesh(sleeperGeo, pick(mats.woodMat));
      sleeper.position.set(sx, 0.1, 0);
      sleeper.castShadow = !overrideMat;
      group.add(sleeper);
    }

    const railGeo = new THREE.BoxGeometry(TILE_SIZE, 0.075, 0.085);
    for (const rz of [-RAIL_GAUGE_HALF, RAIL_GAUGE_HALF]) {
      const rail = new THREE.Mesh(railGeo, pick(mats.railSteelMat));
      rail.position.set(0, RAIL_TOP_Y, rz);
      rail.castShadow = !overrideMat;
      group.add(rail);
    }
  } else if (partType === 'curved_bridge_deck') {
    // Crisp 90-degree quarter-circle bridge deck connecting NORTH (0, -half) to EAST (+half, 0)
    const innerR = half - 0.72;
    const outerR = half + 0.72;

    const arcShape = new THREE.Shape();
    arcShape.absarc(0, 0, outerR, Math.PI, Math.PI * 1.5, false);
    arcShape.lineTo(0, -innerR);
    arcShape.absarc(0, 0, innerR, Math.PI * 1.5, Math.PI, true);
    arcShape.closePath();

    const deckGeo = new THREE.ExtrudeGeometry(arcShape, {
      depth: 0.18,
      bevelEnabled: false,
      curveSegments: 20,
    });
    deckGeo.rotateX(-Math.PI / 2);
    deckGeo.translate(half, -0.1, -half);

    const deckBaseMat =
      design === 'rainbow'
        ? mats.rainbowMats[4]
        : design === 'stone'
          ? mats.stoneMat
          : design === 'steel'
            ? mats.steelBlueMat
            : mats.woodMat;
    const deckMesh = new THREE.Mesh(deckGeo, pick(deckBaseMat));
    deckMesh.castShadow = !overrideMat;
    deckMesh.receiveShadow = true;
    group.add(deckMesh);

    // Radial decorative planks / rainbow stripes atop the curved deck
    const plankCount = 7;
    for (let i = 0; i < plankCount; i++) {
      const a = Math.PI - ((i + 0.5) / plankCount) * (Math.PI / 2);
      const px = half + Math.cos(a) * half;
      const pz = -half + Math.sin(a) * half;
      const pMat =
        design === 'rainbow'
          ? mats.rainbowMats[i % mats.rainbowMats.length]
          : design === 'stone'
            ? mats.stoneMat
            : design === 'steel'
              ? mats.steelBlueMat
              : mats.woodMat;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.05, 0.24), pick(pMat));
      plank.position.set(px, 0.068, pz);
      plank.rotation.y = -a;
      plank.castShadow = !overrideMat;
      plank.receiveShadow = true;
      group.add(plank);
    }

    // Curved inner & outer bridge guardrails + vertical support posts
    const curbMat =
      design === 'rainbow'
        ? mats.cableGoldMat
        : design === 'stone'
          ? mats.stoneMat
          : design === 'steel'
            ? mats.steelBlueMat
            : mats.darkWoodMat;
    const accentRailMat = design === 'steel' ? mats.cableGoldMat : curbMat;

    for (const r of [half - 0.68, half + 0.68]) {
      const pts: THREE.Vector3[] = [];
      const segs = 14;
      for (let i = 0; i <= segs; i++) {
        const a = Math.PI - (i / segs) * (Math.PI / 2);
        pts.push(new THREE.Vector3(half + Math.cos(a) * r, 0.42, -half + Math.sin(a) * r));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const topRail = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 16, 0.055, 8, false),
        pick(accentRailMat),
      );
      topRail.castShadow = !overrideMat;
      group.add(topRail);

      for (let p = 0; p <= 4; p++) {
        const a = Math.PI - (p / 4) * (Math.PI / 2);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.44, 0.1), pick(curbMat));
        post.position.set(half + Math.cos(a) * r, 0.24, -half + Math.sin(a) * r);
        post.castShadow = !overrideMat;
        group.add(post);
      }
    }
  } else if (partType === 'curved_bridge_rail') {
    // 6 radial wooden sleepers along the 90-degree quarter-circle curve
    const sleeperGeo = new THREE.BoxGeometry(1.18, 0.06, 0.16);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI - ((i + 0.5) / 6) * (Math.PI / 2);
      const sx = half + Math.cos(a) * half;
      const sz = -half + Math.sin(a) * half;
      const sleeper = new THREE.Mesh(sleeperGeo, pick(mats.woodMat));
      sleeper.position.set(sx, 0.1, sz);
      sleeper.rotation.y = -a;
      sleeper.castShadow = !overrideMat;
      group.add(sleeper);
    }

    // Inner & outer curved metallic quarter-circle rails at RAIL_TOP_Y = 0.14
    for (const r of [half - RAIL_GAUGE_HALF, half + RAIL_GAUGE_HALF]) {
      const pts: THREE.Vector3[] = [];
      const segs = 16;
      for (let i = 0; i <= segs; i++) {
        const a = Math.PI - (i / segs) * (Math.PI / 2);
        pts.push(new THREE.Vector3(half + Math.cos(a) * r, RAIL_TOP_Y, -half + Math.sin(a) * r));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const rail = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 18, 0.048, 8, false),
        pick(mats.railSteelMat),
      );
      rail.castShadow = !overrideMat;
      group.add(rail);
    }
  }

  return group;
}

/**
 * Builds a glowing, interactive snap-slot target indicator + generous clickable/droppable hitbox
 * for a Bridge Builder construction slot!
 */
export function buildBridgeSnapSlotIndicator(
  slot: BridgeSnapSlot,
  level: BridgeLevelDefinition,
  mats: BridgeMaterialsCache,
  isHinted: boolean,
): { group: THREE.Group; hitMesh: THREE.Mesh } {
  const group = new THREE.Group();
  const wpos = gridToWorld(slot.gridX, slot.gridZ, level.gridSize);
  group.position.set(wpos.x, 0, wpos.z);

  const mat = isHinted ? mats.hintHighlightMat : mats.slotMats[slot.category];

  // Visual glowing silhouette shape tuned to slot category so children immediately see where each part goes!
  let visualMesh: THREE.Mesh;
  let hitGeo: THREE.BufferGeometry;
  let hitY = 0.15;

  const isCurvedSlot =
    slot.acceptedParts.includes('curved_bridge_deck') ||
    slot.acceptedParts.includes('curved_bridge_rail');

  if (slot.category === 'support') {
    visualMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 1.38, 12), mat);
    visualMesh.position.y = -0.32;
    hitGeo = new THREE.BoxGeometry(1.45, 1.45, 1.65);
    hitY = -0.35;
  } else if (slot.category === 'tower') {
    visualMesh = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.9, 1.95), mat);
    visualMesh.position.y = 0.85;
    hitGeo = new THREE.BoxGeometry(1.15, 2.2, 2.15);
    hitY = 0.95;
  } else if (slot.category === 'deck') {
    if (isCurvedSlot) {
      const half = TILE_SIZE / 2;
      const ringGeo = new THREE.RingGeometry(half - 0.65, half + 0.65, 20, 1, Math.PI, Math.PI / 2);
      ringGeo.rotateX(-Math.PI / 2);
      ringGeo.translate(half, 0.08, -half);
      visualMesh = new THREE.Mesh(ringGeo, mat);
      if (slot.requiredRotation !== undefined) {
        visualMesh.rotation.y = -(slot.requiredRotation * Math.PI) / 180;
      }
    } else {
      visualMesh = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE - 0.16, 0.18, 1.48), mat);
      visualMesh.position.y = 0.04;
      if (slot.requiredRotation !== undefined) {
        visualMesh.rotation.y = -(slot.requiredRotation * Math.PI) / 180;
      }
    }
    hitGeo = new THREE.BoxGeometry(TILE_SIZE - 0.1, 0.55, 1.75);
    hitY = 0.1;
  } else if (slot.category === 'cable') {
    visualMesh = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE - 0.24, 0.22, 1.84), mat);
    visualMesh.position.y = 1.62;
    hitGeo = new THREE.BoxGeometry(TILE_SIZE - 0.12, 0.72, 2.0);
    hitY = 1.58;
  } else if (slot.category === 'railing') {
    visualMesh = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE - 0.18, 0.36, 1.66), mat);
    visualMesh.position.y = 0.42;
    hitGeo = new THREE.BoxGeometry(TILE_SIZE - 0.1, 0.65, 1.82);
    hitY = 0.44;
  } else {
    // rail
    if (isCurvedSlot) {
      const half = TILE_SIZE / 2;
      const ringGeo = new THREE.RingGeometry(half - 0.46, half + 0.46, 20, 1, Math.PI, Math.PI / 2);
      ringGeo.rotateX(-Math.PI / 2);
      ringGeo.translate(half, 0.19, -half);
      visualMesh = new THREE.Mesh(ringGeo, mat);
      if (slot.requiredRotation !== undefined) {
        visualMesh.rotation.y = -(slot.requiredRotation * Math.PI) / 180;
      }
    } else {
      visualMesh = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE - 0.12, 0.1, 1.04), mat);
      visualMesh.position.y = 0.18;
      if (slot.requiredRotation !== undefined) {
        visualMesh.rotation.y = -(slot.requiredRotation * Math.PI) / 180;
      }
    }
    hitGeo = new THREE.BoxGeometry(TILE_SIZE - 0.08, 0.5, 1.55);
    hitY = 0.22;
  }

  const pulseGroup = new THREE.Group();
  pulseGroup.name = 'slotPulseMesh';
  pulseGroup.add(visualMesh);

  if (isHinted) {
    const beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.96, 28),
      mats.hintHighlightMat,
    );
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.position.y = slot.category === 'support' ? 0.34 : 0.28;
    beaconRing.renderOrder = 20;
    pulseGroup.add(beaconRing);
  }

  group.add(pulseGroup);

  // Invisible generous raycast hitbox
  const hitMesh = new THREE.Mesh(
    hitGeo,
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.position.y = hitY;
  hitMesh.userData = {
    bridgeSlotId: slot.id,
    slotCategory: slot.category,
    gridX: slot.gridX,
    gridZ: slot.gridZ,
  };
  group.add(hitMesh);

  return { group, hitMesh };
}

/**
 * Returns the phased construction animation factor (0..1) for a given bridge slot category
 * when the player presses "Build Bridge" and buildAnimProgress sweeps 0 -> 1.
 */
export function getCategoryBuildPhase(
  category: BridgeSlotCategory,
  buildProgress: number,
): number {
  const ranges: Record<BridgeSlotCategory, [number, number]> = {
    support: [0.0, 0.38],
    tower: [0.08, 0.46],
    deck: [0.28, 0.68],
    cable: [0.54, 0.86],
    railing: [0.56, 0.88],
    rail: [0.72, 1.0],
  };
  const [start, end] = ranges[category];
  if (buildProgress <= start) return 0;
  if (buildProgress >= end) return 1;
  const u = (buildProgress - start) / (end - start);
  // Playful spring ease-out
  return 1 - Math.pow(1 - u, 3);
}

export function getDesignAccentHex(design: BridgeDesignType): string {
  return BRIDGE_DESIGNS[design].accentColor;
}
