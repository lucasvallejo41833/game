import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import {
  BOAT_UNLOCK_LEVEL,
  createInitialState,
  getXpForLevel,
  ISLAND_META,
  ISLAND_ORDER,
  isIslandRequirementMet,
  itemPowerScore,
  RARITY_COLORS,
  rollLootItem,
  rollPetForIsland,
  type DamageLabel,
  type DropPopup,
  type GearItem,
  type HudSnapshot,
  type IslandId,
  type PersistentState,
  type SkillAlloc,
} from './types';
import { createTexturePack, type TexturePack } from './textures';
import {
  buildBossRig,
  buildEnemyRig,
  buildPetRig,
  buildPlayerBoat,
  buildPlayerRig,
  type CharacterRig,
  type EnemyRole,
  type PetRig,
  type PlayerBoatRig,
} from './models';
import {
  buildArchipelago,
  type ArchipelagoBuildResult,
  type InteractableDef,
  type IslandSector,
} from './islands';
import { sfx } from './audio';

const STORAGE_KEY = 'israeli_crusaders_3d_v3';

// Zero-GC scratch math objects
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _frustum = new THREE.Frustum();
const _projScreenMat = new THREE.Matrix4();
const _sphere = new THREE.Sphere();

interface EnemyEntity {
  id: number;
  island: IslandId;
  squadId: number;
  reqLevel: number;
  role: EnemyRole | 'boss';
  name: string;
  title?: string;
  rig: CharacterRig;
  hpBg: THREE.Mesh;
  hpFill: THREE.Mesh;
  hp: number;
  maxHp: number;
  dmg: number;
  reward: number;
  xp: number;
  spawnPos: THREE.Vector3;
  homeCenter: THREE.Vector3;
  homeRadius: number;
  atkCd: number;
  specialCd: number;
  aggro: boolean;
  hitFlash: number;
  staggerT: number;
  knockVel: THREE.Vector3;
  swingT: number;
  jumpT: number;
  patrolAngle: number;
  phase: 1 | 2;
  buffRing?: THREE.Mesh;
}

interface Projectile {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  dmg: number;
  fromPlayer: boolean;
  color: number;
  radius: number;
}

interface TelegraphRing {
  mesh: THREE.Mesh;
  fillMesh: THREE.Mesh;
  pos: THREE.Vector3;
  radius: number;
  elapsed: number;
  duration: number;
  dmg: number;
  color: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

interface CoinPickup {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  value: number;
  age: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  onDamageLabel: (lbl: DamageLabel) => void;
  onDropPopup: (drop: DropPopup) => void;
  onToggleModalByKey: (modal: 'inventory' | 'map' | 'pets' | 'character' | 'levelmenu') => void;
  onEscapeKey: () => void;
}

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    (gl as WebGL2RenderingContext).getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private worldMapCanvas: HTMLCanvasElement | null = null;
  private cb: EngineCallbacks;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private tex: TexturePack;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private oceanMesh: THREE.Mesh;
  private oceanUniforms: {
    uTime: { value: number };
    uShallowColor: { value: THREE.Color };
    uDeepColor: { value: THREE.Color };
    uIslands: { value: THREE.Vector3[] };
  };

  private playerRig: CharacterRig;
  private playerBoat: PlayerBoatRig;
  private shieldBubble: THREE.Mesh;
  private slashArc: THREE.Mesh;
  private spinRing: THREE.Mesh;
  private petRig: PetRig | null = null;
  private petKey = '';

  private arch: ArchipelagoBuildResult;
  private entities: EnemyEntity[] = [];
  private projectiles: Projectile[] = [];
  private telegraphs: TelegraphRing[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private particles: Particle[] = [];
  private coins: CoinPickup[] = [];
  private nextEntityId = 1;
  private nextDmgId = 1;
  private nextToastId = 1;
  private nextDropId = 1;

  private particleGeo = new THREE.SphereGeometry(0.16, 6, 6);
  private coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.1, 14);
  private coinMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.48,
    metalness: 0.92,
    roughness: 0.16,
  });

  // Player & Boat state
  public state: PersistentState;
  private playerPos = new THREE.Vector3(0, 0.6, 22);
  private playerYaw = Math.PI;
  private velY = 0;
  private wasAirborne = false;
  private coyoteT = 0;
  private camYaw = 0;
  private camPitch = 0.38;
  private camDist = 14.5;
  private shakeT = 0;
  private shakeMag = 0;

  private inBoat = false;
  private boatSpeed = 0;
  private boatYaw = Math.PI;
  private boatWakeAccum = 0;
  private nearWater = false;

  private keys = new Set<string>();
  private modalOpen = false;
  private pointerLocked = false;
  private isBlocking = false;
  private blockStartT = 0;
  private dashVel = new THREE.Vector3();
  private dashT = 0;

  private atkCd = 0;
  private swingT = 0;
  private comboStep = 0;
  private comboResetT = 0;
  private spinT = 0;
  private cdSpin = 0;
  private cdSlam = 0;
  private cdBolt = 0;
  private cdDash = 0;
  private readonly maxSpin = 4.2;
  private readonly maxSlam = 6.2;
  private readonly maxBolt = 2.6;
  private readonly maxDash = 1.5;

  private bossEngaged = false;
  private activeInteract: InteractableDef | null = null;
  private currentToast: HudSnapshot['toast'] = null;
  private toastTimer = 0;
  private culledCount = 0;
  private totalCount = 0;

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private hudAccum = 0;
  private mapAccum = 0;
  private saveAccum = 0;
  private respawnTimers: number[] = [];

  constructor(container: HTMLElement, cb: EngineCallbacks) {
    this.container = container;
    this.cb = cb;
    this.state = this.loadState();
    sfx.muted = this.state.muted;

    this.isSoftwareGl = detectSoftwareGl();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x5cc4ff);
    this.scene.fog = new THREE.FogExp2(0x99e0ff, 0.00095);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(56, w / h, 0.25, 2200);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.cursor = 'crosshair';
    container.appendChild(this.renderer.domElement);

    // Studio IBL for metals, glass & crystals
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.26, 0.36, 0.92));
      this.composer.addPass(new OutputPass());
    }

    // 3-Point Warm/Cool Lighting Rig (sun tracks player shadow frustum!)
    this.hemiLight = new THREE.HemisphereLight(0xdff4ff, 0x4d7c0f, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e0, 2.0);
    this.sunLight.position.set(55, 88, 42);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    const sc = 112;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 320;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    this.rimLight.position.set(-45, 36, -60);
    this.scene.add(this.rimLight);

    this.tex = createTexturePack(this.renderer.capabilities.getMaxAnisotropy());

    // Seamless Huge Ocean Shader with foam rings around ALL 3 massive islands!
    this.oceanUniforms = {
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color(0x22d3ee) },
      uDeepColor: { value: new THREE.Color(0x0284c7) },
      uIslands: {
        value: ISLAND_ORDER.map((id) => new THREE.Vector3(ISLAND_META[id].worldX, ISLAND_META[id].worldZ, ISLAND_META[id].islandRadius)),
      },
    };
    this.oceanMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3600, 3600, 96, 96).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: this.oceanUniforms,
        vertexShader: `
          varying vec3 vWorldPos;
          uniform float uTime;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            wp.y += sin(wp.x * 0.08 + uTime * 1.55) * 0.34 + cos(wp.z * 0.075 + uTime * 1.25) * 0.32;
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          varying vec3 vWorldPos;
          uniform float uTime;
          uniform vec3 uShallowColor;
          uniform vec3 uDeepColor;
          uniform vec3 uIslands[3];
          void main() {
            float minEdge = 999.0;
            for (int i = 0; i < 3; i++) {
              float d = length(vWorldPos.xz - uIslands[i].xy) - uIslands[i].z;
              minEdge = min(minEdge, d);
            }
            float t = clamp(minEdge / 72.0, 0.0, 1.0);
            vec3 col = mix(uShallowColor, uDeepColor, t);
            float wave = sin(minEdge * 0.45 - uTime * 2.2 + sin(vWorldPos.x * 0.09) * 1.8);
            float foam = smoothstep(-2.0, 6.0, minEdge) * (1.0 - smoothstep(6.0, 22.0, minEdge));
            foam *= smoothstep(0.15, 0.85, wave * 0.5 + 0.5);
            col = mix(col, vec3(0.95, 0.99, 1.0), foam * 0.85);
            float glint = pow(max(0.0, sin(vWorldPos.x * 0.14 + uTime * 0.9) * cos(vWorldPos.z * 0.13 - uTime * 0.8)), 14.0);
            col += vec3(0.28, 0.38, 0.48) * glint;
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    );
    this.oceanMesh.position.y = -0.9;
    this.oceanMesh.frustumCulled = false; // follows player smoothly
    this.scene.add(this.oceanMesh);

    // Build Entire 3-Island Archipelago!
    this.arch = buildArchipelago(this.tex, {
      telaviv: this.state.progress.telaviv.chestsOpened,
      lostcity: this.state.progress.lostcity.chestsOpened,
      atlantis: this.state.progress.atlantis.chestsOpened,
    });
    this.scene.add(this.arch.root);

    // Build Rounded Player Rig & Drivable Boat
    this.playerRig = buildPlayerRig(this.tex);
    this.scene.add(this.playerRig.root);

    this.playerBoat = buildPlayerBoat(this.tex);
    this.playerBoat.root.visible = false;
    this.scene.add(this.playerBoat.root);

    this.shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 24, 18),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.72,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      }),
    );
    this.shieldBubble.position.y = 1.6;
    this.shieldBubble.visible = false;
    this.playerRig.root.add(this.shieldBubble);

    this.slashArc = new THREE.Mesh(
      new THREE.RingGeometry(1.5, 4.0, 28, 1, -Math.PI * 0.48, Math.PI * 0.96),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    this.slashArc.rotation.x = -Math.PI / 2;
    this.slashArc.position.set(0, 1.45, 0.45);
    this.slashArc.visible = false;
    this.playerRig.root.add(this.slashArc);

    this.spinRing = new THREE.Mesh(
      new THREE.RingGeometry(2.2, 5.4, 36),
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    this.spinRing.rotation.x = -Math.PI / 2;
    this.spinRing.position.y = 1.35;
    this.spinRing.visible = false;
    this.playerRig.root.add(this.spinRing);

    // Spawn all squads & bosses across every island
    this.populateAllIslands();

    this.recalcStats();
    this.applyGearVisuals();
    this.syncPetVisual();
    this.syncSquadGateVisuals();
    this.moveToIsland(this.state.island, false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud();
    this.lastTime = performance.now();
    this.tick();
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null) {
    this.minimapCanvas = canvas;
  }

  public setWorldMapCanvas(canvas: HTMLCanvasElement | null) {
    this.worldMapCanvas = canvas;
    if (canvas) this.drawWorldMap();
  }

  public setModalOpen(open: boolean) {
    this.modalOpen = open;
    if (open) {
      this.keys.clear();
      this.isBlocking = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      if (this.worldMapCanvas) this.drawWorldMap();
    }
    this.emitHud();
  }

  public requestPointerLock() {
    if (this.modalOpen) return;
    try {
      const p = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      // Ignore sandbox lock rejections
    }
  }

  // --- PERSISTENCE ---
  private loadState(): PersistentState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistentState>;
        const base = createInitialState();
        return {
          ...base,
          ...parsed,
          unlocked: { ...base.unlocked, ...(parsed.unlocked || {}) },
          progress: {
            telaviv: { ...base.progress.telaviv, ...(parsed.progress?.telaviv || {}) },
            lostcity: { ...base.progress.lostcity, ...(parsed.progress?.lostcity || {}) },
            atlantis: { ...base.progress.atlantis, ...(parsed.progress?.atlantis || {}) },
          },
          skills: { ...base.skills, ...(parsed.skills || {}) },
        };
      }
    } catch {
      // Ignore corrupt save
    }
    return createInitialState();
  }

  public saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore quota issues
    }
  }

  public resetProgress() {
    localStorage.removeItem(STORAGE_KEY);
    this.state = createInitialState();
    sfx.muted = false;
    this.inBoat = false;
    this.playerBoat.root.visible = false;
    this.entities.forEach((e) => this.arch.sectors[e.island].detailGroup.remove(e.rig.root));
    this.entities = [];
    this.populateAllIslands();
    this.recalcStats();
    this.applyGearVisuals();
    this.syncPetVisual();
    this.syncSquadGateVisuals();
    this.moveToIsland('telaviv', false);
    this.pushToast('Progress reset. Begin at Tel Aviv Market Raiders (Lv 1+)!', 'info');
    this.emitHud();
  }

  // --- POPULATE ALL 3 ISLANDS (All bots ALWAYS present in their streets/areas!) ---
  private populateAllIslands() {
    for (const id of ISLAND_ORDER) {
      const sec = this.arch.sectors[id];
      for (const sq of sec.squads) {
        for (const m of sq.members) {
          this.spawnEnemy(
            id,
            sq.squadId,
            sq.reqLevel,
            m.role,
            m.name,
            sq.center.x + m.ox,
            sq.center.z + m.oz,
            sq.center,
            sq.areaRadius - 2.0,
            m.maxHp,
            m.dmg,
            m.reward,
            m.xp,
          );
        }
      }
      if (!this.state.progress[id].bossDefeated) {
        const b = sec.boss;
        this.spawnBoss(id, b.name, b.title, b.reqLevel, b.pos.x, b.pos.z, b.areaRadius, b.maxHp, b.dmg, b.reward, b.xp);
      }
    }
  }

  private makeHpBar(width: number, y: number, color: number) {
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(width, 0.24),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }),
    );
    bg.position.y = y;
    const fill = new THREE.Mesh(
      new THREE.PlaneGeometry(width - 0.1, 0.15),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    );
    fill.position.set(0, y, 0.02);
    return { bg, fill };
  }

  private spawnEnemy(
    island: IslandId,
    squadId: number,
    reqLevel: number,
    role: EnemyRole,
    name: string,
    wx: number,
    wz: number,
    homeCenter: THREE.Vector3,
    homeRadius: number,
    maxHp: number,
    dmg: number,
    reward: number,
    xp: number,
  ) {
    const sec = this.arch.sectors[island];
    const rig = buildEnemyRig(this.tex, island, role);
    // Position relative to island detailGroup!
    rig.root.position.set(wx - sec.worldX, 0.6, wz - sec.worldZ);
    const barColor = reqLevel > this.state.level ? 0x64748b : role === 'bruiser' ? 0xf97316 : role === 'mage' ? 0xc084fc : role === 'banner' ? 0xfbbf24 : 0xef4444;
    const bar = this.makeHpBar(role === 'bruiser' ? 2.4 : 1.9, role === 'bruiser' ? 3.85 : 3.25, barColor);
    rig.root.add(bar.bg, bar.fill);

    let buffRing: THREE.Mesh | undefined;
    if (role === 'banner') {
      buffRing = new THREE.Mesh(
        new THREE.RingGeometry(4.6, 5.0, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.32, depthWrite: false }),
      );
      buffRing.position.y = 0.08;
      rig.root.add(buffRing);
    }

    sec.detailGroup.add(rig.root);
    this.entities.push({
      id: this.nextEntityId++,
      island,
      squadId,
      reqLevel,
      role,
      name,
      rig,
      hpBg: bar.bg,
      hpFill: bar.fill,
      hp: maxHp,
      maxHp,
      dmg,
      reward,
      xp,
      spawnPos: new THREE.Vector3(wx, 0.6, wz),
      homeCenter: homeCenter.clone(),
      homeRadius,
      atkCd: 0.5 + Math.random() * 0.5,
      specialCd: 2.2 + Math.random() * 1.4,
      aggro: false,
      hitFlash: 0,
      staggerT: 0,
      knockVel: new THREE.Vector3(),
      swingT: 0,
      jumpT: 0,
      patrolAngle: Math.random() * Math.PI * 2,
      phase: 1,
      buffRing,
    });
  }

  private spawnBoss(
    island: IslandId,
    name: string,
    title: string,
    reqLevel: number,
    wx: number,
    wz: number,
    homeRadius: number,
    maxHp: number,
    dmg: number,
    reward: number,
    xp: number,
  ) {
    const sec = this.arch.sectors[island];
    const rig = buildBossRig(this.tex, island);
    rig.root.position.set(wx - sec.worldX, 0.6, wz - sec.worldZ);
    const bar = this.makeHpBar(5.2, 8.2, reqLevel > this.state.level ? 0x64748b : 0xf59e0b);
    rig.root.add(bar.bg, bar.fill);
    sec.detailGroup.add(rig.root);
    this.entities.push({
      id: this.nextEntityId++,
      island,
      squadId: 0,
      reqLevel,
      role: 'boss',
      name,
      title,
      rig,
      hpBg: bar.bg,
      hpFill: bar.fill,
      hp: maxHp,
      maxHp,
      dmg,
      reward,
      xp,
      spawnPos: new THREE.Vector3(wx, 0.6, wz),
      homeCenter: new THREE.Vector3(wx, 0.6, wz),
      homeRadius,
      atkCd: 1.0,
      specialCd: 3.4,
      aggro: false,
      hitFlash: 0,
      staggerT: 0,
      knockVel: new THREE.Vector3(),
      swingT: 0,
      jumpT: 0,
      patrolAngle: 0,
      phase: 1,
    });
  }

  private syncSquadGateVisuals() {
    for (const id of ISLAND_ORDER) {
      const sec = this.arch.sectors[id];
      for (const sq of sec.squads) {
        const unlocked = this.state.level >= sq.reqLevel;
        sq.ringMat.color.setHex(unlocked ? 0x22c55e : 0xef4444);
        sq.ringMat.opacity = unlocked ? 0.55 : 0.42;
      }
      // Update HP bar colors to reflect level lock
      for (const e of this.entities) {
        if (e.island !== id) continue;
        const locked = this.state.level < e.reqLevel;
        const mat = e.hpFill.material as THREE.MeshBasicMaterial;
        mat.color.setHex(
          locked
            ? 0x64748b
            : e.role === 'boss'
              ? 0xf59e0b
              : e.role === 'bruiser'
                ? 0xf97316
                : e.role === 'mage'
                  ? 0xc084fc
                  : e.role === 'banner'
                    ? 0xfbbf24
                    : 0xef4444,
        );
      }
    }
  }

  // --- STATS & VISUAL SYNC ---
  public getPower(): number {
    let p = 22 + this.state.level * 8 + this.state.skills.might * 12;
    for (const i of this.state.inventory) {
      if (i.equipped && i.dmg) p += i.dmg;
    }
    const pet = this.state.pets.find((pt) => pt.equipped);
    if (pet) p += pet.bonusDmg;
    return Math.round(p);
  }

  public getCritChance(): number {
    let c = 10 + this.state.skills.agility * 2.5;
    for (const i of this.state.inventory) {
      if (i.equipped && i.crit) c += i.crit;
    }
    return Math.min(78, Math.round(c));
  }

  public getMoveSpeed(): number {
    return 24.0 + this.state.skills.agility * 1.1;
  }

  private recalcStats() {
    let hp = 460 + this.state.level * 68 + this.state.skills.vitality * 95;
    let cap = 2500;
    let mult = 1.0 + this.state.skills.fortune * 0.16;
    for (const i of this.state.inventory) {
      if (!i.equipped) continue;
      if (i.hp) hp += i.hp;
      if (i.cap) cap = Math.max(cap, i.cap);
      if (i.mult) mult += i.mult - 1.0;
    }
    const pet = this.state.pets.find((pt) => pt.equipped);
    if (pet) {
      hp += pet.bonusHp;
      mult += pet.bonusGold;
    }
    this.state.maxHp = Math.round(hp);
    this.state.goldCap = cap;
    this.state.goldMult = +mult.toFixed(2);
    if (this.state.hp > this.state.maxHp) this.state.hp = this.state.maxHp;
  }

  private applyGearVisuals() {
    const sword = this.state.inventory.find((i) => i.type === 'sword' && i.equipped);
    const armor = this.state.inventory.find((i) => i.type === 'armor' && i.equipped);
    const kippah = this.state.inventory.find((i) => i.type === 'kippah' && i.equipped);
    if (sword && this.playerRig.swordBladeMat) {
      const glow =
        sword.rarity === 'legendary' ? 0xfbbf24 : sword.rarity === 'epic' ? 0xc084fc : sword.color || 0x38bdf8;
      this.playerRig.swordBladeMat.emissive.setHex(glow);
      this.playerRig.swordBladeMat.emissiveIntensity =
        sword.rarity === 'legendary' ? 0.92 : sword.rarity === 'epic' ? 0.65 : 0.36;
      this.playerRig.swordGroup.scale.setScalar(
        sword.rarity === 'legendary' ? 1.24 : sword.rarity === 'epic' ? 1.12 : 1.0,
      );
    }
    if (armor && this.playerRig.tunicMat) this.playerRig.tunicMat.color.setHex(armor.color || 0x5b21b6);
    if (kippah && this.playerRig.kippahMesh) {
      (this.playerRig.kippahMesh.material as THREE.MeshStandardMaterial).color.setHex(kippah.color || 0x2563eb);
    }
  }

  private syncPetVisual() {
    const pet = this.state.pets.find((p) => p.equipped);
    const key = pet ? `${pet.id}_${pet.kind}` : '';
    if (key === this.petKey) return;
    if (this.petRig) {
      this.scene.remove(this.petRig.root);
      this.petRig = null;
    }
    this.petKey = key;
    if (pet) {
      this.petRig = buildPetRig(pet.kind, pet.color, pet.accent);
      this.petRig.root.position.copy(this.playerPos).add(_vecA.set(2, 2.2, 2));
      this.scene.add(this.petRig.root);
    }
  }

  // --- ISLAND TRAVEL & BOAT SAILING ---
  public moveToIsland(id: IslandId, notify = true) {
    if (notify && !isIslandRequirementMet(id, this.state.level, this.state.progress)) {
      const m = ISLAND_META[id];
      const bossReq = m.reqBossName ? ` + defeat ${m.reqBossName}` : '';
      this.pushToast(`Locked! Requires Level ${m.reqLevel}${bossReq}.`, 'danger');
      return;
    }
    this.state.island = id;
    this.state.unlocked[id] = true;
    const sec = this.arch.sectors[id];
    this.inBoat = false;
    this.boatSpeed = 0;
    this.playerBoat.root.visible = false;
    this.playerRig.root.visible = true;
    this.playerPos.copy(sec.spawnPoint);
    this.camYaw = 0;
    this.playerYaw = Math.PI;
    this.velY = 0;
    this.bossEngaged = false;
    this.applyIslandAtmosphere(sec);
    if (notify) {
      this.pushToast(`Arrived at ${ISLAND_META[id].name}!`, 'gold');
    }
    this.saveState();
    this.emitHud();
  }

  private applyIslandAtmosphere(sec: IslandSector) {
    const ac = sec.ambientColors;
    this.scene.background = new THREE.Color(ac.sky);
    (this.scene.fog as THREE.FogExp2).color.setHex(ac.fog);
    (this.scene.fog as THREE.FogExp2).density = ac.fogDensity;
    this.sunLight.color.setHex(ac.sunColor);
    this.sunLight.intensity = ac.sunIntensity;
    this.hemiLight.color.setHex(ac.hemiSky);
    this.hemiLight.groundColor.setHex(ac.hemiGround);
    this.oceanUniforms.uShallowColor.value.setHex(ac.shallowWater);
    this.oceanUniforms.uDeepColor.value.setHex(ac.deepWater);
  }

  public toggleBoat() {
    if (this.inBoat) {
      // Disembark if near an island shoreline
      const nearest = this.getNearestIsland();
      const meta = ISLAND_META[nearest.id];
      const d = Math.hypot(this.playerPos.x - nearest.worldX, this.playerPos.z - nearest.worldZ);
      if (d <= nearest.playableRadius + 56) {
        if (!isIslandRequirementMet(nearest.id, this.state.level, this.state.progress)) {
          const bossReq = meta.reqBossName ? ` + defeat ${meta.reqBossName}` : '';
          this.pushToast(`${meta.name} requires Level ${meta.reqLevel}${bossReq}!`, 'danger');
          return;
        }
        this.inBoat = false;
        this.boatSpeed = 0;
        this.playerBoat.root.visible = false;
        this.state.island = nearest.id;
        this.state.unlocked[nearest.id] = true;
        // Step cleanly onto beach facing inward
        const dx = this.playerPos.x - nearest.worldX;
        const dz = this.playerPos.z - nearest.worldZ;
        const len = Math.hypot(dx, dz) || 1;
        this.playerPos.set(
          nearest.worldX + (dx / len) * (nearest.playableRadius - 12),
          0.6,
          nearest.worldZ + (dz / len) * (nearest.playableRadius - 12),
        );
        this.applyIslandAtmosphere(nearest);
        sfx.dash();
        this.pushToast(`Docked at ${meta.name}!`, 'success');
        this.saveState();
        this.emitHud();
      } else {
        this.pushToast('Sail closer to an island shoreline to dock!', 'info');
      }
      return;
    }

    if (this.state.level < BOAT_UNLOCK_LEVEL) {
      this.pushToast(`Reach Level ${BOAT_UNLOCK_LEVEL} to unlock ocean sailing & spawn your boat!`, 'danger');
      return;
    }

    if (!this.nearWater) {
      this.pushToast('Head to the beach shoreline or pier, then press [E] to spawn your boat!', 'info');
      return;
    }

    // Spawn & launch drivable boat outward into the sea
    const cur = this.arch.sectors[this.state.island];
    const dx = this.playerPos.x - cur.worldX;
    const dz = this.playerPos.z - cur.worldZ;
    const len = Math.hypot(dx, dz) || 1;
    this.playerPos.set(
      cur.worldX + (dx / len) * (cur.playableRadius + 24),
      0.0,
      cur.worldZ + (dz / len) * (cur.playableRadius + 24),
    );
    this.boatYaw = Math.atan2(dx, dz);
    this.boatSpeed = 16;
    this.inBoat = true;
    this.playerBoat.root.visible = true;
    this.playerBoat.root.position.copy(this.playerPos);
    this.playerBoat.root.rotation.y = this.boatYaw;
    sfx.splash();
    this.spawnShockwave(this.playerPos, 0xe0f2fe, 1.5, 9.0, 0.6);
    this.pushToast('Launched sailboat! W/S throttle · A/D steer · Follow the buoy lanes · E to dock.', 'gold');
    this.emitHud();
  }

  private getNearestIsland(): IslandSector {
    let best = this.arch.sectors.telaviv;
    let bestD = Infinity;
    for (const id of ISLAND_ORDER) {
      const s = this.arch.sectors[id];
      const d = Math.hypot(this.playerPos.x - s.worldX, this.playerPos.z - s.worldZ);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  public summonBossRematch() {
    const sec = this.arch.sectors[this.state.island];
    const existing = this.entities.find((e) => e.island === this.state.island && e.role === 'boss');
    if (existing) {
      this.pushToast(`${existing.name} is already awaiting you at the North Colosseum!`, 'info');
      return;
    }
    const b = sec.boss;
    this.spawnBoss(this.state.island, b.name, b.title, b.reqLevel, b.pos.x, b.pos.z, b.areaRadius, b.maxHp, b.dmg, b.reward, b.xp);
    sfx.bossHorn();
    this.pushToast(`${b.name} has returned for a rematch!`, 'danger');
    this.emitHud();
  }

  /** Debug / Ctrl+Shift+U level-changer utility */
  public setLevel(targetLevel: number) {
    const lvl = Math.max(1, Math.min(250, Math.round(targetLevel)));
    const diff = lvl - this.state.level;
    this.state.level = lvl;
    this.state.xp = 0;
    this.state.xpNext = getXpForLevel(lvl);
    if (diff > 0) this.state.skillPoints += diff;
    this.recalcStats();
    this.state.hp = this.state.maxHp;
    this.syncSquadGateVisuals();
    for (const id of ISLAND_ORDER) {
      if (isIslandRequirementMet(id, this.state.level, this.state.progress)) {
        this.state.unlocked[id] = true;
      }
    }
    sfx.levelUp();
    this.emitDropPopup('info', `Level set to ${lvl}`, lvl >= BOAT_UNLOCK_LEVEL ? 'Boat unlocked [E at shore]' : undefined, '#38bdf8');
    this.saveState();
    this.emitHud();
    if (this.worldMapCanvas) this.drawWorldMap();
  }

  public unlockAllBossesForTest() {
    for (const id of ISLAND_ORDER) {
      this.state.progress[id].bossDefeated = true;
      if (isIslandRequirementMet(id, this.state.level, this.state.progress)) {
        this.state.unlocked[id] = true;
      }
    }
    this.emitDropPopup('info', 'All Island Boss Gates Cleared', 'Travel requirements now level-only', '#34d399');
    this.saveState();
    this.emitHud();
    if (this.worldMapCanvas) this.drawWorldMap();
  }

  // --- COMBAT & SKILLS ---
  private triggerAttack() {
    if (this.atkCd > 0 || this.modalOpen || this.inBoat) return;
    this.comboStep = this.comboResetT > 0 ? (this.comboStep % 3) + 1 : 1;
    this.comboResetT = 0.95;
    this.atkCd = this.comboStep === 3 ? 0.42 : 0.28;
    this.swingT = 0.24;

    this.playerYaw = this.camYaw + Math.PI;
    this.playerRig.root.rotation.y = this.playerYaw;

    _fwd.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    this.playerPos.addScaledVector(_fwd, this.comboStep === 3 ? 0.95 : 0.42);
    this.resolveCollisions();

    const mat = this.slashArc.material as THREE.MeshBasicMaterial;
    mat.color.setHex(this.comboStep === 3 ? 0xfbbf24 : this.comboStep === 2 ? 0x38bdf8 : 0xe0f2fe);
    this.slashArc.scale.setScalar(this.comboStep === 3 ? 1.32 : 1.0);
    this.slashArc.rotation.z = this.comboStep === 2 ? Math.PI * 0.2 : -Math.PI * 0.12;
    this.slashArc.visible = true;
    window.setTimeout(() => {
      this.slashArc.visible = false;
    }, 145);

    sfx.slash(this.comboStep);
    const mult = this.comboStep === 3 ? 1.55 : this.comboStep === 2 ? 1.15 : 1.0;
    this.dealAreaDamage(this.comboStep === 3 ? 5.8 : 4.9, mult, this.comboStep === 3 ? 0xfbbf24 : 0x7dd3fc, this.comboStep === 3 ? 9 : 4.5, true);
  }

  public triggerSpin() {
    if (this.cdSpin > 0 || this.modalOpen || this.inBoat) return;
    this.cdSpin = this.maxSpin;
    this.spinT = 0.55;
    this.spinRing.visible = true;
    sfx.spin();
    this.spawnBurst(_vecA.copy(this.playerPos).setY(this.playerPos.y + 1.4), 0xc084fc, 18, 11);
    this.spawnShockwave(this.playerPos, 0xc084fc, 1.0, 7.2, 0.42);
    this.dealAreaDamage(7.2, 2.0, 0xc084fc, 10, false);
    this.shake(0.18, 0.22);
    this.emitHud();
  }

  public triggerSlam() {
    if (this.cdSlam > 0 || this.modalOpen || this.inBoat) return;
    this.cdSlam = this.maxSlam;
    sfx.slam();
    this.spawnBurst(_vecA.copy(this.playerPos).setY(this.playerPos.y + 0.5), 0xf97316, 26, 13);
    this.spawnShockwave(this.playerPos, 0xf97316, 0.9, 9.2, 0.5);
    this.spawnShockwave(this.playerPos, 0xfef08a, 0.5, 6.2, 0.36);
    this.dealAreaDamage(8.8, 2.8, 0xf97316, 14, false);
    this.shake(0.32, 0.42);
    this.emitHud();
  }

  public triggerBolt() {
    if (this.cdBolt > 0 || this.modalOpen || this.inBoat) return;
    this.cdBolt = this.maxBolt;
    sfx.bolt();
    this.playerYaw = this.camYaw + Math.PI;
    const dir = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    mesh.position.copy(this.playerPos).addScaledVector(dir, 1.6);
    mesh.position.y += 1.65;
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      vel: dir.multiplyScalar(34),
      life: 1.6,
      dmg: Math.round(this.getPower() * 2.0),
      fromPlayer: true,
      color: 0x38bdf8,
      radius: 1.4,
    });
    this.spawnBurst(mesh.position, 0x38bdf8, 8, 6);
    this.emitHud();
  }

  public triggerDash() {
    if (this.cdDash > 0 || this.modalOpen || this.inBoat) return;
    this.cdDash = this.maxDash;
    sfx.dash();
    _fwd.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    _move.set(0, 0, 0);
    if (this.keys.has('w') || this.keys.has('arrowup')) _move.add(_fwd);
    if (this.keys.has('s') || this.keys.has('arrowdown')) _move.sub(_fwd);
    if (this.keys.has('d') || this.keys.has('arrowright')) _move.add(_right);
    if (this.keys.has('a') || this.keys.has('arrowleft')) _move.sub(_right);
    if (_move.lengthSq() === 0) _move.copy(_fwd);
    _move.normalize();
    this.dashVel.copy(_move).multiplyScalar(44);
    this.dashT = 0.22;
    this.spawnShockwave(this.playerPos, 0x38bdf8, 0.5, 3.2, 0.28);
    this.spawnBurst(_vecA.copy(this.playerPos).setY(this.playerPos.y + 1.1), 0x38bdf8, 10, 6);
    this.emitHud();
  }

  public usePotion() {
    if (this.state.potions <= 0 || this.state.hp >= this.state.maxHp) return;
    this.state.potions--;
    const heal = Math.round(this.state.maxHp * 0.5);
    this.state.hp = Math.min(this.state.maxHp, this.state.hp + heal);
    sfx.potion();
    this.spawnBurst(_vecA.copy(this.playerPos).setY(this.playerPos.y + 1.5), 0x4ade80, 14, 7);
    this.emitDamageLabel(this.playerPos, `+${heal}`, '#4ade80', true);
    this.emitHud();
  }

  private getEnemyWorldPos(e: EnemyEntity, target: THREE.Vector3): THREE.Vector3 {
    const sec = this.arch.sectors[e.island];
    return target.set(sec.worldX + e.rig.root.position.x, e.rig.root.position.y, sec.worldZ + e.rig.root.position.z);
  }

  private dealAreaDamage(radius: number, mult: number, color: number, knock: number, frontalBias: boolean) {
    const baseDmg = this.getPower() * mult;
    const critChance = this.getCritChance();
    let hitAny = false;
    let critAny = false;

    _fwd.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));

    for (let i = this.entities.length - 1; i >= 0; i--) {
      const e = this.entities[i];
      if (e.island !== this.state.island) continue;
      this.getEnemyWorldPos(e, _vecC);
      _vecB.subVectors(_vecC, this.playerPos).setY(0);
      const dist = _vecB.length();
      const extraR = e.role === 'boss' ? 2.4 : 0.55;
      if (dist > radius + extraR) continue;
      if (frontalBias && dist > 2.4) {
        _vecB.normalize();
        if (_vecB.dot(_fwd) < -0.25) continue;
      }

      // Enforce Level Gate!
      if (this.state.level < e.reqLevel) {
        this.emitDamageLabel(_vecC, `REQ LV ${e.reqLevel}`, '#94a3b8', false);
        sfx.block(false);
        this.pushToast(`${e.name} requires Level ${e.reqLevel}! Level up on earlier squads first.`, 'danger');
        continue;
      }

      const isCrit = Math.random() * 100 < critChance;
      const dmg = Math.round(baseDmg * (isCrit ? 1.85 : 1.0) * (0.92 + Math.random() * 0.16));
      this.applyDamageToEnemy(e, i, dmg, isCrit, color, knock);
      hitAny = true;
      if (isCrit) critAny = true;
    }

    if (hitAny) {
      sfx.hit(critAny);
      if (critAny) this.shake(0.14, 0.18);
    }
  }

  private applyDamageToEnemy(e: EnemyEntity, idx: number, dmg: number, isCrit: boolean, color: number, knock: number) {
    const wp = this.getEnemyWorldPos(e, _vecC);
    e.hp -= dmg;
    e.hitFlash = 0.11;
    e.hpFill.scale.x = Math.max(0, e.hp / e.maxHp);
    this.alertSquad(e.island, e.squadId);

    if (e.role === 'boss' && !this.bossEngaged) {
      this.bossEngaged = true;
      e.aggro = true;
      sfx.bossHorn();
      this.pushToast(`${e.name} enters battle!`, 'danger');
    }

    if (knock > 0) {
      _vecB.subVectors(wp, this.playerPos).setY(0).normalize();
      e.knockVel.addScaledVector(_vecB, e.role === 'boss' ? knock * 0.25 : knock);
    }

    this.spawnBurst(_vecA.copy(wp).setY(wp.y + (e.role === 'boss' ? 3.2 : 1.8)), color, isCrit ? 12 : 7, isCrit ? 9 : 6);
    this.emitDamageLabel(wp, isCrit ? `${dmg}!` : `-${dmg}`, isCrit ? '#fbbf24' : '#f8fafc', isCrit);

    if (e.hp <= 0) this.killEnemy(e, idx);
  }

  private alertSquad(island: IslandId, squadId: number) {
    if (squadId === 0) return;
    for (const ent of this.entities) {
      if (ent.island === island && ent.squadId === squadId && this.state.level >= ent.reqLevel) {
        ent.aggro = true;
      }
    }
  }

  private killEnemy(e: EnemyEntity, idx: number) {
    const sec = this.arch.sectors[e.island];
    const wp = this.getEnemyWorldPos(e, new THREE.Vector3());
    sec.detailGroup.remove(e.rig.root);
    this.entities.splice(idx, 1);

    this.state.totalKills++;
    this.spawnBurst(_vecA.copy(wp).setY(wp.y + 1.8), e.role === 'boss' ? 0xfbbf24 : 0xef4444, e.role === 'boss' ? 34 : 14, 12);

    const coinCount = e.role === 'boss' ? 14 : 3;
    const totalGold = Math.round(e.reward * this.state.goldMult);
    const each = Math.max(1, Math.round(totalGold / coinCount));
    for (let c = 0; c < coinCount; c++) this.spawnCoin(wp, each);
    this.emitDropPopup('gold', `+₪${totalGold.toLocaleString()}`, e.name, '#fbbf24');

    this.gainXp(e.xp);
    this.emitDropPopup('xp', `+${e.xp.toLocaleString()} XP`, e.role === 'boss' ? 'Boss Bounty' : 'Squad Kill', '#38bdf8');

    const dropChance = e.role === 'boss' ? 1.0 : e.role === 'bruiser' || e.role === 'banner' ? 0.54 : 0.36;
    if (Math.random() < dropChance) {
      const item = rollLootItem(e.island, e.role === 'boss', this.state.nextItemId++);
      this.state.inventory.push(item);
      this.emitDropPopup('item', item.name, `${RARITY_COLORS[item.rarity].label} ${item.type}`, RARITY_COLORS[item.rarity].hex);
      this.pushToast(`Looted ${item.name} (${item.rarity})`, item.rarity === 'legendary' || item.rarity === 'epic' ? 'gold' : 'info');
    }

    const prog = this.state.progress[e.island];
    if (e.role === 'boss') {
      prog.bossDefeated = true;
      this.bossEngaged = false;
      sfx.bossDefeat();
      const next = ISLAND_META[e.island].nextIsland;
      if (next) {
        this.pushToast(`${e.name} defeated! Reach Lv ${ISLAND_META[next].reqLevel} & sail your boat to ${ISLAND_META[next].name}!`, 'success');
      } else {
        this.pushToast(`${e.name} defeated! You conquered the entire archipelago!`, 'success');
      }
      this.saveState();
    } else {
      prog.squadKills++;
      const isl = e.island;
      const timer = window.setTimeout(() => {
        if (this.disposed) return;
        if (e.role !== 'boss') {
          this.spawnEnemy(
            isl,
            e.squadId,
            e.reqLevel,
            e.role,
            e.name,
            e.spawnPos.x,
            e.spawnPos.z,
            e.homeCenter,
            e.homeRadius,
            e.maxHp,
            e.dmg,
            e.reward,
            e.xp,
          );
        }
      }, 16000);
      this.respawnTimers.push(timer);
    }

    this.emitHud();
  }

  private gainXp(amt: number) {
    this.state.xp += amt;
    const prevLvl = this.state.level;
    while (this.state.xp >= this.state.xpNext) {
      this.state.xp -= this.state.xpNext;
      this.state.level++;
      this.state.skillPoints++;
      this.state.xpNext = getXpForLevel(this.state.level);
    }
    if (this.state.level > prevLvl) {
      this.recalcStats();
      this.state.hp = this.state.maxHp;
      this.syncSquadGateVisuals();
      sfx.levelUp();
      this.spawnShockwave(this.playerPos, 0xfbbf24, 0.8, 8.2, 0.65);

      // Announce unlocked level milestones!
      const newUnlocks: string[] = [];
      for (const id of ISLAND_ORDER) {
        const m = ISLAND_META[id];
        m.squadReqLevels.forEach((req, idx) => {
          if (prevLvl < req && this.state.level >= req) {
            newUnlocks.push(`${m.name} Squad ${idx + 1} (Lv ${req}+)`);
          }
        });
        if (prevLvl < m.bossReqLevel && this.state.level >= m.bossReqLevel) {
          newUnlocks.push(`${m.bossName} Boss (Lv ${m.bossReqLevel}+)`);
        }
      }
      if (prevLvl < BOAT_UNLOCK_LEVEL && this.state.level >= BOAT_UNLOCK_LEVEL) {
        newUnlocks.push('Ocean Sailboat! Walk to shore & press [E]');
      }

      if (newUnlocks.length) {
        this.pushToast(`Lv ${this.state.level}! Unlocked: ${newUnlocks[0]}`, 'gold');
      } else {
        this.pushToast(`Level ${this.state.level}! +1 Skill Point (Press C)`, 'success');
      }
      this.saveState();
    }
  }

  private hurtPlayer(rawDmg: number, attacker?: EnemyEntity) {
    let dmg = Math.round(rawDmg);
    if (this.isBlocking) {
      const parry = performance.now() - this.blockStartT < 300;
      if (parry) {
        sfx.block(true);
        this.emitDamageLabel(this.playerPos, 'PARRY!', '#67e8f9', true);
        this.spawnBurst(_vecA.copy(this.playerPos).setY(this.playerPos.y + 1.6), 0x67e8f9, 14, 9);
        if (attacker) {
          attacker.staggerT = 1.15;
          attacker.hitFlash = 0.2;
        }
        return;
      }
      dmg = Math.round(dmg * 0.22);
      sfx.block(false);
      this.emitDamageLabel(this.playerPos, `BLOCKED -${dmg}`, '#38bdf8', false);
    } else {
      sfx.hurt();
      this.shake(0.16, 0.18);
      this.emitDamageLabel(this.playerPos, `-${dmg}`, '#f87171', false);
    }

    this.state.hp = Math.max(0, this.state.hp - dmg);
    if (this.state.hp <= 0) {
      this.state.hp = this.state.maxHp;
      this.state.potions = Math.max(this.state.potions, 4);
      this.playerPos.copy(this.arch.sectors[this.state.island].spawnPoint);
      this.bossEngaged = false;
      this.pushToast('Defeated! Respawned at the plaza.', 'danger');
    }
    this.emitHud();
  }

  public performInteract() {
    if (this.inBoat) {
      this.toggleBoat();
      return;
    }
    if (this.activeInteract) {
      const it = this.activeInteract;
      if (it.kind === 'egg') this.hatchCurrentEgg();
      else if (it.kind === 'fountain') {
        this.state.hp = this.state.maxHp;
        this.state.potions = this.state.maxPotions;
        sfx.potion();
        this.spawnBurst(_vecA.copy(this.playerPos).setY(this.playerPos.y + 1.4), 0x4ade80, 18, 8);
        this.pushToast('Restored to full health & potions refilled!', 'success');
        this.emitHud();
      } else if (it.kind === 'chest' && !it.opened && it.chestId !== undefined) {
        it.opened = true;
        if (!this.state.progress[it.island].chestsOpened.includes(it.chestId)) {
          this.state.progress[it.island].chestsOpened.push(it.chestId);
        }
        if (it.chestLid) it.chestLid.rotation.x = -1.65;
        if (it.chestBeacon) it.chestBeacon.visible = false;
        sfx.chest();
        const mult = it.island === 'telaviv' ? 1 : it.island === 'lostcity' ? 2.5 : 5.5;
        const bonusGold = Math.round(180 * mult * this.state.goldMult);
        for (let i = 0; i < 6; i++) this.spawnCoin(it.pos, Math.round(bonusGold / 6));
        this.emitDropPopup('gold', `+₪${bonusGold.toLocaleString()}`, 'Treasure Chest', '#fbbf24');
        const bonusXp = Math.round(140 * mult);
        this.gainXp(bonusXp);
        this.emitDropPopup('xp', `+${bonusXp.toLocaleString()} XP`, 'Treasure Chest', '#38bdf8');
        const loot = rollLootItem(it.island, false, this.state.nextItemId++);
        this.state.inventory.push(loot);
        this.emitDropPopup('item', loot.name, `${RARITY_COLORS[loot.rarity].label} ${loot.type}`, RARITY_COLORS[loot.rarity].hex);
        this.pushToast(`Chest opened! ₪${bonusGold}, XP & ${loot.name}!`, 'gold');
        this.saveState();
        this.emitHud();
      }
      return;
    }
    if (this.nearWater) {
      this.toggleBoat();
    }
  }

  public hatchCurrentEgg() {
    const meta = ISLAND_META[this.state.island];
    if (this.state.gold < meta.eggCost) {
      this.pushToast(`Need ₪${meta.eggCost} to hatch the ${meta.eggName}.`, 'danger');
      return;
    }
    this.state.gold -= meta.eggCost;
    const pet = rollPetForIsland(this.state.island, this.state.nextPetId++);
    this.state.pets.forEach((p) => (p.equipped = false));
    this.state.pets.push(pet);
    this.recalcStats();
    this.syncPetVisual();
    sfx.hatch();
    this.spawnBurst(_vecA.copy(this.playerPos).setY(this.playerPos.y + 2.2), pet.color, 20, 10);
    this.emitDropPopup('pet', pet.name, `${RARITY_COLORS[pet.rarity].label} Pet`, RARITY_COLORS[pet.rarity].hex);
    this.pushToast(`Hatched ${pet.name} (${pet.rarity})!`, 'gold');
    this.saveState();
    this.emitHud();
  }

  public equipPet(petId: number) {
    this.state.pets.forEach((p) => (p.equipped = p.id === petId));
    this.recalcStats();
    this.syncPetVisual();
    sfx.uiClick();
    this.saveState();
    this.emitHud();
  }

  public equipItem(itemId: number) {
    const target = this.state.inventory.find((i) => i.id === itemId);
    if (!target) return;
    this.state.inventory.forEach((i) => {
      if (i.type === target.type) i.equipped = false;
    });
    target.equipped = true;
    this.recalcStats();
    this.applyGearVisuals();
    sfx.uiClick();
    this.saveState();
    this.emitHud();
  }

  public equipBest() {
    (['sword', 'armor', 'kippah', 'wallet'] as const).forEach((t) => {
      const grp = this.state.inventory.filter((i) => i.type === t);
      grp.forEach((i) => (i.equipped = false));
      if (grp.length) {
        grp.sort((a, b) => itemPowerScore(b) - itemPowerScore(a));
        grp[0].equipped = true;
      }
    });
    this.recalcStats();
    this.applyGearVisuals();
    sfx.uiClick();
    this.pushToast('Equipped best gear!', 'success');
    this.saveState();
    this.emitHud();
  }

  public mergeAll() {
    let mergedCount = 0;
    const names = [...new Set(this.state.inventory.map((i) => i.name))];
    for (const name of names) {
      while (this.state.inventory.filter((i) => i.name === name).length >= 3) {
        const base = this.state.inventory.find((i) => i.name === name)!;
        let removed = 0;
        this.state.inventory = this.state.inventory.filter((i) => {
          if (i.name === name && removed < 3) {
            removed++;
            return false;
          }
          return true;
        });
        const upgraded: GearItem = {
          id: this.state.nextItemId++,
          name: base.name.startsWith('Master ') ? `Divine ${base.name.replace('Master ', '')}` : `Master ${base.name}`,
          type: base.type,
          rarity: base.rarity === 'common' ? 'rare' : base.rarity === 'rare' ? 'epic' : 'legendary',
          dmg: base.dmg ? Math.round(base.dmg * 1.75) : undefined,
          hp: base.hp ? Math.round(base.hp * 1.75) : undefined,
          crit: base.crit ? Math.min(38, base.crit + 4) : undefined,
          cap: base.cap ? Math.round(base.cap * 1.9) : undefined,
          mult: base.mult ? +(base.mult + 0.45).toFixed(2) : undefined,
          tier: (base.tier ?? 1) + 1,
          equipped: false,
          color: base.color,
          value: Math.round(base.value * 2.5),
        };
        this.state.inventory.push(upgraded);
        mergedCount++;
      }
    }
    if (mergedCount > 0) {
      sfx.levelUp();
      this.equipBest();
      this.pushToast(`Forged ${mergedCount} upgraded item${mergedCount > 1 ? 's' : ''}!`, 'gold');
    } else {
      this.pushToast('Need 3 identical items to merge.', 'info');
    }
  }

  public sellUnused() {
    let earned = 0;
    this.state.inventory = this.state.inventory.filter((i) => {
      if (!i.equipped) {
        earned += i.value || 35;
        return false;
      }
      return true;
    });
    if (earned > 0) {
      this.state.gold = Math.min(this.state.goldCap, this.state.gold + earned);
      sfx.coin();
      this.pushToast(`Sold unused gear for ₪${earned}!`, 'gold');
    } else {
      this.pushToast('No unequipped items to sell.', 'info');
    }
    this.saveState();
    this.emitHud();
  }

  public upgradeSkill(stat: keyof SkillAlloc) {
    if (this.state.skillPoints <= 0) return;
    this.state.skillPoints--;
    this.state.skills[stat]++;
    this.recalcStats();
    if (stat === 'vitality') this.state.hp = Math.min(this.state.maxHp, this.state.hp + 95);
    sfx.coin();
    this.saveState();
    this.emitHud();
  }

  public toggleMute() {
    this.state.muted = !this.state.muted;
    sfx.muted = this.state.muted;
    this.saveState();
    this.emitHud();
  }

  // --- VFX ---
  private spawnBurst(pos: THREE.Vector3, color: number, count: number, speed: number) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.copy(pos);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed * 0.8 + 1.8, (Math.random() - 0.5) * speed),
        life: 0.42 + Math.random() * 0.25,
        maxLife: 0.65,
        gravity: 22,
      });
    }
  }

  private spawnShockwave(pos: THREE.Vector3, color: number, startScale: number, endScale: number, duration: number) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 1.0, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
    );
    mesh.position.set(pos.x, this.inBoat ? 0.12 : 0.72, pos.z);
    mesh.scale.setScalar(startScale);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, life: duration, maxLife: duration, startScale, endScale });
  }

  private spawnTelegraph(pos: THREE.Vector3, radius: number, duration: number, dmg: number, color: number) {
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.35, radius, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false }),
    );
    outer.position.set(pos.x, 0.75, pos.z);
    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }),
    );
    fill.position.set(pos.x, 0.74, pos.z);
    fill.scale.setScalar(0.05);
    this.scene.add(outer, fill);
    this.telegraphs.push({ mesh: outer, fillMesh: fill, pos: pos.clone(), radius, elapsed: 0, duration, dmg, color });
  }

  private spawnCoin(pos: THREE.Vector3, value: number) {
    const m = new THREE.Mesh(this.coinGeo, this.coinMat);
    m.position.set(pos.x, pos.y + 1.4, pos.z);
    this.scene.add(m);
    this.coins.push({
      mesh: m,
      vel: new THREE.Vector3((Math.random() - 0.5) * 9, 6 + Math.random() * 4, (Math.random() - 0.5) * 9),
      value,
      age: 0,
    });
  }

  private shake(mag: number, dur: number) {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeT = Math.max(this.shakeT, dur);
  }

  private emitDamageLabel(worldPos: THREE.Vector3, text: string, color: string, large?: boolean) {
    _projVec.copy(worldPos).add(_vecA.set((Math.random() - 0.5) * 0.9, 3.3, (Math.random() - 0.5) * 0.9));
    _projVec.project(this.camera);
    if (_projVec.z > 1) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.cb.onDamageLabel({
      id: this.nextDmgId++,
      x: (_projVec.x * 0.5 + 0.5) * w,
      y: (-_projVec.y * 0.5 + 0.5) * h,
      text,
      color,
      large,
    });
  }

  private emitDropPopup(kind: DropPopup['kind'], title: string, subtitle: string | undefined, color: string) {
    this.cb.onDropPopup({
      id: this.nextDropId++,
      kind,
      title,
      subtitle,
      color,
    });
  }

  private pushToast(text: string, tone: 'info' | 'gold' | 'danger' | 'success' = 'info') {
    this.currentToast = { id: this.nextToastId++, text, tone };
    this.toastTimer = 3.4;
    this.emitHud();
  }

  private resolveCollisions() {
    const sec = this.arch.sectors[this.state.island];
    const pr = 0.85;
    for (const c of sec.colliders) {
      const dx = this.playerPos.x - c.x;
      const dz = this.playerPos.z - c.z;
      const d = Math.hypot(dx, dz);
      const minD = c.r + pr;
      if (d < minD && d > 0.0001) {
        const push = (minD - d) / d;
        this.playerPos.x += dx * push;
        this.playerPos.z += dz * push;
      }
    }
    const dCenter = Math.hypot(this.playerPos.x - sec.worldX, this.playerPos.z - sec.worldZ);
    const onPier = Math.abs(this.playerPos.x - sec.worldX) < 9.5 && this.playerPos.z < sec.worldZ - (sec.playableRadius - 12) && this.playerPos.z > sec.worldZ - (sec.playableRadius + 50);
    this.nearWater = dCenter > sec.playableRadius - 22 || onPier;
    if (!onPier && dCenter > sec.playableRadius - 2.0) {
      const s = (sec.playableRadius - 2.0) / dCenter;
      this.playerPos.x = sec.worldX + (this.playerPos.x - sec.worldX) * s;
      this.playerPos.z = sec.worldZ + (this.playerPos.z - sec.worldZ) * s;
    }
  }

  // --- EVENTS ---
  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  };

  private handlePointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (!this.pointerLocked || this.modalOpen) return;
    this.camYaw -= e.movementX * 0.0024;
    this.camPitch = Math.max(0.12, Math.min(1.15, this.camPitch + e.movementY * 0.002));
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.modalOpen) return;
    this.camDist = Math.max(8, Math.min(34, this.camDist + e.deltaY * 0.015));
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (this.modalOpen || e.target !== this.renderer.domElement) return;
    if (!this.pointerLocked) {
      this.requestPointerLock();
      return;
    }
    if (e.button === 0) this.triggerAttack();
    if (e.button === 2 && !this.inBoat) {
      this.isBlocking = true;
      this.blockStartT = performance.now();
    }
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 2) this.isBlocking = false;
  };

  private handleContextMenu = (e: MouseEvent) => e.preventDefault();

  private handleKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    // Secret level-changer menu: Ctrl + Shift + U
    if (e.ctrlKey && e.shiftKey && k === 'u') {
      e.preventDefault();
      this.cb.onToggleModalByKey('levelmenu');
      return;
    }
    if (k === 'tab') {
      e.preventDefault();
      this.cb.onToggleModalByKey('inventory');
      return;
    }
    if (k === 'i') return this.cb.onToggleModalByKey('inventory');
    if (k === 'm') return this.cb.onToggleModalByKey('map');
    if (k === 'p' || k === 'k') return this.cb.onToggleModalByKey('pets');
    if (k === 'c') return this.cb.onToggleModalByKey('character');
    if (k === 'escape') return this.cb.onEscapeKey();

    if (this.modalOpen) return;

    this.keys.add(k);
    if (k === '2') this.triggerSpin();
    if (k === '3') this.triggerSlam();
    if (k === '4') this.triggerBolt();
    if (k === 'q' || k === 'shift') this.triggerDash();
    if (k === 'f' && !this.isBlocking && !this.inBoat) {
      this.isBlocking = true;
      this.blockStartT = performance.now();
    }
    if (k === '5' || k === 'r') this.usePotion();
    if (k === 'e') this.performInteract();
    if (e.code === 'Space' && !this.inBoat) {
      e.preventDefault();
      if (this.coyoteT > 0) {
        this.velY = 14.2;
        this.coyoteT = 0;
        this.wasAirborne = true;
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    this.keys.delete(k);
    if (k === 'f') this.isBlocking = false;
  };

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    this.renderer.domElement.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
  }

  // --- LOOP ---
  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (st === gl.UNSIGNALED) this.frameId = window.setTimeout(poll, 5);
      else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.elapsed += dt;

    this.stepSimulation(dt, this.elapsed);

    if (this.composer && !this.isSoftwareGl) this.composer.render();
    else this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  private stepSimulation(dt: number, t: number) {
    this.oceanUniforms.uTime.value = t;
    // Ocean follows player smoothly so endless water everywhere
    this.oceanMesh.position.x = this.playerPos.x;
    this.oceanMesh.position.z = this.playerPos.z;

    // Update camera frustum for manual culling checks
    this.camera.updateMatrixWorld();
    _projScreenMat.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreenMat);

    // Sun shadow frustum follows player for crisp shadows anywhere on huge islands!
    this.sunLight.position.set(this.playerPos.x + 55, 88, this.playerPos.z + 42);
    this.sunLight.target.position.set(this.playerPos.x, 0, this.playerPos.z);

    // Cooldowns
    this.atkCd = Math.max(0, this.atkCd - dt);
    this.comboResetT = Math.max(0, this.comboResetT - dt);
    this.cdSpin = Math.max(0, this.cdSpin - dt);
    this.cdSlam = Math.max(0, this.cdSlam - dt);
    this.cdBolt = Math.max(0, this.cdBolt - dt);
    this.cdDash = Math.max(0, this.cdDash - dt);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.currentToast = null;
        this.emitHud();
      }
    }

    // --- MOVEMENT: BOAT VS ON-FOOT ---
    let moving = false;
    if (!this.modalOpen) {
      if (this.inBoat) {
        const throttle = (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0) - (this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0);
        const steer = (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0) - (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0);

        this.boatSpeed = THREE.MathUtils.damp(this.boatSpeed, throttle * 74, 2.2, dt);
        if (Math.abs(steer) > 0) {
          this.boatYaw += steer * 1.45 * dt * (this.boatSpeed < -1 ? -1 : 1);
          this.camYaw += steer * 0.6 * dt;
        }
        this.playerPos.x += Math.sin(this.boatYaw) * this.boatSpeed * dt;
        this.playerPos.z += Math.cos(this.boatYaw) * this.boatSpeed * dt;
        this.playerPos.y = -0.3 + Math.sin(t * 2.1) * 0.24;

        // Prevent boat driving straight through island land centers
        for (const id of ISLAND_ORDER) {
          const s = this.arch.sectors[id];
          const dx = this.playerPos.x - s.worldX;
          const dz = this.playerPos.z - s.worldZ;
          const d = Math.hypot(dx, dz);
          const minR = s.playableRadius + 16;
          if (d < minR && d > 0.01) {
            this.playerPos.x = s.worldX + (dx / d) * minR;
            this.playerPos.z = s.worldZ + (dz / d) * minR;
            this.boatSpeed *= 0.4;
          }
        }
        // Soft ocean world bound for huge archipelago
        this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -1650, 1650);
        this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -1650, 820);

        // Animate boat tilt, wheel, sail, and flag
        this.playerBoat.root.position.copy(this.playerPos);
        this.playerBoat.root.rotation.y = this.boatYaw;
        this.playerBoat.hullTilt.rotation.z = THREE.MathUtils.damp(this.playerBoat.hullTilt.rotation.z, steer * 0.16, 5, dt);
        this.playerBoat.hullTilt.rotation.x = THREE.MathUtils.damp(this.playerBoat.hullTilt.rotation.x, -Math.abs(this.boatSpeed) * 0.0024 + Math.cos(t * 1.8) * 0.03, 5, dt);
        this.playerBoat.wheel.rotation.z = THREE.MathUtils.damp(this.playerBoat.wheel.rotation.z, steer * 1.4, 8, dt);
        this.playerBoat.sail.rotation.y = THREE.MathUtils.damp(this.playerBoat.sail.rotation.y, -steer * 0.28, 4, dt);
        this.playerBoat.flag.rotation.y = Math.sin(t * 6.5) * 0.28;

        // Player sits proudly on boat deck near helm
        this.playerRig.root.position.set(this.playerPos.x, this.playerPos.y + 1.25, this.playerPos.z);
        this.playerRig.root.rotation.y = this.boatYaw;

        // Smooth atmosphere lerp when approaching nearest island
        const near = this.getNearestIsland();
        const nearD = Math.hypot(this.playerPos.x - near.worldX, this.playerPos.z - near.worldZ);
        if (nearD < 560) {
          this.scene.background = (this.scene.background as THREE.Color).lerp(new THREE.Color(near.ambientColors.sky), dt * 0.8);
          (this.scene.fog as THREE.FogExp2).color.lerp(new THREE.Color(near.ambientColors.fog), dt * 0.8);
        }

        // Boat wake foam trail!
        this.boatWakeAccum += dt * Math.abs(this.boatSpeed);
        if (this.boatWakeAccum > 3.2) {
          this.boatWakeAccum = 0;
          const stern = _vecA.set(this.playerPos.x - Math.sin(this.boatYaw) * 4.6, 0.05, this.playerPos.z - Math.cos(this.boatYaw) * 4.6);
          this.spawnShockwave(stern, 0xf0f9ff, 0.6, 3.8, 0.85);
        }
      } else {
        _fwd.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
        _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
        _move.set(0, 0, 0);
        if (this.keys.has('w') || this.keys.has('arrowup')) _move.add(_fwd);
        if (this.keys.has('s') || this.keys.has('arrowdown')) _move.sub(_fwd);
        if (this.keys.has('d') || this.keys.has('arrowright')) _move.add(_right);
        if (this.keys.has('a') || this.keys.has('arrowleft')) _move.sub(_right);

        if (_move.lengthSq() > 0) {
          moving = true;
          _move.normalize();
          const spd = this.getMoveSpeed() * (this.isBlocking ? 0.62 : 1.0);
          this.playerPos.addScaledVector(_move, spd * dt);
          const targetYaw = Math.atan2(_move.x, _move.z);
          let diff = targetYaw - this.playerYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.playerYaw += diff * Math.min(1, dt * 14);
        }

        if (this.dashT > 0) {
          this.dashT -= dt;
          this.playerPos.addScaledVector(this.dashVel, dt);
        }

        this.velY -= 34 * dt;
        this.playerPos.y += this.velY * dt;
        if (this.playerPos.y <= 0.6) {
          if (this.wasAirborne) {
            this.wasAirborne = false;
            this.spawnShockwave(this.playerPos, 0xe2e8f0, 0.4, 2.2, 0.25);
          }
          this.playerPos.y = 0.6;
          this.velY = 0;
          this.coyoteT = 0.14;
        } else {
          this.coyoteT = Math.max(0, this.coyoteT - dt);
        }
        this.resolveCollisions();
        this.playerRig.root.position.copy(this.playerPos);
      }
    }

    // --- ANIMATE PLAYER RIG ---
    if (this.spinT > 0) {
      this.spinT -= dt;
      this.playerRig.root.rotation.y += dt * 22;
      this.spinRing.rotation.z -= dt * 12;
      if (this.spinT <= 0) this.spinRing.visible = false;
    } else if (!this.inBoat) {
      this.playerRig.root.rotation.y = this.playerYaw;
    }

    const stride = moving ? Math.sin(t * 14) * 0.68 : 0;
    this.playerRig.lLeg.rotation.x = stride;
    this.playerRig.rLeg.rotation.x = -stride;
    this.playerRig.body.position.y = moving ? Math.abs(Math.sin(t * 14)) * 0.09 : Math.sin(t * 2.5) * 0.035;
    this.playerRig.body.rotation.x = moving ? 0.12 : 0;
    if (this.playerRig.cape) {
      this.playerRig.cape.rotation.x = (moving ? 0.54 : 0.18) + Math.sin(t * (moving ? 12 : 2.8)) * 0.09;
    }
    if (this.isBlocking) {
      this.playerRig.lArm.rotation.x = -1.25;
      this.shieldBubble.visible = true;
    } else {
      this.playerRig.lArm.rotation.x = -stride * 0.65;
      this.shieldBubble.visible = false;
    }
    if (this.swingT > 0) {
      this.swingT -= dt;
      const p = 1 - this.swingT / 0.24;
      this.playerRig.rArm.rotation.x = -Math.sin(p * Math.PI) * 2.25;
      this.playerRig.rArm.rotation.z = this.comboStep === 2 ? -0.45 : this.comboStep === 1 ? 0.45 : 0;
    } else {
      this.playerRig.rArm.rotation.x = stride * 0.65;
      this.playerRig.rArm.rotation.z = 0;
    }

    // Companion Pet Follow
    if (this.petRig) {
      const tx = this.playerPos.x + Math.cos(t * 1.9) * 2.4;
      const tz = this.playerPos.z + Math.sin(t * 1.9) * 2.4;
      const ty = this.playerPos.y + (this.inBoat ? 3.8 : 2.4) + Math.sin(t * 3.6) * 0.28;
      this.petRig.root.position.x = THREE.MathUtils.damp(this.petRig.root.position.x, tx, 4.5, dt);
      this.petRig.root.position.y = THREE.MathUtils.damp(this.petRig.root.position.y, ty, 5.0, dt);
      this.petRig.root.position.z = THREE.MathUtils.damp(this.petRig.root.position.z, tz, 4.5, dt);
      this.petRig.root.rotation.y = this.inBoat ? this.boatYaw : this.playerYaw;
      if (this.petRig.lWing && this.petRig.rWing) {
        const f = Math.sin(t * 12) * 0.48;
        this.petRig.lWing.rotation.z = f;
        this.petRig.rWing.rotation.z = -f;
      }
      if (this.petRig.ring) this.petRig.ring.rotation.y += dt * 2.4;
      if (this.petRig.tail) this.petRig.tail.rotation.y = Math.sin(t * 10) * 0.42;
    }

    // --- SECTOR CULLING, LOD & AMBIENT ANIMATIONS ---
    let totalCount = 0;
    let culledCount = 0;
    for (const id of ISLAND_ORDER) {
      const sec = this.arch.sectors[id];
      const dist = Math.hypot(this.playerPos.x - sec.worldX, this.playerPos.z - sec.worldZ);
      const showDetail = dist < 580;
      sec.detailGroup.visible = showDetail;
      totalCount += 2;
      if (!showDetail) culledCount += 1;

      // Always spin lighthouse beams across the archipelago!
      sec.lighthouseBeam.rotation.y += dt * 0.65;

      if (!showDetail) continue;

      // Update THREE.LOD trees
      for (const lod of sec.lods) {
        lod.update(this.camera);
        totalCount++;
        if (lod.getCurrentLevel() >= 2) culledCount++;
      }

      for (const fl of sec.flags) fl.rotation.y = Math.sin(t * 3.4 + fl.position.x * 0.3) * 0.22;
      for (const fr of sec.fronds) fr.rotation.z = Math.sin(t * 1.4 + fr.position.x) * 0.05;
      for (const fl of sec.flames) {
        const s = 0.88 + Math.sin(t * 14 + fl.position.x) * 0.16;
        fl.scale.set(s, 0.9 + Math.cos(t * 17) * 0.2, s);
      }
      for (const g of sec.gulls) {
        const a = t * g.speed + g.phase;
        g.group.position.set(Math.cos(a) * g.radius, g.height + Math.sin(t * 2 + g.phase) * 0.9, Math.sin(a) * g.radius);
        g.group.rotation.y = -a;
        const flap = Math.sin(t * 6.5 + g.phase) * 0.42;
        g.lWing.rotation.y = flap;
        g.rWing.rotation.y = -flap;
      }

      sec.eggMesh.position.y = 3.25 + Math.sin(t * 2.4) * 0.18;
      sec.eggMesh.rotation.y += dt * 0.7;
      sec.eggRing.rotation.z += dt * 1.3;
      sec.fountainCrystal.rotation.y += dt * 1.5;
      sec.fountainCrystal.position.y = 3.65 + Math.sin(t * 3.0) * 0.18;
      // Animated fountain water droplets arc
      for (let dIdx = 0; dIdx < sec.fountainDroplets.length; dIdx++) {
        const d = sec.fountainDroplets[dIdx];
        const phase = (t * 1.6 + dIdx / sec.fountainDroplets.length) % 1;
        const ang = (dIdx / sec.fountainDroplets.length) * Math.PI * 2;
        const rr = phase * 2.6;
        d.position.set(Math.cos(ang) * rr, 2.5 + Math.sin(phase * Math.PI) * 1.85 - phase * 1.4, Math.sin(ang) * rr);
      }
      sec.boss.runeMesh.rotation.z += dt * 0.18;
    }

    // Sea lane buoys & clouds
    for (const b of this.arch.buoys) {
      b.group.position.y = b.baseY + Math.sin(t * 1.9 + b.phase) * 0.34;
      b.group.rotation.z = Math.sin(t * 1.4 + b.phase) * 0.08;
    }
    for (const cl of this.arch.clouds) {
      cl.angle += cl.speed * dt;
      cl.group.position.set(Math.cos(cl.angle) * cl.radius, cl.height, Math.sin(cl.angle) * cl.radius - 450);
    }

    // --- ENEMY & BOSS AI (with Frustum Culling!) ---
    let bossRef: EnemyEntity | null = null;
    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      if (e.island !== this.state.island) continue;
      if (e.role === 'boss') bossRef = e;

      const sec = this.arch.sectors[e.island];
      const wp = this.getEnemyWorldPos(e, _vecC);
      totalCount++;

      // Distance + Frustum Culling for enemy billboards/animations!
      _sphere.set(wp, e.role === 'boss' ? 6.0 : 3.0);
      const inFrustum = _frustum.intersectsSphere(_sphere);
      const dist = wp.distanceTo(this.playerPos);
      const visibleOnScreen = inFrustum && dist < 170;
      e.hpBg.visible = visibleOnScreen && dist < 72;
      e.hpFill.visible = visibleOnScreen && dist < 72;
      if (!visibleOnScreen) culledCount++;

      if (visibleOnScreen) {
        e.hpBg.lookAt(this.camera.position);
        e.hpFill.lookAt(this.camera.position);
      }

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        const em = e.hitFlash > 0 ? 0xffffff : 0x000000;
        const ei = e.hitFlash > 0 ? 0.85 : 0;
        for (const m of e.rig.hitMats) {
          m.emissive.setHex(em);
          m.emissiveIntensity = ei;
        }
      }

      if (e.rig.floatingHalo) e.rig.floatingHalo.rotation.z += dt * (e.phase === 2 ? 2.4 : 0.9);
      if (e.rig.bannerCloth) e.rig.bannerCloth.rotation.y = Math.sin(t * 4.5 + e.id) * 0.25;
      if (e.buffRing) e.buffRing.rotation.z += dt * 0.8;

      if (e.knockVel.lengthSq() > 0.05) {
        e.rig.root.position.addScaledVector(e.knockVel, dt);
        e.knockVel.multiplyScalar(Math.exp(-9 * dt));
      }

      if (e.staggerT > 0) {
        e.staggerT -= dt;
        continue;
      }

      const unlocked = this.state.level >= e.reqLevel;
      const playerDistFromHome = Math.hypot(this.playerPos.x - e.homeCenter.x, this.playerPos.z - e.homeCenter.z);
      const playerInsideArea = playerDistFromHome <= e.homeRadius + (e.role === 'boss' ? 6 : 7);

      if (!this.inBoat && unlocked && playerInsideArea) {
        if (e.role === 'boss') {
          if (!this.bossEngaged) {
            this.bossEngaged = true;
            e.aggro = true;
            sfx.bossHorn();
            this.pushToast(`${e.name} awakens!`, 'danger');
          }
          if (e.hp < e.maxHp * 0.5 && e.phase === 1) {
            e.phase = 2;
            this.spawnShockwave(wp, 0xef4444, 1.0, 14, 0.7);
            this.pushToast(`${e.name} enters Phase 2!`, 'danger');
          }
        } else {
          this.alertSquad(e.island, e.squadId);
        }
      } else {
        // Never chase outside home street/area, and locked mobs stay calm inside their street!
        e.aggro = false;
        if (e.role === 'boss' && !playerInsideArea) this.bossEngaged = false;
      }

      e.atkCd -= dt;
      e.specialCd -= dt;

      if (e.aggro && !this.modalOpen && !this.inBoat && unlocked) {
        const dir = _vecA.subVectors(this.playerPos, wp).setY(0);
        const d = dir.length() || 0.001;
        dir.divideScalar(d);
        e.rig.root.rotation.y = Math.atan2(dir.x, dir.z);

        const desiredRange = e.role === 'mage' ? 11.5 : e.role === 'boss' ? 4.8 : 3.0;
        const speed = e.role === 'boss' ? (e.phase === 2 ? 8.2 : 6.4) : e.role === 'scout' ? 6.8 : e.role === 'bruiser' ? 5.0 : 5.4;

        if (d > desiredRange) {
          e.rig.root.position.addScaledVector(dir, speed * dt);
          const s = Math.sin(t * 10 + e.id) * 0.6;
          e.rig.lLeg.rotation.x = s;
          e.rig.rLeg.rotation.x = -s;
        }

        if (e.role === 'mage' && d < 20 && e.atkCd <= 0) {
          e.atkCd = 2.25;
          const orbColor = e.island === 'telaviv' ? 0xc084fc : e.island === 'lostcity' ? 0xf59e0b : 0x2dd4bf;
          const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 10), new THREE.MeshBasicMaterial({ color: orbColor }));
          mesh.position.copy(wp).add(_vecB.set(0, 1.9, 0));
          this.scene.add(mesh);
          this.projectiles.push({ mesh, vel: dir.clone().multiplyScalar(16), life: 2.6, dmg: e.dmg, fromPlayer: false, color: orbColor, radius: 1.05 });
        } else if (e.role === 'boss' && e.specialCd <= 0 && d < 24) {
          e.specialCd = e.phase === 2 ? 3.2 : 4.6;
          e.jumpT = 0.85;
          this.spawnTelegraph(this.playerPos, e.phase === 2 ? 7.2 : 5.8, 1.15, Math.round(e.dmg * 1.45), 0xef4444);
        } else if (d <= desiredRange + 1.1 && e.atkCd <= 0) {
          e.atkCd = e.role === 'boss' ? (e.phase === 2 ? 0.95 : 1.3) : 1.25;
          e.swingT = 0.25;
          this.hurtPlayer(e.dmg, e);
        }

        if (e.swingT > 0) {
          e.swingT -= dt;
          e.rig.rArm.rotation.x = -Math.sin((e.swingT / 0.25) * Math.PI) * 1.95;
        }
        if (e.jumpT > 0) {
          e.jumpT -= dt;
          e.rig.body.position.y = Math.sin((e.jumpT / 0.85) * Math.PI) * 3.8;
        } else {
          e.rig.body.position.y = Math.sin(t * 2.2 + e.id) * 0.04;
        }
      } else {
        e.patrolAngle += dt * 0.45;
        const tx = e.spawnPos.x - sec.worldX + Math.cos(e.patrolAngle) * 2.4;
        const tz = e.spawnPos.z - sec.worldZ + Math.sin(e.patrolAngle) * 2.4;
        e.rig.root.position.x = THREE.MathUtils.damp(e.rig.root.position.x, tx, 2.2, dt);
        e.rig.root.position.z = THREE.MathUtils.damp(e.rig.root.position.z, tz, 2.2, dt);
        e.rig.lLeg.rotation.x = 0;
        e.rig.rLeg.rotation.x = 0;
        e.rig.body.position.y = Math.sin(t * 2.2 + e.id) * 0.04;
      }

      // STRICT TERRITORY TETHER: No mob (locked or unlocked) EVER leaves its street/area!
      const hcx = e.homeCenter.x - sec.worldX;
      const hcz = e.homeCenter.z - sec.worldZ;
      const dxHome = e.rig.root.position.x - hcx;
      const dzHome = e.rig.root.position.z - hcz;
      const distHome = Math.hypot(dxHome, dzHome);
      if (distHome > e.homeRadius && distHome > 0.001) {
        const clampScale = e.homeRadius / distHome;
        e.rig.root.position.x = hcx + dxHome * clampScale;
        e.rig.root.position.z = hcz + dzHome * clampScale;
        e.knockVel.multiplyScalar(0.2);
      }
    }

    this.totalCount = totalCount;
    this.culledCount = culledCount;

    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      let hit = false;
      if (p.fromPlayer) {
        for (let j = this.entities.length - 1; j >= 0; j--) {
          const e = this.entities[j];
          if (e.island !== this.state.island) continue;
          const wp = this.getEnemyWorldPos(e, _vecC);
          if (wp.distanceTo(p.mesh.position) < p.radius + (e.role === 'boss' ? 2.6 : 1.3)) {
            if (this.state.level < e.reqLevel) {
              this.emitDamageLabel(wp, `REQ LV ${e.reqLevel}`, '#94a3b8', false);
              hit = true;
              break;
            }
            this.applyDamageToEnemy(e, j, p.dmg, false, p.color, 6);
            sfx.hit(false);
            hit = true;
            break;
          }
        }
      } else if (this.playerPos.distanceTo(p.mesh.position) < p.radius + 1.1) {
        this.hurtPlayer(p.dmg);
        hit = true;
      }
      if (hit || p.life <= 0) {
        this.spawnBurst(p.mesh.position, p.color, 6, 5);
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Telegraphs, Shockwaves, Particles, Coins
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tr = this.telegraphs[i];
      tr.elapsed += dt;
      tr.fillMesh.scale.setScalar(Math.min(1, tr.elapsed / tr.duration));
      if (tr.elapsed >= tr.duration) {
        this.spawnShockwave(tr.pos, tr.color, 0.8, tr.radius * 1.15, 0.45);
        this.spawnBurst(_vecA.copy(tr.pos).setY(1.2), tr.color, 18, 12);
        sfx.slam();
        this.shake(0.26, 0.32);
        if (this.playerPos.distanceTo(tr.pos) <= tr.radius) this.hurtPlayer(tr.dmg);
        this.scene.remove(tr.mesh);
        this.scene.remove(tr.fillMesh);
        this.telegraphs.splice(i, 1);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const pct = 1 - sw.life / sw.maxLife;
      sw.mesh.scale.setScalar(THREE.MathUtils.lerp(sw.startScale, sw.endScale, pct));
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - pct) * 0.9);
      if (sw.life <= 0) {
        this.scene.remove(sw.mesh);
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(Math.max(0.01, (p.life / p.maxLife) * 1.25));
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.age += dt;
      c.mesh.rotation.x = Math.PI / 2;
      c.mesh.rotation.z += dt * 6;
      if (c.age < 0.35) {
        c.vel.y -= 24 * dt;
        c.mesh.position.addScaledVector(c.vel, dt);
        if (c.mesh.position.y < 0.9) {
          c.mesh.position.y = 0.9;
          c.vel.y *= -0.3;
        }
      } else {
        const toP = _vecA.subVectors(this.playerPos, c.mesh.position);
        toP.y += 1.4;
        const d = toP.length();
        if (d < 1.5) {
          this.state.gold = Math.min(this.state.goldCap, this.state.gold + c.value);
          sfx.coin();
          this.scene.remove(c.mesh);
          this.coins.splice(i, 1);
          continue;
        }
        toP.divideScalar(d);
        c.mesh.position.addScaledVector(toP, (14 + c.age * 16) * dt);
      }
    }

    // Interactables (Egg, Fountain, Chests)
    this.activeInteract = null;
    if (!this.inBoat) {
      const sec = this.arch.sectors[this.state.island];
      for (const it of sec.interactables) {
        if (it.kind === 'chest' && it.opened) continue;
        if (it.pos.distanceTo(this.playerPos) <= it.radius) {
          this.activeInteract = it;
          break;
        }
      }
    }

    // Camera Orbit (pulled slightly wider when sailing boat!)
    const activeDist = this.inBoat ? Math.max(this.camDist, 24) : this.camDist;
    const dx = this.playerPos.x + Math.sin(this.camYaw) * activeDist * Math.cos(this.camPitch);
    const dy = this.playerPos.y + (this.inBoat ? 5.2 : 2.35) + Math.sin(this.camPitch) * activeDist;
    const dz = this.playerPos.z + Math.cos(this.camYaw) * activeDist * Math.cos(this.camPitch);
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, dx, 9, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, dy, 9, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, dz, 9, dt);
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      this.camera.position.x += (Math.random() - 0.5) * this.shakeMag;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeMag;
    }
    this.camera.lookAt(this.playerPos.x, this.playerPos.y + (this.inBoat ? 2.8 : 2.2), this.playerPos.z);

    this.drawMinimap(bossRef);

    this.mapAccum += dt;
    if (this.worldMapCanvas && this.mapAccum >= 0.12) {
      this.mapAccum = 0;
      this.drawWorldMap();
    }

    this.hudAccum += dt;
    if (this.hudAccum >= 0.09) {
      this.hudAccum = 0;
      this.emitHud();
    }
    this.saveAccum += dt;
    if (this.saveAccum >= 12) {
      this.saveAccum = 0;
      this.saveState();
    }
  }

  private drawMinimap(bossRef: EnemyEntity | null) {
    const cv = this.minimapCanvas;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const size = cv.width;
    const half = size / 2;
    const scale = 0.165; // shows entire massive 340-radius island!
    const sec = this.arch.sectors[this.state.island];
    const meta = ISLAND_META[this.state.island];

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#082f49';
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = meta.mapLandHex;
    ctx.beginPath();
    ctx.arc(half, half, sec.playableRadius * scale, 0, Math.PI * 2);
    ctx.fill();

    // Double Circular Ring Roads
    ctx.strokeStyle = meta.mapRoadHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(half, half, 117 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(half, half, 221 * scale, 0, Math.PI * 2);
    ctx.stroke();

    // Cross roads
    ctx.fillStyle = meta.mapRoadHex;
    ctx.fillRect(half - 2, half - 320 * scale, 4, 640 * scale);
    ctx.fillRect(half - 315 * scale, half - 2, 630 * scale, 4);

    // Squads
    for (const sq of sec.squads) {
      const sx = half + (sq.center.x - sec.worldX) * scale;
      const sy = half + (sq.center.z - sec.worldZ) * scale;
      ctx.strokeStyle = this.state.level >= sq.reqLevel ? '#4ade80' : '#ef4444';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, 5.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Boss marker
    if (bossRef) {
      const bx = half + bossRef.rig.root.position.x * scale;
      const by = half + bossRef.rig.root.position.z * scale;
      ctx.fillStyle = this.state.level >= bossRef.reqLevel ? '#fbbf24' : '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(bx, by - 5);
      ctx.lineTo(bx + 5, by);
      ctx.lineTo(bx, by + 5);
      ctx.lineTo(bx - 5, by);
      ctx.closePath();
      ctx.fill();
    }

    // Player chevron
    const px = half + (this.playerPos.x - sec.worldX) * scale;
    const py = half + (this.playerPos.z - sec.worldZ) * scale;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(this.inBoat ? this.boatYaw + Math.PI : -this.camYaw);
    ctx.fillStyle = this.inBoat ? '#fbbf24' : '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(4, 4);
    ctx.lineTo(0, 1.8);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  /** Renders the ENTIRE 3-Island 10x Archipelago World Map with sea lanes, live player/boat position & unlock gates */
  public drawWorldMap() {
    const cv = this.worldMapCanvas;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const w = cv.width;
    const h = cv.height;
    // Map world bounds X: [-1520, 1580], Z: [-1480, 560]
    const toX = (wx: number) => ((wx + 1520) / 3100) * w;
    const toY = (wz: number) => ((wz + 1480) / 2040) * h;

    // Deep ocean gradient
    const g = ctx.createRadialGradient(w * 0.5, h * 0.55, 20, w * 0.5, h * 0.55, w * 0.72);
    g.addColorStop(0, '#0e7490');
    g.addColorStop(1, '#082f49');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Subtle lat/lon chart grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Dashed shipping sea lanes between islands
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 2;
    const lanes: Array<[IslandId, IslandId]> = [
      ['telaviv', 'lostcity'],
      ['telaviv', 'atlantis'],
      ['lostcity', 'atlantis'],
    ];
    for (const [aId, bId] of lanes) {
      const a = ISLAND_META[aId];
      const b = ISLAND_META[bId];
      ctx.beginPath();
      ctx.moveTo(toX(a.worldX), toY(a.worldZ));
      ctx.lineTo(toX(b.worldX), toY(b.worldZ));
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Draw all 3 massive islands with double ring roads, squad dots, bosses & level labels
    for (const id of ISLAND_ORDER) {
      const m = ISLAND_META[id];
      const sec = this.arch.sectors[id];
      const ix = toX(m.worldX);
      const iy = toY(m.worldZ);
      const r = (m.islandRadius / 3100) * w;
      const unlocked = isIslandRequirementMet(id, this.state.level, this.state.progress);

      // Shallow water halo
      ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
      ctx.beginPath();
      ctx.arc(ix, iy, r + 9, 0, Math.PI * 2);
      ctx.fill();

      // Island land
      ctx.fillStyle = unlocked ? m.mapLandHex : '#334155';
      ctx.strokeStyle = unlocked ? m.accentHex : '#64748b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ix, iy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Double Ring Roads
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ix, iy, r * 0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ix, iy, r * 0.65, 0, Math.PI * 2);
      ctx.stroke();

      // Squad camps
      for (const sq of sec.squads) {
        ctx.fillStyle = this.state.level >= sq.reqLevel ? '#4ade80' : '#ef4444';
        ctx.beginPath();
        ctx.arc(toX(sq.center.x), toY(sq.center.z), 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Boss diamond
      ctx.fillStyle = this.state.progress[id].bossDefeated ? '#22c55e' : '#fbbf24';
      const bx = toX(sec.boss.pos.x);
      const by = toY(sec.boss.pos.z);
      ctx.beginPath();
      ctx.moveTo(bx, by - 5);
      ctx.lineTo(bx + 5, by);
      ctx.lineTo(bx, by + 5);
      ctx.lineTo(bx - 5, by);
      ctx.closePath();
      ctx.fill();

      // Label
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(m.name, ix, iy + r + 18);
      ctx.fillStyle = unlocked ? '#86efac' : '#fca5a5';
      ctx.font = '600 10px system-ui, sans-serif';
      ctx.fillText(unlocked ? `Lv ${m.reqLevel}+ · Ready` : `Requires Lv ${m.reqLevel}+`, ix, iy + r + 31);
    }

    // Player / Boat live icon
    const px = toX(this.playerPos.x);
    const py = toY(this.playerPos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(this.inBoat ? this.boatYaw + Math.PI : -this.camYaw);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private getNextMilestoneText(): string {
    const lvl = this.state.level;
    if (lvl < 10) return 'Next unlock: East Pack at Lv 10';
    if (lvl < 25) return 'Next unlock: South Legion at Lv 25';
    if (lvl < 40) return 'Next unlock: Warlord Golan at Lv 40';
    if (lvl < BOAT_UNLOCK_LEVEL) return 'Next unlock: Ocean Boat at Lv 50';
    if (!this.state.progress.telaviv.bossDefeated) return 'Beat Warlord Golan to enter Lost City';
    if (lvl < 65) return 'Next unlock: Lost City Colonnade at Lv 65';
    if (lvl < 80) return 'Next unlock: Bazaar Legion at Lv 80';
    if (lvl < 90) return 'Next unlock: Pharaoh Khamun at Lv 90';
    if (lvl < 100) return 'Next unlock: Atlantis Citadel at Lv 100';
    return 'Conquer Atlantis & Leviathan Sovereign!';
  }

  private emitHud() {
    const meta = ISLAND_META[this.state.island];
    const prog = this.state.progress[this.state.island];
    const activePet = this.state.pets.find((p) => p.equipped) || null;
    const bossEnt = this.entities.find((e) => e.island === this.state.island && e.role === 'boss') || null;
    const squadAlive = this.entities.filter((e) => e.island === this.state.island && e.role !== 'boss').length;

    let prompt: string | null = null;
    if (this.inBoat) {
      const near = this.getNearestIsland();
      const d = Math.hypot(this.playerPos.x - near.worldX, this.playerPos.z - near.worldZ);
      if (d <= near.playableRadius + 56) {
        const nm = ISLAND_META[near.id];
        prompt = isIslandRequirementMet(near.id, this.state.level, this.state.progress)
          ? `Press [E] to Dock at ${nm.name}`
          : `${nm.name} Locked — Requires Lv ${nm.reqLevel}${nm.reqBossName ? ` + ${nm.reqBossName}` : ''}`;
      }
    } else if (this.activeInteract) {
      prompt = this.activeInteract.labelFn();
    } else if (this.nearWater) {
      prompt =
        this.state.level >= BOAT_UNLOCK_LEVEL
          ? 'Press [E] to Spawn & Sail Your Boat'
          : `Reach Level ${BOAT_UNLOCK_LEVEL} to Spawn a Boat & Sail to Other Islands`;
    }

    const snap: HudSnapshot = {
      island: this.state.island,
      hp: Math.ceil(this.state.hp),
      maxHp: this.state.maxHp,
      gold: this.state.gold,
      goldCap: this.state.goldCap,
      goldMult: this.state.goldMult,
      level: this.state.level,
      xp: this.state.xp,
      xpNext: this.state.xpNext,
      power: this.getPower(),
      critChance: this.getCritChance(),
      moveSpeed: Math.round(this.getMoveSpeed() * 10) / 10,
      potions: this.state.potions,
      maxPotions: this.state.maxPotions,
      skillPoints: this.state.skillPoints,
      comboStep: this.comboStep,
      comboTimer: this.comboResetT,
      activePetName: activePet ? activePet.name : null,
      activePetBonus: activePet ? `+${activePet.bonusDmg} DMG · +${activePet.bonusHp} HP` : 'None',
      squadKills: prog.squadKills,
      squadTarget: prog.squadTarget,
      enemiesAlive: squadAlive,
      inBoat: this.inBoat,
      nearWater: this.nearWater,
      boatUnlocked: this.state.level >= BOAT_UNLOCK_LEVEL,
      boatSpeed: Math.round(Math.abs(this.boatSpeed)),
      culledMeshes: this.culledCount,
      totalMeshes: this.totalCount,
      boss: bossEnt
        ? {
            name: bossEnt.name,
            title: bossEnt.title || meta.bossTitle,
            hp: Math.max(0, Math.ceil(bossEnt.hp)),
            maxHp: bossEnt.maxHp,
            reqLevel: bossEnt.reqLevel,
            phase: bossEnt.phase,
            active: this.bossEngaged || bossEnt.aggro || bossEnt.hp < bossEnt.maxHp,
            defeated: false,
            locked: this.state.level < bossEnt.reqLevel,
          }
        : {
            name: meta.bossName,
            title: meta.bossTitle,
            hp: 0,
            maxHp: this.arch.sectors[this.state.island].boss.maxHp,
            reqLevel: meta.bossReqLevel,
            phase: 1,
            active: false,
            defeated: prog.bossDefeated,
            locked: this.state.level < meta.bossReqLevel,
          },
      nextMilestone: this.getNextMilestoneText(),
      cooldowns: {
        spin: this.cdSpin,
        spinMax: this.maxSpin,
        slam: this.cdSlam,
        slamMax: this.maxSlam,
        bolt: this.cdBolt,
        boltMax: this.maxBolt,
        dash: this.cdDash,
        dashMax: this.maxDash,
      },
      isBlocking: this.isBlocking,
      pointerLocked: this.pointerLocked,
      interactPrompt: prompt,
      toast: this.currentToast,
      muted: this.state.muted,
      state: { ...this.state },
    };
    this.cb.onHudUpdate(snap);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.respawnTimers.forEach((t) => window.clearTimeout(t));
    this.saveState();

    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('wheel', this.handleWheel);
    this.renderer.domElement.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);

    this.tex.dispose();
    this.particleGeo.dispose();
    this.coinGeo.dispose();
    this.coinMat.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
