import { useCallback, useEffect, useRef, useState } from 'react';
import {
  EMOTE_WHEEL_ITEMS,
  type PigeonEmoteId,
  resolveEmoteSliceFromOffset,
} from '../game/emotes';

interface EmoteWheelProps {
  activeEmote: PigeonEmoteId | null;
  onSelectEmote: (emote: PigeonEmoteId) => void;
  onClose: () => void;
  onHoverSliceChange?: (emote: PigeonEmoteId | null) => void;
}

const VIEW_SIZE = 440;
const CX = VIEW_SIZE / 2;
const CY = VIEW_SIZE / 2;
const INNER_R = 64;
const OUTER_R = 194;
const ACTIVE_OUTER_R = 208;
const HUB_R = 52;
const POINTER_R = 56;
const SLICE_COUNT = EMOTE_WHEEL_ITEMS.length;
const SLICE_RAD = (Math.PI * 2) / SLICE_COUNT;
const GAP_RAD = 0.018;

function polarToCartesian(cx: number, cy: number, r: number, angleRad: number) {
  return {
    x: cx + Math.cos(angleRad) * r,
    y: cy + Math.sin(angleRad) * r,
  };
}

function buildWedgePath(
  startAngle: number,
  endAngle: number,
  innerR: number,
  outerR: number,
): string {
  const a0 = startAngle + GAP_RAD * 0.5;
  const a1 = endAngle - GAP_RAD * 0.5;
  const pOuterStart = polarToCartesian(CX, CY, outerR, a0);
  const pOuterEnd = polarToCartesian(CX, CY, outerR, a1);
  const pInnerEnd = polarToCartesian(CX, CY, innerR, a1);
  const pInnerStart = polarToCartesian(CX, CY, innerR, a0);
  const largeArc = a1 - a0 > Math.PI ? 1 : 0;

  return [
    `M ${pOuterStart.x.toFixed(2)} ${pOuterStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${pOuterEnd.x.toFixed(2)} ${pOuterEnd.y.toFixed(2)}`,
    `L ${pInnerEnd.x.toFixed(2)} ${pInnerEnd.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${pInnerStart.x.toFixed(2)} ${pInnerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

/**
 * Detailed shaded Rock Pigeon pose artwork for each of the 7 radial wheel slices.
 * Uses smooth layered plumage gradients, emerald-violet neck shimmer, dark wing bars,
 * and coral-orange feet matching the reference Emote Wheel style.
 */
function PigeonPoseArt({ emote }: { emote: PigeonEmoteId }) {
  if (emote === 'flap') {
    return (
      <g transform="translate(-32, -32)">
        {/* Ground shadow */}
        <ellipse cx="32" cy="54" rx="13" ry="3.2" fill="rgba(10,18,30,0.34)" />
        {/* Far raised wing */}
        <path
          d="M32 30 C27 20, 17 10, 9 13 C12 20, 18 28, 26 34 Z"
          fill="url(#pigeon-wing-dark)"
          stroke="#263140"
          strokeWidth="0.9"
        />
        {/* Near raised open wing with scalloped primaries */}
        <path
          d="M34 31 C40 19, 50 7, 56 12 C56 19, 49 28, 40 35 Z"
          fill="url(#pigeon-body-grad)"
          stroke="#263140"
          strokeWidth="0.9"
        />
        <path
          d="M44 18 L54 14 M42 23 L52 20 M40 28 L49 26"
          stroke="#2e3b4e"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        {/* Tail */}
        <path d="M24 41 L14 48 L22 49 L30 43 Z" fill="#3b4859" />
        {/* Legs */}
        <path
          d="M29 44 L27 52 M35 44 L37 52 M24 52 L30 52 M34 52 L40 52"
          stroke="#e45c42"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {/* Body */}
        <ellipse cx="32" cy="37" rx="11.5" ry="9.5" fill="url(#pigeon-body-grad)" />
        {/* Iridescent neck */}
        <path d="M34 25 C39 26, 41 31, 38 35 C34 34, 31 30, 34 25 Z" fill="url(#pigeon-neck-grad)" />
        {/* Head */}
        <circle cx="38" cy="23" r="5.2" fill="#8b9bae" />
        <polygon points="42.5,22 48,23.8 42.5,25" fill="#2c3440" />
        <ellipse cx="42.4" cy="22.8" rx="1.2" ry="0.8" fill="#e2e8f0" />
        <circle cx="39.6" cy="22.2" r="1.2" fill="#f59e0b" />
        <circle cx="39.8" cy="22.2" r="0.6" fill="#0f172a" />
      </g>
    );
  }

  if (emote === 'dance') {
    return (
      <g transform="translate(-32, -30)">
        <ellipse cx="32" cy="52" rx="16" ry="3.6" fill="rgba(10,18,30,0.34)" />
        {/* Stepped jaunty coral legs */}
        <path
          d="M26 42 L22 50 M19 50 L25 50 M35 42 L38 51 M35 51 L42 51"
          stroke="#e45c42"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        {/* Tilted plump tail */}
        <path d="M18 35 L7 40 L11 44 L22 41 Z" fill="#3a4758" />
        {/* Puffed tilted dance body */}
        <path
          d="M15 35 C17 24, 32 19, 44 25 C50 29, 49 41, 38 43 C27 45, 14 42, 15 35 Z"
          fill="url(#pigeon-body-grad)"
          stroke="#313f52"
          strokeWidth="0.9"
        />
        {/* Layered wing bars */}
        <path d="M21 31 C28 29, 36 30, 41 34" stroke="#2d3847" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M19 36 C26 35, 34 36, 39 39" stroke="#2d3847" strokeWidth="2" fill="none" strokeLinecap="round" />
        {/* Iridescent bowed neck */}
        <path d="M39 24 C45 24, 50 28, 47 34 C42 35, 37 31, 39 24 Z" fill="url(#pigeon-neck-grad)" />
        {/* Bowed head tucked down for dance strut */}
        <circle cx="47.5" cy="28.5" r="5.5" fill="#8b9bae" />
        <polygon points="49.5,32 52.5,36 46.5,34" fill="#2c3440" />
        <circle cx="49" cy="29" r="1.2" fill="#f59e0b" />
        <circle cx="49.2" cy="29" r="0.55" fill="#0f172a" />
      </g>
    );
  }

  if (emote === 'puff_up') {
    return (
      <g transform="translate(-32, -30)">
        <ellipse cx="32" cy="52" rx="15" ry="3.5" fill="rgba(10,18,30,0.34)" />
        {/* Legs */}
        <path
          d="M27 44 L25 51 M22 51 L29 51 M36 44 L38 51 M35 51 L42 51"
          stroke="#e45c42"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        {/* Tail */}
        <path d="M18 39 L8 45 L14 47 L23 43 Z" fill="#3a4758" />
        {/* Extra-puffed chest & rounded body */}
        <path
          d="M15 38 C16 25, 29 19, 42 22 C50 25, 51 39, 41 44 C30 47, 15 44, 15 38 Z"
          fill="url(#pigeon-body-grad)"
          stroke="#313f52"
          strokeWidth="0.9"
        />
        {/* Wing bars */}
        <path d="M20 33 C27 31, 33 32, 38 35" stroke="#2d3847" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M18 38 C25 37, 32 37, 36 40" stroke="#2d3847" strokeWidth="2" fill="none" strokeLinecap="round" />
        {/* Swollen iridescent crop */}
        <path d="M35 20 C44 21, 49 28, 45 36 C39 36, 33 29, 35 20 Z" fill="url(#pigeon-neck-grad)" />
        {/* Proud upright head */}
        <circle cx="42" cy="17.5" r="5.4" fill="#8b9bae" />
        <polygon points="46.8,16.8 52.5,18.4 46.8,19.8" fill="#2c3440" />
        <ellipse cx="46.5" cy="17.5" rx="1.2" ry="0.8" fill="#e2e8f0" />
        <circle cx="43.8" cy="16.8" r="1.2" fill="#f59e0b" />
        <circle cx="44" cy="16.8" r="0.6" fill="#0f172a" />
      </g>
    );
  }

  if (emote === 'preen') {
    return (
      <g transform="translate(-32, -30)">
        <ellipse cx="32" cy="52" rx="15" ry="3.5" fill="rgba(10,18,30,0.34)" />
        <path
          d="M27 43 L25 51 M22 51 L29 51 M36 43 L38 51 M35 51 L42 51"
          stroke="#e45c42"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path d="M17 39 L7 45 L13 47 L23 43 Z" fill="#3a4758" />
        {/* Contoured body */}
        <path
          d="M15 37 C17 26, 30 22, 43 26 C49 30, 48 41, 38 44 C27 46, 15 43, 15 37 Z"
          fill="url(#pigeon-body-grad)"
          stroke="#313f52"
          strokeWidth="0.9"
        />
        {/* Wing slightly lifted for preening */}
        <path d="M21 31 C28 29, 36 30, 40 35" stroke="#2d3847" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M19 36 C26 35, 34 36, 38 39" stroke="#2d3847" strokeWidth="2" fill="none" strokeLinecap="round" />
        {/* Curved neck reaching back to shoulder */}
        <path d="M36 22 C43 21, 48 26, 44 33 C39 33, 35 28, 36 22 Z" fill="url(#pigeon-neck-grad)" />
        {/* Head turned back nibbling wing */}
        <circle cx="40.5" cy="20" r="5.3" fill="#8b9bae" />
        <polygon points="36.2,21.5 31.2,25.5 37.2,24.2" fill="#2c3440" />
        <circle cx="38.8" cy="19.5" r="1.2" fill="#f59e0b" />
        <circle cx="38.6" cy="19.5" r="0.55" fill="#0f172a" />
      </g>
    );
  }

  if (emote === 'coo') {
    return (
      <g transform="translate(-32, -30)">
        <ellipse cx="32" cy="52" rx="15" ry="3.5" fill="rgba(10,18,30,0.34)" />
        <path
          d="M27 43 L25 51 M22 51 L29 51 M36 43 L38 51 M35 51 L42 51"
          stroke="#e45c42"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path d="M17 38 L8 44 L13 46 L23 42 Z" fill="#3a4758" />
        {/* Forward-leaning cooing body */}
        <path
          d="M15 37 C17 26, 31 22, 44 26 C49 30, 48 41, 38 43 C27 45, 15 43, 15 37 Z"
          fill="url(#pigeon-body-grad)"
          stroke="#313f52"
          strokeWidth="0.9"
        />
        <path d="M21 32 C28 30, 35 31, 40 35" stroke="#2d3847" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M19 37 C26 36, 33 37, 38 40" stroke="#2d3847" strokeWidth="2" fill="none" strokeLinecap="round" />
        {/* Inflated singing throat */}
        <path d="M38 22 C46 23, 51 29, 46 35 C41 35, 36 30, 38 22 Z" fill="url(#pigeon-neck-grad)" />
        <circle cx="45" cy="20.5" r="5.2" fill="#8b9bae" />
        <polygon points="49.5,19.6 55.2,21.2 49.5,22.8" fill="#2c3440" />
        <circle cx="46.8" cy="19.8" r="1.2" fill="#f59e0b" />
        <circle cx="47" cy="19.8" r="0.55" fill="#0f172a" />
        {/* Subtle sound-wave arcs */}
        <path d="M55 16 C57.5 18.5, 57.5 22.5, 55 25" fill="none" stroke="#93c5fd" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
      </g>
    );
  }

  if (emote === 'shake') {
    return (
      <g transform="translate(-32, -30)">
        <ellipse cx="32" cy="52" rx="15" ry="3.5" fill="rgba(10,18,30,0.34)" />
        <path
          d="M27 43 L25 51 M22 51 L29 51 M36 43 L38 51 M35 51 L42 51"
          stroke="#e45c42"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path d="M17 38 L7 43 L12 46 L23 42 Z" fill="#3a4758" />
        {/* Ruffled wider body */}
        <path
          d="M14 36 C16 24, 30 20, 44 25 C50 30, 49 41, 38 44 C26 46, 14 43, 14 36 Z"
          fill="url(#pigeon-body-grad)"
          stroke="#313f52"
          strokeWidth="0.9"
        />
        <path d="M20 31 C27 29, 36 30, 41 34" stroke="#2d3847" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M18 36 C25 35, 34 36, 39 39" stroke="#2d3847" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M36 22 C43 22, 48 27, 45 33 C40 34, 35 29, 36 22 Z" fill="url(#pigeon-neck-grad)" />
        <circle cx="43.5" cy="20" r="5.3" fill="#8b9bae" />
        <polygon points="48.2,19.4 53.5,21 48.2,22.4" fill="#2c3440" />
        <circle cx="45.2" cy="19.3" r="1.2" fill="#f59e0b" />
        <circle cx="45.4" cy="19.3" r="0.55" fill="#0f172a" />
        {/* Motion shake lines & tiny loose feather */}
        <path d="M13 24 C10 28, 10 32, 13 36" fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
        <path d="M51 25 C54 29, 54 33, 51 37" fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
        <path d="M22 16 Q25 13 28 16 Q25 18 22 16 Z" fill="#e2e8f0" opacity="0.9" />
      </g>
    );
  }

  // 'scratch'
  return (
    <g transform="translate(-32, -30)">
      <ellipse cx="32" cy="52" rx="15" ry="3.5" fill="rgba(10,18,30,0.34)" />
      {/* Standing foot */}
      <path
        d="M27 43 L25 51 M22 51 L29 51"
        stroke="#e45c42"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path d="M17 38 L7 44 L13 46 L23 42 Z" fill="#3a4758" />
      <path
        d="M15 37 C17 26, 31 22, 43 26 C49 30, 48 41, 38 43 C27 45, 15 43, 15 37 Z"
        fill="url(#pigeon-body-grad)"
        stroke="#313f52"
        strokeWidth="0.9"
      />
      <path d="M21 32 C28 30, 35 31, 40 35" stroke="#2d3847" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M19 37 C26 36, 33 37, 38 40" stroke="#2d3847" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M36 22 C43 22, 47 28, 44 34 C39 34, 35 29, 36 22 Z" fill="url(#pigeon-neck-grad)" />
      {/* Head tilted down toward raised scratching foot */}
      <circle cx="43.5" cy="23.5" r="5.2" fill="#8b9bae" />
      <polygon points="48,23.5 53,25.6 47.6,26.2" fill="#2c3440" />
      <circle cx="45.2" cy="22.8" r="1.2" fill="#f59e0b" />
      <circle cx="45.4" cy="22.8" r="0.55" fill="#0f172a" />
      {/* Raised coral foot scratching cheek */}
      <path
        d="M36 42 L41 33 L43 29 M41 30 L45 28"
        stroke="#ef6448"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

export function EmoteWheel({
  activeEmote,
  onSelectEmote,
  onClose,
  onHoverSliceChange,
}: EmoteWheelProps) {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const initialIndex = activeEmote
    ? EMOTE_WHEEL_ITEMS.findIndex((item) => item.id === activeEmote)
    : 6; // Default highlight 'Dance' like reference until pointer moves
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(
    initialIndex >= 0 ? initialIndex : 6,
  );

  const updateHovered = useCallback(
    (idx: number | null) => {
      setHoveredIdx(idx);
      onHoverSliceChange?.(idx !== null ? EMOTE_WHEEL_ITEMS[idx].id : null);
    },
    [onHoverSliceChange],
  );

  // Sync initial highlighted slice so hold-F + release-F works cleanly
  useEffect(() => {
    onHoverSliceChange?.(hoveredIdx !== null ? EMOTE_WHEEL_ITEMS[hoveredIdx].id : null);
  }, [hoveredIdx, onHoverSliceChange]);

  // Track pointer anywhere on screen relative to wheel center for crisp radial aiming
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const rect = wheelRef.current?.getBoundingClientRect();
      if (!rect) return;
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const deadzone = rect.width * 0.14;
      const idx = resolveEmoteSliceFromOffset(e.clientX - cx, e.clientY - cy, deadzone);
      if (idx !== null) {
        updateHovered(idx);
      }
    };
    window.addEventListener('pointermove', onPointerMove);
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [updateHovered]);

  const pointerAngleRad =
    hoveredIdx !== null ? -Math.PI * 0.5 + hoveredIdx * SLICE_RAD : -Math.PI * 0.5;
  const pointerTip = polarToCartesian(CX, CY, POINTER_R + 5, pointerAngleRad);
  const pointerLeft = polarToCartesian(CX, CY, POINTER_R - 8, pointerAngleRad - 0.15);
  const pointerRight = polarToCartesian(CX, CY, POINTER_R - 8, pointerAngleRad + 0.15);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center select-none"
      data-testid="emote-wheel-overlay"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={wheelRef}
        className="relative w-[360px] h-[360px] sm:w-[410px] sm:h-[410px] [@media(max-height:480px)]:w-[266px] [@media(max-height:480px)]:h-[266px] pointer-events-auto"
        role="menu"
        aria-label="Pigeon Emote Wheel"
        data-testid="emote-wheel"
      >
        <svg
          viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}
          className="w-full h-full overflow-visible drop-shadow-[0_14px_34px_rgba(8,14,24,0.58)]"
        >
          <defs>
            <radialGradient id="emote-slice-idle" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#2c4164" stopOpacity="0.9" />
              <stop offset="65%" stopColor="#3b5276" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#465e83" stopOpacity="0.86" />
            </radialGradient>
            <radialGradient id="emote-slice-active" cx="50%" cy="50%" r="60%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.97" />
              <stop offset="100%" stopColor="#e5edf7" stopOpacity="0.95" />
            </radialGradient>
            <radialGradient id="emote-hub-bg" cx="45%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#355280" stopOpacity="0.97" />
              <stop offset="100%" stopColor="#1e3152" stopOpacity="0.98" />
            </radialGradient>
            <linearGradient id="pigeon-body-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#dbe3ec" />
              <stop offset="48%" stopColor="#a7b5c6" />
              <stop offset="100%" stopColor="#65758a" />
            </linearGradient>
            <linearGradient id="pigeon-wing-dark" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#7a8b9f" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
            <linearGradient id="pigeon-neck-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3b8878" />
              <stop offset="55%" stopColor="#4f7c86" />
              <stop offset="100%" stopColor="#755586" />
            </linearGradient>
          </defs>

          {/* Outer subtle frame ring behind slices */}
          <circle
            cx={CX}
            cy={CY}
            r={OUTER_R + 2}
            fill="none"
            stroke="rgba(16, 26, 42, 0.42)"
            strokeWidth="3"
          />

          {/* 7 Radial Emote Wedges */}
          {EMOTE_WHEEL_ITEMS.map((item, idx) => {
            const centerAngle = -Math.PI * 0.5 + idx * SLICE_RAD;
            const startAngle = centerAngle - SLICE_RAD * 0.5;
            const endAngle = centerAngle + SLICE_RAD * 0.5;
            const isHighlighted = hoveredIdx === idx;
            const outerR = isHighlighted ? ACTIVE_OUTER_R : OUTER_R;
            const innerR = isHighlighted ? INNER_R - 3 : INNER_R;
            const pathD = buildWedgePath(startAngle, endAngle, innerR, outerR);

            // Place pigeon icon + label cleanly inside the wedge
            const contentR = isHighlighted ? 140 : 132;
            const iconPos = polarToCartesian(CX, CY, contentR - 5, centerAngle);
            const labelPos = {
              x: iconPos.x,
              y: iconPos.y + 34,
            };

            return (
              <g
                key={item.id}
                role="menuitem"
                aria-label={item.label}
                data-emote-slice={item.id}
                data-active={isHighlighted}
                className="cursor-pointer transition-transform duration-100"
                onPointerEnter={() => updateHovered(idx)}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectEmote(item.id);
                }}
              >
                <path
                  d={pathD}
                  fill={isHighlighted ? 'url(#emote-slice-active)' : 'url(#emote-slice-idle)'}
                  stroke={isHighlighted ? '#e2e8f0' : '#18263b'}
                  strokeWidth={isHighlighted ? 2.6 : 2.2}
                />

                {/* Subtle outer rim highlight */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={
                    isHighlighted
                      ? 'rgba(30, 67, 125, 0.25)'
                      : 'rgba(191, 214, 245, 0.22)'
                  }
                  strokeWidth="1.2"
                />

                {/* Shaded Pigeon Pose Artwork */}
                <g transform={`translate(${iconPos.x.toFixed(1)}, ${(iconPos.y - 8).toFixed(1)}) scale(${isHighlighted ? '1.14' : '1.04'})`}>
                  <PigeonPoseArt emote={item.id} />
                </g>

                {/* Crisp Emote Label */}
                <text
                  x={labelPos.x.toFixed(1)}
                  y={labelPos.y.toFixed(1)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={isHighlighted ? '#214887' : '#f8fafc'}
                  style={{
                    fontFamily: 'Inter, system-ui, sans-serif',
                    fontWeight: 700,
                    fontSize: '15.5px',
                    letterSpacing: '0.01em',
                    textShadow: isHighlighted
                      ? 'none'
                      : '0 1px 3px rgba(10, 18, 30, 0.85)',
                    pointerEvents: 'none',
                  }}
                >
                  {item.label}
                </text>
              </g>
            );
          })}

          {/* Center Dark Collar Ring */}
          <circle
            cx={CX}
            cy={CY}
            r={INNER_R - 2}
            fill="rgba(22, 34, 54, 0.94)"
            stroke="rgba(160, 182, 212, 0.55)"
            strokeWidth="2.5"
          />

          {/* Orbiting Crisp White Selection Pointer Triangle */}
          {hoveredIdx !== null && (
            <polygon
              points={`${pointerTip.x.toFixed(1)},${pointerTip.y.toFixed(1)} ${pointerLeft.x.toFixed(1)},${pointerLeft.y.toFixed(1)} ${pointerRight.x.toFixed(1)},${pointerRight.y.toFixed(1)}`}
              fill="#f8fafc"
              stroke="#1b2a44"
              strokeWidth="1.2"
            />
          )}

          {/* Center Navy Hub Button with [F] Keycap (click to cancel/close) */}
          <g
            className="cursor-pointer"
            role="button"
            aria-label="Close Emote Wheel"
            data-testid="emote-wheel-close"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
          >
            <circle
              cx={CX}
              cy={CY}
              r={HUB_R - 3}
              fill="url(#emote-hub-bg)"
              stroke="rgba(148, 175, 210, 0.42)"
              strokeWidth="2"
            />
            {/* Keycap shadow */}
            <rect
              x={CX - 15}
              y={CY - 13}
              width="30"
              height="30"
              rx="6"
              fill="rgba(10, 18, 32, 0.6)"
            />
            {/* Crisp white [F] keycap */}
            <rect
              x={CX - 15}
              y={CY - 16}
              width="30"
              height="30"
              rx="6"
              fill="#f1f5f9"
              stroke="#cbd5e1"
              strokeWidth="1.2"
            />
            <text
              x={CX}
              y={CY - 1}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#1e3a66"
              style={{
                fontFamily: 'Inter, system-ui, sans-serif',
                fontWeight: 800,
                fontSize: '18px',
                pointerEvents: 'none',
              }}
            >
              F
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}
