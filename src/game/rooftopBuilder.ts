import {
  Color3,
  Color4,
  DirectionalLight,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  Scene,
  ShadowGenerator,
  StandardMaterial,
  Vector3,
} from '@babylonjs/core';
import { ROOFTOP_OBSTACLES, ROOF_HALF_D, ROOF_HALF_W, isPointClearOfObstacles } from './rules';
import {
  createBrickParapetTexture,
  createCityFacadeTexture,
  createConcreteRoofTexture,
  createHvacLouverTexture,
  createPenthouseWallTexture,
} from './textures';

export interface CrumbCluster {
  id: number;
  x: number;
  z: number;
  available: boolean;
  respawnTimer: number;
  meshes: Mesh[];
}

export interface RooftopWorld {
  sunLight: DirectionalLight;
  shadowGenerator: ShadowGenerator | null;
  crumbPositions: Array<{ x: number; z: number }>;
  crumbClusters: CrumbCluster[];
  wirePerchPoints: Array<{ x: number; y: number; z: number }>;
}

/**
 * Builds the entire sunlit urban rooftop arena in Babylon.js matching the
 * Pigeon Agents reference video: concrete expansion-grid slab, brick parapet,
 * stairwell penthouse with steel door & antenna, louvered HVAC condensers,
 * overhead utility wires, bread crumbs, and blocky daytime city skyline.
 */
export function buildRooftopWorld(
  scene: Scene,
  isSoftwareGl: boolean,
): RooftopWorld {
  // Bright pale-blue afternoon sky & matching horizon fog
  scene.clearColor = new Color4(0.66, 0.77, 0.87, 1.0);
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogColor = new Color3(0.75, 0.82, 0.89);
  scene.fogStart = 55;
  scene.fogEnd = 165;

  // Cool sky / warm concrete bounce hemisphere fill light
  const hemi = new HemisphericLight('hemiFill', new Vector3(0.15, 1, -0.2), scene);
  hemi.intensity = 0.78;
  hemi.diffuse = new Color3(0.92, 0.96, 1.0);
  hemi.groundColor = new Color3(0.45, 0.47, 0.52);

  // Warm afternoon directional sun light
  const sun = new DirectionalLight(
    'sunKey',
    new Vector3(-0.55, -0.82, 0.48).normalize(),
    scene,
  );
  sun.position = new Vector3(26, 36, -24);
  sun.intensity = 1.05;
  sun.diffuse = new Color3(1.0, 0.96, 0.89);
  sun.specular = new Color3(0.42, 0.4, 0.36);

  let shadowGenerator: ShadowGenerator | null = null;
  if (!isSoftwareGl) {
    shadowGenerator = new ShadowGenerator(1024, sun);
    shadowGenerator.useBlurExponentialShadowMap = true;
    shadowGenerator.blurKernel = 12;
    shadowGenerator.bias = 0.0008;
    shadowGenerator.darkness = 0.38;
  }

  const addShadowCaster = (mesh: Mesh): void => {
    if (shadowGenerator) {
      shadowGenerator.addShadowCaster(mesh, false);
    }
  };

  // Materials
  const roofMat = new StandardMaterial('roofSlabMat', scene);
  roofMat.diffuseTexture = createConcreteRoofTexture(scene);
  roofMat.specularColor = new Color3(0.1, 0.1, 0.11);

  const concreteTrimMat = new StandardMaterial('concreteTrimMat', scene);
  concreteTrimMat.diffuseColor = Color3.FromHexString('#b3b6bc');
  concreteTrimMat.specularColor = new Color3(0.08, 0.08, 0.08);

  const brickMat = new StandardMaterial('brickParapetMat', scene);
  const brickTex = createBrickParapetTexture(scene);
  brickTex.uScale = 16;
  brickTex.vScale = 1;
  brickMat.diffuseTexture = brickTex;
  brickMat.specularColor = new Color3(0.06, 0.05, 0.05);

  const hvacSideMat = new StandardMaterial('hvacSideMat', scene);
  hvacSideMat.diffuseTexture = createHvacLouverTexture(scene);
  hvacSideMat.specularColor = new Color3(0.24, 0.26, 0.28);

  const hvacTopMat = new StandardMaterial('hvacTopMat', scene);
  hvacTopMat.diffuseColor = Color3.FromHexString('#9aa1aa');
  hvacTopMat.specularColor = new Color3(0.22, 0.24, 0.26);

  const penthouseMat = new StandardMaterial('penthouseMat', scene);
  penthouseMat.diffuseTexture = createPenthouseWallTexture(scene);
  penthouseMat.specularColor = new Color3(0.09, 0.09, 0.1);

  const doorMat = new StandardMaterial('penthouseDoorMat', scene);
  doorMat.diffuseColor = Color3.FromHexString('#57606b');
  doorMat.specularColor = new Color3(0.26, 0.28, 0.32);

  const crateMat = new StandardMaterial('crateMat', scene);
  crateMat.diffuseColor = Color3.FromHexString('#a37b52');
  crateMat.specularColor = new Color3(0.08, 0.07, 0.05);

  const darkSteelMat = new StandardMaterial('darkSteelMat', scene);
  darkSteelMat.diffuseColor = Color3.FromHexString('#343a42');
  darkSteelMat.specularColor = new Color3(0.28, 0.3, 0.34);

  const brickDebrisMat = new StandardMaterial('brickDebrisMat', scene);
  brickDebrisMat.diffuseColor = Color3.FromHexString('#9a5443');
  brickDebrisMat.specularColor = new Color3(0.06, 0.05, 0.05);

  const crumbMat = new StandardMaterial('crumbMat', scene);
  crumbMat.diffuseColor = Color3.FromHexString('#e8d49c');
  crumbMat.specularColor = new Color3(0.08, 0.08, 0.06);

  // 1. Main Rooftop Concrete Slab + Building Body Drop-off Below
  const roofW = ROOF_HALF_W * 2;
  const roofD = ROOF_HALF_D * 2;

  const floor = MeshBuilder.CreateGround(
    'roofFloor',
    { width: roofW, height: roofD, subdivisions: 1 },
    scene,
  );
  floor.material = roofMat;
  floor.receiveShadows = true;

  const buildingShaft = MeshBuilder.CreateBox(
    'mainBuildingShaft',
    { width: roofW + 0.6, height: 28, depth: roofD + 0.6 },
    scene,
  );
  buildingShaft.position.y = -14.02;
  buildingShaft.material = concreteTrimMat;

  // 2. Perimeter Brick Parapet Walls with Concrete Coping Caps
  const parapetH = 0.82;
  const parapetT = 0.68;
  const parapetSpecs = [
    { name: 'parapetN', w: roofW + 0.4, d: parapetT, x: 0, z: ROOF_HALF_D - parapetT * 0.5 },
    { name: 'parapetS', w: roofW + 0.4, d: parapetT, x: 0, z: -ROOF_HALF_D + parapetT * 0.5 },
    { name: 'parapetE', w: parapetT, d: roofD, x: ROOF_HALF_W - parapetT * 0.5, z: 0 },
    { name: 'parapetW', w: parapetT, d: roofD, x: -ROOF_HALF_W + parapetT * 0.5, z: 0 },
  ];

  for (const spec of parapetSpecs) {
    const wall = MeshBuilder.CreateBox(
      spec.name,
      { width: spec.w, height: parapetH, depth: spec.d },
      scene,
    );
    wall.position.set(spec.x, parapetH * 0.5, spec.z);
    wall.material = brickMat;
    wall.receiveShadows = true;
    addShadowCaster(wall);

    const cap = MeshBuilder.CreateBox(
      `${spec.name}_cap`,
      { width: spec.w + 0.08, height: 0.12, depth: spec.d + 0.08 },
      scene,
    );
    cap.position.set(spec.x, parapetH + 0.06, spec.z);
    cap.material = concreteTrimMat;
    cap.receiveShadows = true;
    addShadowCaster(cap);
  }

  // 3. Rooftop Cover Obstacles (synced 1:1 with ROOFTOP_OBSTACLES physics data!)
  for (const ob of ROOFTOP_OBSTACLES) {
    const w = ob.maxX - ob.minX;
    const d = ob.maxZ - ob.minZ;
    const cx = (ob.minX + ob.maxX) * 0.5;
    const cz = (ob.minZ + ob.maxZ) * 0.5;

    if (ob.kind === 'penthouse') {
      const box = MeshBuilder.CreateBox(
        ob.id,
        { width: w, height: ob.height, depth: d },
        scene,
      );
      box.position.set(cx, ob.height * 0.5, cz);
      box.material = penthouseMat;
      box.receiveShadows = true;
      addShadowCaster(box);

      // Roof overhang cap
      const roofCap = MeshBuilder.CreateBox(
        `${ob.id}_cap`,
        { width: w + 0.25, height: 0.2, depth: d + 0.25 },
        scene,
      );
      roofCap.position.set(cx, ob.height + 0.1, cz);
      roofCap.material = concreteTrimMat;
      addShadowCaster(roofCap);

      // Recessed steel stairwell door on east face (facing the rooftop center)
      const doorFrame = MeshBuilder.CreateBox(
        `${ob.id}_doorFrame`,
        { width: 0.14, height: 2.35, depth: 1.48 },
        scene,
      );
      doorFrame.position.set(ob.maxX + 0.02, 1.18, cz + 0.3);
      doorFrame.material = darkSteelMat;

      const doorLeaf = MeshBuilder.CreateBox(
        `${ob.id}_doorLeaf`,
        { width: 0.18, height: 2.2, depth: 1.28 },
        scene,
      );
      doorLeaf.position.set(ob.maxX + 0.04, 1.12, cz + 0.3);
      doorLeaf.material = doorMat;

      // Rooftop antenna / cross-mast on top of penthouse (seen in frame 0:09!)
      const mast = MeshBuilder.CreateCylinder(
        'penthouseMast',
        { diameter: 0.07, height: 3.4, tessellation: 6 },
        scene,
      );
      mast.position.set(cx - 1.2, ob.height + 1.7, cz - 1.5);
      mast.material = darkSteelMat;

      const crossBar = MeshBuilder.CreateBox(
        'penthouseCrossBar',
        { width: 1.4, height: 0.05, depth: 0.05 },
        scene,
      );
      crossBar.position.set(cx - 1.2, ob.height + 2.75, cz - 1.5);
      crossBar.material = darkSteelMat;
    } else if (ob.kind === 'hvac_large' || ob.kind === 'hvac_tall') {
      const unit = MeshBuilder.CreateBox(
        ob.id,
        { width: w, height: ob.height - 0.12, depth: d },
        scene,
      );
      unit.position.set(cx, (ob.height - 0.12) * 0.5, cz);
      unit.material = hvacSideMat;
      unit.receiveShadows = true;
      addShadowCaster(unit);

      const topLid = MeshBuilder.CreateBox(
        `${ob.id}_top`,
        { width: w + 0.08, height: 0.12, depth: d + 0.08 },
        scene,
      );
      topLid.position.set(cx, ob.height - 0.06, cz);
      topLid.material = hvacTopMat;
      topLid.receiveShadows = true;
      addShadowCaster(topLid);

      // Top circular exhaust fan grille ring
      const fanRing = MeshBuilder.CreateCylinder(
        `${ob.id}_fan`,
        { diameter: Math.min(w, d) * 0.62, height: 0.06, tessellation: 10 },
        scene,
      );
      fanRing.position.set(cx, ob.height + 0.03, cz);
      fanRing.material = darkSteelMat;
    } else if (ob.kind === 'crate') {
      const crate = MeshBuilder.CreateBox(
        ob.id,
        { width: w, height: ob.height, depth: d },
        scene,
      );
      crate.position.set(cx, ob.height * 0.5, cz);
      crate.convertToFlatShadedMesh();
      crate.material = crateMat;
      crate.receiveShadows = true;
      addShadowCaster(crate);

      // Cross strapping detail
      const strap = MeshBuilder.CreateBox(
        `${ob.id}_strap`,
        { width: w + 0.03, height: 0.12, depth: d + 0.03 },
        scene,
      );
      strap.position.set(cx, ob.height * 0.5, cz);
      strap.material = darkSteelMat;
    }
  }

  // 4. Overhead Utility Poles & Sagging Power Cables (matching video overhead wires!)
  const wirePerchPoints: Array<{ x: number; y: number; z: number }> = [];
  const polePositions = [
    new Vector3(-19.5, 0, 14.5),
    new Vector3(19.5, 0, 11.5),
    new Vector3(19.5, 0, -13.5),
  ];

  for (let i = 0; i < polePositions.length; i++) {
    const p = polePositions[i];
    const pole = MeshBuilder.CreateCylinder(
      `utilityPole_${i}`,
      { diameter: 0.14, height: 6.2, tessellation: 6 },
      scene,
    );
    pole.position.set(p.x, 3.1, p.z);
    pole.material = darkSteelMat;
    addShadowCaster(pole);

    const arm = MeshBuilder.CreateBox(
      `utilityArm_${i}`,
      { width: 1.1, height: 0.08, depth: 0.08 },
      scene,
    );
    arm.position.set(p.x, 5.85, p.z);
    arm.material = darkSteelMat;
  }

  const buildSagWire = (a: Vector3, b: Vector3, name: string, sag: number): void => {
    const pts: Vector3[] = [];
    const segs = 14;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const y = a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag;
      pts.push(new Vector3(x, y, z));
      if (i === 5 || i === 9) {
        wirePerchPoints.push({ x, y, z });
      }
    }
    const wire = MeshBuilder.CreateTube(
      name,
      { path: pts, radius: 0.025, tessellation: 4 },
      scene,
    );
    wire.material = darkSteelMat;
  };

  buildSagWire(
    new Vector3(-19.5, 5.8, 14.5),
    new Vector3(19.5, 5.8, 11.5),
    'powerWire1',
    1.15,
  );
  buildSagWire(
    new Vector3(19.5, 5.8, 11.5),
    new Vector3(19.5, 5.8, -13.5),
    'powerWire2',
    0.85,
  );
  buildSagWire(
    new Vector3(-12.5, 4.3, 1.8),
    new Vector3(19.5, 5.6, 11.5),
    'powerWire3',
    0.95,
  );

  // 5. Edible Bread Pieces & Crumbs (pecking eats them to restore HP!)
  const crustMat = new StandardMaterial('breadCrustMat', scene);
  crustMat.diffuseColor = Color3.FromHexString('#c48b47');
  crustMat.specularColor = Color3.FromHexString('#1e150a');

  const crumbPositions: Array<{ x: number; z: number }> = [];
  const crumbClusters: CrumbCluster[] = [];
  const crumbSeeds = [
    [-2.5, -8.5],
    [1.8, -7.2],
    [5.6, -4.4],
    [-6.2, -1.2],
    [2.4, 1.6],
    [-1.4, 10.5],
    [7.2, 7.6],
    [14.2, -4.8],
    [-15.2, 10.8],
    [10.2, -13.2],
    [-8.4, -10.4],
    [0.5, -2.5],
    [-3.2, 2.8],
    [15.8, 11.4],
    [-1.2, -11.4],
  ];

  crumbSeeds.forEach(([cx, cz], idx) => {
    if (!isPointClearOfObstacles(cx, cz, 0.5)) return;
    crumbPositions.push({ x: cx, z: cz });
    const clusterMeshes: Mesh[] = [];

    // Central golden-crust bread piece + 3 surrounding soft crumbs
    const breadPiece = MeshBuilder.CreateBox(
      `bread_${idx}`,
      { width: 0.2, height: 0.065, depth: 0.16 },
      scene,
    );
    breadPiece.position.set(cx, 0.036, cz);
    breadPiece.rotation.y = idx * 0.9;
    breadPiece.material = crustMat;
    breadPiece.isPickable = false;
    clusterMeshes.push(breadPiece);

    for (let k = 0; k < 3; k++) {
      const angle = k * 2.1 + idx;
      const rad = 0.18 + (k % 2) * 0.13;
      const crumb = MeshBuilder.CreateSphere(
        `crumb_${idx}_${k}`,
        { diameter: 0.11 + (k === 0 ? 0.02 : 0), segments: 8 },
        scene,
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

  // Loose brick chunks along parapet edges (seen in frames 0:13–0:27)
  const looseBricks = [
    [-20.4, 8.2, 0.3],
    [-18.8, -15.4, 1.1],
    [19.2, -5.6, 0.7],
    [8.2, 16.5, 2.2],
    [-6.5, 16.8, 0.5],
    [16.8, -16.4, 1.8],
  ];
  looseBricks.forEach(([bx, bz, rot], i) => {
    const brick = MeshBuilder.CreateBox(
      `looseBrick_${i}`,
      { width: 0.34, height: 0.14, depth: 0.18 },
      scene,
    );
    brick.position.set(bx, 0.07, bz);
    brick.rotation.y = rot;
    brick.material = brickDebrisMat;
    brick.isPickable = false;
  });

  // 6. Surrounding Daytime Urban City Skyline (low-poly buildings around the rooftop)
  const facadeMats = [
    (() => {
      const m = new StandardMaterial('cityMat0', scene);
      m.diffuseTexture = createCityFacadeTexture(scene, 'cityTex0', '#b8b2aa', '#4a5562', 4, 8);
      m.specularColor = new Color3(0.08, 0.08, 0.09);
      return m;
    })(),
    (() => {
      const m = new StandardMaterial('cityMat1', scene);
      m.diffuseTexture = createCityFacadeTexture(scene, 'cityTex1', '#c4a68f', '#484f58', 5, 9);
      m.specularColor = new Color3(0.08, 0.07, 0.06);
      return m;
    })(),
    (() => {
      const m = new StandardMaterial('cityMat2', scene);
      m.diffuseTexture = createCityFacadeTexture(scene, 'cityTex2', '#9ea9b6', '#3d4957', 4, 10);
      m.specularColor = new Color3(0.1, 0.11, 0.13);
      return m;
    })(),
    (() => {
      const m = new StandardMaterial('cityMat3', scene);
      m.diffuseTexture = createCityFacadeTexture(scene, 'cityTex3', '#c8c4bc', '#535d67', 3, 7);
      m.specularColor = new Color3(0.07, 0.07, 0.07);
      return m;
    })(),
  ];

  // Deterministic perimeter ring of city blocks so every horizon angle looks rich & believable
  const skylineBuildings: Array<[number, number, number, number, number, number]> = [
    // [x, z, width, height, depth, matIdx]
    // North skyline (directly ahead of spawn camera!)
    [-34, 42, 18, 28, 16, 2],
    [-12, 46, 20, 38, 18, 0],
    [14, 44, 22, 32, 18, 1],
    [38, 42, 18, 42, 16, 2],
    [0, 68, 26, 52, 22, 3],
    [-28, 66, 22, 46, 20, 1],
    [30, 68, 24, 48, 20, 0],
    // East skyline
    [48, 18, 18, 34, 20, 3],
    [46, -6, 16, 26, 18, 1],
    [50, -28, 20, 39, 18, 2],
    [72, 6, 22, 54, 24, 0],
    // West skyline
    [-48, 18, 18, 36, 20, 1],
    [-46, -6, 16, 29, 18, 3],
    [-50, -28, 20, 35, 18, 0],
    [-70, 4, 22, 49, 24, 2],
    // South skyline
    [-32, -44, 18, 31, 16, 0],
    [-8, -46, 22, 27, 18, 2],
    [18, -44, 20, 37, 18, 3],
    [40, -46, 18, 30, 16, 1],
  ];

  skylineBuildings.forEach(([bx, bz, bw, bh, bd, mIdx], i) => {
    const bldg = MeshBuilder.CreateBox(
      `skyline_${i}`,
      { width: bw, height: bh, depth: bd },
      scene,
    );
    // Base sits below our rooftop level so towers rise naturally past our parapet
    bldg.position.set(bx, bh * 0.5 - 22, bz);
    bldg.material = facadeMats[mIdx % facadeMats.length];
    bldg.isPickable = false;

    // Rooftop cap ledge on tall skyline towers
    const cap = MeshBuilder.CreateBox(
      `skylineCap_${i}`,
      { width: bw + 0.5, height: 0.6, depth: bd + 0.5 },
      scene,
    );
    cap.position.set(bx, bh - 22 + 0.3, bz);
    cap.material = concreteTrimMat;
    cap.isPickable = false;
  });

  // Distant street floor far below so looking over parapet never reveals a void
  const streetPlane = MeshBuilder.CreateGround(
    'cityGroundBelow',
    { width: 260, height: 260, subdivisions: 1 },
    scene,
  );
  streetPlane.position.y = -22;
  const streetMat = new StandardMaterial('cityGroundMat', scene);
  streetMat.diffuseColor = Color3.FromHexString('#747b84');
  streetMat.specularColor = Color3.Black();
  streetPlane.material = streetMat;
  streetPlane.isPickable = false;

  // Performance optimization for low-mid Android GPUs:
  // Freeze world matrices of all static rooftop & skyline geometry and freeze static materials
  // so Babylon.js skips redundant per-frame transform & shader dirty checks.
  for (let i = 0; i < scene.meshes.length; i++) {
    const m = scene.meshes[i];
    if (!m.name.startsWith('crumb') && !m.name.startsWith('bread')) {
      m.freezeWorldMatrix();
    }
  }
  for (let i = 0; i < scene.materials.length; i++) {
    scene.materials[i].freeze();
  }

  return {
    sunLight: sun,
    shadowGenerator,
    crumbPositions,
    crumbClusters,
    wirePerchPoints,
  };
}
