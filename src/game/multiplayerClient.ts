import type {
  ClientWsMessage,
  MultiplayerPlayerState,
  MultiplayerRoundResult,
  RemoteBombEvent,
  RemoteShotEvent,
  RoomSnapshot,
  RoomSummaryInfo,
  ServerWsMessage,
} from './multiplayerTypes';
import type { MapId, Vec3, WeaponId } from './types';

export type MpConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export interface MultiplayerClientHandlers {
  onConnectionChange?: (status: MpConnectionStatus) => void;
  onWelcome?: (playerId: string) => void;
  onRoomsList?: (rooms: RoomSummaryInfo[]) => void;
  onRoomSnapshot?: (room: RoomSnapshot, yourId: string) => void;
  onRoomLeft?: () => void;
  onError?: (message: string) => void;
  onMatchStarted?: (room: RoomSnapshot) => void;
  onPlayerState?: (player: MultiplayerPlayerState) => void;
  onRemoteShot?: (shot: RemoteShotEvent) => void;
  onRemoteBomb?: (bomb: RemoteBombEvent) => void;
  onPlayerDamaged?: (ev: Extract<ServerWsMessage, { type: 'player:damaged' }>) => void;
  onPlayerEliminated?: (ev: Extract<ServerWsMessage, { type: 'player:eliminated' }>) => void;
  onMatchEnded?: (result: MultiplayerRoundResult, room: RoomSnapshot) => void;
  onMatchTimer?: (timeRemainingSec: number) => void;
}

const CALLSIGN_STORAGE_KEY = 'pigeon_agents_callsign_v1';

export function loadSavedCallsign(): string {
  try {
    const saved = window.localStorage.getItem(CALLSIGN_STORAGE_KEY);
    if (saved && saved.trim().length >= 2) return saved.trim().slice(0, 18);
  } catch {
    // Ignore storage error
  }
  const suffix = Math.floor(100 + Math.random() * 900);
  return `Agent-${suffix}`;
}

export function saveCallsign(name: string): void {
  try {
    window.localStorage.setItem(CALLSIGN_STORAGE_KEY, name.trim().slice(0, 18));
  } catch {
    // Ignore storage error
  }
}

export function resolveWebSocketUrl(): string {
  if (typeof window === 'undefined') return 'ws://localhost:3000/ws';
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

/**
 * Resilient WebSocket client for real-time Pigeon Agents multiplayer.
 * Supports automatic reconnection and clean event dispatching.
 */
export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private handlers: MultiplayerClientHandlers;
  private status: MpConnectionStatus = 'disconnected';
  private playerId: string | null = null;
  private shouldStayConnected = false;
  private reconnectTimer: number | null = null;
  private pendingQueue: ClientWsMessage[] = [];

  constructor(handlers: MultiplayerClientHandlers) {
    this.handlers = handlers;
  }

  public setHandlers(handlers: MultiplayerClientHandlers): void {
    this.handlers = handlers;
  }

  public getPlayerId(): string | null {
    return this.playerId;
  }

  public getStatus(): MpConnectionStatus {
    return this.status;
  }

  public connect(): void {
    this.shouldStayConnected = true;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.openSocket();
  }

  public disconnect(): void {
    this.shouldStayConnected = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.pendingQueue = [];
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
    this.setStatus('disconnected');
  }

  private setStatus(next: MpConnectionStatus): void {
    if (this.status === next) return;
    this.status = next;
    this.handlers.onConnectionChange?.(next);
  }

  private openSocket(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.setStatus('connecting');
    try {
      const ws = new WebSocket(resolveWebSocketUrl());
      this.ws = ws;

      ws.onopen = () => {
        if (this.ws !== ws) return;
        this.setStatus('connected');
        // Flush any queued messages cleanly
        while (this.pendingQueue.length > 0 && ws.readyState === WebSocket.OPEN) {
          const msg = this.pendingQueue.shift();
          if (msg) ws.send(JSON.stringify(msg));
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as ServerWsMessage;
          this.dispatchMessage(msg);
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (this.ws === ws) {
          this.ws = null;
        }
        this.setStatus('disconnected');
        if (this.shouldStayConnected) {
          this.reconnectTimer = window.setTimeout(() => {
            if (this.shouldStayConnected) this.openSocket();
          }, 1800);
        }
      };

      ws.onerror = () => {
        // Close event handles reconnect cleanly
      };
    } catch {
      this.setStatus('disconnected');
    }
  }

  private dispatchMessage(msg: ServerWsMessage): void {
    switch (msg.type) {
      case 'welcome':
        this.playerId = msg.playerId;
        this.handlers.onWelcome?.(msg.playerId);
        break;
      case 'rooms:list':
        this.handlers.onRoomsList?.(msg.rooms);
        break;
      case 'room:snapshot':
        this.playerId = msg.yourId;
        this.handlers.onRoomSnapshot?.(msg.room, msg.yourId);
        break;
      case 'room:left':
        this.handlers.onRoomLeft?.();
        break;
      case 'room:error':
        this.handlers.onError?.(msg.message);
        break;
      case 'match:started':
        this.handlers.onMatchStarted?.(msg.room);
        break;
      case 'player:state_broadcast':
        this.handlers.onPlayerState?.(msg.player);
        break;
      case 'player:shot_broadcast':
        this.handlers.onRemoteShot?.(msg.shot);
        break;
      case 'player:bomb_broadcast':
        this.handlers.onRemoteBomb?.(msg.bomb);
        break;
      case 'player:damaged':
        this.handlers.onPlayerDamaged?.(msg);
        break;
      case 'player:eliminated':
        this.handlers.onPlayerEliminated?.(msg);
        break;
      case 'match:ended':
        this.handlers.onMatchEnded?.(msg.result, msg.room);
        break;
      case 'match:timer':
        this.handlers.onMatchTimer?.(msg.timeRemainingSec);
        break;
    }
  }

  public send(msg: ClientWsMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else if (msg.type !== 'player:state') {
      // Buffer non-high-frequency control messages while connecting
      if (this.pendingQueue.length < 16) {
        this.pendingQueue.push(msg);
      }
      if (!this.shouldStayConnected) {
        this.connect();
      }
    }
  }

  public requestRoomsList(): void {
    this.send({ type: 'rooms:list' });
  }

  public createRoom(params: {
    name: string;
    mapId: MapId;
    maxPlayers?: number;
    fillBots?: boolean;
  }): void {
    saveCallsign(params.name);
    this.send({
      type: 'room:create',
      name: params.name,
      mapId: params.mapId,
      maxPlayers: params.maxPlayers ?? 8,
      fillBots: params.fillBots ?? true,
    });
  }

  public joinRoom(code: string, name: string): void {
    saveCallsign(name);
    this.send({ type: 'room:join', code, name });
  }

  public leaveRoom(): void {
    this.send({ type: 'room:leave' });
  }

  public updateRoomConfig(config: {
    mapId?: MapId;
    fillBots?: boolean;
    maxPlayers?: number;
  }): void {
    this.send({ type: 'room:update_config', ...config });
  }

  public startMatch(): void {
    this.send({ type: 'match:start' });
  }

  public returnToLobby(): void {
    this.send({ type: 'match:return_lobby' });
  }

  public sendShoot(params: {
    weaponId: WeaponId;
    origin: Vec3;
    target: Vec3;
    hitPlayerId?: string;
    distance?: number;
  }): void {
    this.send({ type: 'player:shoot', ...params });
  }

  public sendBombThrow(origin: Vec3, velocity: Vec3): void {
    this.send({ type: 'player:bomb_throw', origin, velocity });
  }

  public sendBombHit(targetPlayerId: string, distance: number, detonationPos: Vec3): void {
    this.send({ type: 'player:bomb_hit', targetPlayerId, distance, detonationPos });
  }

  public sendSelfEliminated(params: {
    killerName: string;
    killerPos: Vec3;
    victimPos: Vec3;
    weaponLabel: string;
  }): void {
    this.send({ type: 'player:self_eliminated', ...params });
  }

  public sendHealCrumb(amount: number): void {
    this.send({ type: 'player:heal_crumb', amount });
  }
}
