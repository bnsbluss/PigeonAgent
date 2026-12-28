import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPigeonCooPhrase } from './audio';
import { MAP_ORDER, MAPS } from './maps';
import {
  CIVILIAN_PECK_DIZZY_SEC,
  CIVILIAN_PECK_MAX_DIZZY_SEC,
  PARAPET_TOP_Y,
  PLAYER_SPAWN,
  ROOFTOP_OBSTACLES,
  ROOF_HALF_W,
  applyCivilianPeckDizziness,
  calculateEliminationPoints,
  computeCameraUpVector,
  computeCivilianPeckDamage,
  computeRollVelocity,
  evaluateMatchOutcome,
  evaluateWirePoint,
  findNearbyCoverWall,
  findPeckableBirdTarget,
  findWirePerchPoint,
  formatMatchTimer,
  getGraphicsFeatureFlags,
  getMissionConfig,
  getSupportHeightAt,
  getWorldSupportHeightAt,
  hasLineOfSight,
  healFromCrumb,
  isPointClearOfObstacles,
  raycastObstacles,
  resolveRooftopCollision,
  resolveWorldCollision,
  shouldShowAgentAccessories,
  stepAlongWire,
  stepCameraDizzyRoll,
  updatePlayerExposure,
} from './rules';
import { createDefaultSettings, sanitizeSettings } from './settings';
import {
  WEAPON_ORDER,
  WEAPON_SPECS,
  computeBombDamageAtDistance,
  createInitialWeaponAmmo,
  isWeaponSlot,
} from './weapons';

test('all 5 playable maps have open spawns, overhead wires, and perchable outer buildings', () => {
  assert.equal(MAP_ORDER.length, 5);
  for (const id of MAP_ORDER) {
    const map = MAPS[id];
    assert.ok(map.name.length > 0);
    assert.ok(map.wires.length >= 4, `${id} should have overhead wires`);
    assert.ok(
      map.outerBuildings.filter((b) => b.perchable).length >= 3,
      `${id} should have perchable outer buildings`,
    );
    assert.equal(
      isPointClearOfObstacles(
        map.playerSpawn.x,
        map.playerSpawn.z,
        0.9,
        map.obstacles,
        map.roofHalfW,
        map.roofHalfD,
      ),
      true,
      `${id} player spawn must be clear of obstacles`,
    );
  }
});

test('all 5 weapons exist with valid specs, initial ammo, and explosive falloff', () => {
  assert.deepEqual(WEAPON_ORDER, ['sniper', 'ak47', 'mp7', 'uzi', 'bomb']);
  const ammo = createInitialWeaponAmmo();
  for (const w of WEAPON_ORDER) {
    assert.equal(isWeaponSlot(w), true);
    assert.equal(ammo[w], WEAPON_SPECS[w].magSize);
    assert.ok(WEAPON_SPECS[w].damage > 0);
  }
  assert.equal(WEAPON_SPECS.ak47.auto, true);
  assert.equal(WEAPON_SPECS.mp7.auto, true);
  assert.equal(WEAPON_SPECS.uzi.auto, true);
  assert.equal(WEAPON_SPECS.sniper.auto, false);
  assert.equal(WEAPON_SPECS.bomb.isExplosive, true);

  assert.equal(computeBombDamageAtDistance(0.5), WEAPON_SPECS.bomb.damage);
  assert.ok(computeBombDamageAtDistance(4.0) > 25);
  assert.equal(computeBombDamageAtDistance(10.0), 0);
});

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

test('pigeon can fly over the parapet and land on surrounding outer buildings', () => {
  const map = MAPS.downtown;
  const perchBuilding = map.outerBuildings.find((b) => b.perchable)!;

  // At ground height, parapet keeps player inside main roof
  const blockedGround = resolveWorldCollision({
    pos: { x: map.roofHalfW + 2, z: 0 },
    prevPos: { x: map.roofHalfW - 2, z: 0 },
    radius: 0.42,
    altitudeY: 0.1,
    obstacles: map.obstacles,
    outerBuildings: map.outerBuildings,
    roofHalfW: map.roofHalfW,
    roofHalfD: map.roofHalfD,
  });
  assert.ok(blockedGround.x < map.roofHalfW);

  // Flying above parapet lets pigeon exit main roof freely
  const flyingOut = resolveWorldCollision({
    pos: { x: map.roofHalfW + 4, z: 0 },
    prevPos: { x: map.roofHalfW - 1, z: 0 },
    radius: 0.42,
    altitudeY: PARAPET_TOP_Y + 1.2,
    obstacles: map.obstacles,
    outerBuildings: map.outerBuildings,
    roofHalfW: map.roofHalfW,
    roofHalfD: map.roofHalfD,
  });
  assert.ok(flyingOut.x > map.roofHalfW + 1);

  // Landing on top of an outer building returns its roof topY & onOuterBuilding=true
  const support = getWorldSupportHeightAt({
    x: perchBuilding.x,
    z: perchBuilding.z,
    currentY: perchBuilding.topY + 0.1,
    obstacles: map.obstacles,
    outerBuildings: map.outerBuildings,
    roofHalfW: map.roofHalfW,
    roofHalfD: map.roofHalfD,
  });
  assert.equal(support.supportY, perchBuilding.topY);
  assert.equal(support.onOuterBuilding, true);
});

test('wire perching snaps to overhead power cable and sidesteps cleanly along sag curve', () => {
  const map = MAPS.downtown;
  const wire = map.wires[0];
  const mid = evaluateWirePoint(wire, 0.5);
  assert.ok(mid.y < wire.ay, 'wire should sag below anchor height at midpoint');

  const hit = findWirePerchPoint(
    { x: mid.x, y: mid.y + 0.25, z: mid.z + 0.1 },
    map.wires,
    0.92,
  );
  assert.ok(hit !== null);
  assert.equal(hit!.wireIndex, 0);

  const stepped = stepAlongWire(wire, hit!.t, 1, 0, 0.5, 3.0);
  assert.ok(stepped.nextT !== hit!.t);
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

test('exposure rises on weapon fire and cools down while pecking or in cover', () => {
  const fired = updatePlayerExposure({
    currentExposure: 10,
    equip: 'ak47',
    sprinting: false,
    airborne: false,
    pecking: false,
    justFired: true,
    shotExposureGain: 50,
    hitCivilian: false,
    dt: 0.1,
  });
  assert.equal(fired.revealed, true);
  assert.ok(fired.exposure >= 60);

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

  const nearPenthouseMid = findNearbyCoverWall({ x: -8.9, z: 1.75 }, 1.05);
  assert.ok(nearPenthouseMid !== null);
  assert.equal(nearPenthouseMid!.obstacleId, 'penthouse');
  assert.equal(nearPenthouseMid!.normalX, 1);
  assert.equal(nearPenthouseMid!.normalZ, 0);
  assert.equal(nearPenthouseMid!.edgePeekDir, 0);

  const nearRightEdge = findNearbyCoverWall({ x: -8.9, z: -1.7 }, 1.05);
  assert.ok(nearRightEdge !== null);
  assert.equal(nearRightEdge!.edgePeekDir, 1);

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

test('settings sanitization clamps free-drag HUD percentages anywhere on screen', () => {
  const def = createDefaultSettings();
  assert.equal(def.povMode, 'third_person');

  const cleaned = sanitizeSettings({
    fovDegrees: 180,
    resolutionScale: 0.1,
    hudGlobalOpacity: 0.05,
    povMode: 'first_person',
    hudTransforms: {
      ...def.hudTransforms,
      fire: { xPct: 0.18, yPct: 0.22, scale: 1.2, opacity: 0.75 },
      joystick: { xPct: 2.5, yPct: -1, scale: 1, opacity: 1 },
    },
  });

  assert.equal(cleaned.fovDegrees, 92);
  assert.equal(cleaned.resolutionScale, 0.65);
  assert.equal(cleaned.hudGlobalOpacity, 0.25);
  assert.equal(cleaned.povMode, 'first_person');
  assert.equal(cleaned.hudTransforms.fire.xPct, 0.18);
  assert.equal(cleaned.hudTransforms.fire.yPct, 0.22);
  assert.equal(cleaned.hudTransforms.fire.scale, 1.2);
  assert.equal(cleaned.hudTransforms.joystick.xPct, 0.96);
  assert.equal(cleaned.hudTransforms.joystick.yPct, 0.07);
});

test('mission config scales challenge across easy, standard, and veteran difficulties', () => {
  const m1Easy = getMissionConfig(1, 'easy');
  const m1Std = getMissionConfig(1, 'standard');
  const m2Std = getMissionConfig(2, 'standard');
  const m1Vet = getMissionConfig(1, 'veteran');

  assert.equal(m1Easy.rivalCount, 5);
  assert.equal(m1Std.rivalCount, 7);
  assert.equal(m1Vet.rivalCount, 8);
  assert.ok(m2Std.rivalCount > m1Std.rivalCount);
  assert.ok(m1Easy.rivalAccuracy < m1Std.rivalAccuracy);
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

test('agent sunglasses & mustache appear only when revealed and hide when disguised or ghost', () => {
  assert.equal(shouldShowAgentAccessories(false, false), false);
  assert.equal(shouldShowAgentAccessories(true, false), true);
  assert.equal(shouldShowAgentAccessories(true, true), false);
  assert.equal(shouldShowAgentAccessories(false, true), false);
});

test('civilian bird peck applies bounded temporary dizziness and gentle HP chip', () => {
  const first = applyCivilianPeckDizziness(0);
  assert.equal(first, CIVILIAN_PECK_DIZZY_SEC);

  const stacked = applyCivilianPeckDizziness(first, CIVILIAN_PECK_DIZZY_SEC);
  assert.equal(stacked, CIVILIAN_PECK_MAX_DIZZY_SEC);

  assert.equal(computeCivilianPeckDamage(100), 95);
  assert.equal(computeCivilianPeckDamage(3), 1);
});

test('findPeckableBirdTarget selects nearest living bird in range and ignores distant or KO birds', () => {
  const birds = [
    { id: 1, x: 0, y: 0, z: 5.5, alive: true, isAgent: false },
    { id: 2, x: 0.2, y: 0, z: 1.4, alive: false, isAgent: false },
    { id: 3, x: 0.1, y: 0, z: 1.7, alive: true, isAgent: false },
    { id: 4, x: 0, y: 0, z: -1.6, alive: true, isAgent: true },
  ];

  const target = findPeckableBirdTarget({
    playerX: 0,
    playerY: 0,
    playerZ: 0,
    playerYaw: 0, // facing +Z
    birds,
  });
  assert.ok(target !== null);
  assert.equal(target!.bird.id, 3);

  const none = findPeckableBirdTarget({
    playerX: 10,
    playerY: 0,
    playerZ: 10,
    playerYaw: 0,
    birds,
  });
  assert.equal(none, null);
});

test('dizzy camera roll oscillates while dizzy and always returns to exact 0 when normal', () => {
  let roll = 0;
  // Simulate 0.8s of dizzy wobble
  for (let i = 0; i < 40; i++) {
    roll = stepCameraDizzyRoll({
      currentRoll: roll,
      dizzyTimer: 2.0 - i * 0.02,
      dizzyTime: i * 0.02 + 0.15,
      active: true,
      dt: 0.02,
    });
  }
  assert.ok(Math.abs(roll) > 0.01, 'roll should tilt while dizzy');

  // Now dizziness expires (dizzyTimer = 0): roll MUST smoothly return to exact 0
  for (let i = 0; i < 80; i++) {
    roll = stepCameraDizzyRoll({
      currentRoll: roll,
      dizzyTimer: 0,
      dizzyTime: 2.6,
      active: true,
      dt: 0.02,
    });
  }
  assert.equal(roll, 0, 'roll must reach exact 0 and never get stuck tilted');

  // Exact world-up (0, 1, 0) when roll is 0 regardless of camera yaw/pitch
  const normalUp = computeCameraUpVector(1.35, 0.48, 0);
  assert.deepEqual(normalUp, { x: 0, y: 1, z: 0 });

  // While rolled, upVector remains unit-length and orthogonal to forward look vector
  const yaw = 0.85;
  const pitch = 0.35;
  const rolledUp = computeCameraUpVector(yaw, pitch, 0.12);
  const fwd = {
    x: Math.sin(yaw) * Math.cos(pitch),
    y: -Math.sin(pitch),
    z: Math.cos(yaw) * Math.cos(pitch),
  };
  const len = Math.hypot(rolledUp.x, rolledUp.y, rolledUp.z);
  const dot = rolledUp.x * fwd.x + rolledUp.y * fwd.y + rolledUp.z * fwd.z;
  assert.ok(Math.abs(len - 1) < 1e-5, 'rolled upVector must be unit-length');
  assert.ok(Math.abs(dot) < 1e-5, 'rolled upVector must stay orthogonal to view forward');
});

test('maps define PBR wetness, volumetric fog, color grading, and map-specific rain', () => {
  for (const id of MAP_ORDER) {
    const m = MAPS[id];
    assert.ok(m.wetness > 0 && m.wetness <= 1, `${id} wetness must be in (0, 1]`);
    assert.ok(m.fogDensity > 0 && m.fogDensity < 0.05, `${id} fogDensity must be reasonable`);
    assert.ok(m.bloomWeight > 0, `${id} bloomWeight must be positive`);
    assert.ok(m.colorGrading.exposure > 0.5 && m.colorGrading.contrast > 0.5);
  }
  assert.ok(MAPS.neon_district.rainIntensity > 0.7, 'neon_district should have active rain');
  assert.ok(MAPS.industrial_mill.rainIntensity >= 0.9, 'industrial_mill should have storm rain');
  assert.ok(MAPS.sunset_dock.rainIntensity > 0.2, 'sunset_dock should have light drizzle');
  assert.equal(MAPS.downtown.rainIntensity, 0, 'downtown stays sunny/dry');
  assert.equal(MAPS.garden_terrace.rainIntensity, 0, 'garden_terrace stays sunny/dry');

  const highFlags = getGraphicsFeatureFlags('high', false, false);
  assert.equal(highFlags.polyTier, 'highpoly');
  assert.equal(highFlags.flatShaded, false);
  assert.equal(highFlags.qualityResolutionMult, 1.0);
  assert.equal(highFlags.usePbr, true);
  assert.equal(highFlags.usePostPipeline, true);
  assert.equal(highFlags.planarReflections, true);
  assert.equal(highFlags.emissiveBloom, true);
  assert.equal(highFlags.volumetricFog, true);
  assert.equal(highFlags.colorGrading, true);

  // Low & Medium must stay razor-sharp (1.0x resolution, no blurry post-processing) and use Low-Poly geometry!
  const medFlags = getGraphicsFeatureFlags('medium', false, false);
  assert.equal(medFlags.polyTier, 'medpoly');
  assert.equal(medFlags.flatShaded, true);
  assert.equal(medFlags.qualityResolutionMult, 1.0);
  assert.equal(medFlags.usePbr, false);
  assert.equal(medFlags.usePostPipeline, false);
  assert.equal(medFlags.fxaaEnabled, false);
  assert.ok(medFlags.pigeonHiSeg < highFlags.pigeonHiSeg);
  assert.ok(medFlags.propTessellation < highFlags.propTessellation);

  const lowFlags = getGraphicsFeatureFlags('low', false, false);
  assert.equal(lowFlags.polyTier, 'lowpoly');
  assert.equal(lowFlags.flatShaded, true);
  assert.equal(lowFlags.qualityResolutionMult, 1.0);
  assert.equal(lowFlags.usePbr, false);
  assert.equal(lowFlags.usePostPipeline, false);
  assert.equal(lowFlags.fxaaEnabled, false);
  assert.ok(lowFlags.pigeonHiSeg < medFlags.pigeonHiSeg);
  assert.ok(lowFlags.propTessellation < medFlags.propTessellation);
});

test('realistic Rock Pigeon vocal phrases produce organic low-formant syllables with throat trill', () => {
  const classic = buildPigeonCooPhrase('classic', 1.0);
  assert.equal(classic.length, 4);
  for (const s of classic) {
    assert.ok(s.fStartHz >= 220 && s.fStartHz <= 440, 'fundamental must stay in real pigeon crop range');
    assert.ok(s.trillHz >= 22 && s.trillHz <= 42, 'throat trill must be in bioacoustic 22-42Hz range');
    assert.ok(s.trillAmDepth > 0.1 && s.trillAmDepth < 0.6);
    assert.ok(s.breathLevel > 0.15);
  }
  // Second syllable ("rroo") carries the strongest rolled throat trill
  assert.ok(classic[1].trillAmDepth > classic[0].trillAmDepth);

  const courtship = buildPigeonCooPhrase('courtship', 1.0);
  assert.equal(courtship.length, 5);
  const soft = buildPigeonCooPhrase('soft', 1.0);
  assert.equal(soft.length, 2);
  const grunt = buildPigeonCooPhrase('grunt', 1.0);
  assert.equal(grunt.length, 2);
  assert.ok(grunt[0].fStartHz < classic[0].fStartHz);
});



