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
