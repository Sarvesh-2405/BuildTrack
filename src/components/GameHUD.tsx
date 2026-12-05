import {
  BellRing,
  Camera,
  Compass,
  Home,
  RotateCcw,
  RotateCw,
  Settings,
  Star,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  WORLD_THEMES,
  type CameraMode,
  type LevelDefinition,
  type PlaceableTrackType,
  type RotationStep,
} from '../data/trackTypes';
import type { TrainRunPhase } from '../game/GameScene';
import { TrackInventory } from './TrackInventory';

interface GameHUDProps {
  level: LevelDefinition;
  totalStars: number;
  sfxEnabled: boolean;
  cameraMode: CameraMode;
  objectiveMessage: string;
  trainPhase: TrainRunPhase;
  inventory: Record<PlaceableTrackType, number>;
  selectedTrackType: PlaceableTrackType | null;
  selectedRotation: RotationStep;
  removeMode: boolean;
  trainSpeed: number;
  onHome: () => void;
  onToggleCamera: () => void;
  onCameraZoomIn: () => void;
  onCameraZoomOut: () => void;
  onCameraRotateLeft: () => void;
  onCameraRotateRight: () => void;
  onCameraReset: () => void;
  onHonkTrain: () => void;
  onChangeTrainSpeed: (speed: number) => void;
  onToggleSound: () => void;
  onOpenSettings: () => void;
  onSelectTrack: (type: PlaceableTrackType) => void;
  onStartDrag: (type: PlaceableTrackType) => void;
  onRotate: () => void;
  onToggleRemove: () => void;
  onHint: () => void;
  onReset: () => void;
  onCheckTrack: () => void;
}

const SPEED_PRESETS = [
  { label: 'Cozy', value: 0.65 },
  { label: 'Normal', value: 1.0 },
  { label: 'Turbo', value: 1.55 },
];

export function GameHUD({
  level,
  totalStars,
  sfxEnabled,
  cameraMode,
  objectiveMessage,
  trainPhase,
  inventory,
  selectedTrackType,
  selectedRotation,
  removeMode,
  trainSpeed,
  onHome,
  onToggleCamera,
  onCameraZoomIn,
  onCameraZoomOut,
  onCameraRotateLeft,
  onCameraRotateRight,
  onCameraReset,
  onHonkTrain,
  onChangeTrainSpeed,
  onToggleSound,
  onOpenSettings,
  onSelectTrack,
  onStartDrag,
  onRotate,
  onToggleRemove,
  onHint,
  onReset,
  onCheckTrack,
}: GameHUDProps) {
  const worldMeta = WORLD_THEMES[level.world];
  const isTrainRunning = trainPhase !== 'idle';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* Top Perimeter HUD Bar */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left: Home + World & Level + Expanded Camera Explorer */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onHome();
            }}
            aria-label="Return to Main Menu"
            className="toy-btn w-11 h-11 rounded-2xl storybook-card flex items-center justify-center text-slate-700 hover:bg-amber-50"
          >
            <Home className="w-5 h-5" />
          </button>

          <div className="storybook-card rounded-2xl px-3.5 py-1.5 flex flex-col justify-center">
            <span className="text-[11px] font-extrabold uppercase tracking-wider leading-tight" style={{ color: worldMeta.accentColor }}>
              World {level.worldIndex} · {worldMeta.name}
            </span>
            <span className="font-display font-bold text-slate-900 text-sm sm:text-base leading-tight whitespace-nowrap">
              Level {level.id}: {level.title}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-1 storybook-card rounded-2xl p-1 h-11">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleCamera();
              }}
              aria-label="Switch Camera View"
              className="toy-btn flex items-center gap-1 px-2.5 h-9 rounded-xl text-slate-800 font-display font-semibold text-xs hover:bg-sky-50 whitespace-nowrap"
            >
              <Camera className="w-4 h-4 text-sky-600" />
              {cameraMode === 'top' ? 'Top' : cameraMode === 'follow' ? 'Follow' : '3D'}
            </button>
            <button
              type="button"
              onClick={onCameraZoomIn}
              aria-label="Zoom In"
              title="Zoom In"
              className="toy-btn w-8 h-9 rounded-xl flex items-center justify-center text-slate-700 hover:bg-sky-50"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onCameraZoomOut}
              aria-label="Zoom Out"
              title="Zoom Out"
              className="toy-btn w-8 h-9 rounded-xl flex items-center justify-center text-slate-700 hover:bg-sky-50"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onCameraRotateLeft}
              aria-label="Rotate Camera Left"
              title="Rotate Left"
              className="toy-btn w-8 h-9 rounded-xl flex items-center justify-center text-slate-700 hover:bg-sky-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onCameraRotateRight}
              aria-label="Rotate Camera Right"
              title="Rotate Right"
              className="toy-btn w-8 h-9 rounded-xl flex items-center justify-center text-slate-700 hover:bg-sky-50"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onCameraReset}
              aria-label="Reset Camera"
              title="Center View"
              className="toy-btn w-8 h-9 rounded-xl flex items-center justify-center text-slate-700 hover:bg-sky-50"
            >
              <Compass className="w-4 h-4 text-amber-600" />
            </button>
          </div>
        </div>

        {/* Top-Center: Objective Instruction / Completion Banner */}
        <div className="hidden lg:flex flex-1 justify-center px-2">
          <div
            className={`px-5 py-2.5 rounded-2xl font-display font-bold text-base text-center shadow-md border-2 transition-colors ${
              isTrainRunning
                ? 'bg-[#22a052] text-white border-[#8ce99a]'
                : 'storybook-card text-slate-800'
            }`}
            role="status"
            aria-live="polite"
          >
            {objectiveMessage}
          </div>
        </div>

        {/* Top-Right: Toot Horn + Star Count + Sound Toggle + Settings */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            data-testid="honk-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onHonkTrain();
            }}
            title="Toot Train Horn (H)"
            aria-label="Toot Train Horn"
            className="toy-btn h-11 px-3 rounded-2xl bg-[#ffd43b] hover:bg-[#fcc419] border-2 border-[#fff3bf] shadow-[0_3px_0_#d97706] flex items-center gap-1.5 font-display font-bold text-amber-950 text-sm whitespace-nowrap"
          >
            <BellRing className="w-4 h-4" />
            <span>Toot!</span>
          </button>

          <div
            className="storybook-card rounded-2xl px-3.5 h-11 flex items-center gap-1.5 font-display font-bold text-amber-600 text-base tabular-nums"
            aria-label={`${totalStars} total stars earned`}
          >
            <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
            <span>{totalStars}</span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleSound();
            }}
            aria-label={sfxEnabled ? 'Mute sound' : 'Unmute sound'}
            className="toy-btn w-11 h-11 rounded-2xl storybook-card flex items-center justify-center text-slate-700 hover:bg-amber-50"
          >
            {sfxEnabled ? <Volume2 className="w-5 h-5 text-emerald-600" /> : <VolumeX className="w-5 h-5 text-rose-500" />}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            aria-label="Open Settings"
            className="toy-btn w-11 h-11 rounded-2xl storybook-card flex items-center justify-center text-slate-700 hover:bg-amber-50"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Compact mobile/tablet objective bar */}
      <div className="flex lg:hidden justify-center mt-2">
        <div
          className={`px-4 py-1.5 rounded-xl font-display font-bold text-sm text-center shadow-sm border-2 ${
            isTrainRunning
              ? 'bg-[#22a052] text-white border-[#8ce99a]'
              : 'storybook-card text-slate-800'
          }`}
        >
          {objectiveMessage}
        </div>
      </div>

      {/* Unobstructed 3D Puzzle Center */}
      <div className="flex-1" />

      {/* Bottom Dock: Track Inventory OR Riding Indicator */}
      <div className="flex justify-center pb-1">
        {isTrainRunning ? (
          <div className="pointer-events-auto storybook-panel rounded-2xl px-4 sm:px-5 py-2 flex flex-wrap items-center justify-center gap-3 font-display font-bold text-slate-800 text-sm sm:text-base">
            <span>All aboard!</span>
            <div className="flex items-center gap-1 bg-white/80 rounded-xl p-1 border border-[#e2d1b3]">
              {SPEED_PRESETS.map((preset) => {
                const active = Math.abs(trainSpeed - preset.value) < 0.05;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onChangeTrainSpeed(preset.value)}
                    className={`toy-btn px-2.5 py-1 rounded-lg text-xs font-extrabold transition-colors ${
                      active
                        ? 'bg-[#228be6] text-white shadow-sm'
                        : 'text-slate-700 hover:bg-sky-50'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={onHonkTrain}
              className="toy-btn flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#ffd43b] hover:bg-[#fcc419] text-amber-950 border-2 border-[#fff3bf] shadow-[0_3px_0_#d97706] text-xs sm:text-sm"
            >
              <BellRing className="w-4 h-4" />
              Toot Horn!
            </button>
          </div>
        ) : (
          <TrackInventory
            inventory={inventory}
            selectedTrackType={selectedTrackType}
            selectedRotation={selectedRotation}
            removeMode={removeMode}
            disabled={isTrainRunning}
            onSelectTrack={onSelectTrack}
            onStartDrag={onStartDrag}
            onRotate={onRotate}
            onToggleRemove={onToggleRemove}
            onHint={onHint}
            onReset={onReset}
            onCheckTrack={onCheckTrack}
          />
        )}
      </div>
    </div>
  );
}
