import type { PlaceableTrackType, RotationStep } from '../data/trackTypes';

interface TrackIconProps {
  type: PlaceableTrackType;
  rotation?: RotationStep;
  size?: number;
}

/**
 * Custom inline SVG track icons whose silhouette & colors match the 3D toy tracks 1-to-1,
 * rotating smoothly with `rotation` so children see the exact orientation before placing!
 */
export function TrackPieceIcon({ type, rotation = 0, size = 48 }: TrackIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      className="transition-transform duration-150 ease-out"
      style={{ transform: `rotate(${rotation}deg)` }}
    >
      {type === 'straight' && (
        <g>
          {/* Wooden sleepers */}
          {[8, 19, 30, 41, 52].map((x) => (
            <rect
              key={x}
              x={x}
              y="14"
              width="6"
              height="36"
              rx="2.5"
              fill="#a86d3b"
              stroke="#6b4222"
              strokeWidth="1.5"
            />
          ))}
          {/* Dual metallic rails */}
          <rect x="2" y="21" width="60" height="5" rx="2" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
          <rect x="2" y="38" width="60" height="5" rx="2" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
        </g>
      )}

      {type === 'curve' && (
        <g>
          {/* Base curve connectors: NORTH (top) + EAST (right) centered at top-right corner (64, 0) */}
          {/* Wooden radial sleepers */}
          {[14, 32, 50, 68, 82].map((deg) => {
            const rad = ((180 - deg) * Math.PI) / 180;
            const cx = 64 + Math.cos(rad) * 32;
            const cy = 0 + Math.sin(rad) * 32;
            return (
              <rect
                key={deg}
                x={cx - 15}
                y={cy - 3}
                width="30"
                height="6"
                rx="2.5"
                fill="#a86d3b"
                stroke="#6b4222"
                strokeWidth="1.5"
                transform={`rotate(${-deg} ${cx} ${cy})`}
              />
            );
          })}
          {/* Inner & outer metallic quarter-circle rails */}
          <path
            d="M 41 0 A 23 23 0 0 0 64 23"
            fill="none"
            stroke="#475569"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M 41 0 A 23 23 0 0 0 64 23"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M 23 0 A 41 41 0 0 0 64 41"
            fill="none"
            stroke="#475569"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M 23 0 A 41 41 0 0 0 64 41"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        </g>
      )}

      {type === 'bridge' && (
        <g>
          {/* Sparkling water underneath */}
          <rect x="6" y="4" width="52" height="56" rx="6" fill="#38bdf8" opacity="0.35" />
          {/* Timber deck */}
          <rect x="2" y="13" width="60" height="38" rx="4" fill="#b98350" stroke="#784b26" strokeWidth="1.5" />
          {/* Steel rails */}
          <rect x="2" y="22" width="60" height="4.5" rx="2" fill="#e2e8f0" stroke="#475569" strokeWidth="1.3" />
          <rect x="2" y="37.5" width="60" height="4.5" rx="2" fill="#e2e8f0" stroke="#475569" strokeWidth="1.3" />
          {/* Iconic red truss rails */}
          <rect x="3" y="10" width="58" height="7" rx="3" fill="#e03131" stroke="#991b1b" strokeWidth="1.5" />
          <rect x="3" y="47" width="58" height="7" rx="3" fill="#e03131" stroke="#991b1b" strokeWidth="1.5" />
        </g>
      )}

      {type === 'tunnel' && (
        <g>
          {/* Steel rails entering and leaving */}
          <rect x="2" y="22" width="60" height="4.5" rx="2" fill="#cbd5e1" stroke="#475569" strokeWidth="1.3" />
          <rect x="2" y="37.5" width="60" height="4.5" rx="2" fill="#cbd5e1" stroke="#475569" strokeWidth="1.3" />
          {/* Stone tunnel hood */}
          <rect x="13" y="10" width="38" height="44" rx="10" fill="#7c8798" stroke="#3f4a5a" strokeWidth="2" />
          {/* Snow mountain ridge accent */}
          <polygon points="32,14 45,38 19,38" fill="#5c6675" />
          <polygon points="32,14 38,26 26,26" fill="#f8fafc" />
          {/* Stone portal rims */}
          <rect x="10" y="14" width="6" height="36" rx="2.5" fill="#94a3b8" stroke="#3f4a5a" strokeWidth="1.5" />
          <rect x="48" y="14" width="6" height="36" rx="2.5" fill="#94a3b8" stroke="#3f4a5a" strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
}
