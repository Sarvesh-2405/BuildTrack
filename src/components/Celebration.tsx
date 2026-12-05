import { ArrowRight, Award, Coins, Map, RotateCcw, Sparkles, Star } from 'lucide-react';
import { ACHIEVEMENTS, getTrainById, type TrainId } from '../data/trains';

interface CelebrationProps {
  levelId: number;
  levelTitle: string;
  badgeLabel?: string;
  stickerTitle?: string;
  stickerSubtitle?: string;
  nextButtonLabel?: string;
  earnedStars: 1 | 2 | 3;
  earnedCoins: number;
  totalStars: number;
  newlyUnlockedTrains: TrainId[];
  newlyUnlockedAchievements: string[];
  hasNextLevel: boolean;
  onNextLevel: () => void;
  onReplay: () => void;
  onLevelSelect: () => void;
}

export function Celebration({
  levelId,
  levelTitle,
  badgeLabel,
  stickerTitle,
  stickerSubtitle,
  nextButtonLabel,
  earnedStars,
  earnedCoins,
  totalStars,
  newlyUnlockedTrains,
  newlyUnlockedAchievements,
  hasNextLevel,
  onNextLevel,
  onReplay,
  onLevelSelect,
}: CelebrationProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-900/40">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Level Complete Celebration"
        className="storybook-panel rounded-3xl w-full max-w-md p-6 text-center space-y-5"
      >
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
            {badgeLabel ?? `Level ${levelId} Complete!`}
          </p>
          <h2 className="font-display font-bold text-3xl text-slate-900 mt-1">
            Amazing Job!
          </h2>
          <p className="text-sm font-bold text-slate-600 mt-0.5">{levelTitle}</p>
        </div>

        {/* 3 Big Stars */}
        <div className="flex items-center justify-center gap-3 py-1" aria-label={`Earned ${earnedStars} out of 3 stars`}>
          {[1, 2, 3].map((n) => {
            const lit = n <= earnedStars;
            return (
              <div
                key={n}
                className={`transition-transform duration-300 ${
                  n === 2 ? '-translate-y-2 scale-110' : ''
                }`}
              >
                <Star
                  className={`w-14 h-14 ${
                    lit
                      ? 'fill-amber-400 text-amber-500 drop-shadow-[0_4px_6px_rgba(245,158,11,0.4)]'
                      : 'fill-slate-200 text-slate-300'
                  }`}
                />
              </div>
            );
          })}
        </div>

        {/* Coins & Total Stars */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#e7f5ff] border-2 border-[#74c0fc] py-2.5 px-3">
            <div className="flex items-center justify-center gap-1.5 font-display font-bold text-xl text-sky-700 tabular-nums">
              <Coins className="w-5 h-5" />+{earnedCoins}
            </div>
            <div className="text-[11px] font-extrabold text-sky-800 uppercase">Coins Earned</div>
          </div>
          <div className="rounded-2xl bg-[#fff9db] border-2 border-[#ffe066] py-2.5 px-3">
            <div className="flex items-center justify-center gap-1.5 font-display font-bold text-xl text-amber-700 tabular-nums">
              <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
              {totalStars}
            </div>
            <div className="text-[11px] font-extrabold text-amber-800 uppercase">Total Stars</div>
          </div>
        </div>

        {/* Kid Collectible Railway Sticker Badge */}
        {stickerTitle && (
          <div className="rounded-2xl bg-[#ebfbee] border-2 border-[#8ce99a] px-3.5 py-2.5 flex items-center gap-3 text-left">
            <div className="w-10 h-10 rounded-xl bg-[#22a052] text-white flex items-center justify-center shrink-0 shadow-sm">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                Railway Sticker Earned!
              </div>
              <div className="font-display font-bold text-sm text-slate-900 leading-tight">
                {stickerTitle}
              </div>
              {stickerSubtitle && (
                <div className="text-xs font-semibold text-slate-600 leading-tight mt-0.5">
                  {stickerSubtitle}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Newly Unlocked Trains or Achievements */}
        {(newlyUnlockedTrains.length > 0 || newlyUnlockedAchievements.length > 0) && (
          <div className="rounded-2xl bg-purple-50 border-2 border-purple-200 p-3 space-y-1.5 text-left">
            {newlyUnlockedTrains.map((tid) => (
              <div key={tid} className="flex items-center gap-2 text-sm font-extrabold text-purple-900">
                <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
                New Train Unlocked: {getTrainById(tid).name}!
              </div>
            ))}
            {newlyUnlockedAchievements.map((aid) => {
              const ach = ACHIEVEMENTS.find((a) => a.id === aid);
              if (!ach) return null;
              return (
                <div key={aid} className="flex items-center gap-2 text-sm font-extrabold text-amber-800">
                  <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                  Achievement: {ach.title}
                </div>
              );
            })}
          </div>
        )}

        {/* Primary Action CTAs */}
        <div className="flex flex-col gap-2.5 pt-1">
          {hasNextLevel && (
            <button
              type="button"
              data-start="true"
              onClick={onNextLevel}
              className="toy-btn w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-2xl bg-[#22a052] hover:bg-[#1b8a45] text-white font-display font-bold text-xl shadow-[0_5px_0_#14532d]"
            >
              {nextButtonLabel ?? 'Next Level'}
              <ArrowRight className="w-6 h-6" />
            </button>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onReplay}
              className="toy-btn flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-2xl bg-white border-2 border-[#e2d1b3] hover:bg-amber-50 text-slate-800 font-display font-bold text-base shadow-[0_3px_0_#cbb48d]"
            >
              <RotateCcw className="w-4 h-4" />
              Replay
            </button>
            <button
              type="button"
              onClick={onLevelSelect}
              className="toy-btn flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-2xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-display font-bold text-base shadow-[0_3px_0_#1e3a8a]"
            >
              <Map className="w-4 h-4" />
              All Levels
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
