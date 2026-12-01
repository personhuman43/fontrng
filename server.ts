import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { MAP_BOXES, MAP_SIZE, SPAWN_POINT, isPointClearOfBoxes } from './src/game/engine.ts';
import type { GlobalAnnouncement, MapSpawn, RemotePlayer, ServerRoomInfo } from './src/game/types.ts';
import { validateUsername } from './src/game/usernameModeration.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 3000);
const MAX_PLAYERS_PER_ROOM = 30;
const MAX_SPAWNS_PER_ROOM = 36;

interface ConnectedClient {
  ws: WebSocket;
  player: RemotePlayer;
  roomId: string;
}

interface RoomSpawn extends MapSpawn {
  /** VIP players who already auto-collected this spawn while it stays visible for everyone else */
  vipCollectedBy: Set<string>;
}

interface ServerRoom {
  id: string;
  name: string;
  clients: Map<string, ConnectedClient>;
  spawns: Map<string, RoomSpawn>;
  announcements: GlobalAnnouncement[];
}

const rooms = new Map<string, ServerRoom>();

function createRoom(index: number): ServerRoom {
  const id = `server_${index}`;
  const room: ServerRoom = {
    id,
    name: `Server ${index}`,
    clients: new Map(),
    spawns: new Map(),
    announcements: [],
  };
  // Seed 14 initial floor items across the 8000x8000 arena
  for (let i = 0; i < 14; i++) {
    spawnItemInRoom(room);
  }
  rooms.set(id, room);
  return room;
}

function getRandomOpenPoint(): { x: number; y: number } {
  for (let attempt = 0; attempt < 60; attempt++) {
    const x = Math.round(70 + Math.random() * (MAP_SIZE - 140));
    const y = Math.round(70 + Math.random() * (MAP_SIZE - 140));
    if (isPointClearOfBoxes(x, y, 32, MAP_BOXES)) {
      return { x, y };
    }
  }
  return { x: SPAWN_POINT.x + 140, y: SPAWN_POINT.y - 120 };
}

function spawnItemInRoom(room: ServerRoom): RoomSpawn | null {
  if (room.spawns.size >= MAX_SPAWNS_PER_ROOM) return null;
  const pt = getRandomOpenPoint();
  const roll = Math.random();
  let kind: MapSpawn['kind'];
  let amount = 1;
  if (roll < 0.48) {
    kind = 'coin';
    amount = 15 + Math.floor(Math.random() * 26); // 15-40 coins
  } else if (roll < 0.76) {
    kind = 'luck_potion';
    amount = 1;
  } else {
    kind = 'speed_potion';
    amount = 1;
  }
  const spawn: RoomSpawn = {
    id: `sp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    kind,
    x: pt.x,
    y: pt.y,
    amount,
    createdAt: Date.now(),
    vipCollectedBy: new Set(),
  };
  room.spawns.set(spawn.id, spawn);
  return spawn;
}

function toPublicSpawn(s: RoomSpawn): MapSpawn {
  return {
    id: s.id,
    kind: s.kind,
    x: s.x,
    y: s.y,
    amount: s.amount,
    createdAt: s.createdAt,
  };
}

// Initialize 3 default multiplayer rooms (up to 30 players each)
createRoom(1);
createRoom(2);
createRoom(3);

function pickAvailableRoom(preferredRoomId?: string): ServerRoom {
  if (preferredRoomId && rooms.has(preferredRoomId)) {
    const preferred = rooms.get(preferredRoomId)!;
    if (preferred.clients.size < MAX_PLAYERS_PER_ROOM) {
      return preferred;
    }
  }
  for (const room of rooms.values()) {
    if (room.clients.size < MAX_PLAYERS_PER_ROOM) {
      return room;
    }
  }
  return createRoom(rooms.size + 1);
}

function getRoomList(): ServerRoomInfo[] {
  return Array.from(rooms.values()).map((r) => ({
    id: r.id,
    name: r.name,
    playerCount: r.clients.size,
    maxPlayers: MAX_PLAYERS_PER_ROOM,
  }));
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: ServerRoom, payload: unknown, excludeId?: string) {
  const msg = JSON.stringify(payload);
  for (const [clientId, client] of room.clients.entries()) {
    if (excludeId && clientId === excludeId) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(msg);
    }
  }
}

// Authoritative infrequent map spawner across active rooms (every 9 seconds)
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    // Expire unclaimed spawns older than 3 minutes to keep map fresh
    for (const [spawnId, sp] of room.spawns.entries()) {
      if (now - sp.createdAt > 180_000) {
        room.spawns.delete(spawnId);
        broadcastRoom(room, { type: 'spawn:removed', spawnId });
      }
    }

    if (room.clients.size > 0 && room.spawns.size < MAX_SPAWNS_PER_ROOM && Math.random() < 0.85) {
      const created = spawnItemInRoom(room);
      if (created) {
        broadcastRoom(room, { type: 'spawn:added', spawn: toPublicSpawn(created) });
      }
    }
  }
}, 4500);

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: getRoomList() });
  });

  app.get('/api/servers', (_req, res) => {
    res.json({ servers: getRoomList() });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let currentClient: ConnectedClient | null = null;

    const leaveCurrentRoom = () => {
      if (!currentClient) return;
      const prevRoom = rooms.get(currentClient.roomId);
      if (prevRoom) {
        prevRoom.clients.delete(currentClient.player.id);
        broadcastRoom(prevRoom, { type: 'player:left', playerId: currentClient.player.id });
      }
    };

    ws.on('message', (raw) => {
      try {
        const data = JSON.parse(String(raw));
        if (!data || typeof data.type !== 'string') return;

        if (data.type === 'join') {
          leaveCurrentRoom();
          const playerId = String(data.id ?? `p_${Math.random().toString(36).slice(2, 9)}`).slice(0, 64);
          const rawName = String(data.username ?? 'Guest').trim().slice(0, 36) || 'Guest';
          const nameCheck = validateUsername(rawName);
          const username = nameCheck.ok ? nameCheck.cleaned : 'Player';
          const equippedFontId = String(data.equippedFontId ?? 'system_sans').slice(0, 64);
          const vipOwned = Boolean(data.vipOwned);
          const room = pickAvailableRoom(typeof data.roomId === 'string' ? data.roomId : undefined);

          const player: RemotePlayer = {
            id: playerId,
            username,
            equippedFontId,
            x: typeof data.x === 'number' ? data.x : SPAWN_POINT.x,
            y: typeof data.y === 'number' ? data.y : SPAWN_POINT.y,
            vipOwned,
            leftArmGearId: typeof data.leftArmGearId === 'string' ? data.leftArmGearId.slice(0, 64) : '',
            rightArmGearId: typeof data.rightArmGearId === 'string' ? data.rightArmGearId.slice(0, 64) : '',
          };

          currentClient = { ws, player, roomId: room.id };
          room.clients.set(playerId, currentClient);

          // Send full authoritative room state, filtering out items this VIP player already auto-collected
          const visibleSpawns = Array.from(room.spawns.values())
            .filter((s) => !s.vipCollectedBy.has(playerId))
            .map(toPublicSpawn);

          sendJson(ws, {
            type: 'init',
            room: {
              id: room.id,
              name: room.name,
              playerCount: room.clients.size,
              maxPlayers: MAX_PLAYERS_PER_ROOM,
            },
            servers: getRoomList(),
            players: Array.from(room.clients.values())
              .filter((c) => c.player.id !== playerId)
              .map((c) => c.player),
            spawns: visibleSpawns,
            announcements: room.announcements.slice(-8),
          });

          broadcastRoom(room, { type: 'player:joined', player }, playerId);
          return;
        }

        if (!currentClient) return;
        const room = rooms.get(currentClient.roomId);
        if (!room) return;

        if (data.type === 'move') {
          const x = Math.max(0, Math.min(MAP_SIZE, Number(data.x) || currentClient.player.x));
          const y = Math.max(0, Math.min(MAP_SIZE, Number(data.y) || currentClient.player.y));
          currentClient.player.x = x;
          currentClient.player.y = y;
          broadcastRoom(
            room,
            { type: 'player:moved', id: currentClient.player.id, x, y },
            currentClient.player.id
          );
          return;
        }

        if (data.type === 'profile:update') {
          if (typeof data.username === 'string' && data.username.trim()) {
            const check = validateUsername(data.username);
            if (check.ok) {
              currentClient.player.username = check.cleaned;
            }
          }
          if (typeof data.equippedFontId === 'string') {
            currentClient.player.equippedFontId = data.equippedFontId.slice(0, 64);
          }
          if (typeof data.vipOwned === 'boolean') {
            currentClient.player.vipOwned = data.vipOwned;
          }
          if (typeof data.leftArmGearId === 'string') {
            currentClient.player.leftArmGearId = data.leftArmGearId.slice(0, 64);
          }
          if (typeof data.rightArmGearId === 'string') {
            currentClient.player.rightArmGearId = data.rightArmGearId.slice(0, 64);
          }
          broadcastRoom(room, { type: 'player:updated', player: currentClient.player }, currentClient.player.id);
          return;
        }

        if (data.type === 'spawn:collect') {
          const spawnId = String(data.spawnId ?? '');
          const isVipAuto = Boolean(data.vipAutoCollect) && currentClient.player.vipOwned;
          const sp = room.spawns.get(spawnId);
          if (!sp) return;

          if (isVipAuto) {
            // VIP auto-collects the item while keeping it visible for all other players!
            if (sp.vipCollectedBy.has(currentClient.player.id)) return;
            sp.vipCollectedBy.add(currentClient.player.id);
            sendJson(ws, {
              type: 'spawn:collected',
              spawnId,
              kind: sp.kind,
              amount: sp.amount,
              vipSilent: true,
            });
          } else {
            // Standard walk-over pickup removes item from the room
            room.spawns.delete(spawnId);
            sendJson(ws, {
              type: 'spawn:collected',
              spawnId,
              kind: sp.kind,
              amount: sp.amount,
              vipSilent: false,
            });
            broadcastRoom(room, { type: 'spawn:removed', spawnId }, currentClient.player.id);
          }
          return;
        }

        if (data.type === 'roll:announce') {
          const rarity = Number(data.rarity) || 0;
          if (rarity < 1_000) return;
          const ann: GlobalAnnouncement = {
            id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            username: currentClient.player.username,
            fontId: String(data.fontId ?? 'system_sans').slice(0, 64),
            fontName: String(data.fontName ?? 'Rare Font').slice(0, 64),
            rarity,
            timestamp: Date.now(),
          };
          room.announcements.push(ann);
          if (room.announcements.length > 20) room.announcements.shift();
          broadcastRoom(room, { type: 'announcement', announcement: ann });
          return;
        }

        if (data.type === 'servers:list') {
          sendJson(ws, { type: 'servers:list', servers: getRoomList() });
        }
      } catch {
        // Ignore malformed socket payloads
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom();
      currentClient = null;
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Font RNG. server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
