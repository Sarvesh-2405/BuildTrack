import { useCallback, useEffect, useMemo, useState } from 'react';
import type { GraphicsQuality } from '../data/trackTypes';
import { ACHIEVEMENTS, TRAINS, type AchievementProgressStats, type TrainId } from '../data/trains';
import { LEVELS } from '../data/levels';

const STORAGE_KEY = 'choo_choo_adventures_save_v1';

export interface GameSettings {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  graphicsQuality: GraphicsQuality;
  cameraSensitivity: number; // 0.5 .. 2.0
  unlockAllLevels: boolean;
}

export interface GameProgressState {
  unlockedLevel: number; // highest unlocked level ID (1..50)
  levelStars: Record<number, number>; // levelId -> 1 | 2 | 3
  coins: number;
  unlockedTrains: TrainId[];
  selectedTrain: TrainId;
  unlockedAchievements: string[];
  settings: GameSettings;
}

const DEFAULT_STATE: GameProgressState = {
  unlockedLevel: 1,
  levelStars: {},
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
      unlockedTrains: Array.isArray(parsed.unlockedTrains) && parsed.unlockedTrains.length > 0
        ? (parsed.unlockedTrains as TrainId[])
        : ['red_steam'],
      selectedTrain: parsed.selectedTrain ?? 'red_steam',
      levelStars: parsed.levelStars ?? {},
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return DEFAULT_STATE;
  }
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

  const totalStars = useMemo(() => {
    return Object.values(progress.levelStars).reduce((sum, s) => sum + s, 0);
  }, [progress.levelStars]);

  const completedLevelsCount = useMemo(() => {
    return Object.keys(progress.levelStars).length;
  }, [progress.levelStars]);

  const achievementStats = useMemo<AchievementProgressStats>(() => {
    let perfectLevels = 0;
    let completedRiverLevels = 0;
    let completedMountainLevels = 0;
    let completedForestLevels = 0;

    for (const [idStr, stars] of Object.entries(progress.levelStars)) {
      const id = Number(idStr);
      if (stars >= 3) perfectLevels += 1;
      const lvl = LEVELS.find((l) => l.id === id);
      if (lvl?.world === 'river') completedRiverLevels += 1;
      if (lvl?.world === 'mountain') completedMountainLevels += 1;
      if (lvl?.world === 'forest') completedForestLevels += 1;
    }

    return {
      completedLevels: completedLevelsCount,
      totalStars,
      perfectLevels,
      completedRiverLevels,
      completedMountainLevels,
      completedForestLevels,
      unlockedTrainsCount: progress.unlockedTrains.length,
    };
  }, [progress.levelStars, progress.unlockedTrains.length, completedLevelsCount, totalStars]);

  const recordLevelComplete = useCallback(
    (levelId: number, earnedStars: 1 | 2 | 3, earnedCoins: number): {
      newlyUnlockedAchievements: string[];
      newlyUnlockedTrains: TrainId[];
    } => {
      let newlyUnlockedAchievements: string[] = [];
      let newlyUnlockedTrains: TrainId[] = [];

      setProgress((prev) => {
        const prevStars = prev.levelStars[levelId] ?? 0;
        const nextLevelStars = {
          ...prev.levelStars,
          [levelId]: Math.max(prevStars, earnedStars),
        };
        const nextUnlockedLevel = Math.min(50, Math.max(prev.unlockedLevel, levelId + 1));
        const nextTotalStars = Object.values(nextLevelStars).reduce((a, b) => a + b, 0);

        // Auto-unlock eligible trains when star milestone is reached
        const nextTrains = new Set<TrainId>(prev.unlockedTrains);
        for (const t of TRAINS) {
          if (nextTotalStars >= t.starsRequired && !nextTrains.has(t.id)) {
            nextTrains.add(t.id);
            newlyUnlockedTrains.push(t.id);
          }
        }

        // Compute achievement stats on updated progress
        let perfectLevels = 0;
        let completedRiverLevels = 0;
        let completedMountainLevels = 0;
        let completedForestLevels = 0;
        for (const [idStr, s] of Object.entries(nextLevelStars)) {
          const id = Number(idStr);
          if (s >= 3) perfectLevels += 1;
          const lvl = LEVELS.find((l) => l.id === id);
          if (lvl?.world === 'river') completedRiverLevels += 1;
          if (lvl?.world === 'mountain') completedMountainLevels += 1;
          if (lvl?.world === 'forest') completedForestLevels += 1;
        }

        const stats: AchievementProgressStats = {
          completedLevels: Object.keys(nextLevelStars).length,
          totalStars: nextTotalStars,
          perfectLevels,
          completedRiverLevels,
          completedMountainLevels,
          completedForestLevels,
          unlockedTrainsCount: nextTrains.size,
        };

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
      const currentStars = Object.values(prev.levelStars).reduce((a, b) => a + b, 0);
      if (currentStars < train.starsRequired) return prev;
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

  return {
    progress,
    totalStars,
    completedLevelsCount,
    achievementStats,
    recordLevelComplete,
    selectTrain,
    unlockTrain,
    updateSettings,
    resetProgress,
    isLevelUnlocked,
  };
}
