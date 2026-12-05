import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  WORLD_THEMES,
  type CameraMode,
  type GraphicsQuality,
  type GridCellData,
  type GridCoord,
  type LevelDefinition,
  type PlaceableTrackType,
  type RotationStep,
  type WorldId,
} from '../data/trackTypes';
import { getTrainById, type TrainId } from '../data/trains';
import { canPlaceTrackAtCell, rotationStepToThreeY } from './TrackConnections';
import {
  buildRailwayPath,
  gridToWorld,
  sampleRailwayAtDistance,
  TILE_SIZE,
  type RailwayPathData,
} from './PathFinder';
import type { PathCellStep } from './TrackValidator';
import { createProceduralTextures, type ProceduralTextureSet } from './ProceduralTextures';
import { buildTrainModel, type TrainRig } from './TrainModels';
import {
  buildGhostPiece,
  buildTrackPieceGroup,
  createTrackMaterials,
  type TrackMaterialsCache,
} from './TrackMeshFactory';
import { buildLivingWorld, type AnimatedWorldHandle } from './WorldBuilder';

export type SceneMode = 'menu' | 'garage' | 'gameplay';

export type TrainRunPhase = 'idle' | 'celebrate_start' | 'riding' | 'arrived';

export interface GameSceneProps {
  sceneMode: SceneMode;
  world: WorldId;
  level: LevelDefinition | null;
  grid: GridCellData[][];
  selectedTrainId: TrainId;
  selectedTrackType: PlaceableTrackType | null;
  selectedRotation: RotationStep;
  removeMode: boolean;
  draggingTrack: { type: PlaceableTrackType; rotation: RotationStep } | null;
  cameraMode: CameraMode;
  graphicsQuality: GraphicsQuality;
  cameraSensitivity: number;
  hintCell: GridCoord | null;
  errorCell: GridCoord | null;
  solvedPath: PathCellStep[] | null;
  trainPhase: TrainRunPhase;
  paused: boolean;
  onCellPlace: (x: number, z: number, type: PlaceableTrackType, rotation: RotationStep) => void;
  onCellRotate: (x: number, z: number) => void;
  onCellRemove: (x: number, z: number) => void;
  onInvalidDrop: (reason: string) => void;
  onTrainDepart: () => void;
  onTrainChug: () => void;
  onTrainArrived: () => void;
  onDragEnd: () => void;
}

interface PlacedTrackEntry {
  key: string;
  type: string;
  fixed: boolean;
  group: THREE.Group;
  targetRotY: number;
  currentRotY: number;
  popProgress: number;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _pointerNDC = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function shortestAngleLerp(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

export function GameScene(props: GameSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef<GameSceneProps>(props);
  propsRef.current = props;

  // Imperative handles kept across React renders so WebGLRenderer mounts ONCE
  const engineRef = useRef<{
    rebuildWorld: () => void;
    syncTracks: () => void;
    rebuildTrain: () => void;
    syncGhost: (gx: number | null, gz: number | null) => void;
    syncHighlights: () => void;
    syncSolvedRun: () => void;
    syncQuality: () => void;
  } | null>(null);

  // Mount Three.js once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl && propsRef.current.graphicsQuality !== 'low';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      44,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.2,
      180,
    );
    camera.position.set(0, 4.2, 12.2);
    camera.lookAt(0, 1.3, 0);

    // Mandatory studio environment reflections via PMREM RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Warm sun directional key light + cool sky/ground HemisphereLight (balanced contrast)
    const hemiLight = new THREE.HemisphereLight(0x9ad8ff, 0x4b7838, 0.7);
    hemiLight.position.set(0, 30, 0);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1cc, 1.28);
    sunLight.position.set(14, 24, 12);
    sunLight.castShadow = !isSoftwareGl && propsRef.current.graphicsQuality !== 'low';
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 65;
    const d = 16;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xc2e0ff, 0.45);
    rimLight.position.set(-14, 10, -14);
    scene.add(rimLight);

    // Procedural textures
    const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const textures: ProceduralTextureSet = createProceduralTextures(maxAniso);

    // Root scene groups
    const worldContainer = new THREE.Group();
    const tracksContainer = new THREE.Group();
    const menuLoopContainer = new THREE.Group();
    const ghostContainer = new THREE.Group();
    const highlightsContainer = new THREE.Group();
    const trainContainer = new THREE.Group();
    scene.add(
      worldContainer,
      tracksContainer,
      menuLoopContainer,
      ghostContainer,
      highlightsContainer,
      trainContainer,
    );

    // Hint & error highlight rings
    const hintRingMat = new THREE.MeshBasicMaterial({
      color: 0xffc300,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const hintRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.12, 24), hintRingMat);
    hintRing.rotation.x = -Math.PI / 2;
    hintRing.position.y = 0.19;
    hintRing.visible = false;

    const errorRingMat = new THREE.MeshBasicMaterial({
      color: 0xff4d4f,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const errorRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.12, 24), errorRingMat);
    errorRing.rotation.x = -Math.PI / 2;
    errorRing.position.y = 0.2;
    errorRing.visible = false;
    highlightsContainer.add(hintRing, errorRing);

    let currentWorldHandle: AnimatedWorldHandle | null = null;
    let currentTrackMats: TrackMaterialsCache | null = null;
    let currentTrainRig: TrainRig | null = null;
    const placedTracks = new Map<string, PlacedTrackEntry>();

    // Menu circular scenic track loop
    let menuTrackRadius = 5.4;
    let menuLoopAngle = 0;

    // Camera orbit offsets for user interaction
    let orbitYaw = 0;
    let orbitZoom = 1.0;
    const camPosCurrent = new THREE.Vector3(0, 4.2, 12.2);
    const camLookCurrent = new THREE.Vector3(0, 1.3, 0);
    const camPosTarget = new THREE.Vector3(0, 4.2, 12.2);
    const camLookTarget = new THREE.Vector3(0, 1.3, 0);

    // Train animation runtime state
    let activePathData: RailwayPathData | null = null;
    let runElapsed = 0;
    let trainDistance = 0;
    let lastSmokeTime = 0;
    let lastChugTime = 0;
    let departedNotified = false;
    let arrivedNotified = false;

    // Hover & ghost tracking
    let hoveredCell: GridCoord | null = null;
    let lastGhostKey = '';
    const raycaster = new THREE.Raycaster();

    const clearGroup = (g: THREE.Group) => {
      while (g.children.length > 0) {
        const child = g.children[0];
        g.remove(child);
      }
    };

    const buildMenuLoopTracks = (mats: TrackMaterialsCache) => {
      clearGroup(menuLoopContainer);
      const count = 28;
      const sleeperGeo = new THREE.BoxGeometry(0.22, 0.08, 1.28);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const m = new THREE.Mesh(sleeperGeo, mats.woodMat);
        m.position.set(Math.cos(a) * menuTrackRadius, 0.06, Math.sin(a) * menuTrackRadius);
        m.rotation.y = -a + Math.PI / 2;
        menuLoopContainer.add(m);
      }
      const innerRail = new THREE.Mesh(
        new THREE.TorusGeometry(menuTrackRadius - 0.42, 0.05, 8, 64),
        mats.steelMat,
      );
      innerRail.rotation.x = Math.PI / 2;
      innerRail.position.y = 0.14;
      const outerRail = new THREE.Mesh(
        new THREE.TorusGeometry(menuTrackRadius + 0.42, 0.05, 8, 64),
        mats.steelMat,
      );
      outerRail.rotation.x = Math.PI / 2;
      outerRail.position.y = 0.14;
      menuLoopContainer.add(innerRail, outerRail);
    };

    const buildGaragePedestal = (mats: TrackMaterialsCache) => {
      clearGroup(menuLoopContainer);
      // Wooden turntable track display stand
      const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.35, 32), mats.woodMat);
      base.position.y = -0.16;
      base.receiveShadow = true;
      menuLoopContainer.add(base);

      const straightPiece = buildTrackPieceGroup('straight', mats, true);
      straightPiece.rotation.y = Math.PI / 2;
      straightPiece.scale.set(1.8, 1, 1);
      menuLoopContainer.add(straightPiece);
    };

    const rebuildWorld = () => {
      const p = propsRef.current;
      const theme = WORLD_THEMES[p.world];
      scene.background = new THREE.Color(theme.skyHorizon);
      scene.fog = new THREE.Fog(theme.fogColor, 26, 76);

      if (currentWorldHandle) {
        worldContainer.remove(currentWorldHandle.group);
        currentWorldHandle.dispose();
        currentWorldHandle = null;
      }
      if (currentTrackMats) {
        currentTrackMats.dispose();
        currentTrackMats = null;
      }
      placedTracks.clear();
      clearGroup(tracksContainer);
      clearGroup(ghostContainer);
      lastGhostKey = '';

      currentTrackMats = createTrackMaterials(textures, p.world);
      const worldLevel = p.sceneMode === 'gameplay' ? p.level : null;
      currentWorldHandle = buildLivingWorld(p.world, worldLevel, textures, p.graphicsQuality);
      worldContainer.add(currentWorldHandle.group);

      if (p.sceneMode === 'menu') {
        buildMenuLoopTracks(currentTrackMats);
        camPosCurrent.set(0, 4.1, 11.8);
        camPosTarget.set(0, 4.1, 11.8);
        camLookCurrent.set(0, 1.35, -1.2);
        camLookTarget.set(0, 1.35, -1.2);
      } else if (p.sceneMode === 'garage') {
        buildGaragePedestal(currentTrackMats);
        camPosCurrent.set(0, 2.05, 5.4);
        camPosTarget.set(0, 2.05, 5.4);
        camLookCurrent.set(0, 0.95, 0);
        camLookTarget.set(0, 0.95, 0);
      } else {
        clearGroup(menuLoopContainer);
        const span = (p.level?.gridSize ?? 6) * TILE_SIZE;
        camPosCurrent.set(0, span * 0.82, span * 0.98);
        camPosTarget.set(0, span * 0.82, span * 0.98);
        camLookCurrent.set(0, -0.2, 0.6);
        camLookTarget.set(0, -0.2, 0.6);
      }

      // Reset orbit mildly on level switch
      orbitYaw = 0;
      orbitZoom = 1.0;
      camera.position.copy(camPosCurrent);
      camera.lookAt(camLookCurrent);
    };

    const rebuildTrain = () => {
      const p = propsRef.current;
      if (currentTrainRig) {
        trainContainer.remove(currentTrainRig.group);
        currentTrainRig.dispose();
        currentTrainRig = null;
      }
      const def = getTrainById(p.selectedTrainId);
      const showCarriage = p.sceneMode === 'menu' || p.sceneMode === 'garage';
      currentTrainRig = buildTrainModel(def, textures.contactShadow, showCarriage);
      trainContainer.add(currentTrainRig.group);

      // Position train at start station immediately when in gameplay
      if (p.sceneMode === 'gameplay' && p.level) {
        const startPos = gridToWorld(p.level.start.x, p.level.start.z, p.level.gridSize);
        currentTrainRig.group.position.set(startPos.x, 0.04, startPos.z);
        // Align train nose (+Z) toward start.exitDir
        const dir = p.level.start.exitDir;
        const yaw =
          dir === 'EAST' ? Math.PI / 2 : dir === 'WEST' ? -Math.PI / 2 : dir === 'NORTH' ? Math.PI : 0;
        currentTrainRig.group.rotation.y = yaw;
      } else if (p.sceneMode === 'garage') {
        currentTrainRig.group.position.set(0, 0.14, 0.35);
        currentTrainRig.group.rotation.y = 0;
      }
    };

    const syncTracks = () => {
      const p = propsRef.current;
      if (p.sceneMode !== 'gameplay' || !p.level || !currentTrackMats) {
        placedTracks.clear();
        clearGroup(tracksContainer);
        return;
      }

      const activeKeys = new Set<string>();
      for (let z = 0; z < p.grid.length; z++) {
        for (let x = 0; x < p.grid[z].length; x++) {
          const cell = p.grid[z][x];
          if (!cell.piece) continue;
          const key = `${x},${z}`;
          activeKeys.add(key);

          const existing = placedTracks.get(key);
          const targetRotY = rotationStepToThreeY(cell.piece.rotation);

          if (existing && existing.type === cell.piece.type && existing.fixed === cell.piece.fixed) {
            existing.targetRotY = targetRotY;
          } else {
            if (existing) {
              tracksContainer.remove(existing.group);
            }
            const meshGroup = buildTrackPieceGroup(cell.piece.type, currentTrackMats, cell.piece.fixed);
            const wp = gridToWorld(x, z, p.level.gridSize);
            meshGroup.position.set(wp.x, 0, wp.z);
            meshGroup.rotation.y = targetRotY;
            tracksContainer.add(meshGroup);
            placedTracks.set(key, {
              key,
              type: cell.piece.type,
              fixed: cell.piece.fixed,
              group: meshGroup,
              targetRotY,
              currentRotY: targetRotY,
              popProgress: cell.piece.fixed ? 1 : 0,
            });
          }
        }
      }

      for (const [k, entry] of placedTracks.entries()) {
        if (!activeKeys.has(k)) {
          tracksContainer.remove(entry.group);
          placedTracks.delete(k);
        }
      }
    };

    const syncGhost = (gx: number | null, gz: number | null) => {
      const p = propsRef.current;
      if (
        p.sceneMode !== 'gameplay' ||
        !p.level ||
        !currentTrackMats ||
        p.trainPhase !== 'idle' ||
        gx === null ||
        gz === null
      ) {
        if (lastGhostKey !== '') {
          clearGroup(ghostContainer);
          lastGhostKey = '';
        }
        return;
      }

      const activeType = p.draggingTrack?.type ?? (p.removeMode ? null : p.selectedTrackType);
      const activeRot = p.draggingTrack?.rotation ?? p.selectedRotation;
      if (!activeType) {
        if (lastGhostKey !== '') {
          clearGroup(ghostContainer);
          lastGhostKey = '';
        }
        return;
      }

      const cell = p.grid[gz]?.[gx];
      const validity = canPlaceTrackAtCell(cell, activeType);
      const gKey = `${gx},${gz},${activeType},${activeRot},${validity.valid ? 1 : 0}`;
      if (gKey === lastGhostKey) return;
      lastGhostKey = gKey;

      clearGroup(ghostContainer);
      const ghost = buildGhostPiece(activeType, currentTrackMats, validity.valid);
      const wp = gridToWorld(gx, gz, p.level.gridSize);
      ghost.position.set(wp.x, 0.08, wp.z);
      ghost.rotation.y = rotationStepToThreeY(activeRot);
      ghostContainer.add(ghost);
    };

    const syncHighlights = () => {
      const p = propsRef.current;
      if (p.sceneMode !== 'gameplay' || !p.level) {
        hintRing.visible = false;
        errorRing.visible = false;
        return;
      }
      if (p.hintCell) {
        const hp = gridToWorld(p.hintCell.x, p.hintCell.z, p.level.gridSize);
        hintRing.position.set(hp.x, 0.19, hp.z);
        hintRing.visible = true;
      } else {
        hintRing.visible = false;
      }

      if (p.errorCell) {
        const ep = gridToWorld(p.errorCell.x, p.errorCell.z, p.level.gridSize);
        errorRing.position.set(ep.x, 0.2, ep.z);
        errorRing.visible = true;
      } else {
        errorRing.visible = false;
      }
    };

    const syncSolvedRun = () => {
      const p = propsRef.current;
      if (p.sceneMode === 'gameplay' && p.level && p.solvedPath && p.trainPhase !== 'idle') {
        if (!activePathData) {
          activePathData = buildRailwayPath(p.solvedPath, p.level.gridSize);
          runElapsed = 0;
          trainDistance = 0;
          departedNotified = false;
          arrivedNotified = false;
        }
      } else {
        activePathData = null;
        runElapsed = 0;
        trainDistance = 0;
        departedNotified = false;
        arrivedNotified = false;
        if (currentTrackMats) {
          currentTrackMats.glowMat.opacity = 0;
          currentTrackMats.lanternMat.emissiveIntensity = 0.85;
        }
        if (currentTrainRig && p.sceneMode === 'gameplay' && p.level) {
          currentTrainRig.setHeadlights(false);
          const sp = gridToWorld(p.level.start.x, p.level.start.z, p.level.gridSize);
          currentTrainRig.group.position.set(sp.x, 0.04, sp.z);
          const dir = p.level.start.exitDir;
          currentTrainRig.group.rotation.y =
            dir === 'EAST' ? Math.PI / 2 : dir === 'WEST' ? -Math.PI / 2 : dir === 'NORTH' ? Math.PI : 0;
        }
      }
    };

    const syncQuality = () => {
      const q = propsRef.current.graphicsQuality;
      const enableShadows = !isSoftwareGl && q !== 'low';
      renderer.shadowMap.enabled = enableShadows;
      sunLight.castShadow = enableShadows;
      if (!isSoftwareGl) {
        renderer.setPixelRatio(q === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : 1.5));
      }
    };

    engineRef.current = {
      rebuildWorld,
      syncTracks,
      rebuildTrain,
      syncGhost,
      syncHighlights,
      syncSolvedRun,
      syncQuality,
    };

    // Initial build
    rebuildWorld();
    rebuildTrain();
    syncTracks();
    syncHighlights();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycast helper converting pointer coordinates via live bounding rect
    const pickGridCell = (clientX: number, clientY: number): GridCoord | null => {
      if (!currentWorldHandle || propsRef.current.sceneMode !== 'gameplay') return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      _pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointerNDC, camera);
      const hits = raycaster.intersectObjects(currentWorldHandle.interactableTiles, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData;
        if (typeof ud.gridX === 'number' && typeof ud.gridZ === 'number') {
          return { x: ud.gridX, z: ud.gridZ };
        }
      }
      return null;
    };

    // Pointer / Drag / Orbit / Wheel listeners
    let isOrbitDragging = false;
    let lastOrbitX = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      const p = propsRef.current;
      if (p.sceneMode !== 'gameplay') return;
      pointerDownPos = { x: e.clientX, y: e.clientY };

      if (e.button === 2) {
        // Right click on a placed tile rotates it!
        const cellCoord = pickGridCell(e.clientX, e.clientY);
        if (cellCoord && p.trainPhase === 'idle') {
          const cell = p.grid[cellCoord.z]?.[cellCoord.x];
          if (cell?.piece && !cell.piece.fixed) {
            p.onCellRotate(cellCoord.x, cellCoord.z);
            return;
          }
        }
        isOrbitDragging = true;
        lastOrbitX = e.clientX;
        return;
      }

      if (e.button === 1) {
        isOrbitDragging = true;
        lastOrbitX = e.clientX;
        return;
      }

      // Left-click directly on empty outside area lets player orbit gently
      if (e.button === 0 && !p.draggingTrack) {
        const cellCoord = pickGridCell(e.clientX, e.clientY);
        if (!cellCoord) {
          isOrbitDragging = true;
          lastOrbitX = e.clientX;
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const p = propsRef.current;
      if (isOrbitDragging) {
        const dx = e.clientX - lastOrbitX;
        lastOrbitX = e.clientX;
        orbitYaw -= dx * 0.005 * p.cameraSensitivity;
        orbitYaw = THREE.MathUtils.clamp(orbitYaw, -1.1, 1.1);
        return;
      }

      if (p.sceneMode === 'gameplay' && p.trainPhase === 'idle') {
        const cellCoord = pickGridCell(e.clientX, e.clientY);
        hoveredCell = cellCoord;
        syncGhost(cellCoord ? cellCoord.x : null, cellCoord ? cellCoord.z : null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const p = propsRef.current;
      if (isOrbitDragging) {
        isOrbitDragging = false;
        return;
      }

      // Completing a drag-and-drop from bottom track inventory!
      if (p.draggingTrack && p.sceneMode === 'gameplay' && p.trainPhase === 'idle') {
        const dropCell = pickGridCell(e.clientX, e.clientY);
        if (dropCell) {
          const cell = p.grid[dropCell.z]?.[dropCell.x];
          const check = canPlaceTrackAtCell(cell, p.draggingTrack.type);
          if (check.valid) {
            p.onCellPlace(dropCell.x, dropCell.z, p.draggingTrack.type, p.draggingTrack.rotation);
          } else {
            p.onInvalidDrop(check.reason ?? 'Try placing that track in an empty slot!');
          }
        }
        p.onDragEnd();
        syncGhost(null, null);
        return;
      }

      // Click/Tap interaction on the 3D canvas
      if (e.target !== renderer.domElement || e.button !== 0) return;
      if (p.sceneMode !== 'gameplay' || p.trainPhase !== 'idle') return;
      const movedDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (movedDist > 12) return;

      const cellCoord = pickGridCell(e.clientX, e.clientY);
      if (!cellCoord) return;
      const cell = p.grid[cellCoord.z]?.[cellCoord.x];
      if (!cell) return;

      if (p.removeMode || e.shiftKey) {
        if (cell.piece && !cell.piece.fixed) {
          p.onCellRemove(cellCoord.x, cellCoord.z);
        }
        return;
      }

      // Clicking an already-placed non-fixed track smoothly rotates it!
      if (cell.piece && !cell.piece.fixed) {
        p.onCellRotate(cellCoord.x, cellCoord.z);
        return;
      }

      // Clicking an empty cell places the currently selected track piece!
      if (!cell.piece && p.selectedTrackType) {
        const check = canPlaceTrackAtCell(cell, p.selectedTrackType);
        if (check.valid) {
          p.onCellPlace(cellCoord.x, cellCoord.z, p.selectedTrackType, p.selectedRotation);
        } else {
          p.onInvalidDrop(check.reason ?? 'Choose a matching track piece for this spot!');
        }
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (propsRef.current.sceneMode === 'gameplay') {
        e.preventDefault();
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (propsRef.current.sceneMode !== 'gameplay') return;
      e.preventDefault();
      orbitZoom = THREE.MathUtils.clamp(
        orbitZoom + e.deltaY * 0.0008 * propsRef.current.cameraSensitivity,
        0.65,
        1.45,
      );
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    // ResizeObserver for crisp responsive framing
    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Software-WebGL-safe animation loop
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let totalElapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, isSoftwareGl ? 0.12 : 0.05);

      const p = propsRef.current;
      if (!p.paused) {
        totalElapsed += dt;
      }

      // 1. Update living environment animations
      if (currentWorldHandle && !p.paused) {
        currentWorldHandle.update(dt, totalElapsed);
      }

      // 2. Smoothly animate placed track pops & 90° rotations
      for (const entry of placedTracks.values()) {
        if (entry.popProgress < 1) {
          entry.popProgress = Math.min(1, entry.popProgress + dt * 6.5);
          const s =
            entry.popProgress < 0.7
              ? THREE.MathUtils.lerp(0.25, 1.12, entry.popProgress / 0.7)
              : THREE.MathUtils.lerp(1.12, 1.0, (entry.popProgress - 0.7) / 0.3);
          entry.group.scale.set(s, s, s);
        }
        entry.currentRotY = shortestAngleLerp(
          entry.currentRotY,
          entry.targetRotY,
          1 - Math.exp(-16 * dt),
        );
        entry.group.rotation.y = entry.currentRotY;
      }

      // Pulse hint / error ring gently
      if (hintRing.visible) {
        const s = 1 + Math.sin(totalElapsed * 5) * 0.1;
        hintRing.scale.set(s, s, 1);
      }
      if (errorRing.visible) {
        const s = 1 + Math.sin(totalElapsed * 6) * 0.1;
        errorRing.scale.set(s, s, 1);
      }

      // 3. Mode-specific train & camera choreography
      if (p.sceneMode === 'menu') {
        if (currentTrainRig && !p.paused) {
          const speedRad = 0.42;
          menuLoopAngle += speedRad * dt;
          const x = Math.cos(menuLoopAngle) * menuTrackRadius;
          const z = Math.sin(menuLoopAngle) * menuTrackRadius;
          const tx = -Math.sin(menuLoopAngle);
          const tz = Math.cos(menuLoopAngle);
          currentTrainRig.group.position.set(x, 0.05, z);
          currentTrainRig.group.rotation.y = Math.atan2(tx, tz);
          currentTrainRig.setHeadlights(true);
          currentTrainRig.updateAnimation(speedRad * menuTrackRadius * dt, totalElapsed, true);

          if (currentWorldHandle && totalElapsed - lastSmokeTime > 0.22) {
            lastSmokeTime = totalElapsed;
            _vec3A.copy(currentTrainRig.chimneyLocalPos);
            currentTrainRig.group.localToWorld(_vec3A);
            currentWorldHandle.spawnSmoke(_vec3A, getTrainById(p.selectedTrainId).smokeColor);
          }
        }
        camPosTarget.set(Math.sin(totalElapsed * 0.14) * 3.0, 4.1, 11.8);
        camLookTarget.set(0, 1.35, -1.2);
      } else if (p.sceneMode === 'garage') {
        if (currentTrainRig && !p.paused) {
          currentTrainRig.group.position.set(0, 0.15, 0.35);
          currentTrainRig.group.rotation.y = totalElapsed * 0.55;
          currentTrainRig.setHeadlights(true);
          currentTrainRig.updateAnimation(dt * 1.4, totalElapsed, false);
          if (currentWorldHandle && totalElapsed - lastSmokeTime > 0.45) {
            lastSmokeTime = totalElapsed;
            _vec3A.copy(currentTrainRig.chimneyLocalPos);
            currentTrainRig.group.localToWorld(_vec3A);
            currentWorldHandle.spawnSmoke(_vec3A, getTrainById(p.selectedTrainId).smokeColor);
          }
        }
        camPosTarget.set(0, 2.05, 5.4);
        camLookTarget.set(0, 0.95, 0);
      } else if (p.sceneMode === 'gameplay' && p.level) {
        const boardSpan = p.level.gridSize * TILE_SIZE;

        if (p.trainPhase === 'idle') {
          if (currentTrainRig && !p.paused) {
            currentTrainRig.updateAnimation(0, totalElapsed, false);
            if (currentWorldHandle && totalElapsed - lastSmokeTime > 0.85) {
              lastSmokeTime = totalElapsed;
              _vec3A.copy(currentTrainRig.chimneyLocalPos);
              currentTrainRig.group.localToWorld(_vec3A);
              currentWorldHandle.spawnSmoke(_vec3A, getTrainById(p.selectedTrainId).smokeColor);
            }
          }

          if (p.cameraMode === 'top') {
            camPosTarget.set(
              Math.sin(orbitYaw) * 1.5,
              boardSpan * 1.32 * orbitZoom,
              Math.cos(orbitYaw) * 2.2,
            );
            camLookTarget.set(0, 0, 0.4);
          } else {
            const dist = boardSpan * 0.98 * orbitZoom;
            camPosTarget.set(
              Math.sin(orbitYaw) * dist,
              boardSpan * 0.82 * orbitZoom,
              Math.cos(orbitYaw) * dist,
            );
            camLookTarget.set(0, -0.2, 0.6);
          }
        } else if (activePathData && currentTrainRig && !p.paused) {
          runElapsed += dt;

          // Glow tracks & brighten station lanterns during celebration start
          if (currentTrackMats) {
            currentTrackMats.lanternMat.emissiveIntensity = 2.6 + Math.sin(totalElapsed * 9) * 0.5;
            const glowAlpha =
              runElapsed < 1.0 ? Math.sin((runElapsed / 1.0) * Math.PI) * 0.72 : 0.16;
            currentTrackMats.glowMat.opacity = Math.max(0, glowAlpha);
          }
          currentTrainRig.setHeadlights(true);

          if (runElapsed < 0.55) {
            // Pre-departure whistle & steam puff anticipation
            currentTrainRig.updateAnimation(0, totalElapsed, false);
            if (currentWorldHandle && totalElapsed - lastSmokeTime > 0.14) {
              lastSmokeTime = totalElapsed;
              _vec3A.copy(currentTrainRig.chimneyLocalPos);
              currentTrainRig.group.localToWorld(_vec3A);
              currentWorldHandle.spawnSmoke(_vec3A, getTrainById(p.selectedTrainId).smokeColor);
            }
          } else {
            if (!departedNotified) {
              departedNotified = true;
              p.onTrainDepart();
            }

            // Smooth acceleration out of Start Station & graceful slowdown into Destination Station
            const totalLen = activePathData.totalLength;
            const progress = totalLen > 0 ? trainDistance / totalLen : 1;
            const accelFactor = THREE.MathUtils.smoothstep(progress, 0.0, 0.14);
            const decelFactor = 1 - THREE.MathUtils.smoothstep(progress, 0.82, 1.0);
            const cruiseSpeed = 4.65;
            const speed = Math.max(0.75, cruiseSpeed * (0.28 + 0.72 * Math.min(accelFactor, decelFactor)));

            const prevDist = trainDistance;
            trainDistance = Math.min(totalLen, trainDistance + speed * dt);
            const moved = trainDistance - prevDist;

            const sample = sampleRailwayAtDistance(activePathData, trainDistance);
            currentTrainRig.group.position.set(sample.x, 0.04, sample.z);
            currentTrainRig.group.rotation.y = shortestAngleLerp(
              currentTrainRig.group.rotation.y,
              sample.yaw,
              1 - Math.exp(-14 * dt),
            );
            currentTrainRig.updateAnimation(moved, totalElapsed, moved > 0.001);

            // Smoke puffs + chug sound while rolling
            if (trainDistance < totalLen) {
              if (currentWorldHandle && totalElapsed - lastSmokeTime > 0.14) {
                lastSmokeTime = totalElapsed;
                _vec3A.copy(currentTrainRig.chimneyLocalPos);
                currentTrainRig.group.localToWorld(_vec3A);
                currentWorldHandle.spawnSmoke(_vec3A, getTrainById(p.selectedTrainId).smokeColor);
              }
              if (totalElapsed - lastChugTime > 0.28) {
                lastChugTime = totalElapsed;
                p.onTrainChug();
              }
            } else if (!arrivedNotified) {
              arrivedNotified = true;
              if (currentWorldHandle) {
                _vec3B.set(sample.x, 0.4, sample.z);
                currentWorldHandle.triggerCelebrationBurst(_vec3B);
              }
              p.onTrainArrived();
            }
          }

          // Smooth cinematic Follow-Train Camera
          const trainPos = currentTrainRig.group.position;
          const forwardX = Math.sin(currentTrainRig.group.rotation.y);
          const forwardZ = Math.cos(currentTrainRig.group.rotation.y);
          if (p.cameraMode === 'top') {
            camPosTarget.set(trainPos.x, boardSpan * 1.15, trainPos.z + 2.0);
            camLookTarget.set(trainPos.x, 0.3, trainPos.z);
          } else {
            camPosTarget.set(
              trainPos.x - forwardX * 5.6 + 2.2,
              4.8,
              trainPos.z - forwardZ * 5.6 + 3.2,
            );
            camLookTarget.set(trainPos.x + forwardX * 1.2, 0.75, trainPos.z + forwardZ * 1.2);
          }
        }
      }

      // Exponential camera damping
      const camAlpha = 1 - Math.exp(-4.8 * dt);
      camPosCurrent.lerp(camPosTarget, camAlpha);
      camLookCurrent.lerp(camLookTarget, camAlpha);
      camera.position.copy(camPosCurrent);
      _vec3C.copy(camLookCurrent);
      camera.lookAt(_vec3C);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('wheel', onWheel);

      if (currentWorldHandle) currentWorldHandle.dispose();
      if (currentTrackMats) currentTrackMats.dispose();
      if (currentTrainRig) currentTrainRig.dispose();
      textures.dispose();
      envTarget.dispose();
      hintRing.geometry.dispose();
      hintRingMat.dispose();
      errorRing.geometry.dispose();
      errorRingMat.dispose();
      renderer.dispose();
      engineRef.current = null;
    };
  }, []);

  // Reactive syncs that update the existing Three.js scene without recreating WebGLRenderer
  useEffect(() => {
    engineRef.current?.rebuildWorld();
    engineRef.current?.rebuildTrain();
    engineRef.current?.syncTracks();
    engineRef.current?.syncHighlights();
    engineRef.current?.syncSolvedRun();
  }, [props.sceneMode, props.world, props.level?.id, props.graphicsQuality]);

  useEffect(() => {
    engineRef.current?.rebuildTrain();
  }, [props.selectedTrainId]);

  useEffect(() => {
    engineRef.current?.syncTracks();
    engineRef.current?.syncGhost(null, null);
  }, [props.grid]);

  useEffect(() => {
    engineRef.current?.syncHighlights();
  }, [props.hintCell, props.errorCell]);

  useEffect(() => {
    engineRef.current?.syncSolvedRun();
    if (props.trainPhase !== 'idle') {
      engineRef.current?.syncGhost(null, null);
    }
  }, [props.solvedPath, props.trainPhase]);

  useEffect(() => {
    engineRef.current?.syncQuality();
  }, [props.graphicsQuality]);

  return (
    <div
      ref={mountRef}
      data-testid="railway-3d-canvas"
      className="fixed inset-0 w-full h-full z-0"
      aria-label="3D Choo Choo Adventures Railway World"
    />
  );
}
