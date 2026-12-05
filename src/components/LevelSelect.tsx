import { useState } from 'react';
import { ArrowLeft, Lock, Play, Star } from 'lucide-react';
import { WORLD_LIST, type WorldId } from '../data/trackTypes';
import { getLevelsByWorld } from '../data/levels';

interface LevelSelectProps {
  levelStars: Record<number, number>;
  totalStars: number;
  isLevelUnlocked: (levelId: number) => boolean;
  onSelectLevel: (levelId: number) => void;
  onBack: () => void;
}

export function LevelSelect({
  levelStars,
  totalStars,
  isLevelUnlocked,
  onSelectLevel,
  onBack,
}: LevelSelectProps) {
  const [activeWorld, setActiveWorld] = useState<WorldId>('countryside');
  const worldLevels = getLevelsByWorld(activeWorld);
  const currentWorldMeta = WORLD_LIST.find((w) => w.id === activeWorld) ?? WORLD_LIST[0];

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-3 sm:p-6 bg-slate-900/35">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Level Select"
        className="storybook-panel rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b-2 border-[#e8dac0] bg-[#fff8eb]">
          <button
            type="button"
            onClick={onBack}
            className="toy-btn flex items-center gap-2 px-4 py-2 rounded-2xl bg-white border-2 border-[#e2d1b3] font-display font-bold text-slate-700 hover:bg-amber-50 whitespace-nowrap"
          >
            <ArrowLeft className="w-5 h-5" />
            Back
          </button>

          <div className="text-center">
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-slate-900">
              Choose Your Adventure
            </h2>
            <p className="text-xs sm:text-sm font-bold text-slate-500">
              50 Railway Puzzles Across 4 Magical Worlds
            </p>
          </div>

          <div className="flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-amber-100/90 text-amber-800 font-display font-bold text-base tabular-nums whitespace-nowrap">
            <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
            {totalStars} / 150
          </div>
        </div>

        {/* 4 World Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 sm:px-5 bg-[#faf1e1] border-b border-[#e8dac0]" role="tablist">
          {WORLD_LIST.map((w) => {
            const levels = getLevelsByWorld(w.id);
            const earnedInWorld = levels.reduce((s, l) => s + (levelStars[l.id] ?? 0), 0);
            const isActive = w.id === activeWorld;

            return (
              <button
                key={w.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveWorld(w.id)}
                className={`toy-btn flex flex-col items-start p-3 rounded-2xl border-2 text-left transition-colors ${
                  isActive
                    ? 'bg-white border-amber-500 shadow-[0_3px_0_#d97706]'
                    : 'bg-white/65 border-[#e2d1b3] hover:bg-white'
                }`}
              >
                <span
                  className="text-[11px] font-extrabold uppercase tracking-wider"
                  style={{ color: w.accentColor }}
                >
                  World {w.index}
                </span>
                <span className="font-display font-bold text-sm sm:text-base text-slate-900 leading-snug">
                  {w.name}
                </span>
                <span className="mt-1 text-xs font-bold text-slate-500 tabular-nums">
                  {earnedInWorld} / {levels.length * 3} Stars
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected World Banner + Level Grid */}
        <div className="p-4 sm:p-6 overflow-y-auto custom-scroll flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display font-bold text-xl text-slate-900">
                {currentWorldMeta.name}
              </h3>
              <p className="text-sm font-semibold text-slate-600">
                {currentWorldMeta.subtitle}
              </p>
            </div>
            <span className="text-xs font-bold text-slate-500 tabular-nums">
              Levels {currentWorldMeta.levelRange[0]}–{currentWorldMeta.levelRange[1]}
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {worldLevels.map((lvl) => {
              const unlocked = isLevelUnlocked(lvl.id);
              const stars = levelStars[lvl.id] ?? 0;

              return (
                <button
                  key={lvl.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onSelectLevel(lvl.id)}
                  aria-label={`Level ${lvl.id}: ${lvl.title}${unlocked ? `, ${stars} of 3 stars` : ', locked'}`}
                  className={`toy-btn flex flex-col items-center justify-between p-3 rounded-2xl border-2 min-h-[108px] text-center ${
                    unlocked
                      ? stars > 0
                        ? 'bg-[#f4fce3] border-[#69db7c] hover:bg-[#e9fac8] shadow-[0_4px_0_#37b24d]'
                        : 'bg-white border-[#74c0fc] hover:bg-[#e7f5ff] shadow-[0_4px_0_#228be6]'
                      : 'bg-slate-100 border-slate-200 opacity-65 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[11px] font-extrabold text-slate-500 tabular-nums">
                      #{lvl.id}
                    </span>
                    {unlocked ? (
                      <Play className="w-3.5 h-3.5 text-sky-600 fill-sky-600" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </div>

                  <span className="font-display font-bold text-sm text-slate-900 leading-tight my-1 line-clamp-2">
                    {lvl.title}
                  </span>

                  {/* 3-Star Readout */}
                  <div className="flex items-center gap-0.5" aria-hidden="true">
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className={`w-4 h-4 ${
                          n <= stars
                            ? 'fill-amber-400 text-amber-500'
                            : 'fill-slate-200 text-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
