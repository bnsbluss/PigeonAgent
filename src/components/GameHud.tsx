import { useEffect, useState } from 'react';
import { getEmoteDefinition } from '../game/emotes';
import type { MultiplayerRoundIntermission } from '../game/multiplayerTypes';
import { formatMatchTimer } from '../game/rules';
import type { EquipSlot, HudSnapshot, WeaponId } from '../game/types';
import { WEAPON_ORDER, WEAPON_SPECS, isWeaponSlot } from '../game/weapons';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  showTouchControls: boolean;
  mouseLockEnabled?: boolean;
  emoteWheelOpen?: boolean;
  roundIntermission?: MultiplayerRoundIntermission | null;
  onSelectEquip: (slot: EquipSlot) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
  onToggleEmoteWheel?: () => void;
  onRequestPointerLock?: () => void;
  onSkipDeathCam?: () => void;
  onCycleGhostFocus?: () => void;
  onGhostVerticalChange?: (dir: -1 | 0 | 1) => void;
  onLeaveMultiplayer?: () => void;
}

function WeaponIcon({ weapon }: { weapon: WeaponId }) {
  if (weapon === 'sniper') {
    return (
      <svg viewBox="0 0 36 16" className="w-7 h-3.5 sm:w-8 sm:h-4 text-white" fill="currentColor">
        <rect x="2" y="7" width="8" height="3.2" rx="1" />
        <rect x="9" y="6" width="12" height="3.5" rx="0.8" />
        <rect x="20" y="6.6" width="14" height="1.8" rx="0.6" />
        <rect x="12" y="3" width="9" height="2.2" rx="1" />
        <rect x="15" y="9.4" width="2.4" height="4" rx="0.5" />
      </svg>
    );
  }
  if (weapon === 'ak47') {
    return (
      <svg viewBox="0 0 36 16" className="w-7 h-3.5 sm:w-8 sm:h-4 text-white" fill="currentColor">
        <path d="M2 7.2l6-1.2v4.4l-6 1.2z" />
        <rect x="8" y="5.5" width="15" height="3.6" rx="0.8" />
        <rect x="22" y="6.2" width="12" height="1.9" rx="0.6" />
        <path d="M16 9h3.2l1.6 5.5-2.8.6z" />
        <rect x="11" y="9" width="2.4" height="3.8" rx="0.5" />
      </svg>
    );
  }
  if (weapon === 'mp7') {
    return (
      <svg viewBox="0 0 36 16" className="w-7 h-3.5 sm:w-8 sm:h-4 text-white" fill="currentColor">
        <rect x="5" y="4.8" width="18" height="4.2" rx="1" />
        <rect x="23" y="5.8" width="8" height="2" rx="0.6" />
        <rect x="11" y="9" width="3.2" height="5.5" rx="0.6" />
        <rect x="19" y="9" width="2.3" height="3.8" rx="0.5" />
      </svg>
    );
  }
  if (weapon === 'uzi') {
    return (
      <svg viewBox="0 0 36 16" className="w-7 h-3.5 sm:w-8 sm:h-4 text-white" fill="currentColor">
        <rect x="8" y="4.5" width="14" height="4.6" rx="0.9" />
        <rect x="22" y="5.6" width="6" height="2.1" rx="0.5" />
        <rect x="13.5" y="9" width="3.2" height="6" rx="0.6" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5 text-white" fill="currentColor">
      <circle cx="12" cy="14" r="6.5" />
      <rect x="10" y="5.2" width="4" height="2.8" rx="0.8" />
      <path d="M14 5.5c2-1.8 3.8-1.5 4.6-.5" fill="none" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />
      <circle cx="19" cy="5.5" r="1.5" fill="#ef4444" />
    </svg>
  );
}

export function GameHud({
  hud,
  muted,
  showTouchControls,
  mouseLockEnabled = false,
  emoteWheelOpen = false,
  roundIntermission = null,
  onSelectEquip,
  onTogglePause,
  onToggleMute,
  onToggleTouchControls,
  onToggleEmoteWheel,
  onRequestPointerLock,
  onSkipDeathCam,
  onCycleGhostFocus,
  onGhostVerticalChange,
  onLeaveMultiplayer,
}: GameHudProps) {
  // Delayed trailing ghost bar for player HP damage readability
  const [ghostHp, setGhostHp] = useState(hud.hp);

  useEffect(() => {
    if (hud.hp >= ghostHp) {
      setGhostHp(hud.hp);
      return;
    }
    const timer = window.setTimeout(() => {
      setGhostHp(hud.hp);
    }, 360);
    return () => window.clearTimeout(timer);
  }, [hud.hp, ghostHp]);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (ghostHp / hud.maxHp) * 100));
  const staminaPct = Math.max(0, Math.min(100, (hud.stamina / hud.maxStamina) * 100));
  const hpColor =
    hpPct > 55 ? '#58c964' : hpPct > 28 ? '#eab308' : '#ef4444';

  const isSniperScope = hud.zoomed && hud.equip === 'sniper';
  const holdingWeapon = isWeaponSlot(hud.equip);
  const activeSpec = WEAPON_SPECS[hud.activeWeapon];
  const inDeathCam = Boolean(hud.deathCam);
  const inGhostMode = hud.spectatingGhost && !inDeathCam;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Ethereal Spectral Vignette when Floating as a Ghost Bird */}
      {inGhostMode && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 50%, rgba(56, 189, 248, 0) 56%, rgba(14, 116, 144, 0.34) 100%)',
          }}
        />
      )}

      {/* 3D-Projected Real Active Player Identity Markers in Ghost Spectator Mode! */}
      {inGhostMode &&
        hud.ghostMarkers.map((m) => {
          const hpRatio = Math.max(0, Math.min(100, (m.hp / Math.max(1, m.maxHp)) * 100));
          return (
            <div
              key={m.id}
              data-ghost-marker={m.id}
              className="fixed -translate-x-1/2 -translate-y-full pointer-events-none select-none flex flex-col items-center"
              style={{
                left: `${(m.screenX * 100).toFixed(2)}%`,
                top: `${(m.screenY * 100).toFixed(2)}%`,
              }}
            >
              <div
                className="px-2 py-1 rounded-lg backdrop-blur-sm shadow-lg flex flex-col items-center min-w-[96px]"
                style={{
                  backgroundColor: m.isBot
                    ? 'rgba(52, 34, 12, 0.84)'
                    : 'rgba(6, 46, 38, 0.88)',
                  border: m.isBot
                    ? '1px solid rgba(251, 191, 36, 0.7)'
                    : '1.5px solid rgba(52, 211, 153, 0.9)',
                }}
              >
                <div className="flex items-center gap-1 text-[10px] font-extrabold tracking-wide text-white leading-none whitespace-nowrap">
                  <span className={m.isBot ? 'text-amber-300' : 'text-emerald-300'}>
                    {m.isBot ? '◆' : '★'}
                  </span>
                  <span>{m.name}</span>
                </div>
                <div className="w-full h-1 rounded-full bg-slate-900/90 overflow-hidden mt-1">
                  <div
                    className="h-full"
                    style={{
                      width: `${hpRatio}%`,
                      backgroundColor: m.isBot ? '#fbbf24' : '#34d399',
                    }}
                  />
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 text-[9px] font-mono-num text-slate-200/90 leading-none whitespace-nowrap">
                  <span className="font-bold">{m.statusLabel}</span>
                  <span>·</span>
                  <span>{m.weaponLabel}</span>
                  <span>·</span>
                  <span>{m.distanceMeters}m</span>
                </div>
              </div>
              <div
                className="w-0 h-0 border-l-[5px] border-r-[5px] border-t-[6px] border-l-transparent border-r-transparent"
                style={{
                  borderTopColor: m.isBot ? 'rgba(251, 191, 36, 0.85)' : 'rgba(52, 211, 153, 0.95)',
                }}
              />
            </div>
          );
        })}
      {/* Sniper Crosshair Scope vs Twin-Circle Binoculars Optical Mask */}
      {hud.zoomed && isSniperScope && (
        <div
          className="fixed inset-0 pointer-events-none"
          data-testid="sniper-scope-overlay"
        >
          <svg
            viewBox="0 0 1440 900"
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full block"
            aria-hidden="true"
          >
            <defs>
              <mask id="sniper-mask">
                <rect width="1440" height="900" fill="white" />
                <circle cx="720" cy="450" r="370" fill="black" />
              </mask>
            </defs>
            <rect
              width="1440"
              height="900"
              fill="rgba(5, 8, 12, 0.96)"
              mask="url(#sniper-mask)"
            />
            <circle
              cx="720"
              cy="450"
              r="370"
              fill="none"
              stroke="rgba(226, 232, 240, 0.35)"
              strokeWidth="2.5"
            />
            {/* Mil-dot Sniper Crosshair */}
            <g stroke="rgba(248, 250, 252, 0.8)" strokeWidth="1.4">
              <line x1="350" y1="450" x2="1090" y2="450" />
              <line x1="720" y1="80" x2="720" y2="820" />
              {[490, 560, 630, 810, 880, 950].map((x) => (
                <line key={`hx-${x}`} x1={x} y1="442" x2={x} y2="458" />
              ))}
              {[220, 290, 360, 540, 610, 680].map((y) => (
                <line key={`vy-${y}`} x1="712" y1={y} x2="728" y2={y} />
              ))}
            </g>
            <circle cx="720" cy="450" r="3" fill="#ef4444" />
          </svg>
          <div className="fixed top-16 left-1/2 -translate-x-1/2 text-xs font-mono-num tracking-widest text-amber-200/90 hud-text-stroke">
            5.5× SNIPER OPTIC
          </div>
        </div>
      )}

      {hud.zoomed && !isSniperScope && (
        <div
          className="fixed inset-0 pointer-events-none"
          data-testid="binoculars-overlay"
        >
          <svg
            viewBox="0 0 1440 900"
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full block"
            aria-hidden="true"
          >
            <defs>
              <mask id="bino-mask">
                <rect width="1440" height="900" fill="white" />
                <circle cx="485" cy="450" r="395" fill="black" />
                <circle cx="955" cy="450" r="395" fill="black" />
              </mask>
            </defs>
            <rect
              width="1440"
              height="900"
              fill="rgba(6, 9, 14, 0.96)"
              mask="url(#bino-mask)"
            />
            <g stroke="rgba(226, 232, 240, 0.35)" strokeWidth="1.2">
              <line x1="690" y1="450" x2="750" y2="450" />
              <line x1="720" y1="420" x2="720" y2="480" />
              <line x1="650" y1="445" x2="650" y2="455" />
              <line x1="790" y1="445" x2="790" y2="455" />
            </g>
          </svg>
          <div className="fixed top-16 left-1/2 -translate-x-1/2 text-xs font-mono-num tracking-widest text-slate-200/80 hud-text-stroke">
            4.0× BINOCULARS
          </div>
        </div>
      )}

      {/* Damage Flash & Critical Low-HP Peripheral Vignette */}
      {(hud.damageFlash > 0.02 || hpPct <= 30) && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-150"
          style={{
            opacity: Math.max(hud.damageFlash * 0.72, hpPct <= 30 ? 0.34 : 0),
            background:
              'radial-gradient(circle at 50% 50%, rgba(220, 38, 38, 0) 52%, rgba(185, 28, 28, 0.65) 100%)',
          }}
        />
      )}

      {/* Temporary Dizziness Vignette & Banner when Pecked by a Real Bird */}
      {!inDeathCam && !inGhostMode && hud.dizzyIntensity > 0.02 && (
        <>
          <div
            className="fixed inset-0 pointer-events-none transition-opacity duration-150"
            style={{
              opacity: Math.min(0.88, hud.dizzyIntensity * 0.82),
              background:
                'radial-gradient(circle at 50% 50%, rgba(250, 204, 21, 0) 38%, rgba(217, 119, 6, 0.34) 74%, rgba(120, 53, 15, 0.62) 100%)',
            }}
          />
          <div
            className="fixed top-[21%] left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full text-xs font-extrabold tracking-widest uppercase text-amber-100 hud-text-stroke shadow-lg pointer-events-none"
            data-testid="hud-dizzy-banner"
            style={{
              backgroundColor: 'rgba(120, 53, 15, 0.84)',
              border: '1.5px solid rgba(253, 224, 71, 0.75)',
              opacity: Math.min(1, hud.dizzyIntensity * 1.4),
            }}
          >
            ✦ PUSING! DIPATOK BURUNG ASLI ✦
          </div>
        </>
      )}

      {/* Top-Center: Match Timer + Compact Activity Compass Dots */}
      <div className="fixed top-12 sm:top-3 [@media(max-height:480px)]:top-2 left-1/2 -translate-x-1/2 flex flex-col items-center gap-0.5 sm:gap-1">
        <div
          className="font-mono-num text-sm sm:text-base font-bold text-white hud-text-stroke tracking-wider"
          data-testid="hud-timer"
        >
          {formatMatchTimer(hud.timeRemainingSec)}
        </div>
        <div
          className="relative w-28 sm:w-32 h-3 flex items-center justify-center"
          aria-hidden="true"
        >
          <div className="w-24 h-px bg-white/30" />
          <div className="absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-white/85" />
          {hud.compassBlips.slice(0, 6).map((blip, idx) => {
            const clamped = Math.max(-1, Math.min(1, blip.angleOffsetRad / (Math.PI * 0.6)));
            const pct = 50 + clamped * 44;
            return (
              <span
                key={idx}
                className="absolute w-2 h-2 rounded-full bg-[#ef4444]"
                style={{
                  left: `${pct}%`,
                  transform: 'translateX(-50%)',
                  boxShadow: '0 0 6px rgba(239, 68, 68, 0.85)',
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Top-Left: Score, Cover Status & Active Map Name */}
      <div className="fixed top-3 left-3 sm:top-4 sm:left-4 [@media(max-height:480px)]:top-2 flex items-center gap-2.5 sm:gap-3">
        <div className="flex flex-col">
          <span className="text-[10px] font-semibold tracking-widest uppercase text-slate-200/80 hud-text-stroke">
            Score
          </span>
          <span
            className="font-mono-num text-lg sm:text-xl font-bold text-white leading-none hud-text-stroke"
            data-testid="hud-score"
          >
            {hud.score}
          </span>
        </div>
        <div className="h-6 w-px bg-white/25" aria-hidden="true" />
        <div className="flex flex-col">
          <span className="text-[10px] font-semibold tracking-widest uppercase text-slate-200/80 hud-text-stroke">
            Cover
          </span>
          <span
            className={`text-xs sm:text-sm font-bold leading-tight hud-text-stroke ${
              inDeathCam
                ? 'text-[#fb7185]'
                : inGhostMode
                  ? 'text-[#38bdf8]'
                  : hud.revealed
                    ? 'text-[#ff7866]'
                    : hud.inCover || hud.perchedOnWire
                      ? 'text-[#93c5fd]'
                      : 'text-[#86efac]'
            }`}
            data-testid="hud-cover"
          >
            {inDeathCam
              ? 'DEATHCAM'
              : inGhostMode
                ? 'HANTU'
                : hud.activeEmote
                  ? hud.revealed
                    ? `EMOTE · ${getEmoteDefinition(hud.activeEmote).label.toUpperCase()}`
                    : `AMAN · ${getEmoteDefinition(hud.activeEmote).label.toUpperCase()}`
                  : hud.perchedOnWire
                    ? 'ON WIRE'
                    : hud.onOuterBuilding
                      ? 'OUTER ROOF'
                      : hud.inCover
                        ? hud.coverPeeking
                          ? 'PEEKING'
                          : 'IN COVER'
                        : hud.revealed
                          ? 'REVEALED'
                          : hud.pecking
                            ? 'BLENDING'
                            : 'HIDDEN'}
          </span>
        </div>
        <div className="hidden md:flex items-center gap-2 pl-1">
          <div className="h-6 w-px bg-white/25" aria-hidden="true" />
          <div className="flex flex-col">
            <span className="text-[10px] font-semibold tracking-widest uppercase text-slate-200/75 hud-text-stroke">
              {hud.isMultiplayer && hud.roomCode
                ? `Room ${hud.roomCode}${hud.mpTotalRounds > 1 ? ` · Ronde ${hud.mpRoundNumber}/${hud.mpTotalRounds}` : ''}`
                : 'Arena'}
            </span>
            <span className="text-xs font-bold text-white/95 hud-text-stroke">
              {hud.mapName}
            </span>
          </div>
        </div>
        {hud.gamepadConnected && (
          <div
            className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-bold text-emerald-200 hud-text-stroke"
            data-testid="hud-gamepad-badge"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span>{hud.gamepadName || 'Gamepad'}</span>
          </div>
        )}
        {mouseLockEnabled &&
          !hud.pointerLocked &&
          !showTouchControls &&
          !inDeathCam &&
          !inGhostMode &&
          !roundIntermission && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-mouse-lock-hint"
              onClick={(e) => {
                e.currentTarget.blur();
                onRequestPointerLock?.();
              }}
              className="pointer-events-auto hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/75 hover:bg-slate-800/90 border border-sky-300/45 text-[10px] font-bold text-sky-100 cursor-pointer transition-colors"
            >
              <span>Klik / [L] Lock Mouse</span>
            </button>
          )}
      </div>

      {/* Top-Right: Reference-Faithful Agent Counter + Utility Icons */}
      <div className="fixed top-3 right-3 sm:top-4 sm:right-4 [@media(max-height:480px)]:top-2 flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          <div
            className="flex items-center rounded-md overflow-hidden shadow-md"
            style={{
              backgroundColor: 'rgba(20, 32, 52, 0.78)',
              border: '1px solid rgba(255, 255, 255, 0.28)',
            }}
            data-testid="hud-agents-remaining"
            aria-label={`${hud.agentsRemaining} agents remaining`}
          >
            <div className="hidden sm:flex items-center gap-1 px-2 py-1.5">
              {Array.from({ length: hud.totalAgents }).map((_, idx) => {
                const alive = idx < hud.agentsRemaining;
                return (
                  <span
                    key={idx}
                    className={`w-2.5 h-3.5 rounded-[2px] transition-opacity ${
                      alive ? 'bg-slate-200' : 'bg-slate-600/45'
                    }`}
                  />
                );
              })}
            </div>
            <div
              className="px-2.5 py-0.5 sm:px-3 sm:py-1 font-display font-extrabold text-2xl sm:text-3xl leading-none text-white tabular-nums"
              style={{
                backgroundColor:
                  hud.agentsRemaining <= 2
                    ? 'rgba(210, 62, 48, 0.9)'
                    : 'rgba(56, 102, 168, 0.92)',
              }}
            >
              {hud.agentsRemaining}
            </div>
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            {!inDeathCam && !inGhostMode && onToggleEmoteWheel && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-emote-btn"
                aria-label="Open pigeon emote wheel"
                title="Emote Burung (F)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleEmoteWheel();
                }}
                className="h-8 sm:h-9 px-2.5 rounded-full flex items-center justify-center gap-1 cursor-pointer touch-round-btn text-white text-[11px] font-bold tracking-wide"
                data-active={emoteWheelOpen}
              >
                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.1">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M8.5 14.5c1 1.6 2.2 2.2 3.5 2.2s2.5-.6 3.5-2.2" strokeLinecap="round" />
                  <circle cx="9.2" cy="10" r="1" fill="currentColor" />
                  <circle cx="14.8" cy="10" r="1" fill="currentColor" />
                </svg>
                <span className="font-mono-num text-[10px] opacity-90">F</span>
              </button>
            )}
            <button
              type="button"
              tabIndex={-1}
              aria-label={showTouchControls ? 'Hide touch controls' : 'Show touch controls'}
              title={showTouchControls ? 'Hide Touch UI' : 'Show Touch UI'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleTouchControls();
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center cursor-pointer touch-round-btn text-white"
              data-active={showTouchControls}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="6" y="3" width="12" height="18" rx="2.5" />
                <circle cx="12" cy="17" r="1" fill="currentColor" />
              </svg>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              title="Mute (M)"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center cursor-pointer touch-round-btn text-white"
            >
              {muted ? (
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H3v6h3l5 4V5z" />
                  <line x1="22" y1="9" x2="16" y2="15" />
                  <line x1="16" y1="9" x2="22" y2="15" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H3v6h3l5 4V5z" />
                  <path d="M15.5 8.5a5 5 0 010 7" />
                  <path d="M18.5 5.5a9 9 0 010 13" />
                </svg>
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause game"
              title="Pause (P)"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center cursor-pointer touch-round-btn text-white"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
          </div>
        </div>

        {/* Minimal Kill Feed */}
        {hud.killFeed.length > 0 && (
          <div className="flex flex-col items-end gap-1 mt-1 max-w-[240px]">
            {hud.killFeed.map((item) => (
              <div
                key={item.id}
                className="px-2.5 py-0.5 rounded text-[11px] font-semibold hud-text-stroke truncate max-w-full"
                style={{
                  backgroundColor:
                    item.tone === 'agent'
                      ? 'rgba(30, 58, 96, 0.72)'
                      : item.tone === 'civilian'
                        ? 'rgba(135, 34, 28, 0.76)'
                        : 'rgba(18, 26, 38, 0.65)',
                  color: '#f8fafc',
                }}
              >
                {item.text}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Exact Center Crosshair & Animated Hitmarker (hidden in Deathcam / Ghost Mode) */}
      {!inDeathCam && !inGhostMode && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          {!hud.zoomed && holdingWeapon ? (
            hud.activeWeapon === 'bomb' ? (
              <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
                <circle cx="18" cy="18" r="10" fill="none" stroke="#fbbf24" strokeWidth="1.8" strokeDasharray="4 3" />
                <circle cx="18" cy="18" r="2" fill="#ef4444" />
              </svg>
            ) : (
              <svg viewBox="0 0 32 32" className="w-7 h-7" aria-hidden="true">
                <line x1="16" y1="4" x2="16" y2="11" stroke="white" strokeWidth="2" strokeLinecap="round" />
                <line x1="16" y1="21" x2="16" y2="28" stroke="white" strokeWidth="2" strokeLinecap="round" />
                <line x1="4" y1="16" x2="11" y2="16" stroke="white" strokeWidth="2" strokeLinecap="round" />
                <line x1="21" y1="16" x2="28" y2="16" stroke="white" strokeWidth="2" strokeLinecap="round" />
                <circle cx="16" cy="16" r="1.7" fill="#fbbf24" />
              </svg>
            )
          ) : !hud.zoomed ? (
            <div className="w-1.5 h-1.5 rounded-full bg-white/85 shadow" />
          ) : null}
        </div>
      )}

      {hud.hitmarkerKey > 0 && (
        <div
          key={hud.hitmarkerKey}
          className="fixed left-1/2 top-1/2 pointer-events-none animate-hitmarker"
        >
          <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
            <g
              stroke={hud.hitmarkerKill ? '#ef4444' : '#ffffff'}
              strokeWidth="2.6"
              strokeLinecap="round"
            >
              <line x1="7" y1="7" x2="13" y2="13" />
              <line x1="29" y1="7" x2="23" y2="13" />
              <line x1="7" y1="29" x2="13" y2="23" />
              <line x1="29" y1="29" x2="23" y2="23" />
            </g>
          </svg>
        </div>
      )}

      {/* Brief Elimination / Status Callout */}
      {hud.calloutText && (
        <div
          key={hud.calloutKey}
          className="fixed left-1/2 top-[30%] -translate-x-1/2 font-display text-2xl sm:text-3xl font-bold tracking-wide text-white hud-text-stroke"
        >
          {hud.calloutText}
        </div>
      )}

      {/* Contextual Tactical Prompts (Wire Perch / Outer Building / Wall Cover / Bread Crumb / Bird Peck) */}
      {!inDeathCam &&
        !inGhostMode &&
        (hud.perchedOnWire ||
          hud.onOuterBuilding ||
          hud.inCover ||
          hud.canTakeCover ||
          hud.nearCrumb ||
          hud.nearCivilianBird) && (
        <div
          className="fixed left-1/2 -translate-x-1/2 bottom-[68px] sm:bottom-[76px] [@media(max-height:480px)]:bottom-[56px] flex flex-wrap items-center justify-center gap-1.5 pointer-events-none max-w-[92vw]"
        >
          {hud.perchedOnWire && (
            <div
              className="px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide text-amber-100 hud-text-stroke"
              style={{
                backgroundColor: 'rgba(62, 42, 16, 0.82)',
                border: '1px solid rgba(251, 191, 36, 0.55)',
              }}
            >
              Bertengger di Kabel Listrik · Geser A/D · [Space] Terbang
            </div>
          )}
          {hud.onOuterBuilding && !hud.perchedOnWire && (
            <div
              className="px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide text-sky-100 hud-text-stroke"
              style={{
                backgroundColor: 'rgba(20, 42, 70, 0.8)',
                border: '1px solid rgba(147, 197, 253, 0.45)',
              }}
            >
              Atap Gedung Luar · Posisi Sniper Strategis
            </div>
          )}
          {hud.inCover && (
            <div
              className="px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide text-sky-100 hud-text-stroke"
              style={{
                backgroundColor: 'rgba(20, 42, 70, 0.78)',
                border: '1px solid rgba(147, 197, 253, 0.45)',
              }}
            >
              {hud.coverAtEdge
                ? 'Tepi Dinding · Kepala Miring Mengintip · Tembak untuk Menyerang'
                : 'Menyandar Dinding · Geser ke Tepi untuk Mengintip · [C] Keluar'}
            </div>
          )}
          {!hud.inCover && !hud.perchedOnWire && hud.canTakeCover && (
            <div
              className="px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide text-white hud-text-stroke"
              style={{
                backgroundColor: 'rgba(18, 28, 42, 0.72)',
                border: '1px solid rgba(255, 255, 255, 0.28)',
              }}
            >
              [C] Menyandar Dinding
            </div>
          )}
          {hud.nearCrumb && (
            <div
              className="px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide text-emerald-100 hud-text-stroke"
              style={{
                backgroundColor: 'rgba(20, 62, 42, 0.78)',
                border: '1px solid rgba(134, 239, 172, 0.48)',
              }}
            >
              [E] Patuk Roti (+HP)
            </div>
          )}
          {hud.nearCivilianBird && !hud.nearCrumb && (
            <div
              data-testid="hud-peck-bird-prompt"
              className="px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide text-amber-100 hud-text-stroke"
              style={{
                backgroundColor: 'rgba(84, 46, 16, 0.82)',
                border: '1px solid rgba(251, 191, 36, 0.58)',
              }}
            >
              [E] Patok Burung Asli
            </div>
          )}
        </div>
      )}

      {/* ==================== DEATHCAM OVERLAY ==================== */}
      {inDeathCam && hud.deathCam && (
        <div
          className="fixed inset-x-0 bottom-4 sm:bottom-6 [@media(max-height:480px)]:bottom-2.5 flex justify-center px-3 pointer-events-auto"
          data-testid="deathcam-overlay"
        >
          <div
            className="w-full max-w-lg rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5 text-white shadow-2xl"
            style={{
              backgroundColor: 'rgba(24, 12, 16, 0.9)',
              border: '1.5px solid rgba(248, 113, 113, 0.72)',
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-rose-400">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                  <span>DEATHCAM · ARAH TEMBAKAN MUSUH</span>
                </div>
                <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
                  <span className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white leading-none">
                    {hud.deathCam.killerName}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-rose-500/25 border border-rose-400/50 text-[11px] font-mono-num font-bold text-rose-200">
                    {hud.deathCam.weaponLabel}
                  </span>
                  <span className="text-xs font-mono-num font-bold text-amber-300">
                    Jarak {hud.deathCam.distanceMeters}m
                  </span>
                </div>
              </div>
              <button
                type="button"
                data-testid="skip-deathcam-btn"
                onClick={onSkipDeathCam}
                className="px-3.5 py-2 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap"
              >
                {hud.isMultiplayer ? 'Ke Mode Hantu ▶' : 'Lewati ▶'}
              </button>
            </div>
            <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-100"
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.deathCam.remainingSec / Math.max(0.1, hud.deathCam.durationSec)) * 100))}%`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ==================== MULTIPLAYER ROUND INTERMISSION OVERLAY ==================== */}
      {roundIntermission && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-none"
          style={{ backgroundColor: 'rgba(8, 14, 24, 0.62)' }}
          data-testid="mp-intermission-overlay"
        >
          <div
            className="w-full max-w-md rounded-2xl p-5 text-white shadow-2xl space-y-3"
            style={{
              backgroundColor: 'rgba(16, 26, 40, 0.95)',
              border: '1.5px solid rgba(251, 191, 36, 0.6)',
            }}
          >
            <div className="text-center">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-amber-300">
                Ronde {roundIntermission.completedRound} / {roundIntermission.totalRounds} Selesai
              </div>
              <div className="font-display text-3xl font-extrabold uppercase text-white mt-0.5">
                Pemenang: {roundIntermission.roundWinnerName}
              </div>
              <div className="text-xs text-sky-200 mt-1">
                Ronde {roundIntermission.nextRound} / {roundIntermission.totalRounds} dimulai otomatis dalam{' '}
                <span className="font-mono-num font-bold text-amber-300">
                  {Math.ceil(roundIntermission.nextRoundInSec)} dtk
                </span>
              </div>
            </div>
            <div className="space-y-1.5">
              {roundIntermission.standings.slice(0, 5).map((s, idx) => (
                <div
                  key={s.id}
                  className="px-3 py-1.5 rounded-lg bg-slate-950/70 border border-white/10 flex items-center justify-between text-xs"
                >
                  <span className="font-bold text-white truncate">
                    {idx + 1}. {s.name}
                  </span>
                  <span className="font-mono-num font-bold text-amber-300 shrink-0">
                    {s.roundWins} Menang · {s.kills} Kill
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== GHOST BIRD SPECTATOR HUD ==================== */}
      {inGhostMode && !roundIntermission && (
        <div
          className="fixed inset-x-0 bottom-3 sm:bottom-4 [@media(max-height:480px)]:bottom-2 [@media(max-height:480px)]:pl-[136px] [@media(max-height:480px)]:pr-2.5 flex justify-center [@media(max-height:480px)]:justify-end px-3 pointer-events-none"
          data-testid="ghost-spectator-hud"
        >
          <div
            className="pointer-events-auto rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3 [@media(max-height:480px)]:px-3 [@media(max-height:480px)]:py-1.5 text-white shadow-2xl flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 [@media(max-height:480px)]:gap-2 max-w-[96vw]"
            style={{
              backgroundColor: 'rgba(10, 26, 40, 0.88)',
              border: '1.5px solid rgba(56, 189, 248, 0.55)',
            }}
          >
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5 text-[10px] [@media(max-height:480px)]:text-[9px] font-extrabold uppercase tracking-[0.18em] text-sky-300">
                <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
                <span>MODE HANTU BURUNG · MENUNGGU RONDE</span>
              </div>
              <div className="text-[11px] [@media(max-height:480px)]:text-[10px] text-slate-200 mt-0.5">
                <span className="text-emerald-300 font-bold">★ Hijau = Pemain Asli Aktif</span>
                {' · '}Ketinggian <span className="font-mono-num font-bold">{hud.ghostAltitudeMeters}m</span>
                {hud.ghostFollowName ? ` · Fokus: ${hud.ghostFollowName}` : ''}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="ghost-focus-btn"
                onClick={onCycleGhostFocus}
                className="px-3 py-1.5 [@media(max-height:480px)]:px-2.5 [@media(max-height:480px)]:py-1 rounded-full bg-emerald-600/85 hover:bg-emerald-500 text-white text-xs [@media(max-height:480px)]:text-[11px] font-bold cursor-pointer whitespace-nowrap"
              >
                Fokus Pemain (Tab)
              </button>
              <button
                type="button"
                aria-label="Terbang Naik"
                onPointerDown={() => onGhostVerticalChange?.(1)}
                onPointerUp={() => onGhostVerticalChange?.(0)}
                onPointerLeave={() => onGhostVerticalChange?.(0)}
                onPointerCancel={() => onGhostVerticalChange?.(0)}
                className="px-2.5 py-1.5 [@media(max-height:480px)]:px-2 [@media(max-height:480px)]:py-1 rounded-full bg-sky-600/75 hover:bg-sky-500 text-white text-xs [@media(max-height:480px)]:text-[11px] font-bold cursor-pointer select-none"
              >
                ▲ Naik
              </button>
              <button
                type="button"
                aria-label="Terbang Turun"
                onPointerDown={() => onGhostVerticalChange?.(-1)}
                onPointerUp={() => onGhostVerticalChange?.(0)}
                onPointerLeave={() => onGhostVerticalChange?.(0)}
                onPointerCancel={() => onGhostVerticalChange?.(0)}
                className="px-2.5 py-1.5 [@media(max-height:480px)]:px-2 [@media(max-height:480px)]:py-1 rounded-full bg-slate-700/85 hover:bg-slate-600 text-white text-xs [@media(max-height:480px)]:text-[11px] font-bold cursor-pointer select-none"
              >
                ▼ Turun
              </button>
              {hud.isMultiplayer && onLeaveMultiplayer && (
                <button
                  type="button"
                  onClick={onLeaveMultiplayer}
                  className="px-3 py-1.5 [@media(max-height:480px)]:px-2.5 [@media(max-height:480px)]:py-1 rounded-full bg-rose-600/75 hover:bg-rose-500 text-white text-xs [@media(max-height:480px)]:text-[11px] font-bold cursor-pointer whitespace-nowrap"
                >
                  Keluar
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Center Dock: Health/Stamina + 5-Weapon Selector Bar (hidden in Deathcam / Ghost Mode) */}
      {!inDeathCam && !inGhostMode && (
      <div
        className="fixed left-1/2 -translate-x-1/2 bottom-2.5 sm:bottom-3.5 [@media(max-height:480px)]:bottom-1.5 flex items-end gap-2 sm:gap-3 px-2 max-w-[96vw]"
        data-testid="weapon-slot-bar"
      >
        {/* Health & Stamina Bars */}
        <div className="flex flex-col gap-1 w-20 sm:w-28 [@media(max-height:480px)]:w-16 pb-1 shrink-0">
          <div
            className="relative h-2.5 rounded-sm overflow-hidden"
            style={{
              backgroundColor: 'rgba(15, 23, 36, 0.78)',
              border: '1px solid rgba(255, 255, 255, 0.25)',
            }}
            aria-label={`Health ${hud.hp} of ${hud.maxHp}`}
          >
            <div
              className="absolute inset-y-0 left-0 bg-white/70 transition-all duration-300"
              style={{ width: `${ghostPct}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 transition-all duration-100"
              style={{ width: `${hpPct}%`, backgroundColor: hpColor }}
            />
          </div>
          <div
            className="relative h-1.5 rounded-sm overflow-hidden"
            style={{
              backgroundColor: 'rgba(15, 23, 36, 0.72)',
              border: '1px solid rgba(255, 255, 255, 0.2)',
            }}
            aria-label={`Stamina ${hud.stamina}`}
          >
            <div
              className="absolute inset-y-0 left-0 bg-[#60a5fa] transition-all duration-100"
              style={{ width: `${staminaPct}%` }}
            />
          </div>
        </div>

        {/* 5 Interactive Weapon Slots: Sniper, AK-47, MP7, UZI, Bom */}
        <div className="flex items-center gap-1 sm:gap-1.5 pointer-events-auto">
          {WEAPON_ORDER.map((weaponId) => {
            const spec = WEAPON_SPECS[weaponId];
            const isSelected = hud.activeWeapon === weaponId;
            const isDrawn = hud.equip === weaponId;
            const ammoCount = hud.weaponAmmo[weaponId];
            return (
              <button
                key={weaponId}
                type="button"
                tabIndex={-1}
                data-weapon-slot={weaponId}
                data-active={isDrawn}
                aria-label={`Pilih senjata ${spec.label}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectEquip(weaponId);
                }}
                className={`relative w-[50px] h-[44px] sm:w-[62px] sm:h-[48px] [@media(max-height:480px)]:w-[46px] [@media(max-height:480px)]:h-[38px] rounded-lg flex flex-col items-center justify-center cursor-pointer transition-all ${
                  isDrawn
                    ? 'scale-105'
                    : isSelected
                      ? 'opacity-95'
                      : 'opacity-80 hover:opacity-100'
                }`}
                style={{
                  backgroundColor: isDrawn
                    ? weaponId === 'bomb'
                      ? 'rgba(196, 68, 46, 0.88)'
                      : 'rgba(52, 102, 174, 0.88)'
                    : isSelected
                      ? 'rgba(34, 52, 78, 0.82)'
                      : 'rgba(16, 24, 38, 0.76)',
                  border: isDrawn
                    ? '1.5px solid rgba(255, 255, 255, 0.95)'
                    : isSelected
                      ? '1px solid rgba(147, 197, 253, 0.65)'
                      : '1px solid rgba(255, 255, 255, 0.22)',
                  boxShadow: isDrawn
                    ? '0 4px 14px rgba(15, 23, 42, 0.55)'
                    : 'none',
                }}
              >
                <span className="absolute top-0.5 left-1 text-[8px] font-mono-num text-slate-200/80 leading-none">
                  {spec.keyLabel}
                </span>
                <span className="absolute top-0.5 right-1 text-[8px] font-mono-num font-bold text-amber-200/95 leading-none">
                  {ammoCount}
                </span>
                <div className="mt-1">
                  <WeaponIcon weapon={weaponId} />
                </div>
                <span className="text-[8px] sm:text-[9px] font-bold tracking-wider uppercase text-white/95 leading-none mt-0.5">
                  {spec.shortLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bold Active Weapon Ammo Readout */}
        <div
          className="flex flex-col items-start min-w-[46px] pb-0.5 shrink-0"
          data-testid="hud-ammo"
        >
          <span className="text-[9px] font-bold tracking-widest uppercase text-sky-200/90 hud-text-stroke leading-none">
            {activeSpec.shortLabel}
          </span>
          <div className="flex items-baseline gap-0.5">
            <span className="font-display font-extrabold text-2xl sm:text-3xl leading-none text-white hud-text-stroke tabular-nums">
              {hud.ammo}
            </span>
            <span className="font-mono-num text-[10px] text-slate-200/80 hud-text-stroke">
              /{hud.maxAmmo}
            </span>
          </div>
          {hud.reloading && (
            <div className="w-11 h-1 rounded-full bg-slate-800/80 overflow-hidden mt-0.5">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
              />
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
