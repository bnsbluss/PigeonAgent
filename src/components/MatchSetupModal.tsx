import { MAP_ORDER, MAPS } from '../game/maps';
import { getMissionConfig } from '../game/rules';
import type { DifficultyMode, MapId } from '../game/types';

interface MatchSetupModalProps {
  selectedMapId: MapId;
  selectedDifficulty: DifficultyMode;
  onSelectMap: (mapId: MapId) => void;
  onSelectDifficulty: (difficulty: DifficultyMode) => void;
  onLaunch: () => void;
  onClose: () => void;
}

const DIFFICULTY_ITEMS: Array<{
  id: DifficultyMode;
  label: string;
  desc: string;
  accent: string;
}> = [
  {
    id: 'easy',
    label: 'Easy',
    desc: '5 Agen · Reaksi santai',
    accent: '#4ade80',
  },
  {
    id: 'standard',
    label: 'Standard',
    desc: '7 Agen · Taktik seimbang',
    accent: '#60a5fa',
  },
  {
    id: 'veteran',
    label: 'Veteran',
    desc: '8 Agen · Akurasi tinggi',
    accent: '#f87171',
  },
];

export function MatchSetupModal({
  selectedMapId,
  selectedDifficulty,
  onSelectMap,
  onSelectDifficulty,
  onLaunch,
  onClose,
}: MatchSetupModalProps) {
  const activeMap = MAPS[selectedMapId];
  const cfg = getMissionConfig(1, selectedDifficulty);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(10, 16, 26, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Match Setup"
      data-testid="match-setup-modal"
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl overflow-hidden text-slate-100"
        style={{
          backgroundColor: 'rgba(18, 28, 42, 0.96)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          boxShadow: '0 24px 60px rgba(4, 8, 16, 0.75)',
        }}
      >
        {/* Header */}
        <div className="px-5 py-3.5 [@media(max-height:480px)]:py-2 border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              Persiapan Misi · 5 Arena &amp; 5 Senjata
            </div>
            <h2 className="font-display text-2xl sm:text-3xl [@media(max-height:480px)]:text-xl font-extrabold uppercase tracking-wide text-white leading-none">
              Pilih Map &amp; Tingkat Kesulitan
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup persiapan misi"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer border border-white/15 shrink-0"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 [@media(max-height:480px)]:p-3 overflow-y-auto space-y-4 [@media(max-height:480px)]:space-y-2.5">
          {/* 5-Map Grid Picker */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-widest text-[#93c5fd]">
                1. Pilih Arena Pertempuran (5 Map)
              </span>
              <span className="text-[11px] text-slate-300 hidden sm:inline">
                {activeMap.wires.length} Kabel Listrik · {activeMap.outerBuildings.filter((b) => b.perchable).length} Gedung Luar
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {MAP_ORDER.map((id) => {
                const map = MAPS[id];
                const active = selectedMapId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-map-id={id}
                    onClick={() => onSelectMap(id)}
                    className={`group rounded-xl overflow-hidden text-left transition-all cursor-pointer flex flex-col ${
                      active
                        ? 'ring-2 ring-white scale-[1.01]'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      backgroundColor: active
                        ? 'rgba(35, 55, 86, 0.92)'
                        : 'rgba(13, 21, 34, 0.85)',
                      border: active
                        ? `1px solid ${map.accentHex}`
                        : '1px solid rgba(255, 255, 255, 0.12)',
                    }}
                  >
                    {/* Atmospheric preview strip */}
                    <div
                      className="h-12 [@media(max-height:480px)]:h-8 w-full relative flex items-end justify-between px-2 py-1"
                      style={{ background: map.previewGradient }}
                    >
                      <span
                        className="text-[9px] font-bold tracking-wider uppercase px-1.5 py-0.5 rounded bg-slate-950/65 text-white"
                      >
                        {map.badge}
                      </span>
                      {active && (
                        <span className="w-2.5 h-2.5 rounded-full bg-white shadow" />
                      )}
                    </div>
                    <div className="p-2 [@media(max-height:480px)]:p-1.5 flex-1">
                      <div className="text-xs font-bold text-white leading-tight">
                        {map.name}
                      </div>
                      <div className="text-[10px] text-slate-300/85 leading-snug mt-0.5 line-clamp-2 [@media(max-height:480px)]:hidden">
                        {map.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3-Difficulty Picker */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-widest text-[#93c5fd]">
                2. Pilih Tingkat Kesulitan (Difficulty)
              </span>
              <span className="text-[11px] font-mono-num text-slate-300">
                Target: {cfg.rivalCount} Agen · {Math.floor(cfg.matchDurationSec / 60)}m
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {DIFFICULTY_ITEMS.map((item) => {
                const active = selectedDifficulty === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-difficulty={item.id}
                    onClick={() => onSelectDifficulty(item.id)}
                    className={`rounded-xl px-3 py-2.5 [@media(max-height:480px)]:py-1.5 text-left transition-all cursor-pointer ${
                      active ? 'ring-2 ring-white/90' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      backgroundColor: active
                        ? 'rgba(42, 66, 104, 0.92)'
                        : 'rgba(13, 21, 34, 0.85)',
                      border: active
                        ? `1px solid ${item.accent}`
                        : '1px solid rgba(255, 255, 255, 0.14)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display text-lg [@media(max-height:480px)]:text-base font-extrabold uppercase tracking-wide text-white leading-none">
                        {item.label}
                      </span>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.accent }}
                      />
                    </div>
                    <div className="text-[11px] [@media(max-height:480px)]:text-[10px] text-slate-300 mt-1">
                      {item.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-5 py-3 [@media(max-height:480px)]:py-2 border-t border-white/10 bg-slate-950/45 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-300 truncate hidden sm:block">
            Arena: <strong className="text-white">{activeMap.name}</strong> ·{' '}
            <strong className="text-sky-300 uppercase">{selectedDifficulty}</strong>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 [@media(max-height:480px)]:py-1.5 rounded-full text-xs sm:text-sm font-semibold text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 border border-white/15 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              data-launch-match="true"
              onClick={onLaunch}
              className="px-6 py-2 [@media(max-height:480px)]:py-1.5 rounded-full bg-[#e05641] hover:bg-[#eb6550] active:scale-[0.98] text-white font-display text-lg [@media(max-height:480px)]:text-base font-bold uppercase tracking-wider cursor-pointer shadow-lg flex items-center gap-2"
            >
              <span>Mulai Misi</span>
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
