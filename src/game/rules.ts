import type {
  AabbObstacle,
  AgentArchetype,
  DifficultyMode,
  EquipSlot,
  Vec2,
} from './types';

export const ROOF_HALF_W = 24;
export const ROOF_HALF_D = 20;
export const PLAYER_RADIUS = 0.42;
export const MAX_AMMO = 6;
export const RELOAD_DURATION_SEC = 1.35;
export const MAX_HP = 100;
export const MAX_STAMINA = 100;

export interface MissionConfig {
  mission: number;
  rivalCount: number;
  civilianCount: number;
  matchDurationSec: number;
  rivalReactionSec: number;
  rivalAccuracy: number;
  rivalMoveSpeed: number;
  maxSimultaneousShooters: number;
}

export function getMissionConfig(
  mission: number,
  difficulty: DifficultyMode,
): MissionConfig {
  const m = Math.max(1, Math.floor(mission));
  const vet = difficulty === 'veteran';
  const rivalCount = Math.min(11, 7 + (m - 1) + (vet ? 1 : 0));
  const civilianCount = Math.min(16, 11 + Math.floor((m - 1) * 0.5));
  const matchDurationSec = Math.max(150, 240 - (m - 1) * 15);
  const rivalReactionSec = Math.max(
    0.38,
    (vet ? 0.55 : 0.78) - (m - 1) * 0.06,
  );
  const rivalAccuracy = Math.min(0.82, (vet ? 0.58 : 0.42) + (m - 1) * 0.05);
  const rivalMoveSpeed = Math.min(5.2, (vet ? 3.9 : 3.35) + (m - 1) * 0.22);
  const maxSimultaneousShooters = Math.min(4, (vet ? 3 : 2) + Math.floor((m - 1) / 2));

  return {
    mission: m,
    rivalCount,
    civilianCount,
    matchDurationSec,
    rivalReactionSec,
    rivalAccuracy,
    rivalMoveSpeed,
    maxSimultaneousShooters,
  };
}

/**
 * Shared rooftop cover obstacles matching the urban rooftop layout in the reference:
 * - Concrete stairwell penthouse on the west-center flank (peek-and-shoot cover)
 * - Wide louvered HVAC units and tall vertical condenser vents across the concrete roof
 * - Scattered supply crates near corners and parapet walls
 */
export const ROOFTOP_OBSTACLES: AabbObstacle[] = [
  {
    id: 'penthouse',
    kind: 'penthouse',
    minX: -15.5,
    maxX: -9.5,
    minZ: -2.0,
    maxZ: 5.5,
    height: 4.2,
  },
  {
    id: 'hvac_center_north',
    kind: 'hvac_large',
    minX: -1.8,
    maxX: 2.2,
    minZ: 5.2,
    maxZ: 7.4,
    height: 1.85,
  },
  {
    id: 'hvac_west_south',
    kind: 'hvac_tall',
    minX: -5.4,
    maxX: -3.6,
    minZ: -5.2,
    maxZ: -3.4,
    height: 1.75,
  },
  {
    id: 'hvac_east_mid',
    kind: 'hvac_large',
    minX: 8.4,
    maxX: 11.8,
    minZ: -2.4,
    maxZ: -0.2,
    height: 1.65,
  },
  {
    id: 'hvac_east_north',
    kind: 'hvac_tall',
    minX: 11.5,
    maxX: 13.3,
    minZ: 8.6,
    maxZ: 10.4,
    height: 1.7,
  },
  {
    id: 'hvac_south_mid',
    kind: 'hvac_large',
    minX: 3.4,
    maxX: 6.4,
    minZ: -11.4,
    maxZ: -9.4,
    height: 1.5,
  },
  {
    id: 'hvac_far_west',
    kind: 'hvac_tall',
    minX: -17.8,
    maxX: -16.0,
    minZ: -10.8,
    maxZ: -9.0,
    height: 1.6,
  },
  {
    id: 'crate_nw',
    kind: 'crate',
    minX: -7.6,
    maxX: -6.3,
    minZ: 10.4,
    maxZ: 11.7,
    height: 1.05,
  },
  {
    id: 'crate_ne',
    kind: 'crate',
    minX: 16.4,
    maxX: 17.7,
    minZ: 2.8,
    maxZ: 4.1,
    height: 1.0,
  },
  {
    id: 'crate_se',
    kind: 'crate',
    minX: 14.2,
    maxX: 15.6,
    minZ: -11.2,
    maxZ: -9.8,
    height: 1.05,
  },
  {
    id: 'crate_sw',
    kind: 'crate',
    minX: -11.6,
    maxX: -10.3,
    minZ: -13.0,
    maxZ: -11.7,
    height: 0.95,
  },
];

export const PLAYER_SPAWN: Vec2 = { x: 0, z: -13.5 };

export function clampToRooftop(pos: Vec2, radius: number = PLAYER_RADIUS): Vec2 {
  const maxX = ROOF_HALF_W - 0.85 - radius;
  const maxZ = ROOF_HALF_D - 0.85 - radius;
  return {
    x: Math.max(-maxX, Math.min(maxX, pos.x)),
    z: Math.max(-maxZ, Math.min(maxZ, pos.z)),
  };
}

/**
 * Resolves a 2D circle against rooftop perimeter walls and solid ground-level obstacles.
 * Allows gliding smoothly along walls without getting snagged.
 */
export function resolveRooftopCollision(
  pos: Vec2,
  radius: number,
  altitudeY: number,
  obstacles: AabbObstacle[] = ROOFTOP_OBSTACLES,
): Vec2 {
  let { x, z } = clampToRooftop(pos, radius);

  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    // If flying above the obstacle top, don't collide horizontally
    if (altitudeY >= ob.height - 0.08) continue;

    const closestX = Math.max(ob.minX, Math.min(x, ob.maxX));
    const closestZ = Math.max(ob.minZ, Math.min(z, ob.maxZ));
    const dx = x - closestX;
    const dz = z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        x += (dx / dist) * push;
        z += (dz / dist) * push;
      } else {
        // Center is inside the box; push out along shortest axis
        const penLeft = Math.abs(x - ob.minX);
        const penRight = Math.abs(ob.maxX - x);
        const penBack = Math.abs(z - ob.minZ);
        const penFront = Math.abs(ob.maxZ - z);
        const minPen = Math.min(penLeft, penRight, penBack, penFront);
        if (minPen === penLeft) x = ob.minX - radius;
        else if (minPen === penRight) x = ob.maxX + radius;
        else if (minPen === penBack) z = ob.minZ - radius;
        else z = ob.maxZ + radius;
      }
    }
  }

  return clampToRooftop({ x, z }, radius);
}

/**
 * Computes the supporting floor height at (x, z) when descending onto rooftop props
 * so pigeons can perch on HVAC units or crates if they jump/flutter onto them.
 */
export function getSupportHeightAt(
  x: number,
  z: number,
  currentY: number,
  obstacles: AabbObstacle[] = ROOFTOP_OBSTACLES,
): number {
  let supportY = 0;
  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    if (
      x >= ob.minX - 0.15 &&
      x <= ob.maxX + 0.15 &&
      z >= ob.minZ - 0.15 &&
      z <= ob.maxZ + 0.15 &&
      currentY >= ob.height - 0.25
    ) {
      if (ob.height > supportY) supportY = ob.height;
    }
  }
  return supportY;
}

/**
 * 3D Ray-vs-AABB slab test for bullet occlusion and AI line-of-sight checks.
 * Returns normalized hit distance t along ray [0..maxDist], or null if clear.
 */
export function raycastObstacles(
  origin: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  maxDist: number,
  obstacles: AabbObstacle[] = ROOFTOP_OBSTACLES,
): number | null {
  let closestT: number | null = null;

  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    let tmin = 0;
    let tmax = maxDist;

    // X slab
    if (Math.abs(dir.x) < 1e-8) {
      if (origin.x < ob.minX || origin.x > ob.maxX) continue;
    } else {
      const invD = 1 / dir.x;
      let t1 = (ob.minX - origin.x) * invD;
      let t2 = (ob.maxX - origin.x) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Y slab (obstacles sit on y=0..ob.height)
    if (Math.abs(dir.y) < 1e-8) {
      if (origin.y < 0 || origin.y > ob.height) continue;
    } else {
      const invD = 1 / dir.y;
      let t1 = (0 - origin.y) * invD;
      let t2 = (ob.height - origin.y) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Z slab
    if (Math.abs(dir.z) < 1e-8) {
      if (origin.z < ob.minZ || origin.z > ob.maxZ) continue;
    } else {
      const invD = 1 / dir.z;
      let t1 = (ob.minZ - origin.z) * invD;
      let t2 = (ob.maxZ - origin.z) * invD;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin >= 0 && tmin <= maxDist) {
      if (closestT === null || tmin < closestT) {
        closestT = tmin;
      }
    }
  }

  return closestT;
}

export function hasLineOfSight(
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
  obstacles: AabbObstacle[] = ROOFTOP_OBSTACLES,
): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 1e-5) return true;
  const hit = raycastObstacles(
    a,
    { x: dx / dist, y: dy / dist, z: dz / dist },
    dist,
    obstacles,
  );
  return hit === null;
}

/**
 * Updates player's stealth exposure meter (0..100).
 * Pecking or walking calmly unarmed lowers exposure; holding pistol, sprinting,
 * flapping in mid-air, or shooting rapidly blows cover.
 */
export function updatePlayerExposure(params: {
  currentExposure: number;
  equip: EquipSlot;
  sprinting: boolean;
  airborne: boolean;
  pecking: boolean;
  inCover?: boolean;
  justFired: boolean;
  hitCivilian: boolean;
  dt: number;
}): { exposure: number; revealed: boolean } {
  let exp = params.currentExposure;

  if (params.justFired) {
    exp += 62;
  }
  if (params.hitCivilian) {
    exp += 45;
  }

  let rate = -13; // Calmly walking unarmed decays exposure
  if (params.pecking && params.equip === 'disguise') {
    rate = -28; // Pecking crumbs rapidly restores disguise cover
  } else if (params.inCover && params.equip !== 'pistol') {
    rate = -24; // Leaning hidden behind a wall cools down exposure fast
  } else if (params.equip === 'pistol') {
    rate = params.inCover ? 6 : 24; // Holding gun tucked behind wall draws far less attention
  } else if (params.equip === 'binoculars') {
    rate = -4; // Subtle observation
  }

  if (params.sprinting) {
    rate += 16;
  }
  if (params.airborne) {
    rate += 14;
  }

  exp = Math.max(0, Math.min(100, exp + rate * params.dt));
  return {
    exposure: exp,
    revealed: exp >= 50,
  };
}

export function pickArchetypeForIndex(index: number): AgentArchetype {
  const mod = index % 3;
  if (mod === 0) return 'infiltrator';
  if (mod === 1) return 'stalker';
  return 'sharpshooter';
}

export function calculateEliminationPoints(params: {
  archetype: AgentArchetype;
  wasStealthKill: boolean;
  comboCount: number;
}): number {
  const base =
    params.archetype === 'sharpshooter'
      ? 220
      : params.archetype === 'stalker'
        ? 180
        : 150;
  const stealthBonus = params.wasStealthKill ? 75 : 0;
  const streakBonus = Math.min(150, Math.max(0, params.comboCount - 1) * 35);
  return base + stealthBonus + streakBonus;
}

export function evaluateMatchOutcome(params: {
  playerHp: number;
  rivalsAlive: number;
  timeRemainingSec: number;
}): { done: boolean; outcome: 'none' | 'victory' | 'defeat'; reason: 'eliminated' | 'timeout' | null } {
  if (params.playerHp <= 0) {
    return { done: true, outcome: 'defeat', reason: 'eliminated' };
  }
  if (params.rivalsAlive <= 0) {
    return { done: true, outcome: 'victory', reason: null };
  }
  if (params.timeRemainingSec <= 0) {
    return { done: true, outcome: 'defeat', reason: 'timeout' };
  }
  return { done: false, outcome: 'none', reason: null };
}

export function formatMatchTimer(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function getEliminationCallout(eliminatedCount: number): string {
  switch (eliminatedCount) {
    case 1:
      return 'First one out';
    case 2:
      return 'Two down';
    case 3:
      return 'Three out';
    case 4:
      return 'Four neutralized';
    case 5:
      return 'Five down';
    case 6:
      return 'One target left';
    default:
      return `${eliminatedCount} eliminated`;
  }
}

export function isPointClearOfObstacles(
  x: number,
  z: number,
  margin: number = 0.85,
  obstacles: AabbObstacle[] = ROOFTOP_OBSTACLES,
): boolean {
  if (
    Math.abs(x) > ROOF_HALF_W - 1.5 ||
    Math.abs(z) > ROOF_HALF_D - 1.5
  ) {
    return false;
  }
  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    if (
      x >= ob.minX - margin &&
      x <= ob.maxX + margin &&
      z >= ob.minZ - margin &&
      z <= ob.maxZ + margin
    ) {
      return false;
    }
  }
  return true;
}

const BEST_SCORE_STORAGE_KEY = 'pigeon_agents_best_score_v1';

export function loadBestScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score: number): number {
  const best = Math.max(loadBestScore(), Math.round(score));
  try {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(best));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
  return best;
}

export interface CoverWallInfo {
  /** Outward unit normal pointing away from the wall toward the pigeon */
  normalX: number;
  normalZ: number;
  /** Snapped world anchor where pigeon presses back against the wall */
  snapX: number;
  snapZ: number;
  /** Height of cover obstacle (low parapet/crate vs tall penthouse/HVAC) */
  wallHeight: number;
  obstacleId: string;
  /**
   * Corner/edge peek direction in the pigeon's local left/right frame while facing outward from the wall:
   * -1 = near left wall edge (tilt head left around edge),
   *  0 = middle of wall,
   * +1 = near right wall edge (tilt head right around edge).
   */
  edgePeekDir: -1 | 0 | 1;
}

/**
 * Finds the closest cover surface (penthouse, HVAC, crate, or perimeter parapet)
 * within maxDist of the pigeon so it can lean against the wall and tilt its head
 * when positioned at a wall edge before peeking out to shoot.
 */
export function findNearbyCoverWall(
  pos: Vec2,
  maxDist: number = 1.05,
  obstacles: AabbObstacle[] = ROOFTOP_OBSTACLES,
): CoverWallInfo | null {
  let best: CoverWallInfo | null = null;
  let bestDist = maxDist;
  const wallOffset = PLAYER_RADIUS + 0.06;
  const edgeMargin = 0.85;

  // Check solid rooftop cover obstacles
  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    const cx = Math.max(ob.minX, Math.min(pos.x, ob.maxX));
    const cz = Math.max(ob.minZ, Math.min(pos.z, ob.maxZ));
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const dist = Math.hypot(dx, dz);

    if (dist <= bestDist && dist > 1e-4) {
      // Snap normal cleanly to the dominant face axis
      let nx = 0;
      let nz = 0;
      let edgePeekDir: -1 | 0 | 1 = 0;

      if (Math.abs(dx) >= Math.abs(dz)) {
        nx = dx >= 0 ? 1 : -1;
        const distMinZ = Math.abs(cz - ob.minZ);
        const distMaxZ = Math.abs(ob.maxZ - cz);
        if (distMinZ <= edgeMargin && distMinZ <= distMaxZ) {
          // Local right vector when facing (nx, 0) is (0, -nx), so -Z corner is +nx in local right
          edgePeekDir = nx > 0 ? 1 : -1;
        } else if (distMaxZ <= edgeMargin) {
          edgePeekDir = nx > 0 ? -1 : 1;
        }
      } else {
        nz = dz >= 0 ? 1 : -1;
        const distMinX = Math.abs(cx - ob.minX);
        const distMaxX = Math.abs(ob.maxX - cx);
        if (distMinX <= edgeMargin && distMinX <= distMaxX) {
          // Local right vector when facing (0, nz) is (nz, 0), so -X corner is -nz in local right
          edgePeekDir = nz > 0 ? -1 : 1;
        } else if (distMaxX <= edgeMargin) {
          edgePeekDir = nz > 0 ? 1 : -1;
        }
      }

      bestDist = dist;
      best = {
        normalX: nx,
        normalZ: nz,
        snapX: nx !== 0 ? (nx > 0 ? ob.maxX + wallOffset : ob.minX - wallOffset) : cx,
        snapZ: nz !== 0 ? (nz > 0 ? ob.maxZ + wallOffset : ob.minZ - wallOffset) : cz,
        wallHeight: ob.height,
        obstacleId: ob.id,
        edgePeekDir,
      };
    }
  }

  // Also check perimeter brick parapet walls so pigeons can take cover at rooftop edges
  const innerX = ROOF_HALF_W - 0.85;
  const innerZ = ROOF_HALF_D - 0.85;
  const parapetCandidates: Array<{ dist: number; info: CoverWallInfo }> = [
    {
      dist: Math.abs(innerX - pos.x),
      info: {
        normalX: -1,
        normalZ: 0,
        snapX: innerX - wallOffset,
        snapZ: pos.z,
        wallHeight: 0.9,
        obstacleId: 'parapet_east',
        edgePeekDir: 0,
      },
    },
    {
      dist: Math.abs(-innerX - pos.x),
      info: {
        normalX: 1,
        normalZ: 0,
        snapX: -innerX + wallOffset,
        snapZ: pos.z,
        wallHeight: 0.9,
        obstacleId: 'parapet_west',
        edgePeekDir: 0,
      },
    },
    {
      dist: Math.abs(innerZ - pos.z),
      info: {
        normalX: 0,
        normalZ: -1,
        snapX: pos.x,
        snapZ: innerZ - wallOffset,
        wallHeight: 0.9,
        obstacleId: 'parapet_north',
        edgePeekDir: 0,
      },
    },
    {
      dist: Math.abs(-innerZ - pos.z),
      info: {
        normalX: 0,
        normalZ: 1,
        snapX: pos.x,
        snapZ: -innerZ + wallOffset,
        wallHeight: 0.9,
        obstacleId: 'parapet_south',
        edgePeekDir: 0,
      },
    },
  ];

  for (const cand of parapetCandidates) {
    if (cand.dist <= bestDist) {
      bestDist = cand.dist;
      best = cand.info;
    }
  }

  return best;
}

export interface RollVector {
  vx: number;
  vz: number;
  /** 'side_left' | 'side_right' | 'forward' | 'back' for accurate barrel-roll animation axis */
  axis: 'side_left' | 'side_right' | 'forward' | 'back';
}

/**
 * Computes world-space dodge roll velocity & animation axis from camera yaw and move inputs.
 */
export function computeRollVelocity(params: {
  camYaw: number;
  inputForward: number;
  inputRight: number;
  speed?: number;
}): RollVector {
  const speed = params.speed ?? 9.6;
  let fwd = params.inputForward;
  let right = params.inputRight;
  const mag = Math.hypot(fwd, right);

  // Default to forward dive-roll when no directional key is held
  if (mag < 0.15) {
    fwd = 1;
    right = 0;
  } else {
    fwd /= mag;
    right /= mag;
  }

  const sinY = Math.sin(params.camYaw);
  const cosY = Math.cos(params.camYaw);
  const vx = (sinY * fwd + cosY * right) * speed;
  const vz = (cosY * fwd - sinY * right) * speed;

  let axis: RollVector['axis'] = 'forward';
  if (Math.abs(right) >= Math.abs(fwd)) {
    axis = right >= 0 ? 'side_right' : 'side_left';
  } else {
    axis = fwd >= 0 ? 'forward' : 'back';
  }

  return { vx, vz, axis };
}

export const CRUMB_HEAL_AMOUNT = 18;

export function healFromCrumb(
  currentHp: number,
  maxHp: number = MAX_HP,
  healAmount: number = CRUMB_HEAL_AMOUNT,
): { newHp: number; healed: number } {
  const clamped = Math.max(0, Math.min(maxHp, currentHp + healAmount));
  return {
    newHp: clamped,
    healed: Math.max(0, clamped - currentHp),
  };
}

