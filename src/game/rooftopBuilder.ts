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
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { type MapDefinition, MAPS } from './maps';
import { evaluateWirePoint, isPointClearOfObstacles } from './rules';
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
  map: MapDefinition;
  worldRoot: TransformNode;
  hemiLight: HemisphericLight;
  sunLight: DirectionalLight;
  shadowGenerator: ShadowGenerator | null;
  crumbPositions: Array<{ x: number; z: number }>;
  crumbClusters: CrumbCluster[];
  wirePerchPoints: Array<{ x: number; y: number; z: number }>;
  dispose: () => void;
}

/**
 * Builds any of the 5 playable rooftop worlds in Babylon.js with unique sky/fog/lighting,
 * map-specific obstacle architecture, perchable overhead power lines, edible bread crumbs,
 * and walkable outer buildings surrounding the arena.
 */
export function buildRooftopWorld(
  scene: Scene,
  isSoftwareGl: boolean,
  map: MapDefinition = MAPS.downtown,
): RooftopWorld {
  const worldRoot = new TransformNode(`world_${map.id}`, scene);
  const ownedMeshes: Mesh[] = [];
  const ownedMaterials: StandardMaterial[] = [];

  const trackMesh = (m: Mesh, freezeStatic = true): Mesh => {
    m.parent = worldRoot;
    ownedMeshes.push(m);
    if (freezeStatic) {
      m.computeWorldMatrix(true);
    }
    return m;
  };

  const trackMat = (m: StandardMaterial): StandardMaterial => {
    ownedMaterials.push(m);
    return m;
  };

  // Atmosphere: sky & horizon fog unique to each of the 5 maps
  scene.clearColor = new Color4(map.skyColor[0], map.skyColor[1], map.skyColor[2], 1.0);
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogColor = new Color3(map.fogColor[0], map.fogColor[1], map.fogColor[2]);
  scene.fogStart = map.fogStart;
  scene.fogEnd = map.fogEnd;

  const hemi = new HemisphericLight(`hemi_${map.id}`, new Vector3(0.15, 1, -0.2), scene);
  hemi.intensity = map.hemiIntensity;
  hemi.diffuse = new Color3(map.hemiSky[0], map.hemiSky[1], map.hemiSky[2]);
  hemi.groundColor = new Color3(map.hemiGround[0], map.hemiGround[1], map.hemiGround[2]);

  const sun = new DirectionalLight(
    `sun_${map.id}`,
    new Vector3(map.sunDir[0], map.sunDir[1], map.sunDir[2]).normalize(),
    scene,
  );
  sun.position = new Vector3(-map.sunDir[0] * 45, 38, -map.sunDir[2] * 45);
  sun.intensity = map.sunIntensity;
  sun.diffuse = new Color3(map.sunColor[0], map.sunColor[1], map.sunColor[2]);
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

  // Materials tinted to match each map's distinctive look
  const roofMat = trackMat(new StandardMaterial(`roofSlabMat_${map.id}`, scene));
  roofMat.diffuseTexture = createConcreteRoofTexture(scene);
  roofMat.diffuseColor = Color3.FromHexString(map.roofTintHex);
  roofMat.specularColor = new Color3(0.1, 0.1, 0.11);

  const concreteTrimMat = trackMat(new StandardMaterial(`concreteTrimMat_${map.id}`, scene));
  concreteTrimMat.diffuseColor = Color3.FromHexString(map.penthouseTintHex).scale(0.86);
  concreteTrimMat.specularColor = new Color3(0.08, 0.08, 0.08);

  const brickMat = trackMat(new StandardMaterial(`brickParapetMat_${map.id}`, scene));
  const brickTex = createBrickParapetTexture(scene);
  brickTex.uScale = 16;
  brickTex.vScale = 1;
  brickMat.diffuseTexture = brickTex;
  brickMat.diffuseColor = Color3.FromHexString(map.parapetTintHex);
  brickMat.specularColor = new Color3(0.06, 0.05, 0.05);

  const hvacSideMat = trackMat(new StandardMaterial(`hvacSideMat_${map.id}`, scene));
  hvacSideMat.diffuseTexture = createHvacLouverTexture(scene);
  hvacSideMat.specularColor = new Color3(0.24, 0.26, 0.28);

  const hvacTopMat = trackMat(new StandardMaterial(`hvacTopMat_${map.id}`, scene));
  hvacTopMat.diffuseColor = Color3.FromHexString('#9aa1aa');
  hvacTopMat.specularColor = new Color3(0.22, 0.24, 0.26);

  const penthouseMat = trackMat(new StandardMaterial(`penthouseMat_${map.id}`, scene));
  penthouseMat.diffuseTexture = createPenthouseWallTexture(scene);
  penthouseMat.diffuseColor = Color3.FromHexString(map.penthouseTintHex);
  penthouseMat.specularColor = new Color3(0.09, 0.09, 0.1);

  const doorMat = trackMat(new StandardMaterial(`penthouseDoorMat_${map.id}`, scene));
  doorMat.diffuseColor = Color3.FromHexString('#57606b');
  doorMat.specularColor = new Color3(0.26, 0.28, 0.32);

  const crateMat = trackMat(new StandardMaterial(`crateMat_${map.id}`, scene));
  crateMat.diffuseColor = Color3.FromHexString(map.crateHex);
  crateMat.specularColor = new Color3(0.08, 0.07, 0.05);

  const darkSteelMat = trackMat(new StandardMaterial(`darkSteelMat_${map.id}`, scene));
  darkSteelMat.diffuseColor = Color3.FromHexString('#2e343d');
  darkSteelMat.specularColor = new Color3(0.28, 0.3, 0.34);

  const wireMat = trackMat(new StandardMaterial(`wireMat_${map.id}`, scene));
  wireMat.diffuseColor = Color3.FromHexString('#1e2329');
  wireMat.emissiveColor =
    map.id === 'neon_district'
      ? Color3.FromHexString('#142a44')
      : Color3.FromHexString('#0b0e12');

  const brickDebrisMat = trackMat(new StandardMaterial(`brickDebrisMat_${map.id}`, scene));
  brickDebrisMat.diffuseColor = Color3.FromHexString('#9a5443');
  brickDebrisMat.specularColor = new Color3(0.06, 0.05, 0.05);

  const crumbMat = trackMat(new StandardMaterial(`crumbMat_${map.id}`, scene));
  crumbMat.diffuseColor = Color3.FromHexString('#e8d49c');
  crumbMat.specularColor = new Color3(0.08, 0.08, 0.06);

  const crustMat = trackMat(new StandardMaterial(`breadCrustMat_${map.id}`, scene));
  crustMat.diffuseColor = Color3.FromHexString('#c48b47');
  crustMat.specularColor = Color3.FromHexString('#1e150a');

  // 1. Main Rooftop Concrete Slab + Building Body Below
  const roofW = map.roofHalfW * 2;
  const roofD = map.roofHalfD * 2;

  const floor = trackMesh(
    MeshBuilder.CreateGround('roofFloor', { width: roofW, height: roofD, subdivisions: 1 }, scene),
  );
  floor.material = roofMat;
  floor.receiveShadows = true;

  const buildingShaft = trackMesh(
    MeshBuilder.CreateBox(
      'mainBuildingShaft',
      { width: roofW + 0.6, height: 28, depth: roofD + 0.6 },
      scene,
    ),
  );
  buildingShaft.position.y = -14.02;
  buildingShaft.material = concreteTrimMat;

  // 2. Perimeter Parapet Walls with Coping Caps (perchable!)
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
    );
    cap.position.set(spec.x, parapetH + 0.06, spec.z);
    cap.material = concreteTrimMat;
    cap.receiveShadows = true;
    addShadowCaster(cap);
  }

  // 3. Map-Specific Cover Obstacles (synced 1:1 with map.obstacles!)
  for (const ob of map.obstacles) {
    const w = ob.maxX - ob.minX;
    const d = ob.maxZ - ob.minZ;
    const cx = (ob.minX + ob.maxX) * 0.5;
    const cz = (ob.minZ + ob.maxZ) * 0.5;

    if (ob.kind === 'penthouse') {
      const box = trackMesh(
        MeshBuilder.CreateBox(ob.id, { width: w, height: ob.height, depth: d }, scene),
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
      );
      roofCap.position.set(cx, ob.height + 0.1, cz);
      roofCap.material = concreteTrimMat;
      addShadowCaster(roofCap);

      const doorFrame = trackMesh(
        MeshBuilder.CreateBox(
          `${ob.id}_doorFrame`,
          { width: 0.14, height: 2.35, depth: 1.48 },
          scene,
        ),
      );
      doorFrame.position.set(ob.maxX + 0.02, 1.18, cz + 0.2);
      doorFrame.material = darkSteelMat;

      const doorLeaf = trackMesh(
        MeshBuilder.CreateBox(
          `${ob.id}_doorLeaf`,
          { width: 0.18, height: 2.2, depth: 1.28 },
          scene,
        ),
      );
      doorLeaf.position.set(ob.maxX + 0.04, 1.12, cz + 0.2);
      doorLeaf.material = doorMat;

      const mast = trackMesh(
        MeshBuilder.CreateCylinder(
          `${ob.id}_mast`,
          { diameter: 0.07, height: 3.2, tessellation: 6 },
          scene,
        ),
      );
      mast.position.set(cx - w * 0.2, ob.height + 1.6, cz - d * 0.2);
      mast.material = darkSteelMat;

      const crossBar = trackMesh(
        MeshBuilder.CreateBox(
          `${ob.id}_crossBar`,
          { width: 1.4, height: 0.05, depth: 0.05 },
          scene,
        ),
      );
      crossBar.position.set(cx - w * 0.2, ob.height + 2.65, cz - d * 0.2);
      crossBar.material = darkSteelMat;
    } else if (ob.kind === 'hvac_large' || ob.kind === 'hvac_tall') {
      const unit = trackMesh(
        MeshBuilder.CreateBox(ob.id, { width: w, height: ob.height - 0.12, depth: d }, scene),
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
      );
      fanRing.position.set(cx, ob.height + 0.03, cz);
      fanRing.material = darkSteelMat;
    } else if (ob.kind === 'crate') {
      const crate = trackMesh(
        MeshBuilder.CreateBox(ob.id, { width: w, height: ob.height, depth: d }, scene),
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
      );
      strap.position.set(cx, ob.height * 0.5, cz);
      strap.material = darkSteelMat;
    }
  }

  // 4. Utility Poles & Perchable Sagging Power Cables (synced 1:1 with map.wires!)
  const wirePerchPoints: Array<{ x: number; y: number; z: number }> = [];
  map.poles.forEach((p, i) => {
    const pole = trackMesh(
      MeshBuilder.CreateCylinder(
        `utilityPole_${i}`,
        { diameter: 0.15, height: p.height, tessellation: 6 },
        scene,
      ),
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
    );
    arm.position.set(p.x, p.height - 0.35, p.z);
    arm.material = darkSteelMat;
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
    );
    wire.material = wireMat;
    wire.isPickable = false;
  }

  // 5. Edible Bread Pieces & Crumbs (pecking eats them to restore HP!)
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

  // Loose brick chunks along parapet edges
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
    );
    brick.position.set(bx, 0.07, bz);
    brick.rotation.y = rot;
    brick.material = brickDebrisMat;
    brick.isPickable = false;
  });

  // 6. Perchable Surrounding Outer Buildings (synced 1:1 with map.outerBuildings!)
  const facadeMats = map.facadePalettes.map(([wallHex, winHex], idx) => {
    const m = trackMat(new StandardMaterial(`cityMat_${map.id}_${idx}`, scene));
    m.diffuseTexture = createCityFacadeTexture(
      scene,
      `cityTex_${map.id}_${idx}`,
      wallHex,
      winHex,
      4 + (idx % 2),
      8 + (idx % 3),
    );
    if (map.id === 'neon_district') {
      m.emissiveColor = Color3.FromHexString(winHex).scale(0.18);
    }
    m.specularColor = new Color3(0.08, 0.08, 0.09);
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
    );
    bldg.position.set(b.x, b.baseY + bodyHeight * 0.5, b.z);
    bldg.material = facadeMats[b.matIdx % facadeMats.length];
    bldg.isPickable = false;

    // Walkable concrete roof cap cleanly sitting flush at b.topY
    const cap = trackMesh(
      MeshBuilder.CreateBox(
        `outerCap_${b.id}`,
        { width: b.width + 0.35, height: 0.45, depth: b.depth + 0.35 },
        scene,
      ),
    );
    cap.position.set(b.x, b.topY - 0.225, b.z);
    cap.material = concreteTrimMat;
    cap.receiveShadows = true;
    cap.isPickable = false;

    // Subtle rooftop HVAC detail on close perchable outer roofs so landing there feels richly detailed
    if (b.perchable && b.topY <= 9) {
      const miniBox = trackMesh(
        MeshBuilder.CreateBox(
          `outerProp_${b.id}`,
          { width: 2.2, height: 1.1, depth: 1.8 },
          scene,
        ),
      );
      miniBox.position.set(b.x + b.width * 0.22, b.topY + 0.55, b.z - b.depth * 0.18);
      miniBox.material = hvacTopMat;
      miniBox.isPickable = false;
    }
  }

  // Distant street floor far below
  const streetPlane = trackMesh(
    MeshBuilder.CreateGround('cityGroundBelow', { width: 300, height: 300, subdivisions: 1 }, scene),
  );
  streetPlane.position.y = -22;
  const streetMat = trackMat(new StandardMaterial(`cityGroundMat_${map.id}`, scene));
  streetMat.diffuseColor =
    map.id === 'neon_district'
      ? Color3.FromHexString('#222a38')
      : Color3.FromHexString('#747b84');
  streetMat.specularColor = Color3.Black();
  streetPlane.material = streetMat;
  streetPlane.isPickable = false;

  // Freeze static world geometry & materials for high mobile FPS
  for (const m of ownedMeshes) {
    if (!m.name.startsWith('crumb') && !m.name.startsWith('bread')) {
      m.freezeWorldMatrix();
    }
  }
  for (const mat of ownedMaterials) {
    mat.freeze();
  }

  const dispose = (): void => {
    if (shadowGenerator) {
      shadowGenerator.dispose();
    }
    hemi.dispose();
    sun.dispose();
    for (const m of ownedMeshes) {
      m.dispose(false, false);
    }
    for (const mat of ownedMaterials) {
      if (mat.diffuseTexture) {
        mat.diffuseTexture.dispose();
      }
      mat.dispose(false, false);
    }
    worldRoot.dispose(false, false);
  };

  return {
    map,
    worldRoot,
    hemiLight: hemi,
    sunLight: sun,
    shadowGenerator,
    crumbPositions,
    crumbClusters,
    wirePerchPoints,
    dispose,
  };
}
