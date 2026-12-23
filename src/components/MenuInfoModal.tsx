export type MenuModalKind = 'none' | 'multiplayer' | 'help' | 'exit';

interface MenuInfoModalProps {
  kind: MenuModalKind;
  isAndroidApp?: boolean;
  onClose: () => void;
  onReturnToMenu?: () => void;
  onConfirmExit?: () => void;
}

export function MenuInfoModal({
  kind,
  isAndroidApp = false,
  onClose,
  onReturnToMenu,
  onConfirmExit,
}: MenuInfoModalProps) {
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
            Keluar dari Game?
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed mb-6">
            {isAndroidApp
              ? 'Yakin ingin keluar dari aplikasi Pigeon Agents?'
              : 'Terima kasih telah bermain Pigeon Agents. Kamu bisa keluar atau kembali ke menu utama kapan saja.'}
          </p>
          <div className="flex flex-col gap-2.5">
            {onConfirmExit && (
              <button
                type="button"
                data-testid="confirm-exit-app-btn"
                onClick={onConfirmExit}
                className="w-full px-5 py-2.5 rounded-full bg-[#dc4b38] hover:bg-[#eb5b47] text-white text-sm font-bold cursor-pointer"
              >
                Keluar Aplikasi
              </button>
            )}
            <button
              type="button"
              onClick={onReturnToMenu ?? onClose}
              className="w-full px-5 py-2.5 rounded-full bg-[#3866a8] hover:bg-[#4679c4] text-white text-sm font-bold cursor-pointer"
            >
              Kembali ke Menu Utama
            </button>
          </div>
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
                  <div className="font-bold text-white mb-1">Terbang, Kabel Listrik &amp; Gedung Luar</div>
                  <div className="text-slate-300">Tekan Space / Flap berulang kali untuk terbang ke kabel listrik (otomatis bertengger) atau melintasi pagar menuju atap gedung luar!</div>
                </div>
                <div className="rounded-xl p-3 bg-slate-900/65 border border-white/10">
                  <div className="font-bold text-white mb-1">5 Slot Senjata (Bar Bawah)</div>
                  <div className="text-slate-300">Pilih Sniper (1), AK-47 (2), MP7 (3), UZI (4), atau Bom (5) dari bar bawah. Tahan Fire untuk tembakan otomatis!</div>
                </div>
                <div className="rounded-xl p-3 bg-slate-900/65 border border-white/10">
                  <div className="font-bold text-white mb-1">Menyandar Dinding &amp; Roll</div>
                  <div className="text-slate-300">Tekan C / Cover dekat dinding untuk sembunyi &amp; miringkan kepala di tepi dinding. Tekan V / Roll untuk berguling menghindar.</div>
                </div>
                <div className="rounded-xl p-3 bg-slate-900/65 border border-white/10">
                  <div className="font-bold text-white mb-1">Makan Roti &amp; Remah (+HP)</div>
                  <div className="text-slate-300">Dekati potongan roti di lantai dan tekan E / Peck untuk memakannya &amp; memulihkan Health (+18 HP).</div>
                </div>
                <div className="rounded-xl p-3 bg-slate-900/65 border border-white/10">
                  <div className="font-bold text-white mb-1">Multiplayer, Deathcam &amp; Mode Hantu</div>
                  <div className="text-slate-300">Main 2–8 pemain lewat kode room! Saat tertembak, Deathcam melacak posisi penembak, lalu kamu terbang bebas sebagai Hantu Burung melihat pemain aktif yang asli.</div>
                </div>
                <div className="rounded-xl p-3 bg-slate-900/65 border border-white/10">
                  <div className="font-bold text-white mb-1">Emote Burung &amp; Menyamar Aman [F]</div>
                  <div className="text-slate-300">Semua burung di atap melakukan 7 emote yang sama (Puff up, Preen, Coo, Flap, Shake, Scratch &amp; Dance). Tekan F untuk menirunya agar aman bersembunyi dari agen musuh!</div>
                </div>
                <div className="rounded-xl p-3 bg-slate-900/65 border border-white/10">
                  <div className="font-bold text-white mb-1">Edit HUD Bebas &amp; Setting</div>
                  <div className="text-slate-300">Buka Setting → Edit HUD untuk menggeser semua tombol bebas ke mana saja di layar, ubah ukuran, transparansi, grafik &amp; POV.</div>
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
