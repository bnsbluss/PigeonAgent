export type PigeonEmoteId =
  | 'puff_up'
  | 'preen'
  | 'coo'
  | 'flap'
  | 'shake'
  | 'scratch'
  | 'dance';

export interface EmoteDefinition {
  id: PigeonEmoteId;
  label: string;
  durationSec: number;
  exposureCoolPerSec: number;
}

/**
 * Exact 7-slice clockwise radial Emote Wheel layout starting at 12 o'clock:
 * Puff up -> Preen -> Coo -> Flap -> Shake -> Scratch -> Dance.
 */
export const EMOTE_WHEEL_ITEMS: readonly EmoteDefinition[] = [
  { id: 'puff_up', label: 'Puff up', durationSec: 2.9, exposureCoolPerSec: 26 },
  { id: 'preen', label: 'Preen', durationSec: 3.2, exposureCoolPerSec: 32 },
  { id: 'coo', label: 'Coo', durationSec: 2.6, exposureCoolPerSec: 28 },
  { id: 'flap', label: 'Flap', durationSec: 2.2, exposureCoolPerSec: 22 },
  { id: 'shake', label: 'Shake', durationSec: 2.0, exposureCoolPerSec: 30 },
  { id: 'scratch', label: 'Scratch', durationSec: 2.8, exposureCoolPerSec: 32 },
  { id: 'dance', label: 'Dance', durationSec: 3.6, exposureCoolPerSec: 24 },
] as const;

export const VALID_EMOTE_IDS: readonly PigeonEmoteId[] = EMOTE_WHEEL_ITEMS.map(
  (e) => e.id,
);

const FLOCK_EMOTE_WEIGHTS: ReadonlyArray<{ id: PigeonEmoteId; weight: number }> = [
  { id: 'preen', weight: 0.21 },
  { id: 'coo', weight: 0.17 },
  { id: 'puff_up', weight: 0.15 },
  { id: 'scratch', weight: 0.14 },
  { id: 'shake', weight: 0.12 },
  { id: 'flap', weight: 0.11 },
  { id: 'dance', weight: 0.10 },
];

/**
 * Picks a natural rooftop flock behavior from all 7 pigeon emotes
 * so NPC civilian birds and disguised rival agents perform the exact same
 * animations the player uses to blend in safely.
 */
export function pickFlockEmote(rand01: number): PigeonEmoteId {
  const clamped = Math.max(0, Math.min(0.999999, Number.isFinite(rand01) ? rand01 : 0));
  let acc = 0;
  for (const entry of FLOCK_EMOTE_WEIGHTS) {
    acc += entry.weight;
    if (clamped < acc) {
      return entry.id;
    }
  }
  return 'dance';
}

export function isValidEmoteId(raw: unknown): raw is PigeonEmoteId {
  return typeof raw === 'string' && (VALID_EMOTE_IDS as readonly string[]).includes(raw);
}

export function getEmoteDefinition(id: PigeonEmoteId): EmoteDefinition {
  const found = EMOTE_WHEEL_ITEMS.find((e) => e.id === id);
  return found ?? EMOTE_WHEEL_ITEMS[0];
}

/**
 * Maps a cursor/touch offset (dx, dy) from the wheel center to the highlighted
 * slice index (0..6), or null when inside the center deadzone hub.
 * Slice 0 ('puff_up') is centered at 12 o'clock (-PI/2), proceeding clockwise.
 */
export function resolveEmoteSliceFromOffset(
  dx: number,
  dy: number,
  deadzoneRadius: number = 34,
): number | null {
  const dist = Math.hypot(dx, dy);
  if (dist < deadzoneRadius) return null;

  const count = EMOTE_WHEEL_ITEMS.length;
  const sliceRad = (Math.PI * 2) / count;
  // Angle in [0, 2PI) where 0 is 12 o'clock (-PI/2) and increases clockwise
  let angle = Math.atan2(dy, dx) + Math.PI * 0.5 + sliceRad * 0.5;
  angle = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const idx = Math.floor(angle / sliceRad) % count;
  return idx;
}
