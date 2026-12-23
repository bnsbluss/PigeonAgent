import { formatMatchTimer } from '../game/rules';
import type { GamePhase, RunSummary } from '../game/types';

interface StatusModalProps {
  phase: GamePhase;
  summary: RunSummary | null;
  mission: number;
  mapName?: string;
  score: number;
  agentsRemaining: number;
  onResume: () => void;
  onRestart: () => void;
  onNextMission: () => void;
  onTitle: () => void;
  onOpenSettings: () => void;
}

export function StatusModal({
  phase,
  summary,
  mission,
  mapName,
  score,
  agentsRemaining,
  onResume,
  onRestart,
  onNextMission,
  onTitle,
  onOpenSettings,
}: StatusModalProps) {
  if (phase !== 'paused' && phase !== 'gameover') return null;

  const isVictory = phase === 'gameover' && summary?.outcome === 'victory';
  const isDefeat = phase === 'gameover' && summary?.outcome === 'defeat';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(11, 18, 28, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label={
        phase === 'paused'
          ? 'Game Paused'
          : isVictory
            ? 'Mission Complete'
            : 'Mission Failed'
      }
    >
      <div
        className="w-full max-w-md rounded-2xl p-6 sm:p-7 text-slate-100"
        style={{
          backgroundColor: 'rgba(22, 32, 46, 0.96)',
          border: '1px solid rgba(255, 255, 255, 0.18)',
          boxShadow: '0 22px 60px rgba(6, 10, 18, 0.65)',
        }}
      >
        {/* Header */}
        <div className="mb-5">
          <div className="text-xs font-semibold tracking-widest uppercase text-slate-400 mb-1">
            Op {summary?.mission ?? mission} · {summary?.mapName ?? mapName ?? 'Downtown Rooftop'}
          </div>
          <h2
            className={`font-display text-4xl font-extrabold tracking-wide uppercase leading-none ${
              isVictory
                ? 'text-[#86efac]'
                : isDefeat
                  ? 'text-[#ff7866]'
                  : 'text-white'
            }`}
          >
            {phase === 'paused'
              ? 'Paused'
              : isVictory
                ? 'Rooftop Cleared'
                : summary?.defeatReason === 'timeout'
                  ? 'Time Expired'
                  : 'Cover Blown'}
          </h2>
          {isDefeat && (
            <p className="text-sm text-slate-300 mt-2">
              {summary?.defeatReason === 'timeout'
                ? 'The rival agents slipped away before extraction.'
                : 'A rival pigeon agent took you out on the rooftop.'}
            </p>
          )}
          {isVictory && (
            <p className="text-sm text-slate-300 mt-2">
              Every rival undercover pigeon on the roof has been neutralized.
            </p>
          )}
        </div>

        {/* Stat Tiles (2–3 clean tabular-nums metrics) */}
        <div className="grid grid-cols-3 gap-2.5 mb-6">
          {phase === 'paused' ? (
            <>
              <div className="rounded-xl p-3 bg-slate-900/70 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Agents Left
                </div>
                <div className="font-mono-num text-xl font-bold text-white mt-0.5">
                  {agentsRemaining}
                </div>
              </div>
              <div className="rounded-xl p-3 bg-slate-900/70 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Score
                </div>
                <div className="font-mono-num text-xl font-bold text-white mt-0.5">
                  {score}
                </div>
              </div>
              <div className="rounded-xl p-3 bg-slate-900/70 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Mission
                </div>
                <div className="font-mono-num text-xl font-bold text-white mt-0.5">
                  #{mission}
                </div>
              </div>
            </>
          ) : isVictory && summary ? (
            <>
              <div className="rounded-xl p-3 bg-slate-900/70 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Clear Time
                </div>
                <div className="font-mono-num text-xl font-bold text-white mt-0.5">
                  {formatMatchTimer(summary.clearTimeSec)}
                </div>
              </div>
              <div className="rounded-xl p-3 bg-slate-900/70 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Score / Best
                </div>
                <div className="font-mono-num text-lg font-bold text-white mt-0.5">
                  {summary.score}
                </div>
                <div className="font-mono-num text-[11px] text-slate-400">
                  Best {summary.bestScore}
                </div>
              </div>
              <div className="rounded-xl p-3 bg-slate-900/70 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Civilians
                </div>
                <div className="font-mono-num text-xl font-bold text-white mt-0.5">
                  {summary.civiliansSpared}/{summary.totalCivilians}
                </div>
              </div>
            </>
          ) : summary ? (
            <>
              <div className="rounded-xl p-3 bg-slate-900/70 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Neutralized
                </div>
                <div className="font-mono-num text-xl font-bold text-white mt-0.5">
                  {summary.eliminatedRivals}
                </div>
              </div>
              <div className="rounded-xl p-3 bg-slate-900/70 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Rivals Left
                </div>
                <div className="font-mono-num text-xl font-bold text-white mt-0.5">
                  {summary.rivalsRemaining}
                </div>
              </div>
              <div className="rounded-xl p-3 bg-slate-900/70 border border-white/10">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Score / Best
                </div>
                <div className="font-mono-num text-lg font-bold text-white mt-0.5">
                  {summary.score}
                </div>
                <div className="font-mono-num text-[11px] text-slate-400">
                  Best {summary.bestScore}
                </div>
              </div>
            </>
          ) : null}
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          {phase === 'paused' && (
            <>
              <button
                type="button"
                onClick={onResume}
                className="flex-1 px-5 py-2.5 rounded-full bg-[#3866a8] hover:bg-[#4679c4] text-white font-semibold text-sm cursor-pointer transition-colors whitespace-nowrap"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="px-4 py-2.5 rounded-full bg-slate-700/80 hover:bg-slate-600 text-white font-semibold text-sm cursor-pointer transition-colors whitespace-nowrap"
              >
                Setting
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="px-4 py-2.5 rounded-full bg-slate-700/80 hover:bg-slate-600 text-white font-semibold text-sm cursor-pointer transition-colors whitespace-nowrap"
              >
                Restart
              </button>
              <button
                type="button"
                onClick={onTitle}
                className="px-4 py-2.5 rounded-full bg-transparent border border-white/25 hover:border-white/50 text-slate-200 font-semibold text-sm cursor-pointer transition-colors whitespace-nowrap"
              >
                Title
              </button>
            </>
          )}

          {isVictory && (
            <>
              <button
                type="button"
                data-start="true"
                onClick={onNextMission}
                className="flex-1 px-5 py-2.5 rounded-full bg-[#e05641] hover:bg-[#eb6550] text-white font-semibold text-sm cursor-pointer transition-colors whitespace-nowrap"
              >
                Next Mission
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="px-5 py-2.5 rounded-full bg-slate-700/80 hover:bg-slate-600 text-white font-semibold text-sm cursor-pointer transition-colors whitespace-nowrap"
              >
                Replay
              </button>
              <button
                type="button"
                onClick={onTitle}
                className="px-4 py-2.5 rounded-full bg-transparent border border-white/25 hover:border-white/50 text-slate-200 font-semibold text-sm cursor-pointer transition-colors whitespace-nowrap"
              >
                Title
              </button>
            </>
          )}

          {isDefeat && (
            <>
              <button
                type="button"
                data-start="true"
                onClick={onRestart}
                className="flex-1 px-5 py-2.5 rounded-full bg-[#e05641] hover:bg-[#eb6550] text-white font-semibold text-sm cursor-pointer transition-colors whitespace-nowrap"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={onTitle}
                className="px-5 py-2.5 rounded-full bg-transparent border border-white/25 hover:border-white/50 text-slate-200 font-semibold text-sm cursor-pointer transition-colors whitespace-nowrap"
              >
                Title
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
