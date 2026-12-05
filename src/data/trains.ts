export type TrainId = 'red_steam' | 'blue_express' | 'green_forest' | 'yellow_sunshine' | 'purple_magic' | 'rainbow_adventure';

export type TrainStyle = 'classic' | 'streamlined' | 'forest' | 'sunshine' | 'magical' | 'rainbow';

export interface TrainDefinition {
  id: TrainId;
  name: string;
  tagline: string;
  style: TrainStyle;
  starsRequired: number;
  bodyColor: string;
  secondaryColor: string;
  roofColor: string;
  trimColor: string;
  wheelColor: string;
  smokeColor: string;
  hasSparkles?: boolean;
  isRainbow?: boolean;
}

export const TRAINS: TrainDefinition[] = [
  {
    id: 'red_steam',
    name: 'Classic Red Steam Train',
    tagline: 'A cheerful crimson locomotive with a shiny brass bell!',
    style: 'classic',
    starsRequired: 0,
    bodyColor: '#e03131',
    secondaryColor: '#2b303a',
    roofColor: '#f59f00',
    trimColor: '#ffd43b',
    wheelColor: '#d9480f',
    smokeColor: '#ffffff',
  },
  {
    id: 'blue_express',
    name: 'Blue Express Train',
    tagline: 'Sleek cobalt speedster with gleaming silver stripes!',
    style: 'streamlined',
    starsRequired: 6,
    bodyColor: '#1971c2',
    secondaryColor: '#e9ecef',
    roofColor: '#1864ab',
    trimColor: '#74c0fc',
    wheelColor: '#339af0',
    smokeColor: '#e7f5ff',
  },
  {
    id: 'green_forest',
    name: 'Green Forest Train',
    tagline: 'Cozy emerald woodland engine with warm timber trim!',
    style: 'forest',
    starsRequired: 15,
    bodyColor: '#2f9e44',
    secondaryColor: '#79502d',
    roofColor: '#d97706',
    trimColor: '#a9e34b',
    wheelColor: '#2b8a3e',
    smokeColor: '#f4fce3',
  },
  {
    id: 'yellow_sunshine',
    name: 'Yellow Sunshine Train',
    tagline: 'Sunny golden holiday train with a bright turquoise roof!',
    style: 'sunshine',
    starsRequired: 30,
    bodyColor: '#fab005',
    secondaryColor: '#0ca678',
    roofColor: '#15aabf',
    trimColor: '#fff3bf',
    wheelColor: '#f08c00',
    smokeColor: '#fff9db',
  },
  {
    id: 'purple_magic',
    name: 'Purple Magical Train',
    tagline: 'Enchanted violet wizard express with starry gold lanterns!',
    style: 'magical',
    starsRequired: 50,
    bodyColor: '#7048e8',
    secondaryColor: '#3b2478',
    roofColor: '#f59f00',
    trimColor: '#ffd43b',
    wheelColor: '#9775fa',
    smokeColor: '#f3d9fa',
    hasSparkles: true,
  },
  {
    id: 'rainbow_adventure',
    name: 'Rainbow Adventure Train',
    tagline: 'Festive multicolored carnival express with star magic!',
    style: 'rainbow',
    starsRequired: 75,
    bodyColor: '#ff6b6b',
    secondaryColor: '#339af0',
    roofColor: '#ffd43b',
    trimColor: '#51cf66',
    wheelColor: '#cc5de8',
    smokeColor: '#fff0f6',
    hasSparkles: true,
    isRainbow: true,
  },
];

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  icon: 'star' | 'track' | 'trophy' | 'sparkle' | 'bridge' | 'tunnel' | 'train' | 'crown';
  rewardCoins: number;
  check: (stats: AchievementProgressStats) => boolean;
}

export interface AchievementProgressStats {
  completedLevels: number;
  totalStars: number;
  perfectLevels: number;
  completedRiverLevels: number;
  completedMountainLevels: number;
  completedForestLevels: number;
  completedSnowyLevels: number;
  completedBridgesCount: number;
  builtSuspensionBridge: boolean;
  builtDrawbridge: boolean;
  unlockedTrainsCount: number;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first_railway',
    title: 'First Railway!',
    description: 'Complete your very first railway puzzle.',
    icon: 'track',
    rewardCoins: 25,
    check: (s) => s.completedLevels >= 1,
  },
  {
    id: 'five_levels',
    title: 'Five Levels Completed!',
    description: 'Build 5 complete railways for your train.',
    icon: 'star',
    rewardCoins: 50,
    check: (s) => s.completedLevels >= 5,
  },
  {
    id: 'perfect_journey',
    title: 'Perfect Journey!',
    description: 'Earn 3 stars on any railway puzzle.',
    icon: 'sparkle',
    rewardCoins: 40,
    check: (s) => s.perfectLevels >= 1,
  },
  {
    id: 'track_master',
    title: 'Track Master!',
    description: 'Earn 3 stars on 10 different levels.',
    icon: 'trophy',
    rewardCoins: 100,
    check: (s) => s.perfectLevels >= 10,
  },
  {
    id: 'bridge_builder',
    title: 'First Bridge Built!',
    description: 'Build a real 3D bridge in Bridge Builder or River Adventure.',
    icon: 'bridge',
    rewardCoins: 60,
    check: (s) => s.completedBridgesCount >= 1 || s.completedRiverLevels >= 1,
  },
  {
    id: 'master_bridge_engineer',
    title: 'Master Bridge Engineer!',
    description: 'Complete 4 different Bridge Builder challenges.',
    icon: 'trophy',
    rewardCoins: 150,
    check: (s) => s.completedBridgesCount >= 4,
  },
  {
    id: 'suspension_pro',
    title: 'Suspension Sky Builder!',
    description: 'Build the tall Suspension Bridge with towers and cables.',
    icon: 'sparkle',
    rewardCoins: 120,
    check: (s) => s.builtSuspensionBridge,
  },
  {
    id: 'drawbridge_operator',
    title: 'Drawbridge Captain!',
    description: 'Build and operate the movable Drawbridge for your train.',
    icon: 'bridge',
    rewardCoins: 140,
    check: (s) => s.builtDrawbridge,
  },
  {
    id: 'tunnel_driver',
    title: 'Tunnel Explorer!',
    description: 'Complete a level in Mountain Express.',
    icon: 'tunnel',
    rewardCoins: 75,
    check: (s) => s.completedMountainLevels >= 1,
  },
  {
    id: 'snowy_explorer',
    title: 'Snowy Wonderland Express!',
    description: 'Complete a level in Snowy Wonderland.',
    icon: 'star',
    rewardCoins: 110,
    check: (s) => s.completedSnowyLevels >= 1,
  },
  {
    id: 'railway_explorer',
    title: 'Railway Explorer!',
    description: 'Unlock 3 or more trains in your collection.',
    icon: 'train',
    rewardCoins: 80,
    check: (s) => s.unlockedTrainsCount >= 3,
  },
  {
    id: 'magical_champion',
    title: 'Magical Railway Champion!',
    description: 'Reach the Magical Forest and complete 25 levels.',
    icon: 'crown',
    rewardCoins: 200,
    check: (s) => s.completedLevels >= 25 || s.completedForestLevels >= 1,
  },
];

export function getTrainById(id: TrainId): TrainDefinition {
  return TRAINS.find((t) => t.id === id) ?? TRAINS[0];
}
