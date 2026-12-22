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
  startX: number;
  startY: number;
  origDx: number;
  origDy: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function HudEditorOverlay({
  settings,
  onUpdateSettings,
  onDone,
}: HudEditorOverlayProps) {
  const [selectedId, setSelectedId] = useState<HudControlId>('fire');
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
          dx: clamp(patch.dx ?? cur.dx, -260, 260),
          dy: clamp(patch.dy ?? cur.dy, -260, 260),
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
      dragRef.current = {
        id,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        origDx: t.dx,
        origDy: t.dy,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId || drag.id !== id) return;
      e.stopPropagation();
      const nextDx = clamp(Math.round(drag.origDx + (e.clientX - drag.startX)), -260, 260);
      const nextDy = clamp(Math.round(drag.origDy + (e.clientY - drag.startY)), -260, 260);
      updateControlTransform(id, { dx: nextDx, dy: nextDy });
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
    const effOpacity = clamp(t.opacity * settings.hudGlobalOpacity, 0.18, 1);
    return {
      transform: `translate3d(${t.dx}px, ${t.dy}px, 0) scale(${effScale})`,
      opacity: effOpacity,
      outline:
        selectedId === id
          ? '2px dashed rgba(147, 197, 253, 0.95)'
          : '1px dashed rgba(255, 255, 255, 0.25)',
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
      {/* Top Floating Inspector Bar */}
      <div className="fixed top-3 left-1/2 -translate-x-1/2 w-[94vw] max-w-2xl rounded-2xl px-4 py-3 text-slate-100 pointer-events-auto"
        style={{
          backgroundColor: 'rgba(18, 28, 42, 0.94)',
          border: '1px solid rgba(255, 255, 255, 0.22)',
          boxShadow: '0 14px 36px rgba(4, 8, 16, 0.58)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-slate-400">
              Mode Edit HUD · Geser Tombol Di Layar
            </div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <span>Dipilih:</span>
              <span className="text-[#93c5fd]">{HUD_CONTROL_LABELS[selectedId]}</span>
              <span className="font-mono-num text-[11px] text-slate-400">
                ({selectedTransform.dx}, {selectedTransform.dy})
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                updateControlTransform(selectedId, { dx: 0, dy: 0, scale: 1, opacity: 1 })
              }
              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/15 cursor-pointer"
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
              className="px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/15 cursor-pointer"
            >
              Reset Semua
            </button>
            <button
              type="button"
              onClick={onDone}
              className="px-4 py-1.5 rounded-full text-xs font-bold bg-[#e05641] hover:bg-[#eb6550] text-white cursor-pointer"
            >
              Selesai
            </button>
          </div>
        </div>

        {/* Selected Button Size & Opacity Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-white/10">
          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Ukuran Tombol</span>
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

          <div className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Transparansi Tombol</span>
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

      {/* Draggable Joystick Preview (matches TouchControls anchor) */}
      <div
        {...makeDragHandlers('joystick')}
        style={styleFor('joystick')}
        className="fixed bottom-16 left-5 sm:bottom-6 sm:left-7 [@media(max-height:480px)]:bottom-4 [@media(max-height:480px)]:left-6 w-[112px] h-[112px] rounded-full touch-joystick-base flex items-center justify-center cursor-grab active:cursor-grabbing"
      >
        <div className="w-12 h-12 rounded-full touch-joystick-knob flex items-center justify-center text-[9px] font-bold text-white uppercase">
          Move
        </div>
      </div>

      {/* Draggable Right Action Cluster (exact same anchors as TouchControls) */}
      <div className="fixed bottom-16 right-4 sm:bottom-6 sm:right-6 [@media(max-height:480px)]:bottom-3 [@media(max-height:480px)]:right-5 w-[212px] h-[228px] pointer-events-none">
        <div
          {...makeDragHandlers('fire')}
          style={styleFor('fire')}
          className="absolute bottom-1 right-1 w-[72px] h-[72px] rounded-full touch-round-btn-fire pointer-events-auto flex items-center justify-center text-white text-[10px] font-bold uppercase cursor-grab active:cursor-grabbing"
        >
          Fire
        </div>
        <div
          {...makeDragHandlers('flap')}
          style={styleFor('flap')}
          className="absolute bottom-[88px] right-2 w-[52px] h-[52px] rounded-full touch-round-btn pointer-events-auto flex items-center justify-center text-white text-[9px] font-semibold uppercase cursor-grab active:cursor-grabbing"
        >
          Flap
        </div>
        <div
          {...makeDragHandlers('zoom')}
          style={styleFor('zoom')}
          className="absolute bottom-[68px] right-[72px] w-[52px] h-[52px] rounded-full touch-round-btn pointer-events-auto flex items-center justify-center text-white text-[9px] font-semibold uppercase cursor-grab active:cursor-grabbing"
        >
          Zoom
        </div>
        <div
          {...makeDragHandlers('blend')}
          style={styleFor('blend')}
          className="absolute bottom-2 right-[86px] w-[50px] h-[50px] rounded-full touch-round-btn pointer-events-auto flex items-center justify-center text-white text-[9px] font-semibold uppercase cursor-grab active:cursor-grabbing"
        >
          Peck
        </div>
        <div
          {...makeDragHandlers('roll')}
          style={styleFor('roll')}
          className="absolute bottom-2 right-[144px] w-[50px] h-[50px] rounded-full touch-round-btn pointer-events-auto flex items-center justify-center text-white text-[9px] font-semibold uppercase cursor-grab active:cursor-grabbing"
        >
          Roll
        </div>
        <div
          {...makeDragHandlers('cover')}
          style={styleFor('cover')}
          className="absolute bottom-[62px] right-[136px] w-[50px] h-[50px] rounded-full touch-round-btn pointer-events-auto flex items-center justify-center text-white text-[9px] font-semibold uppercase cursor-grab active:cursor-grabbing"
        >
          Cover
        </div>
        <div
          {...makeDragHandlers('reload')}
          style={styleFor('reload')}
          className="absolute bottom-[134px] right-[66px] w-[44px] h-[44px] rounded-full touch-round-btn pointer-events-auto flex items-center justify-center text-white text-[8px] font-semibold uppercase cursor-grab active:cursor-grabbing"
        >
          Rld
        </div>
        <div
          {...makeDragHandlers('weapon')}
          style={styleFor('weapon')}
          className="absolute bottom-[122px] right-[124px] w-[44px] h-[44px] rounded-full touch-round-btn pointer-events-auto flex items-center justify-center text-white text-[8px] font-semibold uppercase cursor-grab active:cursor-grabbing"
        >
          Gun
        </div>
      </div>
    </div>
  );
}
