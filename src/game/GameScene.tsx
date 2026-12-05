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
import type { BridgePartType, BridgeSlotCategory } from '../data/bridgeTypes';
import { getTrainById, type TrainId } from '../data/trains';
import { canPlaceTrackAtCell, directionToRotation, rotationStepToThreeY } from './TrackConnections';
import {
  buildRailwayPath,
  gridToWorld,
  sampleRailwayAtDistance,
  TILE_SIZE,
  type RailwayPathData,
} from './PathFinder';
import type { PathCellStep } from './TrackValidator';
import {
  buildBridgePathSteps,
  canPlaceBridgePartOnSlot,
  type BridgeBoardState,
} from './BridgeManager';
import { createProceduralTextures, type ProceduralTextureSet } from './ProceduralTextures';
import { buildTrainModel, type TrainRig } from './TrainModels';
import {
  buildGhostPiece,
  buildTrackPieceGroup,
  createTrackMaterials,
  type TrackMaterialsCache,
} from './TrackMeshFactory';
import {
  buildBridgePartGroup,
  buildBridgeSnapSlotIndicator,
  createBridgeMaterials,
  getCategoryBuildPhase,
  type BridgeMaterialsCache,
} from './BridgeMeshFactory';
import { buildLivingWorld, type AnimatedWorldHandle } from './WorldBuilder';

export type SceneMode = 'menu' | 'garage' | 'gameplay' | 'bridge';

export type TrainRunPhase = 'idle' | 'celebrate_start' | 'riding' | 'arrived';

export interface CameraControlCommand {
  type: 'zoom_in' | 'zoom_out' | 'rotate_left' | 'rotate_right' | 'reset';
  seq: number;
}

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
  cameraCommand?: CameraControlCommand | null;
  graphicsQuality: GraphicsQuality;
  cameraSensitivity: number;
  hintCell: GridCoord | null;
  errorCell: GridCoord | null;
  solvedPath: PathCellStep[] | null;
  trainPhase: TrainRunPhase;
  paused: boolean;
  // Bridge Builder mode props
  bridgeState?: BridgeBoardState | null;
  selectedBridgePart?: BridgePartType | null;
  selectedBridgeRotation?: RotationStep;
  draggingBridgePart?: { partType: BridgePartType; rotation: RotationStep } | null;
  bridgeHintSlotId?: string | null;
  bridgeBuildTrigger?: number;
  trainSpeedMultiplier?: number;
  honkTrigger?: number;
  onCellPlace: (x: number, z: number, type: PlaceableTrackType, rotation: RotationStep) => void;
  onCellRotate: (x: number, z: number) => void;
  onCellRemove: (x: number, z: number) => void;
  onBridgeSlotPlace?: (slotId: string, partType: BridgePartType, rotation: RotationStep) => void;
  onBridgeSlotRotate?: (slotId: string) => void;
  onBridgeSlotRemove?: (slotId: string) => void;
  onBridgeBuildAnimDone?: () => void;
  onInvalidDrop: (reason: string) => void;
  onTrainDepart: () => void;
  onTrainChug: () => void;
  onTrainTunnelEnter?: () => void;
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

interface PlacedBridgeEntry {
  slotId: string;
  partType: BridgePartType;
  category: BridgeSlotCategory;
  design: string;
  gridX: number;
  gridZ: number;
  group: THREE.Group;
  baseWorldX: number;
  baseWorldZ: number;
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

  const engineRef = useRef<{
    rebuildWorld: () => void;
    syncTracks: () => void;
    syncBridgeParts: () => void;
    rebuildTrain: () => void;
    syncGhost: (gx: number | null, gz: number | null) => void;
    syncBridgeGhost: (slotId: string | null) => void;
    syncHighlights: () => void;
    syncSolvedRun: () => void;
    triggerBridgeBuildAnim: () => void;
    triggerTrainHonk: () => void;
    applyCameraCommand: (cmd: CameraControlCommand) => void;
    syncQuality: () => void;
  } | null>(null);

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
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl && propsRef.current.graphicsQuality !== 'low';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      44,
      (container.clientWidth || window.innerWidth) /
        Math.max(1, container.clientHeight || window.innerHeight),
      0.2,
      400,
    );
    camera.position.set(0, 4.2, 12.2);
    camera.lookAt(0, 1.3, 0);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xb4e4ff, 0x5b8f44, 0.86);
    hemiLight.position.set(0, 40, 0);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff5d9, 1.38);
    sunLight.position.set(18, 28, 16);
    sunLight.castShadow = !isSoftwareGl && propsRef.current.graphicsQuality !== 'low';
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 90;
    const d = 22;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.025;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xd4ecff, 0.52);
    rimLight.position.set(-16, 12, -16);
    scene.add(rimLight);

    const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const textures: ProceduralTextureSet = createProceduralTextures(maxAniso);

    // Root scene groups
    const worldContainer = new THREE.Group();
    const tracksContainer = new THREE.Group();
    const bridgePartsContainer = new THREE.Group();
    const bridgeSlotsContainer = new THREE.Group();
    const menuLoopContainer = new THREE.Group();
    const ghostContainer = new THREE.Group();
    const highlightsContainer = new THREE.Group();
    const trainContainer = new THREE.Group();
    scene.add(
      worldContainer,
      tracksContainer,
      bridgePartsContainer,
      bridgeSlotsContainer,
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
    let currentBridgeMats: BridgeMaterialsCache | null = createBridgeMaterials(textures);
    let currentTrainRig: TrainRig | null = null;
    const placedTracks = new Map<string, PlacedTrackEntry>();
    const placedBridgeEntries = new Map<string, PlacedBridgeEntry>();
    let interactableBridgeSlots: THREE.Mesh[] = [];

    // Menu circular scenic track loop
    const menuTrackRadius = 5.4;
    let menuLoopAngle = 0;

    // Camera orbit, zoom & safe clamped panning state
    let orbitYaw = 0;
    let orbitZoom = 1.0;
    let panOffsetX = 0;
    let panOffsetZ = 0;
    const heldKeys = new Set<string>();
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
    let wasInTunnel = false;

    // Bridge construction & drawbridge animation state
    let bridgeBuildAnimating = false;
    let bridgeBuildProgress = 1;
    let bridgeBuildDoneNotified = false;
    let drawbridgeAngle = 0; // 0 = lowered flush, ~0.72 rad = raised
    let honkBounce = 0; // Joyful hop animation when kids honk the train horn!

    // Hover & ghost tracking
    let lastGhostKey = '';
    const raycaster = new THREE.Raycaster();

    const clearGroup = (g: THREE.Group) => {
      while (g.children.length > 0) {
        g.remove(g.children[0]);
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
      const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.35, 32), mats.woodMat);
      base.position.y = -0.16;
      base.receiveShadow = true;
      menuLoopContainer.add(base);

      const straightPiece = buildTrackPieceGroup('straight', mats, true);
      straightPiece.rotation.y = Math.PI / 2;
      straightPiece.scale.set(1.8, 1, 1);
      menuLoopContainer.add(straightPiece);
    };

    const buildBridgeFixedApproaches = (mats: TrackMaterialsCache) => {
      const p = propsRef.current;
      clearGroup(tracksContainer);
      placedTracks.clear();
      if (p.sceneMode !== 'bridge' || !p.bridgeState) return;

      const bLvl = p.bridgeState.level;
      // Start Station
      const startMesh = buildTrackPieceGroup('start', mats, true);
      const sp = gridToWorld(bLvl.start.x, bLvl.start.z, bLvl.gridSize);
      startMesh.position.set(sp.x, 0, sp.z);
      startMesh.rotation.y = rotationStepToThreeY(directionToRotation(bLvl.start.exitDir));
      tracksContainer.add(startMesh);

      // End Station
      const endMesh = buildTrackPieceGroup('end', mats, true);
      const ep = gridToWorld(bLvl.end.x, bLvl.end.z, bLvl.gridSize);
      endMesh.position.set(ep.x, 0, ep.z);
      endMesh.rotation.y = rotationStepToThreeY(directionToRotation(bLvl.end.entryDir));
      tracksContainer.add(endMesh);

      // Fixed approach track tiles leading right up to the bridge gap
      for (const ac of bLvl.approachCells) {
        const m = buildTrackPieceGroup(ac.type, mats, true);
        const wp = gridToWorld(ac.x, ac.z, bLvl.gridSize);
        m.position.set(wp.x, 0, wp.z);
        m.rotation.y = rotationStepToThreeY(ac.rotation);
        tracksContainer.add(m);
      }
    };

    const rebuildWorld = () => {
      const p = propsRef.current;
      const theme = WORLD_THEMES[p.world];
      scene.background = new THREE.Color(theme.skyHorizon);
      scene.fog = new THREE.Fog(theme.fogColor, 48, 155);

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
      placedBridgeEntries.clear();
      interactableBridgeSlots = [];
      clearGroup(tracksContainer);
      clearGroup(bridgePartsContainer);
      clearGroup(bridgeSlotsContainer);
      clearGroup(ghostContainer);
      lastGhostKey = '';
      bridgeBuildAnimating = false;
      bridgeBuildProgress = 1;

      currentTrackMats = createTrackMaterials(textures, p.world);
      const worldLevel = p.sceneMode === 'gameplay' ? p.level : null;
      const worldBridge = p.sceneMode === 'bridge' ? (p.bridgeState?.level ?? null) : null;
      currentWorldHandle = buildLivingWorld(
        p.world,
        worldLevel,
        textures,
        p.graphicsQuality,
        worldBridge,
      );
      worldContainer.add(currentWorldHandle.group);

      if (p.sceneMode === 'menu') {
        buildMenuLoopTracks(currentTrackMats);
        camPosCurrent.set(0, 4.3, 12.2);
        camPosTarget.set(0, 4.3, 12.2);
        camLookCurrent.set(0, 1.35, -1.2);
        camLookTarget.set(0, 1.35, -1.2);
      } else if (p.sceneMode === 'garage') {
        buildGaragePedestal(currentTrackMats);
        camPosCurrent.set(0, 2.05, 5.4);
        camPosTarget.set(0, 2.05, 5.4);
        camLookCurrent.set(0, 0.95, 0);
        camLookTarget.set(0, 0.95, 0);
      } else if (p.sceneMode === 'bridge' && p.bridgeState) {
        clearGroup(menuLoopContainer);
        buildBridgeFixedApproaches(currentTrackMats);
        const span = p.bridgeState.level.gridSize * TILE_SIZE;
        // Dramatic slight low-angle view showcasing the river/valley gap and bridge structure!
        camPosCurrent.set(0, span * 0.56, span * 0.92);
        camPosTarget.set(0, span * 0.56, span * 0.92);
        camLookCurrent.set(0, 0.15, 0.5);
        camLookTarget.set(0, 0.15, 0.5);
        drawbridgeAngle = p.bridgeState.level.hasDrawbridge && !p.bridgeState.drawbridgeLowered ? 0.72 : 0;
      } else {
        clearGroup(menuLoopContainer);
        const span = (p.level?.gridSize ?? 6) * TILE_SIZE;
        camPosCurrent.set(0, span * 0.9, span * 1.12);
        camPosTarget.set(0, span * 0.9, span * 1.12);
        camLookCurrent.set(0, -0.2, 1.05);
        camLookTarget.set(0, -0.2, 1.05);
      }

      orbitYaw = 0;
      orbitZoom = 1.0;
      panOffsetX = 0;
      panOffsetZ = 0;
      camera.position.copy(camPosCurrent);
      camera.lookAt(camLookCurrent);
      worldContainer.updateMatrixWorld(true);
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

      if (p.sceneMode === 'gameplay' && p.level) {
        const startPos = gridToWorld(p.level.start.x, p.level.start.z, p.level.gridSize);
        currentTrainRig.group.position.set(startPos.x, 0.04, startPos.z);
        const dir = p.level.start.exitDir;
        currentTrainRig.group.rotation.y =
          dir === 'EAST' ? Math.PI / 2 : dir === 'WEST' ? -Math.PI / 2 : dir === 'NORTH' ? Math.PI : 0;
      } else if (p.sceneMode === 'bridge' && p.bridgeState) {
        const bLvl = p.bridgeState.level;
        const startPos = gridToWorld(bLvl.start.x, bLvl.start.z, bLvl.gridSize);
        currentTrainRig.group.position.set(startPos.x, 0.04, startPos.z);
        const dir = bLvl.start.exitDir;
        currentTrainRig.group.rotation.y =
          dir === 'EAST' ? Math.PI / 2 : dir === 'WEST' ? -Math.PI / 2 : dir === 'NORTH' ? Math.PI : 0;
      } else if (p.sceneMode === 'garage') {
        currentTrainRig.group.position.set(0, 0.14, 0.35);
        currentTrainRig.group.rotation.y = 0;
      }
    };

    const syncTracks = () => {
      const p = propsRef.current;
      if (p.sceneMode === 'bridge') {
        if (currentTrackMats && tracksContainer.children.length === 0) {
          buildBridgeFixedApproaches(currentTrackMats);
        }
        return;
      }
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
            if (existing) tracksContainer.remove(existing.group);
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
      tracksContainer.updateMatrixWorld(true);
    };

    const syncBridgeParts = () => {
      const p = propsRef.current;
      clearGroup(bridgeSlotsContainer);
      interactableBridgeSlots = [];

      if (p.sceneMode !== 'bridge' || !p.bridgeState || !currentBridgeMats) {
        placedBridgeEntries.clear();
        clearGroup(bridgePartsContainer);
        return;
      }

      const bState = p.bridgeState;
      const bLvl = bState.level;
      const activeSlotIds = new Set<string>();

      for (const slot of bLvl.slots) {
        const placed = bState.placedParts[slot.id];

        // Build glowing clickable snap-slot indicator for every slot (visible while unfilled, invisible hitbox when filled so user can click to rotate/remove!)
        const isHinted = p.bridgeHintSlotId === slot.id;
        const { group: slotGroup, hitMesh } = buildBridgeSnapSlotIndicator(
          slot,
          bLvl,
          currentBridgeMats,
          isHinted,
        );
        const pulseMesh = slotGroup.getObjectByName('slotPulseMesh');
        if (pulseMesh) {
          // Show subtle low-opacity snap guides ONLY on the first 2 bridge challenges;
          // on Challenges 3+, keep guides hidden unless Hint is active!
          const showDefaultBridgeGuide = bLvl.order <= 2;
          pulseMesh.visible = isHinted || (showDefaultBridgeGuide && !placed);
        }
        bridgeSlotsContainer.add(slotGroup);
        interactableBridgeSlots.push(hitMesh);

        if (!placed) continue;
        activeSlotIds.add(slot.id);

        const existing = placedBridgeEntries.get(slot.id);
        const targetRotY = rotationStepToThreeY(placed.rotation);

        if (
          existing &&
          existing.partType === placed.partType &&
          existing.design === bState.selectedDesign
        ) {
          existing.targetRotY = targetRotY;
        } else {
          if (existing) bridgePartsContainer.remove(existing.group);

          // Determine left vs right drawbridge leaf hinge side
          const gapIdx = bLvl.gapCells.findIndex(
            (c) => c.x === slot.gridX && c.z === slot.gridZ,
          );
          const leafSide: -1 | 1 = gapIdx === 0 ? -1 : 1;

          const partGroup = buildBridgePartGroup(
            placed.partType,
            bState.selectedDesign,
            currentBridgeMats,
            { leafSide },
          );
          const wp = gridToWorld(slot.gridX, slot.gridZ, bLvl.gridSize);
          partGroup.position.set(wp.x, 0, wp.z);
          partGroup.rotation.y = targetRotY;
          bridgePartsContainer.add(partGroup);

          placedBridgeEntries.set(slot.id, {
            slotId: slot.id,
            partType: placed.partType,
            category: slot.category,
            design: bState.selectedDesign,
            gridX: slot.gridX,
            gridZ: slot.gridZ,
            group: partGroup,
            baseWorldX: wp.x,
            baseWorldZ: wp.z,
            targetRotY,
            currentRotY: targetRotY,
            popProgress: 0,
          });
        }
      }

      for (const [sid, entry] of placedBridgeEntries.entries()) {
        if (!activeSlotIds.has(sid)) {
          bridgePartsContainer.remove(entry.group);
          placedBridgeEntries.delete(sid);
        }
      }
      bridgeSlotsContainer.updateMatrixWorld(true);
      bridgePartsContainer.updateMatrixWorld(true);
    };

    const triggerBridgeBuildAnim = () => {
      const p = propsRef.current;
      if (p.sceneMode !== 'bridge' || !p.bridgeState) return;
      bridgeBuildAnimating = true;
      bridgeBuildProgress = 0;
      bridgeBuildDoneNotified = false;
      if (currentWorldHandle) {
        // Sparkle burst across the bridge center!
        const midCell =
          p.bridgeState.level.gapCells[Math.floor(p.bridgeState.level.gapCells.length / 2)];
        const wp = gridToWorld(midCell.x, midCell.z, p.bridgeState.level.gridSize);
        currentWorldHandle.triggerCelebrationBurst(_vec3B.set(wp.x, 0.35, wp.z));
      }
    };

    const triggerTrainHonk = () => {
      honkBounce = 1;
      if (currentTrainRig && currentWorldHandle) {
        const smokeHex = getTrainById(propsRef.current.selectedTrainId).smokeColor;
        for (let i = 0; i < 4; i++) {
          _vec3A.copy(currentTrainRig.chimneyLocalPos);
          _vec3A.y += i * 0.16;
          currentTrainRig.group.localToWorld(_vec3A);
          currentWorldHandle.spawnSmoke(_vec3A, smokeHex);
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
      const gKey = `track:${gx},${gz},${activeType},${activeRot},${validity.valid ? 1 : 0}`;
      if (gKey === lastGhostKey) return;
      lastGhostKey = gKey;

      clearGroup(ghostContainer);
      const ghost = buildGhostPiece(activeType, currentTrackMats, validity.valid);
      const wp = gridToWorld(gx, gz, p.level.gridSize);
      ghost.position.set(wp.x, 0.08, wp.z);
      ghost.rotation.y = rotationStepToThreeY(activeRot);
      ghostContainer.add(ghost);
    };

    const syncBridgeGhost = (slotId: string | null) => {
      const p = propsRef.current;
      if (
        p.sceneMode !== 'bridge' ||
        !p.bridgeState ||
        !currentBridgeMats ||
        p.bridgeState.isBuilt ||
        !slotId
      ) {
        if (lastGhostKey !== '') {
          clearGroup(ghostContainer);
          lastGhostKey = '';
        }
        return;
      }

      const activePart =
        p.draggingBridgePart?.partType ?? (p.removeMode ? null : p.selectedBridgePart ?? null);
      const activeRot =
        p.draggingBridgePart?.rotation ?? p.selectedBridgeRotation ?? 0;
      if (!activePart) {
        if (lastGhostKey !== '') {
          clearGroup(ghostContainer);
          lastGhostKey = '';
        }
        return;
      }

      const slot = p.bridgeState.level.slots.find((s) => s.id === slotId);
      if (!slot) return;
      const check = canPlaceBridgePartOnSlot(p.bridgeState, slotId, activePart);
      const gKey = `bridge:${slotId},${activePart},${activeRot},${check.valid ? 1 : 0}`;
      if (gKey === lastGhostKey) return;
      lastGhostKey = gKey;

      clearGroup(ghostContainer);
      const gapIdx = p.bridgeState.level.gapCells.findIndex(
        (c) => c.x === slot.gridX && c.z === slot.gridZ,
      );
      const ghost = buildBridgePartGroup(
        activePart,
        p.bridgeState.selectedDesign,
        currentBridgeMats,
        {
          overrideMat: check.valid
            ? currentBridgeMats.ghostValidMat
            : currentBridgeMats.ghostInvalidMat,
          leafSide: gapIdx === 0 ? -1 : 1,
        },
      );
      const wp = gridToWorld(slot.gridX, slot.gridZ, p.bridgeState.level.gridSize);
      ghost.position.set(wp.x, 0.06, wp.z);
      ghost.rotation.y = rotationStepToThreeY(
        slot.requiredRotation === undefined ? 0 : activeRot,
      );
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
          wasInTunnel = false;
        }
      } else if (
        p.sceneMode === 'bridge' &&
        p.bridgeState &&
        p.trainPhase !== 'idle'
      ) {
        if (!activePathData) {
          const steps = buildBridgePathSteps(p.bridgeState.level);
          activePathData = buildRailwayPath(steps, p.bridgeState.level.gridSize);
          runElapsed = 0;
          trainDistance = 0;
          departedNotified = false;
          arrivedNotified = false;
          wasInTunnel = false;
        }
      } else {
        activePathData = null;
        runElapsed = 0;
        trainDistance = 0;
        departedNotified = false;
        arrivedNotified = false;
        wasInTunnel = false;
        if (currentTrackMats) {
          currentTrackMats.glowMat.opacity = 0;
          currentTrackMats.lanternMat.emissiveIntensity = 0.85;
        }
        if (currentTrainRig) {
          currentTrainRig.setHeadlights(false);
          if (p.sceneMode === 'gameplay' && p.level) {
            const sp = gridToWorld(p.level.start.x, p.level.start.z, p.level.gridSize);
            currentTrainRig.group.position.set(sp.x, 0.04, sp.z);
            const dir = p.level.start.exitDir;
            currentTrainRig.group.rotation.y =
              dir === 'EAST' ? Math.PI / 2 : dir === 'WEST' ? -Math.PI / 2 : dir === 'NORTH' ? Math.PI : 0;
          } else if (p.sceneMode === 'bridge' && p.bridgeState) {
            const bLvl = p.bridgeState.level;
            const sp = gridToWorld(bLvl.start.x, bLvl.start.z, bLvl.gridSize);
            currentTrainRig.group.position.set(sp.x, 0.04, sp.z);
            const dir = bLvl.start.exitDir;
            currentTrainRig.group.rotation.y =
              dir === 'EAST' ? Math.PI / 2 : dir === 'WEST' ? -Math.PI / 2 : dir === 'NORTH' ? Math.PI : 0;
          }
        }
      }
    };

    const applyCameraCommand = (cmd: CameraControlCommand) => {
      if (cmd.type === 'zoom_in') {
        orbitZoom = THREE.MathUtils.clamp(orbitZoom - 0.16, 0.58, 1.55);
      } else if (cmd.type === 'zoom_out') {
        orbitZoom = THREE.MathUtils.clamp(orbitZoom + 0.16, 0.58, 1.55);
      } else if (cmd.type === 'rotate_left') {
        orbitYaw = THREE.MathUtils.clamp(orbitYaw - 0.35, -1.35, 1.35);
      } else if (cmd.type === 'rotate_right') {
        orbitYaw = THREE.MathUtils.clamp(orbitYaw + 0.35, -1.35, 1.35);
      } else if (cmd.type === 'reset') {
        orbitYaw = 0;
        orbitZoom = 1.0;
        panOffsetX = 0;
        panOffsetZ = 0;
      }
    };

    const syncQuality = () => {
      const q = propsRef.current.graphicsQuality;
      const enableShadows = !isSoftwareGl && q !== 'low';
      renderer.shadowMap.enabled = enableShadows;
      sunLight.castShadow = enableShadows;
      if (!isSoftwareGl) {
        renderer.setPixelRatio(
          q === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : 1.5),
        );
      }
    };

    engineRef.current = {
      rebuildWorld,
      syncTracks,
      syncBridgeParts,
      rebuildTrain,
      syncGhost,
      syncBridgeGhost,
      syncHighlights,
      syncSolvedRun,
      triggerBridgeBuildAnim,
      triggerTrainHonk,
      applyCameraCommand,
      syncQuality,
    };

    rebuildWorld();
    rebuildTrain();
    syncTracks();
    syncBridgeParts();
    syncHighlights();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycast helpers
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

    /**
     * Picks the best matching Bridge Snap Slot under the pointer!
     * Smartly prioritizes slots that accept the currently selected/dragged part type
     * when multiple vertical slot layers (support, deck, railing, rail) overlap in screen space!
     */
    const pickBridgeSlot = (clientX: number, clientY: number): string | null => {
      const p = propsRef.current;
      if (p.sceneMode !== 'bridge' || !p.bridgeState || interactableBridgeSlots.length === 0) {
        return null;
      }
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      _pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_pointerNDC, camera);
      const hits = raycaster.intersectObjects(interactableBridgeSlots, false);
      if (hits.length === 0) return null;

      const activePart =
        p.draggingBridgePart?.partType ?? (p.removeMode ? null : p.selectedBridgePart ?? null);

      // If removing, prefer a slot that ALREADY has a placed part
      if (p.removeMode) {
        for (const h of hits) {
          const sid = h.object.userData.bridgeSlotId as string;
          if (p.bridgeState.placedParts[sid]) return sid;
        }
      }

      // If placing/dragging a specific part, strongly prefer an EMPTY slot that accepts that part!
      if (activePart) {
        for (const h of hits) {
          const sid = h.object.userData.bridgeSlotId as string;
          const slot = p.bridgeState.level.slots.find((s) => s.id === sid);
          if (slot && !p.bridgeState.placedParts[sid] && slot.acceptedParts.includes(activePart)) {
            return sid;
          }
        }
      }

      // Otherwise prefer first empty slot, or first hit slot (for clicking to rotate!)
      for (const h of hits) {
        const sid = h.object.userData.bridgeSlotId as string;
        if (!p.bridgeState.placedParts[sid]) return sid;
      }
      return hits[0].object.userData.bridgeSlotId as string;
    };

    // Pointer / Drag / Orbit / Pan / Keyboard listeners
    let isOrbitDragging = false;
    let isPanDragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      heldKeys.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => {
      heldKeys.delete(e.key.toLowerCase());
    };

    const onPointerDown = (e: PointerEvent) => {
      const p = propsRef.current;
      if (p.sceneMode !== 'gameplay' && p.sceneMode !== 'bridge') return;
      pointerDownPos = { x: e.clientX, y: e.clientY };

      if (e.button === 2) {
        if (p.sceneMode === 'gameplay' && p.trainPhase === 'idle') {
          const cellCoord = pickGridCell(e.clientX, e.clientY);
          if (cellCoord) {
            const cell = p.grid[cellCoord.z]?.[cellCoord.x];
            if (cell?.piece && !cell.piece.fixed) {
              p.onCellRotate(cellCoord.x, cellCoord.z);
              return;
            }
          }
        } else if (p.sceneMode === 'bridge' && p.bridgeState && !p.bridgeState.isBuilt) {
          const sid = pickBridgeSlot(e.clientX, e.clientY);
          if (sid && p.bridgeState.placedParts[sid]) {
            p.onBridgeSlotRotate?.(sid);
            return;
          }
        }
        isOrbitDragging = true;
        lastPointerX = e.clientX;
        return;
      }

      if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
        isPanDragging = true;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        return;
      }

      if (e.button === 0 && !p.draggingTrack && !p.draggingBridgePart) {
        if (p.sceneMode === 'gameplay') {
          const cellCoord = pickGridCell(e.clientX, e.clientY);
          if (!cellCoord) {
            isOrbitDragging = true;
            lastPointerX = e.clientX;
          }
        } else if (p.sceneMode === 'bridge') {
          const sid = pickBridgeSlot(e.clientX, e.clientY);
          if (!sid) {
            isOrbitDragging = true;
            lastPointerX = e.clientX;
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const p = propsRef.current;
      if (isOrbitDragging) {
        const dx = e.clientX - lastPointerX;
        lastPointerX = e.clientX;
        orbitYaw -= dx * 0.005 * p.cameraSensitivity;
        orbitYaw = THREE.MathUtils.clamp(orbitYaw, -1.35, 1.35);
        return;
      }
      if (isPanDragging) {
        const dx = e.clientX - lastPointerX;
        const dy = e.clientY - lastPointerY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        panOffsetX = THREE.MathUtils.clamp(panOffsetX - dx * 0.025, -14, 14);
        panOffsetZ = THREE.MathUtils.clamp(panOffsetZ - dy * 0.025, -14, 14);
        return;
      }

      if (p.sceneMode === 'gameplay' && p.trainPhase === 'idle') {
        const cellCoord = pickGridCell(e.clientX, e.clientY);
        syncGhost(cellCoord ? cellCoord.x : null, cellCoord ? cellCoord.z : null);
      } else if (p.sceneMode === 'bridge' && p.bridgeState && !p.bridgeState.isBuilt) {
        const sid = pickBridgeSlot(e.clientX, e.clientY);
        syncBridgeGhost(sid);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const p = propsRef.current;
      if (isOrbitDragging || isPanDragging) {
        isOrbitDragging = false;
        isPanDragging = false;
        return;
      }

      // 1. Completing drag-and-drop in standard Railway gameplay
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

      // 2. Completing drag-and-drop in Bridge Builder mode!
      if (p.draggingBridgePart && p.sceneMode === 'bridge' && p.bridgeState && !p.bridgeState.isBuilt) {
        const sid = pickBridgeSlot(e.clientX, e.clientY);
        if (sid) {
          const check = canPlaceBridgePartOnSlot(p.bridgeState, sid, p.draggingBridgePart.partType);
          if (check.valid) {
            p.onBridgeSlotPlace?.(sid, p.draggingBridgePart.partType, p.draggingBridgePart.rotation);
          } else {
            p.onInvalidDrop(check.reason ?? 'Snap this part onto a matching glowing spot!');
          }
        }
        p.onDragEnd();
        syncBridgeGhost(null);
        return;
      }

      // 3. Click/Tap on 3D Canvas
      if (e.target !== renderer.domElement || e.button !== 0) return;
      const movedDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (movedDist > 12) return;

      if (p.sceneMode === 'gameplay' && p.trainPhase === 'idle') {
        const cellCoord = pickGridCell(e.clientX, e.clientY);
        if (!cellCoord) return;
        const cell = p.grid[cellCoord.z]?.[cellCoord.x];
        if (!cell) return;

        if (p.removeMode) {
          if (cell.piece && !cell.piece.fixed) p.onCellRemove(cellCoord.x, cellCoord.z);
          return;
        }
        if (cell.piece && !cell.piece.fixed) {
          p.onCellRotate(cellCoord.x, cellCoord.z);
          return;
        }
        if (!cell.piece && p.selectedTrackType) {
          const check = canPlaceTrackAtCell(cell, p.selectedTrackType);
          if (check.valid) {
            p.onCellPlace(cellCoord.x, cellCoord.z, p.selectedTrackType, p.selectedRotation);
          } else {
            p.onInvalidDrop(check.reason ?? 'Choose a matching track piece for this spot!');
          }
        }
      } else if (p.sceneMode === 'bridge' && p.bridgeState && !p.bridgeState.isBuilt) {
        const sid = pickBridgeSlot(e.clientX, e.clientY);
        if (!sid) return;
        const existing = p.bridgeState.placedParts[sid];

        if (p.removeMode) {
          if (existing) p.onBridgeSlotRemove?.(sid);
          return;
        }
        if (existing) {
          p.onBridgeSlotRotate?.(sid);
          return;
        }
        if (p.selectedBridgePart) {
          const check = canPlaceBridgePartOnSlot(p.bridgeState, sid, p.selectedBridgePart);
          if (check.valid) {
            p.onBridgeSlotPlace?.(sid, p.selectedBridgePart, p.selectedBridgeRotation ?? 0);
          } else {
            p.onInvalidDrop(check.reason ?? 'Select a matching bridge part for that glowing spot!');
          }
        }
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (propsRef.current.sceneMode === 'gameplay' || propsRef.current.sceneMode === 'bridge') {
        e.preventDefault();
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (propsRef.current.sceneMode !== 'gameplay' && propsRef.current.sceneMode !== 'bridge') {
        return;
      }
      e.preventDefault();
      orbitZoom = THREE.MathUtils.clamp(
        orbitZoom + e.deltaY * 0.0008 * propsRef.current.cameraSensitivity,
        0.58,
        1.55,
      );
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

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

      // Smooth keyboard map exploration panning (clamped safely around the puzzle area)
      if ((p.sceneMode === 'gameplay' || p.sceneMode === 'bridge') && p.trainPhase === 'idle' && !p.paused) {
        const panSpeed = 9.0 * dt;
        if (heldKeys.has('arrowleft') || heldKeys.has('a')) panOffsetX -= panSpeed;
        if (heldKeys.has('arrowright') || heldKeys.has('d')) panOffsetX += panSpeed;
        if (heldKeys.has('arrowup') || heldKeys.has('w')) panOffsetZ -= panSpeed;
        if (heldKeys.has('arrowdown') || heldKeys.has('s')) panOffsetZ += panSpeed;
        panOffsetX = THREE.MathUtils.clamp(panOffsetX, -14, 14);
        panOffsetZ = THREE.MathUtils.clamp(panOffsetZ, -14, 14);
      }

      // 1. Update living environment
      if (currentWorldHandle && !p.paused) {
        currentWorldHandle.update(dt, totalElapsed);
      }

      // 2. Smoothly animate placed track pops & rotations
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

      // 3. Bridge Builder 3D animations (snap-slot pulse, phased Build Bridge assembly, Drawbridge lift/lower, plank flex & cable sway!)
      if (p.sceneMode === 'bridge' && p.bridgeState) {
        // Pulse glowing empty snap slots
        const slotPulse = 0.94 + Math.sin(totalElapsed * 4.2) * 0.08;
        for (const child of bridgeSlotsContainer.children) {
          const pulseMesh = child.getObjectByName('slotPulseMesh');
          if (pulseMesh && pulseMesh.visible) {
            pulseMesh.scale.set(slotPulse, 1, slotPulse);
          }
        }

        // Advance phased Build Bridge construction animation
        if (bridgeBuildAnimating && !p.paused) {
          bridgeBuildProgress = Math.min(1, bridgeBuildProgress + dt / 1.45);
          if (bridgeBuildProgress >= 1) {
            bridgeBuildAnimating = false;
            if (!bridgeBuildDoneNotified) {
              bridgeBuildDoneNotified = true;
              p.onBridgeBuildAnimDone?.();
            }
          }
        }

        // Drawbridge leaf angle interpolation
        const targetDrawAngle =
          p.bridgeState.level.hasDrawbridge && !p.bridgeState.drawbridgeLowered ? 0.72 : 0;
        const prevAngle = drawbridgeAngle;
        drawbridgeAngle = THREE.MathUtils.lerp(
          drawbridgeAngle,
          targetDrawAngle,
          1 - Math.exp(-4.8 * dt),
        );
        const gearDelta = (drawbridgeAngle - prevAngle) * 5.0;

        // Animate every placed bridge part!
        const trainPos = currentTrainRig?.group.position;
        const isTrainCrossing = p.trainPhase === 'riding' && trainPos;

        for (const entry of placedBridgeEntries.values()) {
          if (entry.popProgress < 1) {
            entry.popProgress = Math.min(1, entry.popProgress + dt * 6.5);
            const s =
              entry.popProgress < 0.7
                ? THREE.MathUtils.lerp(0.3, 1.1, entry.popProgress / 0.7)
                : THREE.MathUtils.lerp(1.1, 1.0, (entry.popProgress - 0.7) / 0.3);
            entry.group.scale.setScalar(s);
          }

          entry.currentRotY = shortestAngleLerp(
            entry.currentRotY,
            entry.targetRotY,
            1 - Math.exp(-16 * dt),
          );
          entry.group.rotation.y = entry.currentRotY;

          // Phased Build Bridge assembly offsets
          let yOffset = 0;
          let zOffset = 0;
          if (bridgeBuildAnimating) {
            const phase = getCategoryBuildPhase(entry.category, bridgeBuildProgress);
            if (entry.category === 'support' || entry.category === 'tower') {
              // Pillars & towers rise dramatically up from river/valley bed!
              yOffset = (1 - phase) * -2.2;
            } else if (entry.category === 'deck') {
              // Planks & beams slide smoothly into position!
              zOffset = (1 - phase) * -2.6;
              yOffset = (1 - phase) * 0.45;
            } else {
              // Cables, railings, and railway tracks drop and lock cleanly!
              yOffset = (1 - phase) * 1.9;
            }
            entry.group.scale.setScalar(Math.max(0.01, phase));
          }

          // Dynamic crossing physics: subtle wooden plank bounce & suspension cable sway when locomotive passes!
          if (isTrainCrossing) {
            const dist = Math.hypot(
              trainPos.x - entry.baseWorldX,
              trainPos.z - entry.baseWorldZ,
            );
            if (dist < 1.65) {
              const weight = 1 - dist / 1.65;
              if (entry.partType === 'wooden_plank' || entry.partType === 'rainbow_span') {
                yOffset -= weight * 0.032 * (0.7 + 0.3 * Math.sin(totalElapsed * 22));
              }
              if (entry.partType === 'suspension_cable') {
                entry.group.rotation.z = Math.sin(totalElapsed * 9) * 0.025 * weight;
              }
            } else if (entry.partType === 'suspension_cable') {
              entry.group.rotation.z *= 0.9;
            }
          }

          entry.group.position.set(entry.baseWorldX, yOffset, entry.baseWorldZ + zOffset);

          // Update drawbridge leaf hinge rotation & tower gears!
          if (entry.partType === 'drawbridge_leaf') {
            const pivot = entry.group.getObjectByName('drawbridgeLeafPivot');
            if (pivot) {
              const sideSign = (pivot.userData.leafSide as number) || -1;
              pivot.rotation.z = sideSign === -1 ? drawbridgeAngle : -drawbridgeAngle;
            }
          }
          if (entry.partType === 'bridge_tower' && Math.abs(gearDelta) > 0.0001) {
            entry.group.traverse((obj) => {
              if (obj.name === 'drawbridgeGear') {
                obj.rotation.z += gearDelta;
              }
            });
          }
        }
      }

      // Pulse hint / error rings
      if (hintRing.visible) {
        const s = 1 + Math.sin(totalElapsed * 5) * 0.1;
        hintRing.scale.set(s, s, 1);
      }
      if (errorRing.visible) {
        const s = 1 + Math.sin(totalElapsed * 6) * 0.1;
        errorRing.scale.set(s, s, 1);
      }

      // 4. Mode-specific train & camera choreography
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
        camPosTarget.set(Math.sin(totalElapsed * 0.14) * 3.4, 4.3, 12.2);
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
      } else if (
        (p.sceneMode === 'gameplay' && p.level) ||
        (p.sceneMode === 'bridge' && p.bridgeState)
      ) {
        const gridSize =
          p.sceneMode === 'bridge'
            ? p.bridgeState!.level.gridSize
            : p.level!.gridSize;
        const boardSpan = gridSize * TILE_SIZE;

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
              panOffsetX + Math.sin(orbitYaw) * 1.6,
              boardSpan * 1.35 * orbitZoom,
              panOffsetZ + Math.cos(orbitYaw) * 2.2,
            );
            camLookTarget.set(panOffsetX, 0, panOffsetZ + 0.4);
          } else {
            const dist =
              boardSpan * (p.sceneMode === 'bridge' ? 0.96 : 1.12) * orbitZoom;
            const height =
              boardSpan * (p.sceneMode === 'bridge' ? 0.58 : 0.9) * orbitZoom;
            camPosTarget.set(
              panOffsetX + Math.sin(orbitYaw) * dist,
              height,
              panOffsetZ + Math.cos(orbitYaw) * dist,
            );
            camLookTarget.set(
              panOffsetX,
              p.sceneMode === 'bridge' ? 0.15 : -0.2,
              panOffsetZ + (p.sceneMode === 'bridge' ? 0.75 : 1.05),
            );
          }
        } else if (activePathData && currentTrainRig && !p.paused) {
          runElapsed += dt;

          if (currentTrackMats) {
            currentTrackMats.lanternMat.emissiveIntensity = 2.6 + Math.sin(totalElapsed * 9) * 0.5;
            const glowAlpha =
              runElapsed < 1.0 ? Math.sin((runElapsed / 1.0) * Math.PI) * 0.72 : 0.16;
            currentTrackMats.glowMat.opacity = Math.max(0, glowAlpha);
          }
          currentTrainRig.setHeadlights(true);

          if (runElapsed < 0.55) {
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

            const totalLen = activePathData.totalLength;
            const progress = totalLen > 0 ? trainDistance / totalLen : 1;
            const accelFactor = THREE.MathUtils.smoothstep(progress, 0.0, 0.14);
            const decelFactor = 1 - THREE.MathUtils.smoothstep(progress, 0.82, 1.0);
            const speedMult = p.trainSpeedMultiplier ?? 1.0;
            const cruiseSpeed = (p.sceneMode === 'bridge' ? 4.2 : 4.65) * speedMult;
            const speed = Math.max(
              0.75,
              cruiseSpeed * (0.28 + 0.72 * Math.min(accelFactor, decelFactor)),
            );

            const prevDist = trainDistance;
            trainDistance = Math.min(totalLen, trainDistance + speed * dt);
            const moved = trainDistance - prevDist;

            const sample = sampleRailwayAtDistance(activePathData, trainDistance);
            const hopY = honkBounce > 0 ? Math.sin(honkBounce * Math.PI) * 0.24 : 0;
            currentTrainRig.group.position.set(sample.x, 0.04 + hopY, sample.z);
            currentTrainRig.group.rotation.y = shortestAngleLerp(
              currentTrainRig.group.rotation.y,
              sample.yaw,
              1 - Math.exp(-14 * dt),
            );
            currentTrainRig.updateAnimation(moved, totalElapsed, moved > 0.001);

            // Detect passing through mountain tunnel to trigger tunnel whoosh + extra headlight glow!
            if (p.sceneMode === 'gameplay' && p.solvedPath) {
              const step = p.solvedPath[sample.stepIndex];
              const cell = step ? p.grid[step.z]?.[step.x] : undefined;
              const inTunnel = cell?.piece?.type === 'tunnel';
              if (inTunnel && !wasInTunnel) {
                p.onTrainTunnelEnter?.();
              }
              wasInTunnel = Boolean(inTunnel);
            }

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

          // Cinematic follow camera (with dramatic side-angle swoop while crossing a constructed bridge!)
          const trainPos = currentTrainRig.group.position;
          const forwardX = Math.sin(currentTrainRig.group.rotation.y);
          const forwardZ = Math.cos(currentTrainRig.group.rotation.y);
          if (p.cameraMode === 'top') {
            camPosTarget.set(trainPos.x, boardSpan * 1.15, trainPos.z + 2.0);
            camLookTarget.set(trainPos.x, 0.3, trainPos.z);
          } else if (p.sceneMode === 'bridge') {
            camPosTarget.set(trainPos.x - 1.5, 4.1, trainPos.z + 8.6);
            camLookTarget.set(trainPos.x + forwardX * 1.2, 0.65, trainPos.z);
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

      if (honkBounce > 0 && !p.paused) {
        honkBounce = Math.max(0, honkBounce - dt * 2.8);
        if (currentTrainRig && p.trainPhase === 'idle' && (p.sceneMode === 'gameplay' || p.sceneMode === 'bridge')) {
          currentTrainRig.group.position.y = 0.04 + Math.sin(honkBounce * Math.PI) * 0.26;
        }
      }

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
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('wheel', onWheel);

      if (currentWorldHandle) currentWorldHandle.dispose();
      if (currentTrackMats) currentTrackMats.dispose();
      if (currentBridgeMats) currentBridgeMats.dispose();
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

  // Reactive syncs
  useEffect(() => {
    engineRef.current?.rebuildWorld();
    engineRef.current?.rebuildTrain();
    engineRef.current?.syncTracks();
    engineRef.current?.syncBridgeParts();
    engineRef.current?.syncHighlights();
    engineRef.current?.syncSolvedRun();
  }, [props.sceneMode, props.world, props.level?.id, props.bridgeState?.level.id, props.graphicsQuality]);

  useEffect(() => {
    engineRef.current?.rebuildTrain();
  }, [props.selectedTrainId]);

  useEffect(() => {
    engineRef.current?.syncTracks();
    engineRef.current?.syncGhost(null, null);
  }, [props.grid]);

  useEffect(() => {
    engineRef.current?.syncBridgeParts();
    engineRef.current?.syncBridgeGhost(null);
  }, [props.bridgeState?.placedParts, props.bridgeState?.selectedDesign, props.bridgeHintSlotId]);

  useEffect(() => {
    if (props.bridgeBuildTrigger && props.bridgeBuildTrigger > 0) {
      engineRef.current?.triggerBridgeBuildAnim();
    }
  }, [props.bridgeBuildTrigger]);

  useEffect(() => {
    if (props.honkTrigger && props.honkTrigger > 0) {
      engineRef.current?.triggerTrainHonk();
    }
  }, [props.honkTrigger]);

  useEffect(() => {
    if (props.cameraCommand) {
      engineRef.current?.applyCameraCommand(props.cameraCommand);
    }
  }, [props.cameraCommand]);

  useEffect(() => {
    engineRef.current?.syncHighlights();
  }, [props.hintCell, props.errorCell]);

  useEffect(() => {
    engineRef.current?.syncSolvedRun();
    if (props.trainPhase !== 'idle') {
      engineRef.current?.syncGhost(null, null);
      engineRef.current?.syncBridgeGhost(null);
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
