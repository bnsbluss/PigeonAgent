import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { HudEditorOverlay } from './components/HudEditorOverlay';
import { LoadingScreen } from './components/LoadingScreen';
import { MenuInfoModal, type MenuModalKind } from './components/MenuInfoModal';
import { RotateLandscapeOverlay } from './components/RotateLandscapeOverlay';
import { SettingsModal } from './components/SettingsModal';
import { StatusModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import { TouchControls } from './components/TouchControls';
import { PigeonAgentsEngine } from './game/BabylonEngine';
import { MAX_AMMO, MAX_HP, MAX_STAMINA, loadBestScore } from './game/rules';
import { type GameSettings, loadSettings, saveSettings } from './game/settings';
import type { DifficultyMode, EquipSlot, HudSnapshot, RunSummary } from './game/types';

function detectInitialTouchUi(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return coarse || window.innerWidth <= 960;
}

function detectPortraitBlocked(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth && window.innerWidth < 900;
}

async function tryLockLandscape(enterFullscreen: boolean): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    if (enterFullscreen && !document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // Fullscreen optional if disallowed by iframe/browser policy
  }
  try {
    const orient = screen.orientation as unknown as {
      lock?: (mode: string) => Promise<void>;
    };
    if (orient && typeof orient.lock === 'function') {
      await orient.lock('landscape');
    }
  } catch {
    // Native Android APK handles sensorLandscape directly via AndroidManifest
  }
}

function isAutostartMode(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  outcome: 'none',
  defeatReason: null,
  mission: 1,
  difficulty: 'standard',
  hp: MAX_HP,
  maxHp: MAX_HP,
  stamina: MAX_STAMINA,
  maxStamina: MAX_STAMINA,
  ammo: MAX_AMMO,
  maxAmmo: MAX_AMMO,
  reloading: false,
  reloadProgress: 1,
  equip: 'disguise',
  zoomed: false,
  pecking: false,
  inCover: false,
  canTakeCover: false,
  coverPeeking: false,
  coverAtEdge: false,
  rolling: false,
  nearCrumb: false,
  exposure: 0,
  revealed: false,
  agentsRemaining: 8,
  totalAgents: 8,
  eliminatedRivals: 0,
  civiliansHit: 0,
  shotsFired: 0,
  shotsHit: 0,
  score: 0,
  bestScore: 0,
  timeRemainingSec: 240,
  elapsedSec: 0,
  calloutText: null,
  calloutKey: 0,
  hitmarkerKey: 0,
  hitmarkerKill: false,
  damageFlash: 0,
  killFeed: [],
  playerHeadingRad: 0,
  compassBlips: [],
  pointerLocked: false,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<PigeonAgentsEngine | null>(null);

  const [isLoadingAssets, setIsLoadingAssets] = useState<boolean>(() => !isAutostartMode());
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    bestScore: loadBestScore(),
  }));
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [muted, setMuted] = useState<boolean>(() => loadSettings().muted);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(detectInitialTouchUi);
  const [isPortrait, setIsPortrait] = useState<boolean>(detectPortraitBlocked);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hudEditorOpen, setHudEditorOpen] = useState(false);
  const [menuModal, setMenuModal] = useState<MenuModalKind>('none');
  const [webglError, setWebglError] = useState<string | null>(null);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Sync touch controls & enforce landscape detection on resize / orientation change
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth <= 960) {
        setShowTouchControls(true);
      }
      setIsPortrait(detectPortraitBlocked());
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  // Keep engine input guard informed whenever any overlay/modal is active
  useEffect(() => {
    const overlayActive =
      isLoadingAssets || isPortrait || settingsOpen || hudEditorOpen || menuModal !== 'none';
    engineRef.current?.setMenuOverlayOpen(overlayActive);
  }, [isLoadingAssets, isPortrait, settingsOpen, hudEditorOpen, menuModal]);

  // Mount Babylon.js engine ONCE in isolated canvas container
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let instance: PigeonAgentsEngine | null = null;
    try {
      instance = new PigeonAgentsEngine(canvas, {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
        onRunComplete: (runSummary) => {
          setSummary(runSummary);
        },
        onMuteChange: (isMuted) => {
          setMuted(isMuted);
          setSettings((prev) => {
            if (prev.muted === isMuted) return prev;
            const next = { ...prev, muted: isMuted };
            saveSettings(next);
            return next;
          });
        },
      });
      engineRef.current = instance;
      instance.applySettings(settingsRef.current);

      // Support ?autostart=1 for instant play / automated checks
      if (isAutostartMode()) {
        instance.startGame(1, 'standard');
      }
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'Unable to initialize 3D WebGL context.',
      );
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    return () => {
      canvas.removeEventListener('webglcontextlost', onContextLost);
      instance?.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    setMuted(next.muted);
    saveSettings(next);
    engineRef.current?.applySettings(next);
  }, []);

  const handleLoadingComplete = useCallback(() => {
    setIsLoadingAssets(false);
  }, []);

  const handleStart = useCallback(() => {
    setSummary(null);
    setMenuModal('none');
    setSettingsOpen(false);
    setHudEditorOpen(false);
    if (window.innerWidth <= 960) {
      void tryLockLandscape(false);
    }
    engineRef.current?.startGame(1, hud.difficulty);
  }, [hud.difficulty]);

  const handleRequestLandscapeFullscreen = useCallback(() => {
    void tryLockLandscape(true);
  }, []);

  const handleSelectDifficulty = useCallback((mode: DifficultyMode) => {
    engineRef.current?.setDifficulty(mode);
  }, []);

  const handleRestart = useCallback(() => {
    setSummary(null);
    engineRef.current?.startGame(hud.mission, hud.difficulty);
  }, [hud.mission, hud.difficulty]);

  const handleNextMission = useCallback(() => {
    setSummary(null);
    engineRef.current?.startGame(hud.mission + 1, hud.difficulty);
  }, [hud.mission, hud.difficulty]);

  const handleResume = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleTitle = useCallback(() => {
    setSummary(null);
    setSettingsOpen(false);
    setHudEditorOpen(false);
    setMenuModal('none');
    engineRef.current?.returnToTitle();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleSelectEquip = useCallback((slot: EquipSlot) => {
    engineRef.current?.selectEquip(slot);
  }, []);

  const handleToggleTouch = useCallback(() => {
    setShowTouchControls((prev) => !prev);
  }, []);

  const handleOpenHudEditor = useCallback(() => {
    setShowTouchControls(true);
    setSettingsOpen(false);
    setHudEditorOpen(true);
  }, []);

  const handleDoneHudEditor = useCallback(() => {
    setHudEditorOpen(false);
    setSettingsOpen(true);
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#7b9ab8]">
      {/* Isolated Babylon.js WebGL Viewport */}
      <div className="fixed inset-0">
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          className="w-full h-full block outline-none"
        />
      </div>

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/90 p-6 text-center">
          <div className="max-w-sm">
            <h1 className="font-display text-3xl font-bold text-white mb-2">
              3D Graphics Unavailable
            </h1>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {/* Initial Game Asset Loading Screen */}
      {isLoadingAssets && !webglError && (
        <LoadingScreen onComplete={handleLoadingComplete} />
      )}

      {/* Title Screen & 5-Button Main Menu */}
      {!isLoadingAssets && hud.phase === 'title' && !hudEditorOpen && !webglError && (
        <TitleOverlay
          difficulty={hud.difficulty}
          bestScore={hud.bestScore}
          onSelectDifficulty={handleSelectDifficulty}
          onStart={handleStart}
          onOpenMultiplayer={() => setMenuModal('multiplayer')}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenHelp={() => setMenuModal('help')}
          onOpenExit={() => setMenuModal('exit')}
        />
      )}

      {/* Active Gameplay HUD */}
      {!isLoadingAssets && hud.phase === 'playing' && !hudEditorOpen && !webglError && (
        <>
          <GameHud
            hud={hud}
            muted={muted}
            showTouchControls={showTouchControls}
            onSelectEquip={handleSelectEquip}
            onTogglePause={handleResume}
            onToggleMute={handleToggleMute}
            onToggleTouchControls={handleToggleTouch}
          />
          {showTouchControls && (
            <TouchControls
              equip={hud.equip}
              zoomed={hud.zoomed}
              reloading={hud.reloading}
              inCover={hud.inCover}
              canTakeCover={hud.canTakeCover}
              rolling={hud.rolling}
              nearCrumb={hud.nearCrumb}
              settings={settings}
              onMoveChange={(x, y) => engineRef.current?.setTouchMove(x, y)}
              onLookDelta={(dx, dy) => engineRef.current?.addTouchLook(dx, dy)}
              onFire={() => engineRef.current?.triggerFire()}
              onToggleBinoculars={() => engineRef.current?.toggleBinoculars()}
              onJumpFlap={() => engineRef.current?.triggerJumpFlap()}
              onPeckDisguise={() => engineRef.current?.triggerPeckDisguise()}
              onDodgeRoll={() => engineRef.current?.triggerDodgeRoll()}
              onToggleCover={() => engineRef.current?.triggerToggleCover()}
              onReload={() => engineRef.current?.triggerReload()}
              onToggleWeapon={() => engineRef.current?.toggleWeapon()}
            />
          )}
        </>
      )}

      {/* Pause / Victory / Game Over Modal */}
      {!isLoadingAssets &&
        (hud.phase === 'paused' || hud.phase === 'gameover') &&
        !settingsOpen &&
        !hudEditorOpen &&
        !webglError && (
          <StatusModal
            phase={hud.phase}
            summary={summary}
            mission={hud.mission}
            score={hud.score}
            agentsRemaining={hud.agentsRemaining}
            onResume={handleResume}
            onRestart={handleRestart}
            onNextMission={handleNextMission}
            onTitle={handleTitle}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

      {/* Multiplayer / Help / Exit Modals */}
      {!isLoadingAssets && menuModal !== 'none' && !webglError && (
        <MenuInfoModal
          kind={menuModal}
          onClose={() => setMenuModal('none')}
          onReturnToMenu={() => setMenuModal('none')}
        />
      )}

      {/* Full Settings Modal (HUD, Graphics, Audio, Resolution & POV) */}
      {!isLoadingAssets && settingsOpen && !webglError && (
        <SettingsModal
          settings={settings}
          showTouchControls={showTouchControls}
          onUpdateSettings={handleUpdateSettings}
          onToggleTouchControls={setShowTouchControls}
          onOpenHudEditor={handleOpenHudEditor}
          onPlayAudioTest={() => engineRef.current?.playAudioTest()}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Live Interactive Drag-and-Drop HUD Editor */}
      {!isLoadingAssets && hudEditorOpen && !webglError && (
        <HudEditorOverlay
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onDone={handleDoneHudEditor}
        />
      )}

      {/* Portrait Device Gate: Force Landscape Orientation */}
      {isPortrait && !webglError && (
        <RotateLandscapeOverlay
          onRequestLandscapeFullscreen={handleRequestLandscapeFullscreen}
        />
      )}
    </main>
  );
}
