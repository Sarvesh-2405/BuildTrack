import { useState } from 'react';
import { ArrowLeft, Hammer, Lock, Play, Star } from 'lucide-react';
import { WORLD_LIST, type WorldId } from '../data/trackTypes';
import { getLevelsByWorld } from '../data/levels';
import { BRIDGE_DESIGNS, BRIDGE_LEVELS } from '../data/bridgeTypes';

export type LevelSelectTab = WorldId | 'bridges';

interface LevelSelectProps {
  initialTab?: LevelSelectTab;
  levelStars: Record<number, number>;
  bridgeStars: Record<string, number>;
  totalStars: number;
  isLevelUnlocked: (levelId: number) => boolean;
  isBridgeUnlocked: (order: number) => boolean;
  onSelectLevel: (levelId: number) => void;
  onSelectBridge: (bridgeId: string) => void;
  onBack: () => void;
}

export function LevelSelect({
  initialTab = 'countryside',
  levelStars,
  bridgeStars,
  totalStars,
  isLevelUnlocked,
  isBridgeUnlocked,
  onSelectLevel,
  onSelectBridge,
  onBack,
}: LevelSelectProps) {
  const [activeTab, setActiveTab] = useState<LevelSelectTab>(initialTab);
  const isBridgesTab = activeTab === 'bridges';
  const worldLevels = isBridgesTab ? [] : getLevelsByWorld(activeTab);
  const currentWorldMeta = isBridgesTab
    ? null
    : (WORLD_LIST.find((w) => w.id === activeTab) ?? WORLD_LIST[0]);

  const earnedBridgeStars = BRIDGE_LEVELS.reduce((s, b) => s + (bridgeStars[b.id] ?? 0), 0);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-3 sm:p-6 bg-slate-900/35">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Level Select"
        className="storybook-panel rounded-3xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden"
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
              60 Railway Puzzles Across 5 Worlds + 10 Bridge Builder Challenges
            </p>
          </div>

          <div className="flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-amber-100/90 text-amber-800 font-display font-bold text-base tabular-nums whitespace-nowrap">
            <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
            {totalStars} / 210
          </div>
        </div>

        {/* 5 World Tabs + Bridge Builder Tab */}
        <div
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 p-3 sm:px-5 bg-[#faf1e1] border-b border-[#e8dac0]"
          role="tablist"
        >
          {WORLD_LIST.map((w) => {
            const levels = getLevelsByWorld(w.id);
            const earnedInWorld = levels.reduce((s, l) => s + (levelStars[l.id] ?? 0), 0);
            const isActive = activeTab === w.id;

            return (
              <button
                key={w.id}
                type="button"
                role="tab"
                data-world-tab={w.id}
                aria-selected={isActive}
                onClick={() => setActiveTab(w.id)}
                className={`toy-btn flex flex-col items-start p-2.5 rounded-2xl border-2 text-left transition-colors ${
                  isActive
                    ? 'bg-white border-amber-500 shadow-[0_3px_0_#d97706]'
                    : 'bg-white/65 border-[#e2d1b3] hover:bg-white'
                }`}
              >
                <span
                  className="text-[10px] font-extrabold uppercase tracking-wider"
                  style={{ color: w.accentColor }}
                >
                  World {w.index}
                </span>
                <span className="font-display font-bold text-xs sm:text-sm text-slate-900 leading-snug">
                  {w.name}
                </span>
                <span className="mt-1 text-[11px] font-bold text-slate-500 tabular-nums">
                  {earnedInWorld} / {levels.length * 3} Stars
                </span>
              </button>
            );
          })}

          {/* Dedicated Bridge Builder Challenges Tab */}
          <button
            type="button"
            role="tab"
            data-world-tab="bridges"
            aria-selected={isBridgesTab}
            onClick={() => setActiveTab('bridges')}
            className={`toy-btn flex flex-col items-start p-2.5 rounded-2xl border-2 text-left transition-colors ${
              isBridgesTab
                ? 'bg-[#fff3bf] border-[#f59f00] shadow-[0_3px_0_#d97706]'
                : 'bg-[#fff9db]/75 border-[#ffd43b] hover:bg-[#fff3bf]'
            }`}
          >
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-orange-700 flex items-center gap-1">
              <Hammer className="w-3 h-3" /> Special
            </span>
            <span className="font-display font-bold text-xs sm:text-sm text-slate-900 leading-snug">
              Bridge Builder
            </span>
            <span className="mt-1 text-[11px] font-bold text-amber-800 tabular-nums">
              {earnedBridgeStars} / {BRIDGE_LEVELS.length * 3} Stars
            </span>
          </button>
        </div>

        {/* Selected World OR Bridge Challenges Grid */}
        <div className="p-4 sm:p-6 overflow-y-auto custom-scroll flex-1">
          {isBridgesTab ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="font-display font-bold text-xl text-slate-900">
                    3D Bridge Builder Challenges
                  </h3>
                  <p className="text-sm font-semibold text-slate-600">
                    Build Straight, Curved Turn, Stone, Steel, Suspension, Rainbow, and Movable Drawbridges so your train can cross!
                  </p>
                </div>
                <span className="text-xs font-bold text-amber-700 tabular-nums">
                  10 Progressive Bridges
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {BRIDGE_LEVELS.map((bLvl) => {
                  const unlocked = isBridgeUnlocked(bLvl.order);
                  const stars = bridgeStars[bLvl.id] ?? 0;
                  const designMeta = BRIDGE_DESIGNS[bLvl.recommendedDesign];

                  return (
                    <button
                      key={bLvl.id}
                      type="button"
                      data-bridge-level={bLvl.id}
                      disabled={!unlocked}
                      onClick={() => onSelectBridge(bLvl.id)}
                      className={`toy-btn flex flex-col justify-between p-4 rounded-2xl border-2 text-left min-h-[132px] ${
                        unlocked
                          ? stars > 0
                            ? 'bg-[#f4fce3] border-[#69db7c] hover:bg-[#e9fac8] shadow-[0_4px_0_#37b24d]'
                            : 'bg-white border-[#ffc078] hover:bg-[#fff9db] shadow-[0_4px_0_#f08c00]'
                          : 'bg-slate-100 border-slate-200 opacity-65 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full gap-2">
                        <span
                          className="text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-lg text-white"
                          style={{ backgroundColor: designMeta.accentColor }}
                        >
                          #{bLvl.order} · {designMeta.shortName}
                        </span>
                        {unlocked ? (
                          <Play className="w-4 h-4 text-orange-600 fill-orange-600 shrink-0" />
                        ) : (
                          <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                      </div>

                      <div className="my-2">
                        <div className="font-display font-bold text-lg text-slate-900 leading-tight">
                          {bLvl.title}
                        </div>
                        <div className="text-xs font-semibold text-slate-600 mt-0.5 line-clamp-2">
                          {bLvl.subtitle}
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-500">
                          {bLvl.slots.length} Bridge Parts
                        </span>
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
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            currentWorldMeta && (
              <>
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
                        data-level-id={lvl.id}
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
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}
