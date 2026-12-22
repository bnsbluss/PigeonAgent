import {
  Color3,
  Engine,
  FreeCamera,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Vector3,
} from '@babylonjs/core';
import { SoundEngine } from './audio';
import {
  PigeonMaterialBank,
  PigeonRig,
  animatePigeonRig,
  createPigeonMaterialBank,
  createPigeonRig,
} from './pigeonMesh';
import {
  CRUMB_HEAL_AMOUNT,
  CoverWallInfo,
  MAX_AMMO,
  MAX_HP,
  MAX_STAMINA,
  PLAYER_RADIUS,
  PLAYER_SPAWN,
  RELOAD_DURATION_SEC,
  ROOFTOP_OBSTACLES,
  ROOF_HALF_D,
  ROOF_HALF_W,
  calculateEliminationPoints,
  computeRollVelocity,
  evaluateMatchOutcome,
  findNearbyCoverWall,
  getEliminationCallout,
  getMissionConfig,
  getSupportHeightAt,
  hasLineOfSight,
  healFromCrumb,
  isPointClearOfObstacles,
  loadBestScore,
  pickArchetypeForIndex,
  raycastObstacles,
  resolveRooftopCollision,
  saveBestScore,
  updatePlayerExposure,
} from './rules';
import { RooftopWorld, buildRooftopWorld } from './rooftopBuilder';
import {
  GameSettings,
  createDefaultSettings,
  isLowMidMobileDevice,
} from './settings';
import { createContactShadowTexture } from './textures';
import type {
  AgentArchetype,
  DifficultyMode,
  EquipSlot,
  GamePhase,
  HudSnapshot,
  KillFeedItem,
  RunSummary,
} from './types';

interface NpcPigeon {
  id: number;
  name: string;
  isAgent: boolean;
  archetype: AgentArchetype;
  rig: PigeonRig;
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
  state: 'wander' | 'peck' | 'alert' | 'combat' | 'panic_fly';
  stateTimer: number;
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
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunComplete: (summary: RunSummary) => void;
  onMuteChange: (muted: boolean) => void;
}

export class PigeonAgentsEngine {
  private canvas: HTMLCanvasElement;
  private engine: Engine;
  private scene: Scene;
  private camera: FreeCamera;
  private sound: SoundEngine;
  private world: RooftopWorld;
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
  private px = PLAYER_SPAWN.x;
  private py = 0;
  private pz = PLAYER_SPAWN.z;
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
  private ammo = MAX_AMMO;
  private reloading = false;
  private reloadTimer = 0;
  private equip: EquipSlot = 'disguise';
  private zoomed = false;
  private pecking = false;
  private peckTimer = 0;
  private peckPhase = 0;
  private exposure = 0;
  private revealed = false;
  private walkPhase = 0;
  private wingFlapTime = 0;
  private fireCooldown = 0;
  private recoil = 0;
  private muzzleTimer = 0;
  private hitFlashTimer = 0;
  private squashY = 1;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private airborne = false;
  private flutterCount = 0;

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

  // Settings & overlay guard
  private settings: GameSettings = createDefaultSettings();
  private menuOverlayOpen = false;

  // Title camera orbit
  private titleAngle = 0.45;
  private ambientCooTimer = 2.5;

  // NPCs & Particle Pool
  private npcs: NpcPigeon[] = [];
  private particles: PooledParticle[] = [];
  private particleCursor = 0;
  private smokeMat: StandardMaterial;
  private featherMat: StandardMaterial;
  private sparkMat: StandardMaterial;
  private tracerMat: StandardMaterial;

  // Unified input
  private keysHeld = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private pointerLocked = false;
  private mouseDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private hudEmitAccum = 0;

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
    this.scene.activeCamera = this.camera;

    // Build sunlit rooftop arena (skip heavy shadow maps on software GL or mobile devices)
    this.world = buildRooftopWorld(this.scene, this.isSoftwareGl || this.isMobileDevice);

    // Build shared pigeon materials & player pigeon
    const shadowTex = createContactShadowTexture(this.scene);
    this.bank = createPigeonMaterialBank(this.scene, shadowTex);

    this.playerRig = createPigeonRig(this.scene, this.bank, 'player', {
      isPlayer: true,
    });
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    if (this.world.shadowGenerator) {
      for (const m of this.playerRig.allMeshes) {
        this.world.shadowGenerator.addShadowCaster(m, false);
      }
    }

    // Pre-allocate particle pool materials & meshes
    this.smokeMat = new StandardMaterial('smokeMat', this.scene);
    this.smokeMat.diffuseColor = Color3.FromHexString('#eef2f6');
    this.smokeMat.emissiveColor = Color3.FromHexString('#cfd6de');
    this.smokeMat.alpha = 0.72;
    this.smokeMat.disableLighting = true;

    this.featherMat = new StandardMaterial('featherMat', this.scene);
    this.featherMat.diffuseColor = Color3.FromHexString('#9aa9ba');
    this.featherMat.specularColor = Color3.Black();

    this.sparkMat = new StandardMaterial('sparkMat', this.scene);
    this.sparkMat.diffuseColor = Color3.FromHexString('#c97553');
    this.sparkMat.emissiveColor = Color3.FromHexString('#87422a');

    this.tracerMat = new StandardMaterial('tracerMat', this.scene);
    this.tracerMat.diffuseColor = Color3.FromHexString('#fff3b0');
    this.tracerMat.emissiveColor = Color3.FromHexString('#ffca57');
    this.tracerMat.disableLighting = true;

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
    p.mesh.setEnabled(true);
    p.mesh.isVisible = true;
  }

  private spawnGunsmokeBurst(x: number, y: number, z: number, dirX: number, dirZ: number): void {
    for (let i = 0; i < 5; i++) {
      this.spawnParticle(
        'smoke',
        x + (Math.random() - 0.5) * 0.15,
        y + (Math.random() - 0.5) * 0.1,
        z + (Math.random() - 0.5) * 0.15,
        dirX * (1.2 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.9,
        0.7 + Math.random() * 1.1,
        dirZ * (1.2 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.9,
        0.38 + Math.random() * 0.25,
        1.2 + Math.random() * 0.9,
      );
    }
  }

  private spawnFeatherBurst(x: number, y: number, z: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 2.8;
      this.spawnParticle(
        'feather',
        x,
        y + 0.45,
        z,
        Math.cos(a) * spd,
        1.8 + Math.random() * 2.6,
        Math.sin(a) * spd,
        0.85 + Math.random() * 0.55,
        0.95 + Math.random() * 0.55,
      );
    }
  }

  private spawnDebrisSparks(x: number, y: number, z: number): void {
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 2.6;
      this.spawnParticle(
        'spark',
        x,
        y,
        z,
        Math.cos(a) * spd,
        1.2 + Math.random() * 2.4,
        Math.sin(a) * spd,
        0.35 + Math.random() * 0.22,
        0.7 + Math.random() * 0.5,
      );
    }
  }

  private clearFlock(): void {
    for (const npc of this.npcs) {
      npc.rig.dispose();
    }
    this.npcs = [];
  }

  private randomOpenRooftopPoint(minDistFromPlayer: number): { x: number; z: number } {
    for (let tries = 0; tries < 60; tries++) {
      const x = (Math.random() * 2 - 1) * (ROOF_HALF_W - 2.4);
      const z = (Math.random() * 2 - 1) * (ROOF_HALF_D - 2.4);
      if (!isPointClearOfObstacles(x, z, 1.0)) continue;
      if (Math.hypot(x - PLAYER_SPAWN.x, z - PLAYER_SPAWN.z) < minDistFromPlayer) continue;
      return { x, z };
    }
    return { x: 4, z: 4 };
  }

  private spawnFlock(): void {
    this.clearFlock();
    const cfg = getMissionConfig(this.mission, this.difficulty);
    this.totalRivals = cfg.rivalCount;
    this.totalCivilians = cfg.civilianCount;

    let idCounter = 1;
    // Spawn rival pigeon agents
    for (let i = 0; i < cfg.rivalCount; i++) {
      const archetype = pickArchetypeForIndex(i);
      const pt = this.randomOpenRooftopPoint(7.5);
      const rig = createPigeonRig(this.scene, this.bank, `agent_${idCounter}`, {
        archetype,
        colorVariant: i % 3,
        mobileOptimized: this.isMobileDevice,
      });
      rig.root.position.set(pt.x, 0, pt.z);
      const yaw = Math.random() * Math.PI * 2;
      rig.root.rotation.y = yaw;
      if (this.world.shadowGenerator) {
        for (const m of rig.allMeshes) {
          this.world.shadowGenerator.addShadowCaster(m, false);
        }
      }

      this.npcs.push({
        id: idCounter,
        name: `Agent ${idCounter}`,
        isAgent: true,
        archetype,
        rig,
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
        state: i % 2 === 0 ? 'peck' : 'wander',
        stateTimer: 1.5 + Math.random() * 3,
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
      });
      idCounter++;
    }

    // Spawn harmless civilian rooftop pigeons (some close ahead of spawn like frame 0:02!)
    const heroCivilianSpots = [
      { x: -2.4, z: -7.8 },
      { x: 2.2, z: -8.6 },
      { x: -0.4, z: -5.4 },
      { x: 4.5, z: -6.2 },
    ];

    for (let i = 0; i < cfg.civilianCount; i++) {
      const pt =
        i < heroCivilianSpots.length
          ? heroCivilianSpots[i]
          : this.randomOpenRooftopPoint(3.5);
      const rig = createPigeonRig(this.scene, this.bank, `civ_${idCounter}`, {
        colorVariant: i % 3,
        mobileOptimized: this.isMobileDevice,
      });
      rig.root.position.set(pt.x, 0, pt.z);
      const yaw = Math.random() * Math.PI * 2;
      rig.root.rotation.y = yaw;
      if (this.world.shadowGenerator) {
        for (const m of rig.allMeshes) {
          this.world.shadowGenerator.addShadowCaster(m, false);
        }
      }

      this.npcs.push({
        id: idCounter,
        name: `Pigeon`,
        isAgent: false,
        archetype: 'infiltrator',
        rig,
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
        state: i % 2 === 0 ? 'peck' : 'wander',
        stateTimer: 1.5 + Math.random() * 3.5,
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
      });
      idCounter++;
    }
  }

  // ==================== PUBLIC CONTROLS API ====================

  public startGame(mission?: number, difficulty?: DifficultyMode): void {
    this.sound.unlock();
    if (typeof mission === 'number') this.mission = mission;
    if (difficulty) this.difficulty = difficulty;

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

    // Reset player at open rooftop spawn facing the center & skyline
    this.px = PLAYER_SPAWN.x;
    this.py = 0;
    this.pz = PLAYER_SPAWN.z;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.playerYaw = 0;
    this.camYaw = 0;
    this.camPitch = 0.05;
    this.hp = MAX_HP;
    this.stamina = MAX_STAMINA;
    this.ammo = MAX_AMMO;
    this.reloading = false;
    this.reloadTimer = 0;
    this.equip = 'disguise';
    this.zoomed = false;
    this.pecking = false;
    this.peckTimer = 0;
    this.exposure = 0;
    this.revealed = false;
    this.airborne = false;
    this.flutterCount = 0;
    this.inCover = false;
    this.coverWall = null;
    this.nearbyWall = null;
    this.coverPeekTimer = 0;
    this.rolling = false;
    this.rollTimer = 0;
    this.rollCooldown = 0;
    this.nearCrumb = false;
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
    this.camCurrentPos.set(this.px + 0.45, 1.8, this.pz - 3.6);
    this.camCurrentLook.set(this.px, 0.85, this.pz + 6);
    this.camera.position.copyFrom(this.camCurrentPos);
    this.camera.setTarget(this.camCurrentLook);
    this.camera.fov = (this.settings.fovDegrees * Math.PI) / 180;

    this.spawnFlock();
    this.sound.playPigeonCoo(0.1);
    this.syncBodyState();
    this.emitHudSnapshot();
  }

  public setDifficulty(difficulty: DifficultyMode): void {
    this.difficulty = difficulty;
    this.emitHudSnapshot();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.keysHeld.clear();
      this.exitPointerLock();
      this.syncBodyState();
      this.emitHudSnapshot();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.keysHeld.clear();
      this.syncBodyState();
      this.emitHudSnapshot();
    }
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.outcome = 'none';
    this.zoomed = false;
    this.keysHeld.clear();
    this.exitPointerLock();
    this.playerRig.root.setEnabled(true);
    this.spawnFlock();
    this.syncBodyState();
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
    this.settings = next;
    this.sound.setMuted(next.muted);
    this.sound.setVolumes(next.masterVolume, next.sfxVolume, next.ambientVolume);

    // Apply resolution & graphics quality scaling cleanly (preserving low-mid Android smoothness)
    const qualityMult =
      next.graphicsQuality === 'low'
        ? 0.72
        : next.graphicsQuality === 'medium'
          ? 0.86
          : 1.0;
    if (this.isSoftwareGl) {
      this.engine.setHardwareScalingLevel(2.0 / Math.max(0.7, next.resolutionScale * qualityMult));
    } else if (this.isMobileDevice) {
      // Cap mobile pixel density aggressively so low-mid Android GPUs hit smooth 50-60fps
      const maxMobileDpr =
        next.graphicsQuality === 'low'
          ? 1.0
          : next.graphicsQuality === 'medium'
            ? 1.25
            : 1.5;
      const dpr = Math.min(window.devicePixelRatio || 1, maxMobileDpr);
      const effectiveScale = Math.max(0.55, Math.min(1.65, dpr * next.resolutionScale * qualityMult));
      this.engine.setHardwareScalingLevel(1 / effectiveScale);
    } else {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const effectiveScale = Math.max(0.55, Math.min(2.2, dpr * next.resolutionScale * qualityMult));
      this.engine.setHardwareScalingLevel(1 / effectiveScale);
    }

    if (this.world.sunLight) {
      this.world.sunLight.shadowEnabled =
        !this.isSoftwareGl &&
        !this.isMobileDevice &&
        next.shadowsEnabled &&
        next.graphicsQuality !== 'low';
    }
    this.emitHudSnapshot();
  }

  public setMenuOverlayOpen(open: boolean): void {
    this.menuOverlayOpen = open;
    if (open) {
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
    const baseSens = this.zoomed ? 0.0022 : 0.0055;
    const sens = baseSens * this.settings.aimSensitivity;
    this.camYaw += dx * sens;
    this.camPitch = Math.max(-0.45, Math.min(0.85, this.camPitch + dy * sens));
  }

  public selectEquip(slot: EquipSlot): void {
    if (this.phase !== 'playing') return;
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
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (this.zoomed) {
      this.zoomed = false;
      this.equip = this.equip === 'binoculars' ? 'pistol' : this.equip;
      this.sound.playBinocularsToggle(false);
    } else {
      this.zoomed = true;
      this.equip = 'binoculars';
      this.pecking = false;
      if (this.inCover) {
        this.coverPeekTimer = 1.4;
      }
      this.sound.playBinocularsToggle(true);
    }
    this.emitHudSnapshot();
  }

  public toggleWeapon(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    if (this.equip === 'pistol') {
      this.selectEquip('disguise');
    } else {
      this.selectEquip('pistol');
    }
  }

  public triggerJumpFlap(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.inCover = false;
    this.coverWall = null;
    this.jumpBufferTimer = 0.14;
    if (this.airborne && this.flutterCount < 2 && this.stamina >= 18) {
      this.pvy = 6.2;
      this.flutterCount++;
      this.stamina = Math.max(0, this.stamina - 18);
      this.squashY = 1.2;
      this.sound.playWingFlap(0.14);
      this.spawnFeatherBurst(this.px, this.py, this.pz, 3);
    }
  }

  public triggerToggleCover(): void {
    if (this.phase !== 'playing' || this.airborne || this.rolling) return;
    this.sound.unlock();

    if (this.inCover) {
      this.inCover = false;
      this.coverWall = null;
      this.coverPeekTimer = 0;
      this.emitHudSnapshot();
      return;
    }

    const wall = findNearbyCoverWall({ x: this.px, z: this.pz }, 1.25);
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
    inputRight += this.touchMoveX;
    inputForward -= this.touchMoveY;

    const rollVec = computeRollVelocity({
      camYaw: this.camYaw,
      inputForward,
      inputRight,
      speed: 9.8,
    });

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
        this.exposure = Math.max(0, this.exposure - 35);
        this.revealed = this.exposure >= 50;
        this.sound.playEatCrumbHeal();
        this.spawnDebrisSparks(cluster.x, 0.12, cluster.z);
        this.showCallout(
          healRes.healed > 0 ? `+${healRes.healed} HP · Bread Eaten` : 'Bread Eaten · Cover Restored',
        );
        ateCrumb = true;
        break;
      }
    }

    if (!ateCrumb) {
      this.sound.playPeck();
      if (Math.random() < 0.45) {
        this.sound.playPigeonCoo(0.06);
      }
    }
    this.emitHudSnapshot();
  }

  public triggerReload(): void {
    if (this.phase !== 'playing') return;
    if (this.reloading || this.ammo >= MAX_AMMO) return;
    this.sound.unlock();
    this.reloading = true;
    this.reloadTimer = RELOAD_DURATION_SEC;
    this.sound.playReload();
    this.emitHudSnapshot();
  }

  public triggerFire(): void {
    if (this.phase !== 'playing' || this.rolling) return;
    this.sound.unlock();

    // If hidden in wall cover, smoothly peek out to take the shot!
    if (this.inCover) {
      this.coverPeekTimer = 0.85;
    }

    if (this.equip !== 'pistol') {
      this.equip = 'pistol';
      this.zoomed = false;
      this.pecking = false;
    }

    if (this.reloading || this.fireCooldown > 0) return;
    if (this.ammo <= 0) {
      this.sound.playEmptyClick();
      this.triggerReload();
      return;
    }

    this.firePlayerPistol();
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  // ==================== INPUT LISTENERS ====================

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
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startGame();
      }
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

    const alreadyHeld = this.keysHeld.has(code);
    this.keysHeld.add(code);

    if (!alreadyHeld) {
      if (code === 'Space') {
        e.preventDefault();
        this.triggerJumpFlap();
      } else if (code === 'Digit1') {
        this.selectEquip('disguise');
      } else if (code === 'Digit2') {
        this.selectEquip('pistol');
      } else if (code === 'Digit3' || code === 'KeyQ' || code === 'KeyB') {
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
      } else if (code === 'KeyF') {
        this.triggerFire();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
    if (e.code === 'Space' && this.pvy > 2.2) {
      this.pvy *= 0.55;
    }
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    if (e.target !== this.canvas) return;
    this.sound.unlock();

    if (e.button === 2) {
      e.preventDefault();
      this.toggleBinoculars();
      return;
    }

    if (e.button === 0) {
      if (this.pointerLocked) {
        this.triggerFire();
      } else {
        // Allow firing AND initiate drag-look or optional PointerLock
        this.mouseDragging = true;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        this.triggerFire();
        // Request pointer lock on desktop non-software sessions for crisp FPS/TPS aiming
        if (!this.isSoftwareGl && window.innerWidth > 900) {
          try {
            this.canvas.requestPointerLock?.();
          } catch {
            // Fallback to drag aiming
          }
        }
      }
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.menuOverlayOpen) return;
    const baseSens = this.zoomed ? 0.0014 : 0.0032;
    const sens = baseSens * this.settings.aimSensitivity;

    if (this.pointerLocked) {
      this.camYaw += e.movementX * sens;
      this.camPitch = Math.max(-0.45, Math.min(0.85, this.camPitch + e.movementY * sens));
    } else if (this.mouseDragging) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.camYaw += dx * sens * 1.45;
      this.camPitch = Math.max(-0.45, Math.min(0.85, this.camPitch + dy * sens * 1.45));
    }
  };

  private onMouseUp = (): void => {
    this.mouseDragging = false;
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

  private onBlurOrHide = (): void => {
    this.keysHeld.clear();
    this.mouseDragging = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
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
    document.removeEventListener('visibilitychange', this.onBlurOrHide);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.exitPointerLock();
    this.clearFlock();
    this.playerRig.dispose();
    this.scene.dispose();
    this.engine.dispose();
  }

  // ==================== COMBAT & SHOOTING ====================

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
    this.calloutTimer = 1.6;
  }

  private firePlayerPistol(): void {
    this.ammo--;
    this.shotsFired++;
    this.fireCooldown = 0.27;
    this.recoil = 1.0;
    this.muzzleTimer = 0.055;
    this.trauma = Math.min(1, this.trauma + 0.22);
    this.sound.playPistolShot(1.0);

    // Align player pigeon facing camera aim yaw immediately on shot
    this.playerYaw = this.camYaw;

    // Update exposure immediately for firing
    const expRes = updatePlayerExposure({
      currentExposure: this.exposure,
      equip: this.equip,
      sprinting: false,
      airborne: this.airborne,
      pecking: false,
      justFired: true,
      hitCivilian: false,
      dt: 0,
    });
    this.exposure = expRes.exposure;
    this.revealed = expRes.revealed;

    // Compute aim ray directly from camera center
    const rayOrigin = this.camera.position.clone();
    const rayDir = this.camera.getForwardRay(1).direction.normalize();

    // Muzzle visual origin near player's right wing gun barrel
    const muzzleX = this.px + Math.sin(this.playerYaw) * 0.55 + Math.cos(this.playerYaw) * 0.28;
    const muzzleY = this.py + 0.52;
    const muzzleZ = this.pz + Math.cos(this.playerYaw) * 0.55 - Math.sin(this.playerYaw) * 0.28;
    this.spawnGunsmokeBurst(muzzleX, muzzleY, muzzleZ, rayDir.x, rayDir.z);

    // Check obstacle intersection distance first
    const maxShotDist = 65;
    const obstacleDist = raycastObstacles(
      { x: rayOrigin.x, y: rayOrigin.y, z: rayOrigin.z },
      { x: rayDir.x, y: rayDir.y, z: rayDir.z },
      maxShotDist,
    );
    let maxAllowedDist = obstacleDist !== null ? obstacleDist : maxShotDist;

    // Also intersect floor plane (y = 0)
    if (rayDir.y < -0.01) {
      const floorT = -rayOrigin.y / rayDir.y;
      if (floorT > 0.5 && floorT < maxAllowedDist) {
        maxAllowedDist = floorT;
      }
    }

    // Ray-vs-sphere hit test against all living NPC pigeons (generous hit radius for fun feel!)
    let bestNpc: NpcPigeon | null = null;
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
      if (proj < 1.2 || proj > bestDist) continue;
      const closestX = rayOrigin.x + rayDir.x * proj;
      const closestY = rayOrigin.y + rayDir.y * proj;
      const closestZ = rayOrigin.z + rayDir.z * proj;
      const perpSq =
        (closestX - cx) * (closestX - cx) +
        (closestY - cy) * (closestY - cy) +
        (closestZ - cz) * (closestZ - cz);
      const hitRadius = this.zoomed ? 0.62 : 0.68;
      if (perpSq <= hitRadius * hitRadius) {
        bestDist = proj;
        bestNpc = npc;
        bestHitPoint = new Vector3(closestX, closestY, closestZ);
      }
    }

    this.spawnTracer(new Vector3(muzzleX, muzzleY, muzzleZ), bestHitPoint);

    // Alert nearby flock & trigger civilian panic flight on gunshot!
    this.notifyFlockOfGunshot(this.px, this.pz, true);

    if (bestNpc) {
      this.shotsHit++;
      bestNpc.hitFlashTimer = 0.08;
      bestNpc.squashY = 0.78;
      this.spawnFeatherBurst(bestNpc.x, bestNpc.y, bestNpc.z, 10);

      if (bestNpc.isAgent) {
        const wasStealth = !bestNpc.awareOfPlayer;
        const dmg = this.zoomed || bestDist < 9 ? 100 : 55;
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
        // Innocent civilian pigeon hit!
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

    // Auto-reload when cylinder empties
    if (this.ammo === 0) {
      this.triggerReload();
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

    // Weight-scaled heavy elimination juice: hitstop + camera shake + burst + callout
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
    for (const npc of this.npcs) {
      if (!npc.alive) continue;
      const dist = Math.hypot(npc.x - originX, npc.z - originZ);

      if (!npc.isAgent) {
        // Civilians within 16m panic-fly into the air like the video!
        if (dist < 16 && npc.state !== 'panic_fly') {
          npc.state = 'panic_fly';
          npc.stateTimer = 2.2 + Math.random() * 1.8;
          const awayAngle = Math.atan2(npc.x - originX, npc.z - originZ) + (Math.random() - 0.5) * 0.9;
          npc.targetX = Math.max(-ROOF_HALF_W + 2, Math.min(ROOF_HALF_W - 2, npc.x + Math.sin(awayAngle) * 14));
          npc.targetZ = Math.max(-ROOF_HALF_D + 2, Math.min(ROOF_HALF_D - 2, npc.z + Math.cos(awayAngle) * 14));
          npc.targetY = 3.2 + Math.random() * 2.8;
          npc.vy = 5.4 + Math.random() * 1.6;
          this.spawnFeatherBurst(npc.x, npc.y, npc.z, 3);
        }
      } else if (byPlayer && dist < 24) {
        const canSee = hasLineOfSight(
          { x: npc.x, y: npc.y + 0.7, z: npc.z },
          { x: this.px, y: this.py + 0.6, z: this.pz },
        );
        if (canSee || dist < 11) {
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

    if (this.phase === 'paused' || this.phase === 'gameover') {
      this.updateParticles(dt * 0.25);
      return;
    }

    if (this.phase === 'title') {
      this.updateTitleTour(dt);
      this.updateNpcs(dt, true);
      this.updateParticles(dt);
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
      this.timeRemainingSec = Math.max(0, this.timeRemainingSec - simDt);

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

      this.updatePlayer(simDt);
      this.updateNpcs(simDt, false);
      this.updateParticles(simDt);

      // Evaluate victory / defeat conditions
      const rivalsAlive = this.countAliveRivals();
      const check = evaluateMatchOutcome({
        playerHp: this.hp,
        rivalsAlive,
        timeRemainingSec: this.timeRemainingSec,
      });
      if (check.done && check.outcome !== 'none') {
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

    this.updateCamera(dt);

    // Throttle React HUD snapshots to ~12 Hz for rock-solid 60fps
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }
  }

  private updateTitleTour(dt: number): void {
    this.titleAngle += dt * 0.14;
    const rad = 17.5;
    const cx = Math.sin(this.titleAngle) * rad;
    const cz = Math.cos(this.titleAngle) * rad - 1.5;
    const cy = 6.2 + Math.sin(this.titleAngle * 1.4) * 1.1;
    this.camera.position.set(cx, cy, cz);
    this.camera.setTarget(new Vector3(-1.5, 1.3, 0.5));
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

    // Reload timer
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        this.ammo = MAX_AMMO;
      }
    }

    // Peck timer
    if (this.pecking) {
      this.peckTimer -= dt;
      this.peckPhase += dt;
      if (this.peckTimer <= 0) {
        this.pecking = false;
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

    inputRight += this.touchMoveX;
    inputForward -= this.touchMoveY; // screen-up is negative Y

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

    if (this.rollCooldown > 0) this.rollCooldown = Math.max(0, this.rollCooldown - dt);
    if (this.coverPeekTimer > 0) this.coverPeekTimer = Math.max(0, this.coverPeekTimer - dt);

    // Check nearby cover wall for contextual prompt
    this.nearbyWall = !this.airborne ? findNearbyCoverWall({ x: this.px, z: this.pz }, 1.2) : null;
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
    let desiredVx = (sinY * inputForward + cosY * inputRight) * baseSpeed;
    let desiredVz = (cosY * inputForward - sinY * inputRight) * baseSpeed;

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

    // Coyote time & buffered jump
    const supportY = getSupportHeightAt(this.px, this.pz, this.py);
    const grounded = this.py <= supportY + 0.03 && this.pvy <= 0.1;

    if (grounded) {
      this.coyoteTimer = 0.11;
      if (this.airborne) {
        this.airborne = false;
        this.flutterCount = 0;
        this.squashY = 0.78;
      }
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      this.airborne = true;
    }

    if (this.jumpBufferTimer > 0 && !this.rolling) {
      this.jumpBufferTimer -= dt;
      if (this.coyoteTimer > 0) {
        this.pvy = 7.4;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.airborne = true;
        this.squashY = 1.22;
        this.sound.playWingFlap(0.14);
        this.spawnFeatherBurst(this.px, this.py, this.pz, 3);
      }
    }

    // Gravity (gentler descent while gliding/fluttering)
    const gravity = this.pvy < 0 && this.keysHeld.has('Space') ? 10.5 : 20.0;
    this.pvy -= gravity * dt;

    // Integrate & resolve rooftop collision
    const nextPos = resolveRooftopCollision(
      { x: this.px + this.pvx * dt, z: this.pz + this.pvz * dt },
      PLAYER_RADIUS,
      this.py,
    );
    this.px = nextPos.x;
    this.pz = nextPos.z;
    this.py += this.pvy * dt;

    const newSupport = getSupportHeightAt(this.px, this.pz, this.py);
    if (this.py <= newSupport) {
      this.py = newSupport;
      this.pvy = 0;
    }

    // Smoothly orient pigeon (wall normal when leaning in cover, aim when peeking/pistol, velocity when walking)
    const horizSpeed = Math.hypot(this.pvx, this.pvz);
    let targetYaw = this.playerYaw;
    if (this.inCover && this.coverWall && this.coverPeekTimer <= 0) {
      targetYaw = Math.atan2(this.coverWall.normalX, this.coverWall.normalZ);
    } else if (this.equip === 'pistol' || this.zoomed || this.coverPeekTimer > 0) {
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

    // Update stealth exposure state (wall cover rapidly cools exposure!)
    const expState = updatePlayerExposure({
      currentExposure: this.exposure,
      equip: this.equip,
      sprinting: wantsSprint,
      airborne: this.airborne,
      pecking: this.pecking,
      inCover: this.inCover && this.coverPeekTimer <= 0,
      justFired: false,
      hitCivilian: false,
      dt,
    });
    this.exposure = expState.exposure;
    this.revealed = expState.revealed;

    // Apply visual peek shift when firing out of wall cover (sideways around corner if at wall edge!)
    let renderX = this.px;
    let renderY = this.py;
    let renderZ = this.pz;
    const isPeeking = this.inCover && this.coverPeekTimer > 0;
    const coverEdgeDir = this.inCover && this.coverWall ? this.coverWall.edgePeekDir : 0;
    if (isPeeking && this.coverWall) {
      if (coverEdgeDir !== 0) {
        // Lean sideways around the wall corner in local right direction (normalZ, -normalX)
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

    this.playerRig.shadowDisc.position.y = Math.max(0.018, newSupport - renderY + 0.018);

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
      inCover: this.inCover,
      coverPeeking: isPeeking,
      coverEdgeDir,
      rolling: this.rolling,
      rollProgress,
      rollAxis: this.rollAxis,
      weaponDrawn: this.equip === 'pistol',
      recoil: this.recoil,
      squashY: this.squashY,
      hitFlashActive: this.hitFlashTimer > 0,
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
        distToPlayer < 32 &&
        hasLineOfSight(
          { x: npc.x, y: npc.y + 0.7, z: npc.z },
          { x: this.px, y: this.py + 0.65, z: this.pz },
        );

      // Rival Agent detection of exposed player
      if (!titleDemoMode && npc.isAgent) {
        if (this.revealed && canSeePlayer && distToPlayer < 26) {
          if (!npc.awareOfPlayer) {
            npc.awareOfPlayer = true;
            npc.state = 'alert';
            npc.telegraphTimer = cfg.rivalReactionSec;
            this.sound.playAgentAlert();
          }
        } else if (npc.awareOfPlayer && !this.revealed && !canSeePlayer && distToPlayer > 14) {
          // Player successfully broke LOS and cooled down disguise!
          npc.awareOfPlayer = false;
          npc.weaponDrawn = false;
          npc.state = 'wander';
          npc.rig.glintMesh.isVisible = false;
        }
      }

      // Behavior State Machine (3 distinct rival archetypes + civilian flock!)
      let moveSpeed = 1.6;
      let isPecking = false;
      let isAirborne = false;

      if (npc.state === 'panic_fly') {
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
      } else if (npc.isAgent && npc.state === 'alert') {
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

        if (npc.state === 'peck') {
          isPecking = true;
          npc.peckPhase += dt;
          npc.vx *= 0.8;
          npc.vz *= 0.8;
          if (npc.stateTimer <= 0) {
            npc.state = 'wander';
            npc.stateTimer = 2.6 + Math.random() * 3.8;
            // Pick a nearby crumb or open point (stalkers range further across cover)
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
        } else {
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
            npc.state = 'peck';
            npc.stateTimer = 1.8 + Math.random() * 3.2;
          }
        }
      }

      // Move & resolve collisions
      const resolved = resolveRooftopCollision(
        { x: npc.x + npc.vx * dt, z: npc.z + npc.vz * dt },
        0.4,
        npc.y,
      );
      npc.x = resolved.x;
      npc.z = resolved.z;

      const spd = Math.hypot(npc.vx, npc.vz);
      npc.walkPhase += spd * dt * 4.5;

      npc.rig.root.position.set(npc.x, npc.y, npc.z);
      npc.rig.root.rotation.y = npc.yaw;
      npc.rig.shadowDisc.position.y = Math.max(0.018, -npc.y + 0.018);

      animatePigeonRig(npc.rig, {
        walkPhase: npc.walkPhase,
        moveSpeedRatio: Math.min(1.2, spd / 2.6),
        airborne: isAirborne,
        wingFlapTime: npc.wingFlapTime,
        pecking: isPecking,
        peckPhase: npc.peckPhase,
        weaponDrawn: npc.weaponDrawn,
        recoil: npc.recoil,
        squashY: npc.squashY,
        hitFlashActive: npc.hitFlashTimer > 0,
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
      }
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
    const targetFov = this.zoomed ? 0.3 : baseFovRad;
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
      let desiredY = Math.max(0.45, pivotY - fwdY * backDist + (isClose ? 0.32 : 0.45));
      let desiredZ = pivotZ - fwdZ * backDist + rightZ * shoulderOffset;

      // Wall pull-in raycast against rooftop obstacles so camera never clips inside cover
      const dirX = desiredX - pivotX;
      const dirY = desiredY - pivotY;
      const dirZ = desiredZ - pivotZ;
      const fullDist = Math.hypot(dirX, dirY, dirZ);
      if (fullDist > 0.1) {
        const hitT = raycastObstacles(
          { x: pivotX, y: pivotY, z: pivotZ },
          { x: dirX / fullDist, y: dirY / fullDist, z: dirZ / fullDist },
          fullDist,
          ROOFTOP_OBSTACLES,
        );
        if (hitT !== null) {
          const safeDist = Math.max(0.85, hitT - 0.35);
          desiredX = pivotX + (dirX / fullDist) * safeDist;
          desiredY = Math.max(0.42, pivotY + (dirY / fullDist) * safeDist);
          desiredZ = pivotZ + (dirZ / fullDist) * safeDist;
        }
      }

      // Clamp camera inside outer parapet bounds
      desiredX = Math.max(-ROOF_HALF_W + 0.7, Math.min(ROOF_HALF_W - 0.7, desiredX));
      desiredZ = Math.max(-ROOF_HALF_D + 0.7, Math.min(ROOF_HALF_D - 0.7, desiredZ));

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

    // Decaying trauma^2 camera shake
    const shake = this.trauma * this.trauma * (this.zoomed ? 0.04 : 0.16);
    const sx = shake > 0.001 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0.001 ? (Math.random() - 0.5) * shake : 0;

    this.camera.position.set(
      this.camCurrentPos.x + sx,
      this.camCurrentPos.y + sy,
      this.camCurrentPos.z,
    );
    this.tmpVecA.set(
      this.camCurrentLook.x + sx * 1.4,
      this.camCurrentLook.y + sy * 1.4,
      this.camCurrentLook.z,
    );
    this.camera.setTarget(this.tmpVecA);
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
  }

  private emitHudSnapshot(): void {
    const aliveRivals = this.countAliveRivals();
    // Build subtle compass blips for nearby active/firing rival agents (matching top-center dots in video)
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

    this.callbacks.onHudUpdate({
      phase: this.phase,
      outcome: this.outcome,
      defeatReason: this.defeatReason,
      mission: this.mission,
      difficulty: this.difficulty,
      hp: Math.round(this.hp),
      maxHp: MAX_HP,
      stamina: Math.round(this.stamina),
      maxStamina: MAX_STAMINA,
      ammo: this.ammo,
      maxAmmo: MAX_AMMO,
      reloading: this.reloading,
      reloadProgress: this.reloading
        ? Math.max(0, Math.min(1, 1 - this.reloadTimer / RELOAD_DURATION_SEC))
        : 1,
      equip: this.equip,
      zoomed: this.zoomed,
      pecking: this.pecking,
      inCover: this.inCover,
      canTakeCover: this.nearbyWall !== null,
      coverPeeking: this.inCover && this.coverPeekTimer > 0,
      coverAtEdge: this.inCover && this.coverWall !== null && this.coverWall.edgePeekDir !== 0,
      rolling: this.rolling,
      nearCrumb: this.nearCrumb,
      exposure: Math.round(this.exposure),
      revealed: this.revealed,
      agentsRemaining: aliveRivals + (this.hp > 0 ? 1 : 0),
      totalAgents: this.totalRivals + 1,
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
    });
  }
}
