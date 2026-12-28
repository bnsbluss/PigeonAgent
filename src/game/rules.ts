import { MAPS } from './maps';
import type {
  AabbObstacle,
  AgentArchetype,
  DifficultyMode,
  EquipSlot,
  OuterBuilding,
  Vec2,
  Vec3,
  WireSegment,
} from './types';
import { isWeaponSlot } from './weapons';

export const ROOF_HALF_W = MAPS.downtown.roofHalfW;
export const ROOF_HALF_D = MAPS.downtown.roofHalfD;
export const OUTER_WORLD_BOUND = 74;
export const PARAPET_TOP_Y = 0.94;
export const PLAYER_RADIUS = 0.42;
export const MAX_AMMO = 6;
export const RELOAD_DURATION_SEC = 1.35;
export const MAX_HP = 100;
export const MAX_STAMINA = 100;

export const ROOFTOP_OBSTACLES: AabbObstacle[] = MAPS.downtown.obstacles;
export const PLAYER_SPAWN: Vec2 = MAPS.downtown.playerSpawn;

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
  const easy = difficulty === 'easy';
  const vet = difficulty === 'veteran';

  const rivalCount = Math.min(12, (easy ? 5 : vet ? 8 : 7) + (m - 1));
  const civilianCount = Math.min(16, 11 + Math.floor((m - 1) * 0.5));
  const matchDurationSec = Math.max(150, (easy ? 270 : 240) - (m - 1) * 15);
  const rivalReactionSec = Math.max(
    0.34,
    (easy ? 1.05 : vet ? 0.52 : 0.78) - (m - 1) * 0.05,
  );
  const rivalAccuracy = Math.min(
    0.84,
    (easy ? 0.28 : vet ? 0.58 : 0.42) + (m - 1) * 0.05,
  );
  const rivalMoveSpeed = Math.min(
    5.4,
    (easy ? 2.85 : vet ? 4.0 : 3.35) + (m - 1) * 0.22,
  );
  const maxSimultaneousShooters = Math.min(
    4,
    (easy ? 1 : vet ? 3 : 2) + Math.floor((m - 1) / 2),
  );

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

export function clampToRooftop(
  pos: Vec2,
  radius: number = PLAYER_RADIUS,
  roofHalfW: number = ROOF_HALF_W,
  roofHalfD: number = ROOF_HALF_D,
): Vec2 {
  const maxX = roofHalfW - 0.85 - radius;
  const maxZ = roofHalfD - 0.85 - radius;
  return {
    x: Math.max(-maxX, Math.min(maxX, pos.x)),
    z: Math.max(-maxZ, Math.min(maxZ, pos.z)),
  };
}

function resolveCircleVsBox2D(
  x: number,
  z: number,
  radius: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): Vec2 {
  const closestX = Math.max(minX, Math.min(x, maxX));
  const closestZ = Math.max(minZ, Math.min(z, maxZ));
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq < radius * radius) {
    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      const push = radius - dist;
      return {
        x: x + (dx / dist) * push,
        z: z + (dz / dist) * push,
      };
    }
    const penLeft = Math.abs(x - minX);
    const penRight = Math.abs(maxX - x);
    const penBack = Math.abs(z - minZ);
    const penFront = Math.abs(maxZ - z);
    const minPen = Math.min(penLeft, penRight, penBack, penFront);
    if (minPen === penLeft) return { x: minX - radius, z };
    if (minPen === penRight) return { x: maxX + radius, z };
    if (minPen === penBack) return { x, z: minZ - radius };
    return { x, z: maxZ + radius };
  }
  return { x, z };
}

/**
 * Resolves a 2D circle against rooftop perimeter walls and solid ground-level obstacles.
 * Used for NPCs that stay on the main rooftop and legacy checks.
 */
export function resolveRooftopCollision(
  pos: Vec2,
  radius: number,
  altitudeY: number,
  obstacles: AabbObstacle[] = ROOFTOP_OBSTACLES,
  roofHalfW: number = ROOF_HALF_W,
  roofHalfD: number = ROOF_HALF_D,
): Vec2 {
  let { x, z } = clampToRooftop(pos, radius, roofHalfW, roofHalfD);

  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    if (altitudeY >= ob.height - 0.08) continue;
    const pushed = resolveCircleVsBox2D(x, z, radius, ob.minX, ob.maxX, ob.minZ, ob.maxZ);
    x = pushed.x;
    z = pushed.z;
  }

  return clampToRooftop({ x, z }, radius, roofHalfW, roofHalfD);
}

/**
 * Full-world collision resolution for the player pigeon:
 * - At ground level (below parapet height) inside the main rooftop, keeps the player inside the parapet.
 * - Once airborne above the parapet (y >= PARAPET_TOP_Y - 0.12) or already outside the main roof,
 *   the pigeon can fly freely out over the city and land on top of outer buildings!
 */
export function resolveWorldCollision(params: {
  pos: Vec2;
  prevPos: Vec2;
  radius: number;
  altitudeY: number;
  obstacles: AabbObstacle[];
  outerBuildings: OuterBuilding[];
  roofHalfW: number;
  roofHalfD: number;
}): Vec2 {
  const { radius, altitudeY, obstacles, outerBuildings, roofHalfW, roofHalfD } = params;
  let x = Math.max(-OUTER_WORLD_BOUND, Math.min(OUTER_WORLD_BOUND, params.pos.x));
  let z = Math.max(-OUTER_WORLD_BOUND, Math.min(OUTER_WORLD_BOUND, params.pos.z));

  const innerX = roofHalfW - 0.85 - radius;
  const innerZ = roofHalfD - 0.85 - radius;
  const wasInsideMainRoof =
    Math.abs(params.prevPos.x) <= roofHalfW - 0.45 &&
    Math.abs(params.prevPos.z) <= roofHalfD - 0.45;

  // If on the main roof below parapet top, the brick parapet blocks horizontal exit
  if (wasInsideMainRoof && altitudeY < PARAPET_TOP_Y - 0.12) {
    x = Math.max(-innerX, Math.min(innerX, x));
    z = Math.max(-innerZ, Math.min(innerZ, z));
  } else if (!wasInsideMainRoof && altitudeY < PARAPET_TOP_Y - 0.12) {
    // Coming from outside below parapet height: collide against outer main building wall
    const pushed = resolveCircleVsBox2D(x, z, radius, -roofHalfW, roofHalfW, -roofHalfD, roofHalfD);
    x = pushed.x;
    z = pushed.z;
  }

  // Collide against main rooftop cover obstacles when below their top
  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    if (altitudeY >= ob.height - 0.08) continue;
    const pushed = resolveCircleVsBox2D(x, z, radius, ob.minX, ob.maxX, ob.minZ, ob.maxZ);
    x = pushed.x;
    z = pushed.z;
  }

  // Collide against outer building walls when below their roof topY
  for (let i = 0; i < outerBuildings.length; i++) {
    const b = outerBuildings[i];
    if (altitudeY >= b.topY - 0.15) continue;
    const halfW = b.width * 0.5;
    const halfD = b.depth * 0.5;
    const pushed = resolveCircleVsBox2D(
      x,
      z,
      radius,
      b.x - halfW,
      b.x + halfW,
      b.z - halfD,
      b.z + halfD,
    );
    x = pushed.x;
    z = pushed.z;
  }

  return {
    x: Math.max(-OUTER_WORLD_BOUND, Math.min(OUTER_WORLD_BOUND, x)),
    z: Math.max(-OUTER_WORLD_BOUND, Math.min(OUTER_WORLD_BOUND, z)),
  };
}

/**
 * Computes supporting floor height on main rooftop props (HVAC, crates, penthouse).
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
 * Full-world support height: returns main rooftop (0), parapet top, rooftop obstacle tops,
 * OR outer building rooftops when perched outside the play area! Returns null over open street drop.
 */
export function getWorldSupportHeightAt(params: {
  x: number;
  z: number;
  currentY: number;
  obstacles: AabbObstacle[];
  outerBuildings: OuterBuilding[];
  roofHalfW: number;
  roofHalfD: number;
}): { supportY: number | null; onOuterBuilding: boolean } {
  const { x, z, currentY, obstacles, outerBuildings, roofHalfW, roofHalfD } = params;
  let bestY: number | null = null;
  let onOuter = false;

  const insideMain =
    Math.abs(x) <= roofHalfW + 0.15 && Math.abs(z) <= roofHalfD + 0.15;

  if (insideMain) {
    bestY = 0;
    // Allow perching right on top of the brick parapet coping ledge!
    const nearEdgeX = Math.abs(x) >= roofHalfW - 0.78 && Math.abs(x) <= roofHalfW + 0.15;
    const nearEdgeZ = Math.abs(z) >= roofHalfD - 0.78 && Math.abs(z) <= roofHalfD + 0.15;
    if ((nearEdgeX || nearEdgeZ) && currentY >= PARAPET_TOP_Y - 0.25) {
      bestY = PARAPET_TOP_Y;
    }

    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      if (
        x >= ob.minX - 0.16 &&
        x <= ob.maxX + 0.16 &&
        z >= ob.minZ - 0.16 &&
        z <= ob.maxZ + 0.16 &&
        currentY >= ob.height - 0.28
      ) {
        if (ob.height > bestY) bestY = ob.height;
      }
    }
  }

  // Check perchable surrounding outer buildings!
  for (let i = 0; i < outerBuildings.length; i++) {
    const b = outerBuildings[i];
    if (!b.perchable) continue;
    const halfW = b.width * 0.5 + 0.2;
    const halfD = b.depth * 0.5 + 0.2;
    if (
      x >= b.x - halfW &&
      x <= b.x + halfW &&
      z >= b.z - halfD &&
      z <= b.z + halfD &&
      currentY >= b.topY - 0.4
    ) {
      if (bestY === null || b.topY > bestY) {
        bestY = b.topY;
        onOuter = true;
      }
    }
  }

  return { supportY: bestY, onOuterBuilding: onOuter };
}

// ==================== OVERHEAD WIRE PERCHING MATH ====================

export interface WirePerchResult {
  wireIndex: number;
  wireId: string;
  t: number; // 0.04..0.96 along wire
  point: Vec3;
  tangentX: number;
  tangentZ: number;
  distance: number;
}

/** Evaluates a point along a sagging overhead power cable at parameter t in [0..1]. */
export function evaluateWirePoint(wire: WireSegment, t: number): Vec3 {
  const clamped = Math.max(0, Math.min(1, t));
  return {
    x: wire.ax + (wire.bx - wire.ax) * clamped,
    y: wire.ay + (wire.by - wire.ay) * clamped - Math.sin(clamped * Math.PI) * wire.sag,
    z: wire.az + (wire.bz - wire.az) * clamped,
  };
}

/**
 * Finds the nearest overhead power-line perch point within `maxSnapDist` of the pigeon's 3D feet.
 */
export function findWirePerchPoint(
  pos: Vec3,
  wires: WireSegment[],
  maxSnapDist: number = 0.92,
): WirePerchResult | null {
  let best: WirePerchResult | null = null;
  let bestDist = maxSnapDist;

  for (let i = 0; i < wires.length; i++) {
    const w = wires[i];
    const dx = w.bx - w.ax;
    const dz = w.bz - w.az;
    const lenSqXZ = dx * dx + dz * dz;
    if (lenSqXZ < 1e-4) continue;

    // Project horizontally onto the wire segment
    const rawT = ((pos.x - w.ax) * dx + (pos.z - w.az) * dz) / lenSqXZ;
    const t = Math.max(0.05, Math.min(0.95, rawT));
    const pt = evaluateWirePoint(w, t);

    const dist = Math.hypot(pos.x - pt.x, pos.y - pt.y, pos.z - pt.z);
    if (dist <= bestDist) {
      const lenXZ = Math.sqrt(lenSqXZ);
      bestDist = dist;
      best = {
        wireIndex: i,
        wireId: w.id,
        t,
        point: pt,
        tangentX: dx / lenXZ,
        tangentZ: dz / lenXZ,
        distance: dist,
      };
    }
  }

  return best;
}

/**
 * Advances a perched pigeon smoothly along its power cable given a world-space desired horizontal move vector.
 */
export function stepAlongWire(
  wire: WireSegment,
  currentT: number,
  worldMoveX: number,
  worldMoveZ: number,
  dt: number,
  speed: number = 2.6,
): { nextT: number; point: Vec3; tangentX: number; tangentZ: number } {
  const dx = wire.bx - wire.ax;
  const dz = wire.bz - wire.az;
  const lenXZ = Math.max(0.1, Math.hypot(dx, dz));
  const tx = dx / lenXZ;
  const tz = dz / lenXZ;
  const proj = worldMoveX * tx + worldMoveZ * tz;
  const nextT = Math.max(0.04, Math.min(0.96, currentT + (proj * speed * dt) / lenXZ));
  return {
    nextT,
    point: evaluateWirePoint(wire, nextT),
    tangentX: tx,
    tangentZ: tz,
  };
}

// ==================== RAYCASTING & LINE OF SIGHT ====================

/**
 * 3D Ray-vs-AABB slab test for bullet occlusion and AI line-of-sight checks.
 */
export function raycastObstacles(
  origin: Vec3,
  dir: Vec3,
  maxDist: number,
  obstacles: AabbObstacle[] = ROOFTOP_OBSTACLES,
  outerBuildings: OuterBuilding[] = [],
): number | null {
  let closestT: number | null = null;

  const testBox = (
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
  ) => {
    let tmin = 0;
    let tmax = maxDist;

    if (Math.abs(dir.x) < 1e-8) {
      if (origin.x < minX || origin.x > maxX) return;
    } else {
      const invD = 1 / dir.x;
      let t1 = (minX - origin.x) * invD;
      let t2 = (maxX - origin.x) * invD;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return;
    }

    if (Math.abs(dir.y) < 1e-8) {
      if (origin.y < minY || origin.y > maxY) return;
    } else {
      const invD = 1 / dir.y;
      let t1 = (minY - origin.y) * invD;
      let t2 = (maxY - origin.y) * invD;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return;
    }

    if (Math.abs(dir.z) < 1e-8) {
      if (origin.z < minZ || origin.z > maxZ) return;
    } else {
      const invD = 1 / dir.z;
      let t1 = (minZ - origin.z) * invD;
      let t2 = (maxZ - origin.z) * invD;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) return;
    }

    if (tmin >= 0 && tmin <= maxDist) {
      if (closestT === null || tmin < closestT) {
        closestT = tmin;
      }
    }
  };

  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    testBox(ob.minX, ob.maxX, 0, ob.height, ob.minZ, ob.maxZ);
  }

  for (let i = 0; i < outerBuildings.length; i++) {
    const b = outerBuildings[i];
    const hw = b.width * 0.5;
    const hd = b.depth * 0.5;
    testBox(b.x - hw, b.x + hw, b.baseY, b.topY, b.z - hd, b.z + hd);
  }

  return closestT;
}

export function hasLineOfSight(
  a: Vec3,
  b: Vec3,
  obstacles: AabbObstacle[] = ROOFTOP_OBSTACLES,
  outerBuildings: OuterBuilding[] = [],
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
    outerBuildings,
  );
  return hit === null;
}

/**
 * Updates player's stealth exposure meter (0..100).
 * Performing pigeon emotes while unarmed blends the player seamlessly into the flock,
 * cooling exposure rapidly—especially when blending near other rooftop pigeons.
 */
export function updatePlayerExposure(params: {
  currentExposure: number;
  equip: EquipSlot;
  sprinting: boolean;
  airborne: boolean;
  pecking: boolean;
  emoting?: boolean;
  nearFlock?: boolean;
  inCover?: boolean;
  justFired: boolean;
  shotExposureGain?: number;
  hitCivilian: boolean;
  dt: number;
}): { exposure: number; revealed: boolean } {
  let exp = params.currentExposure;
  const holdingWeapon = isWeaponSlot(params.equip);

  if (params.justFired) {
    exp += params.shotExposureGain ?? 48;
  }
  if (params.hitCivilian) {
    exp += 45;
  }

  let rate = -13;
  if (params.emoting && params.equip === 'disguise') {
    // Emotes look identical to normal flock pigeon behavior -> safe disguise!
    rate = params.nearFlock ? -48 : -34;
  } else if (params.pecking && params.equip === 'disguise') {
    rate = params.nearFlock ? -36 : -28;
  } else if (params.inCover && !holdingWeapon) {
    rate = -24;
  } else if (holdingWeapon) {
    rate = params.inCover ? 6 : 22;
  } else if (params.equip === 'binoculars') {
    rate = -4;
  }

  if (params.sprinting) rate += 16;
  if (params.airborne) rate += 12;

  exp = Math.max(0, Math.min(100, exp + rate * params.dt));
  return {
    exposure: exp,
    revealed: exp >= 50,
  };
}

/**
 * Returns true when the player is safely disguised as an ordinary pigeon via emote:
 * unarmed ('disguise'), actively performing a flock emote, and not red-handed (exposure < 62).
 * Rival AI agents will not open fire on a safely emoting bird and will drop suspicion at range.
 */
export function isPlayerSafeInEmoteDisguise(params: {
  activeEmote: string | null;
  equip: EquipSlot;
  exposure: number;
  nearFlock?: boolean;
}): boolean {
  if (!params.activeEmote || params.equip !== 'disguise') return false;
  const maxSafeExposure = params.nearFlock ? 72 : 58;
  return params.exposure < maxSafeExposure;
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
  roofHalfW: number = ROOF_HALF_W,
  roofHalfD: number = ROOF_HALF_D,
): boolean {
  if (Math.abs(x) > roofHalfW - 1.5 || Math.abs(z) > roofHalfD - 1.5) {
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
    // Ignore storage quota errors
  }
  return best;
}

export interface CoverWallInfo {
  normalX: number;
  normalZ: number;
  snapX: number;
  snapZ: number;
  wallHeight: number;
  obstacleId: string;
  edgePeekDir: -1 | 0 | 1;
}

export function findNearbyCoverWall(
  pos: Vec2,
  maxDist: number = 1.05,
  obstacles: AabbObstacle[] = ROOFTOP_OBSTACLES,
  roofHalfW: number = ROOF_HALF_W,
  roofHalfD: number = ROOF_HALF_D,
): CoverWallInfo | null {
  let best: CoverWallInfo | null = null;
  let bestDist = maxDist;
  const wallOffset = PLAYER_RADIUS + 0.06;
  const edgeMargin = 0.85;

  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    const cx = Math.max(ob.minX, Math.min(pos.x, ob.maxX));
    const cz = Math.max(ob.minZ, Math.min(pos.z, ob.maxZ));
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const dist = Math.hypot(dx, dz);

    if (dist <= bestDist && dist > 1e-4) {
      let nx = 0;
      let nz = 0;
      let edgePeekDir: -1 | 0 | 1 = 0;

      if (Math.abs(dx) >= Math.abs(dz)) {
        nx = dx >= 0 ? 1 : -1;
        const distMinZ = Math.abs(cz - ob.minZ);
        const distMaxZ = Math.abs(ob.maxZ - cz);
        if (distMinZ <= edgeMargin && distMinZ <= distMaxZ) {
          edgePeekDir = nx > 0 ? 1 : -1;
        } else if (distMaxZ <= edgeMargin) {
          edgePeekDir = nx > 0 ? -1 : 1;
        }
      } else {
        nz = dz >= 0 ? 1 : -1;
        const distMinX = Math.abs(cx - ob.minX);
        const distMaxX = Math.abs(ob.maxX - cx);
        if (distMinX <= edgeMargin && distMinX <= distMaxX) {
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

  const innerX = roofHalfW - 0.85;
  const innerZ = roofHalfD - 0.85;
  if (Math.abs(pos.x) <= roofHalfW && Math.abs(pos.z) <= roofHalfD) {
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
  }

  return best;
}

export interface RollVector {
  vx: number;
  vz: number;
  axis: 'side_left' | 'side_right' | 'forward' | 'back';
}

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

// ==================== AGENT DISGUISE ACCESSORIES & BIRD PECK COMBAT ====================

export const CIVILIAN_PECK_DETECT_RANGE = 5.4;
export const CIVILIAN_PECK_RANGE = 1.65;
export const CIVILIAN_PECK_COOLDOWN_SEC = 2.4;
export const CIVILIAN_PECK_DIZZY_SEC = 2.6;
export const CIVILIAN_PECK_MAX_DIZZY_SEC = 3.6;
export const CIVILIAN_PECK_DAMAGE = 5;
export const PLAYER_PECK_BIRD_RANGE = 2.25;

/**
 * Secret-agent sunglasses and mustache appear ONLY when the pigeon is detected/revealed
 * as an agent (and never while disguised or floating as a spectral ghost).
 */
export function shouldShowAgentAccessories(
  revealed: boolean,
  isGhost: boolean = false,
): boolean {
  return Boolean(revealed) && !isGhost;
}

/**
 * Adds temporary dizziness duration from a close-range real-bird peck,
 * clamped smoothly so repeated pecks stay disorienting without infinite stun-lock.
 */
export function applyCivilianPeckDizziness(
  currentDizzySec: number,
  addSec: number = CIVILIAN_PECK_DIZZY_SEC,
): number {
  const base = Math.max(0, currentDizzySec);
  const delta = Math.max(0, addSec);
  return Math.min(CIVILIAN_PECK_MAX_DIZZY_SEC, base + delta);
}

/**
 * Computes light HP chip when pecked by an angry civilian bird.
 * Primarily dizzies the agent rather than causing an unfair instant knockout.
 */
export function computeCivilianPeckDamage(
  currentHp: number,
  damage: number = CIVILIAN_PECK_DAMAGE,
): number {
  if (currentHp <= 1) return Math.max(0, currentHp);
  return Math.max(1, currentHp - Math.max(0, damage));
}

export interface PeckableBirdCandidate {
  id: number;
  x: number;
  y: number;
  z: number;
  alive: boolean;
  isAgent: boolean;
}

/**
 * Picks the closest living bird within close melee pecking range,
 * favoring birds in front of the player and civilian birds when equally close.
 */
export function findPeckableBirdTarget<T extends PeckableBirdCandidate>(params: {
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  birds: readonly T[];
  maxRange?: number;
}): { bird: T; dist: number } | null {
  const maxRange = params.maxRange ?? PLAYER_PECK_BIRD_RANGE;
  const fwdX = Math.sin(params.playerYaw);
  const fwdZ = Math.cos(params.playerYaw);
  let best: { bird: T; dist: number; score: number } | null = null;

  for (let i = 0; i < params.birds.length; i++) {
    const bird = params.birds[i];
    if (!bird.alive) continue;
    if (Math.abs(bird.y - params.playerY) > 1.25) continue;
    const dx = bird.x - params.playerX;
    const dz = bird.z - params.playerZ;
    const dist = Math.hypot(dx, dz);
    if (dist > maxRange) continue;

    const dirDot = dist > 1e-4 ? (dx * fwdX + dz * fwdZ) / dist : 1;
    // Lower score wins: closer distance, in-front bonus, slight civilian preference
    const score = dist - dirDot * 0.45 - (bird.isAgent ? 0 : 0.2);
    if (!best || score < best.score) {
      best = { bird, dist, score };
    }
  }

  return best ? { bird: best.bird, dist: best.dist } : null;
}

// ==================== DIZZY CAMERA RECOVERY & GRAPHICS FEATURE TIERS ====================

/**
 * Computes smoothly damped camera roll (radians) during temporary bird-peck dizziness.
 * Guaranteed to decay cleanly back to exact 0 once dizziness ends or camera mode changes
 * so camera tilt can never get stuck when returning to normal gameplay.
 */
export function stepCameraDizzyRoll(params: {
  currentRoll: number;
  dizzyTimer: number;
  dizzyTime: number;
  active: boolean;
  dt: number;
}): number {
  const dt = Math.max(0, Math.min(0.1, params.dt));
  const dizzyRatio =
    params.active && params.dizzyTimer > 0.001
      ? Math.min(1, params.dizzyTimer / CIVILIAN_PECK_DIZZY_SEC)
      : 0;

  const targetRoll =
    dizzyRatio > 0.001 ? Math.sin(params.dizzyTime * 4.6) * 0.095 * dizzyRatio : 0;

  const dampSpeed = targetRoll === 0 ? 14 : 11;
  const next =
    params.currentRoll + (targetRoll - params.currentRoll) * (1 - Math.exp(-dampSpeed * dt));

  if (targetRoll === 0 && Math.abs(next) < 0.0005) {
    return 0;
  }
  return next;
}

/**
 * Computes an exact unit-length camera upVector rolled around the camera's forward look axis.
 * When rollRad is ~0, returns exact world-up (0, 1, 0) so Babylon TargetCamera never retains
 * a stale tilted upVector after dizzy sway finishes.
 */
export function computeCameraUpVector(
  camYaw: number,
  camPitch: number,
  rollRad: number,
): Vec3 {
  if (!Number.isFinite(rollRad) || Math.abs(rollRad) < 1e-5) {
    return { x: 0, y: 1, z: 0 };
  }
  const sinY = Math.sin(camYaw);
  const cosY = Math.cos(camYaw);
  const sinP = Math.sin(camPitch);
  const cosP = Math.cos(camPitch);

  // Orthonormal camera-up and camera-right orthogonal to forward = (sinY*cosP, -sinP, cosY*cosP)
  const upX = sinY * sinP;
  const upY = cosP;
  const upZ = cosY * sinP;

  const rightX = cosY;
  const rightZ = -sinY;

  const cosR = Math.cos(rollRad);
  const sinR = Math.sin(rollRad);

  const rx = upX * cosR + rightX * sinR;
  const ry = upY * cosR;
  const rz = upZ * cosR + rightZ * sinR;
  const len = Math.hypot(rx, ry, rz) || 1;
  return { x: rx / len, y: ry / len, z: rz / len };
}

export type PolyTier = 'lowpoly' | 'medpoly' | 'highpoly';

export interface GraphicsFeatureFlags {
  polyTier: PolyTier;
  flatShaded: boolean;
  /** Always 1.0 across all quality levels so Low/Medium never blur via hidden resolution downscaling */
  qualityResolutionMult: number;
  usePbr: boolean;
  usePostPipeline: boolean;
  fxaaEnabled: boolean;
  planarReflections: boolean;
  mirrorResolution: number;
  mirrorRefreshRate: number;
  emissiveBloom: boolean;
  volumetricFog: boolean;
  volumetricShaftCount: number;
  colorGrading: boolean;
  rainDropCount: number;
  rainSplashCount: number;
  pigeonHiSeg: number;
  pigeonMidSeg: number;
  pigeonLowSeg: number;
  pigeonPrimaryFeathers: number;
  pigeonTailFeathers: number;
  pigeonSecondaryCoverts: number;
  propTessellation: number;
}

export function getGraphicsFeatureFlags(
  quality: 'low' | 'medium' | 'high',
  isMobile: boolean,
  isSoftwareGl: boolean,
): GraphicsFeatureFlags {
  if (quality === 'low') {
    return {
      polyTier: 'lowpoly',
      flatShaded: true,
      qualityResolutionMult: 1.0,
      usePbr: false,
      usePostPipeline: false,
      fxaaEnabled: false,
      planarReflections: false,
      mirrorResolution: 128,
      mirrorRefreshRate: 3,
      emissiveBloom: false,
      volumetricFog: false,
      volumetricShaftCount: 0,
      colorGrading: false,
      rainDropCount: 120,
      rainSplashCount: 10,
      pigeonHiSeg: 5,
      pigeonMidSeg: 4,
      pigeonLowSeg: 4,
      pigeonPrimaryFeathers: 3,
      pigeonTailFeathers: 3,
      pigeonSecondaryCoverts: 0,
      propTessellation: 5,
    };
  }
  if (quality === 'medium') {
    return {
      polyTier: 'medpoly',
      flatShaded: true,
      qualityResolutionMult: 1.0,
      usePbr: false,
      usePostPipeline: false,
      fxaaEnabled: false,
      planarReflections: false,
      mirrorResolution: 256,
      mirrorRefreshRate: 2,
      emissiveBloom: false,
      volumetricFog: false,
      volumetricShaftCount: 0,
      colorGrading: true,
      rainDropCount: 220,
      rainSplashCount: 18,
      pigeonHiSeg: 7,
      pigeonMidSeg: 5,
      pigeonLowSeg: 5,
      pigeonPrimaryFeathers: 4,
      pigeonTailFeathers: 3,
      pigeonSecondaryCoverts: 1,
      propTessellation: 6,
    };
  }
  return {
    polyTier: 'highpoly',
    flatShaded: false,
    qualityResolutionMult: 1.0,
    usePbr: true,
    usePostPipeline: true,
    fxaaEnabled: isMobile || isSoftwareGl,
    planarReflections: true,
    mirrorResolution: isMobile || isSoftwareGl ? 256 : 512,
    mirrorRefreshRate: isMobile || isSoftwareGl ? 2 : 1,
    emissiveBloom: true,
    volumetricFog: true,
    volumetricShaftCount: isMobile || isSoftwareGl ? 7 : 10,
    colorGrading: true,
    rainDropCount: isSoftwareGl ? 240 : isMobile ? 280 : 420,
    rainSplashCount: isMobile || isSoftwareGl ? 24 : 36,
    pigeonHiSeg: 18,
    pigeonMidSeg: 14,
    pigeonLowSeg: 10,
    pigeonPrimaryFeathers: 6,
    pigeonTailFeathers: 5,
    pigeonSecondaryCoverts: 3,
    propTessellation: 12,
  };
}



