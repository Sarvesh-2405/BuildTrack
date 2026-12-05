import { ArrowLeft, Award, Coins, Crown, Hammer, Sparkles, Star, TrainFront, Trophy } from 'lucide-react';
import { ACHIEVEMENTS, TRAINS, type AchievementDefinition, type TrainId } from '../data/trains';

interface RewardsModalProps {
  totalStars: number;
  coins: number;
  completedLevels: number;
  completedBridges: number;
  unlockedAchievements: string[];
  unlockedTrains: TrainId[];
  onBack: () => void;
}

function AchievementIcon({ icon, unlocked }: { icon: AchievementDefinition['icon']; unlocked: boolean }) {
  const cls = `w-6 h-6 ${unlocked ? 'text-amber-600' : 'text-slate-400'}`;
  switch (icon) {
    case 'crown':
      return <Crown className={cls} />;
    case 'trophy':
      return <Trophy className={cls} />;
    case 'train':
      return <TrainFront className={cls} />;
    case 'sparkle':
      return <Sparkles className={cls} />;
    case 'star':
      return <Star className={cls} />;
    case 'bridge':
      return <Hammer className={cls} />;
    default:
      return <Award className={cls} />;
  }
}

export function RewardsModal({
  totalStars,
  coins,
  completedLevels,
  completedBridges,
  unlockedAchievements,
  unlockedTrains,
  onBack,
}: RewardsModalProps) {
  const nextTrain = TRAINS.find((t) => !unlockedTrains.includes(t.id));

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-3 sm:p-6 bg-slate-900/35">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="My Rewards and Achievements"
        className="storybook-panel rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b-2 border-[#e8dac0] bg-[#fff8eb]">
          <button
            type="button"
            onClick={onBack}
            className="toy-btn flex items-center gap-2 px-4 py-2 rounded-2xl bg-white border-2 border-[#e2d1b3] font-display font-bold text-slate-700 hover:bg-amber-50"
          >
            <ArrowLeft className="w-5 h-5" />
            Back
          </button>
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-slate-900">
            My Rewards
          </h2>
          <div className="w-20" />
        </div>

        <div className="p-5 overflow-y-auto custom-scroll space-y-5">
          {/* Summary Counters */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-[#fff9db] border-2 border-[#ffe066] p-3.5 text-center">
              <Star className="w-6 h-6 fill-amber-400 text-amber-500 mx-auto mb-1" />
              <div className="font-display font-bold text-2xl text-slate-900 tabular-nums">
                {totalStars}
              </div>
              <div className="text-[11px] font-extrabold text-amber-800 uppercase tracking-wide">
                Total Stars
              </div>
            </div>

            <div className="rounded-2xl bg-[#e7f5ff] border-2 border-[#74c0fc] p-3.5 text-center">
              <Coins className="w-6 h-6 text-sky-600 mx-auto mb-1" />
              <div className="font-display font-bold text-2xl text-slate-900 tabular-nums">
                {coins}
              </div>
              <div className="text-[11px] font-extrabold text-sky-800 uppercase tracking-wide">
                Railway Coins
              </div>
            </div>

            <div className="rounded-2xl bg-[#ebfbee] border-2 border-[#8ce99a] p-3.5 text-center">
              <Trophy className="w-6 h-6 text-emerald-600 mx-auto mb-1" />
              <div className="font-display font-bold text-2xl text-slate-900 tabular-nums">
                {completedLevels} / 60
              </div>
              <div className="text-[11px] font-extrabold text-emerald-800 uppercase tracking-wide">
                Levels Cleared
              </div>
            </div>

            <div className="rounded-2xl bg-[#fff4e6] border-2 border-[#ffc078] p-3.5 text-center">
              <Hammer className="w-6 h-6 text-orange-600 mx-auto mb-1" />
              <div className="font-display font-bold text-2xl text-slate-900 tabular-nums">
                {completedBridges} / 7
              </div>
              <div className="text-[11px] font-extrabold text-orange-800 uppercase tracking-wide">
                Bridges Built
              </div>
            </div>
          </div>

          {/* Next Train Unlock Bar */}
          {nextTrain && (
            <div className="rounded-2xl bg-white border-2 border-[#e8dac0] p-4">
              <div className="flex items-center justify-between text-sm font-bold text-slate-800 mb-2">
                <span>Next Train Unlock: {nextTrain.name}</span>
                <span className="tabular-nums text-amber-600">
                  {Math.min(totalStars, nextTrain.starsRequired)} / {nextTrain.starsRequired} Stars
                </span>
              </div>
              <div className="w-full h-3.5 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                <div
                  className="h-full rounded-full bg-[#f59f00] transition-all duration-300"
                  style={{
                    width: `${Math.min(100, (totalStars / Math.max(1, nextTrain.starsRequired)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Achievements Grid */}
          <div>
            <h3 className="font-display font-bold text-xl text-slate-900 mb-3">
              Achievements ({unlockedAchievements.length} / {ACHIEVEMENTS.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ACHIEVEMENTS.map((ach) => {
                const earned = unlockedAchievements.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`flex items-center gap-3.5 p-3.5 rounded-2xl border-2 ${
                      earned
                        ? 'bg-[#fff9db] border-[#ffd43b]'
                        : 'bg-slate-50 border-slate-200 opacity-75'
                    }`}
                  >
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                        earned ? 'bg-amber-200/80' : 'bg-slate-200/80'
                      }`}
                    >
                      <AchievementIcon icon={ach.icon} unlocked={earned} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-display font-bold text-base text-slate-900">
                        {ach.title}
                      </div>
                      <div className="text-xs font-semibold text-slate-600">
                        {ach.description}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`text-xs font-extrabold tabular-nums ${
                          earned ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {earned ? 'Earned!' : `+${ach.rewardCoins}`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
