import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getLevelById, LEVELS } from './data/levels';
import {
  BRIDGE_LEVELS,
  getBridgeLevelById,
  type BridgeDesignType,
  type BridgePartType,
} from './data/bridgeTypes';
import type {
  CameraMode,
  GridCoord,
  LevelDefinition,
  PlaceableTrackType,
  RotationStep,
} from './data/trackTypes';
import type { TrainId } from './data/trains';
import {
  calculateLevelRewards,
  createInitialBoard,
  placeTrackOnBoard,
  removeTrackFromBoard,
  rotatePlacedTrack,
  type LevelBoardState,
} from './game/LevelManager';
import {
  calculateBridgeRewards,
  createInitialBridgeState,
  getBridgeHint,
  markBridgeBuilt,
  placeBridgePart,
  removeBridgePart,
  rotateBridgePart,
  selectBridgeDesign,
  setDrawbridgeLowered,
  validateBridgeConstruction,
  type BridgeBoardState,
} from './game/BridgeManager';
import { rotatePieceCW } from './game/TrackConnections';
import { getNextHint, validateRailway, type PathCellStep } from './game/TrackValidator';
import {
  GameScene,
  type CameraControlCommand,
  type SceneMode,
  type TrainRunPhase,
} from './game/GameScene';
import { useAudio } from './hooks/useAudio';
import { useGameProgress } from './hooks/useGameProgress';
import { MainMenu } from './components/MainMenu';
import { GameHUD } from './components/GameHUD';
import { LevelSelect, type LevelSelectTab } from './components/LevelSelect';
import { TrainCollection } from './components/TrainCollection';
import { RewardsModal } from './components/RewardsModal';
import { Celebration } from './components/Celebration';
import { Settings } from './components/Settings';
import { PauseModal } from './components/PauseModal';
import { TrackPieceIcon } from './components/TrackIcons';
import { BridgePartIcon } from './components/BridgeIcons';
import { BridgeToolbox } from './components/BridgeToolbox';

type AppScreen = 'menu' | 'levels' | 'trains' | 'rewards' | 'playing' | 'bridge';

const TRACK_ORDER: PlaceableTrackType[] = ['straight', 'curve', 'bridge', 'tunnel'];

function pickFirstAvailableTrack(
  inv: Record<PlaceableTrackType, number>,
): PlaceableTrackType | null {
  for (const t of TRACK_ORDER) {
    if (inv[t] > 0) return t;
  }
  return null;
}

function pickFirstAvailableBridgePart(
  inv: Partial<Record<BridgePartType, number>>,
): BridgePartType | null {
  for (const [k, count] of Object.entries(inv)) {
    if ((count ?? 0) > 0) return k as BridgePartType;
  }
  return null;
}

export default function App() {
  const {
    progress,
    totalStars,
    completedLevelsCount,
    completedBridgesCount,
    recordLevelComplete,
    recordBridgeComplete,
    selectTrain,
    unlockTrain,
    updateSettings,
    resetProgress,
    isLevelUnlocked,
    isBridgeUnlocked,
  } = useGameProgress();

  const audio = useAudio(progress.settings.musicEnabled, progress.settings.sfxEnabled);

  const initialAutoStart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [screen, setScreen] = useState<AppScreen>(initialAutoStart ? 'playing' : 'menu');
  const [levelSelectInitialTab, setLevelSelectInitialTab] =
    useState<LevelSelectTab>('countryside');
  const [showSettings, setShowSettings] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [previewTrainId, setPreviewTrainId] = useState<TrainId>(progress.selectedTrain);

  // Active standard railway puzzle state
  const [currentLevel, setCurrentLevel] = useState<LevelDefinition>(() => getLevelById(1));
  const [board, setBoard] = useState<LevelBoardState>(() => createInitialBoard(getLevelById(1)));
  const [selectedTrackType, setSelectedTrackType] = useState<PlaceableTrackType | null>(() =>
    pickFirstAvailableTrack(getLevelById(1).inventory),
  );
  const [selectedRotation, setSelectedRotation] = useState<RotationStep>(0);
  const [removeMode, setRemoveMode] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('angled');
  const [cameraCommand, setCameraCommand] = useState<CameraControlCommand | null>(null);
  const [objectiveMessage, setObjectiveMessage] = useState<string>(
    () => getLevelById(1).instruction,
  );
  const [hintCell, setHintCell] = useState<GridCoord | null>(null);
  const [errorCell, setErrorCell] = useState<GridCoord | null>(null);
  const [solvedPath, setSolvedPath] = useState<PathCellStep[] | null>(null);
  const [trainPhase, setTrainPhase] = useState<TrainRunPhase>('idle');
  const [trainSpeed, setTrainSpeed] = useState<number>(1.0);
  const [honkTrigger, setHonkTrigger] = useState<number>(0);

  // Active Bridge Builder challenge state
  const [bridgeState, setBridgeState] = useState<BridgeBoardState>(() =>
    createInitialBridgeState(BRIDGE_LEVELS[0]),
  );
  const [selectedBridgePart, setSelectedBridgePart] = useState<BridgePartType | null>(() =>
    pickFirstAvailableBridgePart(BRIDGE_LEVELS[0].inventory),
  );
  const [selectedBridgeRotation, setSelectedBridgeRotation] = useState<RotationStep>(0);
  const [bridgeHintSlotId, setBridgeHintSlotId] = useState<string | null>(null);
  const [bridgeBuildTrigger, setBridgeBuildTrigger] = useState(0);
  const [isBridgeBuildingAnim, setIsBridgeBuildingAnim] = useState(false);

  // Drag-and-drop visual states
  const [draggingTrack, setDraggingTrack] = useState<{
    type: PlaceableTrackType;
    rotation: RotationStep;
  } | null>(null);
  const [draggingBridgePart, setDraggingBridgePart] = useState<{
    partType: BridgePartType;
    rotation: RotationStep;
  } | null>(null);
  const [dragPointer, setDragPointer] = useState<{ x: number; y: number } | null>(null);

  // Frozen end-of-level / end-of-bridge celebration snapshot
  const [celebrationData, setCelebrationData] = useState<{
    earnedStars: 1 | 2 | 3;
    earnedCoins: number;
    newlyUnlockedTrains: TrainId[];
    newlyUnlockedAchievements: string[];
  } | null>(null);

  const boardRef = useRef(board);
  boardRef.current = board;
  const levelRef = useRef(currentLevel);
  levelRef.current = currentLevel;
  const bridgeStateRef = useRef(bridgeState);
  bridgeStateRef.current = bridgeState;
  const screenRef = useRef(screen);
  screenRef.current = screen;

  const bridgeValidation = useMemo(
    () => validateBridgeConstruction(bridgeState),
    [bridgeState],
  );

  // Camera command dispatcher for HUD zoom/orbit/reset controls
  const sendCameraCommand = useCallback((type: CameraControlCommand['type']) => {
    audio.playClick();
    setCameraCommand((prev) => ({ type, seq: (prev?.seq ?? 0) + 1 }));
  }, [audio]);

  // Interactive train horn & joyful locomotive hop!
  const handleHonkTrain = useCallback(() => {
    audio.unlockAudio();
    audio.playWhistle();
    setHonkTrigger((n) => n + 1);
  }, [audio]);

  // Keep document.body.dataset.state strictly synced
  useEffect(() => {
    if (screen === 'menu') {
      document.body.dataset.state = 'title';
    } else if (screen === 'playing' || screen === 'bridge') {
      if (celebrationData) {
        document.body.dataset.state = 'gameover';
      } else if (isPaused || showSettings) {
        document.body.dataset.state = 'paused';
      } else {
        document.body.dataset.state = 'playing';
      }
    } else {
      document.body.dataset.state = 'title';
    }
  }, [screen, isPaused, showSettings, celebrationData]);

  // Floating drag preview cursor
  useEffect(() => {
    if (!draggingTrack && !draggingBridgePart) {
      setDragPointer(null);
      return;
    }
    const onMove = (e: PointerEvent) => {
      setDragPointer({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [draggingTrack, draggingBridgePart]);

  // -------------------------------------------------------------------------
  // Standard Railway Puzzle Handlers
  // -------------------------------------------------------------------------
  const startLevel = useCallback(
    (levelId: number) => {
      const lvl = getLevelById(levelId);
      const nextBoard = createInitialBoard(lvl);
      setCurrentLevel(lvl);
      setBoard(nextBoard);
      setSelectedTrackType(pickFirstAvailableTrack(nextBoard.inventory));
      setSelectedRotation(0);
      setRemoveMode(false);
      setCameraMode('angled');
      setObjectiveMessage(lvl.instruction);
      setHintCell(null);
      setErrorCell(null);
      setSolvedPath(null);
      setTrainPhase('idle');
      setCelebrationData(null);
      setIsPaused(false);
      setShowSettings(false);
      setScreen('playing');
      audio.unlockAudio();
      audio.playClick();
    },
    [audio],
  );

  const evaluateBoardAfterEdit = useCallback(
    (nextBoard: LevelBoardState, lvl: LevelDefinition) => {
      const result = validateRailway(nextBoard.grid, lvl);
      if (result.valid) {
        setHintCell(null);
        setErrorCell(null);
        setRemoveMode(false);
        setDraggingTrack(null);
        setSolvedPath(result.path);
        setTrainPhase('celebrate_start');
        setCameraMode('follow');
        setObjectiveMessage('Amazing! You Built the Railway!');
        audio.playCorrectConnect();
        window.setTimeout(() => {
          audio.playTrainStartMusic();
        }, 260);
      }
    },
    [audio],
  );

  const handleCellPlace = useCallback(
    (x: number, z: number, type: PlaceableTrackType, rotation: RotationStep) => {
      if (trainPhase !== 'idle') return;
      audio.unlockAudio();
      const res = placeTrackOnBoard(boardRef.current, x, z, type, rotation);
      if (!res.placed) {
        audio.playInvalid();
        if (res.reason) setObjectiveMessage(res.reason);
        setErrorCell({ x, z });
        return;
      }

      audio.playPlace();
      setBoard(res.board);
      setErrorCell(null);
      setHintCell(null);
      setObjectiveMessage(levelRef.current.instruction);

      if (res.board.inventory[type] <= 0) {
        setSelectedTrackType(pickFirstAvailableTrack(res.board.inventory));
      }

      evaluateBoardAfterEdit(res.board, levelRef.current);
    },
    [audio, evaluateBoardAfterEdit, trainPhase],
  );

  const handleCellRotate = useCallback(
    (x: number, z: number) => {
      if (trainPhase !== 'idle') return;
      audio.unlockAudio();
      const res = rotatePlacedTrack(boardRef.current, x, z);
      if (!res.rotated) return;
      audio.playRotate();
      setBoard(res.board);
      setErrorCell(null);
      setHintCell(null);
      evaluateBoardAfterEdit(res.board, levelRef.current);
    },
    [audio, evaluateBoardAfterEdit, trainPhase],
  );

  const handleCellRemove = useCallback(
    (x: number, z: number) => {
      if (trainPhase !== 'idle') return;
      audio.unlockAudio();
      const res = removeTrackFromBoard(boardRef.current, x, z);
      if (!res.removed) return;
      audio.playRemove();
      setBoard(res.board);
      setErrorCell(null);
      setHintCell(null);
      setSelectedTrackType((prev) => prev ?? pickFirstAvailableTrack(res.board.inventory));
    },
    [audio, trainPhase],
  );

  const handleInvalidDrop = useCallback(
    (reason: string) => {
      audio.playInvalid();
      setObjectiveMessage(reason);
    },
    [audio],
  );

  const handleRotateSelected = useCallback(() => {
    if (trainPhase !== 'idle') return;
    audio.unlockAudio();
    audio.playRotate();
    setRemoveMode(false);
    if (screenRef.current === 'bridge') {
      setSelectedBridgeRotation((prev) => {
        const next = rotatePieceCW(prev);
        setDraggingBridgePart((d) => (d ? { ...d, rotation: next } : null));
        return next;
      });
    } else {
      setSelectedRotation((prev) => {
        const next = rotatePieceCW(prev);
        setDraggingTrack((d) => (d ? { ...d, rotation: next } : null));
        return next;
      });
    }
  }, [audio, trainPhase]);

  const handleHint = useCallback(() => {
    if (trainPhase !== 'idle') return;
    audio.unlockAudio();
    const hint = getNextHint(boardRef.current.grid, levelRef.current);
    if (!hint) {
      setObjectiveMessage('Your tracks look great — press Check Track!');
      return;
    }
    audio.playHint();
    setBoard((prev) => ({ ...prev, hintsUsed: prev.hintsUsed + 1 }));
    setHintCell({ x: hint.x, z: hint.z });
    setErrorCell(null);
    setObjectiveMessage(hint.message);
    if (hint.action === 'place' || hint.action === 'replace') {
      if (boardRef.current.inventory[hint.type] > 0) {
        setSelectedTrackType(hint.type);
        setSelectedRotation(hint.rotation);
        setRemoveMode(false);
      }
    }
  }, [audio, trainPhase]);

  const handleReset = useCallback(() => {
    if (trainPhase !== 'idle') return;
    audio.unlockAudio();
    audio.playClick();
    const fresh = createInitialBoard(levelRef.current);
    setBoard(fresh);
    setSelectedTrackType(pickFirstAvailableTrack(fresh.inventory));
    setSelectedRotation(0);
    setRemoveMode(false);
    setHintCell(null);
    setErrorCell(null);
    setObjectiveMessage(levelRef.current.instruction);
  }, [audio, trainPhase]);

  const handleCheckTrack = useCallback(() => {
    if (trainPhase !== 'idle') return;
    audio.unlockAudio();
    const result = validateRailway(boardRef.current.grid, levelRef.current);
    if (result.valid) {
      evaluateBoardAfterEdit(boardRef.current, levelRef.current);
    } else {
      audio.playInvalid();
      setObjectiveMessage(result.friendlyMessage);
      if (result.issues.length > 0) {
        setErrorCell({ x: result.issues[0].x, z: result.issues[0].z });
        setHintCell(null);
      }
    }
  }, [audio, evaluateBoardAfterEdit, trainPhase]);

  // -------------------------------------------------------------------------
  // Bridge Builder Gameplay Handlers
  // -------------------------------------------------------------------------
  const startBridgeLevel = useCallback(
    (bridgeId: string) => {
      const bLvl = getBridgeLevelById(bridgeId);
      const nextState = createInitialBridgeState(bLvl);
      setBridgeState(nextState);
      setSelectedBridgePart(pickFirstAvailableBridgePart(nextState.inventory));
      setSelectedBridgeRotation(0);
      setBridgeHintSlotId(null);
      setIsBridgeBuildingAnim(false);
      setRemoveMode(false);
      setCameraMode('angled');
      setObjectiveMessage(bLvl.instruction);
      setTrainPhase('idle');
      setCelebrationData(null);
      setIsPaused(false);
      setShowSettings(false);
      setScreen('bridge');
      audio.unlockAudio();
      audio.playClick();
    },
    [audio],
  );

  const handleBridgeSlotPlace = useCallback(
    (slotId: string, partType: BridgePartType, rotation: RotationStep) => {
      if (trainPhase !== 'idle' || bridgeStateRef.current.isBuilt) return;
      audio.unlockAudio();
      const res = placeBridgePart(bridgeStateRef.current, slotId, partType, rotation);
      if (!res.placed) {
        audio.playInvalid();
        if (res.reason) setObjectiveMessage(res.reason);
        setBridgeState(res.state);
        return;
      }

      audio.playBridgePartPlace(partType);
      setBridgeState(res.state);
      setBridgeHintSlotId(null);

      if ((res.state.inventory[partType] ?? 0) <= 0) {
        setSelectedBridgePart(pickFirstAvailableBridgePart(res.state.inventory));
      }

      const val = validateBridgeConstruction(res.state);
      if (val.readyToBuild) {
        setObjectiveMessage('Fantastic! Your bridge is ready! Press Build Bridge!');
        audio.playCorrectConnect();
      } else {
        setObjectiveMessage(val.friendlyMessage);
      }
    },
    [audio, trainPhase],
  );

  const handleBridgeSlotRotate = useCallback(
    (slotId: string) => {
      if (trainPhase !== 'idle' || bridgeStateRef.current.isBuilt) return;
      audio.unlockAudio();
      const res = rotateBridgePart(bridgeStateRef.current, slotId);
      if (!res.rotated) return;
      audio.playRotate();
      setBridgeState(res.state);
      setBridgeHintSlotId(null);
      const val = validateBridgeConstruction(res.state);
      setObjectiveMessage(
        val.readyToBuild ? 'Fantastic! Your bridge is ready! Press Build Bridge!' : val.friendlyMessage,
      );
    },
    [audio, trainPhase],
  );

  const handleBridgeSlotRemove = useCallback(
    (slotId: string) => {
      if (trainPhase !== 'idle' || bridgeStateRef.current.isBuilt) return;
      audio.unlockAudio();
      const res = removeBridgePart(bridgeStateRef.current, slotId);
      if (!res.removed) return;
      audio.playRemove();
      setBridgeState(res.state);
      setBridgeHintSlotId(null);
      setSelectedBridgePart((prev) => prev ?? pickFirstAvailableBridgePart(res.state.inventory));
      const val = validateBridgeConstruction(res.state);
      setObjectiveMessage(val.friendlyMessage);
    },
    [audio, trainPhase],
  );

  const handleBridgeSelectDesign = useCallback(
    (design: BridgeDesignType) => {
      audio.unlockAudio();
      audio.playClick();
      setBridgeState((prev) => selectBridgeDesign(prev, design));
    },
    [audio],
  );

  const handleBridgeHint = useCallback(() => {
    if (trainPhase !== 'idle' || bridgeStateRef.current.isBuilt) return;
    audio.unlockAudio();
    const hint = getBridgeHint(bridgeStateRef.current);
    if (!hint) {
      setObjectiveMessage('Fantastic! Your bridge is ready! Press Build Bridge!');
      return;
    }
    audio.playHint();
    setBridgeState((prev) => ({ ...prev, hintsUsed: prev.hintsUsed + 1 }));
    setBridgeHintSlotId(hint.slotId);
    setObjectiveMessage(hint.message);
    if ((bridgeStateRef.current.inventory[hint.partType] ?? 0) > 0) {
      setSelectedBridgePart(hint.partType);
      setSelectedBridgeRotation(hint.rotation);
      setRemoveMode(false);
    }
  }, [audio, trainPhase]);

  const handleBridgeReset = useCallback(() => {
    if (trainPhase !== 'idle') return;
    audio.unlockAudio();
    audio.playClick();
    const fresh = createInitialBridgeState(bridgeStateRef.current.level);
    setBridgeState(fresh);
    setSelectedBridgePart(pickFirstAvailableBridgePart(fresh.inventory));
    setSelectedBridgeRotation(0);
    setBridgeHintSlotId(null);
    setIsBridgeBuildingAnim(false);
    setRemoveMode(false);
    setObjectiveMessage(fresh.level.instruction);
  }, [audio, trainPhase]);

  const handleCheckBridge = useCallback(() => {
    if (trainPhase !== 'idle') return;
    audio.unlockAudio();
    const val = validateBridgeConstruction(bridgeStateRef.current);
    if (val.readyToBuild) {
      audio.playCorrectConnect();
      setObjectiveMessage('Fantastic! Your bridge is ready! Press Build Bridge!');
    } else {
      audio.playInvalid();
      setObjectiveMessage(val.friendlyMessage);
      const hint = getBridgeHint(bridgeStateRef.current);
      if (hint) setBridgeHintSlotId(hint.slotId);
    }
  }, [audio, trainPhase]);

  const handleBuildBridge = useCallback(() => {
    if (trainPhase !== 'idle' || isBridgeBuildingAnim) return;
    audio.unlockAudio();
    const res = markBridgeBuilt(bridgeStateRef.current);
    if (!res.built) {
      audio.playInvalid();
      setObjectiveMessage(res.validation.friendlyMessage);
      const hint = getBridgeHint(bridgeStateRef.current);
      if (hint) setBridgeHintSlotId(hint.slotId);
      return;
    }

    setBridgeState(res.state);
    setBridgeHintSlotId(null);
    setRemoveMode(false);
    setDraggingBridgePart(null);
    setIsBridgeBuildingAnim(true);
    setObjectiveMessage('Fantastic! Your bridge is ready!');
    audio.playBridgeBuild();
    setBridgeBuildTrigger((n) => n + 1);
  }, [audio, isBridgeBuildingAnim, trainPhase]);

  const launchBridgeTrainRun = useCallback(() => {
    setTrainPhase('celebrate_start');
    setCameraMode('follow');
    setObjectiveMessage('Choo Choo! Crossing your brand-new bridge!');
    audio.playTrainStartMusic();
  }, [audio]);

  const handleBridgeBuildAnimDone = useCallback(() => {
    setIsBridgeBuildingAnim(false);
    const cur = bridgeStateRef.current;
    if (cur.level.hasDrawbridge && !cur.drawbridgeLowered) {
      setObjectiveMessage('Drawbridge built! Press Lower Drawbridge so the train can cross!');
    } else {
      launchBridgeTrainRun();
    }
  }, [launchBridgeTrainRun]);

  const handleToggleDrawbridge = useCallback(() => {
    const cur = bridgeStateRef.current;
    if (!cur.level.hasDrawbridge || trainPhase !== 'idle') return;
    audio.unlockAudio();
    audio.playDrawbridgeMove();
    const nextLowered = !cur.drawbridgeLowered;
    const nextState = setDrawbridgeLowered(cur, nextLowered);
    setBridgeState(nextState);
    if (nextLowered && nextState.isBuilt) {
      setObjectiveMessage('Drawbridge lowered! All aboard!');
      window.setTimeout(() => {
        launchBridgeTrainRun();
      }, 750);
    }
  }, [audio, launchBridgeTrainRun, trainPhase]);

  // -------------------------------------------------------------------------
  // Shared Train Run Callbacks (Standard Railway & Bridge Builder!)
  // -------------------------------------------------------------------------
  const handleTrainDepart = useCallback(() => {
    setTrainPhase('riding');
  }, []);

  const handleTrainChug = useCallback(() => {
    audio.playChug();
  }, [audio]);

  const handleTrainTunnelEnter = useCallback(() => {
    audio.playTunnelWhoosh();
  }, [audio]);

  const handleTrainArrived = useCallback(() => {
    setTrainPhase('arrived');
    audio.playTrainEndMusic();

    if (screenRef.current === 'bridge') {
      const bState = bridgeStateRef.current;
      const rewards = calculateBridgeRewards(
        bState.level,
        bState.mistakes,
        bState.hintsUsed,
      );
      const unlocked = recordBridgeComplete(bState.level.id, rewards.stars, rewards.coins);
      window.setTimeout(() => {
        audio.playCelebration();
        setCelebrationData({
          earnedStars: rewards.stars,
          earnedCoins: rewards.coins,
          newlyUnlockedTrains: unlocked.newlyUnlockedTrains,
          newlyUnlockedAchievements: unlocked.newlyUnlockedAchievements,
        });
      }, 650);
    } else {
      const rewards = calculateLevelRewards(
        levelRef.current,
        boardRef.current.hintsUsed,
        boardRef.current.movesCount,
      );
      const unlocked = recordLevelComplete(levelRef.current.id, rewards.stars, rewards.coins);
      window.setTimeout(() => {
        audio.playCelebration();
        setCelebrationData({
          earnedStars: rewards.stars,
          earnedCoins: rewards.coins,
          newlyUnlockedTrains: unlocked.newlyUnlockedTrains,
          newlyUnlockedAchievements: unlocked.newlyUnlockedAchievements,
        });
      }, 650);
    }
  }, [audio, recordBridgeComplete, recordLevelComplete]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (screen === 'menu' && !showSettings && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        audio.unlockAudio();
        audio.playClick();
        setLevelSelectInitialTab('countryside');
        setScreen('levels');
        return;
      }

      if (e.key === 'Escape') {
        if (showSettings) {
          setShowSettings(false);
          return;
        }
        if (screen === 'levels' || screen === 'trains' || screen === 'rewards') {
          setScreen('menu');
          return;
        }
        if ((screen === 'playing' || screen === 'bridge') && !celebrationData) {
          setIsPaused((prev) => !prev);
          return;
        }
      }

      if (
        (screen === 'playing' || screen === 'bridge') &&
        !isPaused &&
        !showSettings &&
        !celebrationData
      ) {
        if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          handleRotateSelected();
        } else if (e.key === 'h' || e.key === 'H') {
          e.preventDefault();
          handleHonkTrain();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [audio, celebrationData, handleHonkTrain, handleRotateSelected, isPaused, screen, showSettings]);

  const sceneMode: SceneMode =
    screen === 'playing'
      ? 'gameplay'
      : screen === 'bridge'
        ? 'bridge'
        : screen === 'trains'
          ? 'garage'
          : 'menu';

  const activeWorld =
    screen === 'playing'
      ? currentLevel.world
      : screen === 'bridge'
        ? bridgeState.level.world
        : 'countryside';

  const activeTrainForScene: TrainId =
    screen === 'trains' ? previewTrainId : progress.selectedTrain;

  const nextBridgeDef = BRIDGE_LEVELS.find((b) => b.order === bridgeState.level.order + 1);

  return (
    <main className="relative w-full h-full overflow-hidden">
      {/* Persistent Full-Viewport 3D Three.js World */}
      <GameScene
        sceneMode={sceneMode}
        world={activeWorld}
        level={screen === 'playing' ? currentLevel : null}
        grid={board.grid}
        selectedTrainId={activeTrainForScene}
        selectedTrackType={selectedTrackType}
        selectedRotation={selectedRotation}
        removeMode={removeMode}
        draggingTrack={draggingTrack}
        cameraMode={cameraMode}
        cameraCommand={cameraCommand}
        graphicsQuality={progress.settings.graphicsQuality}
        cameraSensitivity={progress.settings.cameraSensitivity}
        hintCell={hintCell}
        errorCell={errorCell}
        solvedPath={solvedPath}
        trainPhase={trainPhase}
        paused={isPaused}
        bridgeState={screen === 'bridge' ? bridgeState : null}
        selectedBridgePart={selectedBridgePart}
        selectedBridgeRotation={selectedBridgeRotation}
        draggingBridgePart={draggingBridgePart}
        bridgeHintSlotId={bridgeHintSlotId}
        bridgeBuildTrigger={bridgeBuildTrigger}
        trainSpeedMultiplier={trainSpeed}
        honkTrigger={honkTrigger}
        onCellPlace={handleCellPlace}
        onCellRotate={handleCellRotate}
        onCellRemove={handleCellRemove}
        onBridgeSlotPlace={handleBridgeSlotPlace}
        onBridgeSlotRotate={handleBridgeSlotRotate}
        onBridgeSlotRemove={handleBridgeSlotRemove}
        onBridgeBuildAnimDone={handleBridgeBuildAnimDone}
        onInvalidDrop={handleInvalidDrop}
        onTrainDepart={handleTrainDepart}
        onTrainChug={handleTrainChug}
        onTrainTunnelEnter={handleTrainTunnelEnter}
        onTrainArrived={handleTrainArrived}
        onDragEnd={() => {
          setDraggingTrack(null);
          setDraggingBridgePart(null);
        }}
      />

      {/* Main Menu */}
      {screen === 'menu' && (
        <MainMenu
          totalStars={totalStars}
          completedLevels={completedLevelsCount}
          completedBridges={completedBridgesCount}
          onPlay={() => {
            audio.unlockAudio();
            audio.playClick();
            setLevelSelectInitialTab('countryside');
            setScreen('levels');
          }}
          onBridgeBuilder={() => {
            audio.unlockAudio();
            audio.playClick();
            setLevelSelectInitialTab('bridges');
            setScreen('levels');
          }}
          onLevelSelect={() => {
            audio.unlockAudio();
            audio.playClick();
            setLevelSelectInitialTab('countryside');
            setScreen('levels');
          }}
          onMyTrains={() => {
            audio.unlockAudio();
            audio.playClick();
            setPreviewTrainId(progress.selectedTrain);
            setScreen('trains');
          }}
          onMyRewards={() => {
            audio.unlockAudio();
            audio.playClick();
            setScreen('rewards');
          }}
          onSettings={() => {
            audio.unlockAudio();
            audio.playClick();
            setShowSettings(true);
          }}
        />
      )}

      {/* Level Select (60 Levels / 5 Worlds + 7 Bridge Builder Challenges) */}
      {screen === 'levels' && (
        <LevelSelect
          initialTab={levelSelectInitialTab}
          levelStars={progress.levelStars}
          bridgeStars={progress.bridgeStars}
          totalStars={totalStars}
          isLevelUnlocked={isLevelUnlocked}
          isBridgeUnlocked={isBridgeUnlocked}
          onSelectLevel={startLevel}
          onSelectBridge={startBridgeLevel}
          onBack={() => {
            audio.playClick();
            setScreen('menu');
          }}
        />
      )}

      {/* My Trains 3D Collection Showcase */}
      {screen === 'trains' && (
        <TrainCollection
          previewTrainId={previewTrainId}
          selectedTrainId={progress.selectedTrain}
          unlockedTrains={progress.unlockedTrains}
          totalStars={totalStars}
          onPreviewTrain={(id) => {
            audio.playClick();
            setPreviewTrainId(id);
          }}
          onSelectTrain={(id) => {
            audio.playReward();
            selectTrain(id);
          }}
          onUnlockTrain={(id) => {
            audio.playReward();
            unlockTrain(id);
          }}
          onBack={() => {
            audio.playClick();
            setScreen('menu');
          }}
        />
      )}

      {/* My Rewards & Achievements */}
      {screen === 'rewards' && (
        <RewardsModal
          totalStars={totalStars}
          coins={progress.coins}
          completedLevels={completedLevelsCount}
          completedBridges={completedBridgesCount}
          unlockedAchievements={progress.unlockedAchievements}
          unlockedTrains={progress.unlockedTrains}
          onBack={() => {
            audio.playClick();
            setScreen('menu');
          }}
        />
      )}

      {/* Standard Railway Puzzle HUD */}
      {screen === 'playing' && (
        <GameHUD
          level={currentLevel}
          totalStars={totalStars}
          sfxEnabled={progress.settings.sfxEnabled}
          cameraMode={cameraMode}
          objectiveMessage={objectiveMessage}
          trainPhase={trainPhase}
          inventory={board.inventory}
          selectedTrackType={selectedTrackType}
          selectedRotation={selectedRotation}
          removeMode={removeMode}
          trainSpeed={trainSpeed}
          onHome={() => {
            audio.playClick();
            setScreen('menu');
            setIsPaused(false);
          }}
          onToggleCamera={() => {
            audio.playClick();
            setCameraMode((prev) => (prev === 'angled' ? 'top' : 'angled'));
          }}
          onCameraZoomIn={() => sendCameraCommand('zoom_in')}
          onCameraZoomOut={() => sendCameraCommand('zoom_out')}
          onCameraRotateLeft={() => sendCameraCommand('rotate_left')}
          onCameraRotateRight={() => sendCameraCommand('rotate_right')}
          onCameraReset={() => sendCameraCommand('reset')}
          onHonkTrain={handleHonkTrain}
          onChangeTrainSpeed={(spd) => {
            audio.playClick();
            setTrainSpeed(spd);
          }}
          onToggleSound={() => {
            const next = !progress.settings.sfxEnabled;
            updateSettings({
              sfxEnabled: next,
              musicEnabled: next ? progress.settings.musicEnabled : false,
            });
          }}
          onOpenSettings={() => {
            audio.playClick();
            setShowSettings(true);
          }}
          onSelectTrack={(type) => {
            audio.unlockAudio();
            audio.playClick();
            setRemoveMode(false);
            setSelectedTrackType(type);
          }}
          onStartDrag={(type) => {
            audio.unlockAudio();
            setRemoveMode(false);
            setSelectedTrackType(type);
            setDraggingTrack({ type, rotation: selectedRotation });
          }}
          onRotate={handleRotateSelected}
          onToggleRemove={() => {
            audio.playClick();
            setRemoveMode((prev) => !prev);
          }}
          onHint={handleHint}
          onReset={handleReset}
          onCheckTrack={handleCheckTrack}
        />
      )}

      {/* Interactive 3D Bridge Builder HUD & Toolbox */}
      {screen === 'bridge' && (
        <BridgeToolbox
          bridgeState={bridgeState}
          validation={bridgeValidation}
          totalStars={totalStars}
          sfxEnabled={progress.settings.sfxEnabled}
          cameraMode={cameraMode}
          objectiveMessage={objectiveMessage}
          trainPhase={trainPhase}
          selectedPart={selectedBridgePart}
          selectedRotation={selectedBridgeRotation}
          removeMode={removeMode}
          isBuildingAnim={isBridgeBuildingAnim}
          trainSpeed={trainSpeed}
          onHome={() => {
            audio.playClick();
            setScreen('menu');
            setIsPaused(false);
          }}
          onToggleCamera={() => {
            audio.playClick();
            setCameraMode((prev) => (prev === 'angled' ? 'top' : 'angled'));
          }}
          onCameraZoomIn={() => sendCameraCommand('zoom_in')}
          onCameraZoomOut={() => sendCameraCommand('zoom_out')}
          onCameraRotateLeft={() => sendCameraCommand('rotate_left')}
          onCameraRotateRight={() => sendCameraCommand('rotate_right')}
          onCameraReset={() => sendCameraCommand('reset')}
          onHonkTrain={handleHonkTrain}
          onChangeTrainSpeed={(spd) => {
            audio.playClick();
            setTrainSpeed(spd);
          }}
          onToggleSound={() => {
            const next = !progress.settings.sfxEnabled;
            updateSettings({
              sfxEnabled: next,
              musicEnabled: next ? progress.settings.musicEnabled : false,
            });
          }}
          onOpenSettings={() => {
            audio.playClick();
            setShowSettings(true);
          }}
          onSelectDesign={handleBridgeSelectDesign}
          onSelectPart={(part) => {
            audio.unlockAudio();
            audio.playClick();
            setRemoveMode(false);
            setSelectedBridgePart(part);
          }}
          onStartDragPart={(part) => {
            audio.unlockAudio();
            setRemoveMode(false);
            setSelectedBridgePart(part);
            setDraggingBridgePart({ partType: part, rotation: selectedBridgeRotation });
          }}
          onRotate={handleRotateSelected}
          onToggleRemove={() => {
            audio.playClick();
            setRemoveMode((prev) => !prev);
          }}
          onHint={handleBridgeHint}
          onReset={handleBridgeReset}
          onCheckBridge={handleCheckBridge}
          onBuildBridge={handleBuildBridge}
          onToggleDrawbridge={handleToggleDrawbridge}
        />
      )}

      {/* Dragging Track Cursor Indicator */}
      {draggingTrack && dragPointer && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-[#fff8eb]/95 border-2 border-[#f59f00] p-1.5 shadow-lg"
          style={{ left: dragPointer.x, top: dragPointer.y }}
          aria-hidden="true"
        >
          <TrackPieceIcon
            type={draggingTrack.type}
            rotation={draggingTrack.rotation}
            size={46}
          />
        </div>
      )}

      {/* Dragging Bridge Part Cursor Indicator */}
      {draggingBridgePart && dragPointer && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-[#fff8eb]/95 border-2 border-[#f59f00] p-1.5 shadow-lg"
          style={{ left: dragPointer.x, top: dragPointer.y }}
          aria-hidden="true"
        >
          <BridgePartIcon
            partType={draggingBridgePart.partType}
            rotation={draggingBridgePart.rotation}
            size={46}
          />
        </div>
      )}

      {/* Pause Modal (Railway or Bridge) */}
      {(screen === 'playing' || screen === 'bridge') &&
        isPaused &&
        !celebrationData &&
        !showSettings && (
          <PauseModal
            levelId={screen === 'bridge' ? bridgeState.level.order : currentLevel.id}
            levelTitle={
              screen === 'bridge'
                ? `Bridge: ${bridgeState.level.title}`
                : currentLevel.title
            }
            onResume={() => {
              audio.playClick();
              setIsPaused(false);
            }}
            onRestart={() => {
              setIsPaused(false);
              if (screen === 'bridge') handleBridgeReset();
              else handleReset();
            }}
            onLevelSelect={() => {
              audio.playClick();
              setIsPaused(false);
              setLevelSelectInitialTab(screen === 'bridge' ? 'bridges' : currentLevel.world);
              setScreen('levels');
            }}
            onMainMenu={() => {
              audio.playClick();
              setIsPaused(false);
              setScreen('menu');
            }}
          />
        )}

      {/* Completion Celebration Modal (Railway Level OR Bridge Challenge) */}
      {(screen === 'playing' || screen === 'bridge') && celebrationData && (
        <Celebration
          levelId={screen === 'bridge' ? bridgeState.level.order : currentLevel.id}
          levelTitle={
            screen === 'bridge' ? bridgeState.level.title : currentLevel.title
          }
          badgeLabel={
            screen === 'bridge'
              ? `Bridge Challenge ${bridgeState.level.order} Complete!`
              : undefined
          }
          stickerTitle={
            screen === 'bridge'
              ? bridgeState.level.order >= 8
                ? 'Curved Bridge Architect'
                : 'Master Bridge Hero'
              : currentLevel.world === 'snowy'
                ? 'Snowy Express Captain'
                : currentLevel.world === 'forest'
                  ? 'Magical Forest Guide'
                  : currentLevel.world === 'mountain'
                    ? 'Mountain Tunnel Pro'
                    : currentLevel.world === 'river'
                      ? 'River Valley Conductor'
                      : 'Golden Railway Conductor'
          }
          stickerSubtitle={
            celebrationData.earnedStars === 3
              ? 'Perfect 3-Star Journey!'
              : 'Every passenger arrived with a smile!'
          }
          nextButtonLabel={screen === 'bridge' ? 'Next Bridge' : 'Next Level'}
          earnedStars={celebrationData.earnedStars}
          earnedCoins={celebrationData.earnedCoins}
          totalStars={totalStars}
          newlyUnlockedTrains={celebrationData.newlyUnlockedTrains}
          newlyUnlockedAchievements={celebrationData.newlyUnlockedAchievements}
          hasNextLevel={
            screen === 'bridge'
              ? Boolean(nextBridgeDef)
              : currentLevel.id < LEVELS.length
          }
          onNextLevel={() => {
            if (screen === 'bridge' && nextBridgeDef) {
              startBridgeLevel(nextBridgeDef.id);
            } else {
              startLevel(currentLevel.id + 1);
            }
          }}
          onReplay={() => {
            if (screen === 'bridge') startBridgeLevel(bridgeState.level.id);
            else startLevel(currentLevel.id);
          }}
          onLevelSelect={() => {
            audio.playClick();
            setCelebrationData(null);
            setLevelSelectInitialTab(screen === 'bridge' ? 'bridges' : currentLevel.world);
            setScreen('levels');
          }}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <Settings
          settings={progress.settings}
          onUpdateSettings={(partial) => {
            audio.unlockAudio();
            audio.playClick();
            updateSettings(partial);
          }}
          onResetProgress={() => {
            audio.playClick();
            resetProgress();
          }}
          onClose={() => {
            audio.playClick();
            setShowSettings(false);
          }}
        />
      )}
    </main>
  );
}
