import type { DifficultyMode } from '../game/types';

interface TitleOverlayProps {
  difficulty: DifficultyMode;
  bestScore: number;
  onSelectDifficulty: (mode: DifficultyMode) => void;
  onStart: () => void;
  onOpenMultiplayer: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onOpenExit: () => void;
}

export function TitleOverlay({
  difficulty,
  bestScore,
  onSelectDifficulty,
  onStart,
  onOpenMultiplayer,
  onOpenSettings,
  onOpenHelp,
  onOpenExit,
}: TitleOverlayProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none"
      style={{
        background:
          'linear-gradient(95deg, rgba(16, 24, 36, 0.76) 0%, rgba(16, 24, 36, 0.44) 44%, rgba(16, 24, 36, 0.04) 78%, rgba(16, 24, 36, 0) 100%)',
      }}
    >
      {/* Top safe margin */}
      <div className="px-6 pt-5 sm:px-10 sm:pt-7 [@media(max-height:480px)]:pt-2 flex items-center justify-between">
        {bestScore > 0 ? (
          <div className="text-xs sm:text-sm font-medium text-slate-200/90 hud-text-stroke flex items-center gap-2">
            <span>Best Score</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num font-bold text-white">
              {bestScore.toLocaleString()}
            </span>
          </div>
        ) : (
          <div />
        )}
      </div>

      {/* Main Left-Third Title Lockup & 5-Item Main Menu */}
      <div className="px-6 sm:px-10 md:px-14 [@media(max-height:480px)]:px-8 max-w-md pointer-events-auto">
        {/* Bespoke inline SVG Title Crest & Stencil Lockup */}
        <div className="mb-3.5 [@media(max-height:480px)]:mb-2">
          <svg
            viewBox="0 0 420 122"
            className="w-full max-w-[340px] sm:max-w-[370px] [@media(max-height:480px)]:max-w-[235px] h-auto overflow-visible"
            role="img"
            aria-label="Pigeon Agents"
          >
            {/* Smooth stylized pigeon silhouette emblem */}
            <g transform="translate(2, 10)">
              <path
                d="M36 12 C48 8, 60 14, 61 26 C61 34, 56 39, 68 56 C72 64, 62 79, 44 82 C25 84, 12 72, 13 55 C14 40, 25 29, 29 21 C31 16, 33 13, 36 12 Z"
                fill="#8b9bae"
                stroke="#0f172a"
                strokeWidth="2.5"
              />
              <path
                d="M31 33 C42 32, 53 33, 58 42 C46 46, 33 45, 25 40 Z"
                fill="#3a7266"
              />
              <path
                d="M21 51 C37 47, 55 51, 63 60 C52 67, 34 67, 19 60 Z"
                fill="#374151"
              />
              <path
                d="M24 65 C37 63, 50 65, 55 71 C45 75, 32 75, 23 71 Z"
                fill="#1f2937"
              />
              <polygon points="59,19 76,24 58,27" fill="#1e242c" />
              <circle cx="51" cy="20" r="3.2" fill="#f59e0b" />
              <circle cx="51.7" cy="20" r="1.4" fill="#0f172a" />
              <line x1="31" y1="82" x2="27" y2="96" stroke="#dc5c47" strokeWidth="4" strokeLinecap="round" />
              <line x1="47" y1="82" x2="51" y2="96" stroke="#dc5c47" strokeWidth="4" strokeLinecap="round" />
              <circle
                cx="51"
                cy="20"
                r="10"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="1.4"
                strokeDasharray="3 3"
                opacity="0.75"
              />
            </g>

            <text
              x="92"
              y="60"
              fill="#f8fafc"
              stroke="#0f172a"
              strokeWidth="4"
              style={{
                paintOrder: 'stroke fill',
                fontFamily: "'Barlow Condensed', system-ui, sans-serif",
                fontWeight: 800,
                fontSize: '56px',
                letterSpacing: '0.03em',
              }}
            >
              PIGEON
            </text>
            <text
              x="94"
              y="104"
              fill="#93c5fd"
              stroke="#0f172a"
              strokeWidth="3.5"
              style={{
                paintOrder: 'stroke fill',
                fontFamily: "'Barlow Condensed', system-ui, sans-serif",
                fontWeight: 800,
                fontSize: '44px',
                letterSpacing: '0.14em',
              }}
            >
              AGENTS
            </text>
          </svg>
        </div>

        {/* Difficulty Segmented Selector */}
        <div
          className="inline-flex items-center gap-1 p-1 rounded-full mb-4 [@media(max-height:480px)]:mb-2"
          style={{
            backgroundColor: 'rgba(15, 23, 36, 0.68)',
            border: '1px solid rgba(255, 255, 255, 0.22)',
          }}
          role="group"
          aria-label="Difficulty"
        >
          {(['standard', 'veteran'] as const).map((mode) => {
            const active = difficulty === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onSelectDifficulty(mode)}
                className={`px-4 py-1 [@media(max-height:480px)]:py-0.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                {mode === 'standard' ? 'Standard' : 'Veteran'}
              </button>
            );
          })}
        </div>

        {/* 5-Button Main Menu Stack: New Game, Multiplayer, Setting, Help, Exit */}
        <nav className="flex flex-col gap-2 [@media(max-height:480px)]:gap-1.5 w-full max-w-[270px] [@media(max-height:480px)]:max-w-[240px]" aria-label="Main Menu">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="w-full px-6 py-3 [@media(max-height:480px)]:py-1.5 rounded-full bg-[#e05641] hover:bg-[#eb6550] active:scale-[0.98] text-white font-display text-2xl [@media(max-height:480px)]:text-lg tracking-wider font-bold uppercase shadow-lg cursor-pointer transition-transform text-left flex items-center justify-between focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
            style={{
              boxShadow: '0 10px 24px rgba(15, 23, 36, 0.48)',
            }}
          >
            <span>New Game</span>
            <svg viewBox="0 0 24 24" className="w-5 h-5 [@media(max-height:480px)]:w-4 [@media(max-height:480px)]:h-4" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </button>

          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="w-full px-5 py-2.5 [@media(max-height:480px)]:py-1.5 rounded-full text-white font-display text-xl [@media(max-height:480px)]:text-base tracking-wider font-bold uppercase cursor-pointer transition-colors text-left flex items-center justify-between hover:bg-white/15"
            style={{
              backgroundColor: 'rgba(18, 28, 42, 0.68)',
              border: '1px solid rgba(255, 255, 255, 0.24)',
            }}
          >
            <span>Multiplayer</span>
            <span className="text-[10px] font-sans font-semibold tracking-wider px-2 py-0.5 rounded-full bg-sky-400/20 text-sky-200 border border-sky-300/30">
              SOON
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full px-5 py-2.5 [@media(max-height:480px)]:py-1.5 rounded-full text-white font-display text-xl [@media(max-height:480px)]:text-base tracking-wider font-bold uppercase cursor-pointer transition-colors text-left flex items-center justify-between hover:bg-white/15"
            style={{
              backgroundColor: 'rgba(18, 28, 42, 0.68)',
              border: '1px solid rgba(255, 255, 255, 0.24)',
            }}
          >
            <span>Setting</span>
            <svg viewBox="0 0 24 24" className="w-4 h-4 opacity-80" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 010 4h-.09c-.66 0-1.25.4-1.51 1z" />
            </svg>
          </button>

          <button
            type="button"
            onClick={onOpenHelp}
            className="w-full px-5 py-2.5 [@media(max-height:480px)]:py-1.5 rounded-full text-white font-display text-xl [@media(max-height:480px)]:text-base tracking-wider font-bold uppercase cursor-pointer transition-colors text-left flex items-center justify-between hover:bg-white/15"
            style={{
              backgroundColor: 'rgba(18, 28, 42, 0.68)',
              border: '1px solid rgba(255, 255, 255, 0.24)',
            }}
          >
            <span>Help</span>
            <svg viewBox="0 0 24 24" className="w-4 h-4 opacity-80" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <path d="M9.1 9a3 3 0 015.8 1c0 2-3 2.5-3 4" strokeLinecap="round" />
              <circle cx="12" cy="17.5" r="0.8" fill="currentColor" />
            </svg>
          </button>

          <button
            type="button"
            onClick={onOpenExit}
            className="w-full px-5 py-2 [@media(max-height:480px)]:py-1 rounded-full text-slate-200 hover:text-white font-display text-lg [@media(max-height:480px)]:text-sm tracking-wider font-bold uppercase cursor-pointer transition-colors text-left flex items-center justify-between hover:bg-rose-500/20"
            style={{
              backgroundColor: 'rgba(18, 28, 42, 0.56)',
              border: '1px solid rgba(255, 255, 255, 0.16)',
            }}
          >
            <span>Exit</span>
            <svg viewBox="0 0 24 24" className="w-4 h-4 opacity-75" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" strokeLinecap="round" />
              <polyline points="16 17 21 12 16 7" strokeLinecap="round" strokeLinejoin="round" />
              <line x1="21" y1="12" x2="9" y2="12" strokeLinecap="round" />
            </svg>
          </button>
        </nav>
      </div>

      {/* Single flat control-hint line in bottom safe margin */}
      <div className="px-6 pb-4 sm:px-10 sm:pb-5 [@media(max-height:480px)]:pb-2">
        <p className="text-[11px] sm:text-[13px] [@media(max-height:480px)]:text-[10px] text-slate-100/85 hud-text-stroke tracking-wide">
          WASD Move · C Wall Cover · V / Ctrl Dodge Roll · E Eat Bread / Peck · RMB Binoculars · LMB Shoot · Space Flap · R Reload
        </p>
      </div>
    </div>
  );
}
