import { useState } from 'react';
import {
  type CameraPovMode,
  type GameSettings,
  type GraphicsQuality,
  createDefaultSettings,
} from '../game/settings';

type SettingsTab = 'hud' | 'graphics' | 'audio' | 'pov';

interface SettingsModalProps {
  settings: GameSettings;
  showTouchControls: boolean;
  gamepadConnected?: boolean;
  gamepadName?: string;
  onUpdateSettings: (next: GameSettings) => void;
  onToggleTouchControls: (enabled: boolean) => void;
  onOpenHudEditor: () => void;
  onPlayAudioTest: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  showTouchControls,
  gamepadConnected = false,
  gamepadName = '',
  onUpdateSettings,
  onToggleTouchControls,
  onOpenHudEditor,
  onPlayAudioTest,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>('hud');

  const patch = (partial: Partial<GameSettings>) => {
    onUpdateSettings({ ...settings, ...partial });
  };

  const tabs: Array<{ id: SettingsTab; label: string }> = [
    { id: 'hud', label: 'HUD & Kontrol' },
    { id: 'graphics', label: 'Grafik' },
    { id: 'audio', label: 'Suara' },
    { id: 'pov', label: 'Resolusi & POV' },
  ];

  const resolutionOptions = [
    { value: 0.7, label: '70% (Ringan)' },
    { value: 0.85, label: '85% (Seimbang)' },
    { value: 1.0, label: '100% (Native)' },
    { value: 1.25, label: '125% (Tajam)' },
  ];

  const povOptions: Array<{ id: CameraPovMode; label: string; desc: string }> = [
    { id: 'third_person', label: 'Third-Person', desc: 'Kamera taktis klasik di belakang burung' },
    { id: 'close_shoulder', label: 'Close Shoulder', desc: 'Lebih dekat di bahu untuk bidikan presisi' },
    { id: 'first_person', label: 'First-Person', desc: 'Sudut pandang langsung dari mata burung' },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(9, 15, 24, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Game Settings"
      data-testid="settings-modal"
    >
      <div
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden text-slate-100"
        style={{
          backgroundColor: 'rgba(20, 30, 44, 0.97)',
          border: '1px solid rgba(255, 255, 255, 0.18)',
          boxShadow: '0 24px 64px rgba(4, 8, 16, 0.72)',
        }}
      >
        {/* Header */}
        <div className="px-5 py-4 sm:px-6 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              Pigeon Agents
            </div>
            <h2 className="font-display text-3xl font-extrabold tracking-wide uppercase leading-none text-white">
              Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-9 h-9 rounded-full flex items-center justify-center bg-slate-800/90 hover:bg-slate-700 text-slate-200 cursor-pointer border border-white/15"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Category Tabs */}
        <div className="px-5 pt-3 sm:px-6 flex flex-wrap gap-1.5 border-b border-white/10 pb-3">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#3866a8] text-white'
                    : 'bg-slate-900/70 text-slate-300 hover:text-white border border-white/10'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
          {tab === 'hud' && (
            <>
              <div className="rounded-xl p-4 bg-slate-900/65 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-white">Edit Layout Tombol HUD</div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Geser posisi setiap tombol &amp; joystick, atur ukuran, dan atur transparansi langsung di layar.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="open-hud-editor"
                  onClick={onOpenHudEditor}
                  className="px-4 py-2.5 rounded-full bg-[#e05641] hover:bg-[#eb6550] text-white text-xs sm:text-sm font-bold tracking-wide cursor-pointer whitespace-nowrap shrink-0"
                >
                  Edit HUD Layout
                </button>
              </div>

              {/* PC Auto Mouse Lock Mode Toggle */}
              <div className="flex items-center justify-between gap-3 rounded-xl px-4 py-3 bg-slate-900/50 border border-white/10">
                <div>
                  <div className="text-sm font-semibold text-white">Auto Lock Mouse (PC)</div>
                  <div className="text-xs text-slate-400">
                    Otomatis mengunci kursor saat bermain &amp; mengunci ulang otomatis setelah memilih Emote (ESC untuk jeda)
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  data-testid="setting-mouse-lock"
                  aria-checked={settings.mouseLockMode}
                  onClick={() => patch({ mouseLockMode: !settings.mouseLockMode })}
                  className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                    settings.mouseLockMode ? 'bg-[#3866a8]' : 'bg-slate-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      settings.mouseLockMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* External Controller / Gamepad (Xbox USB & Bluetooth) Status Card */}
              <div
                className="rounded-xl p-3.5 bg-sky-950/35 border border-sky-400/30 space-y-2"
                data-testid="setting-gamepad-card"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-white">
                    Controller / Gamepad (Xbox USB &amp; Bluetooth)
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      gamepadConnected
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                        : 'bg-slate-800/90 text-slate-300 border border-white/15'
                    }`}
                  >
                    {gamepadConnected ? `Aktif: ${gamepadName || 'Gamepad'}` : 'Siap Otomatis'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Colokkan stik Xbox via kabel USB-OTG atau hubungkan gamepad Bluetooth di Android / PC — langsung berfungsi otomatis tanpa instalasi tambahan.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[10px] font-mono-num text-sky-100/90">
                  <div className="px-2 py-1 rounded bg-slate-950/60 border border-white/10">L-Stick: Gerak</div>
                  <div className="px-2 py-1 rounded bg-slate-950/60 border border-white/10">R-Stick: Bidik</div>
                  <div className="px-2 py-1 rounded bg-slate-950/60 border border-white/10">RT / LT: Tembak / Scope</div>
                  <div className="px-2 py-1 rounded bg-slate-950/60 border border-white/10">A / B: Terbang / Roll</div>
                  <div className="px-2 py-1 rounded bg-slate-950/60 border border-white/10">X / Y: Patuk / Cover</div>
                  <div className="px-2 py-1 rounded bg-slate-950/60 border border-white/10 truncate">LB/RB: Senjata · ↑ Emote</div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl px-4 py-3 bg-slate-900/50 border border-white/10">
                <div>
                  <div className="text-sm font-semibold text-white">Tampilkan Tombol Sentuh (Touch UI)</div>
                  <div className="text-xs text-slate-400">Aktifkan kontrol bulat transparan di layar</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showTouchControls}
                  onClick={() => onToggleTouchControls(!showTouchControls)}
                  className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
                    showTouchControls ? 'bg-[#3866a8]' : 'bg-slate-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      showTouchControls ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Global HUD Scale */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs sm:text-sm">
                  <span className="font-semibold text-slate-200">Ukuran Global Tombol HUD</span>
                  <span className="font-mono-num text-[#93c5fd] font-bold">
                    {Math.round(settings.hudGlobalScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.35}
                  step={0.05}
                  value={settings.hudGlobalScale}
                  onChange={(e) => patch({ hudGlobalScale: Number(e.target.value) })}
                  className="w-full accent-[#60a5fa] cursor-pointer"
                />
              </div>

              {/* Global HUD Opacity */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs sm:text-sm">
                  <span className="font-semibold text-slate-200">Transparansi Global HUD</span>
                  <span className="font-mono-num text-[#93c5fd] font-bold">
                    {Math.round(settings.hudGlobalOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.25}
                  max={1.0}
                  step={0.05}
                  value={settings.hudGlobalOpacity}
                  onChange={(e) => patch({ hudGlobalOpacity: Number(e.target.value) })}
                  className="w-full accent-[#60a5fa] cursor-pointer"
                />
              </div>
            </>
          )}

          {tab === 'graphics' && (
            <>
              <div className="rounded-xl p-4 bg-emerald-500/10 border border-emerald-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-emerald-200">
                    Mode HP Low-Mid (Low-Poly Tajam &amp; Smooth)
                  </div>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Turunkan detail poligon menjadi Low-Poly tajam tanpa buram (resolusi 100% native) dan matikan bayangan berat agar super lancar di HP Android.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      graphicsQuality: 'low',
                      shadowsEnabled: false,
                      resolutionScale: 1.0,
                    })
                  }
                  className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Aktifkan Low-Poly
                </button>
              </div>

              <div className="space-y-2">
                <div className="text-xs sm:text-sm font-semibold text-slate-200">
                  Kualitas Grafik 3D (Low &amp; Medium = Low-Poly Tajam, Tanpa Buram)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'low', label: 'Low', sub: 'Low-Poly Tajam' },
                      { id: 'medium', label: 'Medium', sub: 'Low-Poly Tekstur' },
                      { id: 'high', label: 'High', sub: 'Smooth PBR + Refleksi' },
                    ] as Array<{ id: GraphicsQuality; label: string; sub: string }>
                  ).map((item) => {
                    const active = settings.graphicsQuality === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`setting-quality-${item.id}`}
                        onClick={() => patch({ graphicsQuality: item.id })}
                        className={`py-2.5 px-3 rounded-xl text-left cursor-pointer border transition-colors ${
                          active
                            ? 'bg-[#3866a8] border-white/60 text-white'
                            : 'bg-slate-900/60 border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        <div className="text-xs sm:text-sm font-bold">{item.label}</div>
                        <div className="text-[10px] opacity-80 leading-tight mt-0.5">{item.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl px-4 py-3 bg-slate-900/50 border border-white/10">
                <div>
                  <div className="text-sm font-semibold text-white">Bayangan Dinamis (Shadows)</div>
                  <div className="text-xs text-slate-400">
                    Matikan untuk performa FPS lebih tinggi di perangkat ringan
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.shadowsEnabled}
                  onClick={() => patch({ shadowsEnabled: !settings.shadowsEnabled })}
                  className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
                    settings.shadowsEnabled ? 'bg-[#3866a8]' : 'bg-slate-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      settings.shadowsEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </>
          )}

          {tab === 'audio' && (
            <>
              <div className="rounded-xl px-4 py-3 bg-sky-500/10 border border-sky-400/30 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-white">Uji Audio Android / Speaker</div>
                  <div className="text-xs text-slate-300">
                    Tekan untuk membangunkan audio & mengecek kekerasan suara
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onPlayAudioTest}
                  className="px-4 py-2 rounded-full bg-[#3866a8] hover:bg-[#4679c4] text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Tes Suara
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl px-4 py-3 bg-slate-900/50 border border-white/10">
                <div>
                  <div className="text-sm font-semibold text-white">Bisukan Semua Suara (Mute)</div>
                  <div className="text-xs text-slate-400">Matikan sementara seluruh audio permainan</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.muted}
                  onClick={() => patch({ muted: !settings.muted })}
                  className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
                    settings.muted ? 'bg-[#e05641]' : 'bg-slate-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      settings.muted ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs sm:text-sm">
                  <span className="font-semibold text-slate-200">Master Volume</span>
                  <span className="font-mono-num text-[#93c5fd] font-bold">
                    {Math.round(settings.masterVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.masterVolume}
                  onChange={(e) => patch({ masterVolume: Number(e.target.value) })}
                  className="w-full accent-[#60a5fa] cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs sm:text-sm">
                  <span className="font-semibold text-slate-200">Efek Suara (SFX)</span>
                  <span className="font-mono-num text-[#93c5fd] font-bold">
                    {Math.round(settings.sfxVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(e) => patch({ sfxVolume: Number(e.target.value) })}
                  className="w-full accent-[#60a5fa] cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs sm:text-sm">
                  <span className="font-semibold text-slate-200">Suara Angin & Rooftop (Ambient)</span>
                  <span className="font-mono-num text-[#93c5fd] font-bold">
                    {Math.round(settings.ambientVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.ambientVolume}
                  onChange={(e) => patch({ ambientVolume: Number(e.target.value) })}
                  className="w-full accent-[#60a5fa] cursor-pointer"
                />
              </div>
            </>
          )}

          {tab === 'pov' && (
            <>
              <div className="space-y-2">
                <div className="text-xs sm:text-sm font-semibold text-slate-200">
                  Skala Resolusi Render
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {resolutionOptions.map((opt) => {
                    const active = Math.abs(settings.resolutionScale - opt.value) < 0.03;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => patch({ resolutionScale: opt.value })}
                        className={`py-2 px-2.5 rounded-xl text-xs font-semibold cursor-pointer border transition-colors ${
                          active
                            ? 'bg-[#3866a8] border-white/60 text-white'
                            : 'bg-slate-900/60 border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs sm:text-sm font-semibold text-slate-200">
                  Mode Kamera (POV)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {povOptions.map((opt) => {
                    const active = settings.povMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => patch({ povMode: opt.id })}
                        className={`p-3 rounded-xl text-left cursor-pointer border transition-colors ${
                          active
                            ? 'bg-[#3866a8] border-white/60 text-white'
                            : 'bg-slate-900/60 border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        <div className="text-xs sm:text-sm font-bold">{opt.label}</div>
                        <div className="text-[11px] opacity-80 mt-0.5 leading-snug">{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs sm:text-sm">
                  <span className="font-semibold text-slate-200">Field of View (FOV)</span>
                  <span className="font-mono-num text-[#93c5fd] font-bold">
                    {settings.fovDegrees}°
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={90}
                  step={1}
                  value={settings.fovDegrees}
                  onChange={(e) => patch({ fovDegrees: Number(e.target.value) })}
                  className="w-full accent-[#60a5fa] cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs sm:text-sm">
                  <span className="font-semibold text-slate-200">Sensitivitas Bidik (Aim Sensitivity)</span>
                  <span className="font-mono-num text-[#93c5fd] font-bold">
                    {settings.aimSensitivity.toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.1}
                  value={settings.aimSensitivity}
                  onChange={(e) => patch({ aimSensitivity: Number(e.target.value) })}
                  className="w-full accent-[#60a5fa] cursor-pointer"
                />
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 sm:px-6 border-t border-white/10 flex items-center justify-between gap-3 bg-slate-950/40">
          <button
            type="button"
            onClick={() => onUpdateSettings(createDefaultSettings())}
            className="px-4 py-2 rounded-full bg-transparent border border-white/20 hover:border-white/45 text-xs sm:text-sm font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            Reset Default
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-full bg-[#3866a8] hover:bg-[#4679c4] text-xs sm:text-sm font-bold text-white cursor-pointer"
          >
            Simpan & Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
