import { Home, Map, Play, RotateCcw } from 'lucide-react';

interface PauseModalProps {
  levelId: number;
  levelTitle: string;
  onResume: () => void;
  onRestart: () => void;
  onLevelSelect: () => void;
  onMainMenu: () => void;
}

export function PauseModal({
  levelId,
  levelTitle,
  onResume,
  onRestart,
  onLevelSelect,
  onMainMenu,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-900/40">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Game Paused"
        className="storybook-panel rounded-3xl w-full max-w-sm p-6 text-center space-y-4"
      >
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">
            Level {levelId}
          </p>
          <h2 className="font-display font-bold text-3xl text-slate-900">Game Paused</h2>
          <p className="text-sm font-bold text-slate-500 mt-0.5">{levelTitle}</p>
        </div>

        <div className="flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            onClick={onResume}
            className="toy-btn w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-[#22a052] hover:bg-[#1b8a45] text-white font-display font-bold text-lg shadow-[0_4px_0_#14532d]"
          >
            <Play className="w-5 h-5 fill-white" />
            Resume
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="toy-btn w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-[#f59f00] hover:bg-[#e67700] text-white font-display font-bold text-base shadow-[0_3px_0_#b45309]"
          >
            <RotateCcw className="w-4 h-4" />
            Restart Level
          </button>

          <button
            type="button"
            onClick={onLevelSelect}
            className="toy-btn w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-display font-bold text-base shadow-[0_3px_0_#1e3a8a]"
          >
            <Map className="w-4 h-4" />
            Level Select
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="toy-btn w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-white border-2 border-[#e2d1b3] hover:bg-amber-50 text-slate-700 font-display font-bold text-base shadow-[0_3px_0_#cbb48d]"
          >
            <Home className="w-4 h-4" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
