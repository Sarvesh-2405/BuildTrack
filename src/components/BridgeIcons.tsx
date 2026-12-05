import type { BridgePartType } from '../data/bridgeTypes';
import type { RotationStep } from '../data/trackTypes';

interface BridgePartIconProps {
  partType: BridgePartType;
  rotation?: RotationStep;
  size?: number;
}

export function BridgePartIcon({ partType, rotation = 0, size = 44 }: BridgePartIconProps) {
  const rotDeg =
    partType === 'bridge_pillar' || partType === 'support_column' || partType === 'bridge_tower'
      ? 0
      : rotation;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      style={{
        transform: `rotate(${rotDeg}deg)`,
        transition: 'transform 180ms ease-out',
      }}
    >
      {partType === 'bridge_pillar' && (
        <>
          <rect x="10" y="10" width="44" height="10" rx="4" fill="#c28549" stroke="#7c4a1d" strokeWidth="2.5" />
          <rect x="16" y="20" width="10" height="34" rx="3" fill="#8d572a" stroke="#5c3616" strokeWidth="2" />
          <rect x="38" y="20" width="10" height="34" rx="3" fill="#8d572a" stroke="#5c3616" strokeWidth="2" />
          <line x1="22" y1="24" x2="42" y2="48" stroke="#c28549" strokeWidth="4" strokeLinecap="round" />
          <line x1="42" y1="24" x2="22" y2="48" stroke="#c28549" strokeWidth="4" strokeLinecap="round" />
        </>
      )}

      {partType === 'support_column' && (
        <>
          <rect x="10" y="10" width="44" height="10" rx="3" fill="#94a3b8" stroke="#475569" strokeWidth="2.5" />
          <rect x="16" y="20" width="32" height="28" rx="3" fill="#cbd5e1" stroke="#475569" strokeWidth="2.5" />
          <path d="M24 48 V34 A8 8 0 0 1 40 34 V48 Z" fill="#64748b" />
          <rect x="8" y="48" width="48" height="8" rx="3" fill="#64748b" />
        </>
      )}

      {partType === 'bridge_tower' && (
        <>
          <rect x="14" y="10" width="9" height="46" rx="3" fill="#e03131" stroke="#991b1b" strokeWidth="2" />
          <rect x="41" y="10" width="9" height="46" rx="3" fill="#e03131" stroke="#991b1b" strokeWidth="2" />
          <rect x="12" y="14" width="40" height="7" rx="2.5" fill="#e03131" stroke="#991b1b" strokeWidth="2" />
          <rect x="15" y="27" width="34" height="6" rx="2" fill="#ffd43b" stroke="#b45309" strokeWidth="1.5" />
          <circle cx="18.5" cy="9" r="4" fill="#ffd43b" stroke="#b45309" strokeWidth="1.5" />
          <circle cx="45.5" cy="9" r="4" fill="#ffd43b" stroke="#b45309" strokeWidth="1.5" />
        </>
      )}

      {partType === 'wooden_plank' && (
        <>
          <rect x="6" y="16" width="52" height="32" rx="6" fill="#d99b5e" stroke="#8d572a" strokeWidth="2.5" />
          <line x1="16" y1="16" x2="16" y2="48" stroke="#8d572a" strokeWidth="2.5" />
          <line x1="27" y1="16" x2="27" y2="48" stroke="#8d572a" strokeWidth="2.5" />
          <line x1="38" y1="16" x2="38" y2="48" stroke="#8d572a" strokeWidth="2.5" />
          <line x1="49" y1="16" x2="49" y2="48" stroke="#8d572a" strokeWidth="2.5" />
        </>
      )}

      {partType === 'stone_block' && (
        <>
          <path
            d="M6 16 H58 V48 H44 A12 12 0 0 0 20 48 H6 Z"
            fill="#94a3b8"
            stroke="#475569"
            strokeWidth="2.5"
          />
          <rect x="6" y="14" width="52" height="7" rx="2" fill="#cbd5e1" stroke="#475569" strokeWidth="2" />
          <line x1="20" y1="21" x2="20" y2="34" stroke="#64748b" strokeWidth="2" />
          <line x1="32" y1="21" x2="32" y2="31" stroke="#64748b" strokeWidth="2" />
          <line x1="44" y1="21" x2="44" y2="34" stroke="#64748b" strokeWidth="2" />
        </>
      )}

      {partType === 'metal_beam' && (
        <>
          <rect x="6" y="14" width="52" height="7" rx="2" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2" />
          <rect x="6" y="43" width="52" height="7" rx="2" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2" />
          <line x1="10" y1="43" x2="24" y2="21" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" />
          <line x1="24" y1="21" x2="38" y2="43" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" />
          <line x1="38" y1="43" x2="52" y2="21" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" />
        </>
      )}

      {partType === 'rainbow_span' && (
        <>
          <rect x="6" y="16" width="9" height="32" rx="2" fill="#ff595e" />
          <rect x="15" y="16" width="9" height="32" fill="#ff924c" />
          <rect x="24" y="16" width="9" height="32" fill="#ffca3a" />
          <rect x="33" y="16" width="9" height="32" fill="#52b788" />
          <rect x="42" y="16" width="8" height="32" fill="#3b82f6" />
          <rect x="50" y="16" width="8" height="32" rx="2" fill="#9b5de5" />
          <rect x="6" y="16" width="52" height="32" rx="5" stroke="#eab308" strokeWidth="2.5" />
        </>
      )}

      {partType === 'drawbridge_leaf' && (
        <>
          <path d="M8 44 L36 22 L43 30 L15 52 Z" fill="#ea580c" stroke="#9a3412" strokeWidth="2.5" />
          <circle cx="12" cy="46" r="5" fill="#cbd5e1" stroke="#475569" strokeWidth="2" />
          <path d="M46 16 L54 24 M54 16 L46 24" stroke="#f59f00" strokeWidth="3.5" strokeLinecap="round" />
        </>
      )}

      {partType === 'suspension_cable' && (
        <>
          <path d="M6 16 Q32 42 58 16" stroke="#eab308" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          <line x1="18" y1="26" x2="18" y2="50" stroke="#94a3b8" strokeWidth="2.5" />
          <line x1="32" y1="30" x2="32" y2="50" stroke="#94a3b8" strokeWidth="2.5" />
          <line x1="46" y1="26" x2="46" y2="50" stroke="#94a3b8" strokeWidth="2.5" />
          <line x1="6" y1="50" x2="58" y2="50" stroke="#64748b" strokeWidth="3" strokeLinecap="round" />
        </>
      )}

      {partType === 'bridge_railing' && (
        <>
          <rect x="6" y="18" width="52" height="6" rx="2.5" fill="#d97706" stroke="#92400e" strokeWidth="2" />
          <rect x="6" y="34" width="52" height="5" rx="2" fill="#f59e0b" stroke="#92400e" strokeWidth="1.5" />
          <rect x="10" y="18" width="6" height="32" rx="2" fill="#b45309" />
          <rect x="29" y="18" width="6" height="32" rx="2" fill="#b45309" />
          <rect x="48" y="18" width="6" height="32" rx="2" fill="#b45309" />
        </>
      )}

      {partType === 'bridge_rail' && (
        <>
          {[12, 24, 36, 48].map((x) => (
            <rect key={x} x={x} y="16" width="6" height="32" rx="2" fill="#b07d4f" stroke="#7c4a1d" strokeWidth="1.5" />
          ))}
          <rect x="4" y="21" width="56" height="5" rx="2" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
          <rect x="4" y="38" width="56" height="5" rx="2" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
        </>
      )}

      {partType === 'curved_bridge_deck' && (
        <>
          {/* 90-degree quarter-circle bridge deck connecting NORTH (top) to EAST (right) */}
          <path
            d="M 12 0 A 52 52 0 0 0 64 52 L 64 12 A 12 12 0 0 1 52 0 Z"
            fill="#d99b5e"
            stroke="#8d572a"
            strokeWidth="2.5"
          />
          <path d="M 16 0 A 48 48 0 0 0 64 48" stroke="#b45309" strokeWidth="4" fill="none" />
          <path d="M 48 0 A 16 16 0 0 0 64 16" stroke="#b45309" strokeWidth="4" fill="none" />
        </>
      )}

      {partType === 'curved_bridge_rail' && (
        <>
          {[14, 32, 50, 68, 82].map((deg) => {
            const rad = ((180 - deg) * Math.PI) / 180;
            const cx = 64 + Math.cos(rad) * 32;
            const cy = 0 + Math.sin(rad) * 32;
            return (
              <rect
                key={deg}
                x={cx - 14}
                y={cy - 3}
                width="28"
                height="6"
                rx="2"
                fill="#b07d4f"
                stroke="#7c4a1d"
                strokeWidth="1.4"
                transform={`rotate(${-deg} ${cx} ${cy})`}
              />
            );
          })}
          <path d="M 41 0 A 23 23 0 0 0 64 23" fill="none" stroke="#475569" strokeWidth="7" strokeLinecap="round" />
          <path d="M 41 0 A 23 23 0 0 0 64 23" fill="none" stroke="#e2e8f0" strokeWidth="4" strokeLinecap="round" />
          <path d="M 23 0 A 41 41 0 0 0 64 41" fill="none" stroke="#475569" strokeWidth="7" strokeLinecap="round" />
          <path d="M 23 0 A 41 41 0 0 0 64 41" fill="none" stroke="#e2e8f0" strokeWidth="4" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}
