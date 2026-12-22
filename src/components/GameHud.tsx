import { useEffect, useState } from 'react';
import { formatMatchTimer } from '../game/rules';
import type { EquipSlot, HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  showTouchControls: boolean;
  onSelectEquip: (slot: EquipSlot) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
}

export function GameHud({
  hud,
  muted,
  showTouchControls,
  onSelectEquip,
  onTogglePause,
  onToggleMute,
  onToggleTouchControls,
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

  const slots: Array<{ id: EquipSlot; keyLabel: string; name: string }> = [
    { id: 'disguise', keyLabel: '1', name: 'Blend' },
    { id: 'pistol', keyLabel: '2', name: 'Pistol' },
    { id: 'binoculars', keyLabel: '3', name: 'Optics' },
  ];

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Binoculars Twin-Circle Optical Mask (matching video frames 0:06 & 0:30) */}
      {hud.zoomed && (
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
            {/* Subtle optical rangefinder cross-ticks */}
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

      {/* Top-Center: Match Timer + Compact Activity Compass Dots */}
      <div className="fixed top-14 sm:top-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-0.5 sm:gap-1">
        <div
          className="font-mono-num text-sm sm:text-base font-bold text-white hud-text-stroke tracking-wider"
          data-testid="hud-timer"
        >
          {formatMatchTimer(hud.timeRemainingSec)}
        </div>
        {/* Subtle compass dot bar matching top-center indicator in video */}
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

      {/* Top-Left: Subtle Score & Cover Status Readout */}
      <div className="fixed top-3 left-3 sm:top-4 sm:left-4 flex items-center gap-3">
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
              hud.revealed
                ? 'text-[#ff7866]'
                : hud.inCover
                  ? 'text-[#93c5fd]'
                  : 'text-[#86efac]'
            }`}
            data-testid="hud-cover"
          >
            {hud.inCover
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
      </div>

      {/* Top-Right: Reference-Faithful Agent Counter (8 -> 7 -> ...) + Compact Utility Icons */}
      <div className="fixed top-3 right-3 sm:top-4 sm:right-4 flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          {/* Agent Roster Slots + Bold Remaining Count Box (matching reference video!) */}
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

          {/* Utility Icon Buttons (Touch Toggle, Mute, Pause) */}
          <div className="flex items-center gap-1.5 pointer-events-auto">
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

        {/* Minimal Kill Feed (matching right-side feed in reference video) */}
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

      {/* Exact Center Crosshair & Animated Hitmarker */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
        {hud.equip === 'pistol' && !hud.zoomed ? (
          <svg viewBox="0 0 32 32" className="w-7 h-7" aria-hidden="true">
            <line x1="16" y1="4" x2="16" y2="11" stroke="white" strokeWidth="2" strokeLinecap="round" />
            <line x1="16" y1="21" x2="16" y2="28" stroke="white" strokeWidth="2" strokeLinecap="round" />
            <line x1="4" y1="16" x2="11" y2="16" stroke="white" strokeWidth="2" strokeLinecap="round" />
            <line x1="21" y1="16" x2="28" y2="16" stroke="white" strokeWidth="2" strokeLinecap="round" />
            <circle cx="16" cy="16" r="1.7" fill="#fbbf24" />
          </svg>
        ) : (
          <div className="w-1.5 h-1.5 rounded-full bg-white/85 shadow" />
        )}
      </div>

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

      {/* Brief Elimination Callout ("First one out", "Three out") */}
      {hud.calloutText && (
        <div
          key={hud.calloutKey}
          className="fixed left-1/2 top-[34%] -translate-x-1/2 font-display text-2xl sm:text-3xl font-bold tracking-wide text-white hud-text-stroke"
        >
          {hud.calloutText}
        </div>
      )}

      {/* Contextual Tactical Prompts (Wall Cover / Bread Crumb Healing) */}
      {(hud.inCover || hud.canTakeCover || hud.nearCrumb) && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 flex flex-wrap items-center justify-center gap-2 pointer-events-none ${
            showTouchControls ? 'bottom-16 sm:bottom-18' : 'bottom-18'
          }`}
        >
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
          {!hud.inCover && hud.canTakeCover && (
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
        </div>
      )}

      {/* Bottom-Center Compact Tactical Dock (Health + Hotbar + Ammo matching video!) */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 flex items-end gap-2.5 sm:gap-3 px-2 ${
          showTouchControls ? 'bottom-3 sm:bottom-4' : 'bottom-4'
        }`}
      >
        {/* Health & Stamina Bars */}
        <div className="flex flex-col gap-1 w-24 sm:w-32 pb-1">
          <div
            className="relative h-2.5 rounded-sm overflow-hidden"
            style={{
              backgroundColor: 'rgba(15, 23, 36, 0.76)',
              border: '1px solid rgba(255, 255, 255, 0.25)',
            }}
            aria-label={`Health ${hud.hp} of ${hud.maxHp}`}
          >
            {/* Delayed trailing damage ghost bar */}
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

        {/* 3 Interactive Gear Slots */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          {slots.map((slot) => {
            const active = hud.equip === slot.id;
            return (
              <button
                key={slot.id}
                type="button"
                tabIndex={-1}
                aria-label={`Equip ${slot.name}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectEquip(slot.id);
                }}
                className={`relative w-10 h-10 sm:w-11 sm:h-11 rounded-md flex flex-col items-center justify-center cursor-pointer transition-transform ${
                  active ? 'scale-105' : 'opacity-80 hover:opacity-100'
                }`}
                style={{
                  backgroundColor: active
                    ? 'rgba(56, 102, 168, 0.78)'
                    : 'rgba(18, 26, 38, 0.72)',
                  border: active
                    ? '1.5px solid rgba(255, 255, 255, 0.92)'
                    : '1px solid rgba(255, 255, 255, 0.24)',
                }}
              >
                <span className="absolute top-0.5 left-1 text-[9px] font-mono-num text-slate-200/80">
                  {slot.keyLabel}
                </span>
                {slot.id === 'disguise' && (
                  <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="currentColor">
                    <path d="M16 4c1.5 0 2.6 1 2.9 2.3L21 7.2l-1.9 1.1c-.4 2.1-1.9 4-4.1 5.1l1.5 5.1h-2.1l-1.2-3.8c-1.8.4-3.7.2-5.4-.7L4 16l1.7-3.4C4.7 11.4 4.2 9.9 4.5 8.3 5 5.8 7.5 4.5 10 5.5c1.5.6 2.6 1.7 3.3 3 .2-2.5 1.1-4.5 2.7-4.5z" />
                  </svg>
                )}
                {slot.id === 'pistol' && (
                  <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="currentColor">
                    <path d="M3 8h15v3.5h-4.5l-.8 2.5H9.8l-1.4 5H5.2l1.6-6.2H3V8zm16 1h2v1.8h-2V9z" />
                  </svg>
                )}
                {slot.id === 'binoculars' && (
                  <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="7.5" cy="14" r="3.5" />
                    <circle cx="16.5" cy="14" r="3.5" />
                    <path d="M9 10.5L10.5 6h3L15 10.5" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>

        {/* Bold Ammo Counter (matching the crisp white "6" in reference video!) */}
        <div
          className="flex flex-col items-start min-w-[44px] pb-0.5"
          data-testid="hud-ammo"
        >
          <div className="flex items-baseline gap-1">
            <span className="font-display font-extrabold text-3xl sm:text-4xl leading-none text-white hud-text-stroke tabular-nums">
              {hud.ammo}
            </span>
            <span className="font-mono-num text-[11px] text-slate-200/80 hud-text-stroke">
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
    </div>
  );
}
