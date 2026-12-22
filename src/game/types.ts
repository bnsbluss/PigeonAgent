export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type EquipSlot = 'disguise' | 'pistol' | 'binoculars';

export type DifficultyMode = 'standard' | 'veteran';

export type AgentArchetype = 'infiltrator' | 'stalker' | 'sharpshooter';

export interface Vec2 {
  x: number;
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
  difficulty: DifficultyMode;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  equip: EquipSlot;
  zoomed: boolean;
  pecking: boolean;
  inCover: boolean;
  canTakeCover: boolean;
  coverPeeking: boolean;
  coverAtEdge: boolean;
  rolling: boolean;
  nearCrumb: boolean;
  exposure: number; // 0..100
  revealed: boolean;
  agentsRemaining: number; // Includes player (starts at 8 like reference video)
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
}

export interface RunSummary {
  outcome: 'victory' | 'defeat';
  defeatReason: 'eliminated' | 'timeout' | null;
  mission: number;
  score: number;
  bestScore: number;
  clearTimeSec: number;
  eliminatedRivals: number;
  rivalsRemaining: number;
  accuracyPct: number;
  civiliansSpared: number;
  totalCivilians: number;
}
