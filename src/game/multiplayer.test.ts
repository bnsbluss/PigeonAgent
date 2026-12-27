import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ONLINE_MP_SERVER_URL,
  isPackagedMobileWebView,
  normalizeMultiplayerServerUrl,
  resolveWebSocketUrl,
} from './multiplayerClient.ts';
import {
  DEATHCAM_END_DELAY_SEC,
  MultiplayerRoomManager,
  ROUND_INTERMISSION_SEC,
} from './multiplayerServer.ts';
import { sanitizeCallsign, sanitizeRoomCode } from './multiplayerTypes.ts';

test('sanitizers strip unsafe control/HTML chars and normalize room codes', () => {
  assert.equal(sanitizeCallsign('  <HeavyRain>\n\t  '), 'HeavyRain');
  assert.equal(sanitizeCallsign('a'), 'Agent');
  assert.equal(sanitizeRoomCode(' ab-39!z '), 'AB39Z');
});

test('multiplayer server URL normalizer handles HTTPS, LAN IPs, bare domains, rejects 0.0.0.0 and invalid protocols, and defaults Android APK to https://pigeon-agents.ai.studio', () => {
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
  assert.equal(normalizeMultiplayerServerUrl('0.0.0.0'), null);
  assert.equal(normalizeMultiplayerServerUrl('http://0.0.0.0:3000'), null);
  assert.equal(normalizeMultiplayerServerUrl('   '), null);

  assert.equal(
    isPackagedMobileWebView({ protocol: 'https:', hostname: 'localhost', port: '' }, false),
    true,
  );
  assert.equal(
    isPackagedMobileWebView({ protocol: 'http:', hostname: 'localhost', port: '3000' }, false),
    false,
  );
  assert.equal(DEFAULT_ONLINE_MP_SERVER_URL, 'https://pigeon-agents.ai.studio');
  assert.equal(
    resolveWebSocketUrl(null, { protocol: 'https:', hostname: 'localhost', port: '' }, true),
    'wss://pigeon-agents.ai.studio/ws',
  );
  assert.equal(
    resolveWebSocketUrl(
      '0.0.0.0',
      { protocol: 'http:', hostname: 'localhost', host: 'localhost:3000', port: '3000' },
      false,
    ),
    'ws://localhost:3000/ws',
  );
  assert.equal(
    resolveWebSocketUrl(
      null,
      { protocol: 'http:', hostname: 'localhost', host: 'localhost:3000', port: '3000' },
      false,
    ),
    'ws://localhost:3000/ws',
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
    totalRounds: 5,
  });
  const snap1 = created.find((b) => b.message.type === 'room:snapshot');
  assert.ok(snap1 && snap1.message.type === 'room:snapshot');
  const code = snap1.message.room.code;
  assert.equal(code.length, 5);
  assert.equal(snap1.message.room.mapId, 'neon_district');
  assert.equal(snap1.message.room.totalRounds, 5);

  const blocked = mgr.handleMessage('p1', { type: 'match:start' });
  assert.equal(blocked[0]?.message.type, 'room:error');

  const joined = mgr.handleMessage('p2', {
    type: 'room:join',
    code,
    name: 'SkySniper',
  });
  const snap2 = joined.find((b) => b.message.type === 'room:snapshot');
  assert.ok(snap2 && snap2.message.type === 'room:snapshot');
  assert.equal(snap2.message.room.players.length, 2);

  const nonHostCfg = mgr.handleMessage('p2', {
    type: 'room:update_config',
    mapId: 'sunset_dock',
    totalRounds: 2,
  });
  assert.equal(nonHostCfg[0]?.message.type, 'room:error');

  const started = mgr.handleMessage('p1', { type: 'match:start' });
  assert.equal(started[0]?.message.type, 'match:started');
  if (started[0]?.message.type === 'match:started') {
    assert.equal(started[0].message.room.status, 'playing');
    assert.equal(started[0].message.room.totalRounds, 5);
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
    totalRounds: 3,
  });
  const code = c[0]?.message.type === 'room:snapshot' ? c[0].message.room.code : '';
  mgr.handleMessage('p2', { type: 'room:join', code, name: 'RivalTwo' });
  mgr.handleMessage('p1', { type: 'match:start' });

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
    totalRounds: 1,
  });
  const code = c[0]?.message.type === 'room:snapshot' ? c[0].message.room.code : '';
  mgr.handleMessage('p2', { type: 'room:join', code, name: 'TargetTwo' });
  mgr.handleMessage('p3', { type: 'room:join', code, name: 'WatcherThree' });
  mgr.handleMessage('p1', { type: 'match:start' }, 1000);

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

  const snapMid = mgr.getRoomSnapshot(code);
  assert.ok(snapMid);
  assert.equal(snapMid.status, 'playing');
  assert.equal(snapMid.players.find((p) => p.id === 'p2')?.role, 'ghost');

  // Eliminating p3 triggers Deathcam grace delay first, then concludes match after DEATHCAM_END_DELAY_SEC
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
  // Immediately after lethal hit: Deathcam elimination event sent, match NOT prematurely ended!
  assert.ok(finalHit.some((b) => b.message.type === 'player:eliminated'));
  assert.equal(finalHit.some((b) => b.message.type === 'match:ended'), false);

  // After Deathcam grace window completes, match concludes cleanly and crowns SniperOne
  const afterDeathCam = mgr.tickRooms(DEATHCAM_END_DELAY_SEC + 0.1, 10200);
  const ended = afterDeathCam.find((b) => b.message.type === 'match:ended');
  assert.ok(ended && ended.message.type === 'match:ended');
  assert.equal(ended.message.result.winnerId, 'p1');
  assert.equal(ended.message.result.winnerName, 'SniperOne');
});

test('1v1 multi-round (up to 5 rounds) plays Deathcam every round and crowns final champion after round 5', () => {
  const mgr = new MultiplayerRoomManager();
  const c = mgr.handleMessage('p1', {
    type: 'room:create',
    name: 'AlphaBird',
    mapId: 'downtown',
    fillBots: false,
    totalRounds: 5,
  });
  const code = c[0]?.message.type === 'room:snapshot' ? c[0].message.room.code : '';
  mgr.handleMessage('p2', { type: 'room:join', code, name: 'BravoBird' });
  mgr.handleMessage('p1', { type: 'match:start' }, 1000);

  let clock = 2000;
  // Rounds 1..4: Alpha wins 3, Bravo wins 1; round 5: Alpha wins 4th -> Alpha is Series Champion
  const roundWinners: Array<['p1' | 'p2', 'p1' | 'p2']> = [
    ['p1', 'p2'],
    ['p2', 'p1'],
    ['p1', 'p2'],
    ['p1', 'p2'],
    ['p1', 'p2'],
  ];

  let finalEndedMsg: Extract<import('./multiplayerTypes.ts').ServerWsMessage, { type: 'match:ended' }> | null = null;

  for (let r = 0; r < roundWinners.length; r++) {
    const [shooter, victim] = roundWinners[r];
    mgr.handleMessage(
      shooter,
      {
        type: 'player:shoot',
        weaponId: 'sniper',
        origin: { x: 0, y: 1, z: 0 },
        target: { x: 5, y: 1, z: 0 },
        hitPlayerId: victim,
      },
      clock,
    );
    clock += 1200;
    const lethal = mgr.handleMessage(
      shooter,
      {
        type: 'player:shoot',
        weaponId: 'sniper',
        origin: { x: 0, y: 1, z: 0 },
        target: { x: 5, y: 1, z: 0 },
        hitPlayerId: victim,
      },
      clock,
    );
    // In 1v1, Deathcam elimination fires immediately and match does NOT end immediately!
    assert.ok(lethal.some((b) => b.message.type === 'player:eliminated'));
    assert.equal(lethal.some((b) => b.message.type === 'match:ended'), false);
    assert.equal(lethal.some((b) => b.message.type === 'match:round_ended'), false);

    // Advance past Deathcam grace window
    clock += 4500;
    const postDeathCam = mgr.tickRooms(DEATHCAM_END_DELAY_SEC + 0.1, clock);
    if (r < 4) {
      const roundEnded = postDeathCam.find((b) => b.message.type === 'match:round_ended');
      assert.ok(roundEnded && roundEnded.message.type === 'match:round_ended');
      assert.equal(roundEnded.message.intermission.completedRound, r + 1);
      assert.equal(roundEnded.message.intermission.nextRound, r + 2);
      assert.equal(roundEnded.message.intermission.totalRounds, 5);

      // Advance past intermission -> next round starts automatically!
      clock += 4200;
      const nextStarted = mgr.tickRooms(ROUND_INTERMISSION_SEC + 0.1, clock);
      const startedEv = nextStarted.find((b) => b.message.type === 'match:started');
      assert.ok(startedEv && startedEv.message.type === 'match:started');
      assert.equal(startedEv.message.room.roundNumber, r + 2);
    } else {
      const endedEv = postDeathCam.find((b) => b.message.type === 'match:ended');
      assert.ok(endedEv && endedEv.message.type === 'match:ended');
      finalEndedMsg = endedEv.message;
    }
  }

  assert.ok(finalEndedMsg);
  assert.equal(finalEndedMsg.result.isSeriesFinal, true);
  assert.equal(finalEndedMsg.result.totalRounds, 5);
  assert.equal(finalEndedMsg.result.winnerId, 'p1');
  assert.equal(finalEndedMsg.result.winnerName, 'AlphaBird');
  assert.equal(finalEndedMsg.result.standings[0]?.roundWins, 4);
  assert.equal(finalEndedMsg.result.standings[1]?.roundWins, 1);
});
