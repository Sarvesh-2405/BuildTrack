import * as THREE from 'three';
import type { TrainDefinition } from '../data/trains';

export interface TrainRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  sideRods: THREE.Object3D[];
  headlightMaterials: THREE.MeshStandardMaterial[];
  chimneyLocalPos: THREE.Vector3;
  carriage?: THREE.Group;
  setHeadlights: (bright: boolean) => void;
  updateAnimation: (deltaDist: number, elapsed: number, isMoving: boolean) => void;
  dispose: () => void;
}

/**
 * Builds a rich, toy-like composite 3D cartoon train (12+ distinct parts)
 * facing along +Z so `group.rotation.y = Math.atan2(tx, tz)` aligns its nose directly along the rails!
 */
export function buildTrainModel(
  def: TrainDefinition,
  contactShadowTex: THREE.Texture,
  includeCarriage = true,
): TrainRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const wheels: THREE.Object3D[] = [];
  const sideRods: THREE.Object3D[] = [];
  const headlightMaterials: THREE.MeshStandardMaterial[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Core calibrated PBR materials (varying roughness >= 0.25 between painted lacquer, matte chassis, & brass/steel)
  const paintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(def.bodyColor),
      roughness: 0.26,
      metalness: 0.08,
      clearcoat: 0.65,
      clearcoatRoughness: 0.22,
    }),
  );
  const secondaryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(def.secondaryColor),
      roughness: 0.65,
      metalness: 0.15,
    }),
  );
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(def.roofColor),
      roughness: 0.42,
      metalness: 0.1,
    }),
  );
  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(def.trimColor),
      roughness: 0.22,
      metalness: 0.78,
    }),
  );
  const wheelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(def.wheelColor),
      roughness: 0.35,
      metalness: 0.25,
    }),
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.2,
      metalness: 0.88,
    }),
  );
  const windowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff3bf,
      emissive: 0xffd43b,
      emissiveIntensity: 0.55,
      roughness: 0.15,
      metalness: 0.1,
    }),
  );
  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff9db,
      emissive: 0xffe066,
      emissiveIntensity: 0.4,
      roughness: 0.1,
      metalness: 0.1,
    }),
  );
  headlightMaterials.push(headlightMat);

  // 1. Soft Contact Shadow directly beneath locomotive
  const shadowMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.5, 2.3)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    ),
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.025;
  root.add(shadowMesh);

  // 2. Sturdy toy chassis base
  const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96, 0.2, 1.88)), secondaryMat);
  chassis.position.set(0, 0.36, 0.02);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // Running boards (trim accent stripes along sides)
  const boardGeo = trackGeo(new THREE.BoxGeometry(1.06, 0.06, 1.94));
  const runningBoard = new THREE.Mesh(boardGeo, trimMat);
  runningBoard.position.set(0, 0.45, 0.02);
  runningBoard.castShadow = true;
  bodyGroup.add(runningBoard);

  // 3. Front Cowcatcher (beveled stylized wedge)
  const catcherGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.52, 0.38, 4));
  const cowcatcher = new THREE.Mesh(catcherGeo, secondaryMat);
  cowcatcher.rotation.y = Math.PI / 4;
  cowcatcher.rotation.x = Math.PI / 2.2;
  cowcatcher.position.set(0, 0.27, 1.04);
  cowcatcher.scale.set(1.15, 0.85, 0.65);
  cowcatcher.castShadow = true;
  bodyGroup.add(cowcatcher);

  // Front buffer pegs
  const bufGeo = trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 12));
  for (const sx of [-0.32, 0.32]) {
    const buf = new THREE.Mesh(bufGeo, trimMat);
    buf.rotation.x = Math.PI / 2;
    buf.position.set(sx, 0.36, 1.0);
    bodyGroup.add(buf);
  }

  // 4. Boiler & Style-Specific Silhouette!
  const boilerGeo = trackGeo(new THREE.CylinderGeometry(0.39, 0.39, 1.08, 22));
  boilerGeo.rotateX(Math.PI / 2);

  if (def.isRainbow) {
    // Rainbow Adventure Train: multicolored banded carnival boiler!
    const rainbowColors = ['#ff595e', '#ff924c', '#ffca3a', '#52b788', '#3a86ff', '#9b5de5'];
    const bandLen = 1.08 / rainbowColors.length;
    rainbowColors.forEach((hex, idx) => {
      const bMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(hex),
          roughness: 0.25,
          clearcoat: 0.6,
        }),
      );
      const band = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.395, 0.395, bandLen + 0.01, 20)).rotateX(Math.PI / 2),
        bMat,
      );
      band.position.set(0, 0.78, -0.08 + idx * bandLen);
      band.castShadow = true;
      bodyGroup.add(band);
    });
  } else {
    const boiler = new THREE.Mesh(boilerGeo, paintMat);
    boiler.position.set(0, 0.78, 0.34);
    boiler.castShadow = true;
    boiler.receiveShadow = true;
    bodyGroup.add(boiler);
  }

  // Brass boiler rings
  const ringGeo = trackGeo(new THREE.TorusGeometry(0.4, 0.028, 10, 24));
  for (const rz of [0.05, 0.42, 0.76]) {
    const ring = new THREE.Mesh(ringGeo, trimMat);
    ring.position.set(0, 0.78, rz);
    bodyGroup.add(ring);
  }

  // Front nose cap (streamlined bullet nose vs classic smokebox face!)
  if (def.style === 'streamlined') {
    const nose = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.395, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2)),
      paintMat,
    );
    nose.rotation.x = Math.PI / 2;
    nose.scale.set(1, 1.35, 1);
    nose.position.set(0, 0.78, 0.85);
    nose.castShadow = true;
    bodyGroup.add(nose);

    // Sleek side fins / silver speed stripe
    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.12, 1.15)), secondaryMat);
    stripe.position.set(0, 0.78, 0.36);
    bodyGroup.add(stripe);
  } else {
    const smokebox = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.405, 0.405, 0.24, 22)).rotateX(Math.PI / 2),
      secondaryMat,
    );
    smokebox.position.set(0, 0.78, 0.84);
    smokebox.castShadow = true;
    bodyGroup.add(smokebox);

    // Friendly smiling face emblem on front door
    const facePlate = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.31, 0.33, 0.08, 20)).rotateX(Math.PI / 2),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xfff8e7, roughness: 0.45 })),
    );
    facePlate.position.set(0, 0.78, 0.95);
    bodyGroup.add(facePlate);

    // Cute cartoon eyes on front plate
    const eyeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.2 }));
    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.055, 10, 10));
    for (const ex of [-0.11, 0.11]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 0.84, 0.99);
      bodyGroup.add(eye);
    }
    // Rosy cheeks
    const cheekMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xff8787, roughness: 0.5 }));
    const cheekGeo = trackGeo(new THREE.SphereGeometry(0.042, 8, 8));
    for (const cx of [-0.18, 0.18]) {
      const cheek = new THREE.Mesh(cheekGeo, cheekMat);
      cheek.position.set(cx, 0.75, 0.985);
      bodyGroup.add(cheek);
    }
    // Happy curved smile
    const smile = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.09, 0.022, 8, 14, Math.PI)),
      eyeMat,
    );
    smile.rotation.z = Math.PI;
    smile.position.set(0, 0.75, 0.99);
    bodyGroup.add(smile);
  }

  // 5. Steam Dome / Style-specific top ornament
  if (def.style === 'magical') {
    // Wizard star dome
    const dome = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.22, 0.45, 8)), roofMat);
    dome.position.set(0, 1.32, 0.22);
    dome.castShadow = true;
    bodyGroup.add(dome);
  } else if (def.style === 'rainbow') {
    const starOrn = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.18, 0)), trimMat);
    starOrn.position.set(0, 1.32, 0.22);
    starOrn.castShadow = true;
    bodyGroup.add(starOrn);
  } else {
    const dome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.2, 16, 12)), trimMat);
    dome.position.set(0, 1.15, 0.24);
    dome.castShadow = true;
    bodyGroup.add(dome);
  }

  // 6. Chimney / Smokestack (distinct flare per style)
  const chimneyGroup = new THREE.Group();
  chimneyGroup.position.set(0, 1.12, 0.68);
  const stackBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 14)),
    secondaryMat,
  );
  stackBase.position.y = 0.14;
  stackBase.castShadow = true;
  chimneyGroup.add(stackBase);

  const stackRim = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.19, 0.12, 0.16, 14)),
    def.style === 'magical' || def.style === 'rainbow' ? trimMat : paintMat,
  );
  stackRim.position.y = 0.34;
  stackRim.castShadow = true;
  chimneyGroup.add(stackRim);
  bodyGroup.add(chimneyGroup);

  const chimneyLocalPos = new THREE.Vector3(0, 1.62, 0.68);

  // 7. Driver Cab & Arched Storybook Roof
  const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.94, 0.86, 0.72)), paintMat);
  cab.position.set(0, 0.9, -0.5);
  cab.castShadow = true;
  cab.receiveShadow = true;
  bodyGroup.add(cab);

  // Glowing side windows
  const sideWinGeo = trackGeo(new THREE.BoxGeometry(0.98, 0.32, 0.38));
  const sideWin = new THREE.Mesh(sideWinGeo, windowMat);
  sideWin.position.set(0, 1.0, -0.48);
  bodyGroup.add(sideWin);

  // Front cab lookout windows
  const frontWinGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.24, 0.06));
  const frontWin = new THREE.Mesh(frontWinGeo, windowMat);
  frontWin.position.set(0, 1.05, -0.14);
  bodyGroup.add(frontWin);

  // Curved overhang roof
  const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.12, 0.92)), roofMat);
  roof.position.set(0, 1.38, -0.5);
  roof.castShadow = true;
  bodyGroup.add(roof);

  const roofArch = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.48, 0.48, 0.9, 14, 1, false, 0, Math.PI)).rotateZ(Math.PI / 2),
    roofMat,
  );
  roofArch.rotation.y = Math.PI / 2;
  roofArch.scale.set(1, 0.26, 1.12);
  roofArch.position.set(0, 1.42, -0.5);
  bodyGroup.add(roofArch);

  // 8. Twin Headlights (front lamp housings + emissive lenses)
  const lampHousingGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 12)).rotateX(Math.PI / 2);
  const lampLensGeo = trackGeo(new THREE.SphereGeometry(0.095, 12, 10));
  const lampPositions: Array<[number, number, number]> = [
    [0, 1.24, 0.94],
    [-0.32, 0.56, 0.96],
    [0.32, 0.56, 0.96],
  ];
  for (const [lx, ly, lz] of lampPositions) {
    const housing = new THREE.Mesh(lampHousingGeo, trimMat);
    housing.position.set(lx, ly, lz - 0.04);
    bodyGroup.add(housing);
    const lens = new THREE.Mesh(lampLensGeo, headlightMat);
    lens.position.set(lx, ly, lz + 0.03);
    bodyGroup.add(lens);
  }

  // 9. Animated Spoked Wheels & Connecting Side Rods
  const wheelOuterGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 18)).rotateZ(Math.PI / 2);
  const wheelTireGeo = trackGeo(new THREE.TorusGeometry(0.23, 0.035, 8, 18)).rotateY(Math.PI / 2);
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.13, 10)).rotateZ(Math.PI / 2);
  const spokeGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.42, 0.04));

  const axleZs = [-0.56, 0.04, 0.62];
  for (const az of axleZs) {
    for (const side of [-1, 1]) {
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(side * 0.46, 0.26, az);

      const disc = new THREE.Mesh(wheelOuterGeo, wheelMat);
      disc.castShadow = true;
      wheelGroup.add(disc);

      const tire = new THREE.Mesh(wheelTireGeo, steelMat);
      wheelGroup.add(tire);

      const hub = new THREE.Mesh(hubGeo, trimMat);
      wheelGroup.add(hub);

      const spoke1 = new THREE.Mesh(spokeGeo, trimMat);
      const spoke2 = new THREE.Mesh(spokeGeo, trimMat);
      spoke2.rotation.x = Math.PI / 2;
      wheelGroup.add(spoke1, spoke2);

      bodyGroup.add(wheelGroup);
      wheels.push(wheelGroup);
    }
  }

  // Side coupling rods
  const rodGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.06, 1.24));
  for (const side of [-1, 1]) {
    const rod = new THREE.Mesh(rodGeo, steelMat);
    rod.position.set(side * 0.54, 0.26, 0.03);
    bodyGroup.add(rod);
    sideRods.push(rod);
  }

  // 10. Optional cute trailing coal tender / passenger car (for showcase & menu)
  let carriage: THREE.Group | undefined;
  if (includeCarriage) {
    carriage = new THREE.Group();
    carriage.position.set(0, 0, -1.65);

    // Coupler bar
    const coupler = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.08, 0.45)), secondaryMat);
    coupler.position.set(0, 0.34, 0.68);
    carriage.add(coupler);

    const carBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 0.16, 1.1)), secondaryMat);
    carBase.position.set(0, 0.32, 0);
    carBase.castShadow = true;
    carriage.add(carBase);

    const carBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.58, 1.0)), paintMat);
    carBody.position.set(0, 0.66, 0);
    carBody.castShadow = true;
    carriage.add(carBody);

    const carWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 0.24, 0.66)), windowMat);
    carWin.position.set(0, 0.72, 0);
    carriage.add(carWin);

    const carRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96, 0.1, 1.12)), roofMat);
    carRoof.position.set(0, 0.99, 0);
    carRoof.castShadow = true;
    carriage.add(carRoof);

    for (const cz of [-0.32, 0.32]) {
      for (const side of [-1, 1]) {
        const w = new THREE.Group();
        w.position.set(side * 0.43, 0.22, cz);
        const wd = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 14)).rotateZ(Math.PI / 2),
          wheelMat,
        );
        const wt = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.19, 0.03, 8, 14)).rotateY(Math.PI / 2),
          steelMat,
        );
        const sp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.32, 0.04)), trimMat);
        w.add(wd, wt, sp);
        carriage.add(w);
        wheels.push(w);
      }
    }

    root.add(carriage);
  }

  let wheelPhase = 0;

  return {
    group: root,
    wheels,
    sideRods,
    headlightMaterials,
    chimneyLocalPos,
    carriage,
    setHeadlights: (bright: boolean) => {
      for (const m of headlightMaterials) {
        m.emissiveIntensity = bright ? 2.6 : 0.4;
      }
    },
    updateAnimation: (deltaDist: number, elapsed: number, isMoving: boolean) => {
      // Spin wheels proportional to real distance traveled (wheel radius = 0.24)
      const dAngle = deltaDist / 0.24;
      wheelPhase += dAngle;
      for (const w of wheels) {
        w.rotation.x = wheelPhase;
      }
      // Side coupling rods orbit cleanly with wheel rotation
      for (const rod of sideRods) {
        rod.position.y = 0.26 + Math.sin(wheelPhase) * 0.07;
        rod.position.z = 0.03 + Math.cos(wheelPhase) * 0.07;
      }
      // Gentle playful chug bounce when moving or soft breathing idle at station
      if (isMoving) {
        bodyGroup.position.y = Math.abs(Math.sin(elapsed * 14)) * 0.035;
        bodyGroup.rotation.z = Math.sin(elapsed * 7) * 0.025;
      } else {
        bodyGroup.position.y = Math.sin(elapsed * 3.2) * 0.012;
        bodyGroup.rotation.z = 0;
      }
    },
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
