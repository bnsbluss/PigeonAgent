import { useRef, useState } from 'react';
import type { GameSettings, HudControlId } from '../game/settings';
import type { EquipSlot } from '../game/types';
import { isWeaponSlot } from '../game/weapons';

interface TouchControlsProps {
  equip: EquipSlot;
  zoomed: boolean;
  reloading: boolean;
  inCover: boolean;
  canTakeCover: boolean;
  rolling: boolean;
  nearCrumb: boolean;
  nearCivilianBird?: boolean;
  settings: GameSettings;
  onMoveChange: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onFireHeldChange: (held: boolean) => void;
  onToggleBinoculars: () => void;
  onJumpFlap: () => void;
  onPeckDisguise: () => void;
  onDodgeRoll: () => void;
  onToggleCover: () => void;
  onReload: () => void;
  onToggleWeapon: () => void;
  spectatingGhost?: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Responsive multi-touch overlay where EVERY circular control and the virtual
 * joystick are positioned directly by normalized screen coordinates (xPct, yPct),
 * allowing completely unrestricted free placement anywhere across the screen.
 */
export function TouchControls({
  equip,
  zoomed,
  reloading,
  inCover,
  canTakeCover,
  rolling,
  nearCrumb,
  nearCivilianBird = false,
  settings,
  onMoveChange,
  onLookDelta,
  onFireHeldChange,
  onToggleBinoculars,
  onJumpFlap,
  onPeckDisguise,
  onDodgeRoll,
  onToggleCover,
  onReload,
  onToggleWeapon,
  spectatingGhost = false,
}: TouchControlsProps) {
  // Virtual Circular Joystick state
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);

  // Fire button hold state (for full-auto AK-47, MP7, UZI)
  const firePointerId = useRef<number | null>(null);

  // Right Swipe-to-Aim Camera Touch state
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef({ x: 0, y: 0 });

  const MAX_JOY_RADIUS = 38;

  const getControlStyle = (id: HudControlId): React.CSSProperties => {
    const t = settings.hudTransforms[id];
    const effScale = t.scale * settings.hudGlobalScale;
    const effOpacity = clamp(t.opacity * settings.hudGlobalOpacity, 0.2, 1);
    return {
      left: `${t.xPct * 100}%`,
      top: `${t.yPct * 100}%`,
      transform: `translate(-50%, -50%) scale(${effScale})`,
      opacity: effOpacity,
    };
  };

  const updateJoystickFromEvent = (clientX: number, clientY: number): void => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const radius = Math.max(24, MAX_JOY_RADIUS * (rect.width / 112));
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > radius) {
      dx = (dx / dist) * radius;
      dy = (dy / dist) * radius;
    }
    const visualScale = rect.width > 0 ? 112 / rect.width : 1;
    setKnobOffset({ x: dx * visualScale, y: dy * visualScale });
    onMoveChange(dx / radius, dy / radius);
  };

  const resetJoystick = (): void => {
    joyPointerId.current = null;
    setJoyActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onMoveChange(0, 0);
  };

  const holdingWeapon = isWeaponSlot(equip);

  return (
    <div
      className="fixed inset-0 z-15 pointer-events-none select-none"
      data-testid="touch-controls"
    >
      {/* Full-screen background camera swipe zone (behind buttons, top bar spared) */}
      <div
        className="fixed top-14 left-0 right-0 bottom-16 pointer-events-auto"
        onPointerDown={(e) => {
          if (lookPointerId.current !== null) return;
          lookPointerId.current = e.pointerId;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (lookPointerId.current !== e.pointerId) return;
          const dx = e.clientX - lastLookPos.current.x;
          const dy = e.clientY - lastLookPos.current.y;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          onLookDelta(dx, dy);
        }}
        onPointerUp={(e) => {
          if (lookPointerId.current === e.pointerId) {
            lookPointerId.current = null;
          }
        }}
        onPointerCancel={(e) => {
          if (lookPointerId.current === e.pointerId) {
            lookPointerId.current = null;
          }
        }}
      />

      {/* Translucent Circular Virtual Movement Joystick */}
      <div
        ref={joyBaseRef}
        aria-label="Movement joystick"
        style={getControlStyle('joystick')}
        className="fixed w-[112px] h-[112px] rounded-full touch-joystick-base pointer-events-auto flex items-center justify-center"
        onPointerDown={(e) => {
          if (joyPointerId.current !== null) return;
          e.stopPropagation();
          joyPointerId.current = e.pointerId;
          setJoyActive(true);
          e.currentTarget.setPointerCapture(e.pointerId);
          updateJoystickFromEvent(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (joyPointerId.current !== e.pointerId) return;
          e.stopPropagation();
          updateJoystickFromEvent(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (joyPointerId.current === e.pointerId) {
            resetJoystick();
          }
        }}
        onPointerCancel={(e) => {
          if (joyPointerId.current === e.pointerId) {
            resetJoystick();
          }
        }}
      >
        <span className="absolute top-2.5 w-1.5 h-1.5 rounded-full bg-white/40" />
        <span className="absolute bottom-2.5 w-1.5 h-1.5 rounded-full bg-white/40" />
        <span className="absolute left-2.5 w-1.5 h-1.5 rounded-full bg-white/40" />
        <span className="absolute right-2.5 w-1.5 h-1.5 rounded-full bg-white/40" />

        <div
          className="w-12 h-12 rounded-full touch-joystick-knob pointer-events-none"
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0) scale(${
              joyActive ? 1.06 : 1
            })`,
            transition: joyActive ? 'none' : 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        />
      </div>

      {/* Combat buttons hidden during Ghost Bird Spectator flight */}
      {!spectatingGhost && (
      <>
      {/* Primary Large Circular Fire / Shoot / Throw Bomb Button (supports hold-to-fire!) */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Fire weapon"
        style={getControlStyle('fire')}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          firePointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          onFireHeldChange(true);
        }}
        onPointerUp={(e) => {
          if (firePointerId.current === e.pointerId) {
            firePointerId.current = null;
            onFireHeldChange(false);
          }
        }}
        onPointerCancel={(e) => {
          if (firePointerId.current === e.pointerId) {
            firePointerId.current = null;
            onFireHeldChange(false);
          }
        }}
        className="fixed w-[70px] h-[70px] rounded-full touch-round-btn-fire pointer-events-auto flex flex-col items-center justify-center text-white cursor-pointer"
      >
        <svg viewBox="0 0 24 24" className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2.1">
          <circle cx="12" cy="12" r="6" />
          <line x1="12" y1="2.5" x2="12" y2="6.5" />
          <line x1="12" y1="17.5" x2="12" y2="21.5" />
          <line x1="2.5" y1="12" x2="6.5" y2="12" />
          <line x1="17.5" y1="12" x2="21.5" y2="12" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" />
        </svg>
        <span className="text-[9px] font-bold tracking-wider uppercase mt-0.5 opacity-90">
          {equip === 'bomb' ? 'Throw' : 'Fire'}
        </span>
      </button>

      {/* Jump / Wing Flap Round Button */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Jump and flap wings"
        style={getControlStyle('flap')}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onJumpFlap();
        }}
        className="fixed w-[52px] h-[52px] rounded-full touch-round-btn pointer-events-auto flex flex-col items-center justify-center text-white cursor-pointer"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M12 19V6" strokeLinecap="round" />
          <path d="M6.5 11.5L12 6l5.5 5.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="text-[8px] font-semibold tracking-wider uppercase opacity-90">
          Flap
        </span>
      </button>

      {/* Scope / Binoculars Zoom Round Button */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Toggle scope or binoculars zoom"
        data-active={zoomed}
        style={getControlStyle('zoom')}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onToggleBinoculars();
        }}
        className="fixed w-[50px] h-[50px] rounded-full touch-round-btn pointer-events-auto flex flex-col items-center justify-center text-white cursor-pointer"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="7.5" cy="14" r="3.4" />
          <circle cx="16.5" cy="14" r="3.4" />
          <path d="M9 10.6L10.5 6.5h3L15 10.6" />
        </svg>
        <span className="text-[8px] font-semibold tracking-wider uppercase opacity-90">
          Zoom
        </span>
      </button>

      {/* Peck / Eat Bread (+HP) / Counter-Peck Bird & Blend Round Button */}
      <button
        type="button"
        tabIndex={-1}
        aria-label={
          nearCrumb
            ? 'Eat bread crumb to heal HP'
            : nearCivilianBird
              ? 'Peck nearby bird'
              : 'Peck crumbs to blend in'
        }
        data-active={equip === 'disguise' || nearCrumb || nearCivilianBird}
        style={getControlStyle('blend')}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onPeckDisguise();
        }}
        className="fixed w-[48px] h-[48px] rounded-full touch-round-btn pointer-events-auto flex flex-col items-center justify-center text-white cursor-pointer"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
          <path d="M16 4c1.5 0 2.6 1 2.9 2.3L21 7.2l-1.9 1.1c-.4 2.1-1.9 4-4.1 5.1l1.5 5.1h-2.1l-1.2-3.8c-1.8.4-3.7.2-5.4-.7L4 16l1.7-3.4C4.7 11.4 4.2 9.9 4.5 8.3 5 5.8 7.5 4.5 10 5.5c1.5.6 2.6 1.7 3.3 3 .2-2.5 1.1-4.5 2.7-4.5z" />
        </svg>
        <span className="text-[8px] font-semibold tracking-wider uppercase opacity-90">
          {nearCrumb ? '+HP' : nearCivilianBird ? 'Patok' : 'Peck'}
        </span>
      </button>

      {/* Dodge Roll Round Button */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Dodge roll"
        data-active={rolling}
        style={getControlStyle('roll')}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onDodgeRoll();
        }}
        className="fixed w-[48px] h-[48px] rounded-full touch-round-btn pointer-events-auto flex flex-col items-center justify-center text-white cursor-pointer"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.1">
          <path d="M19 12a7 7 0 11-2.1-5" strokeLinecap="round" />
          <path d="M17 3v4.5h4.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="12" r="2" fill="currentColor" />
        </svg>
        <span className="text-[8px] font-semibold tracking-wider uppercase opacity-90">
          Roll
        </span>
      </button>

      {/* Wall Cover / Lean Round Button */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Toggle wall cover"
        data-active={inCover || canTakeCover}
        style={getControlStyle('cover')}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onToggleCover();
        }}
        className="fixed w-[48px] h-[48px] rounded-full touch-round-btn pointer-events-auto flex flex-col items-center justify-center text-white cursor-pointer"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="4" y="4" width="5" height="16" rx="1" fill="currentColor" fillOpacity="0.35" />
          <path d="M13 8a2.5 2.5 0 110 5 2.5 2.5 0 010-5z" />
          <path d="M11 19v-3.5c0-1.4 1.2-2.5 2.6-2.5H16c1.1 0 2 .9 2 2v4" strokeLinecap="round" />
        </svg>
        <span className="text-[8px] font-semibold tracking-wider uppercase opacity-90">
          {inCover ? 'Exit' : 'Cover'}
        </span>
      </button>

      {/* Reload Round Button */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Reload weapon"
        data-active={reloading}
        style={getControlStyle('reload')}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onReload();
        }}
        className="fixed w-[44px] h-[44px] rounded-full touch-round-btn pointer-events-auto flex items-center justify-center text-white cursor-pointer"
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M20 12a8 8 0 11-2.3-5.6" strokeLinecap="round" />
          <path d="M20 4v4.5h-4.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/* Weapon / Disguise Quick Holster Round Button */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Toggle weapon and disguise"
        data-active={holdingWeapon}
        style={getControlStyle('weapon')}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onToggleWeapon();
        }}
        className="fixed w-[44px] h-[44px] rounded-full touch-round-btn pointer-events-auto flex items-center justify-center text-white cursor-pointer"
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
          <path d="M3 8h15v3.5h-4.5l-.8 2.5H9.8l-1.4 5H5.2l1.6-6.2H3V8zm16 1h2v1.8h-2V9z" />
        </svg>
      </button>
      </>
      )}
    </div>
  );
}
