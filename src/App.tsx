import { useCallback, useEffect, useRef, useState } from 'react';
import { EmoteWheel } from './components/EmoteWheel';
import { GameHud } from './components/GameHud';
import { HudEditorOverlay } from './components/HudEditorOverlay';
import { LoadingScreen } from './components/LoadingScreen';
import { MatchSetupModal } from './components/MatchSetupModal';
import { MenuInfoModal, type MenuModalKind } from './components/MenuInfoModal';
import { MultiplayerLobbyModal } from './components/MultiplayerLobbyModal';
import { RotateLandscapeOverlay } from './components/RotateLandscapeOverlay';
import { SettingsModal } from './components/SettingsModal';
import { StatusModal } from './components/StatusModal';
import { TitleOverlay } from './components/TitleOverlay';
import { TouchControls } from './components/TouchControls';
import { PigeonAgentsEngine } from './game/BabylonEngine';
import { MAPS } from './game/maps';
import {
  type NativeAndroidWindowLike,
  exitNativeAndroidApp,
  isNativeAndroidApp,
} from './game/nativeBridge';
import {
  type MpConnectionStatus,
  MultiplayerClient,
  loadSavedCallsign,
  saveCallsign,
} from './game/multiplayerClient';
import type {
  MultiplayerRoundIntermission,
  MultiplayerRoundResult,
  RoomSnapshot,
  RoomSummaryInfo,
} from './game/multiplayerTypes';
import { MAX_HP, MAX_STAMINA, loadBestScore } from './game/rules';
import { type GameSettings, loadSettings, saveSettings } from './game/settings';
import type {
  DifficultyMode,
  EquipSlot,
  HudSnapshot,
  MapId,
  PigeonEmoteId,
  RunSummary,
} from './game/types';
import { WEAPON_SPECS, createInitialWeaponAmmo } from './game/weapons';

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
  mapId: 'downtown',
  mapName: MAPS.downtown.name,
  difficulty: 'standard',
  hp: MAX_HP,
  maxHp: MAX_HP,
  stamina: MAX_STAMINA,
  maxStamina: MAX_STAMINA,
  activeWeapon: 'ak47',
  ammo: WEAPON_SPECS.ak47.magSize,
  maxAmmo: WEAPON_SPECS.ak47.magSize,
  weaponAmmo: createInitialWeaponAmmo(),
  reloading: false,
  reloadProgress: 1,
  equip: 'disguise',
  zoomed: false,
  pecking: false,
  inCover: false,
  canTakeCover: false,
  coverPeeking: false,
  coverAtEdge: false,
  perchedOnWire: false,
  onOuterBuilding: false,
  rolling: false,
  nearCrumb: false,
  nearCivilianBird: false,
  dizzyIntensity: 0,
  activeEmote: null,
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
  gamepadConnected: false,
  gamepadName: '',
  isMultiplayer: false,
  roomCode: null,
  mpRoundNumber: 1,
  mpTotalRounds: 1,
  deathCam: null,
  spectatingGhost: false,
  ghostAltitudeMeters: 0,
  ghostFollowName: null,
  ghostMarkers: [],
  multiplayerAliveHumans: 0,
  multiplayerTotalHumans: 0,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<PigeonAgentsEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const inMpMatchRef = useRef(false);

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
  const [matchSetupOpen, setMatchSetupOpen] = useState(false);
  const [selectedMapId, setSelectedMapId] = useState<MapId>('downtown');
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyMode>('standard');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hudEditorOpen, setHudEditorOpen] = useState(false);
  const [emoteWheelOpen, setEmoteWheelOpen] = useState(false);
  const [menuModal, setMenuModal] = useState<MenuModalKind>('none');
  const [webglError, setWebglError] = useState<string | null>(null);
  const emoteKeyDownAtRef = useRef<number | null>(null);
  const hoveredEmoteRef = useRef<PigeonEmoteId | null>('dance');

  // Real-time Multiplayer state
  const [mpOpen, setMpOpen] = useState(false);
  const [mpConnectionStatus, setMpConnectionStatus] = useState<MpConnectionStatus>('disconnected');
  const [callsign, setCallsign] = useState<string>(() => loadSavedCallsign());
  const [mpRooms, setMpRooms] = useState<RoomSummaryInfo[]>([]);
  const [activeRoom, setActiveRoom] = useState<RoomSnapshot | null>(null);
  const [mpLocalId, setMpLocalId] = useState<string | null>(null);
  const [mpRoundResult, setMpRoundResult] = useState<MultiplayerRoundResult | null>(null);
  const [mpIntermission, setMpIntermission] = useState<MultiplayerRoundIntermission | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);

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
      isLoadingAssets ||
      isPortrait ||
      matchSetupOpen ||
      mpOpen ||
      settingsOpen ||
      hudEditorOpen ||
      emoteWheelOpen ||
      menuModal !== 'none';
    engineRef.current?.setMenuOverlayOpen(overlayActive);
  }, [
    isLoadingAssets,
    isPortrait,
    matchSetupOpen,
    mpOpen,
    settingsOpen,
    hudEditorOpen,
    emoteWheelOpen,
    menuModal,
  ]);

  // Auto-close emote wheel when leaving active alive gameplay
  useEffect(() => {
    if (
      emoteWheelOpen &&
      (hud.phase !== 'playing' || Boolean(hud.deathCam) || hud.spectatingGhost)
    ) {
      setEmoteWheelOpen(false);
      emoteKeyDownAtRef.current = null;
    }
  }, [emoteWheelOpen, hud.phase, hud.deathCam, hud.spectatingGhost]);

  // Press/Hold [F] to open 7-slice Radial Emote Wheel, release to confirm or click a slice
  useEffect(() => {
    const canUseEmote =
      !isLoadingAssets &&
      !isPortrait &&
      !matchSetupOpen &&
      !mpOpen &&
      !settingsOpen &&
      !hudEditorOpen &&
      menuModal === 'none' &&
      hud.phase === 'playing' &&
      !hud.deathCam &&
      !hud.spectatingGhost;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'Escape' && emoteWheelOpen) {
        e.preventDefault();
        setEmoteWheelOpen(false);
        emoteKeyDownAtRef.current = null;
        engineRef.current?.resumeAndLockMouse();
        return;
      }

      if (e.code === 'KeyF' && canUseEmote) {
        e.preventDefault();
        if (emoteWheelOpen) {
          setEmoteWheelOpen(false);
          emoteKeyDownAtRef.current = null;
          engineRef.current?.resumeAndLockMouse();
        } else {
          if (document.pointerLockElement) {
            document.exitPointerLock?.();
          }
          emoteKeyDownAtRef.current = performance.now();
          setEmoteWheelOpen(true);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'KeyF') return;
      if (!emoteWheelOpen || emoteKeyDownAtRef.current === null) return;
      const heldMs = performance.now() - emoteKeyDownAtRef.current;
      emoteKeyDownAtRef.current = null;
      // Hold-F + aim + release-F triggers highlighted emote immediately and auto-relocks mouse
      if (heldMs >= 210) {
        const chosen = hoveredEmoteRef.current;
        setEmoteWheelOpen(false);
        if (chosen) {
          engineRef.current?.triggerEmote(chosen);
        }
        engineRef.current?.resumeAndLockMouse();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    isLoadingAssets,
    isPortrait,
    matchSetupOpen,
    mpOpen,
    settingsOpen,
    hudEditorOpen,
    menuModal,
    hud.phase,
    hud.deathCam,
    hud.spectatingGhost,
    emoteWheelOpen,
  ]);

  // Android hardware Back button handling: close modal / pause game / exit app on Title Screen
  useEffect(() => {
    const handleHardwareBack = () => {
      if (emoteWheelOpen) {
        setEmoteWheelOpen(false);
        return;
      }
      if (hudEditorOpen) {
        setHudEditorOpen(false);
        setSettingsOpen(true);
        return;
      }
      if (settingsOpen) {
        setSettingsOpen(false);
        return;
      }
      if (matchSetupOpen) {
        setMatchSetupOpen(false);
        return;
      }
      if (mpOpen) {
        setMpOpen(false);
        return;
      }
      if (menuModal !== 'none') {
        setMenuModal('none');
        return;
      }
      if (hud.phase === 'playing') {
        engineRef.current?.togglePause();
        return;
      }
      if (hud.phase === 'paused') {
        engineRef.current?.togglePause();
        return;
      }
      if (hud.phase === 'title') {
        if (!exitNativeAndroidApp()) {
          setMenuModal('exit');
        }
      }
    };

    const w = window as unknown as NativeAndroidWindowLike;
    let removeCapListener: (() => void) | null = null;
    const addListener = w.Capacitor?.Plugins?.App?.addListener;
    if (typeof addListener === 'function') {
      const handle = addListener('backButton', () => {
        handleHardwareBack();
      });
      if (handle && typeof (handle as Promise<{ remove: () => Promise<void> }>).then === 'function') {
        void (handle as Promise<{ remove: () => Promise<void> }>).then((sub) => {
          removeCapListener = () => {
            void sub.remove();
          };
        });
      } else if (handle && typeof (handle as { remove?: () => void }).remove === 'function') {
        removeCapListener = () => {
          (handle as { remove: () => void }).remove();
        };
      }
    }

    const onDocBack = (e: Event) => {
      e.preventDefault();
      handleHardwareBack();
    };
    document.addEventListener('backbutton', onDocBack);
    return () => {
      document.removeEventListener('backbutton', onDocBack);
      removeCapListener?.();
    };
  }, [
    emoteWheelOpen,
    hudEditorOpen,
    settingsOpen,
    matchSetupOpen,
    mpOpen,
    menuModal,
    hud.phase,
  ]);

  // Helper to lazily initialize and configure WebSocket MultiplayerClient
  const ensureMpClient = useCallback((): MultiplayerClient => {
    if (mpClientRef.current) return mpClientRef.current;

    const client = new MultiplayerClient({
      onConnectionChange: (status) => {
        setMpConnectionStatus(status);
        if (status === 'connected') {
          client.requestRoomsList();
        }
      },
      onWelcome: (playerId) => {
        setMpLocalId(playerId);
      },
      onRoomsList: (rooms) => {
        setMpRooms(rooms);
      },
      onRoomSnapshot: (room, yourId) => {
        setMpLocalId(yourId);
        setActiveRoom(room);
        setMpError(null);

        if (room.status === 'playing') {
          if (!inMpMatchRef.current) {
            // Joined mid-round -> immediately fly into the arena as a Ghost Bird Spectator!
            inMpMatchRef.current = true;
            setMpOpen(false);
            setMpRoundResult(null);
            setSummary(null);
            if (window.innerWidth <= 960) {
              void tryLockLandscape(false);
            }
            engineRef.current?.startMultiplayerMatch(client, room, yourId);
          } else {
            engineRef.current?.syncRemotePlayersFromRoom(room, yourId);
          }
        } else if (!inMpMatchRef.current) {
          // Preview selected arena live in 3D background while in lobby
          engineRef.current?.setMap(room.mapId);
        }
      },
      onRoomLeft: () => {
        inMpMatchRef.current = false;
        setActiveRoom(null);
        setMpRoundResult(null);
        setMpIntermission(null);
        client.requestRoomsList();
      },
      onError: (message) => {
        setMpError(message);
      },
      onMatchStarted: (room) => {
        const yourId = client.getPlayerId();
        if (!yourId) return;
        inMpMatchRef.current = true;
        setActiveRoom(room);
        setMpOpen(false);
        setMpRoundResult(null);
        setMpIntermission(null);
        setMpError(null);
        setSummary(null);
        if (window.innerWidth <= 960) {
          void tryLockLandscape(false);
        }
        engineRef.current?.startMultiplayerMatch(client, room, yourId);
      },
      onRoundEnded: (intermission, room) => {
        setActiveRoom(room);
        setMpIntermission(intermission);
      },
      onPlayerState: (player) => {
        engineRef.current?.applyRemotePlayerState(player);
      },
      onRemoteShot: (shot) => {
        engineRef.current?.applyRemoteShot(shot);
      },
      onRemoteBomb: (bomb) => {
        engineRef.current?.applyRemoteBomb(bomb);
      },
      onPlayerDamaged: (ev) => {
        engineRef.current?.applyRemoteDamaged(ev);
      },
      onPlayerEliminated: (ev) => {
        engineRef.current?.applyRemoteEliminated(ev);
      },
      onMatchTimer: (timeRemainingSec) => {
        engineRef.current?.applyMultiplayerTimer(timeRemainingSec);
      },
      onMatchEnded: (result, room) => {
        inMpMatchRef.current = false;
        setMpIntermission(null);
        setMpRoundResult(result);
        setActiveRoom(room);
        engineRef.current?.returnToTitle();
        setMpOpen(true);
      },
    });

    mpClientRef.current = client;
    return client;
  }, []);

  // Cleanup WebSocket client on unmount
  useEffect(() => {
    return () => {
      mpClientRef.current?.disconnect();
      mpClientRef.current = null;
    };
  }, []);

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
        onToggleEmoteWheel: () => {
          setEmoteWheelOpen((prev) => !prev);
        },
      });
      engineRef.current = instance;
      instance.applySettings(settingsRef.current);

      // Support ?autostart=1 for instant play / automated checks
      if (isAutostartMode()) {
        instance.startGame(1, 'standard', 'downtown');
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

  // Clicking "New Game" opens MatchSetupModal to pick 1 of 5 maps & difficulty!
  const handleOpenMatchSetup = useCallback(() => {
    setSummary(null);
    setMenuModal('none');
    setMpOpen(false);
    setSettingsOpen(false);
    setHudEditorOpen(false);
    setMatchSetupOpen(true);
  }, []);

  // Clicking "Multiplayer" connects to WebSocket server and opens MultiplayerLobbyModal
  const handleOpenMultiplayer = useCallback(() => {
    setSummary(null);
    setMenuModal('none');
    setMatchSetupOpen(false);
    setSettingsOpen(false);
    setHudEditorOpen(false);
    setMpError(null);
    setMpOpen(true);
    const client = ensureMpClient();
    client.connect();
    client.requestRoomsList();
  }, [ensureMpClient]);

  const handleCallsignChange = useCallback((nextName: string) => {
    setCallsign(nextName);
    saveCallsign(nextName);
  }, []);

  const handleCreateRoom = useCallback(
    (mapId: MapId, fillBots: boolean, totalRounds: number) => {
      setMpError(null);
      const client = ensureMpClient();
      client.createRoom({ name: callsign || 'Agent', mapId, fillBots, totalRounds, maxPlayers: 8 });
    },
    [callsign, ensureMpClient],
  );

  const handleJoinRoom = useCallback(
    (code: string) => {
      setMpError(null);
      const client = ensureMpClient();
      client.joinRoom(code, callsign || 'Agent');
    },
    [callsign, ensureMpClient],
  );

  const handleLeaveRoom = useCallback(() => {
    inMpMatchRef.current = false;
    mpClientRef.current?.leaveRoom();
    setActiveRoom(null);
    setMpRoundResult(null);
    setMpIntermission(null);
    setMpError(null);
  }, []);

  const handleLeaveMultiplayerMatch = useCallback(() => {
    inMpMatchRef.current = false;
    mpClientRef.current?.leaveRoom();
    setActiveRoom(null);
    setMpRoundResult(null);
    setMpIntermission(null);
    engineRef.current?.returnToTitle();
    setMpOpen(true);
    mpClientRef.current?.requestRoomsList();
  }, []);

  const handleSelectMap = useCallback((mapId: MapId) => {
    setSelectedMapId(mapId);
    engineRef.current?.setMap(mapId);
  }, []);

  const handleSelectDifficulty = useCallback((difficulty: DifficultyMode) => {
    setSelectedDifficulty(difficulty);
    engineRef.current?.setDifficulty(difficulty);
  }, []);

  const handleLaunchMatch = useCallback(() => {
    setMatchSetupOpen(false);
    setSummary(null);
    setMenuModal('none');
    setSettingsOpen(false);
    setHudEditorOpen(false);
    if (window.innerWidth <= 960) {
      void tryLockLandscape(false);
    }
    engineRef.current?.setMenuOverlayOpen(false);
    engineRef.current?.startGame(1, selectedDifficulty, selectedMapId);
    engineRef.current?.resumeAndLockMouse();
  }, [selectedDifficulty, selectedMapId]);

  const handleRequestLandscapeFullscreen = useCallback(() => {
    void tryLockLandscape(true);
  }, []);

  const handleRestart = useCallback(() => {
    setSummary(null);
    engineRef.current?.setMenuOverlayOpen(false);
    engineRef.current?.startGame(hud.mission, hud.difficulty, hud.mapId);
    engineRef.current?.resumeAndLockMouse();
  }, [hud.mission, hud.difficulty, hud.mapId]);

  const handleNextMission = useCallback(() => {
    setSummary(null);
    engineRef.current?.setMenuOverlayOpen(false);
    engineRef.current?.startGame(hud.mission + 1, hud.difficulty, hud.mapId);
    engineRef.current?.resumeAndLockMouse();
  }, [hud.mission, hud.difficulty, hud.mapId]);

  const handleResume = useCallback(() => {
    engineRef.current?.setMenuOverlayOpen(false);
    engineRef.current?.togglePause();
  }, []);

  const handleTitle = useCallback(() => {
    if (inMpMatchRef.current) {
      inMpMatchRef.current = false;
      mpClientRef.current?.leaveRoom();
      setActiveRoom(null);
      setMpRoundResult(null);
    }
    setSummary(null);
    setMatchSetupOpen(false);
    setMpOpen(false);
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

  const handleToggleEmoteWheel = useCallback(() => {
    setEmoteWheelOpen((prev) => {
      const next = !prev;
      if (next && document.pointerLockElement) {
        document.exitPointerLock?.();
      } else if (!next) {
        engineRef.current?.resumeAndLockMouse();
      }
      emoteKeyDownAtRef.current = null;
      return next;
    });
  }, []);

  const handleSelectEmote = useCallback((emote: PigeonEmoteId) => {
    setEmoteWheelOpen(false);
    emoteKeyDownAtRef.current = null;
    engineRef.current?.triggerEmote(emote);
    engineRef.current?.resumeAndLockMouse();
  }, []);

  const handleCloseEmoteWheel = useCallback(() => {
    setEmoteWheelOpen(false);
    emoteKeyDownAtRef.current = null;
    engineRef.current?.resumeAndLockMouse();
  }, []);

  const handleOpenHudEditor = useCallback(() => {
    setShowTouchControls(true);
    setSettingsOpen(false);
    setEmoteWheelOpen(false);
    setHudEditorOpen(true);
  }, []);

  const handleDoneHudEditor = useCallback(() => {
    setHudEditorOpen(false);
    setSettingsOpen(true);
  }, []);

  const handleExitApp = useCallback(() => {
    if (exitNativeAndroidApp()) {
      return;
    }
    setMenuModal('exit');
  }, []);

  const handleConfirmExitApp = useCallback(() => {
    if (exitNativeAndroidApp()) {
      return;
    }
    try {
      window.close();
    } catch {
      // Web browsers restrict programmatic tab closing
    }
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
      {!isLoadingAssets &&
        hud.phase === 'title' &&
        !matchSetupOpen &&
        !mpOpen &&
        !hudEditorOpen &&
        !webglError && (
          <TitleOverlay
            bestScore={hud.bestScore}
            onStart={handleOpenMatchSetup}
            onOpenMultiplayer={handleOpenMultiplayer}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenHelp={() => setMenuModal('help')}
            onOpenExit={handleExitApp}
          />
        )}

      {/* Pre-Match Setup Modal: 5 Maps + 3 Difficulties */}
      {!isLoadingAssets && matchSetupOpen && !webglError && (
        <MatchSetupModal
          selectedMapId={selectedMapId}
          selectedDifficulty={selectedDifficulty}
          onSelectMap={handleSelectMap}
          onSelectDifficulty={handleSelectDifficulty}
          onLaunch={handleLaunchMatch}
          onClose={() => setMatchSetupOpen(false)}
        />
      )}

      {/* Real-Time Online Multiplayer Lobby & Room Browser */}
      {!isLoadingAssets && mpOpen && !webglError && (
        <MultiplayerLobbyModal
          connectionStatus={mpConnectionStatus}
          callsign={callsign}
          rooms={mpRooms}
          activeRoom={activeRoom}
          localPlayerId={mpLocalId}
          roundResult={mpRoundResult}
          errorMessage={mpError}
          onCallsignChange={handleCallsignChange}
          onRefreshRooms={() => mpClientRef.current?.requestRoomsList()}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onLeaveRoom={handleLeaveRoom}
          onUpdateConfig={(cfg) => mpClientRef.current?.updateRoomConfig(cfg)}
          onStartMatch={() => mpClientRef.current?.startMatch()}
          onDismissRoundResult={() => setMpRoundResult(null)}
          onClose={() => setMpOpen(false)}
        />
      )}

      {/* Active Gameplay HUD (Combat, Deathcam & Ghost Bird Spectator) */}
      {!isLoadingAssets && hud.phase === 'playing' && !hudEditorOpen && !webglError && (
        <>
          <GameHud
            hud={hud}
            muted={muted}
            showTouchControls={showTouchControls}
            emoteWheelOpen={emoteWheelOpen}
            roundIntermission={mpIntermission}
            onSelectEquip={handleSelectEquip}
            onTogglePause={handleResume}
            onToggleMute={handleToggleMute}
            onToggleTouchControls={handleToggleTouch}
            onToggleEmoteWheel={handleToggleEmoteWheel}
            onSkipDeathCam={() => engineRef.current?.skipDeathCam()}
            onCycleGhostFocus={() => engineRef.current?.cycleGhostFocus()}
            onGhostVerticalChange={(dir) => engineRef.current?.setGhostVerticalInput(dir)}
            onLeaveMultiplayer={handleLeaveMultiplayerMatch}
          />
          {emoteWheelOpen && !hud.deathCam && !hud.spectatingGhost && (
            <EmoteWheel
              activeEmote={hud.activeEmote}
              onSelectEmote={handleSelectEmote}
              onClose={handleCloseEmoteWheel}
              onHoverSliceChange={(emote) => {
                hoveredEmoteRef.current = emote;
              }}
            />
          )}
          {showTouchControls && !hud.deathCam && !emoteWheelOpen && (
            <TouchControls
              equip={hud.equip}
              zoomed={hud.zoomed}
              reloading={hud.reloading}
              inCover={hud.inCover}
              canTakeCover={hud.canTakeCover}
              rolling={hud.rolling}
              nearCrumb={hud.nearCrumb}
              nearCivilianBird={hud.nearCivilianBird}
              settings={settings}
              spectatingGhost={hud.spectatingGhost}
              onMoveChange={(x, y) => engineRef.current?.setTouchMove(x, y)}
              onLookDelta={(dx, dy) => engineRef.current?.addTouchLook(dx, dy)}
              onFireHeldChange={(held) => engineRef.current?.setFireHeld(held)}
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
            mapName={hud.mapName}
            score={hud.score}
            agentsRemaining={hud.agentsRemaining}
            onResume={handleResume}
            onRestart={handleRestart}
            onNextMission={handleNextMission}
            onTitle={handleTitle}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

      {/* Help / Exit Modals */}
      {!isLoadingAssets && menuModal !== 'none' && !webglError && (
        <MenuInfoModal
          kind={menuModal}
          isAndroidApp={isNativeAndroidApp()}
          onClose={() => setMenuModal('none')}
          onReturnToMenu={() => setMenuModal('none')}
          onConfirmExit={handleConfirmExitApp}
        />
      )}

      {/* Full Settings Modal (HUD, Graphics, Audio, Resolution & POV) */}
      {!isLoadingAssets && settingsOpen && !webglError && (
        <SettingsModal
          settings={settings}
          showTouchControls={showTouchControls}
          gamepadConnected={hud.gamepadConnected}
          gamepadName={hud.gamepadName}
          onUpdateSettings={handleUpdateSettings}
          onToggleTouchControls={setShowTouchControls}
          onOpenHudEditor={handleOpenHudEditor}
          onPlayAudioTest={() => engineRef.current?.playAudioTest()}
          onClose={() => {
            setSettingsOpen(false);
            if (hud.phase === 'playing') {
              engineRef.current?.resumeAndLockMouse();
            }
          }}
        />
      )}

      {/* Live Interactive Unrestricted Drag-and-Drop HUD Editor */}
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
