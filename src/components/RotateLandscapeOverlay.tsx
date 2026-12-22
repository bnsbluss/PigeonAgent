interface RotateLandscapeOverlayProps {
  onRequestLandscapeFullscreen: () => void;
}

export function RotateLandscapeOverlay({
  onRequestLandscapeFullscreen,
}: RotateLandscapeOverlayProps) {
  return (
    <div
      data-testid="rotate-landscape-overlay"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center text-slate-100"
      style={{
        background:
          'radial-gradient(circle at 50% 36%, #243850 0%, #152233 58%, #0c1420 100%)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Rotate device to landscape mode"
    >
      <div className="max-w-xs flex flex-col items-center">
        {/* Stylized Phone Rotation Icon */}
        <div className="mb-5 w-20 h-20 rounded-2xl flex items-center justify-center bg-slate-900/60 border border-sky-300/30">
          <svg
            viewBox="0 0 64 64"
            className="w-12 h-12 text-[#93c5fd]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {/* Horizontal landscape phone */}
            <rect x="8" y="20" width="48" height="28" rx="5" />
            <circle cx="50" cy="34" r="1.8" fill="currentColor" />
            {/* Curved rotate arrow above */}
            <path d="M22 12a14 14 0 0 1 20 0" />
            <polyline points="39 8 43 13 37 14" />
          </svg>
        </div>

        <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-sky-300 mb-1">
          Mode Landscape Wajib
        </div>
        <h2 className="font-display text-3xl font-extrabold uppercase tracking-wide text-white mb-2">
          Putar Layar ke Landscape
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed mb-6">
          Pigeon Agents dirancang untuk tampilan layar horizontal (landscape) agar kontrol dan bidikan lebih nyaman.
        </p>

        <button
          type="button"
          onClick={onRequestLandscapeFullscreen}
          className="px-6 py-3 rounded-full bg-[#e05641] hover:bg-[#eb6550] text-white font-display text-xl tracking-wider font-bold uppercase cursor-pointer shadow-lg"
        >
          Kunci Landscape Fullscreen
        </button>
      </div>
    </div>
  );
}
