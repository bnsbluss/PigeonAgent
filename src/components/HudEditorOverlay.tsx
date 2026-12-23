import { useRef, useState } from 'react';
import {
  type GameSettings,
  HUD_CONTROL_LABELS,
  type HudButtonTransform,
  type HudControlId,
  createDefaultHudTransforms,
} from '../game/settings';

interface HudEditorOverlayProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onDone: () => void;
}

interface DragState {
  id: HudControlId;
  pointerId: number;
  offsetX: number;
  offsetY: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const CONTROL_PREFS: Array<{
  id: HudControlId;
  label: string;
  sizeClass: string;
  btnClass: string;
}> = [
  { id: 'fire', label: 'Fire', sizeClass: 'w-[70px] h-[70px] text-[10px] font-bold', btnClass: 'touch-round-btn-fire' },
  { id: 'flap', label: 'Flap', sizeClass: 'w-[52px] h-[52px] text-[9px] font-semibold', btnClass: 'touch-round-btn' },
  { id: 'zoom', label: 'Zoom', sizeClass: 'w-[50px] h-[50px] text-[9px] font-semibold', btnClass: 'touch-round-btn' },
  { id: 'blend', label: 'Peck', sizeClass: 'w-[48px] h-[48px] text-[9px] font-semibold', btnClass: 'touch-round-btn' },
  { id: 'roll', label: 'Roll', sizeClass: 'w-[48px] h-[48px] text-[9px] font-semibold', btnClass: 'touch-round-btn' },
  { id: 'cover', label: 'Cover', sizeClass: 'w-[48px] h-[48px] text-[9px] font-semibold', btnClass: 'touch-round-btn' },
  { id: 'reload', label: 'Rld', sizeClass: 'w-[44px] h-[44px] text-[8px] font-semibold', btnClass: 'touch-round-btn' },
  { id: 'weapon', label: 'Gun', sizeClass: 'w-[44px] h-[44px] text-[8px] font-semibold', btnClass: 'touch-round-btn' },
];

export function HudEditorOverlay({
  settings,
  onUpdateSettings,
  onDone,
}: HudEditorOverlayProps) {
  const [selectedId, setSelectedId] = useState<HudControlId>('fire');
  const [dockBottom, setDockBottom] = useState(false);
  const dragRef = useRef<DragState | null>(null);

  const selectedTransform = settings.hudTransforms[selectedId];

  const updateControlTransform = (
    id: HudControlId,
    patch: Partial<HudButtonTransform>,
  ) => {
    const cur = settings.hudTransforms[id];
    onUpdateSettings({
      ...settings,
      hudTransforms: {
        ...settings.hudTransforms,
        [id]: {
          xPct: clamp(patch.xPct ?? cur.xPct, 0.04, 0.96),
          yPct: clamp(patch.yPct ?? cur.yPct, 0.07, 0.93),
          scale: clamp(patch.scale ?? cur.scale, 0.65, 1.45),
          opacity: clamp(patch.opacity ?? cur.opacity, 0.25, 1.0),
        },
      },
    });
  };

  const makeDragHandlers = (id: HudControlId) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      e.stopPropagation();
      e.preventDefault();
      setSelectedId(id);
      const t = settings.hudTransforms[id];
      const curPxX = t.xPct * window.innerWidth;
      const curPxY = t.yPct * window.innerHeight;
      dragRef.current = {
        id,
        pointerId: e.pointerId,
        offsetX: e.clientX - curPxX,
        offsetY: e.clientY - curPxY,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId || drag.id !== id) return;
      e.stopPropagation();
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const nextXPct = clamp((e.clientX - drag.offsetX) / vw, 0.04, 0.96);
      const nextYPct = clamp((e.clientY - drag.offsetY) / vh, 0.07, 0.93);
      updateControlTransform(id, {
        xPct: Math.round(nextXPct * 1000) / 1000,
        yPct: Math.round(nextYPct * 1000) / 1000,
      });
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      if (dragRef.current?.pointerId === e.pointerId) {
        dragRef.current = null;
      }
    },
    onPointerCancel: (e: React.PointerEvent<HTMLElement>) => {
      if (dragRef.current?.pointerId === e.pointerId) {
        dragRef.current = null;
      }
    },
  });

  const styleFor = (id: HudControlId): React.CSSProperties => {
    const t = settings.hudTransforms[id];
    const effScale = t.scale * settings.hudGlobalScale;
    const effOpacity = clamp(t.opacity * settings.hudGlobalOpacity, 0.2, 1);
    return {
      left: `${t.xPct * 100}%`,
      top: `${t.yPct * 100}%`,
      transform: `translate(-50%, -50%) scale(${effScale})`,
      opacity: effOpacity,
      outline:
        selectedId === id
          ? '2px dashed rgba(147, 197, 253, 0.95)'
          : '1px dashed rgba(255, 255, 255, 0.3)',
      outlineOffset: '4px',
      touchAction: 'none',
    };
  };

  return (
    <div
      className="fixed inset-0 z-50 select-none"
      style={{ backgroundColor: 'rgba(10, 16, 26, 0.42)' }}
      data-testid="hud-editor-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="HUD Layout Editor"
    >
      {/* Subtle full-screen alignment guide grid */}
      <div
        className="fixed inset-0 pointer-events-none opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)',
          backgroundSize: '10% 10%',
        }}
      />

      {/* Floating Inspector Bar (toggleable Top / Bottom so user can drag buttons anywhere!) */}
      <div
        className={`fixed ${
          dockBottom ? 'bottom-3' : 'top-3'
        } left-1/2 -translate-x-1/2 w-[94vw] max-w-2xl rounded-2xl px-4 py-2.5 text-slate-100 pointer-events-auto z-20`}
        style={{
          backgroundColor: 'rgba(18, 28, 42, 0.94)',
          border: '1px solid rgba(255, 255, 255, 0.22)',
          boxShadow: '0 14px 36px rgba(4, 8, 16, 0.58)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-slate-400">
              Mode Edit HUD Bebas · Geser Tombol Kemana Saja
            </div>
            <div className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
              <span>Dipilih:</span>
              <span className="text-[#93c5fd]">{HUD_CONTROL_LABELS[selectedId]}</span>
              <span className="font-mono-num text-[11px] text-slate-400">
                ({Math.round(selectedTransform.xPct * 100)}%, {Math.round(selectedTransform.yPct * 100)}%)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setDockBottom((v) => !v)}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-sky-200 border border-sky-400/30 cursor-pointer"
            >
              {dockBottom ? 'Panel Atas' : 'Panel Bawah'}
            </button>
            <button
              type="button"
              onClick={() => {
                const def = createDefaultHudTransforms()[selectedId];
                updateControlTransform(selectedId, def);
              }}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/15 cursor-pointer"
            >
              Reset Tombol
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  hudGlobalScale: 1,
                  hudGlobalOpacity: 0.92,
                  hudTransforms: createDefaultHudTransforms(),
                })
              }
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/15 cursor-pointer"
            >
              Reset Semua
            </button>
            <button
              type="button"
              onClick={onDone}
              className="px-3.5 py-1 rounded-full text-[11px] font-bold bg-[#e05641] hover:bg-[#eb6550] text-white cursor-pointer"
            >
              Selesai
            </button>
          </div>
        </div>

        {/* Selected Button Size & Opacity Sliders */}
        <div className="grid grid-cols-2 gap-3 pt-1 border-t border-white/10">
          <div className="space-y-0.5">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300">Ukuran</span>
              <span className="font-mono-num text-[#93c5fd] font-bold">
                {Math.round(selectedTransform.scale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.65}
              max={1.45}
              step={0.05}
              value={selectedTransform.scale}
              onChange={(e) =>
                updateControlTransform(selectedId, { scale: Number(e.target.value) })
              }
              className="w-full accent-[#60a5fa] cursor-pointer"
            />
          </div>

          <div className="space-y-0.5">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-300">Transparansi</span>
              <span className="font-mono-num text-[#93c5fd] font-bold">
                {Math.round(selectedTransform.opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.25}
              max={1.0}
              step={0.05}
              value={selectedTransform.opacity}
              onChange={(e) =>
                updateControlTransform(selectedId, { opacity: Number(e.target.value) })
              }
              className="w-full accent-[#60a5fa] cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Freely Draggable Joystick anywhere on screen */}
      <div
        data-hud-edit-id="joystick"
        {...makeDragHandlers('joystick')}
        style={styleFor('joystick')}
        className="fixed w-[112px] h-[112px] rounded-full touch-joystick-base flex items-center justify-center cursor-grab active:cursor-grabbing z-10"
      >
        <div className="w-12 h-12 rounded-full touch-joystick-knob flex items-center justify-center text-[9px] font-bold text-white uppercase">
          Move
        </div>
      </div>

      {/* All 8 Action Buttons freely draggable anywhere across the full viewport */}
      {CONTROL_PREFS.map((ctrl) => (
        <div
          key={ctrl.id}
          data-hud-edit-id={ctrl.id}
          {...makeDragHandlers(ctrl.id)}
          style={styleFor(ctrl.id)}
          className={`fixed ${ctrl.sizeClass} rounded-full ${ctrl.btnClass} pointer-events-auto flex items-center justify-center text-white uppercase cursor-grab active:cursor-grabbing z-10`}
        >
          {ctrl.label}
        </div>
      ))}
    </div>
  );
}
