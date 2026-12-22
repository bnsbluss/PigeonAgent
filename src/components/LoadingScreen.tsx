import { useEffect, useState } from 'react';

interface LoadingScreenProps {
  onComplete: () => void;
}

const LOADING_STAGES: Array<{ threshold: number; label: string; detail: string }> = [
  { threshold: 0, label: 'Initializing 3D Engine', detail: 'Babylon.js WebGL renderer & shaders' },
  { threshold: 22, label: 'Loading Rooftop Assets', detail: 'Concrete grid, parapets & city skyline' },
  { threshold: 48, label: 'Sculpting Pigeon Models', detail: 'Smooth plumage & articulated wings' },
  { threshold: 74, label: 'Deploying Undercover Flock', detail: 'Civilian flock, rival agents & bread crumbs' },
  { threshold: 94, label: 'Calibrating Optics & Audio', detail: 'Ready for rooftop deployment' },
];

export function LoadingScreen({ onComplete }: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    let rafId = 0;
    let doneTimer = 0;
    const startMs = performance.now();
    const durationMs = 1300;

    const tick = (now: number) => {
      const elapsed = now - startMs;
      const t = Math.min(1, elapsed / durationMs);
      // Eased loading progress with slight realistic asset micro-steps
      const eased = 1 - Math.pow(1 - t, 2.2);
      const pct = Math.min(100, Math.round(eased * 100));
      setProgress(pct);

      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setFadingOut(true);
        doneTimer = window.setTimeout(() => {
          onComplete();
        }, 260);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  let currentStage = LOADING_STAGES[0];
  for (const stage of LOADING_STAGES) {
    if (progress >= stage.threshold) {
      currentStage = stage;
    }
  }

  return (
    <div
      data-testid="loading-screen"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 transition-opacity duration-250 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 34%, #243850 0%, #152233 56%, #0c1420 100%)',
      }}
      role="status"
      aria-live="polite"
      aria-label="Loading game assets"
    >
      <div className="w-full max-w-md flex flex-col items-center text-center">
        {/* Emblem */}
        <div className="mb-5 relative">
          <svg
            viewBox="0 0 110 110"
            className="w-20 h-20 sm:w-24 sm:h-24"
            aria-hidden="true"
          >
            <circle
              cx="55"
              cy="55"
              r="48"
              fill="rgba(255,255,255,0.04)"
              stroke="rgba(147, 197, 253, 0.25)"
              strokeWidth="2"
            />
            <circle
              cx="55"
              cy="55"
              r="48"
              fill="none"
              stroke="#60a5fa"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={`${Math.round((progress / 100) * 301)} 302`}
              transform="rotate(-90 55 55)"
            />
            {/* Smooth stylized pigeon silhouette */}
            <g transform="translate(20, 16) scale(0.84)">
              <path
                d="M36 14 C48 10, 60 16, 61 28 C61 36, 56 41, 66 56 C70 63, 62 76, 44 79 C26 81, 14 70, 15 54 C16 40, 26 30, 30 22 C31 18, 33 15, 36 14 Z"
                fill="#94a3b8"
                stroke="#0f172a"
                strokeWidth="2.5"
              />
              <path
                d="M32 34 C42 33, 52 34, 57 42 C46 46, 34 45, 27 41 Z"
                fill="#3b7a6c"
              />
              <path
                d="M24 52 C38 49, 54 52, 62 60 C52 66, 36 66, 22 60 Z"
                fill="#475569"
              />
              <polygon points="60,21 76,26 58,29" fill="#1e293b" />
              <circle cx="52" cy="22" r="3.2" fill="#f59e0b" />
              <circle cx="52.6" cy="22" r="1.4" fill="#0f172a" />
            </g>
          </svg>
        </div>

        {/* Title */}
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-wider text-white leading-none">
          PIGEON <span className="text-[#93c5fd]">AGENTS</span>
        </h1>
        <p className="text-xs uppercase tracking-[0.22em] text-slate-400 mt-1.5 mb-7">
          Rooftop Tactical Stealth
        </p>

        {/* Progress Bar */}
        <div className="w-full">
          <div className="flex items-baseline justify-between text-xs mb-2">
            <span className="font-semibold text-slate-100">{currentStage.label}</span>
            <span className="font-mono-num font-bold text-[#93c5fd]">{progress}%</span>
          </div>
          <div
            className="w-full h-2.5 rounded-full overflow-hidden"
            style={{
              backgroundColor: 'rgba(15, 23, 36, 0.85)',
              border: '1px solid rgba(255, 255, 255, 0.16)',
            }}
          >
            <div
              className="h-full rounded-full transition-[width] duration-75"
              style={{
                width: `${progress}%`,
                background: 'linear-gradient(90deg, #3b82f6 0%, #60a5fa 60%, #93c5fd 100%)',
              }}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-2.5 min-h-[16px]">
            {currentStage.detail}
          </p>
        </div>
      </div>
    </div>
  );
}
