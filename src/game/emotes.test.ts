import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EMOTE_WHEEL_ITEMS,
  getEmoteDefinition,
  isValidEmoteId,
  pickFlockEmote,
  resolveEmoteSliceFromOffset,
} from './emotes.ts';
import { isPlayerSafeInEmoteDisguise, updatePlayerExposure } from './rules.ts';

test('Emote wheel has exact 7 emotes in clockwise order starting at 12 oclock', () => {
  assert.equal(EMOTE_WHEEL_ITEMS.length, 7);
  assert.deepEqual(
    EMOTE_WHEEL_ITEMS.map((item) => item.id),
    ['puff_up', 'preen', 'coo', 'flap', 'shake', 'scratch', 'dance'],
  );
  assert.deepEqual(
    EMOTE_WHEEL_ITEMS.map((item) => item.label),
    ['Puff up', 'Preen', 'Coo', 'Flap', 'Shake', 'Scratch', 'Dance'],
  );
});

test('isValidEmoteId validates known emotes and rejects invalid inputs', () => {
  for (const item of EMOTE_WHEEL_ITEMS) {
    assert.equal(isValidEmoteId(item.id), true);
    assert.equal(getEmoteDefinition(item.id).label, item.label);
  }
  assert.equal(isValidEmoteId('fly'), false);
  assert.equal(isValidEmoteId(''), false);
  assert.equal(isValidEmoteId(null), false);
  assert.equal(isValidEmoteId(123), false);
});

test('pickFlockEmote produces all 7 rooftop pigeon emotes cleanly across [0, 1)', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 100; i++) {
    seen.add(pickFlockEmote(i / 100));
  }
  assert.equal(seen.size, 7);
  for (const item of EMOTE_WHEEL_ITEMS) {
    assert.equal(seen.has(item.id), true);
  }
});

test('performing an emote rapidly cools exposure and grants safe disguise among flock birds', () => {
  const cooledNearFlock = updatePlayerExposure({
    currentExposure: 62,
    equip: 'disguise',
    sprinting: false,
    airborne: false,
    pecking: false,
    emoting: true,
    nearFlock: true,
    justFired: false,
    hitCivilian: false,
    dt: 1.0,
  });
  assert.ok(cooledNearFlock.exposure < 20);
  assert.equal(cooledNearFlock.revealed, false);

  assert.equal(
    isPlayerSafeInEmoteDisguise({
      activeEmote: 'preen',
      equip: 'disguise',
      exposure: 40,
      nearFlock: true,
    }),
    true,
  );
  // Holding a weapon breaks emote disguise safety
  assert.equal(
    isPlayerSafeInEmoteDisguise({
      activeEmote: 'preen',
      equip: 'ak47',
      exposure: 10,
      nearFlock: true,
    }),
    false,
  );
  // No active emote -> not in emote disguise
  assert.equal(
    isPlayerSafeInEmoteDisguise({
      activeEmote: null,
      equip: 'disguise',
      exposure: 0,
      nearFlock: true,
    }),
    false,
  );
});

test('resolveEmoteSliceFromOffset respects center deadzone and maps all 7 slices cleanly', () => {
  // Inside center deadzone returns null
  assert.equal(resolveEmoteSliceFromOffset(0, 0, 34), null);
  assert.equal(resolveEmoteSliceFromOffset(15, -15, 34), null);

  // Exact center angle of each of the 7 slices resolves back to its own index
  const count = EMOTE_WHEEL_ITEMS.length;
  const sliceRad = (Math.PI * 2) / count;
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI * 0.5 + i * sliceRad;
    const dx = Math.cos(angle) * 120;
    const dy = Math.sin(angle) * 120;
    assert.equal(resolveEmoteSliceFromOffset(dx, dy, 34), i);
  }

  // 12 o'clock -> Puff up (0); Upper-left (~10:15) -> Dance (6)
  assert.equal(EMOTE_WHEEL_ITEMS[resolveEmoteSliceFromOffset(0, -120, 34)!].id, 'puff_up');
  assert.equal(EMOTE_WHEEL_ITEMS[resolveEmoteSliceFromOffset(-100, -75, 34)!].id, 'dance');
});
