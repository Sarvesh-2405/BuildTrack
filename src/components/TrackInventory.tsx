import { CheckCircle2, Eraser, Lightbulb, RotateCw, RotateCcw } from 'lucide-react';
import {
  TRACK_TYPE_META,
  type PlaceableTrackType,
  type RotationStep,
} from '../data/trackTypes';
import { TrackPieceIcon } from './TrackIcons';

interface TrackInventoryProps {
  inventory: Record<PlaceableTrackType, number>;
  selectedTrackType: PlaceableTrackType | null;
  selectedRotation: RotationStep;
  removeMode: boolean;
  disabled: boolean;
  onSelectTrack: (type: PlaceableTrackType) => void;
  onStartDrag: (type: PlaceableTrackType) => void;
  onRotate: () => void;
  onToggleRemove: () => void;
  onHint: () => void;
  onReset: () => void;
  onCheckTrack: () => void;
}

const ORDERED_TYPES: PlaceableTrackType[] = ['straight', 'curve', 'bridge', 'tunnel'];

export function TrackInventory({
  inventory,
  selectedTrackType,
  selectedRotation,
  removeMode,
  disabled,
  onSelectTrack,
  onStartDrag,
  onRotate,
  onToggleRemove,
  onHint,
  onReset,
  onCheckTrack,
}: TrackInventoryProps) {
  return (
    <div
      className="pointer-events-auto storybook-panel rounded-3xl px-3 py-2.5 sm:px-5 sm:py-3 max-w-[96vw] flex flex-wrap items-center justify-center gap-2 sm:gap-3"
      role="toolbar"
      aria-label="Railway Track Controls"
    >
      {/* Available Track Pieces */}
      <div className="flex items-center gap-2">
        {ORDERED_TYPES.map((type) => {
          const count = inventory[type];
          const meta = TRACK_TYPE_META[type];
          const isSelected = !removeMode && selectedTrackType === type;
          const isEmpty = count <= 0;

          return (
            <button
              key={type}
              type="button"
              disabled={disabled || isEmpty}
              aria-label={`${meta.name}, ${count} available`}
              aria-pressed={isSelected}
              onClick={() => onSelectTrack(type)}
              onPointerDown={(e) => {
                if (disabled || isEmpty || e.button !== 0) return;
                onSelectTrack(type);
                onStartDrag(type);
              }}
              className={`toy-btn relative flex flex-col items-center justify-center min-w-[68px] sm:min-w-[80px] px-2.5 py-1.5 rounded-2xl border-2 cursor-grab active:cursor-grabbing ${
                isSelected
                  ? 'bg-[#fff3bf] border-[#f59f00] shadow-[0_4px_0_#d97706]'
                  : isEmpty
                    ? 'bg-slate-100/80 border-slate-200 opacity-45 cursor-not-allowed'
                    : 'bg-white hover:bg-[#fff9eb] border-[#e2d1b3] shadow-[0_3px_0_#cbb48d]'
              }`}
            >
              <TrackPieceIcon
                type={type}
                rotation={isSelected ? selectedRotation : 0}
                size={40}
              />
              <span className="text-[11px] sm:text-xs font-extrabold text-slate-800 leading-tight mt-0.5 whitespace-nowrap">
                {meta.shortName}
              </span>
              <span
                className={`absolute -top-2 -right-2 min-w-[24px] h-[24px] px-1 rounded-full flex items-center justify-center text-xs font-extrabold tabular-nums border-2 border-white shadow-sm ${
                  count > 0 ? 'bg-[#2563eb] text-white' : 'bg-slate-400 text-white'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Subtle Divider */}
      <div className="hidden sm:block w-px h-12 bg-[#dfd0b4] mx-1" aria-hidden="true" />

      {/* Functional Puzzle Controls */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={onRotate}
          aria-label="Rotate track piece (Shortcut R)"
          className="toy-btn flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-[#f59f00] hover:bg-[#e67700] disabled:opacity-45 text-white font-display font-bold text-sm sm:text-base shadow-[0_3px_0_#b45309] whitespace-nowrap"
        >
          <RotateCw className="w-4 h-4 sm:w-5 sm:h-5" />
          Rotate
          <span className="hidden md:inline text-xs bg-black/15 px-1.5 py-0.5 rounded-md font-mono">
            R
          </span>
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={onToggleRemove}
          aria-pressed={removeMode}
          aria-label="Remove placed track piece"
          className={`toy-btn flex items-center gap-1.5 px-3 py-2.5 rounded-2xl font-display font-bold text-sm sm:text-base whitespace-nowrap ${
            removeMode
              ? 'bg-[#e03131] text-white shadow-[0_3px_0_#991b1b]'
              : 'bg-white hover:bg-rose-50 text-slate-700 border-2 border-[#e2d1b3] shadow-[0_3px_0_#cbb48d]'
          } disabled:opacity-45`}
        >
          <Eraser className="w-4 h-4 sm:w-5 sm:h-5" />
          <span className="hidden sm:inline">Remove</span>
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={onHint}
          aria-label="Show puzzle hint"
          className="toy-btn flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-[#7048e8] hover:bg-[#5f3dc4] disabled:opacity-45 text-white font-display font-bold text-sm sm:text-base shadow-[0_3px_0_#4c1d95] whitespace-nowrap"
        >
          <Lightbulb className="w-4 h-4 sm:w-5 sm:h-5" />
          Hint
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={onReset}
          aria-label="Reset current level"
          className="toy-btn flex items-center gap-1.5 px-3 py-2.5 rounded-2xl bg-white hover:bg-amber-50 disabled:opacity-45 text-slate-700 border-2 border-[#e2d1b3] font-display font-bold text-sm sm:text-base shadow-[0_3px_0_#cbb48d] whitespace-nowrap"
        >
          <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5" />
          Reset
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={onCheckTrack}
          aria-label="Check railway track connection"
          className="toy-btn flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#22a052] hover:bg-[#1b8a45] disabled:opacity-45 text-white font-display font-bold text-sm sm:text-base shadow-[0_3px_0_#14532d] whitespace-nowrap"
        >
          <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5" />
          Check Track
        </button>
      </div>
    </div>
  );
}
