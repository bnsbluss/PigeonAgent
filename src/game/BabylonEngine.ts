import {
  Color3,
  Color4,
  ColorCurves,
  DefaultRenderingPipeline,
  Engine,
  FreeCamera,
  ImageProcessingConfiguration,
  Matrix,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { SoundEngine } from './audio';
import {
  type GamepadEdgeState,
  createGamepadEdgeState,
  formatGamepadName,
  parseGamepadSnapshot,
  selectPrimaryGamepad,
} from './gamepadInput';
import {
  PigeonMaterialBank,
  PigeonRig,
  animatePigeonRig,
  createGhostRevealBeacon,
  createPigeonMaterialBank,
  createPigeonRig,
  setPigeonGhostStyle,
} from './pigeonMesh';
import type { MultiplayerClient } from './multiplayerClient';
import type {
  DeathCamInfo,
  GhostPlayerMarker,
  MultiplayerPlayerState,
  RemoteBombEvent,
  RemoteShotEvent,
  RoomSnapshot,
  ServerWsMessage,
} from './multiplayerTypes';
import { type MapDefinition, MAPS, getMapDefinition } from './maps';
import {
  CIVILIAN_PECK_COOLDOWN_SEC,
  CIVILIAN_PECK_DETECT_RANGE,
  CIVILIAN_PECK_DIZZY_SEC,
  CIVILIAN_PECK_RANGE,
  CRUMB_HEAL_AMOUNT,
  CoverWallInfo,
  MAX_HP,
  MAX_STAMINA,
  OUTER_WORLD_BOUND,
  PLAYER_PECK_BIRD_RANGE,
  PLAYER_RADIUS,
  applyCivilianPeckDizziness,
  calculateEliminationPoints,
  computeCameraUpVector,
  computeCivilianPeckDamage,
  computeRollVelocity,
  evaluateMatchOutcome,
  findNearbyCoverWall,
  findPeckableBirdTarget,
  findWirePerchPoint,
  getEliminationCallout,
  getGraphicsFeatureFlags,
  getMissionConfig,
  getWorldSupportHeightAt,
  hasLineOfSight,
  healFromCrumb,
  isPlayerSafeInEmoteDisguise,
  isPointClearOfObstacles,
  loadBestScore,
  pickArchetypeForIndex,
  raycastObstacles,
  resolveRooftopCollision,
  resolveWorldCollision,
  saveBestScore,
  shouldShowAgentAccessories,
  stepAlongWire,
  stepCameraDizzyRoll,
  updatePlayerExposure,
} from './rules';
import { RooftopWorld, buildRooftopWorld } from './rooftopBuilder';
import {
  GameSettings,
  createDefaultSettings,
  isLowMidMobileDevice,
  isTouchMobileDevice,
} from './settings';
import {
  createContactShadowTexture,
  createGunsmokePuffTexture,
  createLooseFeatherTexture,
} from './textures';
import {
  getEmoteDefinition,
  pickFlockEmote,
  type PigeonEmoteId,
} from './emotes';
import type {
  AgentArchetype,
  DifficultyMode,
  EquipSlot,
  GamePhase,
  HudSnapshot,
  KillFeedItem,
  MapId,
  RunSummary,
  WeaponId,
} from './types';
import {
  WEAPON_ORDER,
  WEAPON_SPECS,
  computeBombDamageAtDistance,
  createInitialWeaponAmmo,
  isWeaponSlot,
} from './weapons';

interface NpcPigeon {
  id: number;
  name: string;
  isAgent: boolean;
  archetype: AgentArchetype;
  rig: PigeonRig;
  ghostBeacon: TransformNode | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  alive: boolean;
  koTimer: number;
  koRollVel: number;
  walkPhase: number;
  wingFlapTime: number;
  peckPhase: number;
  state: 'wander' | 'peck' | 'emote' | 'alert' | 'combat' | 'panic_fly';
  stateTimer: number;
  activeEmote: PigeonEmoteId | null;
  emoteElapsed: number;
  targetX: number;
  targetZ: number;
  targetY: number;
  weaponDrawn: boolean;
  telegraphTimer: number;
  fireCooldown: number;
  recoil: number;
  muzzleTimer: number;
  hitFlashTimer: number;
  squashY: number;
  suspiciousTellTimer: number;
  awareOfPlayer: boolean;
  peckCooldown: number;
  dazedTimer: number;
  peckingPlayerTimer: number;
}

interface RemotePlayerEntity {
  id: string;
  rig: PigeonRig;
  ghostBeacon: TransformNode;
  state: MultiplayerPlayerState;
  x: number;
  y: number;
  z: number;
  yaw: number;
  walkPhase: number;
  wingFlapTime: number;
  peckPhase: number;
  emoteTime: number;
  lastEmote: PigeonEmoteId | null;
  recoil: number;
  muzzleTimer: number;
  hitFlashTimer: number;
  squashY: number;
}

interface PooledParticle {
  mesh: Mesh;
  active: boolean;
  kind: 'smoke' | 'feather' | 'spark' | 'tracer';
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
  rotSpeed: number;
  baseScale: number;
  baseAlpha?: number;
}

interface ActiveBomb {
  mesh: Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuseTimer: number;
  bounces: number;
  isRemote?: boolean;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunComplete: (summary: RunSummary) => void;
  onMuteChange: (muted: boolean) => void;
  onToggleEmoteWheel?: () => void;
}

export class PigeonAgentsEngine {
  private canvas: HTMLCanvasElement;
  private engine: Engine;
  private scene: Scene;
  private camera: FreeCamera;
  private sound: SoundEngine;
  private world: RooftopWorld;
  private mapId: MapId = 'downtown';
  private currentMap: MapDefinition = MAPS.downtown;
  private bank: PigeonMaterialBank;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private isMobileDevice: boolean;

  private disposed = false;
  private softLoopHandle: number | null = null;
  private lastTimestamp = 0;

  // Game state
  private phase: GamePhase = 'title';
  private outcome: 'none' | 'victory' | 'defeat' = 'none';
  private defeatReason: 'eliminated' | 'timeout' | null = null;
  private mission = 1;
  private difficulty: DifficultyMode = 'standard';
  private bestScore = 0;
  private score = 0;
  private timeRemainingSec = 240;
  private elapsedSec = 0;
  private totalRivals = 7;
  private totalCivilians = 11;
  private eliminatedRivals = 0;
  private civiliansHit = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private comboCount = 0;
  private comboTimer = 0;

  // Juice timers
  private hitstopTimer = 0;
  private trauma = 0;
  private defeatDelayTimer = 0;
  private pendingOutcome: { outcome: 'victory' | 'defeat'; reason: 'eliminated' | 'timeout' | null } | null = null;
  private damageFlash = 0;
  private hitmarkerKey = 0;
  private hitmarkerKill = false;
  private calloutText: string | null = null;
  private calloutKey = 0;
  private calloutTimer = 0;
  private killFeed: KillFeedItem[] = [];
  private killFeedSeq = 1;

  // Player state
  private playerRig: PigeonRig;
  private px = MAPS.downtown.playerSpawn.x;
  private py = 0;
  private pz = MAPS.downtown.playerSpawn.z;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private playerYaw = 0;
  private camYaw = 0;
  private camPitch = 0.22;
  private camCurrentPos = new Vector3(0, 3, -18);
  private camCurrentLook = new Vector3(0, 1, 0);
  private hp = MAX_HP;
  private stamina = MAX_STAMINA;
  private activeWeapon: WeaponId = 'ak47';
  private weaponAmmo: Record<WeaponId, number> = createInitialWeaponAmmo();
  private reloading = false;
  private reloadTimer = 0;
  private reloadDuration = 1.5;
  private equip: EquipSlot = 'disguise';
  private zoomed = false;
  private pecking = false;
  private peckTimer = 0;
  private peckPhase = 0;
  private activeEmote: PigeonEmoteId | null = null;
  private emoteTimer = 0;
  private emoteElapsed = 0;
  private exposure = 0;
  private revealed = false;
  private walkPhase = 0;
  private wingFlapTime = 0;
  private fireCooldown = 0;
  private fireHeld = false;
  private recoil = 0;
  private muzzleTimer = 0;
  private hitFlashTimer = 0;
  private squashY = 1;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private airborne = false;
  private flutterCount = 0;

  // Overhead power-wire perching & outer building states
  private perchedWireIndex: number | null = null;
  private perchedWireT = 0.5;
  private wireRegrabCooldown = 0;
  private onOuterBuilding = false;

  // Wall cover & directional dodge roll states
  private inCover = false;
  private coverWall: CoverWallInfo | null = null;
  private nearbyWall: CoverWallInfo | null = null;
  private coverPeekTimer = 0;
  private rolling = false;
  private rollTimer = 0;
  private readonly rollDuration = 0.42;
  private rollCooldown = 0;
  private rollVx = 0;
  private rollVz = 0;
  private rollAxis: 'side_left' | 'side_right' | 'forward' | 'back' = 'forward';
  private nearCrumb = false;
  private nearCivilianBird = false;
  private dizzyTimer = 0;
  private dizzyTime = 0;
  private camRoll = 0;
  private postPipeline: DefaultRenderingPipeline | null = null;
  private visualElapsedSec = 0;

  // Settings & overlay guard
  private settings: GameSettings = createDefaultSettings();
  private menuOverlayOpen = false;

  // Title camera orbit
  private titleAngle = 0.45;
  private ambientCooTimer = 2.5;
  private ambientRainTimer = 0.5;

  // NPCs, Remote Players, Active Bombs & Particle Pool
  private npcs: NpcPigeon[] = [];
  private remotePlayers = new Map<string, RemotePlayerEntity>();
  private activeBombs: ActiveBomb[] = [];
  private particles: PooledParticle[] = [];
  private particleCursor = 0;
  private smokeParticles: PooledParticle[] = [];
  private smokeCursor = 0;
  private featherParticles: PooledParticle[] = [];
  private featherCursor = 0;
  private smokeMat: StandardMaterial;
  private featherMat: StandardMaterial;
  private sparkMat: StandardMaterial;
  private tracerMat: StandardMaterial;
  private bombMat: StandardMaterial;
  private deathBeamMat: StandardMaterial;

  // Multiplayer, Deathcam & Ghost Bird Spectator State
  private isMultiplayer = false;
  private mpClient: MultiplayerClient | null = null;
  private mpLocalId: string | null = null;
  private mpRoomCode: string | null = null;
  private mpRoundNumber = 1;
  private mpTotalRounds = 1;
  private mpFillBots = true;
  private mpStateSendAccum = 0;

  private deathCam: DeathCamInfo | null = null;
  private deathCamBeamMesh: Mesh | null = null;
  private deathCamKillerRing: Mesh | null = null;
  private deathCamTargetNpcId: number | null = null;
  private deathCamTargetRemoteId: string | null = null;
  private lastFatalNpc: { id: number; name: string; pos: { x: number; y: number; z: number } } | null = null;

  private spectatingGhost = false;
  private ghostVerticalTouch: -1 | 0 | 1 = 0;
  private ghostFollowIndex = 0;
  private ghostFollowName: string | null = null;
  private ghostHoverTime = 0;

  // Unified input (Keyboard, Mouse Lock, Touch, Xbox USB / Bluetooth Gamepad)
  private keysHeld = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private pointerLocked = false;
  private mouseDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private hudEmitAccum = 0;
  private gamepadEdge: GamepadEdgeState = createGamepadEdgeState();
  private gamepadConnected = false;
  private gamepadName = '';
  private gamepadMoveX = 0;
  private gamepadMoveZ = 0;
  private gamepadFireHeld = false;
  private gamepadZoomHeld = false;
  private gamepadGhostVertical: -1 | 0 | 1 = 0;

  // Scratch vectors (zero GC in loop)
  private readonly tmpVecA = new Vector3();
  private readonly tmpVecB = new Vector3();

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.sound = new SoundEngine();
    this.bestScore = loadBestScore();

    this.engine = new Engine(canvas, true, {
      preserveDrawingBuffer: true,
      stencil: false,
      antialias: true,
      powerPreference: 'high-performance',
    });

    this.isSoftwareGl = this.detectSoftwareWebGl();
    this.isMobileDevice = isLowMidMobileDevice();
    if (this.isSoftwareGl) {
      this.engine.setHardwareScalingLevel(2.0);
    } else {
      const maxDpr = this.isMobileDevice ? 1.45 : 2.0;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      this.engine.setHardwareScalingLevel(1 / dpr);
    }

    this.scene = new Scene(this.engine);
    this.scene.skipPointerMovePicking = true;
    this.scene.collisionsEnabled = false;
    this.scene.physicsEnabled = false;
    this.camera = new FreeCamera('mainCam', new Vector3(0, 6, -18), this.scene);
    this.camera.minZ = 0.15;
    this.camera.maxZ = this.isMobileDevice ? 170 : 240;
    this.camera.fov = 0.92;
    this.camera.updateUpVectorFromRotation = false;
    this.camera.upVector.set(0, 1, 0);
    this.scene.activeCamera = this.camera;

    const initFlags = getGraphicsFeatureFlags(
      this.settings.graphicsQuality,
      this.isMobileDevice,
      this.isSoftwareGl,
    );

    // Build rooftop arena for the active map & quality tier (crisp low-poly on low/med, full PBR on high)
    this.world = buildRooftopWorld(this.scene, this.isSoftwareGl, this.currentMap, {
      quality: this.settings.graphicsQuality,
      isMobile: this.isMobileDevice,
      isSoftwareGl: this.isSoftwareGl,
    });

    // Initialize post-processing only on High quality (Low/Medium render direct to crisp backbuffer)
    this.syncPostProcessing();

    // Build shared pigeon materials & player pigeon
    const shadowTex = createContactShadowTexture(this.scene);
    this.bank = createPigeonMaterialBank(this.scene, shadowTex);

    this.playerRig = createPigeonRig(this.scene, this.bank, 'player', {
      isPlayer: true,
      polyTier: initFlags.polyTier,
    });
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.world.registerReflectiveMeshes(this.playerRig.allMeshes);
    if (this.world.shadowGenerator) {
      for (const m of this.playerRig.allMeshes) {
        this.world.shadowGenerator.addShadowCaster(m, false);
      }
    }

    // Pre-allocate particle pool materials & meshes (soft alpha-feathered billboard smoke, never opaque!)
    const gunsmokeTex = createGunsmokePuffTexture(this.scene);
    this.smokeMat = new StandardMaterial('smokeMat', this.scene);
    this.smokeMat.diffuseTexture = gunsmokeTex;
    this.smokeMat.useAlphaFromDiffuseTexture = true;
    this.smokeMat.diffuseColor = Color3.FromHexString('#dce4ee');
    this.smokeMat.emissiveColor = Color3.FromHexString('#9aa8b8');
    this.smokeMat.alpha = 0.85;
    this.smokeMat.disableLighting = true;
    this.smokeMat.disableDepthWrite = true;
    this.smokeMat.backFaceCulling = false;

    const looseFeatherTex = createLooseFeatherTexture(this.scene);
    this.featherMat = new StandardMaterial('featherMat', this.scene);
    this.featherMat.diffuseTexture = looseFeatherTex;
    this.featherMat.useAlphaFromDiffuseTexture = true;
    this.featherMat.diffuseColor = Color3.White();
    this.featherMat.emissiveColor = Color3.FromHexString('#748090');
    this.featherMat.specularColor = Color3.FromHexString('#485360');
    this.featherMat.specularPower = 20;
    this.featherMat.backFaceCulling = false;

    this.sparkMat = new StandardMaterial('sparkMat', this.scene);
    this.sparkMat.diffuseColor = Color3.FromHexString('#c97553');
    this.sparkMat.emissiveColor = Color3.FromHexString('#87422a');

    this.tracerMat = new StandardMaterial('tracerMat', this.scene);
    this.tracerMat.diffuseColor = Color3.FromHexString('#fff3b0');
    this.tracerMat.emissiveColor = Color3.FromHexString('#ffca57');
    this.tracerMat.disableLighting = true;

    this.bombMat = new StandardMaterial('activeBombMat', this.scene);
    this.bombMat.diffuseColor = Color3.FromHexString('#252a32');
    this.bombMat.emissiveColor = Color3.FromHexString('#ef4444');

    this.deathBeamMat = new StandardMaterial('deathCamBeamMat', this.scene);
    this.deathBeamMat.diffuseColor = Color3.FromHexString('#ff4d3a');
    this.deathBeamMat.emissiveColor = Color3.FromHexString('#ff2e1a');
    this.deathBeamMat.alpha = 0.85;
    this.deathBeamMat.disableLighting = true;

    this.initParticlePool();
    this.spawnFlock();

    this.attachListeners();
    this.syncBodyState();
    this.emitHudSnapshot();

    // Start frame loop (paced on software WebGL so headless verification never stalls)
    this.lastTimestamp = performance.now();
    if (this.isSoftwareGl) {
      this.runSoftwareLoop();
    } else {
      this.engine.runRenderLoop(() => {
        if (this.disposed) return;
        const now = performance.now();
        const rawDt = (now - this.lastTimestamp) / 1000;
        this.lastTimestamp = now;
        this.tick(Math.min(Math.max(rawDt, 0.001), 0.05));
        this.scene.render();
      });
    }
  }

  private detectSoftwareWebGl(): boolean {
    try {
      const info = this.engine.getGlInfo();
      const renderer = `${info.renderer || ''} ${info.vendor || ''}`;
      return /swiftshader|llvmpipe|software|mesa|basic render/i.test(renderer);
    } catch {
      return false;
    }
  }

  private runSoftwareLoop(): void {
    const step = (): void => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      this.tick(Math.min(Math.max(rawDt, 0.016), 0.05));
      this.scene.render();
      this.softLoopHandle = window.setTimeout(step, 140);
    };
    this.softLoopHandle = window.setTimeout(step, 30);
  }

  private initParticlePool(): void {
    const count = 64;
    for (let i = 0; i < count; i++) {
      const mesh = MeshBuilder.CreateBox(
        `pt_${i}`,
        { width: 0.16, height: 0.16, depth: 0.16 },
        this.scene,
      );
      mesh.isVisible = false;
      mesh.isPickable = false;
      mesh.setEnabled(false);
      this.particles.push({
        mesh,
        active: false,
        kind: 'smoke',
        life: 0,
        maxLife: 0.5,
        vx: 0,
        vy: 0,
        vz: 0,
        rotSpeed: 0,
        baseScale: 1,
      });
    }

    // Dedicated curved alpha-textured loose pigeon feather pool (ZERO boxy rectangular feathers!)
    const featherCount = 40;
    const fW = 0.052;
    const fL = 0.22;
    const featherPaths = [
      [
        new Vector3(-fW, 0, -fL * 0.5),
        new Vector3(-fW, 0.018, 0),
        new Vector3(-fW * 0.82, -0.01, fL * 0.5),
      ],
      [
        new Vector3(fW, 0, -fL * 0.5),
        new Vector3(fW, 0.018, 0),
        new Vector3(fW * 0.82, -0.01, fL * 0.5),
      ],
    ];
    for (let i = 0; i < featherCount; i++) {
      const fMesh = MeshBuilder.CreateRibbon(
        `feather_plume_${i}`,
        { pathArray: featherPaths, sideOrientation: Mesh.DOUBLESIDE },
        this.scene,
      );
      fMesh.material = this.featherMat;
      fMesh.isVisible = false;
      fMesh.isPickable = false;
      fMesh.setEnabled(false);
      this.featherParticles.push({
        mesh: fMesh,
        active: false,
        kind: 'feather',
        life: 0,
        maxLife: 1.2,
        vx: 0,
        vy: 0,
        vz: 0,
        rotSpeed: 0,
        baseScale: 1,
      });
    }

    // Dedicated soft billboard gunsmoke pool (zero boxy cubes blocking the crosshair!)
    const smokeCount = 36;
    for (let i = 0; i < smokeCount; i++) {
      const sMesh = MeshBuilder.CreatePlane(`smoke_puff_${i}`, { size: 0.42 }, this.scene);
      sMesh.material = this.smokeMat;
      sMesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
      sMesh.isVisible = false;
      sMesh.isPickable = false;
      sMesh.setEnabled(false);
      this.smokeParticles.push({
        mesh: sMesh,
        active: false,
        kind: 'smoke',
        life: 0,
        maxLife: 0.3,
        vx: 0,
        vy: 0,
        vz: 0,
        rotSpeed: 0,
        baseScale: 1,
        baseAlpha: 0.25,
      });
    }
  }

  private spawnParticle(
    kind: PooledParticle['kind'],
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxLife: number,
    scale: number,
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;

    p.active = true;
    p.kind = kind;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.baseScale = scale;
    p.rotSpeed = (Math.random() - 0.5) * 9;

    p.mesh.position.set(x, y, z);
    p.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    p.mesh.visibility = 1;
    p.mesh.setEnabled(true);
    p.mesh.isVisible = true;

    if (kind === 'smoke') {
      p.mesh.material = this.smokeMat;
      p.mesh.scaling.set(scale, scale, scale);
    } else if (kind === 'feather') {
      p.mesh.material = this.featherMat;
      p.mesh.scaling.set(scale * 1.4, scale * 0.18, scale * 0.65);
    } else if (kind === 'spark') {
      p.mesh.material = this.sparkMat;
      p.mesh.scaling.set(scale * 0.7, scale * 0.5, scale * 0.9);
    } else {
      p.mesh.material = this.tracerMat;
      p.mesh.scaling.set(0.2, 0.2, scale);
    }
  }

  private spawnTracer(start: Vector3, end: Vector3): void {
    const midX = (start.x + end.x) * 0.5;
    const midY = (start.y + end.y) * 0.5;
    const midZ = (start.z + end.z) * 0.5;
    const dist = Vector3.Distance(start, end);
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;

    p.active = true;
    p.kind = 'tracer';
    p.life = 0.065;
    p.maxLife = 0.065;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    p.rotSpeed = 0;
    p.baseScale = dist;

    p.mesh.material = this.tracerMat;
    p.mesh.position.set(midX, midY, midZ);
    p.mesh.scaling.set(0.18, 0.18, Math.max(0.2, dist / 0.16));
    p.mesh.lookAt(end);
    p.mesh.visibility = 1;
    p.mesh.setEnabled(true);
    p.mesh.isVisible = true;
  }

  private spawnSmokePuff(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxLife: number,
    scale: number,
    baseAlpha: number,
  ): void {
    const sp = this.smokeParticles[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % this.smokeParticles.length;
    if (!sp) return;
    sp.active = true;
    sp.kind = 'smoke';
    sp.life = maxLife;
    sp.maxLife = maxLife;
    sp.vx = vx;
    sp.vy = vy;
    sp.vz = vz;
    sp.baseScale = scale;
    sp.baseAlpha = baseAlpha;
    sp.rotSpeed = (Math.random() - 0.5) * 2.4;
    sp.mesh.position.set(x, y, z);
    sp.mesh.rotation.z = Math.random() * Math.PI * 2;
    sp.mesh.scaling.set(scale, scale, scale);
    sp.mesh.visibility = baseAlpha;
    sp.mesh.setEnabled(true);
    sp.mesh.isVisible = true;
  }

  private spawnGunsmokeBurst(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirZ: number,
    isLocalPlayer: boolean = false,
  ): void {
    // Perpendicular right vector so local player gunsmoke drifts slightly outward, keeping crosshair 100% clear!
    const rightX = dirZ;
    const rightZ = -dirX;
    const count = isLocalPlayer ? 2 : 2;
    for (let i = 0; i < count; i++) {
      const sideBias = isLocalPlayer ? 0.35 + Math.random() * 0.45 : (Math.random() - 0.5) * 0.7;
      const fwdSpd = isLocalPlayer ? 0.65 + Math.random() * 0.55 : 0.9 + Math.random() * 0.85;
      const scale = isLocalPlayer ? 0.34 + Math.random() * 0.2 : 0.48 + Math.random() * 0.24;
      const life = isLocalPlayer ? 0.2 + Math.random() * 0.1 : 0.28 + Math.random() * 0.12;
      const baseAlpha = isLocalPlayer ? (this.zoomed ? 0.12 : 0.26) : 0.36;
      this.spawnSmokePuff(
        x + rightX * (isLocalPlayer ? 0.08 : 0) + (Math.random() - 0.5) * 0.06,
        y + (Math.random() - 0.5) * 0.05,
        z + rightZ * (isLocalPlayer ? 0.08 : 0) + (Math.random() - 0.5) * 0.06,
        dirX * fwdSpd + rightX * sideBias,
        0.38 + Math.random() * 0.42,
        dirZ * fwdSpd + rightZ * sideBias,
        life,
        scale,
        baseAlpha,
      );
    }
  }

  private spawnFeatherBurst(x: number, y: number, z: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const fp = this.featherParticles[this.featherCursor];
      this.featherCursor = (this.featherCursor + 1) % this.featherParticles.length;
      if (!fp) continue;
      const a = Math.random() * Math.PI * 2;
      const spd = 1.1 + Math.random() * 2.2;
      const scale = 0.82 + Math.random() * 0.52;
      const life = 1.15 + Math.random() * 0.75;
      fp.active = true;
      fp.kind = 'feather';
      fp.life = life;
      fp.maxLife = life;
      fp.vx = Math.cos(a) * spd;
      fp.vy = 1.4 + Math.random() * 2.1;
      fp.vz = Math.sin(a) * spd;
      fp.baseScale = scale;
      fp.rotSpeed = (Math.random() - 0.5) * 6.5;
      fp.mesh.position.set(x, y + 0.45, z);
      fp.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      fp.mesh.scaling.set(scale, scale, scale);
      fp.mesh.setEnabled(true);
      fp.mesh.isVisible = true;
    }
  }

  private spawnDebrisSparks(x: number, y: number, z: number): void {
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 2.4;
      this.spawnParticle(
        'spark',
        x,
        y,
        z,
        Math.cos(a) * spd,
        1.1 + Math.random() * 2.0,
        Math.sin(a) * spd,
        0.24 + Math.random() * 0.16,
        0.28 + Math.random() * 0.22,
      );
    }
  }

  private initPostProcessing(): void {
    try {
      const pipeline = new DefaultRenderingPipeline(
        'pigeonPostFx',
        true,
        this.scene,
        [this.camera],
      );
      pipeline.imageProcessingEnabled = true;
      pipeline.imageProcessing.toneMappingEnabled = true;
      pipeline.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
      pipeline.imageProcessing.colorCurvesEnabled = true;
      pipeline.imageProcessing.colorCurves = new ColorCurves();
      pipeline.imageProcessing.vignetteEnabled = true;
      pipeline.imageProcessing.vignetteStretch = 0.5;
      pipeline.imageProcessing.vignetteColor = new Color4(0.02, 0.04, 0.08, 0);
      this.postPipeline = pipeline;
    } catch {
      this.postPipeline = null;
    }
  }

  private getActivePolyTier() {
    return getGraphicsFeatureFlags(
      this.settings.graphicsQuality,
      this.isMobileDevice,
      this.isSoftwareGl,
    ).polyTier;
  }

  private syncPostProcessing(): void {
    const flags = getGraphicsFeatureFlags(
      this.settings.graphicsQuality,
      this.isMobileDevice,
      this.isSoftwareGl,
    );
    const map = this.currentMap;
    const grading = map.colorGrading;

    this.world.setPlanarReflectionsEnabled(flags.planarReflections);

    // Low & Medium render directly to crisp hardware backbuffer (zero RTT/FXAA/bloom blur!)
    if (!flags.usePostPipeline) {
      if (this.postPipeline) {
        this.postPipeline.dispose();
        this.postPipeline = null;
      }
      const ip = this.scene.imageProcessingConfiguration;
      ip.toneMappingEnabled = flags.colorGrading;
      ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
      ip.exposure = flags.colorGrading ? Math.max(1.0, grading.exposure) : 1.05;
      ip.contrast = flags.colorGrading ? Math.max(1.08, grading.contrast) : 1.08;
      ip.vignetteEnabled = false;
      ip.colorCurvesEnabled = false;
      return;
    }

    if (!this.postPipeline) {
      this.initPostProcessing();
    }

    if (!this.postPipeline) {
      const ip = this.scene.imageProcessingConfiguration;
      ip.toneMappingEnabled = true;
      ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
      ip.exposure = grading.exposure;
      ip.contrast = grading.contrast;
      return;
    }

    const p = this.postPipeline;
    p.samples = this.isMobileDevice || this.isSoftwareGl ? 1 : 4;
    p.fxaaEnabled = flags.fxaaEnabled;

    // Emissive Bloom tuned per map on High tier
    p.bloomEnabled = flags.emissiveBloom;
    p.bloomThreshold = map.bloomThreshold;
    p.bloomWeight = map.bloomWeight;
    p.bloomKernel = 56;
    p.bloomScale = 0.5;

    // ACES Film Tone Mapping + Per-Map Cinematic Color Grading
    p.imageProcessingEnabled = true;
    p.imageProcessing.toneMappingEnabled = true;
    p.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    p.imageProcessing.exposure = grading.exposure;
    p.imageProcessing.contrast = grading.contrast;
    p.imageProcessing.vignetteEnabled = true;
    p.imageProcessing.vignetteWeight = grading.vignetteWeight;

    const curves = p.imageProcessing.colorCurves ?? new ColorCurves();
    curves.globalHue = grading.globalHue;
    curves.globalDensity = grading.globalDensity;
    curves.globalSaturation = grading.globalSaturation;
    curves.highlightsHue = grading.highlightsHue;
    curves.highlightsDensity = grading.highlightsDensity;
    curves.shadowsHue = grading.shadowsHue;
    curves.shadowsDensity = grading.shadowsDensity;
    p.imageProcessing.colorCurves = curves;
    p.imageProcessing.colorCurvesEnabled = flags.colorGrading;
  }

  /**
   * Rebuilds rooftop world & all pigeon rigs in place when switching between
   * Low (crisp low-poly), Medium (balanced low-poly), and High (smooth PBR).
   */
  private rebuildGraphicsTierGeometry(): void {
    const polyTier = this.getActivePolyTier();
    const prevPlayerGhost = this.playerRig.isGhostStyle;
    const prevPlayerEnabled = this.playerRig.root.isEnabled();

    // 1. Rebuild rooftop world with target quality tier (preserving crumb availability)
    const prevCrumbAvail = this.world.crumbClusters.map((c) => ({
      available: c.available,
      respawnTimer: c.respawnTimer,
    }));
    this.world.dispose();
    this.world = buildRooftopWorld(this.scene, this.isSoftwareGl, this.currentMap, {
      quality: this.settings.graphicsQuality,
      isMobile: this.isMobileDevice,
      isSoftwareGl: this.isSoftwareGl,
    });
    this.world.crumbClusters.forEach((c, idx) => {
      const saved = prevCrumbAvail[idx];
      if (saved) {
        c.available = saved.available;
        c.respawnTimer = saved.respawnTimer;
        for (const m of c.meshes) {
          m.isVisible = saved.available;
        }
      }
    });

    // 2. Rebuild player pigeon rig cleanly at exact current transform & weapon state
    this.playerRig.dispose();
    this.playerRig = createPigeonRig(this.scene, this.bank, 'player', {
      isPlayer: true,
      polyTier,
    });
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);
    this.playerRig.root.setEnabled(prevPlayerEnabled);
    if (prevPlayerGhost) {
      setPigeonGhostStyle(this.playerRig, true, this.bank);
    }
    this.world.registerReflectiveMeshes(this.playerRig.allMeshes);
    if (this.world.shadowGenerator) {
      for (const m of this.playerRig.allMeshes) {
        this.world.shadowGenerator.addShadowCaster(m, false);
      }
    }

    // 3. Rebuild all active NPC pigeon rigs in place
    for (let i = 0; i < this.npcs.length; i++) {
      const npc = this.npcs[i];
      const oldPos = npc.rig.root.position.clone();
      const oldRot = npc.rig.root.rotation.clone();
      const oldEnabled = npc.rig.root.isEnabled();
      npc.rig.dispose();

      const newRig = createPigeonRig(
        this.scene,
        this.bank,
        npc.isAgent ? `agent_${npc.id}` : `civ_${npc.id}`,
        {
          archetype: npc.isAgent ? npc.archetype : undefined,
          colorVariant: npc.id % 3,
          mobileOptimized: this.isMobileDevice,
          polyTier,
        },
      );
      newRig.root.position.copyFrom(oldPos);
      newRig.root.rotation.copyFrom(oldRot);
      newRig.root.setEnabled(oldEnabled);
      npc.rig = newRig;
      this.world.registerReflectiveMeshes(newRig.allMeshes);
      if (this.world.shadowGenerator) {
        for (const m of newRig.allMeshes) {
          this.world.shadowGenerator.addShadowCaster(m, false);
        }
      }
    }

    // 4. Rebuild remote multiplayer pigeon rigs in place
    for (const rp of this.remotePlayers.values()) {
      const oldPos = rp.rig.root.position.clone();
      const oldRot = rp.rig.root.rotation.clone();
      const wasGhost = rp.rig.isGhostStyle;
      const oldEnabled = rp.rig.root.isEnabled();
      rp.rig.dispose();

      const newRig = createPigeonRig(this.scene, this.bank, `mp_${rp.id}`, {
        isRemotePlayer: true,
        colorVariant: rp.state.colorVariant,
        mobileOptimized: this.isMobileDevice,
        polyTier,
      });
      newRig.root.position.copyFrom(oldPos);
      newRig.root.rotation.copyFrom(oldRot);
      newRig.root.setEnabled(oldEnabled);
      if (wasGhost) {
        setPigeonGhostStyle(newRig, true, this.bank);
      }
      rp.rig = newRig;
      this.world.registerReflectiveMeshes(newRig.allMeshes);
      if (this.world.shadowGenerator) {
        for (const m of newRig.allMeshes) {
          this.world.shadowGenerator.addShadowCaster(m, false);
        }
      }
    }

    this.syncPostProcessing();
  }

  private resetCameraRoll(): void {
    this.camRoll = 0;
    this.camera.rotation.z = 0;
    this.camera.upVector.set(0, 1, 0);
  }

  private clearFlock(): void {
    for (const npc of this.npcs) {
      this.world?.unregisterReflectiveMeshes(npc.rig.allMeshes);
      npc.ghostBeacon?.dispose(false, false);
      npc.rig.dispose();
    }
    this.npcs = [];
  }

  private clearRemotePlayers(): void {
    for (const rp of this.remotePlayers.values()) {
      this.world?.unregisterReflectiveMeshes(rp.rig.allMeshes);
      rp.ghostBeacon.dispose(false, false);
      rp.rig.dispose();
    }
    this.remotePlayers.clear();
  }

  private clearDeathCamVisuals(): void {
    if (this.deathCamBeamMesh) {
      this.deathCamBeamMesh.dispose();
      this.deathCamBeamMesh = null;
    }
    if (this.deathCamKillerRing) {
      this.deathCamKillerRing.dispose();
      this.deathCamKillerRing = null;
    }
    this.deathCam = null;
    this.deathCamTargetNpcId = null;
    this.deathCamTargetRemoteId = null;
  }

  private clearActiveBombs(): void {
    for (const b of this.activeBombs) {
      b.mesh.dispose();
    }
    this.activeBombs = [];
  }

  public setMap(mapId: MapId): void {
    const nextMap = getMapDefinition(mapId);
    if (this.mapId === nextMap.id && this.world) return;
    this.mapId = nextMap.id;
    this.currentMap = nextMap;

    this.clearActiveBombs();
    this.clearFlock();
    this.world.dispose();

    this.world = buildRooftopWorld(this.scene, this.isSoftwareGl, this.currentMap, {
      quality: this.settings.graphicsQuality,
      isMobile: this.isMobileDevice,
      isSoftwareGl: this.isSoftwareGl,
    });
    this.world.registerReflectiveMeshes(this.playerRig.allMeshes);
    this.syncPostProcessing();

    if (this.world.shadowGenerator) {
      for (const m of this.playerRig.allMeshes) {
        this.world.shadowGenerator.addShadowCaster(m, false);
      }
    }
    if (this.world.sunLight) {
      this.world.sunLight.shadowEnabled =
        !this.isSoftwareGl &&
        !this.isMobileDevice &&
        this.settings.shadowsEnabled &&
        this.settings.graphicsQuality !== 'low';
    }

    this.px = this.currentMap.playerSpawn.x;
    this.py = 0;
    this.pz = this.currentMap.playerSpawn.z;
    this.perchedWireIndex = null;
    this.onOuterBuilding = false;
    this.playerRig.root.position.set(this.px, this.py, this.pz);

    this.spawnFlock();
    this.syncBodyState();
    this.emitHudSnapshot();
  }

  private randomOpenRooftopPoint(minDistFromPlayer: number): { x: number; z: number } {
    const hw = this.currentMap.roofHalfW;
    const hd = this.currentMap.roofHalfD;
    const obs = this.currentMap.obstacles;
    const spawn = this.currentMap.playerSpawn;

    for (let tries = 0; tries < 70; tries++) {
      const x = (Math.random() * 2 - 1) * (hw - 2.4);
      const z = (Math.random() * 2 - 1) * (hd - 2.4);
      if (!isPointClearOfObstacles(x, z, 1.0, obs, hw, hd)) continue;
      if (Math.hypot(x - spawn.x, z - spawn.z) < minDistFromPlayer) continue;
      return { x, z };
    }
    return { x: 4, z: 4 };
  }

  private spawnFlock(overrideCounts?: { rivals: number; civilians: number }): void {
    this.clearFlock();
    const cfg = getMissionConfig(this.mission, this.difficulty);
    const rivalCount = overrideCounts ? overrideCounts.rivals : cfg.rivalCount;
    const civilianCount = overrideCounts ? overrideCounts.civilians : cfg.civilianCount;
    this.totalRivals = rivalCount;
    this.totalCivilians = civilianCount;
    const obs = this.currentMap.obstacles;
    const hw = this.currentMap.roofHalfW;
    const hd = this.currentMap.roofHalfD;

    let idCounter = 1;
    // Spawn rival pigeon agents
    for (let i = 0; i < rivalCount; i++) {
      const archetype = pickArchetypeForIndex(i);
      const pt = this.randomOpenRooftopPoint(7.5);
      const rig = createPigeonRig(this.scene, this.bank, `agent_${idCounter}`, {
        archetype,
        colorVariant: i % 3,
        mobileOptimized: this.isMobileDevice,
        polyTier: this.getActivePolyTier(),
      });
      rig.root.position.set(pt.x, 0, pt.z);
      const yaw = Math.random() * Math.PI * 2;
      rig.root.rotation.y = yaw;
      this.world.registerReflectiveMeshes(rig.allMeshes);
      if (this.world.shadowGenerator) {
        for (const m of rig.allMeshes) {
          this.world.shadowGenerator.addShadowCaster(m, false);
        }
      }
      const ghostBeacon = createGhostRevealBeacon(this.scene, this.bank, `bot_${idCounter}`, false);
      ghostBeacon.position.set(pt.x, 0, pt.z);

      const startInEmote = i % 3 === 1;
      const initEmote = startInEmote ? pickFlockEmote(((i * 0.37) % 1 + 1) % 1) : null;
      const initEmoteDef = initEmote ? getEmoteDefinition(initEmote) : null;

      this.npcs.push({
        id: idCounter,
        name: `Agent ${idCounter}`,
        isAgent: true,
        archetype,
        rig,
        ghostBeacon,
        x: pt.x,
        y: 0,
        z: pt.z,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw,
        hp: 100,
        alive: true,
        koTimer: 0,
        koRollVel: 0,
        walkPhase: Math.random() * 6,
        wingFlapTime: 0,
        peckPhase: Math.random() * 4,
        state: startInEmote ? 'emote' : i % 3 === 0 ? 'peck' : 'wander',
        stateTimer: initEmoteDef ? initEmoteDef.durationSec * (0.7 + Math.random() * 0.5) : 1.5 + Math.random() * 3,
        activeEmote: initEmote,
        emoteElapsed: initEmote ? Math.random() * 1.1 : 0,
        targetX: pt.x,
        targetZ: pt.z,
        targetY: 0,
        weaponDrawn: false,
        telegraphTimer: 0,
        fireCooldown: 0.9 + Math.random() * 0.8,
        recoil: 0,
        muzzleTimer: 0,
        hitFlashTimer: 0,
        squashY: 1,
        suspiciousTellTimer: 4 + Math.random() * 6,
        awareOfPlayer: false,
        peckCooldown: 0,
        dazedTimer: 0,
        peckingPlayerTimer: 0,
      });
      idCounter++;
    }

    // Spawn harmless civilian rooftop pigeons near spawn & across rooftop
    const spawn = this.currentMap.playerSpawn;
    const heroCivilianSpots = [
      { x: spawn.x - 2.4, z: spawn.z + 5.7 },
      { x: spawn.x + 2.2, z: spawn.z + 4.9 },
      { x: spawn.x - 0.4, z: spawn.z + 8.1 },
      { x: spawn.x + 4.5, z: spawn.z + 7.3 },
    ];

    for (let i = 0; i < civilianCount; i++) {
      let pt =
        i < heroCivilianSpots.length
          ? heroCivilianSpots[i]
          : this.randomOpenRooftopPoint(3.5);
      if (!isPointClearOfObstacles(pt.x, pt.z, 0.95, obs, hw, hd)) {
        pt = this.randomOpenRooftopPoint(3.2);
      }
      const rig = createPigeonRig(this.scene, this.bank, `civ_${idCounter}`, {
        colorVariant: i % 3,
        mobileOptimized: this.isMobileDevice,
        polyTier: this.getActivePolyTier(),
      });
      rig.root.position.set(pt.x, 0, pt.z);
      const yaw = Math.random() * Math.PI * 2;
      rig.root.rotation.y = yaw;
      this.world.registerReflectiveMeshes(rig.allMeshes);
      if (this.world.shadowGenerator) {
        for (const m of rig.allMeshes) {
          this.world.shadowGenerator.addShadowCaster(m, false);
        }
      }

      const civStartEmote = i % 2 === 0;
      const civInitEmote = civStartEmote ? pickFlockEmote(((i * 0.19 + 0.05) % 1 + 1) % 1) : null;
      const civInitDef = civInitEmote ? getEmoteDefinition(civInitEmote) : null;

      this.npcs.push({
        id: idCounter,
        name: `Pigeon`,
        isAgent: false,
        archetype: 'infiltrator',
        rig,
        ghostBeacon: null,
        x: pt.x,
        y: 0,
        z: pt.z,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw,
        hp: 40,
        alive: true,
        koTimer: 0,
        koRollVel: 0,
        walkPhase: Math.random() * 6,
        wingFlapTime: 0,
        peckPhase: Math.random() * 4,
        state: civStartEmote ? 'emote' : i % 3 === 1 ? 'peck' : 'wander',
        stateTimer: civInitDef ? civInitDef.durationSec * (0.75 + Math.random() * 0.55) : 1.5 + Math.random() * 3.5,
        activeEmote: civInitEmote,
        emoteElapsed: civInitEmote ? Math.random() * 1.2 : 0,
        targetX: pt.x,
        targetZ: pt.z,
        targetY: 0,
        weaponDrawn: false,
        telegraphTimer: 0,
        fireCooldown: 99,
        recoil: 0,
        muzzleTimer: 0,
        hitFlashTimer: 0,
        squashY: 1,
        suspiciousTellTimer: 99,
        awareOfPlayer: false,
        peckCooldown: 0,
        dazedTimer: 0,
        peckingPlayerTimer: 0,
      });
      idCounter++;
    }
  }

  // ==================== PUBLIC CONTROLS API ====================

  public startGame(
    mission?: number,
    difficulty?: DifficultyMode,
    mapId?: MapId,
  ): void {
    this.sound.unlock();
    this.isMultiplayer = false;
    this.mpClient = null;
    this.mpLocalId = null;
    this.mpRoomCode = null;
    this.clearRemotePlayers();
    this.clearDeathCamVisuals();
    this.spectatingGhost = false;
    this.ghostFollowName = null;
    this.lastFatalNpc = null;
    setPigeonGhostStyle(this.playerRig, false, this.bank);

    if (typeof mission === 'number') this.mission = mission;
    if (difficulty) this.difficulty = difficulty;
    if (mapId && mapId !== this.mapId) {
      this.setMap(mapId);
    }

    const cfg = getMissionConfig(this.mission, this.difficulty);
    this.phase = 'playing';
    this.outcome = 'none';
    this.defeatReason = null;
    this.pendingOutcome = null;
    this.defeatDelayTimer = 0;

    this.score = 0;
    this.timeRemainingSec = cfg.matchDurationSec;
    this.elapsedSec = 0;
    this.eliminatedRivals = 0;
    this.civiliansHit = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.killFeed = [];
    this.calloutText = null;
    this.calloutTimer = 0;
    this.damageFlash = 0;
    this.trauma = 0;
    this.hitstopTimer = 0;
    this.clearActiveBombs();

    // Reset player at map spawn facing the center & skyline
    this.px = this.currentMap.playerSpawn.x;
    this.py = 0;
    this.pz = this.currentMap.playerSpawn.z;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.playerYaw = 0;
    this.camYaw = 0;
    this.camPitch = 0.05;
    this.hp = MAX_HP;
    this.stamina = MAX_STAMINA;
    this.activeWeapon = 'ak47';
    this.weaponAmmo = createInitialWeaponAmmo();
    this.reloading = false;
    this.reloadTimer = 0;
    this.reloadDuration = WEAPON_SPECS.ak47.reloadSec;
    this.equip = 'disguise';
    this.zoomed = false;
    this.fireHeld = false;
    this.pecking = false;
    this.peckTimer = 0;
    this.activeEmote = null;
    this.emoteTimer = 0;
    this.emoteElapsed = 0;
    this.exposure = 0;
    this.revealed = false;
    this.airborne = false;
    this.flutterCount = 0;
    this.perchedWireIndex = null;
    this.perchedWireT = 0.5;
    this.wireRegrabCooldown = 0;
    this.onOuterBuilding = false;
    this.inCover = false;
    this.coverWall = null;
    this.nearbyWall = null;
    this.coverPeekTimer = 0;
    this.rolling = false;
    this.rollTimer = 0;
    this.rollCooldown = 0;
    this.nearCrumb = false;
    this.nearCivilianBird = false;
    this.dizzyTimer = 0;
    this.dizzyTime = 0;
    this.squashY = 1;
    this.keysHeld.clear();
    this.touchMoveX = 0;
    this.touchMoveY = 0;

    // Respawn all edible bread crumb clusters fresh at match start
    for (const c of this.world.crumbClusters) {
      c.available = true;
      c.respawnTimer = 0;
      for (const m of c.meshes) {
        m.isVisible = true;
      }
    }

    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.set(0, this.playerYaw, 0);
    this.playerRig.root.setEnabled(this.settings.povMode !== 'first_person');

    // Snap camera immediately behind player facing rooftop center
    this.resetCameraRoll();
    this.camCurrentPos.set(this.px + 0.45, 1.8, this.pz - 3.6);
    this.camCurrentLook.set(this.px, 0.85, this.pz + 6);
    this.camera.position.copyFrom(this.camCurrentPos);
    this.camera.setTarget(this.camCurrentLook);
    this.camera.rotation.z = 0;
    this.camera.upVector.set(0, 1, 0);
    this.camera.fov = (this.settings.fovDegrees * Math.PI) / 180;

    this.spawnFlock();
    this.sound.playPigeonCoo(0.14);
    this.syncBodyState();
    this.emitHudSnapshot();
    this.requestPointerLock(true);
  }

  public setDifficulty(difficulty: DifficultyMode): void {
    this.difficulty = difficulty;
    this.emitHudSnapshot();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.fireHeld = false;
      this.keysHeld.clear();
      this.exitPointerLock();
      this.syncBodyState();
      this.emitHudSnapshot();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.fireHeld = false;
      this.keysHeld.clear();
      this.syncBodyState();
      this.emitHudSnapshot();
      this.requestPointerLock(true);
    }
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.outcome = 'none';
    this.isMultiplayer = false;
    this.mpClient = null;
    this.mpLocalId = null;
    this.mpRoomCode = null;
    this.clearRemotePlayers();
    this.clearDeathCamVisuals();
    this.spectatingGhost = false;
    this.ghostFollowName = null;
    this.ghostVerticalTouch = 0;
    this.lastFatalNpc = null;
    setPigeonGhostStyle(this.playerRig, false, this.bank);

    this.zoomed = false;
    this.fireHeld = false;
    this.perchedWireIndex = null;
    this.onOuterBuilding = false;
    this.dizzyTimer = 0;
    this.dizzyTime = 0;
    this.resetCameraRoll();
    this.nearCivilianBird = false;
    this.clearActiveBombs();
    this.keysHeld.clear();
    this.exitPointerLock();
    this.px = this.currentMap.playerSpawn.x;
    this.py = 0;
    this.pz = this.currentMap.playerSpawn.z;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.setEnabled(true);
    this.spawnFlock();
    this.syncBodyState();
    this.emitHudSnapshot();
  }

  // ==================== MULTIPLAYER, DEATHCAM & GHOST SPECTATOR API ====================

  public startMultiplayerMatch(
    client: MultiplayerClient,
    room: RoomSnapshot,
    yourId: string,
  ): void {
    this.sound.unlock();
    this.isMultiplayer = true;
    this.mpClient = client;
    this.mpLocalId = yourId;
    this.mpRoomCode = room.code;
    this.mpRoundNumber = room.roundNumber;
    this.mpTotalRounds = room.totalRounds;
    this.mpFillBots = room.fillBots;
    this.difficulty = 'standard';

    this.clearDeathCamVisuals();
    this.clearActiveBombs();
    this.clearRemotePlayers();
    this.lastFatalNpc = null;

    if (room.mapId !== this.mapId) {
      this.setMap(room.mapId);
    }

    this.phase = 'playing';
    this.outcome = 'none';
    this.defeatReason = null;
    this.pendingOutcome = null;
    this.defeatDelayTimer = 0;
    this.score = 0;
    this.timeRemainingSec = room.timeRemainingSec;
    this.elapsedSec = 0;
    this.eliminatedRivals = 0;
    this.civiliansHit = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.killFeed = [];
    this.calloutText = null;
    this.damageFlash = 0;
    this.trauma = 0;
    this.hitstopTimer = 0;
    this.fireHeld = false;
    this.zoomed = false;
    this.pecking = false;
    this.activeEmote = null;
    this.emoteTimer = 0;
    this.emoteElapsed = 0;
    this.inCover = false;
    this.coverWall = null;
    this.rolling = false;
    this.perchedWireIndex = null;
    this.onOuterBuilding = false;
    this.activeWeapon = 'ak47';
    this.weaponAmmo = createInitialWeaponAmmo();
    this.reloading = false;
    this.equip = 'disguise';
    this.exposure = 0;
    this.revealed = false;
    this.dizzyTimer = 0;
    this.dizzyTime = 0;
    this.nearCivilianBird = false;
    this.keysHeld.clear();
    this.touchMoveX = 0;
    this.touchMoveY = 0;

    // Reset crumbs
    for (const c of this.world.crumbClusters) {
      c.available = true;
      c.respawnTimer = 0;
      for (const m of c.meshes) m.isVisible = true;
    }

    // Spawn civilian AI flock (so players blend in!) + optional bot agents when fillBots is enabled
    const humanCount = room.players.length;
    const botRivals = room.fillBots ? Math.max(0, 4 - humanCount) : 0;
    this.spawnFlock({ rivals: botRivals, civilians: 12 });

    // Position local player from authoritative server snapshot
    const me = room.players.find((p) => p.id === yourId);
    if (me) {
      this.px = me.x;
      this.py = me.y;
      this.pz = me.z;
      this.playerYaw = me.yaw;
      this.camYaw = me.yaw;
      this.camPitch = 0.08;
      this.hp = me.hp;
      this.stamina = MAX_STAMINA;
    }

    // Sync all remote human players
    this.syncRemotePlayersFromRoom(room, yourId);

    // If joining mid-round as ghost spectator, enter Flying Ghost Bird mode immediately!
    if (me && me.role === 'ghost') {
      this.enterGhostSpectator('Menunggu Ronde Berlangsung · Mode Hantu');
    } else {
      this.spectatingGhost = false;
      this.ghostFollowName = null;
      setPigeonGhostStyle(this.playerRig, false, this.bank);
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.rotation.set(0, this.playerYaw, 0);
      this.playerRig.root.setEnabled(this.settings.povMode !== 'first_person');
      this.camCurrentPos.set(
        this.px - Math.sin(this.camYaw) * 3.6,
        this.py + 1.85,
        this.pz - Math.cos(this.camYaw) * 3.6,
      );
      this.camCurrentLook.set(
        this.px + Math.sin(this.camYaw) * 8,
        this.py + 0.9,
        this.pz + Math.cos(this.camYaw) * 8,
      );
      this.resetCameraRoll();
      this.camera.position.copyFrom(this.camCurrentPos);
      this.camera.setTarget(this.camCurrentLook);
      this.camera.rotation.z = 0;
      this.camera.upVector.set(0, 1, 0);
      this.showCallout(`Room ${room.code} · Menyamar!`);
    }

    this.sound.playPigeonCoo(0.1);
    this.syncBodyState();
    this.emitHudSnapshot();
    this.requestPointerLock(true);
  }

  public syncRemotePlayersFromRoom(room: RoomSnapshot, yourId: string): void {
    this.mpLocalId = yourId;
    this.mpRoomCode = room.code;
    this.mpRoundNumber = room.roundNumber;
    this.mpTotalRounds = room.totalRounds;
    this.mpFillBots = room.fillBots;
    this.timeRemainingSec = room.timeRemainingSec;

    const presentIds = new Set<string>();
    for (const p of room.players) {
      if (p.id === yourId) continue;
      presentIds.add(p.id);
      const existing = this.remotePlayers.get(p.id);
      if (existing) {
        existing.state = { ...p };
      } else {
        const rig = createPigeonRig(this.scene, this.bank, `mp_${p.id}`, {
          isRemotePlayer: true,
          colorVariant: p.colorVariant,
          mobileOptimized: this.isMobileDevice,
          polyTier: this.getActivePolyTier(),
        });
        rig.root.position.set(p.x, p.y, p.z);
        rig.root.rotation.y = p.yaw;
        this.world.registerReflectiveMeshes(rig.allMeshes);
        if (this.world.shadowGenerator) {
          for (const m of rig.allMeshes) {
            this.world.shadowGenerator.addShadowCaster(m, false);
          }
        }
        const ghostBeacon = createGhostRevealBeacon(this.scene, this.bank, `mp_${p.id}`, true);
        ghostBeacon.position.set(p.x, p.y, p.z);

        this.remotePlayers.set(p.id, {
          id: p.id,
          rig,
          ghostBeacon,
          state: { ...p },
          x: p.x,
          y: p.y,
          z: p.z,
          yaw: p.yaw,
          walkPhase: 0,
          wingFlapTime: 0,
          peckPhase: 0,
          recoil: 0,
          muzzleTimer: 0,
          hitFlashTimer: 0,
          squashY: 1,
          emoteTime: 0,
          lastEmote: p.emote ?? null,
        });
      }
    }

    for (const [id, rp] of this.remotePlayers.entries()) {
      if (!presentIds.has(id)) {
        this.world?.unregisterReflectiveMeshes(rp.rig.allMeshes);
        rp.ghostBeacon.dispose(false, false);
        rp.rig.dispose();
        this.remotePlayers.delete(id);
      }
    }
    this.emitHudSnapshot();
  }

  public applyRemotePlayerState(state: MultiplayerPlayerState): void {
    if (!this.isMultiplayer || state.id === this.mpLocalId) return;
    const rp = this.remotePlayers.get(state.id);
    if (rp) {
      rp.state = { ...state };
    }
  }

  public applyRemoteShot(shot: RemoteShotEvent): void {
    if (!this.isMultiplayer || this.phase !== 'playing') return;
    const rp = this.remotePlayers.get(shot.shooterId);
    if (rp) {
      rp.recoil = 1.0;
      rp.muzzleTimer = 0.065;
    }
    const dist = Math.hypot(this.px - shot.origin.x, this.pz - shot.origin.z);
    const vol = Math.max(0.22, 1 - dist / 46);
    this.sound.playWeaponShot(shot.weaponId, vol);
    this.spawnTracer(
      new Vector3(shot.origin.x, shot.origin.y, shot.origin.z),
      new Vector3(shot.target.x, shot.target.y, shot.target.z),
    );
    const dx = shot.target.x - shot.origin.x;
    const dz = shot.target.z - shot.origin.z;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    this.spawnGunsmokeBurst(shot.origin.x, shot.origin.y, shot.origin.z, dx / len, dz / len);
    this.notifyFlockOfGunshot(shot.origin.x, shot.origin.z, false);
  }

  public applyRemoteBomb(bomb: RemoteBombEvent): void {
    if (!this.isMultiplayer || this.phase !== 'playing') return;
    const mesh = MeshBuilder.CreateSphere(
      `remote_bomb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      { diameter: 0.34, segments: 8 },
      this.scene,
    );
    mesh.material = this.bombMat;
    mesh.isPickable = false;
    mesh.position.set(bomb.origin.x, bomb.origin.y, bomb.origin.z);
    this.activeBombs.push({
      mesh,
      x: bomb.origin.x,
      y: bomb.origin.y,
      z: bomb.origin.z,
      vx: bomb.velocity.x,
      vy: bomb.velocity.y,
      vz: bomb.velocity.z,
      fuseTimer: 1.35,
      bounces: 0,
      isRemote: true,
    });
    this.sound.playWeaponShot('bomb', 0.65);
  }

  public applyRemoteDamaged(ev: Extract<ServerWsMessage, { type: 'player:damaged' }>): void {
    if (!this.isMultiplayer) return;
    if (ev.victimId === this.mpLocalId) {
      this.hp = Math.max(0, ev.remainingHp);
      this.damageFlash = 0.9;
      this.hitFlashTimer = 0.1;
      this.trauma = Math.min(1, this.trauma + 0.42);
      this.sound.playPlayerHurt();
      this.spawnFeatherBurst(this.px, this.py, this.pz, 10);
      this.emitHudSnapshot();
    } else {
      const rp = this.remotePlayers.get(ev.victimId);
      if (rp) {
        rp.state.hp = ev.remainingHp;
        rp.hitFlashTimer = 0.09;
        rp.squashY = 0.76;
        this.spawnFeatherBurst(rp.x, rp.y, rp.z, 8);
      }
      if (ev.attackerId === this.mpLocalId) {
        this.hitmarkerKey++;
        this.hitmarkerKill = ev.remainingHp <= 0;
        this.sound.playHitmarker(ev.remainingHp <= 0);
      }
    }
  }

  public applyRemoteEliminated(ev: Extract<ServerWsMessage, { type: 'player:eliminated' }>): void {
    if (!this.isMultiplayer) return;
    this.pushKillFeed(
      `${ev.killerName} [${ev.weaponLabel}] ✕ ${ev.victimName}`,
      ev.victimId === this.mpLocalId ? 'civilian' : 'agent',
    );

    if (ev.killerId === this.mpLocalId && ev.victimId !== this.mpLocalId) {
      this.eliminatedRivals++;
      this.score += 350;
      this.hitmarkerKey++;
      this.hitmarkerKill = true;
      this.sound.playHitmarker(true);
      this.showCallout(`${ev.victimName} Dieliminasi!`);
    }

    const victimRp = this.remotePlayers.get(ev.victimId);
    if (victimRp) {
      victimRp.state.hp = 0;
      victimRp.state.role = 'ghost';
      this.spawnFeatherBurst(victimRp.x, victimRp.y, victimRp.z, 18);
    }

    if (ev.victimId === this.mpLocalId) {
      this.hp = 0;
      this.sound.playDefeat();
      this.spawnFeatherBurst(this.px, this.py, this.pz, 20);
      this.startDeathCam(
        {
          killerId: ev.killerId,
          killerName: ev.killerName,
          killerIsBot: ev.killerIsBot,
          weaponId: ev.weaponId,
          weaponLabel: ev.weaponLabel,
          killerPos: ev.killerPos,
          victimPos: ev.victimPos,
          distanceMeters: ev.distanceMeters,
          durationSec: 4.2,
          remainingSec: 4.2,
        },
        ev.killerIsBot ? null : ev.killerId,
        null,
      );
    }
    this.emitHudSnapshot();
  }

  public applyMultiplayerTimer(timeRemainingSec: number): void {
    if (!this.isMultiplayer) return;
    this.timeRemainingSec = timeRemainingSec;
  }

  public setGhostVerticalInput(dir: -1 | 0 | 1): void {
    this.ghostVerticalTouch = dir;
  }

  public skipDeathCam(): void {
    if (!this.deathCam) return;
    this.finishDeathCam();
  }

  public cycleGhostFocus(): void {
    if (!this.spectatingGhost) return;
    const targets: Array<{ name: string; x: number; y: number; z: number }> = [];
    for (const rp of this.remotePlayers.values()) {
      if (rp.state.role === 'alive' && rp.state.hp > 0) {
        targets.push({ name: rp.state.name, x: rp.x, y: rp.y, z: rp.z });
      }
    }
    for (const npc of this.npcs) {
      if (npc.alive && npc.isAgent) {
        targets.push({ name: npc.name, x: npc.x, y: npc.y, z: npc.z });
      }
    }
    if (targets.length === 0) {
      this.ghostFollowName = null;
      this.emitHudSnapshot();
      return;
    }
    const chosen = targets[this.ghostFollowIndex % targets.length];
    this.ghostFollowIndex = (this.ghostFollowIndex + 1) % targets.length;
    this.ghostFollowName = chosen.name;

    // Glide ghost bird smoothly to an elevated aerial overlook near the active player!
    this.px = chosen.x - Math.sin(this.camYaw) * 6.5;
    this.pz = chosen.z - Math.cos(this.camYaw) * 6.5;
    this.py = Math.max(5.5, chosen.y + 5.2);
    this.camYaw = Math.atan2(chosen.x - this.px, chosen.z - this.pz);
    this.camPitch = 0.42;
    this.showCallout(`Mengamati: ${chosen.name}`);
    this.emitHudSnapshot();
  }

  /**
   * Starts the dramatic Deathcam showing the glowing ballistic trajectory from the killer
   * and panning directly onto the shooter's exact position.
   */
  private startDeathCam(
    info: DeathCamInfo,
    targetRemoteId: string | null,
    targetNpcId: number | null,
  ): void {
    this.clearDeathCamVisuals();
    this.deathCam = { ...info };
    this.deathCamTargetRemoteId = targetRemoteId;
    this.deathCamTargetNpcId = targetNpcId;
    this.fireHeld = false;
    this.zoomed = false;
    this.inCover = false;
    this.rolling = false;
    this.perchedWireIndex = null;
    this.dizzyTimer = 0;
    this.resetCameraRoll();

    // Build glowing 3D ballistic beam from killerPos -> victimPos so player instantly sees where shot came from!
    const kVec = new Vector3(info.killerPos.x, info.killerPos.y + 0.55, info.killerPos.z);
    const vVec = new Vector3(info.victimPos.x, info.victimPos.y + 0.5, info.victimPos.z);
    const beamLen = Math.max(0.5, Vector3.Distance(kVec, vVec));
    const beam = MeshBuilder.CreateCylinder(
      'deathcam_beam',
      { diameter: 0.11, height: beamLen, tessellation: 8 },
      this.scene,
    );
    beam.material = this.deathBeamMat;
    beam.isPickable = false;
    beam.position.copyFrom(kVec.add(vVec).scale(0.5));
    beam.lookAt(kVec);
    beam.rotate(Vector3.Right(), Math.PI * 0.5);
    this.deathCamBeamMesh = beam;

    // Pulsing crimson target beacon directly above the killer's exact firing spot
    const ring = MeshBuilder.CreateTorus(
      'deathcam_killer_ring',
      { diameter: 1.45, thickness: 0.11, tessellation: 18 },
      this.scene,
    );
    ring.material = this.deathBeamMat;
    ring.isPickable = false;
    ring.position.set(info.killerPos.x, info.killerPos.y + 1.35, info.killerPos.z);
    this.deathCamKillerRing = ring;

    this.emitHudSnapshot();
  }

  private finishDeathCam(): void {
    this.clearDeathCamVisuals();
    if (this.isMultiplayer) {
      this.enterGhostSpectator('Mode Hantu · Terbang Mengamati Pemain Aktif');
    } else {
      this.finalizeMatch('defeat', 'eliminated');
    }
  }

  private enterGhostSpectator(callout: string): void {
    this.spectatingGhost = true;
    this.ghostFollowName = null;
    this.ghostVerticalTouch = 0;
    this.fireHeld = false;
    this.zoomed = false;
    this.inCover = false;
    this.coverWall = null;
    this.rolling = false;
    this.pecking = false;
    this.perchedWireIndex = null;
    this.onOuterBuilding = false;
    this.equip = 'disguise';
    this.hp = 0;
    this.py = Math.max(6.8, this.py + 5.2);
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.camPitch = 0.36;
    this.dizzyTimer = 0;
    this.resetCameraRoll();

    setPigeonGhostStyle(this.playerRig, true, this.bank);
    this.playerRig.root.setEnabled(true);
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.showCallout(callout);
    this.emitHudSnapshot();
  }

  public toggleMute(): boolean {
    const muted = this.sound.toggleMute();
    this.callbacks.onMuteChange(muted);
    return muted;
  }

  public playAudioTest(): void {
    this.sound.playAudioTest();
  }

  public applySettings(next: GameSettings): void {
    const prevQuality = this.settings.graphicsQuality;
    this.settings = next;
    this.sound.setMuted(next.muted);
    this.sound.setVolumes(next.masterVolume, next.sfxVolume, next.ambientVolume);

    // Keep Low & Medium razor-sharp at native resolution (NO quality-based blur downscaling!)
    // Performance is gained via true low-poly geometry & disabling heavy PBR/mirror/bloom passes.
    const flags = getGraphicsFeatureFlags(
      next.graphicsQuality,
      this.isMobileDevice,
      this.isSoftwareGl,
    );
    const qualityMult = flags.qualityResolutionMult;
    if (this.isSoftwareGl) {
      this.engine.setHardwareScalingLevel(1.5 / Math.max(0.7, next.resolutionScale * qualityMult));
    } else if (this.isMobileDevice) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const effectiveScale = Math.max(0.7, Math.min(1.85, dpr * next.resolutionScale * qualityMult));
      this.engine.setHardwareScalingLevel(1 / effectiveScale);
    } else {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const effectiveScale = Math.max(0.7, Math.min(2.2, dpr * next.resolutionScale * qualityMult));
      this.engine.setHardwareScalingLevel(1 / effectiveScale);
    }

    if (next.graphicsQuality !== prevQuality) {
      this.rebuildGraphicsTierGeometry();
    } else {
      this.syncPostProcessing();
    }

    if (this.world.sunLight) {
      this.world.sunLight.shadowEnabled =
        !this.isSoftwareGl &&
        !this.isMobileDevice &&
        next.shadowsEnabled &&
        next.graphicsQuality === 'high';
    }
    if (!next.mouseLockMode && this.pointerLocked) {
      this.exitPointerLock();
    }
    this.emitHudSnapshot();
  }

  public setMenuOverlayOpen(open: boolean): void {
    this.menuOverlayOpen = open;
    if (open) {
      this.fireHeld = false;
      this.keysHeld.clear();
      this.exitPointerLock();
    }
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
  }

  public addTouchLook(dx: number, dy: number): void {
    if (this.phase !== 'playing' || this.menuOverlayOpen) return;
    const baseSens = this.zoomed ? 0.002 : 0.0055;
    const sens = baseSens * this.settings.aimSensitivity;
    this.camYaw += dx * sens;
    this.camPitch = Math.max(-0.55, Math.min(0.88, this.camPitch + dy * sens));
  }

  public selectWeapon(weapon: WeaponId): void {
    if (this.phase !== 'playing' || this.spectatingGhost || this.deathCam) return;
    this.sound.unlock();
    const changed = this.activeWeapon !== weapon;
    if (changed) {
      this.reloading = false;
      this.reloadTimer = 0;
    }
    this.activeWeapon = weapon;
    this.equip = weapon;
    this.pecking = false;
    if (weapon !== 'sniper' && this.zoomed) {
      this.zoomed = false;
      this.sound.playBinocularsToggle(false);
    }
    this.emitHudSnapshot();
  }

  public selectEquip(slot: EquipSlot): void {
    if (this.phase !== 'playing' || this.spectatingGhost || this.deathCam) return;
    if (isWeaponSlot(slot)) {
      this.selectWeapon(slot);
      return;
    }
    this.sound.unlock();
    const wasZoomed = this.zoomed;
    this.equip = slot;
    this.zoomed = slot === 'binoculars';
    if (this.zoomed !== wasZoomed) {
      this.sound.playBinocularsToggle(this.zoomed);
    }
    if (slot !== 'disguise') {
      this.pecking = false;
    }
    this.emitHudSnapshot();
  }

  public toggleBinoculars(): void {
    if (this.phase !== 'playing' || this.spectatingGhost || this.deathCam) return;
    this.sound.unlock();
    if (this.zoomed) {
      this.zoomed = false;
      if (this.equip === 'binoculars') {
        this.equip = this.activeWeapon;
      }
      this.sound.playBinocularsToggle(false);
    } else {
      this.zoomed = true;
      this.pecking = false;
      if (this.equip === 'sniper' || this.activeWeapon === 'sniper') {
        this.activeWeapon = 'sniper';
        this.equip = 'sniper';
      } else {
        this.equip = 'binoculars';
      }
      if (this.inCover) {
        this.coverPeekTimer = 1.4;
      }
      this.sound.playBinocularsToggle(true);
    }
    this.emitHudSnapshot();
  }

  public toggleWeapon(): void {
    if (this.phase !== 'playing' || this.spectatingGhost || this.deathCam) return;
    this.sound.unlock();
    if (isWeaponSlot(this.equip)) {
      this.selectEquip('disguise');
    } else {
      this.selectWeapon(this.activeWeapon);
    }
  }

  public setFireHeld(held: boolean): void {
    if (this.spectatingGhost || this.deathCam) {
      this.fireHeld = false;
      return;
    }
    this.fireHeld = held;
    if (held && this.phase === 'playing') {
      this.triggerFire();
    }
  }

  public triggerJumpFlap(): void {
    if (this.phase !== 'playing') return;
    if (this.deathCam) {
      this.skipDeathCam();
      return;
    }
    if (this.spectatingGhost) {
      this.py = Math.min(26, this.py + 1.4);
      return;
    }
    this.sound.unlock();
    this.inCover = false;
    this.coverWall = null;

    // Launch cleanly off overhead power wire!
    if (this.perchedWireIndex !== null) {
      this.perchedWireIndex = null;
      this.wireRegrabCooldown = 0.45;
      this.pvy = 6.8;
      this.airborne = true;
      this.flutterCount = 0;
      this.squashY = 1.22;
      this.sound.playWingFlap(0.15);
      this.spawnFeatherBurst(this.px, this.py, this.pz, 3);
      this.emitHudSnapshot();
      return;
    }

    this.jumpBufferTimer = 0.14;
    // Extended mid-air flapping (up to 6 flaps) so players can perch on high power cables & outer buildings!
    if (this.airborne && this.flutterCount < 6 && this.stamina >= 12) {
      this.pvy = 6.6;
      this.flutterCount++;
      this.stamina = Math.max(0, this.stamina - 12);
      this.squashY = 1.2;
      this.sound.playWingFlap(0.14);
      this.spawnFeatherBurst(this.px, this.py, this.pz, 3);
    }
  }

  public triggerToggleCover(): void {
    if (this.phase !== 'playing' || this.airborne || this.rolling || this.perchedWireIndex !== null) return;
    this.sound.unlock();

    if (this.inCover) {
      this.inCover = false;
      this.coverWall = null;
      this.coverPeekTimer = 0;
      this.emitHudSnapshot();
      return;
    }

    const wall = findNearbyCoverWall(
      { x: this.px, z: this.pz },
      1.25,
      this.currentMap.obstacles,
      this.currentMap.roofHalfW,
      this.currentMap.roofHalfD,
    );
    if (wall) {
      this.inCover = true;
      this.coverWall = wall;
      this.coverPeekTimer = 0;
      this.pecking = false;
      this.px = wall.snapX;
      this.pz = wall.snapZ;
      this.pvx = 0;
      this.pvz = 0;
      this.sound.playCoverSnap();
      this.showCallout('Taking Cover');
      this.emitHudSnapshot();
    }
  }

  public triggerDodgeRoll(): void {
    if (this.phase !== 'playing' || this.rolling || this.rollCooldown > 0) return;
    if (this.stamina < 24) return;
    this.sound.unlock();

    let inputForward = 0;
    let inputRight = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) inputForward += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) inputForward -= 1;
    if (this.keysHeld.has('KeyD')) inputRight += 1;
    if (this.keysHeld.has('KeyA')) inputRight -= 1;
    inputRight += this.touchMoveX + this.gamepadMoveX;
    inputForward -= this.touchMoveY - this.gamepadMoveZ;

    const rollVec = computeRollVelocity({
      camYaw: this.camYaw,
      inputForward,
      inputRight,
      speed: 9.8,
    });

    if (this.perchedWireIndex !== null) {
      this.perchedWireIndex = null;
      this.wireRegrabCooldown = 0.65;
    }
    this.inCover = false;
    this.coverWall = null;
    this.pecking = false;
    this.zoomed = false;
    this.rolling = true;
    this.rollTimer = this.rollDuration;
    this.rollCooldown = 0.65;
    this.rollVx = rollVec.vx;
    this.rollVz = rollVec.vz;
    this.rollAxis = rollVec.axis;
    this.stamina = Math.max(0, this.stamina - 24);

    this.sound.playDodgeRoll();
    this.spawnFeatherBurst(this.px, this.py, this.pz, 5);
    this.emitHudSnapshot();
  }

  public triggerPeckDisguise(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.inCover = false;
    this.coverWall = null;
    this.equip = 'disguise';
    this.zoomed = false;
    this.pecking = true;
    this.peckTimer = 1.05;

    // Check if an edible bread/crumb cluster is within pecking reach -> eat & restore HP!
    let ateCrumb = false;
    if (this.py < 0.7) {
      for (const cluster of this.world.crumbClusters) {
        if (!cluster.available) continue;
        const dist = Math.hypot(cluster.x - this.px, cluster.z - this.pz);
        if (dist <= 2.15) {
          cluster.available = false;
          cluster.respawnTimer = 28;
          for (const m of cluster.meshes) {
            m.isVisible = false;
          }
          const healRes = healFromCrumb(this.hp, MAX_HP, CRUMB_HEAL_AMOUNT);
          this.hp = healRes.newHp;
          if (this.isMultiplayer && healRes.healed > 0) {
            this.mpClient?.sendHealCrumb(healRes.healed);
          }
          this.exposure = Math.max(0, this.exposure - 35);
          this.revealed = this.exposure >= 50;
          this.sound.playEatCrumbHeal();
          this.spawnDebrisSparks(cluster.x, 0.12, cluster.z);
          this.showCallout(
            healRes.healed > 0 ? `+${healRes.healed} HP · Roti Dimakan` : 'Roti Dimakan · Penyamaran Pulih',
          );
          ateCrumb = true;
          break;
        }
      }
    }

    if (!ateCrumb) {
      // Check if a real/civilian or close NPC bird is within beak counter-peck reach!
      const peckHit =
        !this.airborne && this.perchedWireIndex === null
          ? findPeckableBirdTarget({
              playerX: this.px,
              playerY: this.py,
              playerZ: this.pz,
              playerYaw: this.playerYaw,
              birds: this.npcs,
              maxRange: PLAYER_PECK_BIRD_RANGE,
            })
          : null;

      if (peckHit) {
        const target = peckHit.bird;
        const dx = target.x - this.px;
        const dz = target.z - this.pz;
        const dist = Math.max(0.01, Math.hypot(dx, dz));
        const pushX = dx / dist;
        const pushZ = dz / dist;

        this.playerYaw = Math.atan2(dx, dz);
        this.peckTimer = 0.62;
        this.squashY = 1.18;

        // Shoo & briefly daze the pecked bird without killing or penalizing civilian score!
        target.vx = pushX * 4.4;
        target.vz = pushZ * 4.4;
        target.dazedTimer = target.isAgent ? 1.5 : 2.5;
        target.peckCooldown = CIVILIAN_PECK_COOLDOWN_SEC + 1.0;
        target.peckingPlayerTimer = 0;
        target.activeEmote = null;
        target.hitFlashTimer = 0.14;
        target.squashY = 0.78;
        target.state = 'wander';
        target.stateTimer = 2.2;
        const fleeTarget = resolveRooftopCollision(
          { x: target.x + pushX * 5.2, z: target.z + pushZ * 5.2 },
          0.45,
          0,
          this.currentMap.obstacles,
          this.currentMap.roofHalfW,
          this.currentMap.roofHalfD,
        );
        target.targetX = fleeTarget.x;
        target.targetZ = fleeTarget.z;

        this.hitmarkerKey++;
        this.hitmarkerKill = false;
        this.sound.playCounterPeckBird();
        this.spawnFeatherBurst(target.x, target.y + 0.45, target.z, 6);
        this.showCallout(
          target.isAgent ? 'PATOK! Agen Lawan Kaget!' : 'PATOK! Burung Asli Kaget!',
        );
      } else {
        this.sound.playPeck();
        if (Math.random() < 0.45) {
          this.sound.playPigeonCoo(0.06);
        }
      }
    }
    this.emitHudSnapshot();
  }

  private isNearAliveFlockBird(maxDist: number = 10.0): boolean {
    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      if (!n.alive) continue;
      if (Math.hypot(n.x - this.px, n.z - this.pz) <= maxDist) {
        return true;
      }
    }
    return false;
  }

  public triggerEmote(emote: PigeonEmoteId): void {
    if (this.phase !== 'playing' || this.spectatingGhost || this.deathCam || this.rolling) return;
    const def = getEmoteDefinition(emote);
    this.sound.unlock();
    this.inCover = false;
    this.coverWall = null;
    this.pecking = false;
    this.equip = 'disguise';
    this.zoomed = false;
    this.activeEmote = emote;
    this.emoteTimer = def.durationSec;
    this.emoteElapsed = 0;

    // Performing a natural pigeon emote hides the player among the flock & rapidly cools suspicion!
    const nearFlock = this.isNearAliveFlockBird(10.0);
    const instantCool = nearFlock ? 40 : 28;
    this.exposure = Math.max(0, this.exposure - instantCool);
    const safeDisguise = isPlayerSafeInEmoteDisguise({
      activeEmote: this.activeEmote,
      equip: this.equip,
      exposure: this.exposure,
      nearFlock,
    });
    this.revealed = safeDisguise ? false : this.exposure >= 50;

    // Alerted rival agents at medium range lose suspicion when you blend in as an ordinary bird
    if (safeDisguise) {
      for (const npc of this.npcs) {
        if (!npc.alive || !npc.isAgent || !npc.awareOfPlayer) continue;
        const d = Math.hypot(this.px - npc.x, this.pz - npc.z);
        if (d > 8.5) {
          npc.awareOfPlayer = false;
          npc.weaponDrawn = false;
          npc.telegraphTimer = 0;
          npc.rig.glintMesh.isVisible = false;
          npc.state = 'wander';
          npc.stateTimer = 2.0 + Math.random() * 2.5;
        }
      }
    }

    this.sound.playEmote(emote);
    if (emote === 'shake' || emote === 'flap') {
      this.spawnFeatherBurst(this.px, this.py, this.pz, emote === 'shake' ? 6 : 4);
    }
    this.showCallout(def.label);
    this.emitHudSnapshot();
  }

  public cancelEmote(): void {
    if (!this.activeEmote) return;
    this.activeEmote = null;
    this.emoteTimer = 0;
    this.emoteElapsed = 0;
  }

  public triggerReload(): void {
    if (this.phase !== 'playing') return;
    const spec = WEAPON_SPECS[this.activeWeapon];
    if (this.reloading || this.weaponAmmo[this.activeWeapon] >= spec.magSize) return;
    this.sound.unlock();
    this.reloading = true;
    this.reloadDuration = spec.reloadSec;
    this.reloadTimer = spec.reloadSec;
    this.sound.playReload();
    this.emitHudSnapshot();
  }

  public triggerFire(): void {
    if (this.phase !== 'playing' || this.rolling || this.spectatingGhost || this.deathCam) return;
    this.sound.unlock();

    if (this.inCover) {
      this.coverPeekTimer = 0.85;
    }

    if (!isWeaponSlot(this.equip)) {
      const keepSniperZoom = this.zoomed && this.activeWeapon === 'sniper';
      this.equip = this.activeWeapon;
      if (!keepSniperZoom) {
        this.zoomed = false;
      }
      this.pecking = false;
      this.cancelEmote();
    }

    if (this.reloading || this.fireCooldown > 0) return;
    if (this.weaponAmmo[this.activeWeapon] <= 0) {
      this.sound.playEmptyClick();
      this.triggerReload();
      return;
    }

    this.fireActiveWeapon();
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  // ==================== INPUT LISTENERS ====================

  public requestPointerLock(ignoreOverlayGuard: boolean = false): void {
    if (this.phase !== 'playing') return;
    if (!ignoreOverlayGuard && this.menuOverlayOpen) return;
    if (!this.settings.mouseLockMode || isTouchMobileDevice() || this.isSoftwareGl) return;
    if (window.innerWidth <= 900) return;
    if (document.pointerLockElement === this.canvas) {
      this.pointerLocked = true;
      return;
    }
    try {
      const maybePromise = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          // Browser may briefly defer lock right after Escape; next gesture auto-locks cleanly
        });
      }
    } catch {
      // Ignore browser pointer lock errors
    }
  }

  /**
   * Synchronously clears overlay guard and re-acquires PC auto pointer lock inside
   * a user gesture (e.g. closing or picking from the Emote Wheel, resuming, starting a match).
   */
  public resumeAndLockMouse(): void {
    this.menuOverlayOpen = false;
    this.requestPointerLock(true);
  }

  private exitPointerLock(): void {
    try {
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock?.();
      }
    } catch {
      // Ignore browser pointer lock errors
    }
    this.pointerLocked = false;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (this.menuOverlayOpen) return;

    if (this.phase === 'title') {
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'KeyP' || code === 'Escape') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        e.preventDefault();
        this.togglePause();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    // Auto-lock mouse seamlessly on any active gameplay key on PC if currently unlocked
    if (!this.pointerLocked && this.settings.mouseLockMode) {
      this.requestPointerLock();
    }

    const alreadyHeld = this.keysHeld.has(code);
    this.keysHeld.add(code);

    if (!alreadyHeld) {
      if (this.deathCam && code === 'Space') {
        e.preventDefault();
        this.skipDeathCam();
        return;
      }
      if (this.spectatingGhost && code === 'Tab') {
        e.preventDefault();
        this.cycleGhostFocus();
        return;
      }
      if (code === 'Space') {
        e.preventDefault();
        this.triggerJumpFlap();
      } else if (code === 'Digit1') {
        this.selectWeapon('sniper');
      } else if (code === 'Digit2') {
        this.selectWeapon('ak47');
      } else if (code === 'Digit3') {
        this.selectWeapon('mp7');
      } else if (code === 'Digit4') {
        this.selectWeapon('uzi');
      } else if (code === 'Digit5') {
        this.selectWeapon('bomb');
      } else if (code === 'Backquote' || code === 'KeyH') {
        this.selectEquip('disguise');
      } else if (code === 'KeyQ' || code === 'KeyB') {
        this.toggleBinoculars();
      } else if (code === 'KeyE') {
        this.triggerPeckDisguise();
      } else if (code === 'KeyC') {
        this.triggerToggleCover();
      } else if (code === 'KeyV' || code === 'ControlLeft') {
        e.preventDefault();
        this.triggerDodgeRoll();
      } else if (code === 'KeyR') {
        this.triggerReload();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
    if (e.code === 'Space' && this.pvy > 2.2) {
      this.pvy *= 0.6;
    }
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.menuOverlayOpen) return;
    if (e.target !== this.canvas) return;
    this.sound.unlock();

    // Auto-lock mouse immediately on any canvas click on PC
    if (!this.pointerLocked && this.settings.mouseLockMode) {
      this.requestPointerLock();
    }

    if (e.button === 2) {
      e.preventDefault();
      this.toggleBinoculars();
      return;
    }

    if (e.button === 0) {
      if (this.pointerLocked) {
        this.setFireHeld(true);
      } else if (
        this.settings.mouseLockMode &&
        !isTouchMobileDevice() &&
        !this.isSoftwareGl &&
        window.innerWidth > 900 &&
        typeof this.canvas.requestPointerLock === 'function'
      ) {
        // Re-acquires PC auto-lock cleanly without misfiring a stray shot
        this.requestPointerLock();
      } else {
        this.mouseDragging = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.setFireHeld(true);
      }
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.menuOverlayOpen) return;
    const baseSens = this.zoomed ? 0.0013 : 0.0032;
    const sens = baseSens * this.settings.aimSensitivity;

    if (this.pointerLocked) {
      this.camYaw += e.movementX * sens;
      this.camPitch = Math.max(-0.55, Math.min(0.88, this.camPitch + e.movementY * sens));
    } else if (this.mouseDragging) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.camYaw += dx * sens * 1.45;
      this.camPitch = Math.max(-0.55, Math.min(0.88, this.camPitch + dy * sens * 1.45));
    }
  };

  private onMouseUp = (): void => {
    this.mouseDragging = false;
    if (!this.gamepadFireHeld) {
      this.fireHeld = false;
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (e.target === this.canvas) {
      e.preventDefault();
    }
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
    this.emitHudSnapshot();
  };

  private onGamepadConnected = (e: GamepadEvent): void => {
    this.gamepadConnected = true;
    this.gamepadName = formatGamepadName(e.gamepad?.id);
    this.showCallout(`${this.gamepadName} Terhubung`);
    this.emitHudSnapshot();
  };

  private onGamepadDisconnected = (): void => {
    const pads = typeof navigator !== 'undefined' ? navigator.getGamepads?.() : null;
    const primary = selectPrimaryGamepad(pads);
    this.gamepadConnected = Boolean(primary);
    this.gamepadName = primary ? formatGamepadName(primary.id) : '';
    if (!primary) {
      this.gamepadMoveX = 0;
      this.gamepadMoveZ = 0;
      this.gamepadGhostVertical = 0;
      if (this.gamepadFireHeld) {
        this.gamepadFireHeld = false;
        this.fireHeld = false;
      }
      this.gamepadZoomHeld = false;
    }
    this.emitHudSnapshot();
  };

  private pollGamepad(dt: number): void {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    let pads: (Gamepad | null)[] | null = null;
    try {
      pads = navigator.getGamepads() as (Gamepad | null)[];
    } catch {
      return;
    }
    const primary = selectPrimaryGamepad(pads);
    const snap = parseGamepadSnapshot(primary, this.gamepadEdge);

    if (snap.connected !== this.gamepadConnected || snap.name !== this.gamepadName) {
      this.gamepadConnected = snap.connected;
      this.gamepadName = snap.name;
      this.emitHudSnapshot();
    }

    if (!snap.connected) {
      this.gamepadMoveX = 0;
      this.gamepadMoveZ = 0;
      this.gamepadGhostVertical = 0;
      if (this.gamepadFireHeld) {
        this.gamepadFireHeld = false;
        this.fireHeld = false;
      }
      this.gamepadZoomHeld = false;
      return;
    }

    if (snap.pausePressed && (this.phase === 'playing' || this.phase === 'paused')) {
      this.togglePause();
      return;
    }

    if (this.phase !== 'playing' || this.menuOverlayOpen) {
      this.gamepadMoveX = 0;
      this.gamepadMoveZ = 0;
      this.gamepadGhostVertical = 0;
      return;
    }

    // Right Stick smooth camera look
    const lookSpeed = (this.zoomed ? 1.35 : 2.85) * this.settings.aimSensitivity;
    if (Math.abs(snap.lookX) > 0.001 || Math.abs(snap.lookY) > 0.001) {
      this.camYaw += snap.lookX * lookSpeed * dt;
      this.camPitch = Math.max(-0.55, Math.min(0.88, this.camPitch + snap.lookY * lookSpeed * 0.72 * dt));
    }

    // Left Stick movement
    this.gamepadMoveX = snap.moveX;
    this.gamepadMoveZ = snap.moveZ;

    // Deathcam skip with A button
    if (this.deathCam) {
      if (snap.jumpPressed) {
        this.skipDeathCam();
      }
      return;
    }

    // Ghost Bird spectator controls
    if (this.spectatingGhost) {
      this.gamepadGhostVertical = snap.ghostAscendHeld ? 1 : snap.ghostDescendHeld ? -1 : 0;
      if (snap.ghostFocusPressed) {
        this.cycleGhostFocus();
      }
      return;
    }

    this.gamepadGhostVertical = 0;

    // LT Zoom / Scope hold
    if (snap.zoomHeld !== this.gamepadZoomHeld) {
      this.gamepadZoomHeld = snap.zoomHeld;
      if (snap.zoomHeld && !this.zoomed) {
        this.toggleBinoculars();
      } else if (!snap.zoomHeld && this.zoomed) {
        this.toggleBinoculars();
      }
    }

    // RT Fire hold
    if (snap.fireHeld !== this.gamepadFireHeld) {
      this.gamepadFireHeld = snap.fireHeld;
      this.setFireHeld(snap.fireHeld);
    }

    // Face buttons & bumpers
    if (snap.jumpPressed) this.triggerJumpFlap();
    if (snap.rollPressed) this.triggerDodgeRoll();
    if (snap.peckPressed) this.triggerPeckDisguise();
    if (snap.coverPressed) this.triggerToggleCover();

    if (snap.prevWeaponPressed || snap.nextWeaponPressed) {
      const curIdx = WEAPON_ORDER.indexOf(this.activeWeapon);
      const delta = snap.nextWeaponPressed ? 1 : -1;
      const nextIdx = (curIdx + delta + WEAPON_ORDER.length) % WEAPON_ORDER.length;
      this.selectWeapon(WEAPON_ORDER[nextIdx]);
    }

    if (snap.emotePressed) {
      this.callbacks.onToggleEmoteWheel?.();
    }
  }

  private onBlurOrHide = (): void => {
    this.keysHeld.clear();
    this.mouseDragging = false;
    this.fireHeld = false;
    this.gamepadFireHeld = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.gamepadMoveX = 0;
    this.gamepadMoveZ = 0;
  };

  private onResize = (): void => {
    this.engine.resize();
  };

  private attachListeners(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onBlurOrHide);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('gamepadconnected', this.onGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.onGamepadDisconnected);
    document.addEventListener('visibilitychange', this.onBlurOrHide);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.softLoopHandle !== null) {
      window.clearTimeout(this.softLoopHandle);
    }
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onBlurOrHide);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('gamepadconnected', this.onGamepadConnected);
    window.removeEventListener('gamepaddisconnected', this.onGamepadDisconnected);
    document.removeEventListener('visibilitychange', this.onBlurOrHide);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.exitPointerLock();
    this.clearDeathCamVisuals();
    this.clearRemotePlayers();
    this.clearActiveBombs();
    this.clearFlock();
    if (this.postPipeline) {
      this.postPipeline.dispose();
      this.postPipeline = null;
    }
    this.world.dispose();
    this.playerRig.dispose();
    this.scene.dispose();
    this.engine.dispose();
  }

  // ==================== COMBAT, WEAPONS & BOMBS ====================

  private pushKillFeed(text: string, tone: KillFeedItem['tone']): void {
    this.killFeed.unshift({
      id: this.killFeedSeq++,
      text,
      tone,
      createdAt: performance.now(),
    });
    if (this.killFeed.length > 4) {
      this.killFeed.length = 4;
    }
  }

  private showCallout(text: string): void {
    this.calloutText = text;
    this.calloutKey++;
    this.calloutTimer = 1.65;
  }

  private fireActiveWeapon(): void {
    const weapon = this.activeWeapon;
    const spec = WEAPON_SPECS[weapon];

    this.weaponAmmo[weapon] = Math.max(0, this.weaponAmmo[weapon] - 1);
    this.shotsFired++;
    this.fireCooldown = spec.fireCooldownSec;
    this.recoil = spec.recoilKick;
    this.trauma = Math.min(1, this.trauma + spec.traumaKick);
    this.sound.playWeaponShot(weapon, 1.0);

    // Align player pigeon facing camera aim yaw immediately on shot
    this.playerYaw = this.camYaw;

    // Update exposure immediately for firing
    const expRes = updatePlayerExposure({
      currentExposure: this.exposure,
      equip: weapon,
      sprinting: false,
      airborne: this.airborne,
      pecking: false,
      justFired: true,
      shotExposureGain: spec.exposurePerShot,
      hitCivilian: false,
      dt: 0,
    });
    this.exposure = expRes.exposure;
    this.revealed = expRes.revealed;

    if (spec.isExplosive) {
      this.throwBomb();
      if (this.weaponAmmo[weapon] === 0) {
        this.triggerReload();
      }
      this.emitHudSnapshot();
      return;
    }

    this.muzzleTimer = weapon === 'sniper' ? 0.08 : 0.045;

    // Compute aim ray directly from camera center + subtle weapon spread
    const rayOrigin = this.camera.position.clone();
    const baseDir = this.camera.getForwardRay(1).direction.normalize();
    const effSpread = this.zoomed ? spec.spreadRad * 0.28 : spec.spreadRad;
    const rayDir = new Vector3(
      baseDir.x + (Math.random() - 0.5) * effSpread * 2,
      baseDir.y + (Math.random() - 0.5) * effSpread * 2,
      baseDir.z + (Math.random() - 0.5) * effSpread * 2,
    ).normalize();

    // Muzzle visual origin near player's right wing weapon barrel
    const muzzleX = this.px + Math.sin(this.playerYaw) * 0.58 + Math.cos(this.playerYaw) * 0.28;
    const muzzleY = this.py + 0.54;
    const muzzleZ = this.pz + Math.cos(this.playerYaw) * 0.58 - Math.sin(this.playerYaw) * 0.28;
    this.spawnGunsmokeBurst(muzzleX, muzzleY, muzzleZ, rayDir.x, rayDir.z, true);

    // Check obstacle + outer building intersection distance first
    const maxShotDist = spec.range;
    const obstacleDist = raycastObstacles(
      { x: rayOrigin.x, y: rayOrigin.y, z: rayOrigin.z },
      { x: rayDir.x, y: rayDir.y, z: rayDir.z },
      maxShotDist,
      this.currentMap.obstacles,
      this.currentMap.outerBuildings,
    );
    let maxAllowedDist = obstacleDist !== null ? obstacleDist : maxShotDist;

    // Also intersect main roof floor plane (y = 0) when inside roof bounds
    if (rayDir.y < -0.01 && rayOrigin.y > 0) {
      const floorT = -rayOrigin.y / rayDir.y;
      if (floorT > 0.5 && floorT < maxAllowedDist) {
        const fx = rayOrigin.x + rayDir.x * floorT;
        const fz = rayOrigin.z + rayDir.z * floorT;
        if (
          Math.abs(fx) <= this.currentMap.roofHalfW &&
          Math.abs(fz) <= this.currentMap.roofHalfD
        ) {
          maxAllowedDist = floorT;
        }
      }
    }

    // Ray-vs-sphere hit test against all living NPC pigeons AND living Multiplayer remote players
    let bestNpc: NpcPigeon | null = null;
    let bestRemote: RemotePlayerEntity | null = null;
    let bestDist = maxAllowedDist;
    let bestHitPoint = rayOrigin.add(rayDir.scale(maxAllowedDist));

    for (const npc of this.npcs) {
      if (!npc.alive) continue;
      const cx = npc.x;
      const cy = npc.y + 0.52;
      const cz = npc.z;
      const ocX = cx - rayOrigin.x;
      const ocY = cy - rayOrigin.y;
      const ocZ = cz - rayOrigin.z;
      const proj = ocX * rayDir.x + ocY * rayDir.y + ocZ * rayDir.z;
      if (proj < 1.0 || proj > bestDist) continue;
      const closestX = rayOrigin.x + rayDir.x * proj;
      const closestY = rayOrigin.y + rayDir.y * proj;
      const closestZ = rayOrigin.z + rayDir.z * proj;
      const perpSq =
        (closestX - cx) * (closestX - cx) +
        (closestY - cy) * (closestY - cy) +
        (closestZ - cz) * (closestZ - cz);
      const hitRadius = weapon === 'sniper' ? 0.66 : this.zoomed ? 0.62 : 0.7;
      if (perpSq <= hitRadius * hitRadius) {
        bestDist = proj;
        bestNpc = npc;
        bestRemote = null;
        bestHitPoint = new Vector3(closestX, closestY, closestZ);
      }
    }

    if (this.isMultiplayer) {
      for (const rp of this.remotePlayers.values()) {
        if (rp.state.role !== 'alive' || rp.state.hp <= 0) continue;
        const cx = rp.x;
        const cy = rp.y + 0.52;
        const cz = rp.z;
        const ocX = cx - rayOrigin.x;
        const ocY = cy - rayOrigin.y;
        const ocZ = cz - rayOrigin.z;
        const proj = ocX * rayDir.x + ocY * rayDir.y + ocZ * rayDir.z;
        if (proj < 1.0 || proj > bestDist) continue;
        const closestX = rayOrigin.x + rayDir.x * proj;
        const closestY = rayOrigin.y + rayDir.y * proj;
        const closestZ = rayOrigin.z + rayDir.z * proj;
        const perpSq =
          (closestX - cx) * (closestX - cx) +
          (closestY - cy) * (closestY - cy) +
          (closestZ - cz) * (closestZ - cz);
        const hitRadius = weapon === 'sniper' ? 0.7 : 0.76;
        if (perpSq <= hitRadius * hitRadius) {
          bestDist = proj;
          bestRemote = rp;
          bestNpc = null;
          bestHitPoint = new Vector3(closestX, closestY, closestZ);
        }
      }
    }

    this.spawnTracer(new Vector3(muzzleX, muzzleY, muzzleZ), bestHitPoint);

    // Sync shot + hit report to authoritative Multiplayer server
    if (this.isMultiplayer && this.mpClient) {
      this.mpClient.sendShoot({
        weaponId: weapon,
        origin: { x: muzzleX, y: muzzleY, z: muzzleZ },
        target: { x: bestHitPoint.x, y: bestHitPoint.y, z: bestHitPoint.z },
        hitPlayerId: bestRemote?.id,
        distance: bestDist,
      });
    }

    // Alert nearby flock & trigger civilian panic flight on gunshot!
    this.notifyFlockOfGunshot(this.px, this.pz, true);

    if (bestRemote) {
      this.shotsHit++;
      bestRemote.hitFlashTimer = 0.09;
      bestRemote.squashY = 0.76;
      this.hitmarkerKey++;
      this.hitmarkerKill = false;
      this.sound.playHitmarker(false);
      this.spawnFeatherBurst(bestRemote.x, bestRemote.y, bestRemote.z, weapon === 'sniper' ? 14 : 9);
    } else if (bestNpc) {
      this.shotsHit++;
      bestNpc.hitFlashTimer = 0.08;
      bestNpc.squashY = 0.78;
      this.spawnFeatherBurst(bestNpc.x, bestNpc.y, bestNpc.z, weapon === 'sniper' ? 14 : 8);

      if (bestNpc.isAgent) {
        const wasStealth = !bestNpc.awareOfPlayer;
        const dmg =
          weapon === 'sniper'
            ? spec.damage
            : bestDist < 8
              ? Math.round(spec.damage * 1.25)
              : spec.damage;
        bestNpc.hp -= dmg;
        bestNpc.awareOfPlayer = true;
        bestNpc.weaponDrawn = true;
        bestNpc.state = 'combat';

        if (bestNpc.hp <= 0) {
          this.eliminateNpc(bestNpc, wasStealth, rayDir);
        } else {
          this.hitmarkerKey++;
          this.hitmarkerKill = false;
          this.sound.playHitmarker(false);
        }
      } else {
        bestNpc.hp = 0;
        bestNpc.alive = false;
        bestNpc.koTimer = 0.7;
        bestNpc.koRollVel = 8;
        bestNpc.vx = rayDir.x * 4;
        bestNpc.vy = 3.2;
        bestNpc.vz = rayDir.z * 4;
        this.civiliansHit++;
        this.score = Math.max(0, this.score - 120);
        this.exposure = 100;
        this.revealed = true;
        this.hitmarkerKey++;
        this.hitmarkerKill = false;
        this.sound.playHitmarker(false);
        this.pushKillFeed('Civilian pigeon hit! Cover blown', 'civilian');
      }
    } else if (obstacleDist !== null || maxAllowedDist < maxShotDist) {
      this.spawnDebrisSparks(bestHitPoint.x, bestHitPoint.y, bestHitPoint.z);
    }

    if (this.weaponAmmo[weapon] === 0) {
      this.triggerReload();
    }
    this.emitHudSnapshot();
  }

  private throwBomb(): void {
    const dir = this.camera.getForwardRay(1).direction.normalize();
    const startX = this.px + Math.sin(this.playerYaw) * 0.55;
    const startY = this.py + 0.78;
    const startZ = this.pz + Math.cos(this.playerYaw) * 0.55;

    const mesh = MeshBuilder.CreateSphere(
      `thrown_bomb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      { diameter: 0.34, segments: 8 },
      this.scene,
    );
    mesh.material = this.bombMat;
    mesh.isPickable = false;
    mesh.position.set(startX, startY, startZ);

    const throwSpeed = 19.5;
    const vx = dir.x * throwSpeed;
    const vy = Math.max(3.6, dir.y * throwSpeed + 5.2);
    const vz = dir.z * throwSpeed;
    this.activeBombs.push({
      mesh,
      x: startX,
      y: startY,
      z: startZ,
      vx,
      vy,
      vz,
      fuseTimer: 1.35,
      bounces: 0,
    });
    if (this.isMultiplayer && this.mpClient) {
      this.mpClient.sendBombThrow({ x: startX, y: startY, z: startZ }, { x: vx, y: vy, z: vz });
    }
    this.showCallout('Bom Dilempar!');
  }

  private updateActiveBombs(dt: number): void {
    if (this.activeBombs.length === 0) return;

    for (let i = this.activeBombs.length - 1; i >= 0; i--) {
      const b = this.activeBombs[i];
      b.fuseTimer -= dt;
      b.vy -= 18.5 * dt;

      const prevX = b.x;
      const prevZ = b.z;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      // Support collision with rooftop / obstacles / outer buildings
      const sup = getWorldSupportHeightAt({
        x: b.x,
        z: b.z,
        currentY: b.y + 0.2,
        obstacles: this.currentMap.obstacles,
        outerBuildings: this.currentMap.outerBuildings,
        roofHalfW: this.currentMap.roofHalfW,
        roofHalfD: this.currentMap.roofHalfD,
      });

      if (sup.supportY !== null && b.y <= sup.supportY + 0.16) {
        b.y = sup.supportY + 0.16;
        if (Math.abs(b.vy) > 1.8) {
          b.vy = -b.vy * 0.42;
          b.vx *= 0.68;
          b.vz *= 0.68;
          b.bounces++;
        } else {
          b.vy = 0;
          b.vx *= 0.85;
          b.vz *= 0.85;
        }
      }

      // Check obstacle bounce
      const col = resolveWorldCollision({
        pos: { x: b.x, z: b.z },
        prevPos: { x: prevX, z: prevZ },
        radius: 0.22,
        altitudeY: b.y,
        obstacles: this.currentMap.obstacles,
        outerBuildings: this.currentMap.outerBuildings,
        roofHalfW: this.currentMap.roofHalfW,
        roofHalfD: this.currentMap.roofHalfD,
      });
      if (Math.hypot(col.x - b.x, col.z - b.z) > 0.05) {
        b.x = col.x;
        b.z = col.z;
        b.vx *= -0.45;
        b.vz *= -0.45;
        b.bounces++;
      }

      b.mesh.position.set(b.x, b.y, b.z);
      b.mesh.rotation.x += dt * 8;
      b.mesh.rotation.z += dt * 6;
      const pulse = 1 + Math.sin((1.35 - b.fuseTimer) * 26) * 0.14;
      b.mesh.scaling.set(pulse, pulse, pulse);

      // Proximity impact check against living agents & remote players
      let nearAgent = false;
      for (const npc of this.npcs) {
        if (!npc.alive || !npc.isAgent) continue;
        if (Math.hypot(npc.x - b.x, npc.y + 0.4 - b.y, npc.z - b.z) < 1.35) {
          nearAgent = true;
          break;
        }
      }
      if (!nearAgent && this.isMultiplayer && !b.isRemote) {
        for (const rp of this.remotePlayers.values()) {
          if (rp.state.role !== 'alive' || rp.state.hp <= 0) continue;
          if (Math.hypot(rp.x - b.x, rp.y + 0.4 - b.y, rp.z - b.z) < 1.45) {
            nearAgent = true;
            break;
          }
        }
      }

      if (b.fuseTimer <= 0 || nearAgent || b.y < -12) {
        this.detonateBomb(b.x, Math.max(0.2, b.y), b.z, Boolean(b.isRemote));
        b.mesh.dispose();
        this.activeBombs.splice(i, 1);
      }
    }
  }

  private detonateBomb(x: number, y: number, z: number, isRemoteVisualOnly = false): void {
    const spec = WEAPON_SPECS.bomb;
    const blastRadius = spec.blastRadius ?? 6.2;

    this.sound.playBombExplosion();
    this.trauma = Math.min(1, this.trauma + 0.65);

    // Explosion plume: soft expanding billboard smoke clouds + crisp hot sparks
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 4.2;
      this.spawnSmokePuff(
        x + (Math.random() - 0.5) * 0.6,
        y + 0.3,
        z + (Math.random() - 0.5) * 0.6,
        Math.cos(a) * spd,
        1.8 + Math.random() * 3.4,
        Math.sin(a) * spd,
        0.55 + Math.random() * 0.35,
        1.8 + Math.random() * 1.1,
        0.52,
      );
    }
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 3.4 + Math.random() * 5.6;
      this.spawnParticle(
        'spark',
        x,
        y + 0.2,
        z,
        Math.cos(a) * spd,
        2.8 + Math.random() * 4.0,
        Math.sin(a) * spd,
        0.34 + Math.random() * 0.22,
        0.45 + Math.random() * 0.35,
      );
    }

    this.notifyFlockOfGunshot(x, z, true);

    let anyAgentHit = false;
    if (!isRemoteVisualOnly) {
      for (const npc of this.npcs) {
        if (!npc.alive) continue;
        const dist = Math.hypot(npc.x - x, npc.y + 0.4 - y, npc.z - z);
        const dmg = computeBombDamageAtDistance(dist, blastRadius, spec.damage);
        if (dmg <= 0) continue;

        const blastDir = new Vector3(
          npc.x - x,
          0.65,
          npc.z - z,
        ).normalize();

        npc.hitFlashTimer = 0.1;
        npc.squashY = 0.72;
        this.spawnFeatherBurst(npc.x, npc.y, npc.z, 12);

        if (npc.isAgent) {
          anyAgentHit = true;
          const wasStealth = !npc.awareOfPlayer;
          npc.hp -= dmg;
          npc.awareOfPlayer = true;
          npc.weaponDrawn = true;
          npc.state = 'combat';
          if (npc.hp <= 0) {
            this.eliminateNpc(npc, wasStealth, blastDir);
          } else {
            this.hitmarkerKey++;
            this.hitmarkerKill = false;
            this.sound.playHitmarker(false);
          }
        } else {
          npc.hp = 0;
          npc.alive = false;
          npc.koTimer = 0.75;
          npc.koRollVel = 9;
          npc.vx = blastDir.x * 5.2;
          npc.vy = 4.0;
          npc.vz = blastDir.z * 5.2;
          this.civiliansHit++;
          this.score = Math.max(0, this.score - 120);
          this.pushKillFeed('Civilian pigeon caught in blast!', 'civilian');
        }
      }

      if (this.isMultiplayer && this.mpClient) {
        for (const rp of this.remotePlayers.values()) {
          if (rp.state.role !== 'alive' || rp.state.hp <= 0) continue;
          const dist = Math.hypot(rp.x - x, rp.y + 0.4 - y, rp.z - z);
          if (dist <= blastRadius) {
            anyAgentHit = true;
            this.mpClient.sendBombHit(rp.id, dist, { x, y, z });
          }
        }
      }
    }

    if (anyAgentHit) {
      this.shotsHit++;
    }
    this.emitHudSnapshot();
  }

  private eliminateNpc(npc: NpcPigeon, wasStealth: boolean, shotDir: Vector3): void {
    npc.alive = false;
    npc.koTimer = 0.9;
    npc.koRollVel = (Math.random() > 0.5 ? 1 : -1) * 10;
    npc.vx = shotDir.x * 5.2;
    npc.vy = 3.8;
    npc.vz = shotDir.z * 5.2;
    npc.rig.glintMesh.isVisible = false;
    npc.rig.muzzleFlashMesh.isVisible = false;

    this.eliminatedRivals++;
    this.comboCount++;
    this.comboTimer = 6.5;

    const pts = calculateEliminationPoints({
      archetype: npc.archetype,
      wasStealthKill: wasStealth,
      comboCount: this.comboCount,
    });
    this.score += pts;
    this.bestScore = saveBestScore(this.score);

    this.hitstopTimer = 0.048;
    this.trauma = Math.min(1, this.trauma + 0.36);
    this.hitmarkerKey++;
    this.hitmarkerKill = true;
    this.sound.playHitmarker(true);
    this.spawnFeatherBurst(npc.x, npc.y, npc.z, 18);

    const callout = getEliminationCallout(this.eliminatedRivals);
    this.showCallout(callout);
    this.pushKillFeed(
      `${npc.name} (${npc.archetype}) neutralized +${pts}`,
      'agent',
    );
  }

  private notifyFlockOfGunshot(originX: number, originZ: number, byPlayer: boolean): void {
    const hw = this.currentMap.roofHalfW;
    const hd = this.currentMap.roofHalfD;

    for (const npc of this.npcs) {
      if (!npc.alive) continue;
      const dist = Math.hypot(npc.x - originX, npc.z - originZ);

      if (!npc.isAgent) {
        if (dist < 16 && npc.state !== 'panic_fly') {
          npc.state = 'panic_fly';
          npc.stateTimer = 2.2 + Math.random() * 1.8;
          const awayAngle = Math.atan2(npc.x - originX, npc.z - originZ) + (Math.random() - 0.5) * 0.9;
          npc.targetX = Math.max(-hw + 2, Math.min(hw - 2, npc.x + Math.sin(awayAngle) * 14));
          npc.targetZ = Math.max(-hd + 2, Math.min(hd - 2, npc.z + Math.cos(awayAngle) * 14));
          npc.targetY = 3.2 + Math.random() * 2.8;
          npc.vy = 5.4 + Math.random() * 1.6;
          this.spawnFeatherBurst(npc.x, npc.y, npc.z, 3);
        }
      } else if (byPlayer && dist < 34) {
        const canSee = hasLineOfSight(
          { x: npc.x, y: npc.y + 0.7, z: npc.z },
          { x: this.px, y: this.py + 0.6, z: this.pz },
          this.currentMap.obstacles,
          this.currentMap.outerBuildings,
        );
        if (canSee || dist < 12) {
          if (!npc.awareOfPlayer) {
            npc.awareOfPlayer = true;
            npc.state = 'alert';
            npc.telegraphTimer = getMissionConfig(this.mission, this.difficulty).rivalReactionSec;
            this.sound.playAgentAlert();
          }
        }
      }
    }
    this.sound.playWingFlap(0.11);
  }

  // ==================== MAIN SIMULATION TICK ====================

  private tick(dt: number): void {
    this.pollGamepad(dt);

    // Visual-only timers always advance in real dt (even during brief hitstop)
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.6);
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - dt * 2.2);
    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.calloutText = null;
    }

    // Expire old kill feed lines after 5s
    const nowMs = performance.now();
    if (this.killFeed.length > 0) {
      this.killFeed = this.killFeed.filter((k) => nowMs - k.createdAt < 5000);
    }

    this.visualElapsedSec += dt;

    if (this.phase === 'paused' || this.phase === 'gameover') {
      this.updateParticles(dt * 0.25);
      return;
    }

    if (this.phase === 'title') {
      this.updateTitleTour(dt);
      this.updateNpcs(dt, true);
      this.updateParticles(dt);
      this.world.updateEffects(
        dt,
        this.camera.position.x,
        this.camera.position.y,
        this.camera.position.z,
        this.visualElapsedSec,
      );
      return;
    }

    // Brief defeat/victory beat before freezing summary modal
    if (this.pendingOutcome) {
      this.defeatDelayTimer -= dt;
      this.updateParticles(dt);
      this.updateCamera(dt);
      if (this.defeatDelayTimer <= 0) {
        this.finalizeMatch(this.pendingOutcome.outcome, this.pendingOutcome.reason);
      }
      return;
    }

    // Hitstop freeze for heavy elimination impact
    let simDt = dt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      simDt = 0;
    }

    if (simDt > 0) {
      this.elapsedSec += simDt;
      if (!this.isMultiplayer) {
        this.timeRemainingSec = Math.max(0, this.timeRemainingSec - simDt);
      }

      if (this.comboTimer > 0) {
        this.comboTimer -= simDt;
        if (this.comboTimer <= 0) this.comboCount = 0;
      }

      // Ambient pigeon coos across rooftop
      this.ambientCooTimer -= simDt;
      if (this.ambientCooTimer <= 0) {
        this.ambientCooTimer = 3.5 + Math.random() * 4.5;
        this.sound.playPigeonCoo(0.045);
      }

      // Subtle ambient rain patter on rainy maps
      if (this.currentMap.rainIntensity > 0.05) {
        this.ambientRainTimer -= simDt;
        if (this.ambientRainTimer <= 0) {
          this.ambientRainTimer = 0.72 + Math.random() * 0.2;
          this.sound.playRainPatter(this.currentMap.rainIntensity);
        }
      }

      // Advance Deathcam countdown if active
      if (this.deathCam) {
        this.deathCam.remainingSec = Math.max(0, this.deathCam.remainingSec - simDt);
        if (this.deathCamKillerRing) {
          this.deathCamKillerRing.rotation.y += simDt * 3.8;
          const pulse = 1 + Math.sin(this.elapsedSec * 12) * 0.14;
          this.deathCamKillerRing.scaling.set(pulse, pulse, pulse);
        }
        if (this.deathCam.remainingSec <= 0) {
          this.finishDeathCam();
        }
      } else if (this.spectatingGhost) {
        this.updateGhostPlayer(simDt);
      } else {
        this.updatePlayer(simDt);
      }

      this.updateRemotePlayers(simDt);
      this.updateActiveBombs(simDt);
      this.updateNpcs(simDt, false);
      this.updateParticles(simDt);

      // Broadcast local player (or floating Ghost Bird!) state to Multiplayer room at ~15Hz
      if (this.isMultiplayer && this.mpClient) {
        this.mpStateSendAccum += simDt;
        if (this.mpStateSendAccum >= 0.066) {
          this.mpStateSendAccum = 0;
          this.mpClient.send({
            type: 'player:state',
            x: this.px,
            y: this.py,
            z: this.pz,
            yaw: this.playerYaw,
            pitch: this.camPitch,
            vx: this.pvx,
            vz: this.pvz,
            airborne: this.spectatingGhost ? true : this.airborne,
            pecking: this.pecking,
            emote: this.activeEmote,
            inCover: this.inCover,
            coverPeeking: this.inCover && this.coverPeekTimer > 0,
            coverEdgeDir: this.inCover && this.coverWall ? this.coverWall.edgePeekDir : 0,
            rolling: this.rolling,
            perchedOnWire: this.perchedWireIndex !== null,
            equip: this.equip,
            activeWeapon: this.activeWeapon,
            revealed: this.revealed,
          });
        }
      }

      // Single-player victory/defeat evaluation (triggers Deathcam on elimination!)
      if (!this.isMultiplayer && !this.deathCam) {
        const rivalsAlive = this.countAliveRivals();
        const check = evaluateMatchOutcome({
          playerHp: this.hp,
          rivalsAlive,
          timeRemainingSec: this.timeRemainingSec,
        });
        if (check.done && check.outcome !== 'none') {
          if (check.outcome === 'defeat' && check.reason === 'eliminated' && this.lastFatalNpc) {
            const dist = Math.max(
              1,
              Math.round(
                Math.hypot(
                  this.lastFatalNpc.pos.x - this.px,
                  this.lastFatalNpc.pos.y - this.py,
                  this.lastFatalNpc.pos.z - this.pz,
                ),
              ),
            );
            this.sound.playDefeat();
            this.startDeathCam(
              {
                killerId: String(this.lastFatalNpc.id),
                killerName: this.lastFatalNpc.name,
                killerIsBot: true,
                weaponId: 'pistol',
                weaponLabel: 'PISTOL',
                killerPos: { ...this.lastFatalNpc.pos },
                victimPos: { x: this.px, y: this.py, z: this.pz },
                distanceMeters: dist,
                durationSec: 4.0,
                remainingSec: 4.0,
              },
              null,
              this.lastFatalNpc.id,
            );
          } else {
            this.pendingOutcome = { outcome: check.outcome, reason: check.reason };
            this.defeatDelayTimer = check.outcome === 'victory' ? 0.55 : 0.45;
            if (check.outcome === 'victory') {
              this.score += Math.round(this.timeRemainingSec * 4) + (this.civiliansHit === 0 ? 250 : 0);
              this.bestScore = saveBestScore(this.score);
              this.sound.playVictory();
            } else {
              this.sound.playDefeat();
            }
          }
        }
      }
    }

    if (this.deathCam) {
      this.updateDeathCamCamera(dt);
    } else {
      this.updateCamera(dt);
    }

    // Advance volumetric mist, god-rays, pulsing beacons, 3D rain & puddle splash ripples
    this.world.updateEffects(
      dt,
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
      this.visualElapsedSec,
    );

    // Throttle React HUD snapshots to ~12 Hz for rock-solid 60fps
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }
  }

  /**
   * Free-flying ethereal Ghost Bird movement while waiting for the round to finish.
   * Flies smoothly in 3D space across the entire arena & outer skyline!
   */
  private updateGhostPlayer(dt: number): void {
    this.ghostHoverTime += dt;
    this.wingFlapTime += dt * 0.55;

    const turnSpeed = 2.0;
    if (this.keysHeld.has('ArrowLeft')) this.camYaw -= turnSpeed * dt;
    if (this.keysHeld.has('ArrowRight')) this.camYaw += turnSpeed * dt;

    let inputForward = 0;
    let inputRight = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) inputForward += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) inputForward -= 1;
    if (this.keysHeld.has('KeyD')) inputRight += 1;
    if (this.keysHeld.has('KeyA')) inputRight -= 1;
    inputRight += this.touchMoveX + this.gamepadMoveX;
    inputForward -= this.touchMoveY - this.gamepadMoveZ;

    let verticalInput = this.ghostVerticalTouch || this.gamepadGhostVertical;
    if (this.keysHeld.has('Space')) verticalInput = 1;
    if (this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight') || this.keysHeld.has('KeyC')) {
      verticalInput = -1;
    }

    const mag = Math.hypot(inputForward, inputRight);
    if (mag > 1) {
      inputForward /= mag;
      inputRight /= mag;
    }

    const flySpeed = 9.5;
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);

    const desiredVx = (sinY * cosP * inputForward + cosY * inputRight) * flySpeed;
    const desiredVz = (cosY * cosP * inputForward - sinY * inputRight) * flySpeed;
    const desiredVy = (-sinP * inputForward) * flySpeed * 0.75 + verticalInput * 6.8;

    const damp = 1 - Math.exp(-8 * dt);
    this.pvx += (desiredVx - this.pvx) * damp;
    this.pvy += (desiredVy - this.pvy) * damp;
    this.pvz += (desiredVz - this.pvz) * damp;

    this.px = Math.max(-OUTER_WORLD_BOUND + 2, Math.min(OUTER_WORLD_BOUND - 2, this.px + this.pvx * dt));
    this.py = Math.max(1.6, Math.min(26, this.py + this.pvy * dt));
    this.pz = Math.max(-OUTER_WORLD_BOUND + 2, Math.min(OUTER_WORLD_BOUND - 2, this.pz + this.pvz * dt));

    const yawDiff = Math.atan2(
      Math.sin(this.camYaw - this.playerYaw),
      Math.cos(this.camYaw - this.playerYaw),
    );
    this.playerYaw += yawDiff * (1 - Math.exp(-10 * dt));

    // Gentle ethereal float bobbing for the Ghost Bird!
    const bobY = Math.sin(this.ghostHoverTime * 2.6) * 0.18;
    setPigeonGhostStyle(this.playerRig, true, this.bank);
    this.playerRig.root.setEnabled(true);
    this.playerRig.root.position.set(this.px, this.py + bobY, this.pz);
    this.playerRig.root.rotation.y = this.playerYaw;

    animatePigeonRig(this.playerRig, {
      walkPhase: 0,
      moveSpeedRatio: 0.4,
      airborne: true,
      wingFlapTime: this.wingFlapTime,
      pecking: false,
      peckPhase: 0,
      weaponDrawn: false,
      recoil: 0,
      squashY: 1,
      hitFlashActive: false,
      bank: this.bank,
    });
  }

  private updateRemotePlayers(dt: number): void {
    if (!this.isMultiplayer) return;
    const damp = 1 - Math.exp(-14 * dt);

    for (const rp of this.remotePlayers.values()) {
      const st = rp.state;
      const isGhost = st.role === 'ghost';

      // Smooth position & yaw interpolation
      rp.x += (st.x - rp.x) * damp;
      rp.y += (st.y - rp.y) * damp;
      rp.z += (st.z - rp.z) * damp;
      const yDiff = Math.atan2(Math.sin(st.yaw - rp.yaw), Math.cos(st.yaw - rp.yaw));
      rp.yaw += yDiff * damp;

      if (rp.hitFlashTimer > 0) rp.hitFlashTimer -= dt;
      if (rp.recoil > 0) rp.recoil = Math.max(0, rp.recoil - dt * 6.5);
      if (rp.muzzleTimer > 0) {
        rp.muzzleTimer -= dt;
        rp.rig.muzzleFlashMesh.isVisible = rp.muzzleTimer > 0;
      } else {
        rp.rig.muzzleFlashMesh.isVisible = false;
      }
      rp.squashY += (1 - rp.squashY) * (1 - Math.exp(-10 * dt));

      // Living players NEVER see ghosts; once you are a Ghost Bird, you see all other floating ghosts too!
      const visible = !isGhost || this.spectatingGhost;
      rp.rig.root.setEnabled(visible);
      setPigeonGhostStyle(rp.rig, isGhost, this.bank);

      // Show glowing spectral beacon ONLY in Ghost Spectator mode above living REAL active players!
      const showBeacon = this.spectatingGhost && !isGhost && st.hp > 0;
      rp.ghostBeacon.setEnabled(showBeacon);
      if (showBeacon) {
        rp.ghostBeacon.position.set(rp.x, rp.y, rp.z);
        rp.ghostBeacon.rotation.y += dt * 2.2;
      }

      if (!visible) continue;

      const spd = Math.hypot(st.vx, st.vz);
      rp.walkPhase += spd * dt * 4.4;
      if (st.airborne || isGhost) rp.wingFlapTime += dt * (isGhost ? 0.55 : 1.0);
      if (st.pecking) rp.peckPhase += dt;
      if (st.emote) {
        if (rp.lastEmote !== st.emote) {
          rp.lastEmote = st.emote;
          rp.emoteTime = 0;
        } else {
          rp.emoteTime += dt;
        }
      } else {
        rp.lastEmote = null;
        rp.emoteTime = 0;
      }

      rp.rig.root.position.set(rp.x, rp.y, rp.z);
      rp.rig.root.rotation.y = rp.yaw;
      rp.rig.shadowDisc.isVisible = !isGhost && !st.perchedOnWire;
      rp.rig.shadowDisc.position.y = Math.max(0.018, -rp.y + 0.018);

      animatePigeonRig(rp.rig, {
        walkPhase: rp.walkPhase,
        moveSpeedRatio: Math.min(1.3, spd / 4.2),
        airborne: st.airborne || isGhost,
        wingFlapTime: rp.wingFlapTime,
        pecking: st.pecking,
        peckPhase: rp.peckPhase,
        emote: isGhost ? null : st.emote ?? null,
        emoteTime: rp.emoteTime,
        inCover: st.inCover,
        coverPeeking: st.coverPeeking,
        coverEdgeDir: st.coverEdgeDir,
        rolling: st.rolling,
        rollProgress: st.rolling ? (this.elapsedSec * 2.4) % 1 : 0,
        perchedOnWire: st.perchedOnWire,
        weaponDrawn: !isGhost && isWeaponSlot(st.equip),
        activeWeapon: st.activeWeapon,
        recoil: rp.recoil,
        squashY: rp.squashY,
        hitFlashActive: rp.hitFlashTimer > 0,
        showAgentAccessories: shouldShowAgentAccessories(
          st.revealed || isWeaponSlot(st.equip),
          isGhost,
        ),
        bank: this.bank,
      });
    }
  }

  private updateDeathCamCamera(dt: number): void {
    if (!this.deathCam) return;
    const progress = 1 - this.deathCam.remainingSec / Math.max(0.1, this.deathCam.durationSec);

    // Track live killer position if killer is still moving
    let kx = this.deathCam.killerPos.x;
    let ky = this.deathCam.killerPos.y;
    let kz = this.deathCam.killerPos.z;
    if (this.deathCamTargetRemoteId) {
      const rp = this.remotePlayers.get(this.deathCamTargetRemoteId);
      if (rp) {
        kx = rp.x;
        ky = rp.y;
        kz = rp.z;
      }
    } else if (this.deathCamTargetNpcId !== null) {
      const npc = this.npcs.find((n) => n.id === this.deathCamTargetNpcId);
      if (npc) {
        kx = npc.x;
        ky = npc.y;
        kz = npc.z;
      }
    }

    if (this.deathCamKillerRing) {
      this.deathCamKillerRing.position.set(kx, ky + 1.45, kz);
    }

    const vx = this.deathCam.victimPos.x;
    const vy = this.deathCam.victimPos.y;
    const vz = this.deathCam.victimPos.z;

    const dx = kx - vx;
    const dz = kz - vz;
    const dHoriz = Math.max(0.5, Math.hypot(dx, dz));
    const dirX = dx / dHoriz;
    const dirZ = dz / dHoriz;

    // Smooth cinematic zoom sweep: starts near victim looking down the red beam, glides right up toward the killer!
    const sweepT = Math.min(1, progress * 1.45);
    const ease = 1 - Math.pow(1 - sweepT, 3);
    const standOff = Math.min(4.8, dHoriz * 0.45);
    const camX = vx + (kx - dirX * standOff - vx) * ease - dirZ * 1.15;
    const camY = vy + 2.4 + (ky + 2.0 - (vy + 2.4)) * ease;
    const camZ = vz + (kz - dirZ * standOff - vz) * ease + dirX * 1.15;

    const damp = 1 - Math.exp(-7 * dt);
    this.camCurrentPos.x += (camX - this.camCurrentPos.x) * damp;
    this.camCurrentPos.y += (camY - this.camCurrentPos.y) * damp;
    this.camCurrentPos.z += (camZ - this.camCurrentPos.z) * damp;

    this.camCurrentLook.x += (kx - this.camCurrentLook.x) * damp;
    this.camCurrentLook.y += (ky + 0.65 - this.camCurrentLook.y) * damp;
    this.camCurrentLook.z += (kz - this.camCurrentLook.z) * damp;

    this.camera.fov += (0.68 - this.camera.fov) * (1 - Math.exp(-5 * dt));
    this.resetCameraRoll();
    this.camera.position.copyFrom(this.camCurrentPos);
    this.camera.setTarget(this.camCurrentLook);
    this.camera.rotation.z = 0;
    this.camera.upVector.set(0, 1, 0);
  }

  private updateTitleTour(dt: number): void {
    this.titleAngle += dt * 0.14;
    const rad = 17.5;
    const cx = Math.sin(this.titleAngle) * rad;
    const cz = Math.cos(this.titleAngle) * rad - 1.5;
    const cy = 6.2 + Math.sin(this.titleAngle * 1.4) * 1.1;
    this.resetCameraRoll();
    this.camera.position.set(cx, cy, cz);
    this.camera.setTarget(new Vector3(-1.5, 1.3, 0.5));
    this.camera.rotation.z = 0;
    this.camera.upVector.set(0, 1, 0);
    this.camera.fov = 0.88;

    // Keep player pigeon calmly pecking in center-foreground on title screen
    this.peckPhase += dt;
    animatePigeonRig(this.playerRig, {
      walkPhase: 0,
      moveSpeedRatio: 0,
      airborne: false,
      wingFlapTime: 0,
      pecking: true,
      peckPhase: this.peckPhase,
      weaponDrawn: false,
      recoil: 0,
      squashY: 1,
      hitFlashActive: false,
      bank: this.bank,
    });
  }

  private updatePlayer(dt: number): void {
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 6.5);
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      this.playerRig.muzzleFlashMesh.isVisible = this.muzzleTimer > 0;
    } else {
      this.playerRig.muzzleFlashMesh.isVisible = false;
    }
    if (this.hitFlashTimer > 0) this.hitFlashTimer -= dt;
    if (this.dizzyTimer > 0) {
      this.dizzyTimer = Math.max(0, this.dizzyTimer - dt);
      this.dizzyTime += dt;
    }

    // Per-weapon reload timer
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        this.weaponAmmo[this.activeWeapon] = WEAPON_SPECS[this.activeWeapon].magSize;
      }
    }

    // Full-auto sustained fire for AK-47, MP7, and UZI
    if (
      this.fireHeld &&
      WEAPON_SPECS[this.activeWeapon].auto &&
      !this.reloading &&
      !this.rolling &&
      this.fireCooldown <= 0
    ) {
      this.triggerFire();
    }

    if (this.wireRegrabCooldown > 0) {
      this.wireRegrabCooldown = Math.max(0, this.wireRegrabCooldown - dt);
    }

    // Peck & Emote timers
    if (this.pecking) {
      this.peckTimer -= dt;
      this.peckPhase += dt;
      if (this.peckTimer <= 0) {
        this.pecking = false;
      }
    }
    if (this.activeEmote) {
      this.emoteTimer -= dt;
      this.emoteElapsed += dt;
      const emoteDef = getEmoteDefinition(this.activeEmote);
      this.exposure = Math.max(0, this.exposure - emoteDef.exposureCoolPerSec * dt);
      this.revealed = this.exposure >= 50;
      if (this.emoteTimer <= 0) {
        this.activeEmote = null;
        this.emoteTimer = 0;
        this.emoteElapsed = 0;
      }
    }

    // Smooth keyboard turn fallback (ArrowLeft / ArrowRight when no mouse drag)
    const turnSpeed = this.zoomed ? 0.95 : 2.1;
    if (this.keysHeld.has('ArrowLeft')) this.camYaw -= turnSpeed * dt;
    if (this.keysHeld.has('ArrowRight')) this.camYaw += turnSpeed * dt;

    // Combined Keyboard + Touch joystick movement vector
    let inputForward = 0;
    let inputRight = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) inputForward += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) inputForward -= 1;
    if (this.keysHeld.has('KeyD')) inputRight += 1;
    if (this.keysHeld.has('KeyA')) inputRight -= 1;

    inputRight += this.touchMoveX + this.gamepadMoveX;
    inputForward -= this.touchMoveY - this.gamepadMoveZ; // screen-up is negative Y

    // Update edible bread crumb respawns & proximity indicator
    this.nearCrumb = false;
    for (const cluster of this.world.crumbClusters) {
      if (!cluster.available) {
        cluster.respawnTimer -= dt;
        if (cluster.respawnTimer <= 0) {
          cluster.available = true;
          for (const m of cluster.meshes) {
            m.isVisible = true;
          }
        }
      } else if (Math.hypot(cluster.x - this.px, cluster.z - this.pz) <= 2.15) {
        this.nearCrumb = true;
      }
    }

    // Detect close living bird for contextual [E] Patok Burung Asli prompt
    this.nearCivilianBird =
      !this.airborne &&
      this.perchedWireIndex === null &&
      findPeckableBirdTarget({
        playerX: this.px,
        playerY: this.py,
        playerZ: this.pz,
        playerYaw: this.playerYaw,
        birds: this.npcs,
        maxRange: PLAYER_PECK_BIRD_RANGE,
      }) !== null;

    if (this.rollCooldown > 0) this.rollCooldown = Math.max(0, this.rollCooldown - dt);
    if (this.coverPeekTimer > 0) this.coverPeekTimer = Math.max(0, this.coverPeekTimer - dt);

    // Check nearby cover wall for contextual prompt
    this.nearbyWall =
      !this.airborne && this.perchedWireIndex === null
        ? findNearbyCoverWall(
            { x: this.px, z: this.pz },
            1.2,
            this.currentMap.obstacles,
            this.currentMap.roofHalfW,
            this.currentMap.roofHalfD,
          )
        : null;
    if (this.inCover) {
      if (!this.nearbyWall) {
        this.inCover = false;
        this.coverWall = null;
      } else if (this.coverWall && this.nearbyWall.obstacleId === this.coverWall.obstacleId) {
        // Keep edgePeekDir updated dynamically as the player slides toward the wall edge!
        this.coverWall = this.nearbyWall;
      }
    }

    const mag = Math.hypot(inputForward, inputRight);
    if (mag > 1) {
      inputForward /= mag;
      inputRight /= mag;
    }

    if (mag > 0.15) {
      this.pecking = false;
      this.cancelEmote();
    }

    const wantsSprint =
      (this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight')) &&
      mag > 0.2 &&
      !this.zoomed &&
      !this.inCover &&
      !this.rolling &&
      this.stamina > 8;

    const baseSpeed = this.zoomed ? 2.1 : wantsSprint ? 6.6 : 4.2;
    if (wantsSprint) {
      this.stamina = Math.max(0, this.stamina - 28 * dt);
    } else if (!this.rolling) {
      this.stamina = Math.min(MAX_STAMINA, this.stamina + 18 * dt);
    }

    // Transform local move input into camera-relative world XZ
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const dizzyRatio = Math.min(1, this.dizzyTimer / CIVILIAN_PECK_DIZZY_SEC);
    const dizzySwayRight =
      dizzyRatio > 0.02
        ? Math.sin(this.dizzyTime * 5.2) * 0.32 * dizzyRatio
        : 0;
    const effForward = inputForward;
    const effRight = inputRight + dizzySwayRight;
    let desiredVx = (sinY * effForward + cosY * effRight) * baseSpeed;
    let desiredVz = (cosY * effForward - sinY * effRight) * baseSpeed;

    // Handle active Dodge Roll velocity vs Wall Cover sliding vs Normal walk
    if (this.rolling) {
      this.rollTimer -= dt;
      this.pvx = this.rollVx;
      this.pvz = this.rollVz;
      if (this.rollTimer <= 0) {
        this.rolling = false;
        this.pvx *= 0.35;
        this.pvz *= 0.35;
        this.squashY = 0.84;
      }
    } else if (this.inCover && this.coverWall) {
      // Check if player intentionally pushes away from the cover wall to break cover
      const awayDot =
        (desiredVx * this.coverWall.normalX + desiredVz * this.coverWall.normalZ) /
        Math.max(0.01, baseSpeed);
      if (awayDot > 0.65 && mag > 0.45) {
        this.inCover = false;
        this.coverWall = null;
        this.coverPeekTimer = 0;
      } else {
        // Slide smoothly parallel along the cover wall while keeping back pressed against it!
        const tangentX = -this.coverWall.normalZ;
        const tangentZ = this.coverWall.normalX;
        const slideDot = desiredVx * tangentX + desiredVz * tangentZ;
        desiredVx = tangentX * slideDot * 0.55;
        desiredVz = tangentZ * slideDot * 0.55;
        const damp = 1 - Math.exp(-16 * dt);
        this.pvx += (desiredVx - this.pvx) * damp;
        this.pvz += (desiredVz - this.pvz) * damp;
      }
    } else {
      const accel = this.airborne ? 7 : 15;
      const damp = 1 - Math.exp(-accel * dt);
      this.pvx += (desiredVx - this.pvx) * damp;
      this.pvz += (desiredVz - this.pvz) * damp;
    }

    let shadowGroundY = 0;

    if (this.perchedWireIndex !== null && this.currentMap.wires[this.perchedWireIndex]) {
      // Perched on an overhead electrical cable! Sidestep smoothly along the sagging wire.
      const wire = this.currentMap.wires[this.perchedWireIndex];
      const normMoveX = baseSpeed > 0.01 ? desiredVx / baseSpeed : 0;
      const normMoveZ = baseSpeed > 0.01 ? desiredVz / baseSpeed : 0;
      const step = stepAlongWire(wire, this.perchedWireT, normMoveX, normMoveZ, dt, 3.0);
      const prevX = this.px;
      const prevZ = this.pz;
      this.perchedWireT = step.nextT;
      this.px = step.point.x;
      this.py = step.point.y;
      this.pz = step.point.z;
      this.pvx = dt > 1e-4 ? (this.px - prevX) / dt : 0;
      this.pvz = dt > 1e-4 ? (this.pz - prevZ) / dt : 0;
      this.pvy = 0;
      this.airborne = false;
      this.flutterCount = 0;
      this.onOuterBuilding = false;
      this.coyoteTimer = 0.14;
      shadowGroundY = this.py;
    } else {
      // Coyote time & buffered jump (supports main rooftop, parapet ledge, props & outer buildings!)
      const supBefore = getWorldSupportHeightAt({
        x: this.px,
        z: this.pz,
        currentY: this.py,
        obstacles: this.currentMap.obstacles,
        outerBuildings: this.currentMap.outerBuildings,
        roofHalfW: this.currentMap.roofHalfW,
        roofHalfD: this.currentMap.roofHalfD,
      });
      const grounded =
        supBefore.supportY !== null &&
        this.py <= supBefore.supportY + 0.05 &&
        this.pvy <= 0.15;

      if (grounded) {
        this.coyoteTimer = 0.11;
        if (this.airborne) {
          this.airborne = false;
          this.flutterCount = 0;
          this.squashY = 0.78;
          if (supBefore.onOuterBuilding && !this.onOuterBuilding) {
            this.showCallout('Gedung Luar · Posisi Sniper');
          }
        }
        this.onOuterBuilding = supBefore.onOuterBuilding;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
        this.airborne = true;
        this.onOuterBuilding = false;
      }

      if (this.jumpBufferTimer > 0 && !this.rolling) {
        this.jumpBufferTimer -= dt;
        if (this.coyoteTimer > 0) {
          this.pvy = 7.6;
          this.coyoteTimer = 0;
          this.jumpBufferTimer = 0;
          this.airborne = true;
          this.squashY = 1.22;
          this.sound.playWingFlap(0.14);
          this.spawnFeatherBurst(this.px, this.py, this.pz, 3);
        }
      }

      // Gravity (gentler glide descent while holding Space)
      const gravity = this.pvy < 0 && this.keysHeld.has('Space') ? 9.2 : 19.5;
      this.pvy -= gravity * dt;

      // Integrate & resolve full-world collision (main rooftop parapet + obstacles + outer buildings)
      const prevPos = { x: this.px, z: this.pz };
      const nextPos = resolveWorldCollision({
        pos: { x: this.px + this.pvx * dt, z: this.pz + this.pvz * dt },
        prevPos,
        radius: PLAYER_RADIUS,
        altitudeY: this.py,
        obstacles: this.currentMap.obstacles,
        outerBuildings: this.currentMap.outerBuildings,
        roofHalfW: this.currentMap.roofHalfW,
        roofHalfD: this.currentMap.roofHalfD,
      });
      this.px = nextPos.x;
      this.pz = nextPos.z;
      this.py += this.pvy * dt;

      // Check landing on main rooftop, parapet ledge, obstacles, or outer buildings
      const supAfter = getWorldSupportHeightAt({
        x: this.px,
        z: this.pz,
        currentY: this.py,
        obstacles: this.currentMap.obstacles,
        outerBuildings: this.currentMap.outerBuildings,
        roofHalfW: this.currentMap.roofHalfW,
        roofHalfD: this.currentMap.roofHalfD,
      });
      if (supAfter.supportY !== null && this.py <= supAfter.supportY) {
        this.py = supAfter.supportY;
        this.pvy = 0;
        if (supAfter.onOuterBuilding && !this.onOuterBuilding) {
          this.showCallout('Gedung Luar · Posisi Sniper');
        }
        this.onOuterBuilding = supAfter.onOuterBuilding;
      }
      shadowGroundY = supAfter.supportY ?? this.py - 8;

      // Snap onto overhead power line when gliding/flying close to a wire!
      if (
        this.airborne &&
        !this.rolling &&
        this.wireRegrabCooldown <= 0 &&
        this.pvy <= 1.6 &&
        this.currentMap.wires.length > 0
      ) {
        const wireHit = findWirePerchPoint(
          { x: this.px, y: this.py, z: this.pz },
          this.currentMap.wires,
          0.95,
        );
        if (wireHit) {
          this.perchedWireIndex = wireHit.wireIndex;
          this.perchedWireT = wireHit.t;
          this.px = wireHit.point.x;
          this.py = wireHit.point.y;
          this.pz = wireHit.point.z;
          this.pvx = 0;
          this.pvy = 0;
          this.pvz = 0;
          this.airborne = false;
          this.flutterCount = 0;
          this.onOuterBuilding = false;
          this.squashY = 0.82;
          shadowGroundY = this.py;
          this.sound.playCoverSnap();
          this.showCallout('Bertengger di Kabel Listrik');
        }
      }

      // City updraft rescue if pigeon drops deep into street alley between buildings
      if (this.py < -5.5) {
        this.pvy = 11.8;
        this.flutterCount = 0;
        this.stamina = Math.max(this.stamina, 60);
        const toCenterX = -this.px;
        const toCenterZ = -this.pz;
        const dCenter = Math.max(1, Math.hypot(toCenterX, toCenterZ));
        this.pvx = (toCenterX / dCenter) * 5.2;
        this.pvz = (toCenterZ / dCenter) * 5.2;
        this.sound.playWingFlap(0.16);
        this.showCallout('Angin Kota Mengangkatmu!');
      }
    }

    // Smoothly orient pigeon
    const horizSpeed = Math.hypot(this.pvx, this.pvz);
    const holdingWeapon = isWeaponSlot(this.equip);
    let targetYaw = this.playerYaw;
    if (this.inCover && this.coverWall && this.coverPeekTimer <= 0) {
      targetYaw = Math.atan2(this.coverWall.normalX, this.coverWall.normalZ);
    } else if (holdingWeapon || this.zoomed || this.coverPeekTimer > 0 || this.perchedWireIndex !== null) {
      targetYaw = this.camYaw;
    } else if (horizSpeed > 0.35) {
      targetYaw = Math.atan2(this.pvx, this.pvz);
    }
    const yawDiff = Math.atan2(
      Math.sin(targetYaw - this.playerYaw),
      Math.cos(targetYaw - this.playerYaw),
    );
    this.playerYaw += yawDiff * (1 - Math.exp(-14 * dt));

    // Distance-synced pigeon walk cycle
    this.walkPhase += horizSpeed * dt * 4.4;
    if (this.airborne) this.wingFlapTime += dt;
    this.squashY += (1 - this.squashY) * (1 - Math.exp(-12 * dt));

    // Update stealth exposure state (emoting & blending near flock rapidly cools exposure!)
    const nearFlock = this.isNearAliveFlockBird(10.0);
    const expState = updatePlayerExposure({
      currentExposure: this.exposure,
      equip: this.equip,
      sprinting: wantsSprint,
      airborne: this.airborne,
      pecking: this.pecking,
      emoting: this.activeEmote !== null,
      nearFlock,
      inCover: this.inCover && this.coverPeekTimer <= 0,
      justFired: false,
      hitCivilian: false,
      dt,
    });
    this.exposure = expState.exposure;
    const safeInEmote = isPlayerSafeInEmoteDisguise({
      activeEmote: this.activeEmote,
      equip: this.equip,
      exposure: this.exposure,
      nearFlock,
    });
    this.revealed = safeInEmote ? false : expState.revealed;

    // Apply visual peek shift when firing out of wall cover
    let renderX = this.px;
    let renderY = this.py;
    let renderZ = this.pz;
    const isPeeking = this.inCover && this.coverPeekTimer > 0;
    const coverEdgeDir = this.inCover && this.coverWall ? this.coverWall.edgePeekDir : 0;
    if (isPeeking && this.coverWall) {
      if (coverEdgeDir !== 0) {
        const rightX = this.coverWall.normalZ * coverEdgeDir;
        const rightZ = -this.coverWall.normalX * coverEdgeDir;
        renderX += rightX * 0.28 + this.coverWall.normalX * 0.12;
        renderZ += rightZ * 0.28 + this.coverWall.normalZ * 0.12;
      } else {
        renderX += this.coverWall.normalX * 0.22;
        renderZ += this.coverWall.normalZ * 0.22;
        if (this.coverWall.wallHeight <= 1.2) {
          renderY += 0.14;
        }
      }
    }

    this.playerRig.root.position.set(renderX, renderY, renderZ);
    this.playerRig.root.rotation.y = this.playerYaw;
    const hidePlayerMesh =
      this.zoomed || this.settings.povMode === 'first_person';
    this.playerRig.root.setEnabled(!hidePlayerMesh);

    this.playerRig.shadowDisc.isVisible = this.perchedWireIndex === null;
    this.playerRig.shadowDisc.position.y = Math.max(0.018, shadowGroundY - renderY + 0.018);

    const rollProgress = this.rolling
      ? Math.max(0, Math.min(1, 1 - this.rollTimer / this.rollDuration))
      : 0;

    animatePigeonRig(this.playerRig, {
      walkPhase: this.walkPhase,
      moveSpeedRatio: Math.min(1.3, horizSpeed / 4.2),
      airborne: this.airborne,
      wingFlapTime: this.wingFlapTime,
      pecking: this.pecking,
      peckPhase: this.peckPhase,
      emote: this.activeEmote,
      emoteTime: this.emoteElapsed,
      inCover: this.inCover,
      coverPeeking: isPeeking,
      coverEdgeDir,
      rolling: this.rolling,
      rollProgress,
      rollAxis: this.rollAxis,
      perchedOnWire: this.perchedWireIndex !== null,
      weaponDrawn: holdingWeapon,
      activeWeapon: this.activeWeapon,
      recoil: this.recoil,
      squashY: this.squashY,
      hitFlashActive: this.hitFlashTimer > 0,
      showAgentAccessories: shouldShowAgentAccessories(this.revealed, this.spectatingGhost),
      dizzyAmount: Math.min(1, this.dizzyTimer / CIVILIAN_PECK_DIZZY_SEC),
      dizzyTime: this.dizzyTime,
      bank: this.bank,
    });
  }

  private updateNpcs(dt: number, titleDemoMode: boolean): void {
    const cfg = getMissionConfig(this.mission, this.difficulty);
    let activeShooters = 0;
    for (const n of this.npcs) {
      if (n.alive && n.isAgent && n.state === 'combat' && n.telegraphTimer > 0) {
        activeShooters++;
      }
    }

    for (const npc of this.npcs) {
      // KO tumble & dissolve transition
      if (!npc.alive) {
        if (npc.koTimer > 0) {
          npc.koTimer -= dt;
          npc.vy -= 18 * dt;
          npc.x += npc.vx * dt;
          npc.z += npc.vz * dt;
          npc.y = Math.max(0.12, npc.y + npc.vy * dt);
          npc.rig.root.position.set(npc.x, npc.y, npc.z);
          npc.rig.bodyPivot.rotation.z += npc.koRollVel * dt;
          npc.rig.bodyPivot.rotation.x += 4.5 * dt;
          if (npc.koTimer <= 0.18) {
            const s = Math.max(0.01, npc.koTimer / 0.18);
            npc.rig.root.scaling.set(s, s, s);
          }
          if (npc.koTimer <= 0) {
            npc.rig.root.setEnabled(false);
          }
        }
        continue;
      }

      if (npc.hitFlashTimer > 0) npc.hitFlashTimer -= dt;
      if (npc.peckCooldown > 0) npc.peckCooldown = Math.max(0, npc.peckCooldown - dt);
      if (npc.dazedTimer > 0) npc.dazedTimer = Math.max(0, npc.dazedTimer - dt);
      if (npc.peckingPlayerTimer > 0) {
        npc.peckingPlayerTimer = Math.max(0, npc.peckingPlayerTimer - dt);
      }
      if (npc.recoil > 0) npc.recoil = Math.max(0, npc.recoil - dt * 6);
      if (npc.muzzleTimer > 0) {
        npc.muzzleTimer -= dt;
        npc.rig.muzzleFlashMesh.isVisible = npc.muzzleTimer > 0;
      } else {
        npc.rig.muzzleFlashMesh.isVisible = false;
      }
      npc.squashY += (1 - npc.squashY) * (1 - Math.exp(-10 * dt));

      const distToPlayer = Math.hypot(this.px - npc.x, this.pz - npc.z);
      const canSeePlayer =
        !titleDemoMode &&
        !this.spectatingGhost &&
        !this.deathCam &&
        this.hp > 0 &&
        distToPlayer < 46 &&
        hasLineOfSight(
          { x: npc.x, y: npc.y + 0.7, z: npc.z },
          { x: this.px, y: this.py + 0.65, z: this.pz },
          this.currentMap.obstacles,
          this.currentMap.outerBuildings,
        );

      const nearFlock = this.isNearAliveFlockBird(10.0);
      const playerSafeInEmote = isPlayerSafeInEmoteDisguise({
        activeEmote: this.activeEmote,
        equip: this.equip,
        exposure: this.exposure,
        nearFlock,
      });

      // Rival Agent detection of exposed player (players blending in with emotes are treated as normal pigeons!)
      if (!titleDemoMode && npc.isAgent) {
        if (this.revealed && !playerSafeInEmote && canSeePlayer && distToPlayer < 26) {
          if (!npc.awareOfPlayer) {
            npc.awareOfPlayer = true;
            npc.state = 'alert';
            npc.activeEmote = null;
            npc.telegraphTimer = cfg.rivalReactionSec;
            this.sound.playAgentAlert();
          }
        } else if (
          npc.awareOfPlayer &&
          ((!this.revealed && !canSeePlayer && distToPlayer > 14) ||
            (playerSafeInEmote && (distToPlayer > 8.5 || !canSeePlayer)))
        ) {
          // Player successfully blended in as a pigeon or broke LOS and cooled disguise!
          npc.awareOfPlayer = false;
          npc.weaponDrawn = false;
          npc.state = 'wander';
          npc.activeEmote = null;
          npc.rig.glintMesh.isVisible = false;
        }
      }

      // Behavior State Machine (3 distinct rival archetypes + territorial real birds when player is exposed!)
      let moveSpeed = 1.6;
      let isPecking = false;
      let isAirborne = false;

      if (npc.dazedTimer > 0) {
        // Staggered / startled after being counter-pecked by the player!
        npc.activeEmote = null;
        npc.weaponDrawn = false;
        npc.rig.glintMesh.isVisible = false;
        npc.vx *= Math.exp(-3.6 * dt);
        npc.vz *= Math.exp(-3.6 * dt);
        npc.yaw += 5.4 * dt;
      } else if (npc.state === 'panic_fly') {
        npc.activeEmote = null;
        isAirborne = true;
        npc.stateTimer -= dt;
        npc.wingFlapTime += dt;
        const dx = npc.targetX - npc.x;
        const dz = npc.targetZ - npc.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.6) {
          npc.vx = (dx / d) * 7.2;
          npc.vz = (dz / d) * 7.2;
          npc.yaw = Math.atan2(npc.vx, npc.vz);
        }
        const desiredY = npc.stateTimer > 0.7 ? npc.targetY : 0;
        npc.y += (desiredY - npc.y) * Math.min(1, dt * 3.2);
        if (npc.stateTimer <= 0 && npc.y <= 0.15) {
          npc.y = 0;
          npc.state = 'wander';
          npc.stateTimer = 2 + Math.random() * 2;
        }
      } else if (
        !titleDemoMode &&
        !npc.isAgent &&
        this.revealed &&
        !this.spectatingGhost &&
        !this.deathCam &&
        this.hp > 0 &&
        Math.abs(this.py - npc.y) <= 1.25 &&
        distToPlayer <= CIVILIAN_PECK_DETECT_RANGE &&
        canSeePlayer
      ) {
        // Real civilian bird spots an exposed agent nearby -> rushes in & pecks at close range!
        npc.activeEmote = null;
        npc.weaponDrawn = false;
        const toPlayerYaw = Math.atan2(this.px - npc.x, this.pz - npc.z);
        npc.yaw = toPlayerYaw;

        if (distToPlayer > CIVILIAN_PECK_RANGE * 0.85) {
          const chaseSpeed = 3.45;
          npc.vx = Math.sin(toPlayerYaw) * chaseSpeed;
          npc.vz = Math.cos(toPlayerYaw) * chaseSpeed;
        } else {
          npc.vx *= 0.75;
          npc.vz *= 0.75;
        }

        if (distToPlayer <= CIVILIAN_PECK_RANGE) {
          isPecking = true;
          npc.peckPhase += dt * 1.4;
          if (npc.peckCooldown <= 0) {
            npc.peckCooldown = CIVILIAN_PECK_COOLDOWN_SEC;
            npc.peckingPlayerTimer = 0.45;
            npc.squashY = 1.2;

            // Peck causes temporary dizziness & light HP scratch!
            this.dizzyTimer = applyCivilianPeckDizziness(this.dizzyTimer);
            this.hp = computeCivilianPeckDamage(this.hp);
            this.damageFlash = Math.max(this.damageFlash, 0.34);
            this.trauma = Math.max(this.trauma, 0.26);
            this.hitFlashTimer = 0.12;
            this.squashY = 0.84;
            this.spawnFeatherBurst(this.px, this.py + 0.45, this.pz, 5);
            this.sound.playDizzyPeckHit();
            this.showCallout('DIPATOK BURUNG ASLI! PUSING!');
          }
        }
      } else if (npc.isAgent && npc.state === 'alert') {
        npc.activeEmote = null;
        // Visible & audible windup telegraph before drawing & firing
        npc.vx *= 0.85;
        npc.vz *= 0.85;
        npc.weaponDrawn = true;
        npc.yaw = Math.atan2(this.px - npc.x, this.pz - npc.z);
        npc.rig.glintMesh.isVisible = true;
        npc.rig.glintMesh.rotation.y += dt * 10;
        npc.telegraphTimer -= dt;
        if (npc.telegraphTimer <= 0) {
          npc.state = 'combat';
          npc.fireCooldown = 0.25 + Math.random() * 0.4;
          npc.rig.glintMesh.isVisible = false;
        }
      } else if (npc.isAgent && npc.state === 'combat') {
        npc.weaponDrawn = true;
        const toPlayerYaw = Math.atan2(this.px - npc.x, this.pz - npc.z);
        npc.yaw = toPlayerYaw;

        // Archetype-specific combat movement!
        if (npc.archetype === 'stalker') {
          // Flanker: circles & strafes aggressively around player
          const strafeAngle = toPlayerYaw + (npc.id % 2 === 0 ? 1.15 : -1.15);
          const chaseMix = distToPlayer > 12 ? 0.5 : -0.15;
          moveSpeed = cfg.rivalMoveSpeed;
          npc.vx =
            (Math.sin(strafeAngle) * 0.85 + Math.sin(toPlayerYaw) * chaseMix) * moveSpeed;
          npc.vz =
            (Math.cos(strafeAngle) * 0.85 + Math.cos(toPlayerYaw) * chaseMix) * moveSpeed;
        } else if (npc.archetype === 'sharpshooter') {
          // Holds distance & high accuracy vantage; backs up if player rushes close
          moveSpeed = cfg.rivalMoveSpeed * 0.65;
          if (distToPlayer < 11) {
            npc.vx = -Math.sin(toPlayerYaw) * moveSpeed;
            npc.vz = -Math.cos(toPlayerYaw) * moveSpeed;
          } else {
            npc.vx *= 0.82;
            npc.vz *= 0.82;
          }
        } else {
          // Infiltrator: cautious cover-advancing skirmisher
          moveSpeed = cfg.rivalMoveSpeed * 0.82;
          if (!canSeePlayer || distToPlayer > 14) {
            npc.vx = Math.sin(toPlayerYaw) * moveSpeed;
            npc.vz = Math.cos(toPlayerYaw) * moveSpeed;
          } else {
            const side = toPlayerYaw + Math.PI * 0.5 * (npc.id % 2 === 0 ? 1 : -1);
            npc.vx = Math.sin(side) * moveSpeed * 0.55;
            npc.vz = Math.cos(side) * moveSpeed * 0.55;
          }
        }

        // Fire with attack token pool + clear windup telegraph
        npc.fireCooldown -= dt;
        if (canSeePlayer && npc.fireCooldown <= 0) {
          if (npc.telegraphTimer > 0) {
            npc.telegraphTimer -= dt;
            npc.rig.glintMesh.isVisible = true;
            npc.rig.glintMesh.rotation.y += dt * 14;
            if (npc.telegraphTimer <= 0) {
              npc.rig.glintMesh.isVisible = false;
              this.fireRivalShot(npc, cfg.rivalAccuracy);
              npc.fireCooldown =
                npc.archetype === 'sharpshooter'
                  ? 1.75 + Math.random() * 0.6
                  : 1.05 + Math.random() * 0.65;
            }
          } else if (activeShooters < cfg.maxSimultaneousShooters) {
            activeShooters++;
            npc.telegraphTimer =
              npc.archetype === 'sharpshooter' ? 0.62 : 0.38;
          }
        } else if (!canSeePlayer) {
          npc.rig.glintMesh.isVisible = false;
          npc.telegraphTimer = 0;
        }
      } else {
        // Calm rooftop wander / peck disguise behavior
        npc.weaponDrawn = false;
        npc.rig.glintMesh.isVisible = false;
        npc.stateTimer -= dt;

        // Subtle suspicious tells for observant binocular scouts!
        if (npc.isAgent && !titleDemoMode) {
          npc.suspiciousTellTimer -= dt;
          if (npc.suspiciousTellTimer <= 0) {
            npc.suspiciousTellTimer = 5.5 + Math.random() * 5.5;
            if (npc.archetype === 'sharpshooter') {
              // Brief metallic scope glint flash
              npc.rig.glintMesh.isVisible = true;
              window.setTimeout(() => {
                if (!this.disposed && npc.alive && npc.state !== 'alert' && npc.state !== 'combat') {
                  npc.rig.glintMesh.isVisible = false;
                }
              }, 380);
            } else if (npc.archetype === 'stalker') {
              // Sharp tactical glance toward nearest cover/player
              npc.yaw = Math.atan2(this.px - npc.x, this.pz - npc.z);
            }
          }
        }

        if (npc.state === 'emote') {
          npc.emoteElapsed += dt;
          npc.vx *= 0.8;
          npc.vz *= 0.8;
          if (npc.activeEmote === 'dance') {
            npc.yaw += Math.sin(npc.emoteElapsed * 3.4) * 1.4 * dt;
          }
          if (npc.stateTimer <= 0) {
            npc.activeEmote = null;
            npc.emoteElapsed = 0;
            npc.state = 'wander';
            npc.stateTimer = 2.4 + Math.random() * 3.4;
            if (
              this.world.crumbPositions.length > 0 &&
              Math.random() < (npc.isAgent ? 0.35 : 0.72)
            ) {
              const crumb =
                this.world.crumbPositions[
                  Math.floor(Math.random() * this.world.crumbPositions.length)
                ];
              npc.targetX = crumb.x + (Math.random() - 0.5) * 1.6;
              npc.targetZ = crumb.z + (Math.random() - 0.5) * 1.6;
            } else {
              const pt = this.randomOpenRooftopPoint(2.0);
              npc.targetX = pt.x;
              npc.targetZ = pt.z;
            }
          }
        } else if (npc.state === 'peck') {
          npc.activeEmote = null;
          isPecking = true;
          npc.peckPhase += dt;
          npc.vx *= 0.8;
          npc.vz *= 0.8;
          if (npc.stateTimer <= 0) {
            // Frequently follow pecking with a natural flock emote (preen, puff up, coo, shake, etc.)
            if (Math.random() < (npc.isAgent ? 0.42 : 0.54)) {
              const chosenEmote = pickFlockEmote(Math.random());
              const def = getEmoteDefinition(chosenEmote);
              npc.state = 'emote';
              npc.activeEmote = chosenEmote;
              npc.emoteElapsed = 0;
              npc.stateTimer = def.durationSec * (0.9 + Math.random() * 0.35);
              if (chosenEmote === 'shake' || chosenEmote === 'flap') {
                this.spawnFeatherBurst(npc.x, npc.y, npc.z, chosenEmote === 'shake' ? 3 : 2);
              } else if (chosenEmote === 'coo' && !titleDemoMode && distToPlayer < 13) {
                this.sound.playPigeonCoo(0.032);
              }
            } else {
              npc.state = 'wander';
              npc.stateTimer = 2.6 + Math.random() * 3.8;
              if (
                this.world.crumbPositions.length > 0 &&
                Math.random() < (npc.isAgent ? 0.35 : 0.72)
              ) {
                const crumb =
                  this.world.crumbPositions[
                    Math.floor(Math.random() * this.world.crumbPositions.length)
                  ];
                npc.targetX = crumb.x + (Math.random() - 0.5) * 1.4;
                npc.targetZ = crumb.z + (Math.random() - 0.5) * 1.4;
              } else {
                const pt = this.randomOpenRooftopPoint(2.0);
                npc.targetX = pt.x;
                npc.targetZ = pt.z;
              }
            }
          }
        } else {
          npc.activeEmote = null;
          // Wander to target
          const dx = npc.targetX - npc.x;
          const dz = npc.targetZ - npc.z;
          const dist = Math.hypot(dx, dz);
          const roamSpeed =
            npc.isAgent && npc.archetype === 'stalker' ? 2.45 : 1.55;
          if (dist > 0.65 && npc.stateTimer > 0) {
            npc.vx = (dx / dist) * roamSpeed;
            npc.vz = (dz / dist) * roamSpeed;
            const desiredYaw = Math.atan2(npc.vx, npc.vz);
            const diff = Math.atan2(
              Math.sin(desiredYaw - npc.yaw),
              Math.cos(desiredYaw - npc.yaw),
            );
            npc.yaw += diff * Math.min(1, dt * 6);
          } else {
            // Stop to perform one of the 7 pigeon emotes OR peck crumbs
            if (Math.random() < (npc.isAgent ? 0.5 : 0.62)) {
              const chosenEmote = pickFlockEmote(Math.random());
              const def = getEmoteDefinition(chosenEmote);
              npc.state = 'emote';
              npc.activeEmote = chosenEmote;
              npc.emoteElapsed = 0;
              npc.stateTimer = def.durationSec * (0.9 + Math.random() * 0.35);
              if (chosenEmote === 'shake' || chosenEmote === 'flap') {
                this.spawnFeatherBurst(npc.x, npc.y, npc.z, chosenEmote === 'shake' ? 3 : 2);
              } else if (chosenEmote === 'coo' && !titleDemoMode && distToPlayer < 13) {
                this.sound.playPigeonCoo(0.032);
              }
            } else {
              npc.state = 'peck';
              npc.stateTimer = 1.8 + Math.random() * 3.0;
            }
          }
        }
      }

      // Move & resolve collisions on the active map
      const resolved = resolveRooftopCollision(
        { x: npc.x + npc.vx * dt, z: npc.z + npc.vz * dt },
        0.4,
        npc.y,
        this.currentMap.obstacles,
        this.currentMap.roofHalfW,
        this.currentMap.roofHalfD,
      );
      npc.x = resolved.x;
      npc.z = resolved.z;

      const spd = Math.hypot(npc.vx, npc.vz);
      npc.walkPhase += spd * dt * 4.5;

      npc.rig.root.position.set(npc.x, npc.y, npc.z);
      npc.rig.root.rotation.y = npc.yaw;
      npc.rig.shadowDisc.position.y = Math.max(0.018, -npc.y + 0.018);
      if (npc.ghostBeacon) {
        const showBotBeacon = this.spectatingGhost && npc.isAgent && npc.alive;
        npc.ghostBeacon.setEnabled(showBotBeacon);
        if (showBotBeacon) {
          npc.ghostBeacon.position.set(npc.x, npc.y, npc.z);
          npc.ghostBeacon.rotation.y += dt * 2.0;
        }
      }

      animatePigeonRig(npc.rig, {
        walkPhase: npc.walkPhase,
        moveSpeedRatio: Math.min(1.2, spd / 2.6),
        airborne: isAirborne,
        wingFlapTime: npc.wingFlapTime,
        pecking: isPecking || npc.peckingPlayerTimer > 0,
        peckPhase: npc.peckPhase,
        emote: npc.activeEmote,
        emoteTime: npc.emoteElapsed,
        weaponDrawn: npc.weaponDrawn,
        recoil: npc.recoil,
        squashY: npc.squashY,
        hitFlashActive: npc.hitFlashTimer > 0,
        showAgentAccessories:
          npc.isAgent &&
          (npc.state === 'alert' || npc.state === 'combat' || npc.weaponDrawn),
        dizzyAmount: npc.dazedTimer > 0 ? Math.min(1, npc.dazedTimer / 1.8) : 0,
        dizzyTime: this.elapsedSec + npc.id,
        bank: this.bank,
      });
    }
  }

  private fireRivalShot(npc: NpcPigeon, baseAccuracy: number): void {
    npc.recoil = 1.0;
    npc.muzzleTimer = 0.06;
    const dist = Math.hypot(this.px - npc.x, this.pz - npc.z);
    const distVol = Math.max(0.25, 1 - dist / 42);
    this.sound.playPistolShot(distVol);

    const start = new Vector3(
      npc.x + Math.sin(npc.yaw) * 0.45,
      npc.y + 0.55,
      npc.z + Math.cos(npc.yaw) * 0.45,
    );

    // Dodge roll i-frames evade incoming bullets! Wall cover cuts hit chance by 70%!
    const isRollEvading = this.rolling && this.rollTimer > 0.1;
    const coverMult = this.inCover && this.coverPeekTimer <= 0 ? 0.28 : 1.0;

    const archBonus = npc.archetype === 'sharpshooter' ? 0.16 : 0;
    const hitChance = isRollEvading
      ? 0
      : Math.max(
          0.08,
          Math.min(0.84, (baseAccuracy + archBonus - dist * 0.012) * coverMult),
        );
    const hitsPlayer = Math.random() < hitChance;

    const target = hitsPlayer
      ? new Vector3(this.px, this.py + 0.5, this.pz)
      : new Vector3(
          this.px + (Math.random() - 0.5) * 2.8,
          this.py + 0.35 + Math.random() * 0.8,
          this.pz + (Math.random() - 0.5) * 2.8,
        );

    this.spawnGunsmokeBurst(start.x, start.y, start.z, Math.sin(npc.yaw), Math.cos(npc.yaw));
    this.spawnTracer(start, target);

    if (hitsPlayer) {
      const dmg = npc.archetype === 'sharpshooter' ? 17 : 11;
      this.hp = Math.max(0, this.hp - dmg);
      this.damageFlash = 0.85;
      this.hitFlashTimer = 0.08;
      this.trauma = Math.min(1, this.trauma + 0.38);
      this.sound.playPlayerHurt();
      this.spawnFeatherBurst(this.px, this.py, this.pz, 8);
      if (this.hp <= 0) {
        this.lastFatalNpc = {
          id: npc.id,
          name: npc.name,
          pos: { x: npc.x, y: npc.y, z: npc.z },
        };
        if (this.isMultiplayer && this.mpClient) {
          this.mpClient.sendSelfEliminated({
            killerName: npc.name,
            killerPos: { x: npc.x, y: npc.y, z: npc.z },
            victimPos: { x: this.px, y: this.py, z: this.pz },
            weaponLabel: 'PISTOL',
          });
        }
      }
      this.emitHudSnapshot();
    } else {
      if (isRollEvading) {
        this.showCallout('Dodged!');
      }
      this.spawnDebrisSparks(target.x, Math.max(0.05, target.y), target.z);
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.isVisible = false;
        p.mesh.setEnabled(false);
        continue;
      }
      const ratio = p.life / p.maxLife;
      if (p.kind === 'smoke') {
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.vx *= 0.94;
        p.vz *= 0.94;
        const grow = p.baseScale * (1 + (1 - ratio) * 1.4);
        p.mesh.scaling.set(grow, grow, grow);
        p.mesh.rotation.y += p.rotSpeed * dt;
      } else if (p.kind === 'feather') {
        p.vy = Math.max(-1.6, p.vy - 4.2 * dt);
        p.vx *= 0.96;
        p.vz *= 0.96;
        p.mesh.position.x += (p.vx + Math.sin(p.life * 10) * 0.4) * dt;
        p.mesh.position.y = Math.max(0.04, p.mesh.position.y + p.vy * dt);
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += p.rotSpeed * dt;
        p.mesh.rotation.z += p.rotSpeed * 0.8 * dt;
      } else if (p.kind === 'spark') {
        p.vy -= 14 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y = Math.max(0.03, p.mesh.position.y + p.vy * dt);
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += p.rotSpeed * dt;
        p.mesh.visibility = ratio;
      }
    }

    // Update soft radial billboard gunsmoke wisps with smooth quadratic alpha fade
    for (let i = 0; i < this.smokeParticles.length; i++) {
      const sp = this.smokeParticles[i];
      if (!sp.active) continue;
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.active = false;
        sp.mesh.isVisible = false;
        sp.mesh.setEnabled(false);
        continue;
      }
      const ratio = sp.life / sp.maxLife;
      sp.mesh.position.x += sp.vx * dt;
      sp.mesh.position.y += sp.vy * dt;
      sp.mesh.position.z += sp.vz * dt;
      sp.vx *= 0.91;
      sp.vy *= 0.94;
      sp.vz *= 0.91;
      const grow = sp.baseScale * (1 + (1 - ratio) * 0.65);
      sp.mesh.scaling.set(grow, grow, grow);
      sp.mesh.rotation.z += sp.rotSpeed * dt;
      sp.mesh.visibility = (sp.baseAlpha ?? 0.25) * ratio * ratio;
    }

    // Update curved alpha-textured loose pigeon feathers with gentle aerodynamic leaf flutter
    for (let i = 0; i < this.featherParticles.length; i++) {
      const fp = this.featherParticles[i];
      if (!fp.active) continue;
      fp.life -= dt;
      if (fp.life <= 0) {
        fp.active = false;
        fp.mesh.isVisible = false;
        fp.mesh.setEnabled(false);
        continue;
      }
      fp.vy = Math.max(-0.95, fp.vy - 2.6 * dt);
      fp.vx *= 0.965;
      fp.vz *= 0.965;
      const swayX = Math.sin(fp.life * 7.5 + i) * 0.55;
      const swayZ = Math.cos(fp.life * 6.2 + i * 1.3) * 0.42;
      fp.mesh.position.x += (fp.vx + swayX) * dt;
      fp.mesh.position.y = Math.max(0.04, fp.mesh.position.y + fp.vy * dt);
      fp.mesh.position.z += (fp.vz + swayZ) * dt;
      fp.mesh.rotation.x += Math.sin(fp.life * 5.2 + i) * 1.8 * dt;
      fp.mesh.rotation.y += fp.rotSpeed * 0.7 * dt;
      fp.mesh.rotation.z = Math.sin(fp.life * 6.8 + i) * 0.65;
      const fadeRatio = Math.min(1, fp.life / 0.3);
      const sc = fp.baseScale * fadeRatio;
      fp.mesh.scaling.set(sc, sc, sc);
    }
  }

  private updateCamera(dt: number): void {
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);

    // Forward look direction vector
    const fwdX = sinY * cosP;
    const fwdY = -sinP;
    const fwdZ = cosY * cosP;

    const baseFovRad = (this.settings.fovDegrees * Math.PI) / 180;
    const zoomFov =
      this.equip === 'sniper' ? WEAPON_SPECS.sniper.zoomFovRad : 0.3;
    const targetFov = this.zoomed ? zoomFov : baseFovRad;
    this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-14 * dt));

    if (this.zoomed || this.settings.povMode === 'first_person') {
      const eyeH = this.inCover && this.coverPeekTimer <= 0 ? 0.66 : 0.82;
      this.tmpVecA.set(this.px, this.py + eyeH, this.pz);
      this.tmpVecB.set(
        this.px + fwdX * 16,
        this.py + eyeH + fwdY * 16,
        this.pz + fwdZ * 16,
      );
      this.camCurrentPos.copyFrom(this.tmpVecA);
      this.camCurrentLook.copyFrom(this.tmpVecB);
    } else {
      const isClose = this.settings.povMode === 'close_shoulder';
      const pivotX = this.px;
      const pivotY = this.py + (this.inCover && this.coverPeekTimer <= 0 ? 0.8 : 0.96);
      const pivotZ = this.pz;

      const rightX = cosY;
      const rightZ = -sinY;
      const backDist = isClose ? 2.25 : 3.35;
      const shoulderOffset = isClose ? 0.54 : 0.42;

      let desiredX = pivotX - fwdX * backDist + rightX * shoulderOffset;
      let desiredY = Math.max(this.py - 1.5, pivotY - fwdY * backDist + (isClose ? 0.32 : 0.45));
      let desiredZ = pivotZ - fwdZ * backDist + rightZ * shoulderOffset;

      // Wall pull-in raycast against rooftop obstacles & outer buildings so camera never clips inside cover
      const dirX = desiredX - pivotX;
      const dirY = desiredY - pivotY;
      const dirZ = desiredZ - pivotZ;
      const fullDist = Math.hypot(dirX, dirY, dirZ);
      if (fullDist > 0.1) {
        const hitT = raycastObstacles(
          { x: pivotX, y: pivotY, z: pivotZ },
          { x: dirX / fullDist, y: dirY / fullDist, z: dirZ / fullDist },
          fullDist,
          this.currentMap.obstacles,
          this.currentMap.outerBuildings,
        );
        if (hitT !== null) {
          const safeDist = Math.max(0.85, hitT - 0.35);
          desiredX = pivotX + (dirX / fullDist) * safeDist;
          desiredY = Math.max(this.py + 0.25, pivotY + (dirY / fullDist) * safeDist);
          desiredZ = pivotZ + (dirZ / fullDist) * safeDist;
        }
      }

      // Clamp camera inside parapet only when player is walking inside main rooftop; allow free outer camera when flying, Ghost Spectating, or on outer buildings!
      const playerInsideLowRoof =
        !this.spectatingGhost &&
        Math.abs(this.px) < this.currentMap.roofHalfW - 0.8 &&
        Math.abs(this.pz) < this.currentMap.roofHalfD - 0.8 &&
        this.py < 0.85 &&
        this.perchedWireIndex === null;

      if (playerInsideLowRoof) {
        desiredX = Math.max(-this.currentMap.roofHalfW + 0.7, Math.min(this.currentMap.roofHalfW - 0.7, desiredX));
        desiredZ = Math.max(-this.currentMap.roofHalfD + 0.7, Math.min(this.currentMap.roofHalfD - 0.7, desiredZ));
        desiredY = Math.max(0.45, desiredY);
      } else {
        desiredX = Math.max(-OUTER_WORLD_BOUND + 1, Math.min(OUTER_WORLD_BOUND - 1, desiredX));
        desiredZ = Math.max(-OUTER_WORLD_BOUND + 1, Math.min(OUTER_WORLD_BOUND - 1, desiredZ));
      }

      const damp = 1 - Math.exp(-16 * dt);
      this.camCurrentPos.x += (desiredX - this.camCurrentPos.x) * damp;
      this.camCurrentPos.y += (desiredY - this.camCurrentPos.y) * damp;
      this.camCurrentPos.z += (desiredZ - this.camCurrentPos.z) * damp;

      const lookX = pivotX + fwdX * 18 + rightX * 0.2;
      const lookY = pivotY + fwdY * 18;
      const lookZ = pivotZ + fwdZ * 18 + rightZ * 0.2;
      this.camCurrentLook.x += (lookX - this.camCurrentLook.x) * damp;
      this.camCurrentLook.y += (lookY - this.camCurrentLook.y) * damp;
      this.camCurrentLook.z += (lookZ - this.camCurrentLook.z) * damp;
    }

    // Decaying trauma^2 camera shake + smooth self-leveling dizzy roll (never gets stuck tilted!)
    const shake = this.trauma * this.trauma * (this.zoomed ? 0.04 : 0.16);
    const sx = shake > 0.001 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0.001 ? (Math.random() - 0.5) * shake : 0;
    const dizzyActive =
      this.phase === 'playing' &&
      !this.deathCam &&
      !this.spectatingGhost &&
      !this.zoomed &&
      this.dizzyTimer > 0.001;
    const dizzyRatio = dizzyActive
      ? Math.min(1, this.dizzyTimer / CIVILIAN_PECK_DIZZY_SEC)
      : 0;
    const dizzyLookX = dizzyRatio > 0.01 ? Math.sin(this.dizzyTime * 4.2) * 0.36 * dizzyRatio : 0;
    const dizzyLookY = dizzyRatio > 0.01 ? Math.cos(this.dizzyTime * 5.6) * 0.2 * dizzyRatio : 0;

    this.camRoll = stepCameraDizzyRoll({
      currentRoll: this.camRoll,
      dizzyTimer: this.dizzyTimer,
      dizzyTime: this.dizzyTime,
      active: dizzyActive,
      dt,
    });
    const up = computeCameraUpVector(this.camYaw, this.camPitch, this.camRoll);

    this.camera.position.set(
      this.camCurrentPos.x + sx,
      this.camCurrentPos.y + sy,
      this.camCurrentPos.z,
    );
    this.tmpVecA.set(
      this.camCurrentLook.x + sx * 1.4 + dizzyLookX,
      this.camCurrentLook.y + sy * 1.4 + dizzyLookY,
      this.camCurrentLook.z,
    );
    // Keep camera.rotation.z strictly 0 so Babylon TargetCamera never caches a stale tilted upVector;
    // apply smooth orthonormal rolled upVector directly and return to exact (0, 1, 0) when normal.
    this.camera.setTarget(this.tmpVecA);
    this.camera.rotation.z = 0;
    this.camera.upVector.set(up.x, up.y, up.z);
  }

  private countAliveRivals(): number {
    let count = 0;
    for (const n of this.npcs) {
      if (n.isAgent && n.alive) count++;
    }
    return count;
  }

  private finalizeMatch(
    outcome: 'victory' | 'defeat',
    reason: 'eliminated' | 'timeout' | null,
  ): void {
    this.phase = 'gameover';
    this.outcome = outcome;
    this.defeatReason = reason;
    this.zoomed = false;
    this.dizzyTimer = 0;
    this.resetCameraRoll();
    this.pendingOutcome = null;
    this.keysHeld.clear();
    this.exitPointerLock();
    this.syncBodyState();
    this.emitHudSnapshot();

    const accuracyPct =
      this.shotsFired > 0
        ? Math.round((this.shotsHit / this.shotsFired) * 100)
        : 0;

    this.callbacks.onRunComplete({
      outcome,
      defeatReason: reason,
      mission: this.mission,
      mapId: this.mapId,
      mapName: this.currentMap.name,
      difficulty: this.difficulty,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      clearTimeSec: Math.round(this.elapsedSec),
      eliminatedRivals: this.eliminatedRivals,
      rivalsRemaining: this.countAliveRivals(),
      accuracyPct,
      civiliansSpared: Math.max(0, this.totalCivilians - this.civiliansHit),
      totalCivilians: this.totalCivilians,
    });
  }

  private syncBodyState(): void {
    document.body.dataset.state = this.phase;
    document.body.dataset.mapId = this.mapId;
    document.body.dataset.rainIntensity = this.currentMap.rainIntensity.toFixed(2);
    document.body.dataset.camRoll = this.camRoll.toFixed(4);
    document.body.dataset.camUpY = this.camera.upVector.y.toFixed(4);
  }

  private computeGhostMarkers(): GhostPlayerMarker[] {
    if (!this.spectatingGhost) return [];
    const rw = this.engine.getRenderWidth();
    const rh = this.engine.getRenderHeight();
    if (rw <= 0 || rh <= 0) return [];

    const viewport = this.camera.viewport.toGlobal(rw, rh);
    const transform = this.scene.getTransformMatrix();
    const markers: GhostPlayerMarker[] = [];

    const pushMarker = (
      id: string,
      name: string,
      isBot: boolean,
      hp: number,
      maxHp: number,
      wx: number,
      wy: number,
      wz: number,
      weaponLabel: string,
      statusLabel: string,
    ): void => {
      const worldPt = new Vector3(wx, wy + 1.55, wz);
      const proj = Vector3.Project(worldPt, Matrix.Identity(), transform, viewport);
      const inFront = proj.z >= 0 && proj.z <= 1;
      const sx = proj.x / rw;
      const sy = proj.y / rh;
      if (!inFront || sx < -0.05 || sx > 1.05 || sy < -0.05 || sy > 1.05) return;
      const dist = Math.round(Math.hypot(wx - this.px, wy - this.py, wz - this.pz));
      markers.push({
        id,
        name,
        isBot,
        hp: Math.round(hp),
        maxHp,
        weaponLabel,
        statusLabel,
        distanceMeters: dist,
        screenX: sx,
        screenY: sy,
        inFront,
      });
    };

    for (const rp of this.remotePlayers.values()) {
      if (rp.state.role !== 'alive' || rp.state.hp <= 0) continue;
      const st = rp.state;
      const weaponLabel = isWeaponSlot(st.equip) ? WEAPON_SPECS[st.activeWeapon].shortLabel : 'PENYAMARAN';
      const statusLabel = st.perchedOnWire
        ? 'DI KABEL'
        : st.inCover
          ? 'SEMBUNYI'
          : st.revealed
            ? 'TERBUKA'
            : 'PEMAIN ASLI';
      pushMarker(rp.id, st.name, false, st.hp, st.maxHp, rp.x, rp.y, rp.z, weaponLabel, statusLabel);
    }

    for (const npc of this.npcs) {
      if (!npc.alive || !npc.isAgent) continue;
      pushMarker(
        `bot_${npc.id}`,
        `${npc.name} (BOT)`,
        true,
        npc.hp,
        100,
        npc.x,
        npc.y,
        npc.z,
        npc.weaponDrawn ? 'PISTOL' : 'PENYAMARAN',
        npc.state === 'combat' ? 'MENEMBAK' : 'AGEN BOT',
      );
    }

    return markers;
  }

  private emitHudSnapshot(): void {
    const aliveRivals = this.countAliveRivals();
    const activeSpec = WEAPON_SPECS[this.activeWeapon];
    const compassBlips: HudSnapshot['compassBlips'] = [];

    for (const npc of this.npcs) {
      if (!npc.alive || !npc.isAgent) continue;
      if (npc.state === 'combat' || npc.state === 'alert' || npc.weaponDrawn) {
        const angleToNpc = Math.atan2(npc.x - this.px, npc.z - this.pz);
        const rel = Math.atan2(
          Math.sin(angleToNpc - this.camYaw),
          Math.cos(angleToNpc - this.camYaw),
        );
        compassBlips.push({ angleOffsetRad: rel, suspicious: true });
      }
    }

    let mpAliveHumans = this.isMultiplayer && !this.spectatingGhost && this.hp > 0 ? 1 : 0;
    let mpTotalHumans = this.isMultiplayer ? 1 : 0;
    if (this.isMultiplayer) {
      for (const rp of this.remotePlayers.values()) {
        mpTotalHumans++;
        if (rp.state.role === 'alive' && rp.state.hp > 0) {
          mpAliveHumans++;
          if (rp.state.revealed || isWeaponSlot(rp.state.equip)) {
            const angleToRp = Math.atan2(rp.x - this.px, rp.z - this.pz);
            const rel = Math.atan2(
              Math.sin(angleToRp - this.camYaw),
              Math.cos(angleToRp - this.camYaw),
            );
            compassBlips.push({ angleOffsetRad: rel, suspicious: true });
          }
        }
      }
    }

    const totalAgents = this.isMultiplayer ? mpTotalHumans + this.totalRivals : this.totalRivals + 1;
    const agentsRemaining = this.isMultiplayer
      ? mpAliveHumans + aliveRivals
      : aliveRivals + (this.hp > 0 ? 1 : 0);

    document.body.dataset.camRoll = this.camRoll.toFixed(4);
    document.body.dataset.camUpY = this.camera.upVector.y.toFixed(4);
    document.body.dataset.dizzyTimer = this.dizzyTimer.toFixed(2);
    document.body.dataset.graphicsQuality = this.settings.graphicsQuality;
    document.body.dataset.polyMode = this.getActivePolyTier();
    document.body.dataset.hwScaling = this.engine.getHardwareScalingLevel().toFixed(3);

    this.callbacks.onHudUpdate({
      phase: this.phase,
      outcome: this.outcome,
      defeatReason: this.defeatReason,
      mission: this.mission,
      mapId: this.mapId,
      mapName: this.currentMap.name,
      difficulty: this.difficulty,
      hp: Math.round(this.hp),
      maxHp: MAX_HP,
      stamina: Math.round(this.stamina),
      maxStamina: MAX_STAMINA,
      activeWeapon: this.activeWeapon,
      ammo: this.weaponAmmo[this.activeWeapon],
      maxAmmo: activeSpec.magSize,
      weaponAmmo: { ...this.weaponAmmo },
      reloading: this.reloading,
      reloadProgress: this.reloading
        ? Math.max(0, Math.min(1, 1 - this.reloadTimer / Math.max(0.1, this.reloadDuration)))
        : 1,
      equip: this.equip,
      zoomed: this.zoomed,
      pecking: this.pecking,
      activeEmote: this.activeEmote,
      inCover: this.inCover,
      canTakeCover: this.nearbyWall !== null,
      coverPeeking: this.inCover && this.coverPeekTimer > 0,
      coverAtEdge: this.inCover && this.coverWall !== null && this.coverWall.edgePeekDir !== 0,
      perchedOnWire: this.perchedWireIndex !== null,
      onOuterBuilding: this.onOuterBuilding,
      rolling: this.rolling,
      nearCrumb: this.nearCrumb,
      nearCivilianBird: this.nearCivilianBird,
      dizzyIntensity: Math.min(1, this.dizzyTimer / CIVILIAN_PECK_DIZZY_SEC),
      exposure: Math.round(this.exposure),
      revealed: this.revealed,
      agentsRemaining,
      totalAgents,
      eliminatedRivals: this.eliminatedRivals,
      civiliansHit: this.civiliansHit,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      score: Math.round(this.score),
      bestScore: Math.round(this.bestScore),
      timeRemainingSec: this.timeRemainingSec,
      elapsedSec: this.elapsedSec,
      calloutText: this.calloutText,
      calloutKey: this.calloutKey,
      hitmarkerKey: this.hitmarkerKey,
      hitmarkerKill: this.hitmarkerKill,
      damageFlash: this.damageFlash,
      killFeed: [...this.killFeed],
      playerHeadingRad: this.camYaw,
      compassBlips,
      pointerLocked: this.pointerLocked,
      gamepadConnected: this.gamepadConnected,
      gamepadName: this.gamepadName,
      isMultiplayer: this.isMultiplayer,
      roomCode: this.mpRoomCode,
      mpRoundNumber: this.mpRoundNumber,
      mpTotalRounds: this.mpTotalRounds,
      deathCam: this.deathCam ? { ...this.deathCam } : null,
      spectatingGhost: this.spectatingGhost,
      ghostAltitudeMeters: Math.max(0, Math.round(this.py)),
      ghostFollowName: this.ghostFollowName,
      ghostMarkers: this.computeGhostMarkers(),
      multiplayerAliveHumans: mpAliveHumans,
      multiplayerTotalHumans: mpTotalHumans,
    });
  }
}
