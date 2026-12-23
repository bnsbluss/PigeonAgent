import { isValidEmoteId } from './emotes.ts';
import type { MapId, Vec3, WeaponId } from './types.ts';
import {
  type ClientWsMessage,
  type MultiplayerPlayerState,
  type MultiplayerRoundResult,
  type RoomSnapshot,
  type RoomSummaryInfo,
  type ServerWsMessage,
  isValidEquipSlot,
  isValidMapId,
  isValidWeaponId,
  sanitizeCallsign,
  sanitizeRoomCode,
} from './multiplayerTypes.ts';

const MAX_ROOMS = 64;
const MAX_PLAYERS_PER_ROOM = 8;
const MATCH_DURATION_SEC = 240;
const WORLD_CLAMP = 60;

const SERVER_WEAPON_SPECS: Record<
  WeaponId,
  { label: string; damage: number; minCooldownMs: number; blastRadius?: number }
> = {
  sniper: { label: 'SNIPER', damage: 82, minCooldownMs: 850 },
  ak47: { label: 'AK-47', damage: 24, minCooldownMs: 95 },
  mp7: { label: 'MP7', damage: 17, minCooldownMs: 65 },
  uzi: { label: 'UZI', damage: 14, minCooldownMs: 50 },
  bomb: { label: 'BOM', damage: 115, minCooldownMs: 1200, blastRadius: 6.4 },
};

const SPAWN_RING: Array<{ x: number; z: number; yaw: number }> = [
  { x: 0, z: -13.2, yaw: 0 },
  { x: 11.5, z: -8.5, yaw: -0.9 },
  { x: 12.2, z: 7.5, yaw: -2.2 },
  { x: 1.5, z: 13.0, yaw: Math.PI },
  { x: -11.5, z: 8.2, yaw: 2.2 },
  { x: -12.0, z: -7.5, yaw: 0.9 },
  { x: 6.5, z: -12.8, yaw: -0.4 },
  { x: -6.8, z: 12.5, yaw: 2.7 },
];

interface InternalPlayer extends MultiplayerPlayerState {
  lastShotAt: number;
  lastHealAt: number;
}

interface InternalRoom {
  code: string;
  mapId: MapId;
  status: 'lobby' | 'playing';
  hostId: string;
  maxPlayers: number;
  fillBots: boolean;
  roundNumber: number;
  timeRemainingSec: number;
  matchSeed: number;
  players: Map<string, InternalPlayer>;
}

export interface RoomBroadcast {
  targetPlayerIds: string[];
  message: ServerWsMessage;
}

function clampFinite(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeVec3(raw: unknown, fallback: Vec3): Vec3 {
  if (!raw || typeof raw !== 'object') return fallback;
  const r = raw as Partial<Vec3>;
  return {
    x: clampFinite(r.x, -WORLD_CLAMP, WORLD_CLAMP, fallback.x),
    y: clampFinite(r.y, -10, 48, fallback.y),
    z: clampFinite(r.z, -WORLD_CLAMP, WORLD_CLAMP, fallback.z),
  };
}

function computeServerBombDamage(dist: number, radius: number, maxDamage: number): number {
  if (!Number.isFinite(dist) || dist < 0 || dist > radius) return 0;
  const falloff = 1 - (dist / radius) * 0.72;
  return Math.max(12, Math.round(maxDamage * falloff));
}

function randomRoomCode(existing: Map<string, InternalRoom>): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!existing.has(code)) return code;
  }
  return `PG${Date.now().toString(36).slice(-3).toUpperCase()}`;
}

/**
 * Pure, server-authoritative room & combat state manager.
 * Zero I/O dependencies so every rule is 100% deterministic & unit-testable.
 */
export class MultiplayerRoomManager {
  private rooms = new Map<string, InternalRoom>();
  private playerToRoom = new Map<string, string>();
  private nextColorIndex = 0;

  public listRooms(): RoomSummaryInfo[] {
    const out: RoomSummaryInfo[] = [];
    for (const room of this.rooms.values()) {
      const host = room.players.get(room.hostId);
      out.push({
        code: room.code,
        mapId: room.mapId,
        status: room.status,
        playerCount: room.players.size,
        maxPlayers: room.maxPlayers,
        hostName: host?.name ?? 'Host',
        fillBots: room.fillBots,
        roundNumber: room.roundNumber,
      });
    }
    return out;
  }

  public getRoomSnapshot(code: string): RoomSnapshot | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    return this.toSnapshot(room);
  }

  public getPlayerRoomCode(playerId: string): string | null {
    return this.playerToRoom.get(playerId) ?? null;
  }

  public handleMessage(
    playerId: string,
    msg: ClientWsMessage,
    nowMs: number = Date.now(),
  ): RoomBroadcast[] {
    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') {
      return [{ targetPlayerIds: [playerId], message: { type: 'room:error', message: 'Pesan tidak valid.' } }];
    }

    switch (msg.type) {
      case 'rooms:list':
        return [{ targetPlayerIds: [playerId], message: { type: 'rooms:list', rooms: this.listRooms() } }];

      case 'room:create':
        return this.createRoom(playerId, msg, nowMs);

      case 'room:join':
        return this.joinRoom(playerId, msg.code, msg.name, nowMs);

      case 'room:leave':
        return this.removePlayer(playerId, true);

      case 'room:update_config':
        return this.updateRoomConfig(playerId, msg);

      case 'match:start':
        return this.startMatch(playerId, nowMs);

      case 'match:return_lobby':
        return this.returnToLobby(playerId);

      case 'player:state':
        return this.updatePlayerState(playerId, msg, nowMs);

      case 'player:shoot':
        return this.handlePlayerShoot(playerId, msg, nowMs);

      case 'player:bomb_throw':
        return this.handleBombThrow(playerId, msg, nowMs);

      case 'player:bomb_hit':
        return this.handleBombHit(playerId, msg, nowMs);

      case 'player:self_eliminated':
        return this.handleSelfEliminated(playerId, msg);

      case 'player:heal_crumb':
        return this.handleHealCrumb(playerId, msg.amount, nowMs);

      default:
        return [];
    }
  }

  public removePlayer(playerId: string, emitLeftToCaller = false): RoomBroadcast[] {
    const broadcasts: RoomBroadcast[] = [];
    const code = this.playerToRoom.get(playerId);
    if (!code) {
      if (emitLeftToCaller) {
        broadcasts.push({ targetPlayerIds: [playerId], message: { type: 'room:left' } });
      }
      return broadcasts;
    }

    this.playerToRoom.delete(playerId);
    const room = this.rooms.get(code);
    if (!room) return broadcasts;

    room.players.delete(playerId);
    if (emitLeftToCaller) {
      broadcasts.push({ targetPlayerIds: [playerId], message: { type: 'room:left' } });
    }

    if (room.players.size === 0) {
      this.rooms.delete(code);
      return broadcasts;
    }

    // Reassign host if host disconnected
    if (room.hostId === playerId) {
      const nextHost = room.players.values().next().value as InternalPlayer | undefined;
      if (nextHost) {
        room.hostId = nextHost.id;
        nextHost.isHost = true;
      }
    }

    // If match is active and only 1 alive player remains (and no bot fill), conclude round
    if (room.status === 'playing') {
      const endBroadcasts = this.checkRoundCompletion(room);
      if (endBroadcasts.length > 0) {
        broadcasts.push(...endBroadcasts);
        return broadcasts;
      }
    }

    broadcasts.push(...this.broadcastRoomSnapshot(room));
    return broadcasts;
  }

  public tickRooms(dtSec: number): RoomBroadcast[] {
    const broadcasts: RoomBroadcast[] = [];
    for (const room of this.rooms.values()) {
      if (room.status !== 'playing') continue;
      const prevWhole = Math.ceil(room.timeRemainingSec);
      room.timeRemainingSec = Math.max(0, room.timeRemainingSec - dtSec);
      const nextWhole = Math.ceil(room.timeRemainingSec);

      if (room.timeRemainingSec <= 0) {
        broadcasts.push(...this.finishRound(room, 'timeout'));
      } else if (nextWhole !== prevWhole) {
        broadcasts.push({
          targetPlayerIds: Array.from(room.players.keys()),
          message: { type: 'match:timer', timeRemainingSec: nextWhole },
        });
      }
    }
    return broadcasts;
  }

  private createRoom(
    playerId: string,
    msg: Extract<ClientWsMessage, { type: 'room:create' }>,
    nowMs: number,
  ): RoomBroadcast[] {
    // Leave existing room cleanly first
    const cleanup = this.removePlayer(playerId, false);
    if (this.rooms.size >= MAX_ROOMS) {
      return [
        ...cleanup,
        {
          targetPlayerIds: [playerId],
          message: { type: 'room:error', message: 'Server room penuh. Coba bergabung ke room yang ada.' },
        },
      ];
    }

    const code = randomRoomCode(this.rooms);
    const mapId: MapId = isValidMapId(msg.mapId) ? msg.mapId : 'downtown';
    const maxPlayers = Math.round(clampFinite(msg.maxPlayers, 2, MAX_PLAYERS_PER_ROOM, 8));
    const fillBots = typeof msg.fillBots === 'boolean' ? msg.fillBots : true;
    const name = sanitizeCallsign(msg.name);

    const player = this.createPlayerRecord(playerId, name, true, 'alive', 0, nowMs);
    const room: InternalRoom = {
      code,
      mapId,
      status: 'lobby',
      hostId: playerId,
      maxPlayers,
      fillBots,
      roundNumber: 1,
      timeRemainingSec: MATCH_DURATION_SEC,
      matchSeed: Math.floor(Math.random() * 999999),
      players: new Map([[playerId, player]]),
    };

    this.rooms.set(code, room);
    this.playerToRoom.set(playerId, code);

    return [...cleanup, ...this.broadcastRoomSnapshot(room)];
  }

  private joinRoom(
    playerId: string,
    rawCode: string,
    rawName: string,
    nowMs: number,
  ): RoomBroadcast[] {
    const code = sanitizeRoomCode(rawCode);
    const room = this.rooms.get(code);
    if (!room) {
      return [
        {
          targetPlayerIds: [playerId],
          message: { type: 'room:error', message: `Room "${code || '?'}" tidak ditemukan.` },
        },
      ];
    }

    if (room.players.has(playerId)) {
      return this.broadcastRoomSnapshot(room);
    }

    if (room.players.size >= room.maxPlayers) {
      return [
        {
          targetPlayerIds: [playerId],
          message: { type: 'room:error', message: `Room ${code} sudah penuh (${room.maxPlayers}/${room.maxPlayers}).` },
        },
      ];
    }

    const cleanup = this.removePlayer(playerId, false);
    const name = sanitizeCallsign(rawName);
    // Joining a match already in progress spawns you directly as a flying Ghost Bird spectator!
    const initialRole = room.status === 'playing' ? 'ghost' : 'alive';
    const spawnIdx = room.players.size % SPAWN_RING.length;
    const player = this.createPlayerRecord(playerId, name, false, initialRole, spawnIdx, nowMs);
    if (initialRole === 'ghost') {
      player.hp = 0;
      player.y = 7.5;
      player.airborne = true;
    }

    room.players.set(playerId, player);
    this.playerToRoom.set(playerId, code);

    return [...cleanup, ...this.broadcastRoomSnapshot(room)];
  }

  private updateRoomConfig(
    playerId: string,
    msg: Extract<ClientWsMessage, { type: 'room:update_config' }>,
  ): RoomBroadcast[] {
    const room = this.getRoomForPlayer(playerId);
    if (!room) return [];
    if (room.hostId !== playerId) {
      return [
        {
          targetPlayerIds: [playerId],
          message: { type: 'room:error', message: 'Hanya Host yang dapat mengubah pengaturan room.' },
        },
      ];
    }
    if (room.status !== 'lobby') return [];

    if (msg.mapId !== undefined && isValidMapId(msg.mapId)) {
      room.mapId = msg.mapId;
    }
    if (typeof msg.fillBots === 'boolean') {
      room.fillBots = msg.fillBots;
    }
    if (msg.maxPlayers !== undefined) {
      room.maxPlayers = Math.round(
        clampFinite(msg.maxPlayers, Math.max(2, room.players.size), MAX_PLAYERS_PER_ROOM, room.maxPlayers),
      );
    }

    return this.broadcastRoomSnapshot(room);
  }

  private startMatch(playerId: string, nowMs: number): RoomBroadcast[] {
    const room = this.getRoomForPlayer(playerId);
    if (!room) return [];
    if (room.hostId !== playerId) {
      return [
        {
          targetPlayerIds: [playerId],
          message: { type: 'room:error', message: 'Hanya Host yang dapat memulai pertandingan.' },
        },
      ];
    }
    if (room.players.size < 2 && !room.fillBots) {
      return [
        {
          targetPlayerIds: [playerId],
          message: {
            type: 'room:error',
            message: 'Minimal 2 pemain untuk mulai tanpa Bot Agen, atau aktifkan "Isi Bot Agen".',
          },
        },
      ];
    }

    room.status = 'playing';
    room.timeRemainingSec = MATCH_DURATION_SEC;
    room.matchSeed = Math.floor(Math.random() * 999999);

    let idx = 0;
    for (const p of room.players.values()) {
      const sp = SPAWN_RING[idx % SPAWN_RING.length];
      p.role = 'alive';
      p.hp = 100;
      p.maxHp = 100;
      p.x = sp.x;
      p.y = 0;
      p.z = sp.z;
      p.yaw = sp.yaw;
      p.pitch = 0.05;
      p.vx = 0;
      p.vz = 0;
      p.airborne = false;
      p.pecking = false;
      p.emote = null;
      p.inCover = false;
      p.coverPeeking = false;
      p.coverEdgeDir = 0;
      p.rolling = false;
      p.perchedOnWire = false;
      p.equip = 'disguise';
      p.activeWeapon = 'ak47';
      p.revealed = false;
      p.lastUpdatedAt = nowMs;
      p.lastShotAt = 0;
      idx++;
    }

    const snap = this.toSnapshot(room);
    return [
      {
        targetPlayerIds: Array.from(room.players.keys()),
        message: { type: 'match:started', room: snap },
      },
    ];
  }

  private returnToLobby(playerId: string): RoomBroadcast[] {
    const room = this.getRoomForPlayer(playerId);
    if (!room) return [];
    if (room.hostId !== playerId) return [];

    room.status = 'lobby';
    room.timeRemainingSec = MATCH_DURATION_SEC;
    for (const p of room.players.values()) {
      p.role = 'alive';
      p.hp = 100;
      p.y = 0;
    }
    return this.broadcastRoomSnapshot(room);
  }

  private updatePlayerState(
    playerId: string,
    msg: Extract<ClientWsMessage, { type: 'player:state' }>,
    nowMs: number,
  ): RoomBroadcast[] {
    const room = this.getRoomForPlayer(playerId);
    if (!room || room.status !== 'playing') return [];
    const player = room.players.get(playerId);
    if (!player) return [];

    player.x = clampFinite(msg.x, -WORLD_CLAMP, WORLD_CLAMP, player.x);
    player.y = clampFinite(msg.y, -8, 38, player.y);
    player.z = clampFinite(msg.z, -WORLD_CLAMP, WORLD_CLAMP, player.z);
    player.yaw = clampFinite(msg.yaw, -Math.PI * 4, Math.PI * 4, player.yaw);
    player.pitch = clampFinite(msg.pitch, -1.35, 1.35, player.pitch);
    player.vx = clampFinite(msg.vx, -24, 24, 0);
    player.vz = clampFinite(msg.vz, -24, 24, 0);
    player.airborne = Boolean(msg.airborne);
    player.pecking = Boolean(msg.pecking);
    player.emote = isValidEmoteId(msg.emote) ? msg.emote : null;
    player.inCover = Boolean(msg.inCover);
    player.coverPeeking = Boolean(msg.coverPeeking);
    player.coverEdgeDir = msg.coverEdgeDir === -1 || msg.coverEdgeDir === 1 ? msg.coverEdgeDir : 0;
    player.rolling = Boolean(msg.rolling);
    player.perchedOnWire = Boolean(msg.perchedOnWire);
    player.equip = isValidEquipSlot(msg.equip) ? msg.equip : player.equip;
    player.activeWeapon = isValidWeaponId(msg.activeWeapon) ? msg.activeWeapon : player.activeWeapon;
    player.revealed = Boolean(msg.revealed);
    player.lastUpdatedAt = nowMs;

    const others = Array.from(room.players.keys()).filter((id) => id !== playerId);
    if (others.length === 0) return [];

    return [
      {
        targetPlayerIds: others,
        message: {
          type: 'player:state_broadcast',
          player: this.clonePlayer(player),
        },
      },
    ];
  }

  private handlePlayerShoot(
    playerId: string,
    msg: Extract<ClientWsMessage, { type: 'player:shoot' }>,
    nowMs: number,
  ): RoomBroadcast[] {
    const room = this.getRoomForPlayer(playerId);
    if (!room || room.status !== 'playing') return [];
    const shooter = room.players.get(playerId);
    if (!shooter || shooter.role !== 'alive' || shooter.hp <= 0) return [];
    if (!isValidWeaponId(msg.weaponId) || msg.weaponId === 'bomb') return [];

    const spec = SERVER_WEAPON_SPECS[msg.weaponId];
    if (nowMs - shooter.lastShotAt < spec.minCooldownMs * 0.72) {
      return [];
    }
    shooter.lastShotAt = nowMs;
    shooter.revealed = true;

    const origin = sanitizeVec3(msg.origin, { x: shooter.x, y: shooter.y + 0.55, z: shooter.z });
    const target = sanitizeVec3(msg.target, { x: shooter.x, y: shooter.y + 0.55, z: shooter.z + 10 });

    const broadcasts: RoomBroadcast[] = [];
    const others = Array.from(room.players.keys()).filter((id) => id !== playerId);
    if (others.length > 0) {
      broadcasts.push({
        targetPlayerIds: others,
        message: {
          type: 'player:shot_broadcast',
          shot: {
            shooterId: shooter.id,
            shooterName: shooter.name,
            weaponId: msg.weaponId,
            origin,
            target,
          },
        },
      });
    }

    if (typeof msg.hitPlayerId === 'string' && msg.hitPlayerId !== shooter.id) {
      const victim = room.players.get(msg.hitPlayerId);
      if (victim && victim.role === 'alive' && victim.hp > 0) {
        const trueDist = Math.hypot(victim.x - shooter.x, victim.y - shooter.y, victim.z - shooter.z);
        const closeBonus = msg.weaponId !== 'sniper' && trueDist < 8 ? 1.2 : 1.0;
        const dmg = Math.round(spec.damage * closeBonus);
        broadcasts.push(
          ...this.applyPlayerDamage(
            room,
            shooter,
            victim,
            msg.weaponId,
            dmg,
            { x: shooter.x, y: shooter.y + 0.55, z: shooter.z },
            trueDist,
          ),
        );
      }
    }

    return broadcasts;
  }

  private handleBombThrow(
    playerId: string,
    msg: Extract<ClientWsMessage, { type: 'player:bomb_throw' }>,
    nowMs: number,
  ): RoomBroadcast[] {
    const room = this.getRoomForPlayer(playerId);
    if (!room || room.status !== 'playing') return [];
    const thrower = room.players.get(playerId);
    if (!thrower || thrower.role !== 'alive' || thrower.hp <= 0) return [];

    if (nowMs - thrower.lastShotAt < 700) return [];
    thrower.lastShotAt = nowMs;
    thrower.revealed = true;

    const origin = sanitizeVec3(msg.origin, { x: thrower.x, y: thrower.y + 0.75, z: thrower.z });
    const velocity = {
      x: clampFinite(msg.velocity?.x, -30, 30, 0),
      y: clampFinite(msg.velocity?.y, -20, 30, 5),
      z: clampFinite(msg.velocity?.z, -30, 30, 12),
    };

    const others = Array.from(room.players.keys()).filter((id) => id !== playerId);
    if (others.length === 0) return [];
    return [
      {
        targetPlayerIds: others,
        message: {
          type: 'player:bomb_broadcast',
          bomb: {
            throwerId: thrower.id,
            throwerName: thrower.name,
            origin,
            velocity,
          },
        },
      },
    ];
  }

  private handleBombHit(
    playerId: string,
    msg: Extract<ClientWsMessage, { type: 'player:bomb_hit' }>,
    _nowMs: number,
  ): RoomBroadcast[] {
    const room = this.getRoomForPlayer(playerId);
    if (!room || room.status !== 'playing') return [];
    const attacker = room.players.get(playerId);
    const victim = room.players.get(msg.targetPlayerId);
    if (!attacker || !victim || victim.role !== 'alive' || victim.hp <= 0) return [];

    const spec = SERVER_WEAPON_SPECS.bomb;
    const dist = clampFinite(msg.distance, 0, 20, 99);
    const dmg = computeServerBombDamage(dist, spec.blastRadius ?? 6.4, spec.damage);
    if (dmg <= 0) return [];

    const detPos = sanitizeVec3(msg.detonationPos, { x: attacker.x, y: attacker.y + 0.4, z: attacker.z });
    const shotDist = Math.hypot(victim.x - attacker.x, victim.y - attacker.y, victim.z - attacker.z);
    return this.applyPlayerDamage(room, attacker, victim, 'bomb', dmg, detPos, shotDist);
  }

  private handleSelfEliminated(
    playerId: string,
    msg: Extract<ClientWsMessage, { type: 'player:self_eliminated' }>,
  ): RoomBroadcast[] {
    const room = this.getRoomForPlayer(playerId);
    if (!room || room.status !== 'playing') return [];
    const victim = room.players.get(playerId);
    if (!victim || victim.role !== 'alive') return [];

    victim.hp = 0;
    victim.role = 'ghost';
    victim.deaths++;
    const killerPos = sanitizeVec3(msg.killerPos, { x: victim.x, y: victim.y + 1, z: victim.z + 6 });
    const victimPos = sanitizeVec3(msg.victimPos, { x: victim.x, y: victim.y, z: victim.z });
    const dist = Math.max(1, Math.round(Math.hypot(killerPos.x - victimPos.x, killerPos.y - victimPos.y, killerPos.z - victimPos.z)));
    const aliveCount = this.countAlivePlayers(room);

    const broadcasts: RoomBroadcast[] = [
      {
        targetPlayerIds: Array.from(room.players.keys()),
        message: {
          type: 'player:eliminated',
          victimId: victim.id,
          victimName: victim.name,
          killerId: 'bot',
          killerName: sanitizeCallsign(msg.killerName),
          killerIsBot: true,
          weaponId: 'pistol',
          weaponLabel: sanitizeCallsign(msg.weaponLabel || 'PISTOL').toUpperCase(),
          killerPos,
          victimPos,
          distanceMeters: dist,
          aliveCount,
        },
      },
    ];

    // If all human players are now ghosts, finish the round gracefully!
    if (aliveCount === 0) {
      broadcasts.push(...this.finishRound(room, 'last_standing'));
    } else if (!room.fillBots && aliveCount <= 1 && room.players.size >= 2) {
      broadcasts.push(...this.finishRound(room, 'last_standing'));
    }
    return broadcasts;
  }

  private handleHealCrumb(playerId: string, rawAmount: number, nowMs: number): RoomBroadcast[] {
    const room = this.getRoomForPlayer(playerId);
    if (!room || room.status !== 'playing') return [];
    const player = room.players.get(playerId);
    if (!player || player.role !== 'alive' || player.hp <= 0) return [];
    if (nowMs - player.lastHealAt < 1500) return [];

    player.lastHealAt = nowMs;
    const heal = Math.round(clampFinite(rawAmount, 0, 22, 18));
    player.hp = Math.min(player.maxHp, player.hp + heal);
    return [];
  }

  private applyPlayerDamage(
    room: InternalRoom,
    attacker: InternalPlayer,
    victim: InternalPlayer,
    weaponId: WeaponId,
    damage: number,
    attackerPos: Vec3,
    distanceMeters: number,
  ): RoomBroadcast[] {
    victim.hp = Math.max(0, victim.hp - damage);
    const allIds = Array.from(room.players.keys());
    const broadcasts: RoomBroadcast[] = [
      {
        targetPlayerIds: allIds,
        message: {
          type: 'player:damaged',
          victimId: victim.id,
          attackerId: attacker.id,
          attackerName: attacker.name,
          weaponId,
          damage,
          remainingHp: victim.hp,
          attackerPos,
        },
      },
    ];

    if (victim.hp <= 0) {
      victim.role = 'ghost';
      victim.deaths++;
      if (attacker.id !== victim.id) {
        attacker.kills++;
      }
      const aliveCount = this.countAlivePlayers(room);
      const spec = SERVER_WEAPON_SPECS[weaponId];

      broadcasts.push({
        targetPlayerIds: allIds,
        message: {
          type: 'player:eliminated',
          victimId: victim.id,
          victimName: victim.name,
          killerId: attacker.id,
          killerName: attacker.name,
          killerIsBot: false,
          weaponId,
          weaponLabel: spec.label,
          killerPos: { x: attackerPos.x, y: attackerPos.y, z: attackerPos.z },
          victimPos: { x: victim.x, y: victim.y + 0.5, z: victim.z },
          distanceMeters: Math.max(1, Math.round(distanceMeters)),
          aliveCount,
        },
      });

      broadcasts.push(...this.checkRoundCompletion(room));
    }

    return broadcasts;
  }

  private checkRoundCompletion(room: InternalRoom): RoomBroadcast[] {
    const aliveCount = this.countAlivePlayers(room);
    if (aliveCount === 0) {
      return this.finishRound(room, 'last_standing');
    }
    // Pure PvP (no bot agents): match ends when 1 human agent remains standing
    if (!room.fillBots && room.players.size >= 2 && aliveCount <= 1) {
      return this.finishRound(room, 'last_standing');
    }
    return [];
  }

  private finishRound(
    room: InternalRoom,
    reason: MultiplayerRoundResult['reason'],
  ): RoomBroadcast[] {
    const standings = Array.from(room.players.values())
      .map((p) => ({
        id: p.id,
        name: p.name,
        kills: p.kills,
        alive: p.role === 'alive' && p.hp > 0,
      }))
      .sort((a, b) => {
        if (a.alive !== b.alive) return a.alive ? -1 : 1;
        return b.kills - a.kills;
      });

    const winner = standings[0] ?? null;
    const result: MultiplayerRoundResult = {
      winnerId: winner && (winner.alive || winner.kills > 0) ? winner.id : null,
      winnerName: winner && (winner.alive || winner.kills > 0) ? winner.name : 'Agen Bot',
      reason,
      roundNumber: room.roundNumber,
      standings,
    };

    room.status = 'lobby';
    room.roundNumber++;
    room.timeRemainingSec = MATCH_DURATION_SEC;

    const snap = this.toSnapshot(room);
    return [
      {
        targetPlayerIds: Array.from(room.players.keys()),
        message: { type: 'match:ended', result, room: snap },
      },
    ];
  }

  private countAlivePlayers(room: InternalRoom): number {
    let alive = 0;
    for (const p of room.players.values()) {
      if (p.role === 'alive' && p.hp > 0) alive++;
    }
    return alive;
  }

  private getRoomForPlayer(playerId: string): InternalRoom | null {
    const code = this.playerToRoom.get(playerId);
    if (!code) return null;
    return this.rooms.get(code) ?? null;
  }

  private createPlayerRecord(
    id: string,
    name: string,
    isHost: boolean,
    role: 'alive' | 'ghost',
    spawnIdx: number,
    nowMs: number,
  ): InternalPlayer {
    const sp = SPAWN_RING[spawnIdx % SPAWN_RING.length];
    return {
      id,
      name,
      isHost,
      role,
      hp: role === 'alive' ? 100 : 0,
      maxHp: 100,
      kills: 0,
      deaths: 0,
      colorVariant: this.nextColorIndex++ % 3,
      x: sp.x,
      y: role === 'ghost' ? 7.5 : 0,
      z: sp.z,
      yaw: sp.yaw,
      pitch: 0.05,
      vx: 0,
      vz: 0,
      airborne: role === 'ghost',
      pecking: false,
      emote: null,
      inCover: false,
      coverPeeking: false,
      coverEdgeDir: 0,
      rolling: false,
      perchedOnWire: false,
      equip: 'disguise',
      activeWeapon: 'ak47',
      revealed: false,
      lastUpdatedAt: nowMs,
      lastShotAt: 0,
      lastHealAt: 0,
    };
  }

  private clonePlayer(p: InternalPlayer): MultiplayerPlayerState {
    return {
      id: p.id,
      name: p.name,
      isHost: p.isHost,
      role: p.role,
      hp: p.hp,
      maxHp: p.maxHp,
      kills: p.kills,
      deaths: p.deaths,
      colorVariant: p.colorVariant,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      pitch: p.pitch,
      vx: p.vx,
      vz: p.vz,
      airborne: p.airborne,
      pecking: p.pecking,
      emote: p.emote,
      inCover: p.inCover,
      coverPeeking: p.coverPeeking,
      coverEdgeDir: p.coverEdgeDir,
      rolling: p.rolling,
      perchedOnWire: p.perchedOnWire,
      equip: p.equip,
      activeWeapon: p.activeWeapon,
      revealed: p.revealed,
      lastUpdatedAt: p.lastUpdatedAt,
    };
  }

  private toSnapshot(room: InternalRoom): RoomSnapshot {
    return {
      code: room.code,
      mapId: room.mapId,
      status: room.status,
      hostId: room.hostId,
      maxPlayers: room.maxPlayers,
      fillBots: room.fillBots,
      roundNumber: room.roundNumber,
      timeRemainingSec: Math.ceil(room.timeRemainingSec),
      matchSeed: room.matchSeed,
      players: Array.from(room.players.values()).map((p) => this.clonePlayer(p)),
    };
  }

  private broadcastRoomSnapshot(room: InternalRoom): RoomBroadcast[] {
    const snap = this.toSnapshot(room);
    const out: RoomBroadcast[] = [];
    for (const pid of room.players.keys()) {
      out.push({
        targetPlayerIds: [pid],
        message: { type: 'room:snapshot', room: snap, yourId: pid },
      });
    }
    return out;
  }
}
