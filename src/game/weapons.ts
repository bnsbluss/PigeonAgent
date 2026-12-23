import type { WeaponId } from './types';

export interface WeaponSpec {
  id: WeaponId;
  label: string;
  shortLabel: string;
  keyLabel: string;
  magSize: number;
  damage: number;
  fireCooldownSec: number;
  reloadSec: number;
  range: number;
  auto: boolean;
  spreadRad: number;
  recoilKick: number;
  traumaKick: number;
  zoomFovRad: number;
  exposurePerShot: number;
  isExplosive?: boolean;
  blastRadius?: number;
}

export const WEAPON_ORDER: WeaponId[] = ['sniper', 'ak47', 'mp7', 'uzi', 'bomb'];

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  sniper: {
    id: 'sniper',
    label: 'Sniper',
    shortLabel: 'SNIPER',
    keyLabel: '1',
    magSize: 5,
    damage: 115,
    fireCooldownSec: 0.92,
    reloadSec: 1.75,
    range: 145,
    auto: false,
    spreadRad: 0.002,
    recoilKick: 1.35,
    traumaKick: 0.34,
    zoomFovRad: 0.22,
    exposurePerShot: 56,
  },
  ak47: {
    id: 'ak47',
    label: 'AK-47',
    shortLabel: 'AK-47',
    keyLabel: '2',
    magSize: 30,
    damage: 38,
    fireCooldownSec: 0.115,
    reloadSec: 1.55,
    range: 105,
    auto: true,
    spreadRad: 0.016,
    recoilKick: 0.82,
    traumaKick: 0.14,
    zoomFovRad: 0.42,
    exposurePerShot: 24,
  },
  mp7: {
    id: 'mp7',
    label: 'MP7',
    shortLabel: 'MP7',
    keyLabel: '3',
    magSize: 36,
    damage: 25,
    fireCooldownSec: 0.075,
    reloadSec: 1.25,
    range: 78,
    auto: true,
    spreadRad: 0.012,
    recoilKick: 0.56,
    traumaKick: 0.09,
    zoomFovRad: 0.46,
    exposurePerShot: 18,
  },
  uzi: {
    id: 'uzi',
    label: 'UZI',
    shortLabel: 'UZI',
    keyLabel: '4',
    magSize: 42,
    damage: 19,
    fireCooldownSec: 0.055,
    reloadSec: 1.15,
    range: 58,
    auto: true,
    spreadRad: 0.026,
    recoilKick: 0.48,
    traumaKick: 0.08,
    zoomFovRad: 0.52,
    exposurePerShot: 16,
  },
  bomb: {
    id: 'bomb',
    label: 'Bom',
    shortLabel: 'BOM',
    keyLabel: '5',
    magSize: 4,
    damage: 130,
    fireCooldownSec: 0.85,
    reloadSec: 2.6,
    range: 42,
    auto: false,
    spreadRad: 0,
    recoilKick: 0.65,
    traumaKick: 0.55,
    zoomFovRad: 0.5,
    exposurePerShot: 65,
    isExplosive: true,
    blastRadius: 6.2,
  },
};

export function isWeaponSlot(slot: string): slot is WeaponId {
  return (
    slot === 'sniper' ||
    slot === 'ak47' ||
    slot === 'mp7' ||
    slot === 'uzi' ||
    slot === 'bomb'
  );
}

export function createInitialWeaponAmmo(): Record<WeaponId, number> {
  return {
    sniper: WEAPON_SPECS.sniper.magSize,
    ak47: WEAPON_SPECS.ak47.magSize,
    mp7: WEAPON_SPECS.mp7.magSize,
    uzi: WEAPON_SPECS.uzi.magSize,
    bomb: WEAPON_SPECS.bomb.magSize,
  };
}

export function computeBombDamageAtDistance(
  distance: number,
  blastRadius: number = WEAPON_SPECS.bomb.blastRadius ?? 6.2,
  maxDamage: number = WEAPON_SPECS.bomb.damage,
): number {
  if (distance >= blastRadius) return 0;
  if (distance <= blastRadius * 0.35) return maxDamage;
  const falloff = 1 - (distance - blastRadius * 0.35) / (blastRadius * 0.65);
  return Math.max(25, Math.round(maxDamage * falloff));
}
