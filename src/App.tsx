import { useCallback, useEffect, useRef, useState } from 'react';
import { getLevelById, LEVELS } from './data/levels';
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
import { rotatePieceCW } from './game/TrackConnections';
import { getNextHint, validateRailway, type PathCellStep } from './game/TrackValidator';
import { GameScene, type SceneMode, type TrainRunPhase } from './game/GameScene';
import { useAudio } from './hooks/useAudio';
import { useGameProgress } from './hooks/useGameProgress';
import { MainMenu } from './components/MainMenu';
import { GameHUD } from './components/GameHUD';
import { LevelSelect } from './components/LevelSelect';
import { TrainCollection } from './components/TrainCollection';
import { RewardsModal } from './components/RewardsModal';
import { Celebration } from './components/Celebration';
import { Settings } from './components/Settings';
import { PauseModal } from './components/PauseModal';
import { TrackPieceIcon } from './components/TrackIcons';

type AppScreen = 'menu' | 'levels' | 'trains' | 'rewards' | 'playing';

const TRACK_ORDER: PlaceableTrackType[] = ['straight', 'curve', 'bridge', 'tunnel'];

function pickFirstAvailableTrack(inv: Record<PlaceableTrackType, number>): PlaceableTrackType | null {
  for (const t of TRACK_ORDER) {
    if (inv[t] > 0) return t;
  }
  return null;
}

export default function App() {
  const {
    progress,
    totalStars,
    completedLevelsCount,
    recordLevelComplete,
    selectTrain,
    unlockTrain,
    updateSettings,
    resetProgress,
    isLevelUnlocked,
  } = useGameProgress();

  const audio = useAudio(progress.settings.musicEnabled, progress.settings.sfxEnabled);

  const initialAutoStart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [screen, setScreen] = useState<AppScreen>(initialAutoStart ? 'playing' : 'menu');
  const [showSettings, setShowSettings] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [previewTrainId, setPreviewTrainId] = useState<TrainId>(progress.selectedTrain);

  // Active level gameplay state
  const [currentLevel, setCurrentLevel] = useState<LevelDefinition>(() => getLevelById(1));
  const [board, setBoard] = useState<LevelBoardState>(() => createInitialBoard(getLevelById(1)));
  const [selectedTrackType, setSelectedTrackType] = useState<PlaceableTrackType | null>(() =>
    pickFirstAvailableTrack(getLevelById(1).inventory),
  );
  const [selectedRotation, setSelectedRotation] = useState<RotationStep>(0);
  const [removeMode, setRemoveMode] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('angled');
  const [objectiveMessage, setObjectiveMessage] = useState<string>(() => getLevelById(1).instruction);
  const [hintCell, setHintCell] = useState<GridCoord | null>(null);
  const [errorCell, setErrorCell] = useState<GridCoord | null>(null);
  const [solvedPath, setSolvedPath] = useState<PathCellStep[] | null>(null);
  const [trainPhase, setTrainPhase] = useState<TrainRunPhase>('idle');

  // Drag-and-drop visual state
  const [draggingTrack, setDraggingTrack] = useState<{
    type: PlaceableTrackType;
    rotation: RotationStep;
  } | null>(null);
  const [dragPointer, setDragPointer] = useState<{ x: number; y: number } | null>(null);

  // Frozen end-of-level celebration snapshot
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

  // Keep document.body.dataset.state strictly synced for accessibility & game state hygiene
  useEffect(() => {
    if (screen === 'menu') {
      document.body.dataset.state = 'title';
    } else if (screen === 'playing') {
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

  // Track floating drag ghost cursor position while dragging a piece from the bottom dock
  useEffect(() => {
    if (!draggingTrack) {
      setDragPointer(null);
      return;
    }
    const onMove = (e: PointerEvent) => {
      setDragPointer({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [draggingTrack]);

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

  // Evaluates board after any change; launches completion sequence automatically when continuous route is built!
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
          audio.playWhistle();
        }, 280);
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

      // Keep piece selected if still in stock, otherwise auto-select next available piece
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
    setSelectedRotation((prev) => {
      const next = rotatePieceCW(prev);
      setDraggingTrack((d) => (d ? { ...d, rotation: next } : null));
      return next;
    });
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

  const handleTrainDepart = useCallback(() => {
    setTrainPhase('riding');
  }, []);

  const handleTrainChug = useCallback(() => {
    audio.playChug();
  }, [audio]);

  const handleTrainArrived = useCallback(() => {
    setTrainPhase('arrived');
    audio.playArrival();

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
  }, [audio, recordLevelComplete]);

  // Global keyboard shortcuts (R rotate, Escape pause/close, Enter/Space start on title)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (screen === 'menu' && !showSettings && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        audio.unlockAudio();
        audio.playClick();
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
        if (screen === 'playing' && !celebrationData) {
          setIsPaused((prev) => !prev);
          return;
        }
      }

      if (screen === 'playing' && !isPaused && !showSettings && !celebrationData) {
        if (e.key === 'r' || e.key === 'R') {
          e.preventDefault();
          handleRotateSelected();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [audio, celebrationData, handleRotateSelected, isPaused, screen, showSettings]);

  const sceneMode: SceneMode =
    screen === 'playing' ? 'gameplay' : screen === 'trains' ? 'garage' : 'menu';
  const activeWorld = screen === 'playing' ? currentLevel.world : 'countryside';
  const activeTrainForScene: TrainId = screen === 'trains' ? previewTrainId : progress.selectedTrain;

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
        graphicsQuality={progress.settings.graphicsQuality}
        cameraSensitivity={progress.settings.cameraSensitivity}
        hintCell={hintCell}
        errorCell={errorCell}
        solvedPath={solvedPath}
        trainPhase={trainPhase}
        paused={isPaused}
        onCellPlace={handleCellPlace}
        onCellRotate={handleCellRotate}
        onCellRemove={handleCellRemove}
        onInvalidDrop={handleInvalidDrop}
        onTrainDepart={handleTrainDepart}
        onTrainChug={handleTrainChug}
        onTrainArrived={handleTrainArrived}
        onDragEnd={() => setDraggingTrack(null)}
      />

      {/* Main Menu */}
      {screen === 'menu' && (
        <MainMenu
          totalStars={totalStars}
          completedLevels={completedLevelsCount}
          onPlay={() => {
            audio.unlockAudio();
            audio.playClick();
            setScreen('levels');
          }}
          onLevelSelect={() => {
            audio.unlockAudio();
            audio.playClick();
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

      {/* Level Select (50 Levels / 4 Worlds) */}
      {screen === 'levels' && (
        <LevelSelect
          levelStars={progress.levelStars}
          totalStars={totalStars}
          isLevelUnlocked={isLevelUnlocked}
          onSelectLevel={startLevel}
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
          unlockedAchievements={progress.unlockedAchievements}
          unlockedTrains={progress.unlockedTrains}
          onBack={() => {
            audio.playClick();
            setScreen('menu');
          }}
        />
      )}

      {/* Gameplay HUD */}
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
          onHome={() => {
            audio.playClick();
            setScreen('menu');
            setIsPaused(false);
          }}
          onToggleCamera={() => {
            audio.playClick();
            setCameraMode((prev) => (prev === 'angled' ? 'top' : 'angled'));
          }}
          onToggleSound={() => {
            const next = !progress.settings.sfxEnabled;
            updateSettings({ sfxEnabled: next, musicEnabled: next ? progress.settings.musicEnabled : false });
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

      {/* Dragging Track Cursor Indicator */}
      {draggingTrack && dragPointer && (
        <div
          className="fixed z-40 pointer-events-none -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-[#fff8eb]/95 border-2 border-[#f59f00] p-1.5 shadow-lg"
          style={{ left: dragPointer.x, top: dragPointer.y }}
          aria-hidden="true"
        >
          <TrackPieceIcon type={draggingTrack.type} rotation={draggingTrack.rotation} size={46} />
        </div>
      )}

      {/* Pause Modal */}
      {screen === 'playing' && isPaused && !celebrationData && !showSettings && (
        <PauseModal
          levelId={currentLevel.id}
          levelTitle={currentLevel.title}
          onResume={() => {
            audio.playClick();
            setIsPaused(false);
          }}
          onRestart={() => {
            setIsPaused(false);
            handleReset();
          }}
          onLevelSelect={() => {
            audio.playClick();
            setIsPaused(false);
            setScreen('levels');
          }}
          onMainMenu={() => {
            audio.playClick();
            setIsPaused(false);
            setScreen('menu');
          }}
        />
      )}

      {/* Level Completion Celebration Modal */}
      {screen === 'playing' && celebrationData && (
        <Celebration
          levelId={currentLevel.id}
          levelTitle={currentLevel.title}
          earnedStars={celebrationData.earnedStars}
          earnedCoins={celebrationData.earnedCoins}
          totalStars={totalStars}
          newlyUnlockedTrains={celebrationData.newlyUnlockedTrains}
          newlyUnlockedAchievements={celebrationData.newlyUnlockedAchievements}
          hasNextLevel={currentLevel.id < LEVELS.length}
          onNextLevel={() => startLevel(currentLevel.id + 1)}
          onReplay={() => startLevel(currentLevel.id)}
          onLevelSelect={() => {
            audio.playClick();
            setCelebrationData(null);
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
