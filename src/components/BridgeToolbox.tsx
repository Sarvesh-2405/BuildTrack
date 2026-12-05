import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BellRing,
  Camera,
  CheckCircle2,
  Compass,
  Hammer,
  Home,
  Lightbulb,
  RotateCcw,
  RotateCw,
  Settings,
  Star,
  Trash2,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BRIDGE_DESIGNS,
  BRIDGE_LEVELS,
  BRIDGE_PARTS_META,
  type BridgeDesignType,
  type BridgePartType,
} from '../data/bridgeTypes';
import type { CameraMode, RotationStep } from '../data/trackTypes';
import type { BridgeBoardState, BridgeValidationResult } from '../game/BridgeManager';
import type { TrainRunPhase } from '../game/GameScene';
import { BridgePartIcon } from './BridgeIcons';

interface BridgeToolboxProps {
  bridgeState: BridgeBoardState;
  validation: BridgeValidationResult;
  totalStars: number;
  sfxEnabled: boolean;
  cameraMode: CameraMode;
  objectiveMessage: string;
  trainPhase: TrainRunPhase;
  selectedPart: BridgePartType | null;
  selectedRotation: RotationStep;
  removeMode: boolean;
  isBuildingAnim: boolean;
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
  onSelectDesign: (design: BridgeDesignType) => void;
  onSelectPart: (part: BridgePartType) => void;
  onStartDragPart: (part: BridgePartType) => void;
  onRotate: () => void;
  onToggleRemove: () => void;
  onHint: () => void;
  onReset: () => void;
  onCheckBridge: () => void;
  onBuildBridge: () => void;
  onToggleDrawbridge: () => void;
}

const SPEED_PRESETS = [
  { label: 'Cozy', value: 0.65 },
  { label: 'Normal', value: 1.0 },
  { label: 'Turbo', value: 1.55 },
];

export function BridgeToolbox({
  bridgeState,
  validation,
  totalStars,
  sfxEnabled,
  cameraMode,
  objectiveMessage,
  trainPhase,
  selectedPart,
  selectedRotation,
  removeMode,
  isBuildingAnim,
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
  onSelectDesign,
  onSelectPart,
  onStartDragPart,
  onRotate,
  onToggleRemove,
  onHint,
  onReset,
  onCheckBridge,
  onBuildBridge,
  onToggleDrawbridge,
}: BridgeToolboxProps) {
  const { level, selectedDesign, inventory, isBuilt, drawbridgeLowered } = bridgeState;
  const partOrder = Object.keys(level.inventory) as BridgePartType[];
  const isTrainRunning = trainPhase !== 'idle';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* Top Perimeter HUD Bar */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Home + Bridge Challenge Badge + Camera Explorer */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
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
            <span className="text-[11px] font-extrabold uppercase tracking-wider leading-tight text-amber-700">
              Bridge Builder · Challenge {level.order} of {BRIDGE_LEVELS.length}
            </span>
            <span className="font-display font-bold text-slate-900 text-sm sm:text-base leading-tight whitespace-nowrap">
              {level.title}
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
              {cameraMode === 'top' ? 'Top' : '3D'}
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
              title="Center Camera"
              className="toy-btn w-8 h-9 rounded-xl flex items-center justify-center text-slate-700 hover:bg-sky-50"
            >
              <Compass className="w-4 h-4 text-amber-600" />
            </button>
          </div>
        </div>

        {/* Top-Center: Objective & Validation Progress Banner */}
        <div className="hidden lg:flex flex-1 justify-center px-2">
          <div
            className={`px-4 py-2 rounded-2xl font-display font-bold text-sm sm:text-base text-center shadow-md border-2 transition-colors flex items-center gap-3 ${
              isTrainRunning || validation.readyToBuild
                ? 'bg-[#22a052] text-white border-[#8ce99a]'
                : 'storybook-card text-slate-800'
            }`}
            role="status"
            aria-live="polite"
          >
            <span>{objectiveMessage}</span>
            {!isBuilt && (
              <span className="px-2 py-0.5 rounded-xl text-xs font-extrabold bg-black/15 tabular-nums whitespace-nowrap">
                {validation.placedCount}/{validation.totalRequired}
              </span>
            )}
          </div>
        </div>

        {/* Top-Right: Toot Horn + Stars + Sound + Settings */}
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

          <div className="storybook-card rounded-2xl px-3.5 h-11 flex items-center gap-1.5 font-display font-bold text-amber-600 text-base tabular-nums">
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
            {sfxEnabled ? (
              <Volume2 className="w-5 h-5 text-emerald-600" />
            ) : (
              <VolumeX className="w-5 h-5 text-rose-500" />
            )}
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

      {/* Bridge Design Style Switcher (when multiple styles allowed, compact under top bar) */}
      {!isBuilt && level.allowedDesigns.length > 1 && (
        <div className="flex justify-center mt-2">
          <div className="pointer-events-auto storybook-card rounded-2xl px-2.5 py-1.5 flex items-center gap-1.5 shadow-sm">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 px-1.5">
              Bridge Style:
            </span>
            {level.allowedDesigns.map((d) => {
              const meta = BRIDGE_DESIGNS[d];
              const active = selectedDesign === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onSelectDesign(d)}
                  className={`toy-btn px-3 py-1 rounded-xl font-display font-bold text-xs border-2 transition-colors ${
                    active
                      ? 'text-white shadow-sm'
                      : 'bg-white text-slate-700 border-[#e2d1b3] hover:bg-amber-50'
                  }`}
                  style={
                    active
                      ? { backgroundColor: meta.accentColor, borderColor: meta.accentColor }
                      : undefined
                  }
                >
                  {meta.shortName}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Open 3D Center View */}
      <div className="flex-1" />

      {/* Bottom Interactive Bridge Builder Toolbox Dock */}
      <div className="flex justify-center pb-1">
        {isTrainRunning ? (
          <div className="pointer-events-auto storybook-panel rounded-2xl px-4 sm:px-5 py-2 flex flex-wrap items-center justify-center gap-3 font-display font-bold text-slate-800 text-sm sm:text-base">
            <span>Crossing your bridge!</span>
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
        ) : isBuilt && level.hasDrawbridge && !drawbridgeLowered ? (
          <div className="pointer-events-auto storybook-panel rounded-3xl px-5 py-3 flex flex-wrap items-center justify-center gap-4 shadow-xl">
            <span className="font-display font-bold text-slate-800 text-base sm:text-lg">
              Drawbridge built! Lower it so the train can cross:
            </span>
            <button
              type="button"
              data-testid="lower-drawbridge-btn"
              onClick={onToggleDrawbridge}
              className="toy-btn flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#ea580c] hover:bg-[#c2410c] text-white font-display font-bold text-base sm:text-lg shadow-[0_4px_0_#9a3412] border-2 border-[#fdba74] whitespace-nowrap"
            >
              <ArrowDownToLine className="w-5 h-5" />
              LOWER DRAWBRIDGE
            </button>
          </div>
        ) : isBuildingAnim ? (
          <div className="pointer-events-auto storybook-panel rounded-2xl px-6 py-2.5 flex items-center gap-3 font-display font-bold text-emerald-700 text-base sm:text-lg">
            <Hammer className="w-5 h-5 animate-bounce" />
            <span>Building your {BRIDGE_DESIGNS[selectedDesign].name}...</span>
          </div>
        ) : (
          <div
            className="pointer-events-auto storybook-panel rounded-3xl px-3 py-2.5 sm:px-4 sm:py-3 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 max-w-[96vw]"
            role="toolbar"
            aria-label="Bridge Builder Toolbox"
          >
            {/* Interactive Bridge Parts */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
              {partOrder.map((partType) => {
                const count = inventory[partType] ?? 0;
                const meta = BRIDGE_PARTS_META[partType];
                const isSelected = !removeMode && selectedPart === partType && count > 0;
                const isEmpty = count <= 0;

                return (
                  <button
                    key={partType}
                    type="button"
                    data-bridge-part={partType}
                    disabled={isEmpty}
                    onClick={() => onSelectPart(partType)}
                    onPointerDown={(e) => {
                      if (e.button === 0 && !isEmpty) {
                        onStartDragPart(partType);
                      }
                    }}
                    aria-label={`${meta.name}, ${count} left`}
                    aria-pressed={isSelected}
                    className={`toy-btn relative flex flex-col items-center justify-center min-w-[72px] sm:min-w-[82px] h-[76px] sm:h-[82px] px-2 rounded-2xl border-2 transition-colors ${
                      isEmpty
                        ? 'bg-slate-100/80 border-slate-200 opacity-50 cursor-not-allowed'
                        : isSelected
                          ? 'bg-[#fff3bf] border-[#f59f00] shadow-[0_4px_0_#d97706]'
                          : 'bg-white border-[#e2d1b3] hover:bg-[#fff9eb] shadow-[0_3px_0_#d4bfa0]'
                    }`}
                  >
                    <BridgePartIcon
                      partType={partType}
                      rotation={isSelected ? selectedRotation : 0}
                      size={40}
                    />
                    <span className="font-display font-bold text-[11px] sm:text-xs text-slate-800 leading-none mt-0.5 whitespace-nowrap">
                      {meta.shortName}
                    </span>
                    <span
                      className={`absolute -top-2 -right-2 min-w-[24px] h-6 px-1.5 rounded-full text-xs font-extrabold flex items-center justify-center border-2 border-white shadow-sm tabular-nums ${
                        isEmpty ? 'bg-slate-400 text-white' : 'bg-[#228be6] text-white'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="hidden sm:block w-0.5 h-12 bg-[#e4d5bc] rounded-full mx-0.5" aria-hidden="true" />

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={onRotate}
                title="Rotate Bridge Part (R)"
                className="toy-btn flex flex-col items-center justify-center w-[60px] h-[72px] sm:h-[78px] rounded-2xl bg-[#e7f5ff] hover:bg-[#d0ebff] border-2 border-[#74c0fc] shadow-[0_3px_0_#228be6] text-[#1864ab]"
              >
                <RotateCw className="w-5 h-5" />
                <span className="font-display font-bold text-[11px] mt-1">Rotate</span>
                <span className="text-[10px] font-extrabold opacity-75 leading-none">[R]</span>
              </button>

              <button
                type="button"
                onClick={onToggleRemove}
                aria-pressed={removeMode}
                title="Remove a Placed Part"
                className={`toy-btn flex flex-col items-center justify-center w-[60px] h-[72px] sm:h-[78px] rounded-2xl border-2 ${
                  removeMode
                    ? 'bg-[#ffe3e3] border-[#fa5252] shadow-[0_3px_0_#e03131] text-[#c92a2a]'
                    : 'bg-white hover:bg-rose-50 border-[#e2d1b3] shadow-[0_3px_0_#d4bfa0] text-slate-700'
                }`}
              >
                <Trash2 className="w-5 h-5" />
                <span className="font-display font-bold text-[11px] mt-1">Remove</span>
              </button>

              <button
                type="button"
                onClick={onHint}
                title="Show Friendly Bridge Hint"
                className="toy-btn flex flex-col items-center justify-center w-[60px] h-[72px] sm:h-[78px] rounded-2xl bg-[#fff9db] hover:bg-[#fff3bf] border-2 border-[#ffd43b] shadow-[0_3px_0_#f08c00] text-[#b45309]"
              >
                <Lightbulb className="w-5 h-5" />
                <span className="font-display font-bold text-[11px] mt-1">Hint</span>
              </button>

              <button
                type="button"
                onClick={onReset}
                title="Reset Bridge"
                className="toy-btn flex flex-col items-center justify-center w-[60px] h-[72px] sm:h-[78px] rounded-2xl bg-white hover:bg-slate-50 border-2 border-[#e2d1b3] shadow-[0_3px_0_#d4bfa0] text-slate-700"
              >
                <RotateCcw className="w-5 h-5" />
                <span className="font-display font-bold text-[11px] mt-1">Reset</span>
              </button>

              <button
                type="button"
                onClick={onCheckBridge}
                title="Check Bridge Stability"
                className="toy-btn flex flex-col items-center justify-center w-[64px] h-[72px] sm:h-[78px] rounded-2xl bg-[#f3f0ff] hover:bg-[#e5dbff] border-2 border-[#b197fc] shadow-[0_3px_0_#7950f2] text-[#5f3dc4]"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span className="font-display font-bold text-[11px] mt-1 leading-tight text-center">
                  Check
                </span>
              </button>

              {level.hasDrawbridge && isBuilt && drawbridgeLowered && (
                <button
                  type="button"
                  onClick={onToggleDrawbridge}
                  className="toy-btn flex flex-col items-center justify-center px-3 h-[72px] sm:h-[78px] rounded-2xl bg-[#fff4e6] border-2 border-[#fdba74] shadow-[0_3px_0_#ea580c] text-[#c2410c]"
                >
                  <ArrowUpFromLine className="w-5 h-5" />
                  <span className="font-display font-bold text-[11px] mt-1">Raise</span>
                </button>
              )}

              {/* Primary BUILD BRIDGE button! */}
              <button
                type="button"
                data-testid="build-bridge-btn"
                onClick={onBuildBridge}
                className={`toy-btn flex flex-col items-center justify-center px-4 sm:px-5 h-[72px] sm:h-[78px] rounded-2xl border-2 font-display font-bold whitespace-nowrap transition-all ${
                  validation.readyToBuild
                    ? 'bg-[#22a052] hover:bg-[#1e8e48] border-[#8ce99a] shadow-[0_4px_0_#156c36] text-white scale-[1.03]'
                    : 'bg-[#f59f00] hover:bg-[#e67700] border-[#ffe066] shadow-[0_4px_0_#c26500] text-white'
                }`}
              >
                <Hammer className="w-6 h-6" />
                <span className="text-xs sm:text-sm mt-1">Build Bridge</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
