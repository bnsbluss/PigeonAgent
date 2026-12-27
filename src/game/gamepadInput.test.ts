import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRadialDeadzone,
  createGamepadEdgeState,
  formatGamepadName,
  parseGamepadSnapshot,
  selectPrimaryGamepad,
  type GamepadLike,
} from './gamepadInput.ts';

function makePad(overrides?: Partial<GamepadLike>): GamepadLike {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  return {
    id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)',
    connected: true,
    axes: [0, 0, 0, 0],
    buttons,
    ...overrides,
  };
}

test('applyRadialDeadzone ignores stick drift inside deadzone and curves outside', () => {
  const drift = applyRadialDeadzone(0.08, -0.09, 0.16);
  assert.deepEqual(drift, { x: 0, y: 0 });

  const full = applyRadialDeadzone(1, 0, 0.16);
  assert.ok(full.x > 0.99 && Math.abs(full.y) < 0.001);

  const mid = applyRadialDeadzone(0.58, 0, 0.16, 1.5);
  assert.ok(mid.x > 0.25 && mid.x < 0.55);
});

test('parseGamepadSnapshot maps Xbox USB/Bluetooth sticks, triggers, and edge-triggered actions', () => {
  const edge = createGamepadEdgeState();
  const pad = makePad();
  pad.axes = [0.6, -0.9, 0.75, -0.5];
  (pad.buttons as Array<{ pressed: boolean; value: number }>)[0] = { pressed: true, value: 1 }; // A
  (pad.buttons as Array<{ pressed: boolean; value: number }>)[7] = { pressed: true, value: 0.9 }; // RT
  (pad.buttons as Array<{ pressed: boolean; value: number }>)[6] = { pressed: true, value: 0.8 }; // LT
  (pad.buttons as Array<{ pressed: boolean; value: number }>)[12] = { pressed: true, value: 1 }; // D-Pad Up

  const snap1 = parseGamepadSnapshot(pad, edge);
  assert.equal(snap1.connected, true);
  assert.equal(snap1.name, 'Xbox Controller');
  assert.ok(snap1.moveX > 0.3);
  assert.ok(snap1.moveZ > 0.6); // stick up = forward
  assert.ok(snap1.lookX > 0.3);
  assert.equal(snap1.fireHeld, true);
  assert.equal(snap1.zoomHeld, true);
  assert.equal(snap1.jumpPressed, true);
  assert.equal(snap1.emotePressed, true);

  // Holding same buttons on next tick does NOT re-fire edge-triggered actions
  const snap2 = parseGamepadSnapshot(pad, edge);
  assert.equal(snap2.jumpPressed, false);
  assert.equal(snap2.emotePressed, false);
  assert.equal(snap2.jumpHeld, true);
  assert.equal(snap2.fireHeld, true);
});

test('selectPrimaryGamepad and formatGamepadName handle disconnected or generic Android BT controllers', () => {
  const disconnected = makePad({ connected: false });
  const btPad = makePad({ id: '8BitDo Pro 2 Bluetooth', connected: true });
  const selected = selectPrimaryGamepad([null, disconnected, btPad]);
  assert.equal(selected, btPad);
  assert.equal(formatGamepadName(btPad.id), '8BitDo Pro 2 Bluetooth');
  assert.equal(formatGamepadName('DualSense Wireless Controller (STANDARD GAMEPAD)'), 'PS Controller');
});
