import { ArrowLeft, Check, Lock, Sparkles, Star } from 'lucide-react';
import { TRAINS, type TrainDefinition, type TrainId } from '../data/trains';

interface TrainCollectionProps {
  previewTrainId: TrainId;
  selectedTrainId: TrainId;
  unlockedTrains: TrainId[];
  totalStars: number;
  onPreviewTrain: (id: TrainId) => void;
  onSelectTrain: (id: TrainId) => void;
  onUnlockTrain: (id: TrainId) => void;
  onBack: () => void;
}

export function TrainCollection({
  previewTrainId,
  selectedTrainId,
  unlockedTrains,
  totalStars,
  onPreviewTrain,
  onSelectTrain,
  onUnlockTrain,
  onBack,
}: TrainCollectionProps) {
  const previewTrain: TrainDefinition =
    TRAINS.find((t) => t.id === previewTrainId) ?? TRAINS[0];
  const isUnlocked = unlockedTrains.includes(previewTrain.id);
  const isSelected = selectedTrainId === previewTrain.id;
  const canAfford = totalStars >= previewTrain.starsRequired;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="pointer-events-auto toy-btn flex items-center gap-2 px-4 py-2.5 rounded-2xl storybook-card font-display font-bold text-slate-800 hover:bg-amber-50"
        >
          <ArrowLeft className="w-5 h-5" />
          Back
        </button>

        <div className="storybook-card rounded-2xl px-5 py-2 text-center">
          <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900">
            My Train Collection
          </h2>
          <p className="text-xs font-bold text-slate-500">
            Collect stars to unlock all 6 magical trains!
          </p>
        </div>

        <div className="storybook-card rounded-2xl px-4 py-2.5 flex items-center gap-1.5 font-display font-bold text-amber-600 text-base tabular-nums">
          <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
          {totalStars} Stars
        </div>
      </div>

      {/* Unobstructed center displays the live 3D rotating train on its wooden turntable! */}
      <div className="flex-1" />

      {/* Bottom Showcase Info & 6-Train Picker */}
      <div className="flex flex-col items-center gap-3">
        {/* Selected Train Info & Action Bar */}
        <div className="pointer-events-auto storybook-panel rounded-3xl px-5 py-3.5 w-full max-w-3xl flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <span
                className="w-4 h-4 rounded-full border-2 border-white shadow-sm inline-block"
                style={{ backgroundColor: previewTrain.bodyColor }}
              />
              <h3 className="font-display font-bold text-xl text-slate-900">
                {previewTrain.name}
              </h3>
            </div>
            <p className="text-sm font-semibold text-slate-600 mt-0.5">
              {previewTrain.tagline}
            </p>
          </div>

          <div className="shrink-0">
            {isSelected ? (
              <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-100 text-emerald-800 font-display font-bold text-base">
                <Check className="w-5 h-5" />
                Active Train
              </span>
            ) : isUnlocked ? (
              <button
                type="button"
                onClick={() => onSelectTrain(previewTrain.id)}
                className="toy-btn px-6 py-2.5 rounded-2xl bg-[#22a052] hover:bg-[#1b8a45] text-white font-display font-bold text-base shadow-[0_4px_0_#14532d]"
              >
                Drive This Train!
              </button>
            ) : canAfford ? (
              <button
                type="button"
                onClick={() => onUnlockTrain(previewTrain.id)}
                className="toy-btn flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-[#f59f00] hover:bg-[#e67700] text-white font-display font-bold text-base shadow-[0_4px_0_#b45309]"
              >
                <Sparkles className="w-5 h-5" />
                Unlock Free ({previewTrain.starsRequired} Stars Earned!)
              </button>
            ) : (
              <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-slate-100 text-slate-600 font-display font-bold text-sm tabular-nums">
                <Lock className="w-4 h-4" />
                Needs {previewTrain.starsRequired} Stars ({totalStars}/{previewTrain.starsRequired})
              </span>
            )}
          </div>
        </div>

        {/* 6 Train Cards */}
        <div className="pointer-events-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 w-full max-w-4xl">
          {TRAINS.map((train) => {
            const owned = unlockedTrains.includes(train.id);
            const active = selectedTrainId === train.id;
            const previewing = previewTrainId === train.id;

            return (
              <button
                key={train.id}
                type="button"
                onClick={() => onPreviewTrain(train.id)}
                className={`toy-btn flex flex-col items-center p-2.5 rounded-2xl border-2 text-center ${
                  previewing
                    ? 'bg-[#fff3bf] border-[#f59f00] shadow-[0_4px_0_#d97706]'
                    : 'bg-white/95 border-[#e2d1b3] hover:bg-[#fff9eb] shadow-[0_3px_0_#cbb48d]'
                }`}
              >
                <div
                  className="w-10 h-10 rounded-xl border-2 border-white shadow-inner flex items-center justify-center mb-1.5"
                  style={{
                    background: train.isRainbow
                      ? 'linear-gradient(135deg, #ff595e, #ffca3a, #52b788, #3a86ff, #9b5de5)'
                      : train.bodyColor,
                  }}
                >
                  {active ? (
                    <Check className="w-5 h-5 text-white stroke-[3]" />
                  ) : !owned ? (
                    <Lock className="w-4 h-4 text-white/90" />
                  ) : (
                    <span
                      className="w-4 h-4 rounded-full border-2 border-white"
                      style={{ backgroundColor: train.trimColor }}
                    />
                  )}
                </div>
                <span className="font-display font-bold text-xs text-slate-900 leading-tight line-clamp-2">
                  {train.name.replace(' Train', '')}
                </span>
                <span className="text-[11px] font-extrabold mt-0.5 text-slate-500 tabular-nums">
                  {owned ? (active ? 'Selected' : 'Unlocked') : `${train.starsRequired} ★`}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
