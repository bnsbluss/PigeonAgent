import type { EquipSlot, MapId, PigeonEmoteId, Vec3, WeaponId } from './types';

export type MultiplayerPlayerRole = 'alive' | 'ghost';

export interface MultiplayerPlayerState {
  id: string;
  name: string;
  isHost: boolean;
  role: MultiplayerPlayerRole;
  hp: number;
  maxHp: number;
  kills: number;
  deaths: number;
  roundWins: number;
  colorVariant: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  vx: number;
  vz: number;
  airborne: boolean;
  pecking: boolean;
  emote: PigeonEmoteId | null;
  inCover: boolean;
  coverPeeking: boolean;
  coverEdgeDir: -1 | 0 | 1;
  rolling: boolean;
  perchedOnWire: boolean;
  equip: EquipSlot;
  activeWeapon: WeaponId;
  revealed: boolean;
  lastUpdatedAt: number;
}

export interface RoomSummaryInfo {
  code: string;
  mapId: MapId;
  status: 'lobby' | 'playing';
  playerCount: number;
  maxPlayers: number;
  hostName: string;
  fillBots: boolean;
  roundNumber: number;
  totalRounds: number;
}

export interface RoomSnapshot {
  code: string;
  mapId: MapId;
  status: 'lobby' | 'playing';
  hostId: string;
  maxPlayers: number;
  fillBots: boolean;
  roundNumber: number;
  totalRounds: number;
  timeRemainingSec: number;
  matchSeed: number;
  players: MultiplayerPlayerState[];
}

export interface DeathCamInfo {
  killerId: string;
  killerName: string;
  killerIsBot: boolean;
  weaponId: WeaponId | 'pistol';
  weaponLabel: string;
  killerPos: Vec3;
  victimPos: Vec3;
  distanceMeters: number;
  durationSec: number;
  remainingSec: number;
}

export interface GhostPlayerMarker {
  id: string;
  name: string;
  isBot: boolean;
  hp: number;
  maxHp: number;
  weaponLabel: string;
  statusLabel: string;
  distanceMeters: number;
  screenX: number; // 0..1 normalized viewport X
  screenY: number; // 0..1 normalized viewport Y
  inFront: boolean;
}

export interface MultiplayerRoundIntermission {
  completedRound: number;
  totalRounds: number;
  nextRound: number;
  roundWinnerId: string | null;
  roundWinnerName: string;
  nextRoundInSec: number;
  standings: Array<{
    id: string;
    name: string;
    roundWins: number;
    kills: number;
  }>;
}

export interface MultiplayerRoundResult {
  winnerId: string | null;
  winnerName: string;
  reason: 'last_standing' | 'timeout' | 'aborted';
  roundNumber: number;
  totalRounds: number;
  isSeriesFinal: boolean;
  standings: Array<{
    id: string;
    name: string;
    kills: number;
    roundWins: number;
    alive: boolean;
  }>;
}

export interface RemoteShotEvent {
  shooterId: string;
  shooterName: string;
  weaponId: WeaponId;
  origin: Vec3;
  target: Vec3;
}

export interface RemoteBombEvent {
  throwerId: string;
  throwerName: string;
  origin: Vec3;
  velocity: Vec3;
}

// ==================== CLIENT -> SERVER MESSAGES ====================

export type ClientWsMessage =
  | { type: 'rooms:list' }
  | {
      type: 'room:create';
      name: string;
      mapId: MapId;
      maxPlayers?: number;
      fillBots?: boolean;
      totalRounds?: number;
    }
  | {
      type: 'room:join';
      code: string;
      name: string;
    }
  | { type: 'room:leave' }
  | {
      type: 'room:update_config';
      mapId?: MapId;
      fillBots?: boolean;
      maxPlayers?: number;
      totalRounds?: number;
    }
  | { type: 'match:start' }
  | { type: 'match:return_lobby' }
  | {
      type: 'player:state';
      x: number;
      y: number;
      z: number;
      yaw: number;
      pitch: number;
      vx: number;
      vz: number;
      airborne: boolean;
      pecking: boolean;
      emote?: PigeonEmoteId | null;
      inCover: boolean;
      coverPeeking: boolean;
      coverEdgeDir: -1 | 0 | 1;
      rolling: boolean;
      perchedOnWire: boolean;
      equip: EquipSlot;
      activeWeapon: WeaponId;
      revealed: boolean;
    }
  | {
      type: 'player:shoot';
      weaponId: WeaponId;
      origin: Vec3;
      target: Vec3;
      hitPlayerId?: string;
      distance?: number;
    }
  | {
      type: 'player:bomb_throw';
      origin: Vec3;
      velocity: Vec3;
    }
  | {
      type: 'player:bomb_hit';
      targetPlayerId: string;
      distance: number;
      detonationPos: Vec3;
    }
  | {
      type: 'player:self_eliminated';
      killerName: string;
      killerPos: Vec3;
      victimPos: Vec3;
      weaponLabel: string;
    }
  | {
      type: 'player:heal_crumb';
      amount: number;
    };

// ==================== SERVER -> CLIENT MESSAGES ====================

export type ServerWsMessage =
  | { type: 'welcome'; playerId: string }
  | { type: 'rooms:list'; rooms: RoomSummaryInfo[] }
  | { type: 'room:snapshot'; room: RoomSnapshot; yourId: string }
  | { type: 'room:left' }
  | { type: 'room:error'; message: string }
  | { type: 'match:started'; room: RoomSnapshot }
  | {
      type: 'match:round_ended';
      intermission: MultiplayerRoundIntermission;
      room: RoomSnapshot;
    }
  | {
      type: 'player:state_broadcast';
      player: MultiplayerPlayerState;
    }
  | {
      type: 'player:shot_broadcast';
      shot: RemoteShotEvent;
    }
  | {
      type: 'player:bomb_broadcast';
      bomb: RemoteBombEvent;
    }
  | {
      type: 'player:damaged';
      victimId: string;
      attackerId: string;
      attackerName: string;
      weaponId: WeaponId;
      damage: number;
      remainingHp: number;
      attackerPos: Vec3;
    }
  | {
      type: 'player:eliminated';
      victimId: string;
      victimName: string;
      killerId: string;
      killerName: string;
      killerIsBot: boolean;
      weaponId: WeaponId | 'pistol';
      weaponLabel: string;
      killerPos: Vec3;
      victimPos: Vec3;
      distanceMeters: number;
      aliveCount: number;
    }
  | {
      type: 'match:ended';
      result: MultiplayerRoundResult;
      room: RoomSnapshot;
    }
  | {
      type: 'match:timer';
      timeRemainingSec: number;
    };

export const VALID_MAP_IDS: readonly MapId[] = [
  'downtown',
  'sunset_dock',
  'neon_district',
  'industrial_mill',
  'garden_terrace',
];

export const VALID_WEAPON_IDS: readonly WeaponId[] = [
  'sniper',
  'ak47',
  'mp7',
  'uzi',
  'bomb',
];

export const VALID_EQUIP_SLOTS: readonly EquipSlot[] = [
  'disguise',
  'binoculars',
  'sniper',
  'ak47',
  'mp7',
  'uzi',
  'bomb',
];

export function sanitizeCallsign(raw: unknown): string {
  if (typeof raw !== 'string') return 'Agent';
  // Strip control characters and trim safely
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, 18);
  return cleaned.length >= 2 ? cleaned : 'Agent';
}

export function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
}

export function isValidMapId(raw: unknown): raw is MapId {
  return typeof raw === 'string' && (VALID_MAP_IDS as readonly string[]).includes(raw);
}

export function isValidWeaponId(raw: unknown): raw is WeaponId {
  return typeof raw === 'string' && (VALID_WEAPON_IDS as readonly string[]).includes(raw);
}

export function isValidEquipSlot(raw: unknown): raw is EquipSlot {
  return typeof raw === 'string' && (VALID_EQUIP_SLOTS as readonly string[]).includes(raw);
}
