import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAYER_SPAWN,
  ROOFTOP_OBSTACLES,
  ROOF_HALF_W,
  calculateEliminationPoints,
  computeRollVelocity,
  evaluateMatchOutcome,
  findNearbyCoverWall,
  formatMatchTimer,
  getMissionConfig,
  getSupportHeightAt,
  hasLineOfSight,
  healFromCrumb,
  isPointClearOfObstacles,
  raycastObstacles,
  resolveRooftopCollision,
  updatePlayerExposure,
} from './rules';
import { createDefaultSettings, sanitizeSettings } from './settings';

test('player spawns on open rooftop clear of all obstacles', () => {
  assert.equal(isPointClearOfObstacles(PLAYER_SPAWN.x, PLAYER_SPAWN.z, 1.0), true);
  assert.equal(
    hasLineOfSight(
      { x: PLAYER_SPAWN.x, y: 0.5, z: PLAYER_SPAWN.z },
      { x: 0, y: 0.5, z: 0 },
    ),
    true,
  );
});

test('collision resolution pushes actors out of penthouse and parapet bounds', () => {
  const insidePenthouse = { x: -12.5, z: 1.5 };
  const resolved = resolveRooftopCollision(insidePenthouse, 0.45, 0);
  const penthouse = ROOFTOP_OBSTACLES.find((o) => o.id === 'penthouse')!;
  const stillInside =
    resolved.x > penthouse.minX &&
    resolved.x < penthouse.maxX &&
    resolved.z > penthouse.minZ &&
    resolved.z < penthouse.maxZ;
  assert.equal(stillInside, false);

  const farOut = resolveRooftopCollision({ x: 99, z: -99 }, 0.45, 0);
  assert.ok(farOut.x < ROOF_HALF_W);
});

test('pigeons can flutter above HVAC units and perch on top', () => {
  const hvac = ROOFTOP_OBSTACLES.find((o) => o.id === 'hvac_center_north')!;
  const cx = (hvac.minX + hvac.maxX) * 0.5;
  const cz = (hvac.minZ + hvac.maxZ) * 0.5;

  const over = resolveRooftopCollision({ x: cx, z: cz }, 0.42, hvac.height + 0.3);
  assert.equal(over.x, cx);
  assert.equal(over.z, cz);

  const support = getSupportHeightAt(cx, cz, hvac.height + 0.1);
  assert.equal(support, hvac.height);
});

test('raycastObstacles detects cover occlusion accurately', () => {
  const blocked = hasLineOfSight(
    { x: -18, y: 1.0, z: 1.5 },
    { x: -5, y: 1.0, z: 1.5 },
  );
  assert.equal(blocked, false);

  const hitT = raycastObstacles(
    { x: -18, y: 1.0, z: 1.5 },
    { x: 1, y: 0, z: 0 },
    20,
  );
  assert.ok(hitT !== null && Math.abs(hitT - 2.5) < 0.05);
});

test('exposure rises on pistol draw/fire and cools down while pecking or in cover', () => {
  const fired = updatePlayerExposure({
    currentExposure: 10,
    equip: 'pistol',
    sprinting: false,
    airborne: false,
    pecking: false,
    justFired: true,
    hitCivilian: false,
    dt: 0.1,
  });
  assert.equal(fired.revealed, true);
  assert.ok(fired.exposure >= 70);

  const cooled = updatePlayerExposure({
    currentExposure: 60,
    equip: 'disguise',
    sprinting: false,
    airborne: false,
    pecking: true,
    inCover: true,
    justFired: false,
    hitCivilian: false,
    dt: 1.0,
  });
  assert.equal(cooled.revealed, false);
  assert.ok(cooled.exposure < 40);
});

test('findNearbyCoverWall detects penthouse wall normal, wall edges, and returns null in open center', () => {
  const open = findNearbyCoverWall({ x: 0, z: -2 }, 1.05);
  assert.equal(open, null);

  // Just outside middle of east face of penthouse (maxX = -9.5, z in [-2..5.5])
  const nearPenthouseMid = findNearbyCoverWall({ x: -8.9, z: 1.75 }, 1.05);
  assert.ok(nearPenthouseMid !== null);
  assert.equal(nearPenthouseMid!.obstacleId, 'penthouse');
  assert.equal(nearPenthouseMid!.normalX, 1);
  assert.equal(nearPenthouseMid!.normalZ, 0);
  assert.equal(nearPenthouseMid!.edgePeekDir, 0);

  // Near south-east edge (minZ = -2.0): facing east (+X), south (-Z) is local right (+1)
  const nearRightEdge = findNearbyCoverWall({ x: -8.9, z: -1.7 }, 1.05);
  assert.ok(nearRightEdge !== null);
  assert.equal(nearRightEdge!.edgePeekDir, 1);

  // Near north-east edge (maxZ = 5.5): facing east (+X), north (+Z) is local left (-1)
  const nearLeftEdge = findNearbyCoverWall({ x: -8.9, z: 5.2 }, 1.05);
  assert.ok(nearLeftEdge !== null);
  assert.equal(nearLeftEdge!.edgePeekDir, -1);
});

test('computeRollVelocity produces directional sideways and forward dodge roll vectors', () => {
  const rightRoll = computeRollVelocity({
    camYaw: 0,
    inputForward: 0,
    inputRight: 1,
    speed: 10,
  });
  assert.equal(rightRoll.axis, 'side_right');
  assert.ok(Math.abs(rightRoll.vx - 10) < 0.01);
  assert.ok(Math.abs(rightRoll.vz) < 0.01);

  const defaultFwd = computeRollVelocity({
    camYaw: 0,
    inputForward: 0,
    inputRight: 0,
    speed: 10,
  });
  assert.equal(defaultFwd.axis, 'forward');
  assert.ok(Math.abs(defaultFwd.vz - 10) < 0.01);
});

test('healFromCrumb restores HP up to maxHp without overflowing', () => {
  const partial = healFromCrumb(62, 100, 18);
  assert.equal(partial.newHp, 80);
  assert.equal(partial.healed, 18);

  const capped = healFromCrumb(95, 100, 18);
  assert.equal(capped.newHp, 100);
  assert.equal(capped.healed, 5);
});

test('settings sanitization clamps out-of-range values and preserves valid HUD offsets', () => {
  const def = createDefaultSettings();
  assert.equal(def.povMode, 'third_person');

  const cleaned = sanitizeSettings({
    fovDegrees: 180,
    resolutionScale: 0.1,
    hudGlobalOpacity: 0.05,
    povMode: 'first_person',
    hudTransforms: {
      ...def.hudTransforms,
      fire: { dx: 45, dy: -30, scale: 1.2, opacity: 0.75 },
    },
  });

  assert.equal(cleaned.fovDegrees, 92);
  assert.equal(cleaned.resolutionScale, 0.65);
  assert.equal(cleaned.hudGlobalOpacity, 0.25);
  assert.equal(cleaned.povMode, 'first_person');
  assert.equal(cleaned.hudTransforms.fire.dx, 45);
  assert.equal(cleaned.hudTransforms.fire.scale, 1.2);
});

test('mission config scales challenge across missions and difficulty', () => {
  const m1Std = getMissionConfig(1, 'standard');
  const m2Std = getMissionConfig(2, 'standard');
  const m1Vet = getMissionConfig(1, 'veteran');

  assert.equal(m1Std.rivalCount, 7);
  assert.ok(m2Std.rivalCount > m1Std.rivalCount);
  assert.ok(m1Vet.rivalAccuracy > m1Std.rivalAccuracy);
  assert.ok(m1Vet.rivalReactionSec < m1Std.rivalReactionSec);
});

test('scoring, timer formatting, and match outcomes work as expected', () => {
  assert.equal(formatMatchTimer(232), '3:52');
  assert.equal(formatMatchTimer(0), '0:00');

  const stealthPts = calculateEliminationPoints({
    archetype: 'sharpshooter',
    wasStealthKill: true,
    comboCount: 2,
  });
  const loudPts = calculateEliminationPoints({
    archetype: 'infiltrator',
    wasStealthKill: false,
    comboCount: 1,
  });
  assert.ok(stealthPts > loudPts);

  assert.equal(
    evaluateMatchOutcome({ playerHp: 0, rivalsAlive: 3, timeRemainingSec: 120 }).outcome,
    'defeat',
  );
  assert.equal(
    evaluateMatchOutcome({ playerHp: 40, rivalsAlive: 0, timeRemainingSec: 90 }).outcome,
    'victory',
  );
  assert.equal(
    evaluateMatchOutcome({ playerHp: 80, rivalsAlive: 2, timeRemainingSec: 0 }).reason,
    'timeout',
  );
});
