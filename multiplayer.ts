import type { GlobalAnnouncement, MapSpawn, RemotePlayer, ServerRoomInfo } from '../game/types';

export interface MultiplayerCallbacks {
  onInit: (data: {
    room: ServerRoomInfo;
    servers: ServerRoomInfo[];
    players: RemotePlayer[];
    spawns: MapSpawn[];
    announcements: GlobalAnnouncement[];
  }) => void;
  onPlayerJoined: (player: RemotePlayer) => void;
  onPlayerLeft: (playerId: string) => void;
  onPlayerMoved: (id: string, x: number, y: number) => void;
  onPlayerUpdated: (player: RemotePlayer) => void;
  onSpawnAdded: (spawn: MapSpawn) => void;
  onSpawnRemoved: (spawnId: string) => void;
  onSpawnCollected: (data: { spawnId: string; kind: MapSpawn['kind']; amount: number; vipSilent: boolean }) => void;
  onAnnouncement: (ann: GlobalAnnouncement) => void;
  onServersList: (servers: ServerRoomInfo[]) => void;
  onStatusChange?: (connected: boolean) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MultiplayerCallbacks;
  private reconnectTimer: number | null = null;
  private closedManually = false;
  private lastJoinPayload: Record<string, unknown> | null = null;
  private lastMoveSentAt = 0;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  connect(joinPayload: {
    id: string;
    username: string;
    equippedFontId: string;
    vipOwned: boolean;
    x: number;
    y: number;
    roomId?: string;
    leftArmGearId?: string;
    rightArmGearId?: string;
  }) {
    this.closedManually = false;
    this.lastJoinPayload = { type: 'join', ...joinPayload };
    this.openSocket();
  }

  private openSocket() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (this.ws.readyState === WebSocket.OPEN && this.lastJoinPayload) {
        this.ws.send(JSON.stringify(this.lastJoinPayload));
      }
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        this.callbacks.onStatusChange?.(true);
        if (this.lastJoinPayload) {
          ws.send(JSON.stringify(this.lastJoinPayload));
        }
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          switch (msg.type) {
            case 'init':
              this.callbacks.onInit({
                room: msg.room,
                servers: msg.servers ?? [],
                players: msg.players ?? [],
                spawns: msg.spawns ?? [],
                announcements: msg.announcements ?? [],
              });
              break;
            case 'player:joined':
              if (msg.player) this.callbacks.onPlayerJoined(msg.player);
              break;
            case 'player:left':
              if (msg.playerId) this.callbacks.onPlayerLeft(msg.playerId);
              break;
            case 'player:moved':
              this.callbacks.onPlayerMoved(msg.id, msg.x, msg.y);
              break;
            case 'player:updated':
              if (msg.player) this.callbacks.onPlayerUpdated(msg.player);
              break;
            case 'spawn:added':
              if (msg.spawn) this.callbacks.onSpawnAdded(msg.spawn);
              break;
            case 'spawn:removed':
              if (msg.spawnId) this.callbacks.onSpawnRemoved(msg.spawnId);
              break;
            case 'spawn:collected':
              this.callbacks.onSpawnCollected({
                spawnId: msg.spawnId,
                kind: msg.kind,
                amount: msg.amount,
                vipSilent: Boolean(msg.vipSilent),
              });
              break;
            case 'announcement':
              if (msg.announcement) this.callbacks.onAnnouncement(msg.announcement);
              break;
            case 'servers:list':
              if (Array.isArray(msg.servers)) this.callbacks.onServersList(msg.servers);
              break;
          }
        } catch {
          // Ignore invalid socket frames
        }
      };

      ws.onclose = () => {
        this.callbacks.onStatusChange?.(false);
        this.ws = null;
        if (!this.closedManually) {
          this.reconnectTimer = window.setTimeout(() => this.openSocket(), 2500);
        }
      };

      ws.onerror = () => {
        // Handled cleanly by onclose reconnect
      };
    } catch {
      // Ignore connection errors in isolated environments
    }
  }

  switchRoom(roomId: string) {
    if (!this.lastJoinPayload) return;
    this.lastJoinPayload = { ...this.lastJoinPayload, roomId };
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(this.lastJoinPayload));
    }
  }

  sendMove(x: number, y: number) {
    const now = performance.now();
    if (now - this.lastMoveSentAt < 50) return;
    this.lastMoveSentAt = now;
    if (this.lastJoinPayload) {
      this.lastJoinPayload.x = x;
      this.lastJoinPayload.y = y;
    }
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'move', x: Math.round(x), y: Math.round(y) }));
    }
  }

  updateProfile(patch: {
    username?: string;
    equippedFontId?: string;
    vipOwned?: boolean;
    leftArmGearId?: string;
    rightArmGearId?: string;
  }) {
    if (this.lastJoinPayload) {
      this.lastJoinPayload = { ...this.lastJoinPayload, ...patch };
    }
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'profile:update', ...patch }));
    }
  }

  collectSpawn(spawnId: string, vipAutoCollect: boolean) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'spawn:collect', spawnId, vipAutoCollect }));
    }
  }

  announceRareRoll(fontId: string, fontName: string, rarity: number) {
    if (rarity < 1_000) return;
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'roll:announce', fontId, fontName, rarity }));
    }
  }

  requestServerList() {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'servers:list' }));
    }
  }

  disconnect() {
    this.closedManually = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
