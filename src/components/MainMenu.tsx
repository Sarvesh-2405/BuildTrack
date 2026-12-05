import { Hammer, Map, Play, Settings, Star, TrainFront, Trophy } from 'lucide-react';

interface MainMenuProps {
  totalStars: number;
  completedLevels: number;
  completedBridges: number;
  onPlay: () => void;
  onBridgeBuilder: () => void;
  onLevelSelect: () => void;
  onMyTrains: () => void;
  onMyRewards: () => void;
  onSettings: () => void;
}

export function MainMenu({
  totalStars,
  completedLevels,
  completedBridges,
  onPlay,
  onBridgeBuilder,
  onLevelSelect,
  onMyTrains,
  onMyRewards,
  onSettings,
}: MainMenuProps) {
  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top Negative-Space Zone: Storybook SVG Title Lockup + Quiet Progress Readout */}
      <div className="flex flex-col items-center text-center pt-1 sm:pt-3">
        <div className="animate-float-slow select-none">
          <svg
            viewBox="0 0 640 132"
            className="w-[330px] sm:w-[500px] md:w-[580px] h-auto drop-shadow-[0_8px_16px_rgba(30,41,59,0.28)]"
            role="img"
            aria-label="Choo Choo Adventures — The Magical Railway"
          >
            {/* Warm wooden plaque with brass rivets */}
            <rect
              x="22"
              y="14"
              width="596"
              height="92"
              rx="28"
              fill="#fff7e6"
              stroke="#c97a2b"
              strokeWidth="7"
            />
            <rect
              x="32"
              y="23"
              width="576"
              height="74"
              rx="21"
              fill="none"
              stroke="#f3c575"
              strokeWidth="3"
              strokeDasharray="10 6"
            />
            {/* Brass rivets */}
            <circle cx="48" cy="40" r="6" fill="#eab308" stroke="#92400e" strokeWidth="2" />
            <circle cx="592" cy="40" r="6" fill="#eab308" stroke="#92400e" strokeWidth="2" />
            <circle cx="48" cy="80" r="6" fill="#eab308" stroke="#92400e" strokeWidth="2" />
            <circle cx="592" cy="80" r="6" fill="#eab308" stroke="#92400e" strokeWidth="2" />

            {/* Stylized Display Title */}
            <text
              x="320"
              y="70"
              textAnchor="middle"
              fontFamily="Fredoka, system-ui, sans-serif"
              fontWeight="700"
              fontSize="38"
              fill="#d92d20"
              stroke="#ffffff"
              strokeWidth="7"
              paintOrder="stroke fill"
              letterSpacing="1"
            >
              CHOO CHOO ADVENTURES
            </text>
            {/* Subtitle Ribbon */}
            <rect
              x="126"
              y="92"
              width="388"
              height="32"
              rx="16"
              fill="#1971c2"
              stroke="#ffffff"
              strokeWidth="3"
            />
            <text
              x="320"
              y="113"
              textAnchor="middle"
              fontFamily="Nunito, system-ui, sans-serif"
              fontWeight="800"
              fontSize="16"
              fill="#ffffff"
              letterSpacing="0.4"
            >
              Build Your Track, Start Your Adventure!
            </text>
          </svg>
        </div>

        {(completedLevels > 0 || completedBridges > 0) && (
          <div className="mt-2 px-4 py-1 rounded-full bg-white/85 text-slate-700 font-bold text-sm flex items-center gap-3 shadow-sm tabular-nums">
            <span className="inline-flex items-center gap-1 text-amber-600">
              <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
              {totalStars} Stars
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>{completedLevels} / 60 Levels</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>{completedBridges} / 7 Bridges</span>
          </div>
        )}
      </div>

      {/* Center stays 100% open so the live 3D cartoon train chugging in the expanded countryside shines! */}

      {/* Bottom Menu Action Dock */}
      <div className="flex flex-col items-center gap-3 pb-2 sm:pb-4">
        {/* Primary CTAs: PLAY + BRIDGE BUILDER */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onPlay}
            className="toy-btn flex items-center justify-center gap-3 px-9 py-4 rounded-3xl bg-[#22a052] hover:bg-[#1e8e48] text-white font-display font-bold text-2xl sm:text-3xl tracking-wide shadow-[0_6px_0_#156c36,0_12px_24px_rgba(21,108,54,0.35)] border-2 border-[#7ce09b] whitespace-nowrap"
          >
            <Play className="w-7 h-7 fill-white" />
            PLAY
          </button>

          <button
            type="button"
            data-testid="menu-bridge-builder-btn"
            onClick={onBridgeBuilder}
            className="toy-btn flex items-center justify-center gap-2.5 px-7 py-4 rounded-3xl bg-[#f59f00] hover:bg-[#e67700] text-white font-display font-bold text-xl sm:text-2xl tracking-wide shadow-[0_6px_0_#b45309,0_12px_24px_rgba(180,83,9,0.32)] border-2 border-[#ffe066] whitespace-nowrap"
          >
            <Hammer className="w-6 h-6" />
            BRIDGE BUILDER
          </button>
        </div>

        {/* Secondary Navigation Row */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onLevelSelect}
            className="toy-btn flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-display font-semibold text-base sm:text-lg shadow-[0_4px_0_#1e3a8a,0_8px_16px_rgba(30,58,138,0.25)] border-2 border-[#93c5fd] whitespace-nowrap"
          >
            <Map className="w-5 h-5" />
            LEVEL SELECT
          </button>

          <button
            type="button"
            onClick={onMyTrains}
            className="toy-btn flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#ea580c] hover:bg-[#c2410c] text-white font-display font-semibold text-base sm:text-lg shadow-[0_4px_0_#9a3412,0_8px_16px_rgba(154,52,18,0.25)] border-2 border-[#fdba74] whitespace-nowrap"
          >
            <TrainFront className="w-5 h-5" />
            MY TRAINS
          </button>

          <button
            type="button"
            onClick={onMyRewards}
            className="toy-btn flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#9333ea] hover:bg-[#7e22ce] text-white font-display font-semibold text-base sm:text-lg shadow-[0_4px_0_#581c87,0_8px_16px_rgba(88,28,135,0.25)] border-2 border-[#d8b4fe] whitespace-nowrap"
          >
            <Trophy className="w-5 h-5" />
            MY REWARDS
          </button>

          <button
            type="button"
            onClick={onSettings}
            className="toy-btn flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#fff8eb] hover:bg-[#fef0d4] text-slate-800 font-display font-semibold text-base sm:text-lg shadow-[0_4px_0_#cbb48d,0_8px_16px_rgba(45,58,72,0.18)] border-2 border-[#e6d5b8] whitespace-nowrap"
          >
            <Settings className="w-5 h-5 text-slate-600" />
            SETTINGS
          </button>
        </div>

        <p className="text-xs sm:text-sm font-bold text-slate-800/80 bg-white/75 px-3.5 py-1 rounded-full">
          Drag or Tap Tracks &amp; Bridges · R Rotate · WASD Pan · Wheel Zoom · Esc Pause
        </p>
      </div>
    </div>
  );
}
