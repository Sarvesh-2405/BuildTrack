import { useCallback, useEffect, useMemo, useState } from 'react';
import type { GraphicsQuality } from '../data/trackTypes';
import { ACHIEVEMENTS, TRAINS, type AchievementProgressStats, type TrainId } from '../data/trains';
import { LEVELS } from '../data/levels';
import { BRIDGE_LEVELS } from '../data/bridgeTypes';

const STORAGE_KEY = 'choo_choo_adventures_save_v1';

export interface GameSettings {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  graphicsQuality: GraphicsQuality;
  cameraSensitivity: number; // 0.5 .. 2.0
  unlockAllLevels: boolean;
}

export interface GameProgressState {
  unlockedLevel: number; // highest unlocked level ID (1..60)
  levelStars: Record<number, number>; // levelId -> 1 | 2 | 3
  unlockedBridgeLevel: number; // highest unlocked bridge order (1..7)
  bridgeStars: Record<string, number>; // 'bridge_1' -> 1 | 2 | 3
  coins: number;
  unlockedTrains: TrainId[];
  selectedTrain: TrainId;
  unlockedAchievements: string[];
  settings: GameSettings;
}

const DEFAULT_STATE: GameProgressState = {
  unlockedLevel: 1,
  levelStars: {},
  unlockedBridgeLevel: 1,
  bridgeStars: {},
  coins: 0,
  unlockedTrains: ['red_steam'],
  selectedTrain: 'red_steam',
  unlockedAchievements: [],
  settings: {
    musicEnabled: true,
    sfxEnabled: true,
    graphicsQuality: 'high',
    cameraSensitivity: 1.0,
    unlockAllLevels: false,
  },
};

function loadProgress(): GameProgressState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<GameProgressState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      unlockedBridgeLevel:
        typeof parsed.unlockedBridgeLevel === 'number' && parsed.unlockedBridgeLevel >= 1
          ? parsed.unlockedBridgeLevel
          : 1,
      bridgeStars: parsed.bridgeStars ?? {},
      unlockedTrains:
        Array.isArray(parsed.unlockedTrains) && parsed.unlockedTrains.length > 0
          ? (parsed.unlockedTrains as TrainId[])
          : ['red_steam'],
      selectedTrain: parsed.selectedTrain ?? 'red_steam',
      levelStars: parsed.levelStars ?? {},
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function computeStats(
  levelStars: Record<number, number>,
  bridgeStars: Record<string, number>,
  unlockedTrainsCount: number,
): AchievementProgressStats {
  let perfectLevels = 0;
  let completedRiverLevels = 0;
  let completedMountainLevels = 0;
  let completedForestLevels = 0;
  let completedSnowyLevels = 0;

  let totalStars = 0;
  for (const [idStr, stars] of Object.entries(levelStars)) {
    totalStars += stars;
    const id = Number(idStr);
    if (stars >= 3) perfectLevels += 1;
    const lvl = LEVELS.find((l) => l.id === id);
    if (lvl?.world === 'river') completedRiverLevels += 1;
    if (lvl?.world === 'mountain') completedMountainLevels += 1;
    if (lvl?.world === 'forest') completedForestLevels += 1;
    if (lvl?.world === 'snowy') completedSnowyLevels += 1;
  }

  for (const s of Object.values(bridgeStars)) {
    totalStars += s;
    if (s >= 3) perfectLevels += 1;
  }

  const completedBridgesCount = Object.keys(bridgeStars).length;
  const builtSuspensionBridge = (bridgeStars['bridge_5'] ?? 0) > 0;
  const builtDrawbridge = (bridgeStars['bridge_7'] ?? 0) > 0;

  return {
    completedLevels: Object.keys(levelStars).length,
    totalStars,
    perfectLevels,
    completedRiverLevels,
    completedMountainLevels,
    completedForestLevels,
    completedSnowyLevels,
    completedBridgesCount,
    builtSuspensionBridge,
    builtDrawbridge,
    unlockedTrainsCount,
  };
}

export function useGameProgress() {
  const [progress, setProgress] = useState<GameProgressState>(loadProgress);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [progress]);

  const achievementStats = useMemo<AchievementProgressStats>(() => {
    return computeStats(
      progress.levelStars,
      progress.bridgeStars,
      progress.unlockedTrains.length,
    );
  }, [progress.levelStars, progress.bridgeStars, progress.unlockedTrains.length]);

  const totalStars = achievementStats.totalStars;
  const completedLevelsCount = achievementStats.completedLevels;
  const completedBridgesCount = achievementStats.completedBridgesCount;

  const recordLevelComplete = useCallback(
    (
      levelId: number,
      earnedStars: 1 | 2 | 3,
      earnedCoins: number,
    ): {
      newlyUnlockedAchievements: string[];
      newlyUnlockedTrains: TrainId[];
    } => {
      const newlyUnlockedAchievements: string[] = [];
      const newlyUnlockedTrains: TrainId[] = [];

      setProgress((prev) => {
        const prevStars = prev.levelStars[levelId] ?? 0;
        const nextLevelStars = {
          ...prev.levelStars,
          [levelId]: Math.max(prevStars, earnedStars),
        };
        const nextUnlockedLevel = Math.min(LEVELS.length, Math.max(prev.unlockedLevel, levelId + 1));

        const prelimStats = computeStats(nextLevelStars, prev.bridgeStars, prev.unlockedTrains.length);
        const nextTrains = new Set<TrainId>(prev.unlockedTrains);
        for (const t of TRAINS) {
          if (prelimStats.totalStars >= t.starsRequired && !nextTrains.has(t.id)) {
            nextTrains.add(t.id);
            newlyUnlockedTrains.push(t.id);
          }
        }

        const stats = computeStats(nextLevelStars, prev.bridgeStars, nextTrains.size);
        const nextAch = new Set<string>(prev.unlockedAchievements);
        let bonusCoins = 0;
        for (const ach of ACHIEVEMENTS) {
          if (!nextAch.has(ach.id) && ach.check(stats)) {
            nextAch.add(ach.id);
            newlyUnlockedAchievements.push(ach.id);
            bonusCoins += ach.rewardCoins;
          }
        }

        return {
          ...prev,
          unlockedLevel: nextUnlockedLevel,
          levelStars: nextLevelStars,
          coins: prev.coins + earnedCoins + bonusCoins,
          unlockedTrains: Array.from(nextTrains),
          unlockedAchievements: Array.from(nextAch),
        };
      });

      return { newlyUnlockedAchievements, newlyUnlockedTrains };
    },
    [],
  );

  const recordBridgeComplete = useCallback(
    (
      bridgeId: string,
      earnedStars: 1 | 2 | 3,
      earnedCoins: number,
    ): {
      newlyUnlockedAchievements: string[];
      newlyUnlockedTrains: TrainId[];
    } => {
      const newlyUnlockedAchievements: string[] = [];
      const newlyUnlockedTrains: TrainId[] = [];

      setProgress((prev) => {
        const prevStars = prev.bridgeStars[bridgeId] ?? 0;
        const nextBridgeStars = {
          ...prev.bridgeStars,
          [bridgeId]: Math.max(prevStars, earnedStars),
        };
        const bDef = BRIDGE_LEVELS.find((b) => b.id === bridgeId);
        const nextUnlockedBridge = bDef
          ? Math.min(BRIDGE_LEVELS.length, Math.max(prev.unlockedBridgeLevel, bDef.order + 1))
          : prev.unlockedBridgeLevel;

        const prelimStats = computeStats(prev.levelStars, nextBridgeStars, prev.unlockedTrains.length);
        const nextTrains = new Set<TrainId>(prev.unlockedTrains);
        for (const t of TRAINS) {
          if (prelimStats.totalStars >= t.starsRequired && !nextTrains.has(t.id)) {
            nextTrains.add(t.id);
            newlyUnlockedTrains.push(t.id);
          }
        }

        const stats = computeStats(prev.levelStars, nextBridgeStars, nextTrains.size);
        const nextAch = new Set<string>(prev.unlockedAchievements);
        let bonusCoins = 0;
        for (const ach of ACHIEVEMENTS) {
          if (!nextAch.has(ach.id) && ach.check(stats)) {
            nextAch.add(ach.id);
            newlyUnlockedAchievements.push(ach.id);
            bonusCoins += ach.rewardCoins;
          }
        }

        return {
          ...prev,
          unlockedBridgeLevel: nextUnlockedBridge,
          bridgeStars: nextBridgeStars,
          coins: prev.coins + earnedCoins + bonusCoins,
          unlockedTrains: Array.from(nextTrains),
          unlockedAchievements: Array.from(nextAch),
        };
      });

      return { newlyUnlockedAchievements, newlyUnlockedTrains };
    },
    [],
  );

  const selectTrain = useCallback((trainId: TrainId) => {
    setProgress((prev) => {
      if (!prev.unlockedTrains.includes(trainId)) return prev;
      return { ...prev, selectedTrain: trainId };
    });
  }, []);

  const unlockTrain = useCallback((trainId: TrainId) => {
    const train = TRAINS.find((t) => t.id === trainId);
    if (!train) return false;
    setProgress((prev) => {
      const currentStats = computeStats(prev.levelStars, prev.bridgeStars, prev.unlockedTrains.length);
      if (currentStats.totalStars < train.starsRequired) return prev;
      const nextTrains = prev.unlockedTrains.includes(trainId)
        ? prev.unlockedTrains
        : [...prev.unlockedTrains, trainId];
      return {
        ...prev,
        unlockedTrains: nextTrains,
        selectedTrain: trainId,
      };
    });
    return true;
  }, []);

  const updateSettings = useCallback((partial: Partial<GameSettings>) => {
    setProgress((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...partial,
      },
    }));
  }, []);

  const resetProgress = useCallback(() => {
    setProgress((prev) => ({
      ...DEFAULT_STATE,
      settings: prev.settings,
    }));
  }, []);

  const isLevelUnlocked = useCallback(
    (levelId: number) => {
      if (progress.settings.unlockAllLevels) return true;
      return levelId <= progress.unlockedLevel;
    },
    [progress.unlockedLevel, progress.settings.unlockAllLevels],
  );

  const isBridgeUnlocked = useCallback(
    (order: number) => {
      if (progress.settings.unlockAllLevels) return true;
      return order <= progress.unlockedBridgeLevel;
    },
    [progress.unlockedBridgeLevel, progress.settings.unlockAllLevels],
  );

  return {
    progress,
    totalStars,
    completedLevelsCount,
    completedBridgesCount,
    achievementStats,
    recordLevelComplete,
    recordBridgeComplete,
    selectTrain,
    unlockTrain,
    updateSettings,
    resetProgress,
    isLevelUnlocked,
    isBridgeUnlocked,
  };
}
