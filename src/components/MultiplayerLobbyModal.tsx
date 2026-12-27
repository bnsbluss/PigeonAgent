import { useState } from 'react';
import { MAP_ORDER, MAPS } from '../game/maps';
import type { MpConnectionStatus } from '../game/multiplayerClient';
import type {
  MultiplayerRoundResult,
  RoomSnapshot,
  RoomSummaryInfo,
} from '../game/multiplayerTypes';
import type { MapId } from '../game/types';

const ROUND_OPTIONS = [1, 2, 3, 4, 5] as const;

interface MultiplayerLobbyModalProps {
  connectionStatus: MpConnectionStatus;
  callsign: string;
  rooms: RoomSummaryInfo[];
  activeRoom: RoomSnapshot | null;
  localPlayerId: string | null;
  roundResult: MultiplayerRoundResult | null;
  errorMessage: string | null;
  onCallsignChange: (name: string) => void;
  onRefreshRooms: () => void;
  onCreateRoom: (mapId: MapId, fillBots: boolean, totalRounds: number) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onUpdateConfig: (cfg: { mapId?: MapId; fillBots?: boolean; totalRounds?: number }) => void;
  onStartMatch: () => void;
  onDismissRoundResult: () => void;
  onClose: () => void;
}

export function MultiplayerLobbyModal({
  connectionStatus,
  callsign,
  rooms,
  activeRoom,
  localPlayerId,
  roundResult,
  errorMessage,
  onCallsignChange,
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onUpdateConfig,
  onStartMatch,
  onDismissRoundResult,
  onClose,
}: MultiplayerLobbyModalProps) {
  const [selectedMap, setSelectedMap] = useState<MapId>(activeRoom?.mapId ?? 'downtown');
  const [fillBots, setFillBots] = useState<boolean>(activeRoom?.fillBots ?? true);
  const [totalRounds, setTotalRounds] = useState<number>(activeRoom?.totalRounds ?? 3);
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const isHost = Boolean(activeRoom && localPlayerId && activeRoom.hostId === localPlayerId);

  const handleCopyCode = () => {
    if (!activeRoom) return;
    try {
      void navigator.clipboard?.writeText(activeRoom.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors in sandboxed frames
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4"
      style={{ backgroundColor: 'rgba(9, 15, 25, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Multiplayer Lobby"
      data-testid="multiplayer-modal"
    >
      <div
        className="w-full max-w-3xl max-h-[94vh] flex flex-col rounded-2xl overflow-hidden text-slate-100"
        style={{
          backgroundColor: 'rgba(18, 28, 42, 0.97)',
          border: '1px solid rgba(255, 255, 255, 0.18)',
          boxShadow: '0 24px 64px rgba(4, 8, 16, 0.75)',
        }}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 [@media(max-height:480px)]:py-2 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                Online Multiplayer · 2–8 Pemain · 1–5 Ronde
              </span>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                  connectionStatus === 'connected'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                    : connectionStatus === 'disconnected'
                      ? 'bg-rose-500/20 text-rose-200 border border-rose-400/35'
                      : 'bg-amber-500/20 text-amber-200 border border-amber-400/35'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    connectionStatus === 'connected'
                      ? 'bg-emerald-400'
                      : connectionStatus === 'disconnected'
                        ? 'bg-rose-400'
                        : 'bg-amber-300'
                  }`}
                />
                {connectionStatus === 'connected'
                  ? 'Terhubung'
                  : connectionStatus === 'disconnected'
                    ? 'Menyambung Ulang...'
                    : 'Menyambung...'}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl [@media(max-height:480px)]:text-xl font-extrabold uppercase tracking-wide text-white leading-tight">
              {activeRoom ? `Lobi Room · ${activeRoom.code}` : 'Lobi Multiplayer Merpati'}
            </h2>
          </div>

          <button
            type="button"
            data-testid="mp-close-btn"
            onClick={activeRoom ? onLeaveRoom : onClose}
            aria-label={activeRoom ? 'Keluar Room' : 'Tutup Multiplayer'}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer border border-white/15 shrink-0"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Error Banner */}
        {errorMessage && (
          <div
            className="mx-4 sm:mx-6 mt-2.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-rose-100 bg-rose-500/20 border border-rose-400/40"
            role="alert"
          >
            {errorMessage}
          </div>
        )}

        {/* Body */}
        <div className="p-4 sm:p-5 [@media(max-height:480px)]:p-2.5 overflow-y-auto space-y-3.5 [@media(max-height:480px)]:space-y-2">
          {/* Final Series Champion / Round Result Banner */}
          {roundResult && (
            <div
              className="rounded-xl p-3.5 bg-gradient-to-r from-amber-950/65 via-emerald-950/60 to-slate-900/90 border border-amber-400/45"
              data-testid="mp-round-result"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
                    {roundResult.totalRounds > 1
                      ? `Seri ${roundResult.totalRounds} Ronde Selesai · Juara Akhir`
                      : `Ronde #${roundResult.roundNumber} Selesai`}
                  </div>
                  <div className="font-display text-2xl font-extrabold uppercase text-white">
                    Juara: {roundResult.winnerName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onDismissRoundResult}
                  className="px-3 py-1 rounded-full text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/15 cursor-pointer"
                >
                  Tutup Hasil
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs">
                {roundResult.standings.map((s, idx) => (
                  <div
                    key={s.id}
                    className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between ${
                      idx === 0
                        ? 'bg-amber-500/15 border-amber-400/45'
                        : 'bg-slate-950/60 border-white/10'
                    }`}
                  >
                    <span className="truncate font-semibold text-white">
                      {idx + 1}. {s.name}
                    </span>
                    <span className="font-mono-num text-amber-300 font-bold ml-1 shrink-0">
                      {s.roundWins}W · {s.kills}K
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!activeRoom ? (
            /* ==================== BROWSE / CREATE / JOIN VIEW ==================== */
            <div className="space-y-3.5 [@media(max-height:480px)]:space-y-2">
              {/* Callsign Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-slate-900/65 border border-white/10 rounded-xl p-3 [@media(max-height:480px)]:px-2.5 [@media(max-height:480px)]:py-1.5">
                <label
                  htmlFor="mp-callsign"
                  className="text-xs font-bold uppercase tracking-wider text-sky-200 shrink-0"
                >
                  Nama Agen
                </label>
                <input
                  id="mp-callsign"
                  type="text"
                  maxLength={18}
                  value={callsign}
                  onChange={(e) => onCallsignChange(e.target.value)}
                  placeholder="Contoh: HeavyRain"
                  className="flex-1 px-3 py-1.5 [@media(max-height:480px)]:py-1 rounded-lg bg-slate-950/80 border border-white/15 text-sm font-semibold text-white outline-none focus:border-sky-400"
                />
                <span className="hidden md:inline text-[11px] text-slate-400">
                  Terlihat di Deathcam &amp; Mode Hantu
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 [@media(max-height:480px)]:gap-2.5">
                {/* Left Column: Create Room */}
                <div className="rounded-xl p-3.5 [@media(max-height:480px)]:p-2.5 bg-slate-900/60 border border-white/10 flex flex-col justify-between gap-3 [@media(max-height:480px)]:gap-2">
                  <div className="space-y-2.5 [@media(max-height:480px)]:space-y-1.5">
                    <div className="text-xs font-bold uppercase tracking-widest text-[#93c5fd]">
                      Buat Room Baru
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {MAP_ORDER.map((id) => {
                        const m = MAPS[id];
                        const sel = selectedMap === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setSelectedMap(m.id)}
                            className={`px-2 py-1.5 [@media(max-height:480px)]:py-1 rounded-lg text-left text-[11px] font-bold transition-all cursor-pointer border ${
                              sel
                                ? 'bg-sky-600/35 border-sky-300 text-white'
                                : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-white/30'
                            }`}
                          >
                            <div className="truncate">{m.name}</div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Jumlah Ronde Selector (1..5) */}
                    <div className="rounded-lg bg-slate-950/55 border border-white/10 px-3 py-2 [@media(max-height:480px)]:px-2.5 [@media(max-height:480px)]:py-1.5">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold text-white">Jumlah Ronde</span>
                        <span className="text-[11px] font-mono-num font-bold text-amber-300">
                          {totalRounds} Ronde · Juara Akhir
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {ROUND_OPTIONS.map((n) => {
                          const active = totalRounds === n;
                          return (
                            <button
                              key={n}
                              type="button"
                              data-rounds-option={n}
                              onClick={() => setTotalRounds(n)}
                              className={`py-1 rounded-md font-mono-num text-xs font-extrabold cursor-pointer border transition-colors ${
                                active
                                  ? 'bg-[#e05641] border-amber-200/70 text-white'
                                  : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-white/35'
                              }`}
                            >
                              {n}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <label className="flex items-center justify-between gap-2 px-3 py-2 [@media(max-height:480px)]:px-2.5 [@media(max-height:480px)]:py-1.5 rounded-lg bg-slate-950/55 border border-white/10 cursor-pointer">
                      <div>
                        <div className="text-xs font-bold text-white">Isi Bot Agen (AI)</div>
                        <div className="text-[10px] text-slate-400 [@media(max-height:480px)]:hidden">
                          Lengkapi slot kosong dengan agen AI (bisa mulai 1+ pemain)
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={fillBots}
                        onChange={(e) => setFillBots(e.target.checked)}
                        className="w-4 h-4 accent-sky-500"
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    data-testid="mp-create-room"
                    disabled={connectionStatus !== 'connected'}
                    onClick={() => onCreateRoom(selectedMap, fillBots, totalRounds)}
                    className="w-full px-4 py-2.5 [@media(max-height:480px)]:py-1.5 rounded-full bg-[#e05641] hover:bg-[#eb6550] disabled:opacity-50 text-white font-display text-lg [@media(max-height:480px)]:text-base font-bold tracking-wider uppercase cursor-pointer transition-colors"
                  >
                    Buat Room
                  </button>
                </div>

                {/* Right Column: Join by Code + Active Rooms */}
                <div className="rounded-xl p-3.5 bg-slate-900/60 border border-white/10 flex flex-col gap-3">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-widest text-[#93c5fd] mb-1.5">
                      Gabung Dengan Kode Room
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={5}
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                        placeholder="KODE 5 HURUF"
                        data-testid="mp-join-code-input"
                        className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950/80 border border-white/15 text-sm font-mono-num font-bold tracking-widest uppercase text-white outline-none focus:border-sky-400"
                      />
                      <button
                        type="button"
                        data-testid="mp-join-code-btn"
                        disabled={connectionStatus !== 'connected' || joinCode.length < 4}
                        onClick={() => onJoinRoom(joinCode)}
                        className="px-4 py-1.5 rounded-lg bg-[#3866a8] hover:bg-[#4679c4] disabled:opacity-45 text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                      >
                        Gabung
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col min-h-[110px]">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold uppercase tracking-widest text-slate-300">
                        Room Aktif ({rooms.length})
                      </span>
                      <button
                        type="button"
                        onClick={onRefreshRooms}
                        className="text-[11px] font-semibold text-sky-300 hover:text-sky-200 cursor-pointer"
                      >
                        Segarkan
                      </button>
                    </div>

                    {rooms.length === 0 ? (
                      <div className="flex-1 rounded-lg bg-slate-950/45 border border-white/10 flex items-center justify-center p-3 text-center text-xs text-slate-400">
                        Belum ada room aktif. Buat room baru di sebelah kiri!
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                        {rooms.map((r) => (
                          <div
                            key={r.code}
                            className="px-2.5 py-2 rounded-lg bg-slate-950/65 border border-white/10 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono-num text-xs font-extrabold text-amber-300">
                                  {r.code}
                                </span>
                                <span className="text-xs font-bold text-white truncate">
                                  {MAPS[r.mapId]?.name ?? r.mapId}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-400">
                                Host: {r.hostName} · {r.playerCount}/{r.maxPlayers} · {r.totalRounds} Ronde ·{' '}
                                {r.status === 'playing' ? 'Berlangsung (Mode Hantu)' : 'Menunggu'}
                              </div>
                            </div>
                            <button
                              type="button"
                              data-join-room-code={r.code}
                              onClick={() => onJoinRoom(r.code)}
                              className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer shrink-0 ${
                                r.status === 'playing'
                                  ? 'bg-sky-500/25 hover:bg-sky-500/40 text-sky-200 border border-sky-400/45'
                                  : 'bg-[#3866a8] hover:bg-[#4679c4] text-white'
                              }`}
                            >
                              {r.status === 'playing' ? 'Masuk Hantu' : 'Gabung'}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* ==================== INSIDE ROOM WAITING LOBBY ==================== */
            <div className="space-y-3.5">
              {/* Top Room Code + Map Summary */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl p-3 bg-slate-900/70 border border-white/12">
                <div className="flex items-center gap-3">
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-slate-400">
                      Bagikan Kode Room
                    </div>
                    <div
                      className="font-mono-num text-2xl sm:text-3xl font-extrabold tracking-[0.18em] text-amber-300 leading-none mt-0.5"
                      data-testid="mp-room-code"
                    >
                      {activeRoom.code}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="px-3 py-1.5 rounded-full text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white border border-white/15 cursor-pointer"
                  >
                    {copied ? 'Tersalin!' : 'Salin Kode'}
                  </button>
                </div>

                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-widest text-amber-300 font-bold">
                    Seri {activeRoom.totalRounds} Ronde · Juara Akhir
                  </div>
                  <div className="text-sm font-bold text-white">
                    {MAPS[activeRoom.mapId]?.name}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {/* Players Roster */}
                <div className="rounded-xl p-3.5 bg-slate-900/60 border border-white/10">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase tracking-widest text-[#93c5fd]">
                      Pemain di Room ({activeRoom.players.length}/{activeRoom.maxPlayers})
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {activeRoom.fillBots ? '+ Bot Agen AI' : 'PvP Murni'}
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto" data-testid="mp-player-list">
                    {activeRoom.players.map((p) => (
                      <div
                        key={p.id}
                        className={`px-3 py-2 rounded-lg flex items-center justify-between text-xs border ${
                          p.id === localPlayerId
                            ? 'bg-sky-500/15 border-sky-400/40 text-white'
                            : 'bg-slate-950/55 border-white/10 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                          <span className="font-bold truncate">{p.name}</span>
                          {p.id === localPlayerId && (
                            <span className="text-[10px] text-sky-300">(Kamu)</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {(p.roundWins > 0 || p.kills > 0) && (
                            <span className="font-mono-num text-[11px] text-amber-300 font-bold">
                              {p.roundWins}W · {p.kills}K
                            </span>
                          )}
                          {p.isHost && (
                            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/35 text-[10px] font-bold uppercase">
                              Host
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Host Config & Match Rules */}
                <div className="rounded-xl p-3.5 bg-slate-900/60 border border-white/10 flex flex-col justify-between gap-3">
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold uppercase tracking-widest text-[#93c5fd]">
                      Pengaturan Arena {isHost ? '(Host)' : '(Diatur Host)'}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {MAP_ORDER.map((id) => {
                        const m = MAPS[id];
                        const active = activeRoom.mapId === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            disabled={!isHost}
                            onClick={() => onUpdateConfig({ mapId: m.id })}
                            className={`px-2 py-1.5 rounded-lg text-left text-[11px] font-bold transition-all border ${
                              active
                                ? 'bg-sky-600/35 border-sky-300 text-white'
                                : 'bg-slate-950/55 border-white/10 text-slate-300'
                            } ${isHost ? 'cursor-pointer hover:border-white/35' : 'opacity-75 cursor-default'}`}
                          >
                            <div className="truncate">{m.name}</div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Host Round Count Selector (1..5) */}
                    <div className="rounded-lg bg-slate-950/55 border border-white/10 px-3 py-2">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-semibold text-slate-200">Jumlah Ronde</span>
                        <span className="text-[11px] font-mono-num font-bold text-amber-300">
                          {activeRoom.totalRounds} Ronde
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {ROUND_OPTIONS.map((n) => {
                          const active = activeRoom.totalRounds === n;
                          return (
                            <button
                              key={n}
                              type="button"
                              disabled={!isHost}
                              data-host-rounds-option={n}
                              onClick={() => onUpdateConfig({ totalRounds: n })}
                              className={`py-1 rounded-md font-mono-num text-xs font-extrabold border transition-colors ${
                                active
                                  ? 'bg-[#e05641] border-amber-200/70 text-white'
                                  : 'bg-slate-900/80 border-white/10 text-slate-300'
                              } ${isHost ? 'cursor-pointer hover:border-white/35' : 'opacity-70 cursor-default'}`}
                            >
                              {n}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <label
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-950/55 border border-white/10 ${
                        isHost ? 'cursor-pointer' : 'opacity-75'
                      }`}
                    >
                      <span className="text-xs font-semibold text-slate-200">
                        Isi Bot Agen AI bila room kurang dari 4
                      </span>
                      <input
                        type="checkbox"
                        disabled={!isHost}
                        checked={activeRoom.fillBots}
                        onChange={(e) => onUpdateConfig({ fillBots: e.target.checked })}
                        className="w-4 h-4 accent-sky-500"
                      />
                    </label>

                    <div className="text-[11px] text-slate-300 leading-relaxed bg-sky-500/10 border border-sky-400/25 rounded-lg px-3 py-2">
                      Saat tereliminasi (termasuk 1 vs 1): <strong className="text-rose-300">Deathcam</strong> selalu tampil menunjukkan arah tembakan musuh, lalu melayang sebagai <strong className="text-sky-300">Hantu Burung</strong>!
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-3 [@media(max-height:480px)]:py-2 border-t border-white/10 bg-slate-950/45 flex items-center justify-between gap-3">
          {activeRoom ? (
            <>
              <button
                type="button"
                data-testid="mp-leave-room-btn"
                onClick={onLeaveRoom}
                className="px-4 py-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-white/15 cursor-pointer"
              >
                Keluar Room
              </button>
              {isHost ? (
                <button
                  type="button"
                  data-testid="mp-start-match"
                  onClick={onStartMatch}
                  className="px-6 py-2 rounded-full bg-[#e05641] hover:bg-[#eb6550] text-white font-display text-lg font-bold tracking-wider uppercase cursor-pointer shadow-lg"
                >
                  Mulai Pertandingan ▶
                </button>
              ) : (
                <div className="text-xs font-semibold text-sky-200">
                  Menunggu Host memulai pertandingan...
                </div>
              )}
            </>
          ) : (
            <>
              <div className="text-[11px] text-slate-400">
                Gabung ke room yang sedang berlangsung untuk langsung menonton sebagai Hantu Burung.
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-white/15 cursor-pointer shrink-0"
              >
                Kembali
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
