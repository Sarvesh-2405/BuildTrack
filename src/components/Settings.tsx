import { useState } from 'react';
import { Maximize2, Minimize2, Music, Trash2, Volume2, X } from 'lucide-react';
import type { GraphicsQuality } from '../data/trackTypes';
import type { GameSettings } from '../hooks/useGameProgress';

interface SettingsProps {
  settings: GameSettings;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function Settings({
  settings,
  onUpdateSettings,
  onResetProgress,
  onClose,
}: SettingsProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  );

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fullscreen may be restricted inside some iframes — fail gracefully
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-900/40">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Game Settings"
        className="storybook-panel rounded-3xl w-full max-w-lg overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b-2 border-[#e8dac0] bg-[#fff8eb]">
          <h2 className="font-display font-bold text-2xl text-slate-900">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="toy-btn w-10 h-10 rounded-xl bg-white border-2 border-[#e2d1b3] flex items-center justify-center text-slate-700 hover:bg-amber-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto custom-scroll">
          {/* Audio Toggles */}
          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white border-2 border-[#ebe0ca]">
            <div className="flex items-center gap-3">
              <Music className="w-5 h-5 text-sky-600" />
              <span className="font-display font-bold text-slate-800">Background Music</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.musicEnabled}
              onClick={() => onUpdateSettings({ musicEnabled: !settings.musicEnabled })}
              className={`toy-btn px-4 py-1.5 rounded-xl font-display font-bold text-sm ${
                settings.musicEnabled
                  ? 'bg-[#22a052] text-white'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {settings.musicEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-white border-2 border-[#ebe0ca]">
            <div className="flex items-center gap-3">
              <Volume2 className="w-5 h-5 text-emerald-600" />
              <span className="font-display font-bold text-slate-800">Sound Effects</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.sfxEnabled}
              onClick={() => onUpdateSettings({ sfxEnabled: !settings.sfxEnabled })}
              className={`toy-btn px-4 py-1.5 rounded-xl font-display font-bold text-sm ${
                settings.sfxEnabled
                  ? 'bg-[#22a052] text-white'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {settings.sfxEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Graphics Quality */}
          <div className="p-3.5 rounded-2xl bg-white border-2 border-[#ebe0ca] space-y-2">
            <div className="font-display font-bold text-slate-800">Graphics Quality</div>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onUpdateSettings({ graphicsQuality: q })}
                  className={`toy-btn py-2 rounded-xl font-display font-bold text-sm capitalize ${
                    settings.graphicsQuality === q
                      ? 'bg-[#2563eb] text-white shadow-[0_3px_0_#1e3a8a]'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Camera Sensitivity */}
          <div className="p-3.5 rounded-2xl bg-white border-2 border-[#ebe0ca] space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="camera-sensitivity-slider" className="font-display font-bold text-slate-800">
                Camera Sensitivity
              </label>
              <span className="text-sm font-extrabold text-slate-600 tabular-nums">
                {Math.round(settings.cameraSensitivity * 100)}%
              </span>
            </div>
            <input
              id="camera-sensitivity-slider"
              type="range"
              min={0.5}
              max={2.0}
              step={0.1}
              value={settings.cameraSensitivity}
              onChange={(e) => onUpdateSettings({ cameraSensitivity: Number(e.target.value) })}
              className="w-full accent-[#2563eb]"
            />
          </div>

          {/* Fullscreen & Free-Play Explorer */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="toy-btn flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-white border-2 border-[#e2d1b3] hover:bg-sky-50 font-display font-bold text-slate-800 text-sm"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Mode'}
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={settings.unlockAllLevels}
              onClick={() => onUpdateSettings({ unlockAllLevels: !settings.unlockAllLevels })}
              className={`toy-btn py-2.5 px-4 rounded-2xl border-2 font-display font-bold text-sm ${
                settings.unlockAllLevels
                  ? 'bg-purple-600 border-purple-700 text-white'
                  : 'bg-white border-[#e2d1b3] text-slate-800 hover:bg-purple-50'
              }`}
            >
              {settings.unlockAllLevels ? 'All 50 Levels Open: ON' : 'Unlock All 50 Levels'}
            </button>
          </div>

          {/* Reset Progress with Confirmation */}
          <div className="pt-2 border-t border-[#e8dac0]">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="toy-btn w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 border-2 border-rose-200 text-rose-700 font-display font-bold text-sm"
              >
                <Trash2 className="w-4 h-4" />
                Reset Saved Progress
              </button>
            ) : (
              <div className="rounded-2xl bg-rose-50 border-2 border-rose-300 p-3.5 text-center space-y-2.5">
                <p className="text-sm font-bold text-rose-900">
                  Erase all stars, unlocked levels, and coins?
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="toy-btn px-4 py-1.5 rounded-xl bg-white border border-slate-300 font-display font-bold text-sm text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                    }}
                    className="toy-btn px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 font-display font-bold text-sm text-white"
                  >
                    Yes, Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
