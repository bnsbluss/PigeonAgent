import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { MultiplayerRoomManager, type RoomBroadcast } from './src/game/multiplayerServer.ts';
import type { ClientWsMessage, ServerWsMessage } from './src/game/multiplayerTypes.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  const roomManager = new MultiplayerRoomManager();
  const sockets = new Map<string, WebSocket>();

  function sendJson(ws: WebSocket | undefined, payload: ServerWsMessage): void {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(payload));
  }

  function dispatchBroadcasts(broadcasts: RoomBroadcast[]): void {
    for (const b of broadcasts) {
      const serialized = JSON.stringify(b.message);
      for (const pid of b.targetPlayerIds) {
        const target = sockets.get(pid);
        if (target && target.readyState === WebSocket.OPEN) {
          target.send(serialized);
        }
      }
    }
  }

  // Allow Android Capacitor WebView origins to query health & active rooms
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  // Health & public active room directory API
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: roomManager.listRooms() });
  });

  const server = http.createServer(app);

  // Attach WebSocket server directly to port 3000 HTTP server at /ws
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 16 * 1024,
  });

  const aliveSockets = new WeakSet<WebSocket>();

  wss.on('connection', (ws) => {
    const playerId = `p_${crypto.randomBytes(6).toString('hex')}`;
    sockets.set(playerId, ws);
    aliveSockets.add(ws);

    sendJson(ws, { type: 'welcome', playerId });
    sendJson(ws, { type: 'rooms:list', rooms: roomManager.listRooms() });

    ws.on('pong', () => {
      aliveSockets.add(ws);
    });

    ws.on('message', (raw) => {
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        if (text.length > 16 * 1024) return;
        const parsed = JSON.parse(text) as ClientWsMessage;
        const broadcasts = roomManager.handleMessage(playerId, parsed, Date.now());
        dispatchBroadcasts(broadcasts);
      } catch {
        sendJson(ws, { type: 'room:error', message: 'Format pesan jaringan tidak valid.' });
      }
    });

    ws.on('close', () => {
      sockets.delete(playerId);
      const broadcasts = roomManager.removePlayer(playerId, false);
      dispatchBroadcasts(broadcasts);
    });

    ws.on('error', () => {
      sockets.delete(playerId);
      const broadcasts = roomManager.removePlayer(playerId, false);
      dispatchBroadcasts(broadcasts);
    });
  });

  // Authoritative 1Hz match timer tick + 25s WebSocket heartbeat
  const timerInterval = setInterval(() => {
    const broadcasts = roomManager.tickRooms(1);
    dispatchBroadcasts(broadcasts);
  }, 1000);

  const heartbeatInterval = setInterval(() => {
    for (const ws of wss.clients) {
      if (!aliveSockets.has(ws)) {
        ws.terminate();
        continue;
      }
      aliveSockets.delete(ws);
      ws.ping();
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(timerInterval);
    clearInterval(heartbeatInterval);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Pigeon Agents server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
