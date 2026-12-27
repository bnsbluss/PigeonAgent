import type { AabbObstacle, MapId, OuterBuilding, Vec2, WireSegment } from './types';

export interface MapDefinition {
  id: MapId;
  name: string;
  subtitle: string;
  badge: string;
  accentHex: string;
  previewGradient: string;
  roofHalfW: number;
  roofHalfD: number;
  playerSpawn: Vec2;
  // Atmosphere & lighting
  skyColor: [number, number, number];
  fogColor: [number, number, number];
  fogStart: number;
  fogEnd: number;
  sunDir: [number, number, number];
  sunColor: [number, number, number];
  sunIntensity: number;
  hemiSky: [number, number, number];
  hemiGround: [number, number, number];
  hemiIntensity: number;
  // Palette overrides for unique visual identity per map
  roofTintHex: string;
  parapetTintHex: string;
  penthouseTintHex: string;
  crateHex: string;
  facadePalettes: Array<[string, string]>; // [wallHex, windowHex]
  // PBR wetness, volumetric fog, emissive bloom, weather & cinematic color grading
  wetness: number; // 0..1 surface reflection / puddle intensity
  rainIntensity: number; // 0 = dry, >0 = active map rainfall (0.35..1.0)
  fogDensity: number; // Exponential2 volumetric haze density
  bloomWeight: number;
  bloomThreshold: number;
  volumetricLightColor: [number, number, number];
  volumetricLightAlpha: number;
  beaconColorHex: string;
  colorGrading: {
    exposure: number;
    contrast: number;
    vignetteWeight: number;
    globalHue: number;
    globalDensity: number;
    globalSaturation: number;
    highlightsHue: number;
    highlightsDensity: number;
    shadowsHue: number;
    shadowsDensity: number;
  };
  obstacles: AabbObstacle[];
  poles: Array<{ x: number; z: number; height: number }>;
  wires: WireSegment[];
  outerBuildings: OuterBuilding[];
  crumbSeeds: Array<[number, number]>;
}

export const MAP_ORDER: MapId[] = [
  'downtown',
  'sunset_dock',
  'neon_district',
  'industrial_mill',
  'garden_terrace',
];

export const MAPS: Record<MapId, MapDefinition> = {
  downtown: {
    id: 'downtown',
    name: 'Downtown Rooftop',
    subtitle: 'Atap beton klasik pusat kota dengan kabel listrik & menara sekeliling',
    badge: 'CLASSIC',
    accentHex: '#60a5fa',
    previewGradient: 'linear-gradient(135deg, #4b6d8e 0%, #86a5c2 55%, #b7bcc2 100%)',
    roofHalfW: 24,
    roofHalfD: 20,
    playerSpawn: { x: 0, z: -13.5 },
    skyColor: [0.66, 0.77, 0.87],
    fogColor: [0.75, 0.82, 0.89],
    fogStart: 65,
    fogEnd: 185,
    sunDir: [-0.55, -0.82, 0.48],
    sunColor: [1.0, 0.96, 0.89],
    sunIntensity: 1.05,
    hemiSky: [0.92, 0.96, 1.0],
    hemiGround: [0.45, 0.47, 0.52],
    hemiIntensity: 0.78,
    roofTintHex: '#d5d9df',
    parapetTintHex: '#ffffff',
    penthouseTintHex: '#ffffff',
    crateHex: '#a37b52',
    facadePalettes: [
      ['#b8b2aa', '#4a5562'],
      ['#c4a68f', '#484f58'],
      ['#9ea9b6', '#3d4957'],
      ['#c8c4bc', '#535d67'],
    ],
    wetness: 0.36,
    rainIntensity: 0,
    fogDensity: 0.0048,
    bloomWeight: 0.28,
    bloomThreshold: 0.78,
    volumetricLightColor: [1.0, 0.96, 0.84],
    volumetricLightAlpha: 0.14,
    beaconColorHex: '#ef4444',
    colorGrading: {
      exposure: 1.06,
      contrast: 1.12,
      vignetteWeight: 1.35,
      globalHue: 210,
      globalDensity: 4,
      globalSaturation: 6,
      highlightsHue: 42,
      highlightsDensity: 12,
      shadowsHue: 215,
      shadowsDensity: 10,
    },
    obstacles: [
      { id: 'penthouse', kind: 'penthouse', minX: -15.5, maxX: -9.5, minZ: -2.0, maxZ: 5.5, height: 4.2 },
      { id: 'hvac_center_north', kind: 'hvac_large', minX: -1.8, maxX: 2.2, minZ: 5.2, maxZ: 7.4, height: 1.85 },
      { id: 'hvac_west_south', kind: 'hvac_tall', minX: -5.4, maxX: -3.6, minZ: -5.2, maxZ: -3.4, height: 1.75 },
      { id: 'hvac_east_mid', kind: 'hvac_large', minX: 8.4, maxX: 11.8, minZ: -2.4, maxZ: -0.2, height: 1.65 },
      { id: 'hvac_east_north', kind: 'hvac_tall', minX: 11.5, maxX: 13.3, minZ: 8.6, maxZ: 10.4, height: 1.7 },
      { id: 'hvac_south_mid', kind: 'hvac_large', minX: 3.4, maxX: 6.4, minZ: -11.4, maxZ: -9.4, height: 1.5 },
      { id: 'hvac_far_west', kind: 'hvac_tall', minX: -17.8, maxX: -16.0, minZ: -10.8, maxZ: -9.0, height: 1.6 },
      { id: 'crate_nw', kind: 'crate', minX: -7.6, maxX: -6.3, minZ: 10.4, maxZ: 11.7, height: 1.05 },
      { id: 'crate_ne', kind: 'crate', minX: 16.4, maxX: 17.7, minZ: 2.8, maxZ: 4.1, height: 1.0 },
      { id: 'crate_se', kind: 'crate', minX: 14.2, maxX: 15.6, minZ: -11.2, maxZ: -9.8, height: 1.05 },
      { id: 'crate_sw', kind: 'crate', minX: -11.6, maxX: -10.3, minZ: -13.0, maxZ: -11.7, height: 0.95 },
    ],
    poles: [
      { x: -19.5, z: 14.5, height: 6.2 },
      { x: 19.5, z: 11.5, height: 6.2 },
      { x: 19.5, z: -13.5, height: 6.2 },
      { x: -19.5, z: -13.5, height: 6.2 },
    ],
    wires: [
      { id: 'w1', ax: -19.5, ay: 5.8, az: 14.5, bx: 19.5, by: 5.8, bz: 11.5, sag: 1.15 },
      { id: 'w2', ax: 19.5, ay: 5.8, az: 11.5, bx: 19.5, by: 5.8, bz: -13.5, sag: 0.85 },
      { id: 'w3', ax: -12.5, ay: 4.3, az: 1.8, bx: 19.5, by: 5.6, bz: 11.5, sag: 0.95 },
      { id: 'w4', ax: -19.5, ay: 5.7, az: -13.5, bx: 19.5, by: 5.7, bz: -13.5, sag: 1.1 },
      { id: 'w5', ax: -19.5, ay: 5.7, az: 14.5, bx: -19.5, by: 5.7, bz: -13.5, sag: 0.9 },
    ],
    outerBuildings: [
      // Close perchable rooftop buildings just outside the main roof!
      { id: 'ob_n_left', x: -16, z: 33, width: 17, depth: 15, topY: 4.8, baseY: -22, matIdx: 0, perchable: true },
      { id: 'ob_n_right', x: 14, z: 34, width: 19, depth: 15, topY: 6.2, baseY: -22, matIdx: 1, perchable: true },
      { id: 'ob_east_mid', x: 37, z: 2, width: 15, depth: 20, topY: 3.6, baseY: -22, matIdx: 3, perchable: true },
      { id: 'ob_west_mid', x: -37, z: -2, width: 15, depth: 18, topY: 5.4, baseY: -22, matIdx: 2, perchable: true },
      { id: 'ob_south_east', x: 15, z: -33, width: 18, depth: 14, topY: 4.0, baseY: -22, matIdx: 1, perchable: true },
      { id: 'ob_south_west', x: -16, z: -33, width: 17, depth: 14, topY: 3.2, baseY: -22, matIdx: 0, perchable: true },
      // Far skyline backdrop towers
      { id: 'sky_n1', x: -38, z: 52, width: 18, depth: 16, topY: 16, baseY: -22, matIdx: 2, perchable: true },
      { id: 'sky_n2', x: 0, z: 62, width: 24, depth: 20, topY: 26, baseY: -22, matIdx: 3, perchable: true },
      { id: 'sky_n3', x: 38, z: 50, width: 18, depth: 16, topY: 20, baseY: -22, matIdx: 0, perchable: true },
      { id: 'sky_e1', x: 60, z: 16, width: 20, depth: 22, topY: 24, baseY: -22, matIdx: 1, perchable: true },
      { id: 'sky_w1', x: -60, z: 14, width: 20, depth: 22, topY: 22, baseY: -22, matIdx: 0, perchable: true },
    ],
    crumbSeeds: [
      [-2.5, -8.5], [1.8, -7.2], [5.6, -4.4], [-6.2, -1.2], [2.4, 1.6],
      [-1.4, 10.5], [7.2, 7.6], [14.2, -4.8], [-15.2, 10.8], [10.2, -13.2],
      [-8.4, -10.4], [0.5, -2.5], [-3.2, 2.8], [15.8, 11.4], [-1.2, -11.4],
    ],
  },

  sunset_dock: {
    id: 'sunset_dock',
    name: 'Sunset Harbor Loft',
    subtitle: 'Gudang pelabuhan senja penuh kontainer, kabel derek & menara dermaga',
    badge: 'SUNSET',
    accentHex: '#f59e0b',
    previewGradient: 'linear-gradient(135deg, #7c3aed 0%, #ea580c 52%, #fbbf24 100%)',
    roofHalfW: 25,
    roofHalfD: 20,
    playerSpawn: { x: -2.0, z: -14.0 },
    skyColor: [0.88, 0.56, 0.38],
    fogColor: [0.85, 0.61, 0.46],
    fogStart: 62,
    fogEnd: 175,
    sunDir: [0.68, -0.42, 0.58],
    sunColor: [1.0, 0.78, 0.52],
    sunIntensity: 1.15,
    hemiSky: [1.0, 0.76, 0.6],
    hemiGround: [0.42, 0.32, 0.28],
    hemiIntensity: 0.72,
    roofTintHex: '#c8b6a6',
    parapetTintHex: '#d6a488',
    penthouseTintHex: '#d9c6b4',
    crateHex: '#b45309',
    facadePalettes: [
      ['#9a6f5a', '#2b3242'],
      ['#b8886a', '#353e4e'],
      ['#7b6c68', '#2a3340'],
      ['#c29d7a', '#3a4252'],
    ],
    wetness: 0.58,
    rainIntensity: 0.4,
    fogDensity: 0.0062,
    bloomWeight: 0.4,
    bloomThreshold: 0.7,
    volumetricLightColor: [1.0, 0.7, 0.36],
    volumetricLightAlpha: 0.2,
    beaconColorHex: '#fb923c',
    colorGrading: {
      exposure: 1.08,
      contrast: 1.16,
      vignetteWeight: 1.55,
      globalHue: 28,
      globalDensity: 12,
      globalSaturation: 14,
      highlightsHue: 34,
      highlightsDensity: 24,
      shadowsHue: 238,
      shadowsDensity: 16,
    },
    obstacles: [
      { id: 'harbor_office', kind: 'penthouse', minX: 9.0, maxX: 15.8, minZ: 1.0, maxZ: 7.5, height: 4.0 },
      { id: 'container_west', kind: 'hvac_large', minX: -14.0, maxX: -7.5, minZ: 3.5, maxZ: 6.4, height: 2.3 },
      { id: 'container_mid', kind: 'hvac_large', minX: -3.5, maxX: 3.0, minZ: -2.2, maxZ: 0.6, height: 2.1 },
      { id: 'vent_nw', kind: 'hvac_tall', minX: -15.5, maxX: -13.4, minZ: 10.5, maxZ: 12.6, height: 2.0 },
      { id: 'vent_se', kind: 'hvac_tall', minX: 11.2, maxX: 13.4, minZ: -10.8, maxZ: -8.6, height: 1.9 },
      { id: 'crate_stack_1', kind: 'crate', minX: -9.8, maxX: -8.2, minZ: -8.8, maxZ: -7.2, height: 1.35 },
      { id: 'crate_stack_2', kind: 'crate', minX: 4.2, maxX: 5.8, minZ: -10.2, maxZ: -8.6, height: 1.2 },
      { id: 'crate_stack_3', kind: 'crate', minX: -1.6, maxX: 0.1, minZ: 10.6, maxZ: 12.2, height: 1.25 },
      { id: 'crate_stack_4', kind: 'crate', minX: 17.5, maxX: 19.2, minZ: -3.2, maxZ: -1.6, height: 1.15 },
      { id: 'crate_stack_5', kind: 'crate', minX: -18.5, maxX: -16.8, minZ: -1.8, maxZ: -0.2, height: 1.2 },
    ],
    poles: [
      { x: -20.5, z: 14.0, height: 6.4 },
      { x: 20.5, z: 14.0, height: 6.4 },
      { x: -20.5, z: -13.5, height: 6.4 },
      { x: 20.5, z: -13.5, height: 6.4 },
    ],
    wires: [
      { id: 'sw1', ax: -20.5, ay: 6.0, az: 14.0, bx: 20.5, by: 6.0, bz: -13.5, sag: 1.35 },
      { id: 'sw2', ax: -20.5, ay: 6.0, az: -13.5, bx: 20.5, by: 6.0, bz: 14.0, sag: 1.35 },
      { id: 'sw3', ax: -20.5, ay: 5.9, az: 14.0, bx: 20.5, by: 5.9, bz: 14.0, sag: 1.0 },
      { id: 'sw4', ax: 12.4, ay: 4.2, az: 4.2, bx: -20.5, by: 5.8, bz: -13.5, sag: 0.9 },
    ],
    outerBuildings: [
      { id: 'hb_n1', x: -14, z: 33, width: 20, depth: 14, topY: 4.5, baseY: -22, matIdx: 0, perchable: true },
      { id: 'hb_n2', x: 16, z: 33, width: 18, depth: 15, topY: 7.0, baseY: -22, matIdx: 1, perchable: true },
      { id: 'hb_e1', x: 38, z: -2, width: 14, depth: 22, topY: 4.2, baseY: -22, matIdx: 2, perchable: true },
      { id: 'hb_w1', x: -38, z: 4, width: 15, depth: 20, topY: 5.8, baseY: -22, matIdx: 3, perchable: true },
      { id: 'hb_s1', x: 0, z: -34, width: 24, depth: 14, topY: 3.5, baseY: -22, matIdx: 1, perchable: true },
      { id: 'hb_far1', x: -36, z: 54, width: 20, depth: 18, topY: 18, baseY: -22, matIdx: 2, perchable: true },
      { id: 'hb_far2', x: 34, z: 54, width: 22, depth: 18, topY: 22, baseY: -22, matIdx: 0, perchable: true },
    ],
    crumbSeeds: [
      [-6.5, -11.5], [0.5, -9.8], [7.8, -6.2], [-10.5, -2.5], [4.5, 4.5],
      [-5.2, 11.4], [14.8, 12.2], [16.5, -12.4], [-17.4, -10.5], [1.2, 6.2],
      [-1.5, -6.2], [8.5, -12.5], [-14.2, 0.5],
    ],
  },

  neon_district: {
    id: 'neon_district',
    name: 'Neon Skyline Plaza',
    subtitle: 'Dek malam pencakar langit dengan dua menara lift & jendela bercahaya',
    badge: 'TWILIGHT',
    accentHex: '#38bdf8',
    previewGradient: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 58%, #0284c7 100%)',
    roofHalfW: 24,
    roofHalfD: 21,
    playerSpawn: { x: 0, z: -15.0 },
    skyColor: [0.16, 0.24, 0.42],
    fogColor: [0.19, 0.27, 0.44],
    fogStart: 58,
    fogEnd: 175,
    sunDir: [-0.4, -0.88, -0.35],
    sunColor: [0.76, 0.88, 1.0],
    sunIntensity: 0.96,
    hemiSky: [0.55, 0.72, 0.98],
    hemiGround: [0.22, 0.27, 0.38],
    hemiIntensity: 0.85,
    roofTintHex: '#8d9bb0',
    parapetTintHex: '#64748b',
    penthouseTintHex: '#9fb4ce',
    crateHex: '#475569',
    facadePalettes: [
      ['#2d3c54', '#7dd3fc'],
      ['#253248', '#fcd34d'],
      ['#334155', '#38bdf8'],
      ['#1e293b', '#f9a8d4'],
    ],
    wetness: 0.92,
    rainIntensity: 0.88,
    fogDensity: 0.0074,
    bloomWeight: 0.56,
    bloomThreshold: 0.58,
    volumetricLightColor: [0.24, 0.78, 1.0],
    volumetricLightAlpha: 0.22,
    beaconColorHex: '#38bdf8',
    colorGrading: {
      exposure: 1.14,
      contrast: 1.2,
      vignetteWeight: 1.85,
      globalHue: 218,
      globalDensity: 14,
      globalSaturation: 18,
      highlightsHue: 194,
      highlightsDensity: 22,
      shadowsHue: 248,
      shadowsDensity: 24,
    },
    obstacles: [
      { id: 'twin_west', kind: 'penthouse', minX: -14.5, maxX: -9.5, minZ: 2.0, maxZ: 7.5, height: 4.5 },
      { id: 'twin_east', kind: 'penthouse', minX: 9.5, maxX: 14.5, minZ: 2.0, maxZ: 7.5, height: 4.5 },
      { id: 'plaza_core', kind: 'hvac_large', minX: -2.4, maxX: 2.4, minZ: -2.4, maxZ: 2.4, height: 1.75 },
      { id: 'chiller_sw', kind: 'hvac_tall', minX: -12.2, maxX: -10.2, minZ: -9.5, maxZ: -7.5, height: 2.1 },
      { id: 'chiller_se', kind: 'hvac_tall', minX: 10.2, maxX: 12.2, minZ: -9.5, maxZ: -7.5, height: 2.1 },
      { id: 'chiller_n', kind: 'hvac_large', minX: -3.2, maxX: 3.2, minZ: 11.4, maxZ: 13.6, height: 1.8 },
      { id: 'crate_w', kind: 'crate', minX: -18.0, maxX: -16.4, minZ: -1.2, maxZ: 0.4, height: 1.1 },
      { id: 'crate_e', kind: 'crate', minX: 16.4, maxX: 18.0, minZ: -1.2, maxZ: 0.4, height: 1.1 },
      { id: 'crate_s1', kind: 'crate', minX: -5.8, maxX: -4.4, minZ: -11.5, maxZ: -10.1, height: 1.0 },
      { id: 'crate_s2', kind: 'crate', minX: 4.4, maxX: 5.8, minZ: -11.5, maxZ: -10.1, height: 1.0 },
    ],
    poles: [
      { x: -19.5, z: 15.5, height: 6.5 },
      { x: 19.5, z: 15.5, height: 6.5 },
      { x: -19.5, z: -15.5, height: 6.5 },
      { x: 19.5, z: -15.5, height: 6.5 },
    ],
    wires: [
      { id: 'nw1', ax: -12.0, ay: 4.7, az: 4.7, bx: 12.0, by: 4.7, bz: 4.7, sag: 0.75 },
      { id: 'nw2', ax: -19.5, ay: 6.2, az: 15.5, bx: 19.5, by: 6.2, bz: 15.5, sag: 1.1 },
      { id: 'nw3', ax: -19.5, ay: 6.1, az: -15.5, bx: -12.0, by: 4.7, bz: 4.7, sag: 0.85 },
      { id: 'nw4', ax: 19.5, ay: 6.1, az: -15.5, bx: 12.0, by: 4.7, bz: 4.7, sag: 0.85 },
      { id: 'nw5', ax: -19.5, ay: 6.1, az: -15.5, bx: 19.5, by: 6.1, bz: -15.5, sag: 1.15 },
    ],
    outerBuildings: [
      { id: 'nb_n1', x: -15, z: 35, width: 16, depth: 16, topY: 6.8, baseY: -22, matIdx: 0, perchable: true },
      { id: 'nb_n2', x: 15, z: 35, width: 16, depth: 16, topY: 5.2, baseY: -22, matIdx: 1, perchable: true },
      { id: 'nb_e1', x: 37, z: 4, width: 15, depth: 20, topY: 6.0, baseY: -22, matIdx: 2, perchable: true },
      { id: 'nb_w1', x: -37, z: 4, width: 15, depth: 20, topY: 4.4, baseY: -22, matIdx: 3, perchable: true },
      { id: 'nb_s1', x: -14, z: -35, width: 16, depth: 14, topY: 3.8, baseY: -22, matIdx: 1, perchable: true },
      { id: 'nb_s2', x: 14, z: -35, width: 16, depth: 14, topY: 5.0, baseY: -22, matIdx: 2, perchable: true },
      { id: 'nb_sky', x: 0, z: 60, width: 24, depth: 22, topY: 28, baseY: -22, matIdx: 0, perchable: true },
    ],
    crumbSeeds: [
      [0, -9.0], [-6.5, -5.5], [6.5, -5.5], [-16.0, 9.5], [16.0, 9.5],
      [0, 6.5], [-6.0, 14.5], [6.0, 14.5], [-15.5, -13.5], [15.5, -13.5],
      [0, -11.5], [-5.2, 2.2], [5.2, 2.2],
    ],
  },

  industrial_mill: {
    id: 'industrial_mill',
    name: 'Industrial Boiler Deck',
    subtitle: 'Atap pabrik besi berkabut dengan jaringan kabel tegangan tinggi padat',
    badge: 'INDUSTRIAL',
    accentHex: '#94a3b8',
    previewGradient: 'linear-gradient(135deg, #334155 0%, #64748b 55%, #94a3b8 100%)',
    roofHalfW: 25,
    roofHalfD: 21,
    playerSpawn: { x: 12.0, z: -14.5 },
    skyColor: [0.56, 0.62, 0.68],
    fogColor: [0.62, 0.67, 0.72],
    fogStart: 50,
    fogEnd: 160,
    sunDir: [-0.35, -0.9, 0.35],
    sunColor: [0.92, 0.94, 0.96],
    sunIntensity: 0.92,
    hemiSky: [0.82, 0.86, 0.9],
    hemiGround: [0.36, 0.38, 0.4],
    hemiIntensity: 0.82,
    roofTintHex: '#aeb6be',
    parapetTintHex: '#9ca3af',
    penthouseTintHex: '#b6bec6',
    crateHex: '#78716c',
    facadePalettes: [
      ['#6b7280', '#1f2937'],
      ['#78716c', '#292524'],
      ['#64748b', '#1e293b'],
      ['#857f7a', '#374151'],
    ],
    wetness: 0.84,
    rainIntensity: 1.0,
    fogDensity: 0.0088,
    bloomWeight: 0.38,
    bloomThreshold: 0.68,
    volumetricLightColor: [0.74, 0.84, 0.92],
    volumetricLightAlpha: 0.19,
    beaconColorHex: '#f59e0b',
    colorGrading: {
      exposure: 1.03,
      contrast: 1.18,
      vignetteWeight: 1.75,
      globalHue: 204,
      globalDensity: 10,
      globalSaturation: -12,
      highlightsHue: 40,
      highlightsDensity: 10,
      shadowsHue: 208,
      shadowsDensity: 20,
    },
    obstacles: [
      { id: 'boiler_house', kind: 'penthouse', minX: -4.5, maxX: 4.5, minZ: 1.5, maxZ: 7.0, height: 4.4 },
      { id: 'silo_w1', kind: 'hvac_tall', minX: -14.8, maxX: -11.8, minZ: 6.2, maxZ: 9.2, height: 2.8 },
      { id: 'silo_w2', kind: 'hvac_tall', minX: -14.8, maxX: -11.8, minZ: -6.2, maxZ: -3.2, height: 2.8 },
      { id: 'silo_e1', kind: 'hvac_tall', minX: 11.8, maxX: 14.8, minZ: 6.2, maxZ: 9.2, height: 2.6 },
      { id: 'duct_south', kind: 'hvac_large', minX: -8.0, maxX: -1.5, minZ: -10.8, maxZ: -8.4, height: 1.75 },
      { id: 'duct_east', kind: 'hvac_large', minX: 10.5, maxX: 15.2, minZ: -4.6, maxZ: -2.2, height: 1.85 },
      { id: 'duct_north', kind: 'hvac_large', minX: -6.0, maxX: 6.0, minZ: 12.2, maxZ: 14.2, height: 1.6 },
      { id: 'crate_m1', kind: 'crate', minX: 3.5, maxX: 5.2, minZ: -9.8, maxZ: -8.1, height: 1.15 },
      { id: 'crate_m2', kind: 'crate', minX: -18.5, maxX: -16.8, minZ: 0.2, maxZ: 1.9, height: 1.1 },
      { id: 'crate_m3', kind: 'crate', minX: 17.6, maxX: 19.2, minZ: 1.8, maxZ: 3.4, height: 1.1 },
    ],
    poles: [
      { x: -20.5, z: 15.0, height: 6.4 },
      { x: 0.0, z: 15.0, height: 6.6 },
      { x: 20.5, z: 15.0, height: 6.4 },
      { x: -20.5, z: -15.0, height: 6.4 },
      { x: 20.5, z: -15.0, height: 6.4 },
    ],
    wires: [
      { id: 'iw1', ax: -20.5, ay: 6.0, az: 15.0, bx: 0, by: 6.2, bz: 15.0, sag: 0.7 },
      { id: 'iw2', ax: 0, ay: 6.2, az: 15.0, bx: 20.5, by: 6.0, bz: 15.0, sag: 0.7 },
      { id: 'iw3', ax: -20.5, ay: 6.0, az: -15.0, bx: 0, by: 4.6, bz: 4.2, sag: 0.9 },
      { id: 'iw4', ax: 20.5, ay: 6.0, az: -15.0, bx: 0, by: 4.6, bz: 4.2, sag: 0.9 },
      { id: 'iw5', ax: -20.5, ay: 5.8, az: 15.0, bx: -20.5, by: 5.8, bz: -15.0, sag: 1.0 },
      { id: 'iw6', ax: 20.5, ay: 5.8, az: 15.0, bx: 20.5, by: 5.8, bz: -15.0, sag: 1.0 },
    ],
    outerBuildings: [
      { id: 'ib_n1', x: -16, z: 35, width: 18, depth: 15, topY: 5.0, baseY: -22, matIdx: 0, perchable: true },
      { id: 'ib_n2', x: 16, z: 35, width: 18, depth: 15, topY: 6.4, baseY: -22, matIdx: 1, perchable: true },
      { id: 'ib_e1', x: 39, z: 0, width: 16, depth: 24, topY: 4.6, baseY: -22, matIdx: 2, perchable: true },
      { id: 'ib_w1', x: -39, z: 0, width: 16, depth: 24, topY: 5.5, baseY: -22, matIdx: 3, perchable: true },
      { id: 'ib_s1', x: 0, z: -35, width: 22, depth: 15, topY: 4.2, baseY: -22, matIdx: 0, perchable: true },
      { id: 'ib_far1', x: -45, z: 54, width: 20, depth: 18, topY: 20, baseY: -22, matIdx: 1, perchable: true },
      { id: 'ib_far2', x: 45, z: 54, width: 20, depth: 18, topY: 22, baseY: -22, matIdx: 2, perchable: true },
    ],
    crumbSeeds: [
      [7.2, -12.2], [-4.5, -13.5], [-16.2, -10.5], [-7.5, -2.5], [7.5, -0.5],
      [-9.0, 10.5], [8.5, 11.5], [17.0, -9.5], [-17.5, 12.2], [0, -4.2],
      [15.5, 12.5], [-2.0, 16.5],
    ],
  },

  garden_terrace: {
    id: 'garden_terrace',
    name: 'Sky Garden Terrace',
    subtitle: 'Teras taman atap cerah pagi hari dengan paviliun & gedung putih bertingkat',
    badge: 'MORNING',
    accentHex: '#34d399',
    previewGradient: 'linear-gradient(135deg, #0284c7 0%, #38bdf8 52%, #6ee7b7 100%)',
    roofHalfW: 24,
    roofHalfD: 20,
    playerSpawn: { x: 0, z: -14.0 },
    skyColor: [0.55, 0.81, 0.96],
    fogColor: [0.72, 0.87, 0.96],
    fogStart: 70,
    fogEnd: 195,
    sunDir: [-0.62, -0.74, -0.32],
    sunColor: [1.0, 0.99, 0.93],
    sunIntensity: 1.12,
    hemiSky: [0.94, 0.98, 1.0],
    hemiGround: [0.46, 0.56, 0.48],
    hemiIntensity: 0.86,
    roofTintHex: '#e6e2d3',
    parapetTintHex: '#f1ede1',
    penthouseTintHex: '#f3efe6',
    crateHex: '#4d7c0f',
    facadePalettes: [
      ['#e7e5e4', '#38bdf8'],
      ['#f5f5f4', '#0284c7'],
      ['#d6d3d1', '#0ea5e9'],
      ['#e2e8f0', '#475569'],
    ],
    wetness: 0.3,
    rainIntensity: 0,
    fogDensity: 0.0042,
    bloomWeight: 0.3,
    bloomThreshold: 0.78,
    volumetricLightColor: [1.0, 0.98, 0.86],
    volumetricLightAlpha: 0.15,
    beaconColorHex: '#34d399',
    colorGrading: {
      exposure: 1.05,
      contrast: 1.1,
      vignetteWeight: 1.2,
      globalHue: 162,
      globalDensity: 6,
      globalSaturation: 10,
      highlightsHue: 52,
      highlightsDensity: 14,
      shadowsHue: 196,
      shadowsDensity: 8,
    },
    obstacles: [
      { id: 'pavilion_n', kind: 'penthouse', minX: -4.2, maxX: 4.2, minZ: 6.5, maxZ: 12.0, height: 3.8 },
      { id: 'planter_w1', kind: 'crate', minX: -13.5, maxX: -7.5, minZ: 1.5, maxZ: 3.6, height: 1.25 },
      { id: 'planter_e1', kind: 'crate', minX: 7.5, maxX: 13.5, minZ: 1.5, maxZ: 3.6, height: 1.25 },
      { id: 'planter_w2', kind: 'crate', minX: -13.5, maxX: -7.5, minZ: -7.5, maxZ: -5.4, height: 1.25 },
      { id: 'planter_e2', kind: 'crate', minX: 7.5, maxX: 13.5, minZ: -7.5, maxZ: -5.4, height: 1.25 },
      { id: 'glass_box_w', kind: 'hvac_tall', minX: -17.5, maxX: -15.2, minZ: 8.5, maxZ: 10.8, height: 2.2 },
      { id: 'glass_box_e', kind: 'hvac_tall', minX: 15.2, maxX: 17.5, minZ: 8.5, maxZ: 10.8, height: 2.2 },
      { id: 'fountain_mid', kind: 'hvac_large', minX: -2.2, maxX: 2.2, minZ: -4.5, maxZ: -1.5, height: 1.35 },
      { id: 'planter_sw', kind: 'crate', minX: -16.8, maxX: -14.8, minZ: -13.0, maxZ: -11.0, height: 1.05 },
      { id: 'planter_se', kind: 'crate', minX: 14.8, maxX: 16.8, minZ: -13.0, maxZ: -11.0, height: 1.05 },
    ],
    poles: [
      { x: -19.0, z: 14.0, height: 6.0 },
      { x: 19.0, z: 14.0, height: 6.0 },
      { x: -19.0, z: -13.5, height: 6.0 },
      { x: 19.0, z: -13.5, height: 6.0 },
    ],
    wires: [
      { id: 'gw1', ax: -19.0, ay: 5.6, az: 14.0, bx: 19.0, by: 5.6, bz: 14.0, sag: 1.0 },
      { id: 'gw2', ax: -19.0, ay: 5.6, az: -13.5, bx: 19.0, by: 5.6, bz: -13.5, sag: 1.05 },
      { id: 'gw3', ax: -19.0, ay: 5.6, az: 14.0, bx: 0, by: 4.1, bz: 9.2, sag: 0.65 },
      { id: 'gw4', ax: 19.0, ay: 5.6, az: 14.0, bx: 0, by: 4.1, bz: 9.2, sag: 0.65 },
      { id: 'gw5', ax: -19.0, ay: 5.5, az: 14.0, bx: -19.0, by: 5.5, bz: -13.5, sag: 0.9 },
      { id: 'gw6', ax: 19.0, ay: 5.5, az: 14.0, bx: 19.0, by: 5.5, bz: -13.5, sag: 0.9 },
    ],
    outerBuildings: [
      { id: 'gb_n1', x: -16, z: 33, width: 17, depth: 15, topY: 4.0, baseY: -22, matIdx: 0, perchable: true },
      { id: 'gb_n2', x: 16, z: 33, width: 17, depth: 15, topY: 5.4, baseY: -22, matIdx: 1, perchable: true },
      { id: 'gb_e1', x: 37, z: -1, width: 15, depth: 20, topY: 4.8, baseY: -22, matIdx: 2, perchable: true },
      { id: 'gb_w1', x: -37, z: -1, width: 15, depth: 20, topY: 3.4, baseY: -22, matIdx: 0, perchable: true },
      { id: 'gb_s1', x: -14, z: -33, width: 16, depth: 14, topY: 4.6, baseY: -22, matIdx: 1, perchable: true },
      { id: 'gb_s2', x: 14, z: -33, width: 16, depth: 14, topY: 3.6, baseY: -22, matIdx: 2, perchable: true },
      { id: 'gb_sky', x: 0, z: 58, width: 22, depth: 18, topY: 22, baseY: -22, matIdx: 1, perchable: true },
    ],
    crumbSeeds: [
      [0, -9.5], [-5.2, -2.5], [5.2, -2.5], [-10.5, -1.8], [10.5, -1.8],
      [-10.5, 7.5], [10.5, 7.5], [0, 3.2], [-10.2, -11.2], [10.2, -11.2],
      [-16.5, 1.0], [16.5, 1.0], [0, 15.2],
    ],
  },
};

export function getMapDefinition(mapId: MapId): MapDefinition {
  return MAPS[mapId] ?? MAPS.downtown;
}
