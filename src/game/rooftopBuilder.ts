import {
  AbstractMesh,
  BaseTexture,
  Color3,
  Color4,
  Constants,
  DirectionalLight,
  HemisphericLight,
  Material,
  Matrix,
  Mesh,
  MeshBuilder,
  MirrorTexture,
  PBRMaterial,
  Plane,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { type MapDefinition, MAPS } from './maps';
import {
  type GraphicsFeatureFlags,
  evaluateWirePoint,
  getGraphicsFeatureFlags,
  isPointClearOfObstacles,
} from './rules';
import {
  createBrickNormalTexture,
  createBrickParapetTexture,
  createCityFacadeEmissiveTexture,
  createCityFacadeTexture,
  createConcreteMetallicRoughnessTexture,
  createConcreteNormalTexture,
  createConcreteRoofTexture,
  createHvacLouverTexture,
  createHvacMetallicRoughnessTexture,
  createHvacNormalTexture,
  createPenthouseNormalTexture,
  createPenthouseWallTexture,
  createProceduralSkyEnvTexture,
  createPuddleMaskTexture,
  createRainSplashTexture,
  createVolumetricBeamTexture,
  createVolumetricMistTexture,
} from './textures';

export interface CrumbCluster {
  id: number;
  x: number;
  z: number;
  available: boolean;
  respawnTimer: number;
  meshes: Mesh[];
}

export interface RooftopBuildOptions {
  quality?: 'low' | 'medium' | 'high';
  isMobile?: boolean;
  isSoftwareGl?: boolean;
}

export interface RooftopWorld {
  map: MapDefinition;
  worldRoot: TransformNode;
  hemiLight: HemisphericLight;
  sunLight: DirectionalLight;
  shadowGenerator: ShadowGenerator | null;
  mirrorTexture: MirrorTexture | null;
  puddleMesh: Mesh | null;
  crumbPositions: Array<{ x: number; z: number }>;
  crumbClusters: CrumbCluster[];
  wirePerchPoints: Array<{ x: number; y: number; z: number }>;
  registerReflectiveMeshes: (meshes: AbstractMesh[]) => void;
  unregisterReflectiveMeshes: (meshes: AbstractMesh[]) => void;
  setPlanarReflectionsEnabled: (enabled: boolean) => void;
  updateEffects: (
    dt: number,
    focusX: number,
    focusY: number,
    focusZ: number,
    elapsedSec: number,
  ) => void;
  dispose: () => void;
}

interface RainDropState {
  ox: number;
  y: number;
  oz: number;
  speed: number;
  len: number;
}

interface SplashState {
  mesh: Mesh;
  age: number;
  duration: number;
  maxScale: number;
}

interface DriftMistState {
  mesh: Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  speedX: number;
  speedZ: number;
  phase: number;
}

interface ShaftState {
  mesh: Mesh;
  baseAlpha: number;
  phase: number;
}

/**
 * Builds any of the 5 playable rooftop worlds in Babylon.js with:
 * 1. Physically-Based Rendering (PBR) textures (Albedo + Normal + Metallic-Roughness + Sky IBL)
 * 2. Real-time Planar Reflections (MirrorTexture) across organic rooftop rainwater puddles
 * 3. Emissive architectural accents, lit skyline windows & pulsing beacons (paired with Bloom)
 * 4. Volumetric Exponential2 Fog, angled Volumetric God-Ray light shafts & drifting chasm mist
 * 5. Dynamic map-specific 3D Rain streaks & wet rooftop splash ripples (when rainIntensity > 0)
 */
export function buildRooftopWorld(
  scene: Scene,
  isSoftwareGl: boolean,
  map: MapDefinition = MAPS.downtown,
  options: RooftopBuildOptions = {},
): RooftopWorld {
  const quality = options.quality ?? (options.isMobile ? 'medium' : 'high');
  const isMobile = options.isMobile ?? false;
  const featureFlags: GraphicsFeatureFlags = getGraphicsFeatureFlags(
    quality,
    isMobile,
    isSoftwareGl,
  );

  const worldRoot = new TransformNode(`world_${map.id}`, scene);
  const ownedMeshes: Mesh[] = [];
  const ownedMaterials: Material[] = [];
  const ownedTextures: BaseTexture[] = [];
  const reflectiveStaticMeshes: AbstractMesh[] = [];

  const trackMesh = (m: Mesh, freezeStatic = true, reflectInMirror = false): Mesh => {
    m.parent = worldRoot;
    ownedMeshes.push(m);
    if (reflectInMirror) {
      reflectiveStaticMeshes.push(m);
    }
    if (freezeStatic) {
      m.computeWorldMatrix(true);
    }
    return m;
  };

  const trackMat = <T extends Material>(m: T): T => {
    ownedMaterials.push(m);
    return m;
  };

  const trackTex = <T extends BaseTexture>(t: T): T => {
    ownedTextures.push(t);
    return t;
  };

  // ==================== ATMOSPHERE: VOLUMETRIC EXP2 FOG & SKY IBL ====================
  scene.clearColor = new Color4(map.skyColor[0], map.skyColor[1], map.skyColor[2], 1.0);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogColor = new Color3(map.fogColor[0], map.fogColor[1], map.fogColor[2]);
  scene.fogDensity = map.fogDensity;

  // Procedural Sky/Horizon/Ground CubeTexture IBL for physically-based metallic & wet reflections
  const envTex = trackTex(
    createProceduralSkyEnvTexture(
      scene,
      map.skyColor,
      map.fogColor,
      map.hemiGround,
      map.sunDir,
      map.sunColor,
    ),
  );
  scene.environmentTexture = envTex;
  scene.environmentIntensity = map.id === 'neon_district' ? 0.92 : 0.84;

  const hemi = new HemisphericLight(`hemi_${map.id}`, new Vector3(0.15, 1, -0.2), scene);
  hemi.intensity = map.hemiIntensity * 0.92;
  hemi.diffuse = new Color3(map.hemiSky[0], map.hemiSky[1], map.hemiSky[2]);
  hemi.groundColor = new Color3(map.hemiGround[0], map.hemiGround[1], map.hemiGround[2]);

  const sun = new DirectionalLight(
    `sun_${map.id}`,
    new Vector3(map.sunDir[0], map.sunDir[1], map.sunDir[2]).normalize(),
    scene,
  );
  sun.position = new Vector3(-map.sunDir[0] * 45, 38, -map.sunDir[2] * 45);
  sun.intensity = map.sunIntensity * 1.15;
  sun.diffuse = new Color3(map.sunColor[0], map.sunColor[1], map.sunColor[2]);
  sun.specular = new Color3(map.sunColor[0], map.sunColor[1], map.sunColor[2]);

  let shadowGenerator: ShadowGenerator | null = null;
  if (!isSoftwareGl && !isMobile) {
    shadowGenerator = new ShadowGenerator(1024, sun);
    shadowGenerator.useBlurExponentialShadowMap = true;
    shadowGenerator.blurKernel = 12;
    shadowGenerator.bias = 0.0008;
    shadowGenerator.darkness = 0.36;
  }

  const addShadowCaster = (mesh: Mesh): void => {
    if (shadowGenerator) {
      shadowGenerator.addShadowCaster(mesh, false);
    }
  };

  // ==================== 1. PBR MATERIALS (ALBEDO + NORMAL + METALLIC-ROUGHNESS) ====================
  const configurePbrCommon = (mat: PBRMaterial): PBRMaterial => {
    mat.enableSpecularAntiAliasing = true;
    mat.environmentIntensity = 0.9;
    return mat;
  };

  // Rooftop Concrete Slab PBR (with dampness clearCoat & procedural normal/MR maps)
  const roofMat = trackMat(configurePbrCommon(new PBRMaterial(`roofSlabPbr_${map.id}`, scene)));
  roofMat.albedoTexture = trackTex(createConcreteRoofTexture(scene));
  roofMat.albedoColor = Color3.FromHexString(map.roofTintHex);
  const roofBump = trackTex(createConcreteNormalTexture(scene));
  roofBump.level = 0.85;
  roofMat.bumpTexture = roofBump;
  roofMat.metallicTexture = trackTex(createConcreteMetallicRoughnessTexture(scene, map.wetness));
  roofMat.useRoughnessFromMetallicTextureAlpha = false;
  roofMat.useRoughnessFromMetallicTextureGreen = true;
  roofMat.useMetallnessFromMetallicTextureBlue = true;
  roofMat.metallic = 1.0;
  roofMat.roughness = 1.0;
  if (map.wetness > 0.45) {
    roofMat.clearCoat.isEnabled = true;
    roofMat.clearCoat.intensity = Math.min(0.85, (map.wetness - 0.3) * 0.95);
    roofMat.clearCoat.roughness = Math.max(0.08, 0.34 - map.wetness * 0.24);
  }

  // Concrete Trim & Parapet Caps PBR
  const concreteTrimMat = trackMat(
    configurePbrCommon(new PBRMaterial(`concreteTrimPbr_${map.id}`, scene)),
  );
  concreteTrimMat.albedoColor = Color3.FromHexString(map.penthouseTintHex).scale(0.86);
  concreteTrimMat.metallic = 0.05;
  concreteTrimMat.roughness = Math.max(0.32, 0.82 - map.wetness * 0.38);

  // Brick Parapet Wall PBR (Albedo + Normal Map)
  const brickMat = trackMat(configurePbrCommon(new PBRMaterial(`brickParapetPbr_${map.id}`, scene)));
  const brickTex = trackTex(createBrickParapetTexture(scene));
  brickTex.uScale = 16;
  brickTex.vScale = 1;
  brickMat.albedoTexture = brickTex;
  brickMat.albedoColor = Color3.FromHexString(map.parapetTintHex);
  const brickBump = trackTex(createBrickNormalTexture(scene));
  brickBump.level = 0.95;
  brickMat.bumpTexture = brickBump;
  brickMat.metallic = 0.04;
  brickMat.roughness = Math.max(0.42, 0.88 - map.wetness * 0.34);

  // Galvanized Steel HVAC Louver PBR (Albedo + Normal + Metallic-Roughness)
  const hvacSideMat = trackMat(configurePbrCommon(new PBRMaterial(`hvacSidePbr_${map.id}`, scene)));
  hvacSideMat.albedoTexture = trackTex(createHvacLouverTexture(scene));
  const hvacBump = trackTex(createHvacNormalTexture(scene));
  hvacBump.level = 0.9;
  hvacSideMat.bumpTexture = hvacBump;
  hvacSideMat.metallicTexture = trackTex(createHvacMetallicRoughnessTexture(scene));
  hvacSideMat.useRoughnessFromMetallicTextureAlpha = false;
  hvacSideMat.useRoughnessFromMetallicTextureGreen = true;
  hvacSideMat.useMetallnessFromMetallicTextureBlue = true;
  hvacSideMat.metallic = 1.0;
  hvacSideMat.roughness = 1.0;

  const hvacTopMat = trackMat(configurePbrCommon(new PBRMaterial(`hvacTopPbr_${map.id}`, scene)));
  hvacTopMat.albedoColor = Color3.FromHexString('#9aa4b0');
  hvacTopMat.metallic = 0.72;
  hvacTopMat.roughness = Math.max(0.18, 0.44 - map.wetness * 0.22);

  // Architectural Formwork Penthouse Wall PBR
  const penthouseMat = trackMat(
    configurePbrCommon(new PBRMaterial(`penthousePbr_${map.id}`, scene)),
  );
  penthouseMat.albedoTexture = trackTex(createPenthouseWallTexture(scene));
  penthouseMat.albedoColor = Color3.FromHexString(map.penthouseTintHex);
  const pentBump = trackTex(createPenthouseNormalTexture(scene));
  pentBump.level = 0.78;
  penthouseMat.bumpTexture = pentBump;
  penthouseMat.metallic = 0.06;
  penthouseMat.roughness = Math.max(0.36, 0.8 - map.wetness * 0.34);

  // Brushed Steel Utility Door PBR
  const doorMat = trackMat(configurePbrCommon(new PBRMaterial(`penthouseDoorPbr_${map.id}`, scene)));
  doorMat.albedoColor = Color3.FromHexString('#576270');
  doorMat.metallic = 0.78;
  doorMat.roughness = Math.max(0.22, 0.42 - map.wetness * 0.14);

  // Wooden / Planter Crate PBR
  const crateMat = trackMat(configurePbrCommon(new PBRMaterial(`cratePbr_${map.id}`, scene)));
  crateMat.albedoColor = Color3.FromHexString(map.crateHex);
  crateMat.metallic = 0.06;
  crateMat.roughness = Math.max(0.45, 0.84 - map.wetness * 0.26);

  // Dark Structural Steel PBR (Poles, Frames, Straps)
  const darkSteelMat = trackMat(
    configurePbrCommon(new PBRMaterial(`darkSteelPbr_${map.id}`, scene)),
  );
  darkSteelMat.albedoColor = Color3.FromHexString('#313842');
  darkSteelMat.metallic = 0.86;
  darkSteelMat.roughness = Math.max(0.18, 0.38 - map.wetness * 0.16);

  // Power Cables
  const wireMat = trackMat(new StandardMaterial(`wireMat_${map.id}`, scene));
  wireMat.diffuseColor = Color3.FromHexString('#1e2329');
  wireMat.emissiveColor =
    map.id === 'neon_district'
      ? Color3.FromHexString('#1d4ed8')
      : Color3.FromHexString('#0b0e12');

  // Emissive Accent Material (Triggers crisp Emissive Bloom on rooftop beacons & trims!)
  const beaconColor = Color3.FromHexString(map.beaconColorHex);
  const beaconMat = trackMat(new StandardMaterial(`beaconEmissiveMat_${map.id}`, scene));
  beaconMat.diffuseColor = beaconColor;
  beaconMat.emissiveColor = beaconColor.scale(map.id === 'neon_district' ? 2.1 : 1.75);
  beaconMat.disableLighting = true;

  const neonTrimAccent =
    map.id === 'neon_district'
      ? Color3.FromHexString('#f472b6')
      : map.id === 'sunset_dock'
        ? Color3.FromHexString('#fbbf24')
        : map.id === 'industrial_mill'
          ? Color3.FromHexString('#f59e0b')
          : map.id === 'garden_terrace'
            ? Color3.FromHexString('#6ee7b7')
            : Color3.FromHexString('#bae6fd');
  const trimLightMat = trackMat(new StandardMaterial(`trimEmissiveMat_${map.id}`, scene));
  trimLightMat.diffuseColor = neonTrimAccent;
  trimLightMat.emissiveColor = neonTrimAccent.scale(
    map.id === 'neon_district' ? 1.85 : map.id === 'sunset_dock' ? 1.45 : 1.15,
  );
  trimLightMat.disableLighting = true;

  const brickDebrisMat = trackMat(
    configurePbrCommon(new PBRMaterial(`brickDebrisPbr_${map.id}`, scene)),
  );
  brickDebrisMat.albedoColor = Color3.FromHexString('#9a5443');
  brickDebrisMat.metallic = 0.03;
  brickDebrisMat.roughness = 0.85;

  const crumbMat = trackMat(new StandardMaterial(`crumbMat_${map.id}`, scene));
  crumbMat.diffuseColor = Color3.FromHexString('#e8d49c');
  crumbMat.specularColor = new Color3(0.08, 0.08, 0.06);

  const crustMat = trackMat(new StandardMaterial(`breadCrustMat_${map.id}`, scene));
  crustMat.diffuseColor = Color3.FromHexString('#c48b47');
  crustMat.specularColor = Color3.FromHexString('#1e150a');

  // ==================== BASE ROOFTOP GEOMETRY ====================
  const roofW = map.roofHalfW * 2;
  const roofD = map.roofHalfD * 2;

  const floor = trackMesh(
    MeshBuilder.CreateGround('roofFloor', { width: roofW, height: roofD, subdivisions: 1 }, scene),
    true,
    false,
  );
  floor.material = roofMat;
  floor.receiveShadows = true;

  const buildingShaft = trackMesh(
    MeshBuilder.CreateBox(
      'mainBuildingShaft',
      { width: roofW + 0.6, height: 28, depth: roofD + 0.6 },
      scene,
    ),
    true,
    false,
  );
  buildingShaft.position.y = -14.02;
  buildingShaft.material = concreteTrimMat;

  // Perimeter Parapet Walls with Coping Caps
  const parapetH = 0.82;
  const parapetT = 0.68;
  const parapetSpecs = [
    { name: 'parapetN', w: roofW + 0.4, d: parapetT, x: 0, z: map.roofHalfD - parapetT * 0.5 },
    { name: 'parapetS', w: roofW + 0.4, d: parapetT, x: 0, z: -map.roofHalfD + parapetT * 0.5 },
    { name: 'parapetE', w: parapetT, d: roofD, x: map.roofHalfW - parapetT * 0.5, z: 0 },
    { name: 'parapetW', w: parapetT, d: roofD, x: -map.roofHalfW + parapetT * 0.5, z: 0 },
  ];

  for (const spec of parapetSpecs) {
    const wall = trackMesh(
      MeshBuilder.CreateBox(spec.name, { width: spec.w, height: parapetH, depth: spec.d }, scene),
      true,
      true,
    );
    wall.position.set(spec.x, parapetH * 0.5, spec.z);
    wall.material = brickMat;
    wall.receiveShadows = true;
    addShadowCaster(wall);

    const cap = trackMesh(
      MeshBuilder.CreateBox(
        `${spec.name}_cap`,
        { width: spec.w + 0.08, height: 0.12, depth: spec.d + 0.08 },
        scene,
      ),
      true,
      true,
    );
    cap.position.set(spec.x, parapetH + 0.06, spec.z);
    cap.material = concreteTrimMat;
    cap.receiveShadows = true;
    addShadowCaster(cap);
  }

  // ==================== COVER OBSTACLES + EMISSIVE BEACONS & TRIM ====================
  const beaconMeshes: Mesh[] = [];

  for (const ob of map.obstacles) {
    const w = ob.maxX - ob.minX;
    const d = ob.maxZ - ob.minZ;
    const cx = (ob.minX + ob.maxX) * 0.5;
    const cz = (ob.minZ + ob.maxZ) * 0.5;

    if (ob.kind === 'penthouse') {
      const box = trackMesh(
        MeshBuilder.CreateBox(ob.id, { width: w, height: ob.height, depth: d }, scene),
        true,
        true,
      );
      box.position.set(cx, ob.height * 0.5, cz);
      box.material = penthouseMat;
      box.receiveShadows = true;
      addShadowCaster(box);

      const roofCap = trackMesh(
        MeshBuilder.CreateBox(
          `${ob.id}_cap`,
          { width: w + 0.25, height: 0.2, depth: d + 0.25 },
          scene,
        ),
        true,
        true,
      );
      roofCap.position.set(cx, ob.height + 0.1, cz);
      roofCap.material = concreteTrimMat;
      addShadowCaster(roofCap);

      // Architectural glowing emissive cornice trim (subtle on daylight maps, vivid on neon/sunset!)
      const cornice = trackMesh(
        MeshBuilder.CreateBox(
          `${ob.id}_emissiveTrim`,
          { width: w + 0.3, height: 0.09, depth: d + 0.3 },
          scene,
        ),
        true,
        true,
      );
      cornice.position.set(cx, ob.height - 0.08, cz);
      cornice.material = trimLightMat;
      cornice.isPickable = false;

      const doorFrame = trackMesh(
        MeshBuilder.CreateBox(
          `${ob.id}_doorFrame`,
          { width: 0.14, height: 2.35, depth: 1.48 },
          scene,
        ),
        true,
        true,
      );
      doorFrame.position.set(ob.maxX + 0.02, 1.18, cz + 0.2);
      doorFrame.material = darkSteelMat;

      const doorLeaf = trackMesh(
        MeshBuilder.CreateBox(
          `${ob.id}_doorLeaf`,
          { width: 0.18, height: 2.2, depth: 1.28 },
          scene,
        ),
        true,
        true,
      );
      doorLeaf.position.set(ob.maxX + 0.04, 1.12, cz + 0.2);
      doorLeaf.material = doorMat;

      // Glowing doorway bulkhead lamp above penthouse door (bloom highlight!)
      const doorLamp = trackMesh(
        MeshBuilder.CreateBox(
          `${ob.id}_doorLamp`,
          { width: 0.14, height: 0.12, depth: 0.54 },
          scene,
        ),
        true,
        true,
      );
      doorLamp.position.set(ob.maxX + 0.09, 2.52, cz + 0.2);
      doorLamp.material = beaconMat;
      doorLamp.isPickable = false;

      const mast = trackMesh(
        MeshBuilder.CreateCylinder(
          `${ob.id}_mast`,
          { diameter: 0.07, height: 3.2, tessellation: 6 },
          scene,
        ),
        true,
        true,
      );
      mast.position.set(cx - w * 0.2, ob.height + 1.6, cz - d * 0.2);
      mast.material = darkSteelMat;

      const crossBar = trackMesh(
        MeshBuilder.CreateBox(
          `${ob.id}_crossBar`,
          { width: 1.4, height: 0.05, depth: 0.05 },
          scene,
        ),
        true,
        true,
      );
      crossBar.position.set(cx - w * 0.2, ob.height + 2.65, cz - d * 0.2);
      crossBar.material = darkSteelMat;

      // Pulsing aviation warning beacon orb atop mast (catches Emissive Bloom & Puddle Mirror!)
      const beacon = trackMesh(
        MeshBuilder.CreateSphere(`${ob.id}_beacon`, { diameter: 0.3, segments: 8 }, scene),
        false,
        true,
      );
      beacon.position.set(cx - w * 0.2, ob.height + 3.26, cz - d * 0.2);
      beacon.material = beaconMat;
      beacon.isPickable = false;
      beaconMeshes.push(beacon);
    } else if (ob.kind === 'hvac_large' || ob.kind === 'hvac_tall') {
      const unit = trackMesh(
        MeshBuilder.CreateBox(ob.id, { width: w, height: ob.height - 0.12, depth: d }, scene),
        true,
        true,
      );
      unit.position.set(cx, (ob.height - 0.12) * 0.5, cz);
      unit.material = hvacSideMat;
      unit.receiveShadows = true;
      addShadowCaster(unit);

      const topLid = trackMesh(
        MeshBuilder.CreateBox(
          `${ob.id}_top`,
          { width: w + 0.08, height: 0.12, depth: d + 0.08 },
          scene,
        ),
        true,
        true,
      );
      topLid.position.set(cx, ob.height - 0.06, cz);
      topLid.material = hvacTopMat;
      topLid.receiveShadows = true;
      addShadowCaster(topLid);

      const fanRing = trackMesh(
        MeshBuilder.CreateCylinder(
          `${ob.id}_fan`,
          { diameter: Math.min(w, d) * 0.58, height: 0.06, tessellation: 10 },
          scene,
        ),
        true,
        true,
      );
      fanRing.position.set(cx, ob.height + 0.03, cz);
      fanRing.material = darkSteelMat;
    } else if (ob.kind === 'crate') {
      const crate = trackMesh(
        MeshBuilder.CreateBox(ob.id, { width: w, height: ob.height, depth: d }, scene),
        true,
        true,
      );
      crate.position.set(cx, ob.height * 0.5, cz);
      crate.convertToFlatShadedMesh();
      crate.material = crateMat;
      crate.receiveShadows = true;
      addShadowCaster(crate);

      const strap = trackMesh(
        MeshBuilder.CreateBox(
          `${ob.id}_strap`,
          { width: w + 0.03, height: 0.12, depth: d + 0.03 },
          scene,
        ),
        true,
        true,
      );
      strap.position.set(cx, ob.height * 0.5, cz);
      strap.material = darkSteelMat;
    }
  }

  // ==================== UTILITY POLES, LAMPS & OVERHEAD POWER CABLES ====================
  const wirePerchPoints: Array<{ x: number; y: number; z: number }> = [];
  map.poles.forEach((p, i) => {
    const pole = trackMesh(
      MeshBuilder.CreateCylinder(
        `utilityPole_${i}`,
        { diameter: 0.15, height: p.height, tessellation: 6 },
        scene,
      ),
      true,
      true,
    );
    pole.position.set(p.x, p.height * 0.5, p.z);
    pole.material = darkSteelMat;
    addShadowCaster(pole);

    const arm = trackMesh(
      MeshBuilder.CreateBox(
        `utilityArm_${i}`,
        { width: 1.2, height: 0.09, depth: 0.09 },
        scene,
      ),
      true,
      true,
    );
    arm.position.set(p.x, p.height - 0.35, p.z);
    arm.material = darkSteelMat;

    // Emissive pole-top beacon/floodlamp fixture (glows crisply in Bloom & reflects in wet puddles!)
    const lamp = trackMesh(
      MeshBuilder.CreateBox(
        `utilityLamp_${i}`,
        { width: 0.34, height: 0.12, depth: 0.22 },
        scene,
      ),
      true,
      true,
    );
    lamp.position.set(p.x, p.height + 0.05, p.z);
    lamp.material = i % 2 === 0 ? beaconMat : trimLightMat;
    lamp.isPickable = false;
  });

  for (const w of map.wires) {
    const pts: Vector3[] = [];
    const segs = 16;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = evaluateWirePoint(w, t);
      pts.push(new Vector3(p.x, p.y, p.z));
      if (i === 5 || i === 11) {
        wirePerchPoints.push({ x: p.x, y: p.y, z: p.z });
      }
    }
    const wire = trackMesh(
      MeshBuilder.CreateTube(
        `wire_${w.id}`,
        { path: pts, radius: 0.04, tessellation: 5 },
        scene,
      ),
      true,
      false,
    );
    wire.material = wireMat;
    wire.isPickable = false;
  }

  // ==================== EDIBLE BREAD CRUMBS & DEBRIS ====================
  const crumbPositions: Array<{ x: number; z: number }> = [];
  const crumbClusters: CrumbCluster[] = [];

  map.crumbSeeds.forEach(([cx, cz], idx) => {
    if (!isPointClearOfObstacles(cx, cz, 0.5, map.obstacles, map.roofHalfW, map.roofHalfD)) {
      return;
    }
    crumbPositions.push({ x: cx, z: cz });
    const clusterMeshes: Mesh[] = [];

    const breadPiece = trackMesh(
      MeshBuilder.CreateBox(
        `bread_${idx}`,
        { width: 0.2, height: 0.065, depth: 0.16 },
        scene,
      ),
      false,
      false,
    );
    breadPiece.position.set(cx, 0.036, cz);
    breadPiece.rotation.y = idx * 0.9;
    breadPiece.material = crustMat;
    breadPiece.isPickable = false;
    clusterMeshes.push(breadPiece);

    for (let k = 0; k < 3; k++) {
      const angle = k * 2.1 + idx;
      const rad = 0.18 + (k % 2) * 0.13;
      const crumb = trackMesh(
        MeshBuilder.CreateSphere(
          `crumb_${idx}_${k}`,
          { diameter: 0.11 + (k === 0 ? 0.02 : 0), segments: 8 },
          scene,
        ),
        false,
        false,
      );
      crumb.position.set(cx + Math.cos(angle) * rad, 0.035, cz + Math.sin(angle) * rad);
      crumb.scaling.set(1.2, 0.55, 0.9);
      crumb.material = crumbMat;
      crumb.isPickable = false;
      clusterMeshes.push(crumb);
    }

    crumbClusters.push({
      id: idx,
      x: cx,
      z: cz,
      available: true,
      respawnTimer: 0,
      meshes: clusterMeshes,
    });
  });

  const looseBricks = [
    [-map.roofHalfW + 3.2, 8.2, 0.3],
    [-map.roofHalfW + 4.5, -map.roofHalfD + 4.2, 1.1],
    [map.roofHalfW - 4.0, -5.6, 0.7],
    [8.2, map.roofHalfD - 3.4, 2.2],
    [-6.5, map.roofHalfD - 3.2, 0.5],
  ];
  looseBricks.forEach(([bx, bz, rot], i) => {
    const brick = trackMesh(
      MeshBuilder.CreateBox(
        `looseBrick_${i}`,
        { width: 0.34, height: 0.14, depth: 0.18 },
        scene,
      ),
      true,
      false,
    );
    brick.position.set(bx, 0.07, bz);
    brick.rotation.y = rot;
    brick.material = brickDebrisMat;
    brick.isPickable = false;
  });

  // ==================== SURROUNDING OUTER BUILDINGS (PBR + WINDOW EMISSIVE BLOOM) ====================
  const litProb =
    map.id === 'neon_district'
      ? 0.62
      : map.id === 'sunset_dock'
        ? 0.38
        : map.id === 'industrial_mill'
          ? 0.28
          : 0.14;
  const emissiveBoost =
    map.id === 'neon_district'
      ? 1.55
      : map.id === 'sunset_dock'
        ? 1.05
        : map.id === 'industrial_mill'
          ? 0.7
          : 0.25;

  const facadeMats = map.facadePalettes.map(([wallHex, winHex], idx) => {
    const cols = 4 + (idx % 2);
    const rows = 8 + (idx % 3);
    const m = trackMat(configurePbrCommon(new PBRMaterial(`cityPbr_${map.id}_${idx}`, scene)));
    m.albedoTexture = trackTex(
      createCityFacadeTexture(scene, `cityTex_${map.id}_${idx}`, wallHex, winHex, cols, rows),
    );
    m.metallic = 0.22;
    m.roughness = Math.max(0.32, 0.72 - map.wetness * 0.25);

    const emissiveHex =
      map.id === 'sunset_dock'
        ? '#fde68a'
        : map.id === 'industrial_mill'
          ? '#fbbf24'
          : map.id === 'neon_district'
            ? winHex
            : '#e0f2fe';
    m.emissiveTexture = trackTex(
      createCityFacadeEmissiveTexture(
        scene,
        `cityEmissive_${map.id}_${idx}`,
        emissiveHex,
        cols,
        rows,
        litProb,
      ),
    );
    m.emissiveColor = Color3.White();
    m.emissiveIntensity = emissiveBoost;
    return m;
  });

  for (const b of map.outerBuildings) {
    const bodyHeight = Math.max(4, b.topY - b.baseY);
    const bldg = trackMesh(
      MeshBuilder.CreateBox(
        `outer_${b.id}`,
        { width: b.width, height: bodyHeight, depth: b.depth },
        scene,
      ),
      true,
      true,
    );
    bldg.position.set(b.x, b.baseY + bodyHeight * 0.5, b.z);
    bldg.material = facadeMats[b.matIdx % facadeMats.length];
    bldg.isPickable = false;

    const cap = trackMesh(
      MeshBuilder.CreateBox(
        `outerCap_${b.id}`,
        { width: b.width + 0.35, height: 0.45, depth: b.depth + 0.35 },
        scene,
      ),
      true,
      false,
    );
    cap.position.set(b.x, b.topY - 0.225, b.z);
    cap.material = concreteTrimMat;
    cap.receiveShadows = true;
    cap.isPickable = false;

    if (b.perchable && b.topY <= 9) {
      const miniBox = trackMesh(
        MeshBuilder.CreateBox(
          `outerProp_${b.id}`,
          { width: 2.2, height: 1.1, depth: 1.8 },
          scene,
        ),
        true,
        false,
      );
      miniBox.position.set(b.x + b.width * 0.22, b.topY + 0.55, b.z - b.depth * 0.18);
      miniBox.material = hvacTopMat;
      miniBox.isPickable = false;
    }

    // Distant skyline aviation crown light on tall towers (gleams through bloom & fog!)
    if (b.topY >= 14) {
      const crown = trackMesh(
        MeshBuilder.CreateBox(
          `skyCrown_${b.id}`,
          { width: b.width * 0.72, height: 0.35, depth: 0.35 },
          scene,
        ),
        true,
        true,
      );
      crown.position.set(b.x, b.topY + 0.35, b.z - b.depth * 0.45);
      crown.material = trimLightMat;
      crown.isPickable = false;
    }
  }

  // Distant street floor far below
  const streetPlane = trackMesh(
    MeshBuilder.CreateGround('cityGroundBelow', { width: 320, height: 320, subdivisions: 1 }, scene),
    true,
    false,
  );
  streetPlane.position.y = -22;
  const streetMat = trackMat(new StandardMaterial(`cityGroundMat_${map.id}`, scene));
  streetMat.diffuseColor =
    map.id === 'neon_district'
      ? Color3.FromHexString('#182030')
      : Color3.FromHexString('#747b84');
  streetMat.specularColor = Color3.Black();
  streetPlane.material = streetMat;
  streetPlane.isPickable = false;

  // ==================== 2. PLANAR REFLECTIONS (MIRRORTEXTURE ON ROOFTOP PUDDLES) ====================
  let mirrorTexture: MirrorTexture | null = null;
  let puddleMesh: Mesh | null = null;
  const dynamicReflectiveSet = new Set<AbstractMesh>();

  const mirrorY = 0.015;
  mirrorTexture = new MirrorTexture(
    `roofPlanarMirror_${map.id}`,
    featureFlags.mirrorResolution,
    scene,
    true,
  );
  mirrorTexture.mirrorPlane = new Plane(0, -1, 0, -mirrorY);
  mirrorTexture.level = Math.min(0.95, 0.42 + map.wetness * 0.56);
  mirrorTexture.adaptiveBlurKernel = map.wetness > 0.7 ? 10 : 14;
  mirrorTexture.refreshRate = featureFlags.mirrorRefreshRate;
  mirrorTexture.renderList = [...reflectiveStaticMeshes];
  trackTex(mirrorTexture);

  const puddleMaskTex = trackTex(createPuddleMaskTexture(scene, map.wetness));
  const puddleMat = trackMat(new StandardMaterial(`puddlePlanarMat_${map.id}`, scene));
  puddleMat.diffuseColor = Color3.FromHexString(map.roofTintHex).scale(0.18);
  puddleMat.emissiveColor = new Color3(0.03, 0.04, 0.06);
  puddleMat.specularColor = new Color3(0.5, 0.55, 0.65);
  puddleMat.specularPower = 72;
  puddleMat.reflectionTexture = mirrorTexture;
  puddleMat.opacityTexture = puddleMaskTex;
  puddleMat.alpha = Math.min(0.88, 0.38 + map.wetness * 0.52);
  puddleMat.needDepthPrePass = false;
  puddleMat.zOffset = -2;

  puddleMesh = trackMesh(
    MeshBuilder.CreateGround(
      `puddlePlanarPlane_${map.id}`,
      { width: roofW - 1.5, height: roofD - 1.5, subdivisions: 1 },
      scene,
    ),
    true,
    false,
  );
  puddleMesh.position.y = mirrorY;
  puddleMesh.material = puddleMat;
  puddleMesh.isPickable = false;
  puddleMesh.receiveShadows = false;
  puddleMesh.setEnabled(featureFlags.planarReflections);

  const registerReflectiveMeshes = (meshes: AbstractMesh[]): void => {
    if (!mirrorTexture || !mirrorTexture.renderList) return;
    for (const m of meshes) {
      if (!dynamicReflectiveSet.has(m)) {
        dynamicReflectiveSet.add(m);
        mirrorTexture.renderList.push(m);
      }
    }
  };

  const unregisterReflectiveMeshes = (meshes: AbstractMesh[]): void => {
    if (!mirrorTexture || !mirrorTexture.renderList) return;
    let changed = false;
    for (const m of meshes) {
      if (dynamicReflectiveSet.delete(m)) {
        changed = true;
      }
    }
    if (changed) {
      mirrorTexture.renderList = [
        ...reflectiveStaticMeshes,
        ...Array.from(dynamicReflectiveSet),
      ];
    }
  };

  const setPlanarReflectionsEnabled = (enabled: boolean): void => {
    if (puddleMesh) {
      puddleMesh.setEnabled(enabled);
    }
    if (mirrorTexture) {
      mirrorTexture.refreshRate = enabled
        ? featureFlags.mirrorRefreshRate
        : -1; // stop rendering when disabled on low quality
    }
  };

  // ==================== 4. VOLUMETRIC FOG: DRIFTING CHASM MIST & GOD-RAY SHAFTS ====================
  const mistStates: DriftMistState[] = [];
  const shaftStates: ShaftState[] = [];

  const mistTex = trackTex(createVolumetricMistTexture(scene));
  const mistMat = trackMat(new StandardMaterial(`volMistMat_${map.id}`, scene));
  mistMat.diffuseTexture = mistTex;
  mistMat.useAlphaFromDiffuseTexture = true;
  mistMat.emissiveColor = new Color3(map.fogColor[0], map.fogColor[1], map.fogColor[2]);
  mistMat.diffuseColor = Color3.Black();
  mistMat.disableLighting = true;
  mistMat.backFaceCulling = false;
  mistMat.alpha = map.id === 'industrial_mill' ? 0.34 : map.id === 'neon_district' ? 0.24 : 0.2;
  mistMat.needDepthPrePass = false;

  // Drifting volumetric fog sheets hovering in the urban chasm around the rooftop perimeter
  const mistPlacements: Array<[number, number, number, number, number]> = [
    [0, -4.5, map.roofHalfD + 16, 68, 22],
    [-map.roofHalfW - 16, -3.5, 4, 58, 20],
    [map.roofHalfW + 16, -3.8, -2, 58, 20],
    [0, -5.2, -map.roofHalfD - 16, 64, 22],
    [-18, 2.8, map.roofHalfD + 28, 54, 18],
    [20, 3.2, map.roofHalfD + 26, 54, 18],
  ];
  mistPlacements.forEach(([mx, my, mz, mw, mh], idx) => {
    const plane = trackMesh(
      MeshBuilder.CreatePlane(`volMist_${idx}`, { width: mw, height: mh }, scene),
      false,
      false,
    );
    plane.position.set(mx, my, mz);
    plane.billboardMode = Mesh.BILLBOARDMODE_Y;
    plane.material = mistMat;
    plane.isPickable = false;
    plane.renderingGroupId = 0;
    mistStates.push({
      mesh: plane,
      baseX: mx,
      baseY: my,
      baseZ: mz,
      speedX: (idx % 2 === 0 ? 1 : -1) * (0.45 + idx * 0.08),
      speedZ: (idx % 3 === 0 ? 0.25 : -0.2),
      phase: idx * 1.17,
    });
  });

  // Volumetric angled God-Ray light shafts streaming from the sun / skyline beacons
  const beamTex = trackTex(createVolumetricBeamTexture(scene));
  const sunYaw = Math.atan2(-map.sunDir[0], -map.sunDir[2]);
  const shaftCount = featureFlags.volumetricShaftCount;

  for (let i = 0; i < shaftCount; i++) {
    const shaftMat = trackMat(new StandardMaterial(`volShaftMat_${map.id}_${i}`, scene));
    shaftMat.diffuseTexture = beamTex;
    shaftMat.useAlphaFromDiffuseTexture = true;
    shaftMat.emissiveColor = new Color3(
      map.volumetricLightColor[0],
      map.volumetricLightColor[1],
      map.volumetricLightColor[2],
    );
    shaftMat.diffuseColor = Color3.Black();
    shaftMat.disableLighting = true;
    shaftMat.backFaceCulling = false;
    shaftMat.alphaMode = Constants.ALPHA_ADD;
    const baseAlpha = map.volumetricLightAlpha * (0.7 + (i % 3) * 0.2);
    shaftMat.alpha = baseAlpha;

    const w = 5.5 + (i % 3) * 2.4;
    const h = 24 + (i % 2) * 8;
    const shaft = trackMesh(
      MeshBuilder.CreatePlane(`volShaft_${i}`, { width: w, height: h }, scene),
      false,
      false,
    );
    const angle = (i / Math.max(1, shaftCount)) * Math.PI * 1.5 - Math.PI * 0.75;
    const radius = 14 + (i % 4) * 8;
    shaft.position.set(
      Math.sin(angle) * radius,
      9.5 + (i % 3) * 2.2,
      Math.cos(angle) * radius + 4,
    );
    shaft.rotation.set(0.24, sunYaw + (i % 2 === 0 ? 0.15 : -0.15), -0.32);
    shaft.material = shaftMat;
    shaft.isPickable = false;
    shaftStates.push({ mesh: shaft, baseAlpha, phase: i * 0.93 });
  }

  // ==================== 5. MAP-SPECIFIC 3D RAIN & PUDDLE SPLASH RIPPLES ====================
  let rainMesh: Mesh | null = null;
  let rainMatrices: Float32Array | null = null;
  const rainDrops: RainDropState[] = [];
  const splashes: SplashState[] = [];
  const rainIntensity = map.rainIntensity;
  const rainSpanXZ = 36;
  const rainSpanY = 18;
  const rainWindX = map.id === 'industrial_mill' ? 2.4 : 1.1;
  const rainWindZ = map.id === 'neon_district' ? -0.9 : 0.6;

  if (rainIntensity > 0.01) {
    const dropCount = Math.max(
      70,
      Math.round(featureFlags.rainDropCount * (0.45 + rainIntensity * 0.55)),
    );

    // Crossed double-plane rain streak so raindrops stay crisp from EVERY camera yaw angle (1 single draw call!)
    const pA = MeshBuilder.CreatePlane('rainBladeA', { width: 0.028, height: 1.0 }, scene);
    const pB = MeshBuilder.CreatePlane('rainBladeB', { width: 0.028, height: 1.0 }, scene);
    pB.rotation.y = Math.PI * 0.5;
    const mergedDrop = Mesh.MergeMeshes([pA, pB], true, true, undefined, false, false);
    if (mergedDrop) {
      mergedDrop.name = `rainField_${map.id}`;
      const rainMat = trackMat(new StandardMaterial(`rainMat_${map.id}`, scene));
      rainMat.diffuseColor = Color3.Black();
      rainMat.emissiveColor =
        map.id === 'neon_district'
          ? new Color3(0.65, 0.88, 1.0)
          : map.id === 'sunset_dock'
            ? new Color3(1.0, 0.86, 0.72)
            : new Color3(0.84, 0.9, 0.96);
      rainMat.disableLighting = true;
      rainMat.backFaceCulling = false;
      rainMat.alpha = Math.min(0.62, 0.28 + rainIntensity * 0.34);
      rainMat.alphaMode = Constants.ALPHA_ADD;
      mergedDrop.material = rainMat;
      mergedDrop.isPickable = false;
      mergedDrop.alwaysSelectAsActiveMesh = true;
      trackMesh(mergedDrop, false, false);
      rainMesh = mergedDrop;

      rainMatrices = new Float32Array(dropCount * 16);
      const tiltZ = -Math.atan2(rainWindX, 18);
      const tiltX = Math.atan2(rainWindZ, 18);
      const rotMat = Matrix.RotationYawPitchRoll(0, tiltX, tiltZ);

      for (let i = 0; i < dropCount; i++) {
        const drop: RainDropState = {
          ox: (Math.random() - 0.5) * rainSpanXZ,
          y: Math.random() * rainSpanY,
          oz: (Math.random() - 0.5) * rainSpanXZ,
          speed: (16 + Math.random() * 8) * (0.75 + rainIntensity * 0.35),
          len: (0.65 + Math.random() * 0.55) * (0.8 + rainIntensity * 0.3),
        };
        rainDrops.push(drop);
        const m = Matrix.Scaling(1, drop.len, 1)
          .multiply(rotMat)
          .multiply(Matrix.Translation(drop.ox, drop.y, drop.oz));
        m.copyToArray(rainMatrices, i * 16);
      }
      rainMesh.thinInstanceSetBuffer('matrix', rainMatrices, 16, false);
    }

    // Wet rooftop splash ripple rings popping continuously across puddles
    const splashTex = trackTex(createRainSplashTexture(scene));
    const splashMat = trackMat(new StandardMaterial(`rainSplashMat_${map.id}`, scene));
    splashMat.diffuseTexture = splashTex;
    splashMat.useAlphaFromDiffuseTexture = true;
    splashMat.emissiveColor =
      map.id === 'neon_district'
        ? new Color3(0.58, 0.86, 1.0)
        : new Color3(0.88, 0.94, 1.0);
    splashMat.diffuseColor = Color3.Black();
    splashMat.disableLighting = true;
    splashMat.alphaMode = Constants.ALPHA_ADD;
    splashMat.alpha = 0.55;

    const splashCount = Math.max(
      10,
      Math.round(featureFlags.rainSplashCount * (0.5 + rainIntensity * 0.5)),
    );
    const innerW = map.roofHalfW - 2.2;
    const innerD = map.roofHalfD - 2.2;

    for (let i = 0; i < splashCount; i++) {
      const ring = trackMesh(
        MeshBuilder.CreateGround(`rainSplash_${i}`, { width: 0.5, height: 0.5 }, scene),
        false,
        false,
      );
      ring.position.set(
        (Math.random() * 2 - 1) * innerW,
        0.024,
        (Math.random() * 2 - 1) * innerD,
      );
      ring.material = splashMat;
      ring.isPickable = false;
      splashes.push({
        mesh: ring,
        age: Math.random() * 0.6,
        duration: 0.34 + Math.random() * 0.28,
        maxScale: 0.75 + Math.random() * 0.75,
      });
    }
  }

  // Reusable scratch matrix for zero-GC rain updates
  const rainTiltZ = -Math.atan2(rainWindX, 18);
  const rainTiltX = Math.atan2(rainWindZ, 18);
  const rainBaseRot = Matrix.RotationYawPitchRoll(0, rainTiltX, rainTiltZ);
  const tmpScaleMat = Matrix.Identity();
  const tmpWorkMat = Matrix.Identity();

  const updateEffects = (
    dt: number,
    focusX: number,
    focusY: number,
    focusZ: number,
    elapsedSec: number,
  ): void => {
    const safeDt = Math.max(0, Math.min(0.08, dt));

    // 1. Pulse rooftop aviation beacons subtly
    if (beaconMeshes.length > 0) {
      const pulse = 0.85 + Math.sin(elapsedSec * 4.2) * 0.25;
      for (let i = 0; i < beaconMeshes.length; i++) {
        beaconMeshes[i].scaling.set(pulse, pulse, pulse);
      }
    }

    // 2. Gently drift volumetric chasm mist planes
    for (let i = 0; i < mistStates.length; i++) {
      const ms = mistStates[i];
      ms.mesh.position.x = ms.baseX + Math.sin(elapsedSec * 0.14 + ms.phase) * 4.2 * ms.speedX;
      ms.mesh.position.y = ms.baseY + Math.cos(elapsedSec * 0.19 + ms.phase) * 0.7;
      ms.mesh.position.z = ms.baseZ + Math.cos(elapsedSec * 0.11 + ms.phase) * 2.4 * ms.speedZ;
    }

    // 3. Subtle volumetric god-ray shimmer
    for (let i = 0; i < shaftStates.length; i++) {
      const sh = shaftStates[i];
      const mat = sh.mesh.material as StandardMaterial | null;
      if (mat) {
        mat.alpha = sh.baseAlpha * (0.82 + Math.sin(elapsedSec * 0.65 + sh.phase) * 0.18);
      }
    }

    // 4. Advance map-specific 3D falling rain streaks anchored around camera/player
    if (rainMesh && rainMatrices && rainDrops.length > 0) {
      const halfXZ = rainSpanXZ * 0.5;
      const baseY = Math.max(-1, focusY - 3);
      for (let i = 0; i < rainDrops.length; i++) {
        const d = rainDrops[i];
        d.y -= d.speed * safeDt;
        d.ox += rainWindX * safeDt;
        d.oz += rainWindZ * safeDt;

        if (d.y < 0) {
          d.y += rainSpanY;
          d.ox = (Math.random() - 0.5) * rainSpanXZ;
          d.oz = (Math.random() - 0.5) * rainSpanXZ;
        } else {
          if (d.ox > halfXZ) d.ox -= rainSpanXZ;
          else if (d.ox < -halfXZ) d.ox += rainSpanXZ;
          if (d.oz > halfXZ) d.oz -= rainSpanXZ;
          else if (d.oz < -halfXZ) d.oz += rainSpanXZ;
        }

        Matrix.ScalingToRef(1, d.len, 1, tmpScaleMat);
        tmpScaleMat.multiplyToRef(rainBaseRot, tmpWorkMat);
        tmpWorkMat.setTranslationFromFloats(focusX + d.ox, baseY + d.y, focusZ + d.oz);
        tmpWorkMat.copyToArray(rainMatrices, i * 16);
      }
      rainMesh.thinInstanceBufferUpdated('matrix');
    }

    // 5. Animate expanding puddle raindrop splash ripples
    if (splashes.length > 0) {
      const innerW = map.roofHalfW - 2.2;
      const innerD = map.roofHalfD - 2.2;
      for (let i = 0; i < splashes.length; i++) {
        const sp = splashes[i];
        sp.age += safeDt;
        if (sp.age >= sp.duration) {
          sp.age = 0;
          sp.mesh.position.set(
            (Math.random() * 2 - 1) * innerW,
            0.024,
            (Math.random() * 2 - 1) * innerD,
          );
        }
        const t = sp.age / sp.duration;
        const sc = 0.18 + t * sp.maxScale;
        sp.mesh.scaling.set(sc, 1, sc);
        sp.mesh.visibility = Math.max(0, 1 - t);
      }
    }
  };

  // Freeze static world geometry for high desktop & Android FPS
  for (const m of ownedMeshes) {
    if (
      !m.name.startsWith('crumb') &&
      !m.name.startsWith('bread') &&
      !m.name.includes('_beacon') &&
      !m.name.startsWith('volMist_') &&
      !m.name.startsWith('volShaft_') &&
      !m.name.startsWith('rainField_') &&
      !m.name.startsWith('rainSplash_')
    ) {
      m.freezeWorldMatrix();
    }
  }

  const dispose = (): void => {
    if (scene.environmentTexture === envTex) {
      scene.environmentTexture = null;
    }
    if (shadowGenerator) {
      shadowGenerator.dispose();
    }
    hemi.dispose();
    sun.dispose();
    for (const m of ownedMeshes) {
      m.dispose(false, false);
    }
    for (const mat of ownedMaterials) {
      mat.dispose(false, false);
    }
    for (const tex of ownedTextures) {
      tex.dispose();
    }
    worldRoot.dispose(false, false);
  };

  return {
    map,
    worldRoot,
    hemiLight: hemi,
    sunLight: sun,
    shadowGenerator,
    mirrorTexture,
    puddleMesh,
    crumbPositions,
    crumbClusters,
    wirePerchPoints,
    registerReflectiveMeshes,
    unregisterReflectiveMeshes,
    setPlanarReflectionsEnabled,
    updateEffects,
    dispose,
  };
}
