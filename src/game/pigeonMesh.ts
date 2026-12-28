import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import type { PigeonEmoteId } from './emotes';
import type { PolyTier } from './rules';
import {
  createPigeonNeckIridescentTexture,
  createPigeonPlumageBumpTexture,
  createPigeonPlumageTexture,
  createPigeonWingFeatherTexture,
} from './textures';
import type { AgentArchetype, WeaponId } from './types';

export interface PigeonMaterialBank {
  bodyDefault: StandardMaterial;
  bodyVariantA: StandardMaterial;
  bodyVariantB: StandardMaterial;
  breastLight: StandardMaterial;
  neckIridescent: StandardMaterial;
  neckStalker: StandardMaterial;
  wingCovert: StandardMaterial;
  wingPrimary: StandardMaterial;
  wingBarDark: StandardMaterial;
  headDark: StandardMaterial;
  beakDark: StandardMaterial;
  cereWhite: StandardMaterial;
  eyeIris: StandardMaterial;
  eyePupil: StandardMaterial;
  feetCoral: StandardMaterial;
  gunMetal: StandardMaterial;
  gunWood: StandardMaterial;
  muzzleFlash: StandardMaterial;
  glintRed: StandardMaterial;
  hitFlash: StandardMaterial;
  shadowMat: StandardMaterial;
  ghostBodyMat: StandardMaterial;
  ghostBeaconHuman: StandardMaterial;
  ghostBeaconBot: StandardMaterial;
  agentGlassesLens: StandardMaterial;
  agentGlassesFrame: StandardMaterial;
  agentMustache: StandardMaterial;
  dizzyStarMat: StandardMaterial;
}

export interface PigeonRig {
  root: TransformNode;
  bodyPivot: TransformNode;
  headPivot: TransformNode;
  agentAccessoriesNode: TransformNode;
  dizzyStarsNode: TransformNode;
  leftWingShoulder: TransformNode;
  leftWingOuter: TransformNode;
  rightWingShoulder: TransformNode;
  rightWingOuter: TransformNode;
  tailPivot: TransformNode;
  leftLegPivot: TransformNode;
  rightLegPivot: TransformNode;
  gunNode: TransformNode;
  weaponMeshes: Partial<Record<WeaponId, Mesh>>;
  muzzleFlashMesh: Mesh;
  glintMesh: Mesh;
  shadowDisc: Mesh;
  bodyMesh: Mesh;
  originalBodyMat: StandardMaterial;
  allMeshes: Mesh[];
  originalMaterials: Map<
    Mesh,
    import('@babylonjs/core').Nullable<import('@babylonjs/core').Material>
  >;
  isGhostStyle: boolean;
  dispose: () => void;
}

export function createPigeonMaterialBank(
  scene: Scene,
  shadowTexture: import('@babylonjs/core').DynamicTexture,
): PigeonMaterialBank {
  const plumageBump = createPigeonPlumageBumpTexture(scene);
  plumageBump.uScale = 2;
  plumageBump.vScale = 2;
  plumageBump.level = 0.22;

  const mkPlumage = (
    name: string,
    tex: import('@babylonjs/core').DynamicTexture,
    specHex: string,
    specPower: number,
    uScale: number = 2,
    vScale: number = 2,
    emissiveHex?: string,
  ): StandardMaterial => {
    tex.uScale = uScale;
    tex.vScale = vScale;
    const mat = new StandardMaterial(name, scene);
    mat.diffuseTexture = tex;
    mat.bumpTexture = plumageBump;
    mat.diffuseColor = Color3.White();
    mat.specularColor = Color3.FromHexString(specHex);
    mat.specularPower = specPower;
    if (emissiveHex) {
      mat.emissiveColor = Color3.FromHexString(emissiveHex);
    }
    mat.freeze();
    return mat;
  };

  const mk = (
    name: string,
    hex: string,
    specHex: string = '#2c323b',
    specPower: number = 32,
    emissiveHex?: string,
  ): StandardMaterial => {
    const mat = new StandardMaterial(name, scene);
    mat.diffuseColor = Color3.FromHexString(hex);
    mat.specularColor = Color3.FromHexString(specHex);
    mat.specularPower = specPower;
    if (emissiveHex) {
      mat.emissiveColor = Color3.FromHexString(emissiveHex);
    }
    mat.freeze();
    return mat;
  };

  const bodyTex0 = createPigeonPlumageTexture(scene, 'pigeonPlumageTex0', {
    base: '#b4bec9',
    highlight: '#dde4ec',
    shadow: '#93a0ae',
    edgeTip: '#ced7e0',
  });
  const bodyTex1 = createPigeonPlumageTexture(scene, 'pigeonPlumageTex1', {
    base: '#8d9aa9',
    highlight: '#bcc6d2',
    shadow: '#6e7c8c',
    edgeTip: '#a7b4c2',
  });
  const bodyTex2 = createPigeonPlumageTexture(scene, 'pigeonPlumageTex2', {
    base: '#b3bcc6',
    highlight: '#e3e8ee',
    shadow: '#8b97a6',
    edgeTip: '#d0d7e0',
  });
  const breastTex = createPigeonPlumageTexture(scene, 'pigeonBreastTex', {
    base: '#bcc5cf',
    highlight: '#e4eaf0',
    shadow: '#95a2b0',
    edgeTip: '#d6dee7',
  });
  const headTex = createPigeonPlumageTexture(scene, 'pigeonHeadTex', {
    base: '#687687',
    highlight: '#8b99aa',
    shadow: '#4a5665',
    edgeTip: '#7a8899',
  });
  const neckIridTex = createPigeonNeckIridescentTexture(scene, 'pigeonNeckIridTex', false);
  const neckStalkTex = createPigeonNeckIridescentTexture(scene, 'pigeonNeckStalkTex', true);
  const wingCovertTex = createPigeonWingFeatherTexture(scene, 'pigeonWingCovertTex', false);
  const wingPrimaryTex = createPigeonWingFeatherTexture(scene, 'pigeonWingPrimaryTex', true);

  const muzzleFlash = new StandardMaterial('pigeonMuzzleFlash', scene);
  muzzleFlash.diffuseColor = Color3.FromHexString('#ffd466');
  muzzleFlash.emissiveColor = Color3.FromHexString('#ff9d2e');
  muzzleFlash.disableLighting = true;
  muzzleFlash.freeze();

  const glintRed = new StandardMaterial('pigeonGlintRed', scene);
  glintRed.diffuseColor = Color3.FromHexString('#ff4d3a');
  glintRed.emissiveColor = Color3.FromHexString('#ff2d1a');
  glintRed.disableLighting = true;
  glintRed.freeze();

  const hitFlash = new StandardMaterial('pigeonHitFlash', scene);
  hitFlash.diffuseColor = Color3.FromHexString('#ffffff');
  hitFlash.emissiveColor = Color3.FromHexString('#ffd8c2');
  hitFlash.disableLighting = true;
  hitFlash.freeze();

  const shadowMat = new StandardMaterial('pigeonContactShadow', scene);
  shadowMat.diffuseTexture = shadowTexture;
  shadowMat.useAlphaFromDiffuseTexture = true;
  shadowMat.specularColor = Color3.Black();
  shadowMat.emissiveColor = Color3.Black();
  shadowMat.disableLighting = true;
  shadowMat.needDepthPrePass = false;
  shadowMat.freeze();

  const ghostBodyMat = new StandardMaterial('pigeonGhostSpectral', scene);
  ghostBodyMat.diffuseColor = Color3.FromHexString('#bae6fd');
  ghostBodyMat.emissiveColor = Color3.FromHexString('#38bdf8');
  ghostBodyMat.specularColor = Color3.FromHexString('#e0f2fe');
  ghostBodyMat.alpha = 0.44;
  ghostBodyMat.backFaceCulling = false;
  ghostBodyMat.disableLighting = true;
  ghostBodyMat.freeze();

  const ghostBeaconHuman = new StandardMaterial('ghostBeaconHuman', scene);
  ghostBeaconHuman.diffuseColor = Color3.FromHexString('#34d399');
  ghostBeaconHuman.emissiveColor = Color3.FromHexString('#10b981');
  ghostBeaconHuman.alpha = 0.88;
  ghostBeaconHuman.disableLighting = true;
  ghostBeaconHuman.freeze();

  const ghostBeaconBot = new StandardMaterial('ghostBeaconBot', scene);
  ghostBeaconBot.diffuseColor = Color3.FromHexString('#fbbf24');
  ghostBeaconBot.emissiveColor = Color3.FromHexString('#f59e0b');
  ghostBeaconBot.alpha = 0.82;
  ghostBeaconBot.disableLighting = true;
  ghostBeaconBot.freeze();

  const agentGlassesLens = new StandardMaterial('agentGlassesLens', scene);
  agentGlassesLens.diffuseColor = Color3.FromHexString('#090d14');
  agentGlassesLens.specularColor = Color3.FromHexString('#a5d8ff');
  agentGlassesLens.specularPower = 128;
  agentGlassesLens.emissiveColor = Color3.FromHexString('#050a12');
  agentGlassesLens.freeze();

  const agentGlassesFrame = new StandardMaterial('agentGlassesFrame', scene);
  agentGlassesFrame.diffuseColor = Color3.FromHexString('#222a36');
  agentGlassesFrame.specularColor = Color3.FromHexString('#e2e8f0');
  agentGlassesFrame.specularPower = 96;
  agentGlassesFrame.freeze();

  const agentMustache = new StandardMaterial('agentMustache', scene);
  agentMustache.diffuseColor = Color3.FromHexString('#1a1412');
  agentMustache.specularColor = Color3.FromHexString('#4a3c35');
  agentMustache.specularPower = 24;
  agentMustache.freeze();

  const dizzyStarMat = new StandardMaterial('pigeonDizzyStar', scene);
  dizzyStarMat.diffuseColor = Color3.FromHexString('#fef08a');
  dizzyStarMat.emissiveColor = Color3.FromHexString('#f59e0b');
  dizzyStarMat.disableLighting = true;
  dizzyStarMat.freeze();

  return {
    bodyDefault: mkPlumage('pigeonBody0', bodyTex0, '#2a313a', 18, 2, 2),
    bodyVariantA: mkPlumage('pigeonBody1', bodyTex1, '#262d36', 18, 2, 2),
    bodyVariantB: mkPlumage('pigeonBody2', bodyTex2, '#2f3740', 16, 2, 2),
    breastLight: mkPlumage('pigeonBreast', breastTex, '#283039', 14, 1.5, 1.5),
    neckIridescent: mkPlumage('pigeonNeckIrid', neckIridTex, '#5fa895', 52, 2, 1, '#0b1e1a'),
    neckStalker: mkPlumage('pigeonNeckStalk', neckStalkTex, '#6478a6', 52, 2, 1, '#0d1221'),
    wingCovert: mkPlumage('pigeonWingCovert', wingCovertTex, '#28303b', 20, 1, 1),
    wingPrimary: mkPlumage('pigeonWingPrimary', wingPrimaryTex, '#232a33', 22, 1, 1),
    wingBarDark: mk('pigeonWingBar', '#272e38', '#1a1f26', 20),
    headDark: mkPlumage('pigeonHead', headTex, '#2b3440', 22, 1.4, 1.4),
    beakDark: mk('pigeonBeak', '#282d35', '#5a6270', 64),
    cereWhite: mk('pigeonCere', '#e8ecf0', '#484f59', 26),
    eyeIris: mk('pigeonEyeIris', '#f59e26', '#ffffff', 96, '#5c3300'),
    eyePupil: mk('pigeonEyePupil', '#111317', '#88909c', 128),
    feetCoral: mk('pigeonFeet', '#dc5d48', '#4c221b', 26),
    gunMetal: mk('pigeonGunMetal', '#2b313a', '#7c8798', 64),
    gunWood: mk('pigeonGunWood', '#754a30', '#2d1c11', 24),
    muzzleFlash,
    glintRed,
    hitFlash,
    shadowMat,
    ghostBodyMat,
    ghostBeaconHuman,
    ghostBeaconBot,
    agentGlassesLens,
    agentGlassesFrame,
    agentMustache,
    dizzyStarMat,
  };
}

/**
 * Helper to merge static sibling sub-meshes attached to the same articulated joint.
 * Keeps draw calls ultra-low for smooth 60fps on low-to-mid Android GPUs
 * while preserving rich multi-material feathered plumage geometry.
 */
function mergeJointParts(
  parts: Mesh[],
  parent: TransformNode,
  name: string,
  allMeshes: Mesh[],
  flatShaded: boolean = false,
): Mesh {
  for (const p of parts) {
    p.parent = null;
    p.computeWorldMatrix(true);
  }
  const merged = Mesh.MergeMeshes(parts, true, true, undefined, false, true);
  if (merged) {
    merged.name = name;
    if (flatShaded) {
      merged.convertToFlatShadedMesh();
    }
    merged.parent = parent;
    merged.isPickable = false;
    allMeshes.push(merged);
    return merged;
  }
  for (const p of parts) {
    if (flatShaded) {
      p.convertToFlatShadedMesh();
    }
    p.parent = parent;
    p.isPickable = false;
    allMeshes.push(p);
  }
  return parts[0];
}

/**
 * Constructs a Rock Pigeon rig supporting crisp Low-Poly (low/medium graphics)
 * and smooth sculpted High-Poly (high graphics) modes.
 */
export function createPigeonRig(
  scene: Scene,
  bank: PigeonMaterialBank,
  id: string,
  options: {
    isPlayer?: boolean;
    isRemotePlayer?: boolean;
    archetype?: AgentArchetype;
    colorVariant?: number;
    mobileOptimized?: boolean;
    polyTier?: PolyTier;
  } = {},
): PigeonRig {
  const root = new TransformNode(`pigeon_${id}`, scene);
  const allMeshes: Mesh[] = [];

  const polyTier: PolyTier = options.polyTier ?? 'highpoly';
  const flatShaded = polyTier !== 'highpoly';

  // Crisp Low-Poly on Low/Medium graphics vs smooth high-tessellation on High graphics
  const hiSeg =
    polyTier === 'lowpoly'
      ? 5
      : polyTier === 'medpoly'
        ? 7
        : options.isPlayer
          ? 18
          : options.mobileOptimized
            ? 10
            : 14;
  const midSeg =
    polyTier === 'lowpoly'
      ? 4
      : polyTier === 'medpoly'
        ? 5
        : options.isPlayer
          ? 14
          : options.mobileOptimized
            ? 8
            : 11;
  const lowSeg =
    polyTier === 'lowpoly'
      ? 4
      : polyTier === 'medpoly'
        ? 5
        : options.isPlayer
          ? 10
          : 7;
  const secWingCount = polyTier === 'lowpoly' ? 0 : polyTier === 'medpoly' ? 1 : 3;
  const primaryCount =
    polyTier === 'lowpoly'
      ? 3
      : polyTier === 'medpoly'
        ? 4
        : options.mobileOptimized && !options.isPlayer
          ? 5
          : 6;
  const tailAngles =
    polyTier === 'highpoly' ? [-0.24, -0.12, 0, 0.12, 0.24] : [-0.2, 0, 0.2];
  const weaponTess = polyTier === 'lowpoly' ? 5 : polyTier === 'medpoly' ? 6 : 8;

  // Soft contact shadow disc grounded cleanly above rooftop concrete
  const shadowDisc = MeshBuilder.CreateGround(
    `pigeon_shadow_${id}`,
    { width: 0.96, height: 0.96, subdivisions: 1 },
    scene,
  );
  shadowDisc.position.y = 0.018;
  shadowDisc.material = bank.shadowMat;
  shadowDisc.isPickable = false;
  shadowDisc.parent = root;

  // Body pivot sits above legs for waddling, emotes, cover leaning, and dodge rolls
  const bodyPivot = new TransformNode(`pigeon_bodyPivot_${id}`, scene);
  bodyPivot.parent = root;
  bodyPivot.position.set(0, 0.44, 0);

  const variant = options.colorVariant ?? 0;
  const originalBodyMat = options.isPlayer
    ? bank.bodyDefault
    : variant === 1
      ? bank.bodyVariantA
      : variant === 2
        ? bank.bodyVariantB
        : bank.bodyDefault;

  // 1. Contoured torso (kept separate for instant hitFlash swap; flat-shaded in low-poly modes)
  const bodyMesh = MeshBuilder.CreateSphere(
    `pigeon_torso_${id}`,
    { diameter: 0.58, segments: hiSeg },
    scene,
  );
  if (flatShaded) {
    bodyMesh.convertToFlatShadedMesh();
  }
  bodyMesh.scaling.set(0.88, 0.94, 1.38);
  bodyMesh.rotation.x = -0.22;
  bodyMesh.material = originalBodyMat;
  bodyMesh.isPickable = false;
  bodyMesh.parent = bodyPivot;
  allMeshes.push(bodyMesh);

  // Plush downy breast + smooth tapered rump + seamless iridescent neck collar + thigh cuffs
  const bodyAccentParts: Mesh[] = [];

  const breastMesh = MeshBuilder.CreateSphere(
    `pigeon_breast_${id}`,
    { diameter: 0.46, segments: midSeg },
    scene,
  );
  breastMesh.scaling.set(0.94, 0.98, 0.96);
  breastMesh.position.set(0, 0.055, 0.21);
  breastMesh.material = bank.breastLight;
  bodyAccentParts.push(breastMesh);

  const rumpMesh = MeshBuilder.CreateSphere(
    `pigeon_rump_${id}`,
    { diameter: 0.36, segments: midSeg },
    scene,
  );
  rumpMesh.scaling.set(0.84, 0.72, 1.34);
  rumpMesh.rotation.x = -0.28;
  rumpMesh.position.set(0, -0.055, -0.32);
  rumpMesh.material = originalBodyMat;
  bodyAccentParts.push(rumpMesh);

  // Smoothly sculpted organic neck blending seamlessly between chest and head
  const neckMat =
    options.archetype === 'stalker' ? bank.neckStalker : bank.neckIridescent;
  const neckLower = MeshBuilder.CreateSphere(
    `pigeon_neckLower_${id}`,
    { diameter: 0.38, segments: hiSeg },
    scene,
  );
  neckLower.scaling.set(0.86, 0.82, 0.92);
  neckLower.position.set(0, 0.17, 0.22);
  neckLower.rotation.x = 0.14;
  neckLower.material = neckMat;
  bodyAccentParts.push(neckLower);

  const neckUpper = MeshBuilder.CreateCylinder(
    `pigeon_neck_${id}`,
    {
      diameterTop: 0.23,
      diameterBottom: 0.34,
      height: 0.22,
      tessellation: hiSeg,
    },
    scene,
  );
  neckUpper.position.set(0, 0.25, 0.22);
  neckUpper.rotation.x = 0.16;
  neckUpper.material = neckMat;
  bodyAccentParts.push(neckUpper);

  // Feathered upper thigh cuffs so legs emerge naturally from body plumage
  for (const side of [-1, 1]) {
    const thigh = MeshBuilder.CreateSphere(
      `pigeon_thigh_${side}_${id}`,
      { diameter: 0.14, segments: lowSeg },
      scene,
    );
    thigh.scaling.set(0.85, 1.15, 0.95);
    thigh.position.set(side * 0.105, -0.17, 0.02);
    thigh.material = bank.breastLight;
    bodyAccentParts.push(thigh);
  }

  mergeJointParts(bodyAccentParts, bodyPivot, `pigeon_bodyAccents_${id}`, allMeshes, flatShaded);

  // 2. Smooth Articulated Head Pivot (merged into 1 draw call!)
  const headPivot = new TransformNode(`pigeon_headPivot_${id}`, scene);
  headPivot.parent = bodyPivot;
  headPivot.position.set(0, 0.36, 0.25);

  const headParts: Mesh[] = [];
  const headMesh = MeshBuilder.CreateSphere(
    `pigeon_head_${id}`,
    { diameter: 0.275, segments: hiSeg },
    scene,
  );
  headMesh.scaling.set(0.92, 0.96, 1.14);
  headMesh.material = bank.headDark;
  headParts.push(headMesh);

  // Soft crown/nape feather transition
  const napeMesh = MeshBuilder.CreateSphere(
    `pigeon_nape_${id}`,
    { diameter: 0.22, segments: midSeg },
    scene,
  );
  napeMesh.scaling.set(0.92, 0.95, 1.05);
  napeMesh.position.set(0, -0.055, -0.045);
  napeMesh.material = neckMat;
  headParts.push(napeMesh);

  const cereMesh = MeshBuilder.CreateSphere(
    `pigeon_cere_${id}`,
    { diameter: 0.082, segments: lowSeg },
    scene,
  );
  cereMesh.scaling.set(1.05, 0.72, 0.88);
  cereMesh.position.set(0, 0.014, 0.148);
  cereMesh.material = bank.cereWhite;
  headParts.push(cereMesh);

  const beakMesh = MeshBuilder.CreateCylinder(
    `pigeon_beak_${id}`,
    { diameterTop: 0.012, diameterBottom: 0.066, height: 0.168, tessellation: lowSeg },
    scene,
  );
  beakMesh.rotation.x = Math.PI * 0.5 + 0.18;
  beakMesh.position.set(0, -0.02, 0.218);
  beakMesh.material = bank.beakDark;
  headParts.push(beakMesh);

  for (const side of [-1, 1]) {
    const iris = MeshBuilder.CreateSphere(
      `pigeon_iris_${side > 0 ? 'r' : 'l'}_${id}`,
      { diameter: 0.052, segments: lowSeg },
      scene,
    );
    iris.position.set(side * 0.114, 0.032, 0.055);
    iris.material = bank.eyeIris;
    headParts.push(iris);

    const pupil = MeshBuilder.CreateSphere(
      `pigeon_pupil_${side > 0 ? 'r' : 'l'}_${id}`,
      { diameter: 0.028, segments: Math.min(8, lowSeg) },
      scene,
    );
    pupil.position.set(side * 0.134, 0.032, 0.062);
    pupil.material = bank.eyePupil;
    headParts.push(pupil);
  }
  mergeJointParts(headParts, headPivot, `pigeon_headMerged_${id}`, allMeshes, flatShaded);

  // 2b. Secret-Agent Sunglasses & Handlebar Mustache (visible ONLY when detected/revealed!)
  const agentAccessoriesNode = new TransformNode(`pigeon_agentAcc_${id}`, scene);
  agentAccessoriesNode.parent = headPivot;
  const accessoryParts: Mesh[] = [];

  // Sleek metallic brow-bar & nose bridge across upper cere
  const browBar = MeshBuilder.CreateBox(
    `pigeon_shadesBrow_${id}`,
    { width: 0.21, height: 0.015, depth: 0.022 },
    scene,
  );
  browBar.position.set(0, 0.068, 0.145);
  browBar.material = bank.agentGlassesFrame;
  accessoryParts.push(browBar);

  const noseBridge = MeshBuilder.CreateBox(
    `pigeon_shadesBridge_${id}`,
    { width: 0.075, height: 0.016, depth: 0.02 },
    scene,
  );
  noseBridge.position.set(0, 0.046, 0.158);
  noseBridge.material = bank.agentGlassesFrame;
  accessoryParts.push(noseBridge);

  for (const side of [-1, 1]) {
    // Front angled polarized spy lens
    const frontLens = MeshBuilder.CreateBox(
      `pigeon_shadesFront_${side}_${id}`,
      { width: 0.105, height: 0.062, depth: 0.022 },
      scene,
    );
    frontLens.position.set(side * 0.092, 0.04, 0.125);
    frontLens.rotation.y = side * 0.56;
    frontLens.material = bank.agentGlassesLens;
    accessoryParts.push(frontLens);

    // Side wrap lens directly covering the pigeon's side eye (clearly visible from side & 3/4 rear!)
    const sideLens = MeshBuilder.CreateBox(
      `pigeon_shadesSide_${side}_${id}`,
      { width: 0.024, height: 0.064, depth: 0.098 },
      scene,
    );
    sideLens.position.set(side * 0.136, 0.036, 0.06);
    sideLens.rotation.y = side * 0.12;
    sideLens.material = bank.agentGlassesLens;
    accessoryParts.push(sideLens);

    // Metallic frame rim & sleek side temple arm extending behind the head
    const temple = MeshBuilder.CreateBox(
      `pigeon_shadesTemple_${side}_${id}`,
      { width: 0.018, height: 0.019, depth: 0.165 },
      scene,
    );
    temple.position.set(side * 0.142, 0.046, -0.025);
    temple.material = bank.agentGlassesFrame;
    accessoryParts.push(temple);

    const templeHook = MeshBuilder.CreateBox(
      `pigeon_shadesHook_${side}_${id}`,
      { width: 0.018, height: 0.044, depth: 0.02 },
      scene,
    );
    templeHook.position.set(side * 0.138, 0.026, -0.104);
    templeHook.rotation.x = 0.25;
    templeHook.material = bank.agentGlassesFrame;
    accessoryParts.push(templeHook);
  }

  // Classic Secret-Agent Handlebar Mustache right below the beak (tips flare wider for 3rd-person clarity!)
  const stacheCenter = MeshBuilder.CreateSphere(
    `pigeon_stacheCenter_${id}`,
    { diameter: 0.05, segments: 8 },
    scene,
  );
  stacheCenter.scaling.set(1.25, 0.72, 0.85);
  stacheCenter.position.set(0, -0.044, 0.172);
  stacheCenter.material = bank.agentMustache;
  accessoryParts.push(stacheCenter);

  for (const side of [-1, 1]) {
    const wing = MeshBuilder.CreateSphere(
      `pigeon_stacheWing_${side}_${id}`,
      { diameter: 0.064, segments: 8 },
      scene,
    );
    wing.scaling.set(1.65, 0.68, 0.65);
    wing.position.set(side * 0.074, -0.048, 0.162);
    wing.rotation.y = side * -0.32;
    wing.rotation.z = side * 0.14;
    wing.material = bank.agentMustache;
    accessoryParts.push(wing);

    const outer = MeshBuilder.CreateSphere(
      `pigeon_stacheOuter_${side}_${id}`,
      { diameter: 0.052, segments: 8 },
      scene,
    );
    outer.scaling.set(1.38, 0.66, 0.64);
    outer.position.set(side * 0.134, -0.042, 0.138);
    outer.rotation.y = side * -0.46;
    outer.rotation.z = side * 0.42;
    outer.material = bank.agentMustache;
    accessoryParts.push(outer);

    const curlTip = MeshBuilder.CreateSphere(
      `pigeon_stacheCurl_${side}_${id}`,
      { diameter: 0.04, segments: 8 },
      scene,
    );
    curlTip.scaling.set(0.95, 1.05, 0.72);
    curlTip.position.set(side * 0.162, -0.018, 0.122);
    curlTip.material = bank.agentMustache;
    accessoryParts.push(curlTip);
  }

  for (const p of accessoryParts) {
    p.parent = null;
    p.computeWorldMatrix(true);
  }
  const mergedAccessories = Mesh.MergeMeshes(accessoryParts, true, true, undefined, false, true);
  if (mergedAccessories) {
    mergedAccessories.name = `pigeon_agentAccMerged_${id}`;
    mergedAccessories.parent = agentAccessoriesNode;
    mergedAccessories.isPickable = false;
  } else {
    for (const p of accessoryParts) {
      p.parent = agentAccessoriesNode;
      p.isPickable = false;
    }
  }
  agentAccessoriesNode.setEnabled(false);

  // 2c. Orbiting Golden Dizzy Stars Halo (visible only when temporarily dizzy after being pecked!)
  const dizzyStarsNode = new TransformNode(`pigeon_dizzyStars_${id}`, scene);
  dizzyStarsNode.parent = headPivot;
  dizzyStarsNode.position.set(0, 0.21, 0.02);

  const dizzyParts: Mesh[] = [];
  const dizzyRing = MeshBuilder.CreateTorus(
    `pigeon_dizzyRing_${id}`,
    { diameter: 0.31, thickness: 0.012, tessellation: 14 },
    scene,
  );
  dizzyRing.material = bank.dizzyStarMat;
  dizzyParts.push(dizzyRing);

  for (let s = 0; s < 3; s++) {
    const ang = (s / 3) * Math.PI * 2;
    const star = MeshBuilder.CreatePolyhedron(
      `pigeon_dizzyStar_${s}_${id}`,
      { type: 1, size: 0.048 },
      scene,
    );
    star.position.set(Math.cos(ang) * 0.16, 0.015, Math.sin(ang) * 0.16);
    star.material = bank.dizzyStarMat;
    dizzyParts.push(star);
  }
  for (const p of dizzyParts) {
    p.parent = null;
    p.computeWorldMatrix(true);
  }
  const mergedDizzy = Mesh.MergeMeshes(dizzyParts, true, true, undefined, false, true);
  if (mergedDizzy) {
    mergedDizzy.name = `pigeon_dizzyMerged_${id}`;
    mergedDizzy.parent = dizzyStarsNode;
    mergedDizzy.isPickable = false;
  } else {
    for (const p of dizzyParts) {
      p.parent = dizzyStarsNode;
      p.isPickable = false;
    }
  }
  dizzyStarsNode.setEnabled(false);

  // 3. Realistic Multi-Segment Sculpted Feathered Wings (merged per shoulder & outer joint!)
  const buildLayeredWing = (
    side: -1 | 1,
  ): { shoulder: TransformNode; outer: TransformNode } => {
    const shoulder = new TransformNode(
      `pigeon_wingShoulder_${side > 0 ? 'r' : 'l'}_${id}`,
      scene,
    );
    shoulder.parent = bodyPivot;
    shoulder.position.set(side * 0.185, 0.065, 0.055);

    const shoulderParts: Mesh[] = [];

    // Smoothly contoured upper wing covert mantle with authentic dark wing bars texture
    const covert = MeshBuilder.CreateSphere(
      `pigeon_wingCovert_${side}_${id}`,
      { diameter: 0.39, segments: hiSeg },
      scene,
    );
    covert.scaling.set(0.28, 0.72, 1.38);
    covert.position.set(side * 0.038, -0.02, -0.095);
    covert.rotation.x = -0.22;
    covert.rotation.y = side * -0.14;
    covert.rotation.z = side * -0.16;
    covert.material = bank.wingCovert;
    shoulderParts.push(covert);

    // Secondary overlapping covert scallop row (reduced/omitted in low-poly tiers for lean geometry)
    for (let s = 0; s < secWingCount; s++) {
      const sc = MeshBuilder.CreateSphere(
        `pigeon_wingSec_${side}_${s}_${id}`,
        { diameter: 0.19, segments: midSeg },
        scene,
      );
      sc.scaling.set(0.22, 0.58, 1.48 - s * 0.1);
      sc.position.set(side * (0.056 - s * 0.004), -0.045 - s * 0.018, -0.14 - s * 0.048);
      sc.rotation.x = -0.24;
      sc.rotation.y = side * (-0.13 - s * 0.02);
      sc.rotation.z = side * -0.15;
      sc.material = s === 1 ? bank.wingPrimary : bank.wingCovert;
      shoulderParts.push(sc);
    }

    mergeJointParts(
      shoulderParts,
      shoulder,
      `pigeon_wingShoulderMerged_${side}_${id}`,
      allMeshes,
      flatShaded,
    );

    const outer = new TransformNode(
      `pigeon_wingOuter_${side > 0 ? 'r' : 'l'}_${id}`,
      scene,
    );
    outer.parent = shoulder;
    outer.position.set(side * 0.04, -0.03, -0.14);

    // Primary flight feathers fanned organically (3 in lowpoly, 4 in medpoly, 6 in highpoly)
    const featherParts: Mesh[] = [];
    for (let f = 0; f < primaryCount; f++) {
      const feather = MeshBuilder.CreateSphere(
        `pigeon_feather_${side}_${f}_${id}`,
        { diameter: 0.165, segments: lowSeg },
        scene,
      );
      const lenScale = 1.78 - f * 0.14;
      feather.scaling.set(0.15, 0.46 - f * 0.028, lenScale);
      feather.position.set(
        side * (0.016 + f * 0.007),
        -0.015 - f * 0.018,
        -0.165 - f * 0.028,
      );
      feather.rotation.x = -0.24 - f * 0.042;
      feather.rotation.y = side * (-0.09 - f * 0.042);
      feather.material = bank.wingPrimary;
      featherParts.push(feather);
    }

    mergeJointParts(
      featherParts,
      outer,
      `pigeon_wingOuterMerged_${side}_${id}`,
      allMeshes,
      flatShaded,
    );

    return { shoulder, outer };
  };

  const leftWing = buildLayeredWing(-1);
  const rightWing = buildLayeredWing(1);

  // 4. Layered Fanned Tail Rectrices (3 in low/medpoly, 5 in highpoly)
  const tailPivot = new TransformNode(`pigeon_tailPivot_${id}`, scene);
  tailPivot.parent = bodyPivot;
  tailPivot.position.set(0, -0.105, -0.34);

  const tailParts: Mesh[] = [];
  const midTailIdx = Math.floor(tailAngles.length / 2);
  tailAngles.forEach((ang, idx) => {
    const plume = MeshBuilder.CreateSphere(
      `pigeon_tailPlume_${idx}_${id}`,
      { diameter: 0.155, segments: lowSeg },
      scene,
    );
    const centerBoost = idx === midTailIdx ? 1.06 : 0.96;
    plume.scaling.set(polyTier === 'highpoly' ? 0.56 : 0.72, 0.14, 2.15 * centerBoost);
    plume.position.set(Math.sin(ang) * 0.11, -0.042 - Math.abs(idx - midTailIdx) * 0.005, -0.17);
    plume.rotation.x = -0.29;
    plume.rotation.y = ang;
    plume.material = bank.wingPrimary;
    tailParts.push(plume);
  });
  mergeJointParts(tailParts, tailPivot, `pigeon_tailMerged_${id}`, allMeshes, flatShaded);

  // 5. Coral-Red Legs & Splayed 3-Toe Bird Feet (merged into 1 mesh per leg)
  const buildLeg = (side: -1 | 1): TransformNode => {
    const legPivot = new TransformNode(
      `pigeon_legPivot_${side > 0 ? 'r' : 'l'}_${id}`,
      scene,
    );
    legPivot.parent = root;
    legPivot.position.set(side * 0.105, 0.27, 0.02);

    const legParts: Mesh[] = [];
    const shin = MeshBuilder.CreateCylinder(
      `pigeon_shin_${side}_${id}`,
      { diameterTop: 0.046, diameterBottom: 0.034, height: 0.25, tessellation: lowSeg },
      scene,
    );
    shin.position.set(0, -0.12, 0);
    shin.material = bank.feetCoral;
    legParts.push(shin);

    const toeSpecs: Array<[number, number, number]> = [
      [0, 0.068, 0.132],
      [-0.45, 0.055, 0.112],
      [0.45, 0.055, 0.112],
      [Math.PI, -0.035, 0.075],
    ];
    toeSpecs.forEach(([rotY, zOff, len], tIdx) => {
      const toe = MeshBuilder.CreateCylinder(
        `pigeon_toe_${side}_${tIdx}_${id}`,
        { diameterTop: 0.015, diameterBottom: 0.024, height: len, tessellation: Math.min(6, lowSeg) },
        scene,
      );
      toe.rotation.x = Math.PI * 0.5;
      toe.rotation.y = rotY;
      toe.position.set(Math.sin(rotY) * (len * 0.38), -0.245, zOff);
      toe.material = bank.feetCoral;
      legParts.push(toe);
    });

    mergeJointParts(legParts, legPivot, `pigeon_legMerged_${side}_${id}`, allMeshes, flatShaded);
    return legPivot;
  };

  const leftLegPivot = buildLeg(-1);
  const rightLegPivot = buildLeg(1);

  // 6. Sleek Tactical Weapons (Player & Remote Humans get all 5 switchable weapons; NPCs keep lean pistol)
  const gunNode = new TransformNode(`pigeon_gun_${id}`, scene);
  gunNode.parent = bodyPivot;
  gunNode.position.set(0.31, 0.04, 0.26);

  const weaponMeshes: Partial<Record<WeaponId, Mesh>> = {};

  if (options.isPlayer || options.isRemotePlayer) {
    // (a) SNIPER
    const sniperParts: Mesh[] = [];
    const sBarrel = MeshBuilder.CreateCylinder(`sniper_b_${id}`, { diameter: 0.044, height: 0.72, tessellation: weaponTess }, scene);
    sBarrel.rotation.x = Math.PI * 0.5;
    sBarrel.position.set(0, 0.06, 0.28);
    sBarrel.material = bank.gunMetal;
    sniperParts.push(sBarrel);

    const sBody = MeshBuilder.CreateBox(`sniper_body_${id}`, { width: 0.075, height: 0.095, depth: 0.34 }, scene);
    sBody.position.set(0, 0.03, 0.0);
    sBody.material = bank.gunWood;
    sniperParts.push(sBody);

    const sStock = MeshBuilder.CreateBox(`sniper_stock_${id}`, { width: 0.065, height: 0.11, depth: 0.24 }, scene);
    sStock.position.set(0, 0.005, -0.24);
    sStock.material = bank.gunWood;
    sniperParts.push(sStock);

    const sScope = MeshBuilder.CreateCylinder(`sniper_scope_${id}`, { diameter: 0.056, height: 0.28, tessellation: weaponTess }, scene);
    sScope.rotation.x = Math.PI * 0.5;
    sScope.position.set(0, 0.125, 0.06);
    sScope.material = bank.gunMetal;
    sniperParts.push(sScope);

    weaponMeshes.sniper = mergeJointParts(sniperParts, gunNode, `pigeon_w_sniper_${id}`, allMeshes, flatShaded);

    // (b) AK-47
    const akParts: Mesh[] = [];
    const akBarrel = MeshBuilder.CreateCylinder(`ak_b_${id}`, { diameter: 0.046, height: 0.54, tessellation: weaponTess }, scene);
    akBarrel.rotation.x = Math.PI * 0.5;
    akBarrel.position.set(0, 0.065, 0.22);
    akBarrel.material = bank.gunMetal;
    akParts.push(akBarrel);

    const akGuard = MeshBuilder.CreateBox(`ak_guard_${id}`, { width: 0.072, height: 0.076, depth: 0.22 }, scene);
    akGuard.position.set(0, 0.052, 0.16);
    akGuard.material = bank.gunWood;
    akParts.push(akGuard);

    const akRec = MeshBuilder.CreateBox(`ak_rec_${id}`, { width: 0.072, height: 0.09, depth: 0.24 }, scene);
    akRec.position.set(0, 0.042, -0.02);
    akRec.material = bank.gunMetal;
    akParts.push(akRec);

    const akStock = MeshBuilder.CreateBox(`ak_stock_${id}`, { width: 0.058, height: 0.095, depth: 0.21 }, scene);
    akStock.position.set(0, 0.015, -0.22);
    akStock.rotation.x = 0.12;
    akStock.material = bank.gunWood;
    akParts.push(akStock);

    const akMag = MeshBuilder.CreateBox(`ak_mag_${id}`, { width: 0.048, height: 0.19, depth: 0.07 }, scene);
    akMag.position.set(0, -0.07, 0.08);
    akMag.rotation.x = 0.32;
    akMag.material = bank.gunWood;
    akParts.push(akMag);

    weaponMeshes.ak47 = mergeJointParts(akParts, gunNode, `pigeon_w_ak47_${id}`, allMeshes, flatShaded);

    // (c) MP7
    const mp7Parts: Mesh[] = [];
    const mp7Body = MeshBuilder.CreateBox(`mp7_body_${id}`, { width: 0.07, height: 0.095, depth: 0.34 }, scene);
    mp7Body.position.set(0, 0.05, 0.06);
    mp7Body.material = bank.gunMetal;
    mp7Parts.push(mp7Body);

    const mp7Barrel = MeshBuilder.CreateCylinder(`mp7_b_${id}`, { diameter: 0.042, height: 0.16, tessellation: weaponTess }, scene);
    mp7Barrel.rotation.x = Math.PI * 0.5;
    mp7Barrel.position.set(0, 0.058, 0.28);
    mp7Barrel.material = bank.gunMetal;
    mp7Parts.push(mp7Barrel);

    const mp7Fore = MeshBuilder.CreateBox(`mp7_fg_${id}`, { width: 0.036, height: 0.11, depth: 0.042 }, scene);
    mp7Fore.position.set(0, -0.035, 0.16);
    mp7Fore.material = bank.gunMetal;
    mp7Parts.push(mp7Fore);

    const mp7Mag = MeshBuilder.CreateBox(`mp7_mag_${id}`, { width: 0.046, height: 0.2, depth: 0.062 }, scene);
    mp7Mag.position.set(0, -0.08, -0.02);
    mp7Mag.rotation.x = -0.15;
    mp7Mag.material = bank.gunMetal;
    mp7Parts.push(mp7Mag);

    weaponMeshes.mp7 = mergeJointParts(mp7Parts, gunNode, `pigeon_w_mp7_${id}`, allMeshes, flatShaded);

    // (d) UZI
    const uziParts: Mesh[] = [];
    const uziBody = MeshBuilder.CreateBox(`uzi_body_${id}`, { width: 0.08, height: 0.1, depth: 0.26 }, scene);
    uziBody.position.set(0, 0.055, 0.04);
    uziBody.material = bank.gunMetal;
    uziParts.push(uziBody);

    const uziBarrel = MeshBuilder.CreateCylinder(`uzi_b_${id}`, { diameter: 0.044, height: 0.12, tessellation: weaponTess }, scene);
    uziBarrel.rotation.x = Math.PI * 0.5;
    uziBarrel.position.set(0, 0.062, 0.21);
    uziBarrel.material = bank.gunMetal;
    uziParts.push(uziBarrel);

    const uziMag = MeshBuilder.CreateBox(`uzi_mag_${id}`, { width: 0.048, height: 0.24, depth: 0.064 }, scene);
    uziMag.position.set(0, -0.09, 0.02);
    uziMag.material = bank.gunMetal;
    uziParts.push(uziMag);

    weaponMeshes.uzi = mergeJointParts(uziParts, gunNode, `pigeon_w_uzi_${id}`, allMeshes, flatShaded);

    // (e) BOM
    const bombParts: Mesh[] = [];
    const bOrb = MeshBuilder.CreateSphere(`bomb_orb_${id}`, { diameter: 0.19, segments: weaponTess }, scene);
    bOrb.position.set(0, 0.02, 0.06);
    bOrb.material = bank.gunMetal;
    bombParts.push(bOrb);

    const bBand = MeshBuilder.CreateCylinder(`bomb_band_${id}`, { diameter: 0.2, height: 0.045, tessellation: weaponTess }, scene);
    bBand.position.set(0, 0.02, 0.06);
    bBand.material = bank.gunWood;
    bombParts.push(bBand);

    const bLed = MeshBuilder.CreateSphere(`bomb_led_${id}`, { diameter: 0.06, segments: Math.min(6, weaponTess) }, scene);
    bLed.position.set(0, 0.12, 0.06);
    bLed.material = bank.glintRed;
    bombParts.push(bLed);

    weaponMeshes.bomb = mergeJointParts(bombParts, gunNode, `pigeon_w_bomb_${id}`, allMeshes, flatShaded);

    for (const key of Object.keys(weaponMeshes) as WeaponId[]) {
      weaponMeshes[key]?.setEnabled(key === 'ak47');
    }
  } else {
    const gunParts: Mesh[] = [];
    const barrel = MeshBuilder.CreateCylinder(
      `pigeon_gunBarrel_${id}`,
      { diameter: 0.056, height: 0.34, tessellation: weaponTess },
      scene,
    );
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.055, 0.12);
    barrel.material = bank.gunMetal;
    gunParts.push(barrel);

    const cylinder = MeshBuilder.CreateCylinder(
      `pigeon_gunCyl_${id}`,
      { diameter: 0.092, height: 0.11, tessellation: weaponTess },
      scene,
    );
    cylinder.rotation.x = Math.PI * 0.5;
    cylinder.position.set(0, 0.042, 0.015);
    cylinder.material = bank.gunMetal;
    gunParts.push(cylinder);

    const grip = MeshBuilder.CreateBox(
      `pigeon_gunGrip_${id}`,
      { width: 0.056, height: 0.16, depth: 0.08 },
      scene,
    );
    grip.position.set(0, -0.05, -0.045);
    grip.rotation.x = -0.35;
    grip.material = bank.gunWood;
    gunParts.push(grip);

    mergeJointParts(gunParts, gunNode, `pigeon_gunMerged_${id}`, allMeshes, flatShaded);
  }

  const muzzleFlashMesh = MeshBuilder.CreateCylinder(
    `pigeon_muzzle_${id}`,
    { diameterTop: 0.02, diameterBottom: 0.22, height: 0.26, tessellation: 6 },
    scene,
  );
  muzzleFlashMesh.rotation.x = Math.PI * 0.5;
  muzzleFlashMesh.position.set(0, 0.055, 0.45);
  muzzleFlashMesh.material = bank.muzzleFlash;
  muzzleFlashMesh.isPickable = false;
  muzzleFlashMesh.isVisible = false;
  muzzleFlashMesh.parent = gunNode;

  const glintMesh = MeshBuilder.CreatePolyhedron(
    `pigeon_glint_${id}`,
    { type: 1, size: 0.13 },
    scene,
  );
  glintMesh.position.set(0.28, 0.42, 0.32);
  glintMesh.material = bank.glintRed;
  glintMesh.isPickable = false;
  glintMesh.isVisible = false;
  glintMesh.parent = bodyPivot;

  gunNode.setEnabled(false);

  const originalMaterials = new Map<
    Mesh,
    import('@babylonjs/core').Nullable<import('@babylonjs/core').Material>
  >();
  for (const m of allMeshes) {
    originalMaterials.set(m, m.material);
  }

  return {
    root,
    bodyPivot,
    headPivot,
    agentAccessoriesNode,
    dizzyStarsNode,
    leftWingShoulder: leftWing.shoulder,
    leftWingOuter: leftWing.outer,
    rightWingShoulder: rightWing.shoulder,
    rightWingOuter: rightWing.outer,
    tailPivot,
    leftLegPivot,
    rightLegPivot,
    gunNode,
    weaponMeshes,
    muzzleFlashMesh,
    glintMesh,
    shadowDisc,
    bodyMesh,
    originalBodyMat,
    allMeshes,
    originalMaterials,
    isGhostStyle: false,
    dispose: () => {
      root.dispose(false, false);
    },
  };
}

/**
 * Toggles translucent spectral ghost-bird visual styling for Ghost Spectator mode.
 */
export function setPigeonGhostStyle(
  rig: PigeonRig,
  enabled: boolean,
  bank: PigeonMaterialBank,
): void {
  if (rig.isGhostStyle === enabled) return;
  rig.isGhostStyle = enabled;
  rig.shadowDisc.isVisible = !enabled;
  if (enabled) {
    rig.gunNode.setEnabled(false);
    rig.agentAccessoriesNode.setEnabled(false);
    rig.dizzyStarsNode.setEnabled(false);
    rig.glintMesh.isVisible = false;
    rig.muzzleFlashMesh.isVisible = false;
    for (const m of rig.allMeshes) {
      m.material = bank.ghostBodyMat;
    }
  } else {
    for (const m of rig.allMeshes) {
      m.material = rig.originalMaterials.get(m) ?? rig.originalBodyMat;
    }
  }
}

/**
 * Creates a floating Ghost-Vision spectral beacon above an active player
 * so flying Ghost Bird spectators immediately see who the REAL active players are!
 */
export function createGhostRevealBeacon(
  scene: Scene,
  bank: PigeonMaterialBank,
  id: string,
  isHumanPlayer: boolean,
): TransformNode {
  const node = new TransformNode(`ghost_beacon_${id}`, scene);
  const mat = isHumanPlayer ? bank.ghostBeaconHuman : bank.ghostBeaconBot;

  const diamond = MeshBuilder.CreatePolyhedron(
    `ghost_diamond_${id}`,
    { type: 1, size: isHumanPlayer ? 0.28 : 0.21 },
    scene,
  );
  diamond.position.y = 1.45;
  diamond.material = mat;
  diamond.isPickable = false;
  diamond.parent = node;

  const pillar = MeshBuilder.CreateCylinder(
    `ghost_pillar_${id}`,
    { diameterTop: 0.03, diameterBottom: 0.14, height: 2.2, tessellation: 6 },
    scene,
  );
  pillar.position.y = 2.65;
  pillar.material = mat;
  pillar.isPickable = false;
  pillar.parent = node;

  const halo = MeshBuilder.CreateTorus(
    `ghost_halo_${id}`,
    { diameter: isHumanPlayer ? 1.15 : 0.9, thickness: 0.06, tessellation: 16 },
    scene,
  );
  halo.position.y = 0.08;
  halo.material = mat;
  halo.isPickable = false;
  halo.parent = node;

  node.setEnabled(false);
  return node;
}

/**
 * Updates smooth wing extension/flapping, head-bob, leg stride, pecking,
 * wall-cover crouching/leaning with tilted-head edge peeking, 360-degree dodge rolls,
 * and all 7 expressive Pigeon Emotes (Puff up, Preen, Coo, Flap, Shake, Scratch, Dance).
 */
export function animatePigeonRig(
  rig: PigeonRig,
  params: {
    walkPhase: number;
    moveSpeedRatio: number;
    airborne: boolean;
    wingFlapTime: number;
    pecking: boolean;
    peckPhase: number;
    emote?: PigeonEmoteId | null;
    emoteTime?: number;
    inCover?: boolean;
    coverPeeking?: boolean;
    coverEdgeDir?: -1 | 0 | 1;
    rolling?: boolean;
    rollProgress?: number; // 0..1
    rollAxis?: 'side_left' | 'side_right' | 'forward' | 'back';
    perchedOnWire?: boolean;
    weaponDrawn: boolean;
    activeWeapon?: WeaponId;
    recoil: number;
    squashY: number;
    hitFlashActive: boolean;
    showAgentAccessories?: boolean;
    dizzyAmount?: number;
    dizzyTime?: number;
    bank: PigeonMaterialBank;
  },
): void {
  const {
    walkPhase,
    moveSpeedRatio,
    airborne,
    wingFlapTime,
    pecking,
    peckPhase,
    emote = null,
    emoteTime = 0,
    inCover = false,
    coverPeeking = false,
    coverEdgeDir = 0,
    rolling = false,
    rollProgress = 0,
    rollAxis = 'forward',
    perchedOnWire = false,
    weaponDrawn,
    activeWeapon,
    recoil,
    squashY,
    hitFlashActive,
    showAgentAccessories = false,
    dizzyAmount = 0,
    dizzyTime = 0,
    bank,
  } = params;

  let scaleX = 1 / Math.sqrt(Math.max(0.6, squashY));
  let scaleY = squashY;
  let scaleZ = scaleX;

  const desiredBodyMat = rig.isGhostStyle
    ? bank.ghostBodyMat
    : hitFlashActive
      ? bank.hitFlash
      : rig.originalBodyMat;
  if (rig.bodyMesh.material !== desiredBodyMat) {
    rig.bodyMesh.material = desiredBodyMat;
  }

  // 1. Tactical Dodge Roll Animation (full 360° tucked barrel roll!)
  if (rolling) {
    const spin = rollProgress * Math.PI * 2;
    rig.bodyPivot.position.y = 0.34 + Math.sin(rollProgress * Math.PI) * 0.16;
    if (rollAxis === 'side_right') {
      rig.bodyPivot.rotation.set(0.12, 0, -spin);
    } else if (rollAxis === 'side_left') {
      rig.bodyPivot.rotation.set(0.12, 0, spin);
    } else if (rollAxis === 'back') {
      rig.bodyPivot.rotation.set(-spin, 0, 0);
    } else {
      rig.bodyPivot.rotation.set(spin, 0, 0);
    }
    rig.leftLegPivot.rotation.x = 0.7;
    rig.rightLegPivot.rotation.x = 0.7;
    rig.leftWingShoulder.rotation.set(0, 0, -0.05);
    rig.rightWingShoulder.rotation.set(0, 0, 0.05);
    rig.leftWingOuter.rotation.set(0, 0, 0);
    rig.rightWingOuter.rotation.set(0, 0, 0);
    rig.headPivot.position.set(0, 0.36, 0.25);
    rig.headPivot.rotation.set(0.3, 0, 0);
  } else if (airborne) {
    // 2. Realistic Airborne Wing-Spread & Articulated Flap
    rig.leftLegPivot.rotation.x = 0.58;
    rig.rightLegPivot.rotation.x = 0.58;
    rig.bodyPivot.rotation.set(-0.14, 0, 0);
    rig.bodyPivot.position.y = 0.46;
    rig.headPivot.position.set(0, 0.36, 0.25);
    rig.headPivot.rotation.set(-0.08, 0, 0);

    const flap = Math.sin(wingFlapTime * 21);
    const outerLag = Math.sin(wingFlapTime * 21 - 0.55);
    rig.leftWingShoulder.rotation.set(0.18, 0.36, -1.18 - flap * 0.62);
    rig.rightWingShoulder.rotation.set(0.18, -0.36, 1.18 + flap * 0.62);
    rig.leftWingOuter.rotation.set(0.1, 0.45, -0.38 - outerLag * 0.45);
    rig.rightWingOuter.rotation.set(0.1, -0.45, 0.38 + outerLag * 0.45);
    rig.tailPivot.rotation.x = 0.14;
  } else if (perchedOnWire) {
    // 2b. Perched & Balancing on Overhead Power Cable!
    const sway = Math.sin(wingFlapTime * 2.8) * 0.075;
    rig.bodyPivot.position.y = 0.42;
    rig.bodyPivot.rotation.set(-0.12 + sway * 0.45, 0, sway);
    rig.headPivot.position.set(0, 0.36, 0.25);
    rig.headPivot.rotation.set(0.08, Math.sin(wingFlapTime * 1.4) * 0.18, -sway * 0.7);
    rig.leftLegPivot.rotation.x = -0.18 + Math.sin(walkPhase) * 0.22 * moveSpeedRatio;
    rig.rightLegPivot.rotation.x = -0.18 - Math.sin(walkPhase) * 0.22 * moveSpeedRatio;
    rig.leftWingShoulder.rotation.set(0, 0, -0.08 - Math.abs(sway) * 0.7);
    rig.rightWingShoulder.rotation.set(0, 0, 0.08 + Math.abs(sway) * 0.7);
    rig.leftWingOuter.rotation.set(0, 0, 0);
    rig.rightWingOuter.rotation.set(0, 0, 0);
    rig.tailPivot.rotation.x = -0.22 - sway * 0.8;
  } else if (inCover) {
    // 3. Wall Cover Stealth Posture — with tilted-head peeking when at a wall edge!
    const crouchDrop = coverPeeking ? 0.02 : 0.11;
    rig.bodyPivot.position.y = 0.44 - crouchDrop;

    if (coverEdgeDir !== 0) {
      const leanSign = coverEdgeDir;
      const bodyLeanZ = coverPeeking ? -leanSign * 0.26 : -leanSign * 0.15;
      rig.bodyPivot.rotation.set(
        coverPeeking ? 0.08 : -0.14,
        coverPeeking ? 0 : leanSign * 0.18,
        bodyLeanZ,
      );
      rig.headPivot.position.set(leanSign * (coverPeeking ? 0.11 : 0.085), 0.36, 0.27);
      rig.headPivot.rotation.set(
        coverPeeking ? -0.06 : 0.08,
        coverPeeking ? leanSign * 0.15 : leanSign * 0.72,
        -leanSign * (coverPeeking ? 0.28 : 0.46),
      );
    } else {
      rig.bodyPivot.rotation.set(
        coverPeeking ? 0.08 : -0.16,
        0,
        coverPeeking ? -0.14 : 0.06,
      );
      rig.headPivot.position.set(0, 0.36, 0.25);
      rig.headPivot.rotation.set(
        coverPeeking ? -0.05 : 0.12,
        coverPeeking ? 0 : 0.26,
        0,
      );
    }

    rig.leftLegPivot.rotation.x = -0.24;
    rig.rightLegPivot.rotation.x = 0.24;
    rig.leftWingShoulder.rotation.set(0, 0, -0.02);
    rig.rightWingShoulder.rotation.set(0, 0, 0.02);
    rig.leftWingOuter.rotation.set(0, 0, 0);
    rig.rightWingOuter.rotation.set(0, 0, 0);
    rig.tailPivot.rotation.x = -0.05;
  } else if (emote) {
    // 3b. Expressive 7-Emote Pigeon Animations!
    const t = emoteTime;
    rig.leftLegPivot.rotation.x = 0;
    rig.rightLegPivot.rotation.x = 0;
    rig.bodyPivot.position.y = 0.44;
    rig.bodyPivot.rotation.set(0, 0, 0);
    rig.headPivot.position.set(0, 0.36, 0.25);
    rig.headPivot.rotation.set(0, 0, 0);
    rig.leftWingShoulder.rotation.set(0, 0, -0.04);
    rig.rightWingShoulder.rotation.set(0, 0, 0.04);
    rig.leftWingOuter.rotation.set(0, 0, 0);
    rig.rightWingOuter.rotation.set(0, 0, 0);
    rig.tailPivot.rotation.x = 0;

    switch (emote) {
      case 'puff_up': {
        // Inflate chest & plumage dramatically like a proud territorial pigeon
        const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
        const swell = 1.18 + pulse * 0.14;
        scaleX *= swell;
        scaleY *= 1.12 + pulse * 0.09;
        scaleZ *= 1.14 + pulse * 0.1;
        rig.bodyPivot.position.y = 0.48 + pulse * 0.03;
        rig.bodyPivot.rotation.set(-0.22 - pulse * 0.06, Math.sin(t * 2.4) * 0.12, 0);
        rig.headPivot.position.set(0, 0.39, 0.2);
        rig.headPivot.rotation.set(-0.18, Math.sin(t * 2.4) * 0.18, 0);
        rig.leftWingShoulder.rotation.set(0.06, 0.12, -0.22 - pulse * 0.12);
        rig.rightWingShoulder.rotation.set(0.06, -0.12, 0.22 + pulse * 0.12);
        rig.tailPivot.rotation.x = 0.22;
        break;
      }
      case 'preen': {
        // Turn head smoothly back toward wing covert and groom feathers rapidly
        const nibble = Math.sin(t * 22);
        rig.bodyPivot.rotation.set(0.08, -0.16, 0.14);
        rig.bodyPivot.position.y = 0.43;
        rig.headPivot.position.set(0.09, 0.29 + nibble * 0.015, 0.12);
        rig.headPivot.rotation.set(0.58 + nibble * 0.12, 1.52, -0.26);
        rig.rightWingShoulder.rotation.set(0.12, -0.22, 0.36 + Math.max(0, nibble) * 0.08);
        rig.leftWingShoulder.rotation.set(0, 0, -0.06);
        rig.tailPivot.rotation.x = -0.08;
        break;
      }
      case 'coo': {
        // Classic rhythmic pigeon bow & pulsing iridescent throat
        const beat = Math.max(0, Math.sin(t * 6.8));
        const swell = 1 + beat * 0.18;
        scaleX *= swell;
        scaleZ *= 1 + beat * 0.12;
        rig.bodyPivot.rotation.set(0.18 + beat * 0.24, Math.sin(t * 2.2) * 0.18, 0);
        rig.bodyPivot.position.y = 0.44 - beat * 0.05;
        rig.headPivot.position.set(0, 0.35 - beat * 0.04, 0.28 + beat * 0.06);
        rig.headPivot.rotation.set(0.32 + beat * 0.32, 0, 0);
        rig.tailPivot.rotation.x = 0.18 + beat * 0.2;
        break;
      }
      case 'flap': {
        // Joyful stationary hop & wide wing-flap bursts
        const hop = Math.abs(Math.sin(t * 6.5));
        const flap = Math.sin(t * 24);
        const lag = Math.sin(t * 24 - 0.55);
        rig.bodyPivot.position.y = 0.48 + hop * 0.16;
        rig.bodyPivot.rotation.set(-0.22, 0, Math.sin(t * 6.5) * 0.08);
        rig.leftLegPivot.rotation.x = hop * 0.45;
        rig.rightLegPivot.rotation.x = hop * 0.45;
        rig.leftWingShoulder.rotation.set(0.24, 0.35, -1.28 - flap * 0.65);
        rig.rightWingShoulder.rotation.set(0.24, -0.35, 1.28 + flap * 0.65);
        rig.leftWingOuter.rotation.set(0.12, 0.46, -0.4 - lag * 0.46);
        rig.rightWingOuter.rotation.set(0.12, -0.46, 0.4 + lag * 0.46);
        rig.tailPivot.rotation.x = 0.28;
        break;
      }
      case 'shake': {
        // High-frequency feather-ruffle shimmy side to side!
        const envelope = Math.sin(Math.min(1, t / 1.9) * Math.PI);
        const shimmy = Math.sin(t * 48) * envelope;
        scaleX *= 1.14 + envelope * 0.08;
        scaleY *= 1.08 + envelope * 0.06;
        rig.bodyPivot.position.y = 0.43;
        rig.bodyPivot.rotation.set(-0.06, shimmy * 0.18, shimmy * 0.34);
        rig.headPivot.rotation.set(0.06, -shimmy * 0.22, Math.sin(t * 54 + 0.5) * 0.38 * envelope);
        rig.leftWingShoulder.rotation.set(0.08, 0.15, -0.32 - Math.abs(shimmy) * 0.35);
        rig.rightWingShoulder.rotation.set(0.08, -0.15, 0.32 + Math.abs(shimmy) * 0.35);
        rig.tailPivot.rotation.x = -0.1 + Math.abs(shimmy) * 0.2;
        break;
      }
      case 'scratch': {
        // Lean slightly right, dip cheek, and rapidly scratch with lifted left coral foot
        const scratchBeat = Math.sin(t * 28);
        rig.bodyPivot.position.y = 0.42;
        rig.bodyPivot.rotation.set(0.16, 0.1, -0.26);
        rig.headPivot.position.set(-0.08, 0.29, 0.24);
        rig.headPivot.rotation.set(0.46 + scratchBeat * 0.06, -0.58, 0.35);
        rig.leftLegPivot.rotation.x = -1.52 + scratchBeat * 0.34;
        rig.rightLegPivot.rotation.x = 0.08;
        rig.rightWingShoulder.rotation.set(0, 0, 0.22);
        rig.leftWingShoulder.rotation.set(0, 0, -0.1);
        break;
      }
      case 'dance': {
        // Playful strutting pigeon dance — rhythmic head-bob, alternating foot stomps & groove sway!
        const step = Math.sin(t * 11);
        const bob = Math.abs(Math.sin(t * 11));
        const groove = Math.sin(t * 5.5);
        rig.bodyPivot.position.y = 0.44 + bob * 0.06;
        rig.bodyPivot.rotation.set(0.12 + bob * 0.14, groove * 0.42, step * 0.22);
        rig.headPivot.position.set(0, 0.35 - bob * 0.04, 0.27 + bob * 0.07);
        rig.headPivot.rotation.set(0.32 + bob * 0.24, -groove * 0.2, -step * 0.18);
        rig.leftLegPivot.rotation.x = step * 0.56;
        rig.rightLegPivot.rotation.x = -step * 0.56;
        rig.leftWingShoulder.rotation.set(0.1, 0.18, -0.28 - Math.max(0, step) * 0.32);
        rig.rightWingShoulder.rotation.set(0.1, -0.18, 0.28 + Math.max(0, -step) * 0.32);
        rig.tailPivot.rotation.x = 0.15 + bob * 0.18;
        break;
      }
    }
  } else {
    // 4. Ground Walk / Pecking Animation
    const stride = Math.sin(walkPhase) * 0.52 * moveSpeedRatio;
    rig.leftLegPivot.rotation.x = stride;
    rig.rightLegPivot.rotation.x = -stride;
    rig.headPivot.position.x = 0;
    rig.headPivot.position.y = 0.36;
    rig.headPivot.rotation.y = 0;
    rig.headPivot.rotation.z = 0;

    rig.bodyPivot.rotation.z = Math.sin(walkPhase) * 0.075 * moveSpeedRatio;
    rig.bodyPivot.rotation.y = 0;

    if (pecking) {
      const dip = Math.max(0, Math.sin(peckPhase * 11));
      rig.bodyPivot.rotation.x = 0.54 * dip;
      rig.bodyPivot.position.y = 0.44 - dip * 0.14;
      rig.headPivot.position.z = 0.25 + dip * 0.12;
      rig.headPivot.rotation.x = 0.56 * dip;
    } else {
      rig.bodyPivot.rotation.x = -0.05 * moveSpeedRatio;
      rig.bodyPivot.position.y =
        0.44 + Math.abs(Math.sin(walkPhase)) * 0.026 * moveSpeedRatio;
      rig.headPivot.position.z =
        0.25 + Math.sin(walkPhase * 2) * 0.062 * moveSpeedRatio;
      rig.headPivot.rotation.x = Math.sin(walkPhase * 2) * 0.08 * moveSpeedRatio;
    }

    const rustle = moveSpeedRatio * 0.06;
    rig.leftWingShoulder.rotation.set(0, 0, -0.03 - rustle);
    rig.rightWingShoulder.rotation.set(0, 0, 0.03 + rustle);
    rig.leftWingOuter.rotation.set(0, 0, 0);
    rig.rightWingOuter.rotation.set(0, 0, 0);
    rig.tailPivot.rotation.x = Math.sin(walkPhase) * 0.04 * moveSpeedRatio;
  }

  rig.bodyPivot.scaling.set(scaleX, scaleY, scaleZ);

  // Weapon visibility, active weapon model switch, & recoil kick (hidden during emotes & rolls)
  const showGun = weaponDrawn && !rolling && !emote;
  if (rig.gunNode.isEnabled() !== showGun) {
    rig.gunNode.setEnabled(showGun);
  }
  if (showGun) {
    if (activeWeapon && rig.weaponMeshes) {
      const keys = Object.keys(rig.weaponMeshes) as WeaponId[];
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        const m = rig.weaponMeshes[k];
        if (m) m.setEnabled(k === activeWeapon);
      }
      rig.muzzleFlashMesh.position.z =
        activeWeapon === 'sniper' ? 0.68 : activeWeapon === 'ak47' ? 0.54 : 0.42;
    }
    rig.gunNode.position.z = 0.26 - recoil * 0.14;
    rig.gunNode.rotation.x = -recoil * 0.52;
  }

  // Secret-Agent Sunglasses & Handlebar Mustache toggle (visible ONLY when detected as an agent!)
  const showAccessories = Boolean(showAgentAccessories) && !rig.isGhostStyle;
  if (rig.agentAccessoriesNode.isEnabled() !== showAccessories) {
    rig.agentAccessoriesNode.setEnabled(showAccessories);
  }

  // Orbiting Golden Dizzy Stars + gentle head wobble when temporarily dazed by a bird peck
  const showDizzy = dizzyAmount > 0.02 && !rig.isGhostStyle;
  if (rig.dizzyStarsNode.isEnabled() !== showDizzy) {
    rig.dizzyStarsNode.setEnabled(showDizzy);
  }
  if (showDizzy) {
    rig.dizzyStarsNode.rotation.y = dizzyTime * 5.6;
    rig.dizzyStarsNode.position.y = 0.21 + Math.sin(dizzyTime * 7.2) * 0.022;
    rig.headPivot.rotation.z += Math.sin(dizzyTime * 8.5) * 0.22 * dizzyAmount;
  }
}

export function getRootPositionVector(rig: PigeonRig, out: Vector3): Vector3 {
  return out.copyFrom(rig.root.position);
}
