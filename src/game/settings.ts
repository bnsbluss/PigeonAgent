export type GraphicsQuality = 'low' | 'medium' | 'high';
export type CameraPovMode = 'third_person' | 'close_shoulder' | 'first_person';

export type HudControlId =
  | 'joystick'
  | 'fire'
  | 'flap'
  | 'zoom'
  | 'blend'
  | 'roll'
  | 'cover'
  | 'reload'
  | 'weapon';

export interface HudButtonTransform {
  /** Normalized horizontal viewport center (0.04 .. 0.96) — freely draggable anywhere on screen */
  xPct: number;
  /** Normalized vertical viewport center (0.07 .. 0.93) — freely draggable anywhere on screen */
  yPct: number;
  /** Per-control scale multiplier (0.65 .. 1.45) */
  scale: number;
  /** Per-control opacity multiplier (0.25 .. 1.0) */
  opacity: number;
}

export interface GameSettings {
  // Graphics
  graphicsQuality: GraphicsQuality;
  shadowsEnabled: boolean;
  resolutionScale: number; // 0.65 .. 1.25

  // Audio
  muted: boolean;
  masterVolume: number; // 0 .. 1
  sfxVolume: number; // 0 .. 1
  ambientVolume: number; // 0 .. 1

  // Camera & POV
  fovDegrees: number; // 48 .. 92
  povMode: CameraPovMode;
  aimSensitivity: number; // 0.4 .. 2.0
  mouseLockMode: boolean; // PC Pointer Lock mode

  // HUD Touch Layout
  hudGlobalScale: number; // 0.7 .. 1.35
  hudGlobalOpacity: number; // 0.25 .. 1.0
  hudTransforms: Record<HudControlId, HudButtonTransform>;
}

export const ALL_HUD_CONTROL_IDS: HudControlId[] = [
  'joystick',
  'fire',
  'flap',
  'zoom',
  'blend',
  'roll',
  'cover',
  'reload',
  'weapon',
];

export const HUD_CONTROL_LABELS: Record<HudControlId, string> = {
  joystick: 'Joystick',
  fire: 'Fire',
  flap: 'Flap / Terbang',
  zoom: 'Zoom / Scope',
  blend: 'Peck / +HP',
  roll: 'Dodge Roll',
  cover: 'Wall Cover',
  reload: 'Reload',
  weapon: 'Holster / Swap',
};

/**
 * Ergonomic landscape-first default screen coordinates (as viewport percentage).
 * Every control can be freely dragged anywhere across [0.04..0.96, 0.07..0.93].
 */
export function createDefaultHudTransforms(): Record<HudControlId, HudButtonTransform> {
  return {
    joystick: { xPct: 0.11, yPct: 0.77, scale: 1, opacity: 1 },
    fire: { xPct: 0.92, yPct: 0.80, scale: 1, opacity: 1 },
    flap: { xPct: 0.92, yPct: 0.56, scale: 1, opacity: 1 },
    zoom: { xPct: 0.83, yPct: 0.63, scale: 1, opacity: 1 },
    blend: { xPct: 0.82, yPct: 0.84, scale: 1, opacity: 1 },
    roll: { xPct: 0.74, yPct: 0.84, scale: 1, opacity: 1 },
    cover: { xPct: 0.74, yPct: 0.65, scale: 1, opacity: 1 },
    reload: { xPct: 0.84, yPct: 0.45, scale: 1, opacity: 1 },
    weapon: { xPct: 0.76, yPct: 0.48, scale: 1, opacity: 1 },
  };
}

export function isTouchMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return isMobileUa || coarse;
}

export function isLowMidMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 8;
  return isTouchMobileDevice() || cores <= 4;
}

export function createDefaultSettings(): GameSettings {
  const mobile = isLowMidMobileDevice();
  const touchMobile = isTouchMobileDevice();
  return {
    graphicsQuality: mobile ? 'medium' : 'high',
    shadowsEnabled: !mobile,
    resolutionScale: mobile ? 0.85 : 1.0,
    muted: false,
    masterVolume: 0.95,
    sfxVolume: 0.95,
    ambientVolume: 0.78,
    fovDegrees: 56,
    povMode: 'third_person',
    aimSensitivity: 1.0,
    mouseLockMode: !touchMobile,
    hudGlobalScale: 1.0,
    hudGlobalOpacity: 0.92,
    hudTransforms: createDefaultHudTransforms(),
  };
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

export function sanitizeSettings(raw: Partial<GameSettings> | null | undefined): GameSettings {
  const def = createDefaultSettings();
  if (!raw || typeof raw !== 'object') return def;

  const transforms = createDefaultHudTransforms();
  if (raw.hudTransforms && typeof raw.hudTransforms === 'object') {
    for (const id of ALL_HUD_CONTROL_IDS) {
      const t = raw.hudTransforms[id] as Partial<HudButtonTransform> | undefined;
      if (t && typeof t === 'object') {
        const base = transforms[id];
        transforms[id] = {
          xPct: clamp(Number(t.xPct ?? base.xPct), 0.04, 0.96),
          yPct: clamp(Number(t.yPct ?? base.yPct), 0.07, 0.93),
          scale: clamp(Number(t.scale ?? 1), 0.65, 1.45),
          opacity: clamp(Number(t.opacity ?? 1), 0.25, 1.0),
        };
      }
    }
  }

  const quality: GraphicsQuality =
    raw.graphicsQuality === 'low' ||
    raw.graphicsQuality === 'medium' ||
    raw.graphicsQuality === 'high'
      ? raw.graphicsQuality
      : def.graphicsQuality;

  const povMode: CameraPovMode =
    raw.povMode === 'third_person' ||
    raw.povMode === 'close_shoulder' ||
    raw.povMode === 'first_person'
      ? raw.povMode
      : def.povMode;

  return {
    graphicsQuality: quality,
    shadowsEnabled: typeof raw.shadowsEnabled === 'boolean' ? raw.shadowsEnabled : def.shadowsEnabled,
    resolutionScale: clamp(Number(raw.resolutionScale ?? def.resolutionScale), 0.65, 1.25),
    muted: typeof raw.muted === 'boolean' ? raw.muted : def.muted,
    masterVolume: clamp(Number(raw.masterVolume ?? def.masterVolume), 0, 1),
    sfxVolume: clamp(Number(raw.sfxVolume ?? def.sfxVolume), 0, 1),
    ambientVolume: clamp(Number(raw.ambientVolume ?? def.ambientVolume), 0, 1),
    fovDegrees: Math.round(clamp(Number(raw.fovDegrees ?? def.fovDegrees), 48, 92)),
    povMode,
    aimSensitivity: clamp(Number(raw.aimSensitivity ?? def.aimSensitivity), 0.4, 2.0),
    mouseLockMode: typeof raw.mouseLockMode === 'boolean' ? raw.mouseLockMode : def.mouseLockMode,
    hudGlobalScale: clamp(Number(raw.hudGlobalScale ?? def.hudGlobalScale), 0.7, 1.35),
    hudGlobalOpacity: clamp(Number(raw.hudGlobalOpacity ?? def.hudGlobalOpacity), 0.25, 1.0),
    hudTransforms: transforms,
  };
}

const SETTINGS_STORAGE_KEY = 'pigeon_agents_settings_v3';

export function loadSettings(): GameSettings {
  try {
    const str = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!str) return createDefaultSettings();
    return sanitizeSettings(JSON.parse(str) as Partial<GameSettings>);
  } catch {
    return createDefaultSettings();
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
