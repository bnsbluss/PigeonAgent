import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPackagedMobileWebView,
  normalizeMultiplayerServerUrl,
} from './multiplayerClient.ts';
import { MultiplayerRoomManager } from './multiplayerServer.ts';
import { sanitizeCallsign, sanitizeRoomCode } from './multiplayerTypes.ts';

test('sanitizers strip unsafe control/HTML chars and normalize room codes', () => {
  assert.equal(sanitizeCallsign('  <HeavyRain>\n\t  '), 'HeavyRain');
  assert.equal(sanitizeCallsign('a'), 'Agent');
  assert.equal(sanitizeRoomCode(' ab-39!z '), 'AB39Z');
});

test('multiplayer server URL normalizer handles HTTPS, LAN IPs, bare domains, and rejects invalid protocols', () => {
  assert.equal(
    normalizeMultiplayerServerUrl('https://pigeon-agents.run.app'),
    'wss://pigeon-agents.run.app/ws',
  );
  assert.equal(
    normalizeMultiplayerServerUrl('https://pigeon-agents.run.app/'),
    'wss://pigeon-agents.run.app/ws',
  );
  assert.equal(
    normalizeMultiplayerServerUrl('http://192.168.1.5:3000'),
    'ws://192.168.1.5:3000/ws',
  );
  assert.equal(
    normalizeMultiplayerServerUrl('192.168.1.5:3000'),
    'ws://192.168.1.5:3000/ws',
  );
  assert.equal(
    normalizeMultiplayerServerUrl('my-pigeon-server.onrender.com'),
    'wss://my-pigeon-server.onrender.com/ws',
  );
  assert.equal(normalizeMultiplayerServerUrl('javascript:alert(1)'), null);
  assert.equal(normalizeMultiplayerServerUrl('   '), null);

  assert.equal(
    isPackagedMobileWebView({ protocol: 'https:', hostname: 'localhost', port: '' }, false),
    true,
  );
  assert.equal(
    isPackagedMobileWebView({ protocol: 'http:', hostname: 'localhost', port: '3000' }, false),
    false,
  );
});

test('room creation, joining, host-only config, and live match start', () => {
  const mgr = new MultiplayerRoomManager();

  const created = mgr.handleMessage('p1', {
    type: 'room:create',
    name: 'HeavyRain',
    mapId: 'neon_district',
    maxPlayers: 8,
    fillBots: false,
  });
  const snap1 = created.find((b) => b.message.type === 'room:snapshot');
  assert.ok(snap1 && snap1.message.type === 'room:snapshot');
  const code = snap1.message.room.code;
  assert.equal(code.length, 5);
  assert.equal(snap1.message.room.mapId, 'neon_district');

  // Solo start without bots is blocked cleanly
  const blocked = mgr.handleMessage('p1', { type: 'match:start' });
  assert.equal(blocked[0]?.message.type, 'room:error');

  // Second player joins room
  const joined = mgr.handleMessage('p2', {
    type: 'room:join',
    code,
    name: 'SkySniper',
  });
  const snap2 = joined.find((b) => b.message.type === 'room:snapshot');
  assert.ok(snap2 && snap2.message.type === 'room:snapshot');
  assert.equal(snap2.message.room.players.length, 2);

  // Non-host cannot change map or start match
  const nonHostCfg = mgr.handleMessage('p2', {
    type: 'room:update_config',
    mapId: 'sunset_dock',
  });
  assert.equal(nonHostCfg[0]?.message.type, 'room:error');

  // Host starts match successfully
  const started = mgr.handleMessage('p1', { type: 'match:start' });
  assert.equal(started[0]?.message.type, 'match:started');
  if (started[0]?.message.type === 'match:started') {
    assert.equal(started[0].message.room.status, 'playing');
    assert.equal(started[0].message.room.players.every((p) => p.role === 'alive'), true);
  }
});

test('mid-match joiner enters directly as floating Ghost Bird spectator', () => {
  const mgr = new MultiplayerRoomManager();
  const c = mgr.handleMessage('p1', {
    type: 'room:create',
    name: 'HostBird',
    mapId: 'downtown',
    fillBots: true,
  });
  const code =
    c[0]?.message.type === 'room:snapshot' ? c[0].message.room.code : '';
  mgr.handleMessage('p2', { type: 'room:join', code, name: 'RivalTwo' });
  mgr.handleMessage('p1', { type: 'match:start' });

  // Third player joins while round is in progress -> spawns as ghost!
  const midJoin = mgr.handleMessage('p3', {
    type: 'room:join',
    code,
    name: 'LateGhost',
  });
  const snap = midJoin.find((b) => b.targetPlayerIds.includes('p3') && b.message.type === 'room:snapshot');
  assert.ok(snap && snap.message.type === 'room:snapshot');
  const p3 = snap.message.room.players.find((p) => p.id === 'p3');
  assert.ok(p3);
  assert.equal(p3.role, 'ghost');
  assert.equal(p3.hp, 0);
  assert.ok(p3.y >= 6, 'Ghost spectator should spawn floating high in the air');
});

test('server-authoritative lethal shot emits Deathcam elimination, turns victim to Ghost, and keeps 3-player round running', () => {
  const mgr = new MultiplayerRoomManager();
  const c = mgr.handleMessage('p1', {
    type: 'room:create',
    name: 'SniperOne',
    mapId: 'sunset_dock',
    fillBots: false,
  });
  const code = c[0]?.message.type === 'room:snapshot' ? c[0].message.room.code : '';
  mgr.handleMessage('p2', { type: 'room:join', code, name: 'TargetTwo' });
  mgr.handleMessage('p3', { type: 'room:join', code, name: 'WatcherThree' });
  mgr.handleMessage('p1', { type: 'match:start' }, 1000);

  // Move p1 to sniper perch position
  mgr.handleMessage(
    'p1',
    {
      type: 'player:state',
      x: 10,
      y: 6,
      z: 10,
      yaw: 0,
      pitch: 0,
      vx: 0,
      vz: 0,
      airborne: false,
      pecking: false,
      inCover: false,
      coverPeeking: false,
      coverEdgeDir: 0,
      rolling: false,
      perchedOnWire: true,
      equip: 'sniper',
      activeWeapon: 'sniper',
      revealed: true,
    },
    1100,
  );

  // Shot 1 (82 dmg -> leaves p2 at 18 hp)
  const hit1 = mgr.handleMessage(
    'p1',
    {
      type: 'player:shoot',
      weaponId: 'sniper',
      origin: { x: 10, y: 6.5, z: 10 },
      target: { x: 0, y: 0.5, z: 0 },
      hitPlayerId: 'p2',
    },
    2200,
  );
  const dmg1 = hit1.find((b) => b.message.type === 'player:damaged');
  assert.ok(dmg1 && dmg1.message.type === 'player:damaged');
  assert.equal(dmg1.message.damage, 82);
  assert.equal(dmg1.message.remainingHp, 18);

  // Shot 2 (lethal!) -> broadcasts elimination with exact killerPos for Deathcam; match stays playing with 2 alive
  const hit2 = mgr.handleMessage(
    'p1',
    {
      type: 'player:shoot',
      weaponId: 'sniper',
      origin: { x: 10, y: 6.5, z: 10 },
      target: { x: 0, y: 0.5, z: 0 },
      hitPlayerId: 'p2',
    },
    3400,
  );
  const elim = hit2.find((b) => b.message.type === 'player:eliminated');
  assert.ok(elim && elim.message.type === 'player:eliminated');
  assert.equal(elim.message.victimId, 'p2');
  assert.equal(elim.message.killerId, 'p1');
  assert.equal(elim.message.weaponLabel, 'SNIPER');
  assert.equal(elim.message.killerPos.x, 10);
  assert.equal(elim.message.killerPos.y, 6.55);
  assert.equal(elim.message.aliveCount, 2);

  // Round is STILL ongoing because p1 & p3 are alive; p2 is now a ghost!
  const snapMid = mgr.getRoomSnapshot(code);
  assert.ok(snapMid);
  assert.equal(snapMid.status, 'playing');
  assert.equal(snapMid.players.find((p) => p.id === 'p2')?.role, 'ghost');

  // Eliminating p3 finishes the round and crowns p1!
  mgr.handleMessage(
    'p1',
    {
      type: 'player:shoot',
      weaponId: 'sniper',
      origin: { x: 10, y: 6.5, z: 10 },
      target: { x: 0, y: 0.5, z: 0 },
      hitPlayerId: 'p3',
    },
    4600,
  );
  const finalHit = mgr.handleMessage(
    'p1',
    {
      type: 'player:shoot',
      weaponId: 'sniper',
      origin: { x: 10, y: 6.5, z: 10 },
      target: { x: 0, y: 0.5, z: 0 },
      hitPlayerId: 'p3',
    },
    5800,
  );
  const ended = finalHit.find((b) => b.message.type === 'match:ended');
  assert.ok(ended && ended.message.type === 'match:ended');
  assert.equal(ended.message.result.winnerId, 'p1');
  assert.equal(ended.message.result.winnerName, 'SniperOne');
});
