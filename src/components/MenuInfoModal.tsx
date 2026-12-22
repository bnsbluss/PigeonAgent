export type MenuModalKind = 'none' | 'multiplayer' | 'help' | 'exit';

interface MenuInfoModalProps {
  kind: MenuModalKind;
  onClose: () => void;
  onReturnToMenu?: () => void;
}

export function MenuInfoModal({ kind, onClose, onReturnToMenu }: MenuInfoModalProps) {
  if (kind === 'none') return null;

  if (kind === 'exit') {
    return (
      <div
        className="fixed inset-0 z-40 flex items-center justify-center p-4"
        style={{ backgroundColor: 'rgba(8, 14, 24, 0.92)' }}
        role="dialog"
        aria-modal="true"
        aria-label="Exit Game"
        data-testid="exit-modal"
      >
        <div
          className="w-full max-w-sm rounded-2xl p-6 text-center text-slate-100"
          style={{
            backgroundColor: 'rgba(20, 30, 44, 0.97)',
            border: '1px solid rgba(255, 255, 255, 0.18)',
            boxShadow: '0 22px 58px rgba(4, 8, 16, 0.72)',
          }}
        >
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400 mb-1">
            Rooftop Standby
          </div>
          <h2 className="font-display text-3xl font-extrabold uppercase tracking-wide text-white mb-2">
            Sesi Diakhiri
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed mb-6">
            Terima kasih telah bermain Pigeon Agents. Kamu bisa kembali ke menu utama kapan saja untuk memulai misi baru.
          </p>
          <button
            type="button"
            onClick={onReturnToMenu ?? onClose}
            className="w-full px-5 py-2.5 rounded-full bg-[#3866a8] hover:bg-[#4679c4] text-white text-sm font-bold cursor-pointer"
          >
            Kembali ke Menu Utama
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 16, 26, 0.76)' }}
      role="dialog"
      aria-modal="true"
      aria-label={kind === 'multiplayer' ? 'Multiplayer Info' : 'Help and Controls'}
      data-testid={kind === 'multiplayer' ? 'multiplayer-modal' : 'help-modal'}
    >
      <div
        className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-2xl overflow-hidden text-slate-100"
        style={{
          backgroundColor: 'rgba(20, 30, 44, 0.97)',
          border: '1px solid rgba(255, 255, 255, 0.18)',
          boxShadow: '0 24px 60px rgba(4, 8, 16, 0.7)',
        }}
      >
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              Pigeon Agents
            </div>
            <h2 className="font-display text-3xl font-extrabold uppercase tracking-wide text-white leading-none">
              {kind === 'multiplayer' ? 'Multiplayer Mode' : 'Panduan & Kontrol'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer border border-white/15"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-sm text-slate-200">
          {kind === 'multiplayer' ? (
            <>
              <div className="rounded-xl p-4 bg-sky-500/10 border border-sky-400/30">
                <div className="text-xs font-bold uppercase tracking-wider text-sky-300 mb-1">
                  Segera Hadir · Coming Soon
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">
                  Mode Multiplayer Rooftop sedang disiapkan untuk sesi berikutnya. Nantinya kamu bisa bermain bersama pemain lain dalam satu atap sebagai sesama agen merpati!
                </p>
              </div>
              <p className="text-xs text-slate-400">
                Sementara itu, pilih <strong className="text-white">New Game</strong> untuk melatih teknik menyamar, menyandar di dinding, berguling menghindar, dan menembak agen musuh.
              </p>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#93c5fd]">
                  Misi Utama
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Menyamarlah di antara kawanan merpati di atap gedung. Gunakan teropong untuk mengamati gerak-gerik mencurigakan, lalu eliminasi seluruh agen musuh tanpa menembak merpati sipil.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl p-3 bg-slate-900/65 border border-white/10">
                  <div className="font-bold text-white mb-1">Gerak & Terbang</div>
                  <div className="text-slate-300">WASD / Joystick · Space / Flap untuk kepak sayap</div>
                </div>
                <div className="rounded-xl p-3 bg-slate-900/65 border border-white/10">
                  <div className="font-bold text-white mb-1">Menyandar Dinding (Cover)</div>
                  <div className="text-slate-300">Tekan C / Tombol Cover di dekat dinding atau kotak AC untuk bersembunyi, lalu tembak untuk mengintip</div>
                </div>
                <div className="rounded-xl p-3 bg-slate-900/65 border border-white/10">
                  <div className="font-bold text-white mb-1">Berguling Menghindar (Roll)</div>
                  <div className="text-slate-300">Tekan V / Ctrl / Tombol Roll + arah untuk berguling ke samping atau depan menghindari peluru</div>
                </div>
                <div className="rounded-xl p-3 bg-slate-900/65 border border-white/10">
                  <div className="font-bold text-white mb-1">Makan Roti & Remah (+HP)</div>
                  <div className="text-slate-300">Dekati potongan roti di lantai dan tekan E / Peck untuk memakannya & memulihkan Health (+18 HP)</div>
                </div>
                <div className="rounded-xl p-3 bg-slate-900/65 border border-white/10">
                  <div className="font-bold text-white mb-1">Teropong & Tembak</div>
                  <div className="text-slate-300">Klik Kanan / 3 / Zoom untuk teropong · Klik Kiri / Fire untuk menembak · R untuk Reload</div>
                </div>
                <div className="rounded-xl p-3 bg-slate-900/65 border border-white/10">
                  <div className="font-bold text-white mb-1">Kustomisasi HUD & POV</div>
                  <div className="text-slate-300">Buka Setting untuk geser tombol HUD, atur ukuran/transparan, grafik, suara, resolusi & kamera POV</div>
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-slate-300">
                <span className="uppercase tracking-[0.16em] text-[10px] text-slate-400">
                  Credits
                </span>
                <span className="font-semibold text-[#93c5fd]">
                  Game Created By HeavyRain
                </span>
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-white/10 flex justify-end bg-slate-950/40">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-full bg-[#3866a8] hover:bg-[#4679c4] text-white text-xs sm:text-sm font-bold cursor-pointer"
          >
            Mengerti
          </button>
        </div>
      </div>
    </div>
  );
}
