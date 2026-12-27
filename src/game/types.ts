import type { PigeonEmoteId } from './emotes';

export type { PigeonEmoteId };

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type WeaponId = 'sniper' | 'ak47' | 'mp7' | 'uzi' | 'bomb';

export type EquipSlot = 'disguise' | WeaponId | 'binoculars';

export type DifficultyMode = 'easy' | 'standard' | 'veteran';

export type MapId =
  | 'downtown'
  | 'sunset_dock'
  | 'neon_district'
  | 'industrial_mill'
  | 'garden_terrace';

export type AgentArchetype = 'infiltrator' | 'stalker' | 'sharpshooter';

export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AabbObstacle {
  id: string;
  kind: 'penthouse' | 'hvac_large' | 'hvac_tall' | 'crate' | 'parapet';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface WireSegment {
  id: string;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  sag: number;
}

export interface OuterBuilding {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  topY: number;
  baseY: number;
  matIdx: number;
  perchable: boolean;
}

export interface KillFeedItem {
  id: number;
  text: string;
  tone: 'neutral' | 'agent' | 'civilian' | 'warning';
  createdAt: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  outcome: 'none' | 'victory' | 'defeat';
  defeatReason: 'eliminated' | 'timeout' | null;
  mission: number;
  mapId: MapId;
  mapName: string;
  difficulty: DifficultyMode;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  activeWeapon: WeaponId;
  ammo: number;
  maxAmmo: number;
  weaponAmmo: Record<WeaponId, number>;
  reloading: boolean;
  reloadProgress: number;
  equip: EquipSlot;
  zoomed: boolean;
  pecking: boolean;
  activeEmote: PigeonEmoteId | null;
  inCover: boolean;
  canTakeCover: boolean;
  coverPeeking: boolean;
  coverAtEdge: boolean;
  perchedOnWire: boolean;
  onOuterBuilding: boolean;
  rolling: boolean;
  nearCrumb: boolean;
  nearCivilianBird: boolean;
  dizzyIntensity: number; // 0..1
  exposure: number; // 0..100
  revealed: boolean;
  agentsRemaining: number; // Includes player
  totalAgents: number;
  eliminatedRivals: number;
  civiliansHit: number;
  shotsFired: number;
  shotsHit: number;
  score: number;
  bestScore: number;
  timeRemainingSec: number;
  elapsedSec: number;
  calloutText: string | null;
  calloutKey: number;
  hitmarkerKey: number;
  hitmarkerKill: boolean;
  damageFlash: number; // 0..1
  killFeed: KillFeedItem[];
  playerHeadingRad: number;
  compassBlips: Array<{
    angleOffsetRad: number; // -PI..PI relative to camera forward
    suspicious: boolean;
  }>;
  pointerLocked: boolean;
  gamepadConnected: boolean;
  gamepadName: string;
  // Multiplayer, Deathcam & Ghost Spectator state
  isMultiplayer: boolean;
  roomCode: string | null;
  mpRoundNumber: number;
  mpTotalRounds: number;
  deathCam: import('./multiplayerTypes').DeathCamInfo | null;
  spectatingGhost: boolean;
  ghostAltitudeMeters: number;
  ghostFollowName: string | null;
  ghostMarkers: import('./multiplayerTypes').GhostPlayerMarker[];
  multiplayerAliveHumans: number;
  multiplayerTotalHumans: number;
}

export interface RunSummary {
  outcome: 'victory' | 'defeat';
  defeatReason: 'eliminated' | 'timeout' | null;
  mission: number;
  mapId: MapId;
  mapName: string;
  difficulty: DifficultyMode;
  score: number;
  bestScore: number;
  clearTimeSec: number;
  eliminatedRivals: number;
  rivalsRemaining: number;
  accuracyPct: number;
  civiliansSpared: number;
  totalCivilians: number;
}
