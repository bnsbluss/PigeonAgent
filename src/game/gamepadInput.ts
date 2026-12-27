export interface GamepadActionSnapshot {
  connected: boolean;
  name: string;
  moveX: number; // -1..1
  moveZ: number; // -1..1 (forward positive)
  lookX: number; // -1..1
  lookY: number; // -1..1
  fireHeld: boolean;
  zoomHeld: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  rollPressed: boolean;
  peckPressed: boolean;
  coverPressed: boolean;
  prevWeaponPressed: boolean;
  nextWeaponPressed: boolean;
  emotePressed: boolean;
  ghostFocusPressed: boolean;
  pausePressed: boolean;
  ghostAscendHeld: boolean;
  ghostDescendHeld: boolean;
}

export interface GamepadEdgeState {
  buttons: boolean[];
}

export function createGamepadEdgeState(): GamepadEdgeState {
  return { buttons: [] };
}

export function applyRadialDeadzone(
  x: number,
  y: number,
  deadzone = 0.16,
  curve = 1.45,
): { x: number; y: number } {
  const safeX = Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0;
  const safeY = Number.isFinite(y) ? Math.max(-1, Math.min(1, y)) : 0;
  const mag = Math.hypot(safeX, safeY);
  if (mag <= deadzone) return { x: 0, y: 0 };
  const norm = Math.min(1, (mag - deadzone) / Math.max(0.001, 1 - deadzone));
  const scaled = Math.pow(norm, curve);
  return {
    x: (safeX / mag) * scaled,
    y: (safeY / mag) * scaled,
  };
}

export function formatGamepadName(rawId: string | null | undefined): string {
  if (!rawId || typeof rawId !== 'string') return 'Gamepad';
  const clean = rawId
    .replace(/\([^)]*\)/g, '')
    .replace(/standard gamepad/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return 'Gamepad';
  if (/xbox/i.test(clean) || /xinput/i.test(clean)) return 'Xbox Controller';
  if (/dualsense|dualshock|playstation|wireless controller/i.test(clean)) return 'PS Controller';
  return clean.slice(0, 22);
}

export interface GamepadLike {
  id: string;
  connected: boolean;
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value: number }[];
}

export function selectPrimaryGamepad(
  pads: readonly (GamepadLike | null | undefined)[] | null | undefined,
): GamepadLike | null {
  if (!pads) return null;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (p && p.connected && p.buttons && p.buttons.length >= 4) {
      return p;
    }
  }
  return null;
}

function btnPressed(pad: GamepadLike, idx: number, threshold = 0.45): boolean {
  const b = pad.buttons[idx];
  if (!b) return false;
  return Boolean(b.pressed) || b.value >= threshold;
}

function edgeTriggered(
  pad: GamepadLike,
  idx: number,
  prev: GamepadEdgeState,
  threshold = 0.45,
): boolean {
  const cur = btnPressed(pad, idx, threshold);
  const was = Boolean(prev.buttons[idx]);
  prev.buttons[idx] = cur;
  return cur && !was;
}

/**
 * Pure W3C Standard / Xbox USB-OTG & Bluetooth Gamepad parser.
 * Standard mapping (Xbox / Android BT / DualShock):
 *  - Left Stick (axes 0, 1): Move
 *  - Right Stick (axes 2, 3): Aim / Look
 *  - RT (btn 7): Fire
 *  - LT (btn 6): Zoom / Scope
 *  - A (btn 0): Flap / Fly / Skip Deathcam / Ghost Up
 *  - B (btn 1): Dodge Roll / Ghost Down
 *  - X (btn 2): Peck / Bread Heal
 *  - Y (btn 3): Wall Cover
 *  - LB (btn 4) / RB (btn 5): Prev / Next Weapon
 *  - D-Pad Up (btn 12): Emote Wheel
 *  - D-Pad Left/Right (btn 14/15): Ghost Focus Player
 *  - Start/Menu (btn 9): Pause
 */
export function parseGamepadSnapshot(
  pad: GamepadLike | null,
  edge: GamepadEdgeState,
): GamepadActionSnapshot {
  if (!pad || !pad.connected) {
    if (edge.buttons.length > 0) edge.buttons.length = 0;
    return {
      connected: false,
      name: '',
      moveX: 0,
      moveZ: 0,
      lookX: 0,
      lookY: 0,
      fireHeld: false,
      zoomHeld: false,
      jumpPressed: false,
      jumpHeld: false,
      rollPressed: false,
      peckPressed: false,
      coverPressed: false,
      prevWeaponPressed: false,
      nextWeaponPressed: false,
      emotePressed: false,
      ghostFocusPressed: false,
      pausePressed: false,
      ghostAscendHeld: false,
      ghostDescendHeld: false,
    };
  }

  const left = applyRadialDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, 0.16, 1.35);
  const right = applyRadialDeadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, 0.15, 1.6);

  const jumpHeld = btnPressed(pad, 0);
  const jumpPressed = edgeTriggered(pad, 0, edge);
  const rollPressed = edgeTriggered(pad, 1, edge);
  const peckPressed = edgeTriggered(pad, 2, edge);
  const coverPressed = edgeTriggered(pad, 3, edge);
  const prevWeaponPressed = edgeTriggered(pad, 4, edge);
  const nextWeaponPressed = edgeTriggered(pad, 5, edge);
  const pausePressed = edgeTriggered(pad, 9, edge);
  const emotePressed = edgeTriggered(pad, 12, edge);
  const dpadLeft = edgeTriggered(pad, 14, edge);
  const dpadRight = edgeTriggered(pad, 15, edge);

  const zoomHeld = btnPressed(pad, 6, 0.25);
  const fireHeld = btnPressed(pad, 7, 0.25);
  const bHeld = btnPressed(pad, 1);

  return {
    connected: true,
    name: formatGamepadName(pad.id),
    moveX: left.x,
    moveZ: -left.y, // Stick up (-1) = forward (+1)
    lookX: right.x,
    lookY: right.y,
    fireHeld,
    zoomHeld,
    jumpPressed,
    jumpHeld,
    rollPressed,
    peckPressed,
    coverPressed,
    prevWeaponPressed,
    nextWeaponPressed,
    emotePressed,
    ghostFocusPressed: dpadLeft || dpadRight,
    pausePressed,
    ghostAscendHeld: jumpHeld || btnPressed(pad, 5),
    ghostDescendHeld: bHeld || btnPressed(pad, 4),
  };
}
