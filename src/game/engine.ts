import * as THREE from 'three';
import {
  BLUEPRINTS,
  CABIN_POS,
  CAMP_POS,
  CROUCH_HEIGHT,
  DEFAULT_SETTINGS,
  INITIAL_INVENTORY,
  ITEM_DEFS,
  MAX_CARRIED_LOGS,
  PLAYABLE_RADIUS,
  PLAYER_HEIGHT,
  QUALITY_PRESETS,
  RECIPES,
  SAVE_KEY,
  SETTINGS_KEY,
  SPAWN_POS,
  WATERFALL_POS,
  WATER_LEVEL,
  WORLD_SIZE,
} from './constants';
import { createRng, getTerrainHeight, getTerrainSlope, getZoneLabel, isInsideLake } from './noise';
import { createTextureLibrary, TextureLibrary } from './textures';
import { createSkySystem, SkySystem } from './sky';
import { createWaterSystem, WaterSystem } from './water';
import { SoundEngine } from './audio';
import { AnimalEntity, createAnimal, generateForest, RockCollider, TreeEntity } from './foliage';
import { buildStructureMesh, createHeldToolMesh, createLogPickupMesh } from './structures';
import { loadAllGameAssets, LoadedAssets } from './assetManager';
import type {
  BlueprintId,
  BuiltStructureData,
  GameSettings,
  HudSnapshot,
  ItemId,
  PlayerStats,
  SaveData,
  SurfaceType,
  ToolId,
  WeatherState,
} from './types';

interface PickupEntity {
  id: string;
  itemId: ItemId;
  qty: number;
  mesh: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

interface BuiltStructureEntity {
  data: BuiltStructureData;
  mesh: THREE.Group;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export class SurvivalEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private tex: TextureLibrary;
  private sky: SkySystem;
  private water: WaterSystem;
  private sound = new SoundEngine();

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;
  private rainPoints: THREE.Points;
  private loadedAssets: LoadedAssets | null = null;
  private terrainMat: THREE.MeshStandardMaterial | null = null;
  private loadingProgress = 0;
  private loadingLabel = 'جاري تجهيز الأصول الواقعية...';
  private hasSave = false;

  private trees: TreeEntity[] = [];
  private rockColliders: RockCollider[] = [];
  private animals: AnimalEntity[] = [];
  private pickups: PickupEntity[] = [];
  private built: BuiltStructureEntity[] = [];
  private particles: Particle[] = [];
  private collectedLandmarkIds = new Set<string>();

  // Held tool & building preview
  private toolHolder = new THREE.Group();
  private currentToolMesh: THREE.Group | null = null;
  private activeBlueprint: BlueprintId | null = null;
  private ghostMesh: THREE.Group | null = null;
  private ghostRotY = 0;
  private ghostValid = true;
  private ghostPos = new THREE.Vector3();

  // Player state
  private started = false;
  private paused = false;
  private dead = false;
  private deathReason = '';
  private playerPos = new THREE.Vector3(SPAWN_POS.x, 3, SPAWN_POS.z);
  private velY = 0;
  private yaw = -0.35;
  private pitch = -0.05;
  private isGrounded = true;
  private isCrouching = false;
  private currentEyeHeight = PLAYER_HEIGHT;
  private bobTimer = 0;
  private stepDist = 0;
  private swingTimer = 0;
  private swingCooldown = 0;
  private shakeTimer = 0;

  // Survival state
  private day = 1;
  private timeOfDay = 9.2; // crisp golden morning
  private weather: WeatherState = 'clear';
  private weatherTimer = 95;
  private stats: PlayerStats = { health: 100, energy: 100, hunger: 92, thirst: 90, warmth: 85 };
  private inventory: Record<ItemId, number> = { ...INITIAL_INVENTORY };
  private carriedLogs = 0;
  private equippedTool: ToolId = 'axe';
  private lighterOn = false;
  private treesChopped = 0;
  private animalsHunted = 0;
  private settings: GameSettings = { ...DEFAULT_SETTINGS };

  // Input state
  private keys = new Set<string>();
  private mobileMove = { x: 0, y: 0, sprint: false };
  private interactPrompt: string | null = null;
  private interactAction: (() => void) | null = null;
  private toast: string | null = null;
  private toastTimer = 0;

  // Loop
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitTimer = 0;
  private fpsFrames = 0;
  private fpsAccum = 0;
  private fps = 60;
  private saveTimer = 0;
  private disposed = false;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundResize: () => void;
  private boundPointerLockChange: () => void;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.loadSettings();

    const preset = QUALITY_PRESETS[this.settings.quality];

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * preset.pixelRatioScale);
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = preset.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x9ab2b8, 0.0145 * preset.fogDensityScale);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(
      this.settings.fov,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      preset.viewDistance + 60
    );
    this.scene.add(this.camera);

    // Attach tool holder to camera
    this.toolHolder.position.set(0.36, -0.32, -0.58);
    this.camera.add(this.toolHolder);

    // Lighting
    this.hemiLight = new THREE.HemisphereLight(0xaad0ee, 0x3b3526, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe9c2, 2.25);
    this.sunLight.position.set(35, 42, 22);
    this.sunLight.castShadow = preset.shadows;
    this.sunLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 110;
    const d = 44;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    // Build textures, sky, terrain, water, forest, landmarks, wildlife
    this.tex = createTextureLibrary();
    this.sky = createSkySystem();
    this.scene.add(this.sky.mesh);

    this.buildTerrain();
    this.water = createWaterSystem(this.tex.softGlow);
    this.scene.add(this.water.group);

    this.rainPoints = this.createRainSystem();
    this.scene.add(this.rainPoints);

    this.equipTool(this.equippedTool);
    this.playerPos.set(SPAWN_POS.x, getTerrainHeight(SPAWN_POS.x, SPAWN_POS.z) + PLAYER_HEIGHT, SPAWN_POS.z);

    // Check existing save
    try {
      this.hasSave = !!localStorage.getItem(SAVE_KEY);
    } catch {
      this.hasSave = false;
    }

    // Stream in all 12 real Poly Haven CC0 asset packs with progress
    loadAllGameAssets((pct, label) => {
      if (this.disposed) return;
      this.loadingProgress = pct;
      this.loadingLabel = label;
      this.emitHud();
    }).then((assets) => {
      if (this.disposed) return;
      this.loadedAssets = assets;
      if (this.terrainMat && assets.pbr.forestFloor) {
        this.terrainMat.map = assets.pbr.forestFloor.map;
        this.terrainMat.normalMap = assets.pbr.forestFloor.normalMap;
        this.terrainMat.normalScale = new THREE.Vector2(0.85, 0.85);
        this.terrainMat.roughnessMap = assets.pbr.forestFloor.roughnessMap;
        this.terrainMat.needsUpdate = true;
      }
      const { trees, rockColliders } = generateForest(this.scene, this.tex, assets, preset.grassDensity);
      this.trees = trees;
      this.rockColliders = rockColliders;
      this.buildLandmarks();
      this.spawnWildlife();
      this.spawnResourcePickups();
      this.loadSave();
      this.loadingProgress = 100;
      this.loadingLabel = 'اكتمل تحميل الأصول';
      this.emitHud();
    });

    // Event bindings
    this.boundKeyDown = (e) => this.handleKeyDown(e);
    this.boundKeyUp = (e) => this.keys.delete(e.code);
    this.boundMouseMove = (e) => this.handleMouseMove(e);
    this.boundMouseDown = (e) => this.handleMouseDown(e);
    this.boundResize = () => this.handleResize();
    this.boundPointerLockChange = () => {
      if (this.started && !this.dead && document.pointerLockElement !== this.renderer.domElement) {
        // Keep playing on mobile; only pause on desktop if user pressed Esc
      }
    };

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('mousemove', this.boundMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('resize', this.boundResize);
    document.addEventListener('pointerlockchange', this.boundPointerLockChange);

    this.lastTime = performance.now();
    this.emitHud();
    this.loop(this.lastTime);
  }

  private buildTerrain() {
    const seg = 96;
    const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, seg, seg);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const col = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      const slope = getTerrainSlope(x, z);
      if (y < WATER_LEVEL - 0.15) {
        col.setHex(0x4b4638); // submerged mud/pebbles
      } else if (y < WATER_LEVEL + 0.55) {
        col.setHex(0x6e6854); // wet gravel shore
      } else if (slope > 0.28) {
        col.setHex(0x5d615c); // cliff rock
      } else {
        const patch = Math.sin(x * 0.22) * Math.cos(z * 0.19) * 0.5 + 0.5;
        col.setRGB(
          0.22 + patch * 0.08,
          0.32 + patch * 0.09,
          0.16 + patch * 0.04
        );
      }
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.tex.terrainDetail,
      roughness: 0.94,
      metalness: 0.02,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  private buildLandmarks() {
    // 1. Abandoned Camp at CAMP_POS
    const campY = getTerrainHeight(CAMP_POS.x, CAMP_POS.z);
    const camp = new THREE.Group();
    camp.position.set(CAMP_POS.x, campY, CAMP_POS.z);

    // Tent
    const tentMat = new THREE.MeshStandardMaterial({ color: 0x8f7a58, roughness: 0.92, side: THREE.DoubleSide });
    const tent = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.55, 4), tentMat);
    tent.position.set(-2.2, 0.72, -1.6);
    tent.rotation.y = Math.PI * 0.25 + 0.4;
    tent.scale.set(1.2, 1, 1.5);
    tent.castShadow = true;
    camp.add(tent);

    // Campfire pit (already built & lit for cozy first impression!)
    const fireMesh = buildStructureMesh('campfire', this.tex);
    fireMesh.position.set(0, 0, 0);
    this.scene.add(fireMesh);
    fireMesh.position.set(CAMP_POS.x, campY, CAMP_POS.z);
    this.built.push({
      data: { id: 'camp_fire_default', blueprintId: 'campfire', x: CAMP_POS.x, y: campY, z: CAMP_POS.z, rotY: 0, lit: true },
      mesh: fireMesh,
    });

    // Sitting log
    const seat = createLogPickupMesh(this.tex);
    seat.position.set(1.8, 0.2, 1.2);
    seat.rotation.y = -0.6;
    camp.add(seat);

    // Crate
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.65, 0.72),
      new THREE.MeshStandardMaterial({ map: this.tex.planks.map, roughness: 0.88 })
    );
    crate.position.set(2.3, 0.32, -1.4);
    crate.castShadow = true;
    camp.add(crate);

    // Warm lantern
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.3, 6),
      new THREE.MeshBasicMaterial({ color: 0xffc870 })
    );
    lantern.position.set(2.3, 0.8, -1.4);
    camp.add(lantern);

    this.scene.add(camp);

    // 2. Abandoned Cabin at CABIN_POS
    const cabinY = getTerrainHeight(CABIN_POS.x, CABIN_POS.z);
    const cabinMesh = buildStructureMesh('cabin', this.tex);
    cabinMesh.position.set(CABIN_POS.x, cabinY, CABIN_POS.z);
    cabinMesh.rotation.y = -0.55;
    this.scene.add(cabinMesh);
    this.built.push({
      data: { id: 'landmark_cabin', blueprintId: 'cabin', x: CABIN_POS.x, y: cabinY, z: CABIN_POS.z, rotY: -0.55 },
      mesh: cabinMesh,
    });

    // Supply loot pickups at camp & cabin
    const lootSpots: Array<{ id: string; itemId: ItemId; qty: number; x: number; z: number; color: number }> = [
      { id: 'camp_loot_1', itemId: 'canned_food', qty: 1, x: CAMP_POS.x + 1.5, z: CAMP_POS.z - 1.3, color: 0xd97706 },
      { id: 'camp_loot_2', itemId: 'soda', qty: 1, x: CAMP_POS.x - 0.8, z: CAMP_POS.z + 1.6, color: 0xef4444 },
      { id: 'cabin_loot_1', itemId: 'bandage', qty: 2, x: CABIN_POS.x + 0.5, z: CABIN_POS.z + 0.4, color: 0xf1f5f9 },
      { id: 'cabin_loot_2', itemId: 'rope', qty: 2, x: CABIN_POS.x - 0.6, z: CABIN_POS.z - 0.5, color: 0xc29b61 },
    ];
    for (const l of lootSpots) {
      const y = getTerrainHeight(l.x, l.z);
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.24, 0.32),
        new THREE.MeshStandardMaterial({ color: l.color, roughness: 0.5, metalness: 0.1 })
      );
      m.position.set(l.x, y + 0.22, l.z);
      m.castShadow = true;
      this.scene.add(m);
      this.pickups.push({ id: l.id, itemId: l.itemId, qty: l.qty, mesh: m, x: l.x, y, z: l.z, collected: false });
    }
  }

  private spawnWildlife() {
    const rng = createRng(7711);
    let id = 1;
    for (let i = 0; i < 12; i++) {
      const kind: 'deer' | 'rabbit' = i < 6 ? 'deer' : 'rabbit';
      let x = 0;
      let z = 0;
      for (let t = 0; t < 20; t++) {
        const a = rng() * Math.PI * 2;
        const d = 10 + rng() * (PLAYABLE_RADIUS - 12);
        x = Math.cos(a) * d;
        z = Math.sin(a) * d;
        if (!isInsideLake(x, z)) break;
      }
      const animal = createAnimal(kind, id++, x, z);
      this.animals.push(animal);
      this.scene.add(animal.group);
    }
  }

  private spawnResourcePickups() {
    const rng = createRng(5521);
    const types: Array<{ id: ItemId; color: number; geo: () => THREE.BufferGeometry }> = [
      { id: 'stick', color: 0x6b4c32, geo: () => new THREE.CylinderGeometry(0.03, 0.035, 0.72, 5) },
      { id: 'stone', color: 0x7b807d, geo: () => new THREE.DodecahedronGeometry(0.16, 0) },
      { id: 'berries', color: 0x4f46e5, geo: () => new THREE.SphereGeometry(0.14, 7, 7) },
      { id: 'mushroom', color: 0xd97706, geo: () => new THREE.ConeGeometry(0.16, 0.24, 7) },
    ];

    for (let i = 0; i < 34; i++) {
      const t = types[i % types.length];
      let x = 0;
      let z = 0;
      for (let a = 0; a < 15; a++) {
        const ang = rng() * Math.PI * 2;
        const d = 4 + rng() * (PLAYABLE_RADIUS - 6);
        x = Math.cos(ang) * d;
        z = Math.sin(ang) * d;
        if (!isInsideLake(x, z)) break;
      }
      const y = getTerrainHeight(x, z);
      const mesh = new THREE.Mesh(
        t.geo(),
        new THREE.MeshStandardMaterial({ color: t.color, roughness: 0.85 })
      );
      if (t.id === 'stick') {
        mesh.rotation.z = Math.PI / 2;
        mesh.rotation.y = rng() * Math.PI;
      }
      mesh.position.set(x, y + 0.14, z);
      this.scene.add(mesh);
      this.pickups.push({ id: `res_${i}`, itemId: t.id, qty: 1, mesh, x, y, z, collected: false });
    }
  }

  private createRainSystem(): THREE.Points {
    const count = 900;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 44;
      positions[i * 3 + 1] = Math.random() * 22;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xc2d8e8,
      size: 0.14,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
  }

  private spawnParticles(pos: THREE.Vector3, color: number, count = 8) {
    const geo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 1.5 + Math.random() * 3.5,
        vz: (Math.random() - 0.5) * 4.5,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
      });
    }
  }

  // --- Public API for UI ---
  startGame() {
    this.started = true;
    this.paused = false;
    this.sound.unlock();
    this.requestPointerLockSafe();
    this.showToast('أهلاً بك في الغابة الصامتة — اضغط E للتفاعل أو B للبناء');
    this.emitHud();
  }

  setPaused(p: boolean) {
    this.paused = p;
    if (p && document.pointerLockElement) {
      document.exitPointerLock?.();
    } else if (!p && this.started && !this.dead) {
      this.requestPointerLockSafe();
    }
    this.emitHud();
  }

  restartGame() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    window.location.reload();
  }

  requestPointerLockSafe() {
    if (typeof window !== 'undefined' && 'ontouchstart' in window && window.innerWidth < 900) return;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // ignore
    }
  }

  setMobileMove(x: number, y: number, sprint: boolean) {
    this.mobileMove.x = x;
    this.mobileMove.y = y;
    this.mobileMove.sprint = sprint;
  }

  addLookDelta(dx: number, dy: number) {
    const sens = 0.0028 * this.settings.sensitivity;
    this.yaw -= dx * sens;
    const inv = this.settings.invertY ? -1 : 1;
    this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - dy * sens * inv));
  }

  triggerJump() {
    if (!this.started || this.paused || this.dead) return;
    if (this.isGrounded) {
      this.velY = 6.2;
      this.isGrounded = false;
    }
  }

  toggleCrouch() {
    this.isCrouching = !this.isCrouching;
    this.emitHud();
  }

  toggleLighter() {
    this.lighterOn = !this.lighterOn;
    if (this.lighterOn) {
      this.equipTool('lighter');
      this.showToast('تم تشغيل القداحة');
    } else {
      this.equipTool('axe');
    }
    this.emitHud();
  }

  dropLog() {
    if (this.carriedLogs <= 0) return;
    this.carriedLogs--;
    const dir = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    const lx = this.playerPos.x + dir.x * 1.8;
    const lz = this.playerPos.z + dir.z * 1.8;
    const ly = getTerrainHeight(lx, lz);
    const mesh = createLogPickupMesh(this.tex);
    mesh.position.set(lx, ly + 0.16, lz);
    mesh.rotation.y = this.yaw;
    this.scene.add(mesh);
    this.pickups.push({ id: `log_drop_${Date.now()}`, itemId: 'log', qty: 1, mesh, x: lx, y: ly, z: lz, collected: false });
    this.showToast('تم إسقاط جذع شجرة');
    this.emitHud();
  }

  equipTool(tool: ToolId) {
    if (tool === 'stone_axe' && this.inventory.stone_axe <= 0) return;
    if (tool === 'spear' && this.inventory.spear <= 0) return;
    if (tool === 'torch' && this.inventory.torch <= 0) return;
    this.equippedTool = tool;
    this.lighterOn = tool === 'lighter' || tool === 'torch';
    if (this.currentToolMesh) {
      this.toolHolder.remove(this.currentToolMesh);
    }
    this.currentToolMesh = createHeldToolMesh(tool, this.tex);
    this.toolHolder.add(this.currentToolMesh);
    this.emitHud();
  }

  selectBlueprint(id: BlueprintId | null) {
    this.activeBlueprint = id;
    if (this.ghostMesh) {
      this.scene.remove(this.ghostMesh);
      this.ghostMesh = null;
    }
    if (id) {
      this.ghostMesh = buildStructureMesh(id, this.tex, true, true);
      this.scene.add(this.ghostMesh);
      this.showToast(`وضع البناء: ${BLUEPRINTS[id].name} (Q/R للتدوير)`);
    }
    this.emitHud();
  }

  rotateBlueprint() {
    this.ghostRotY += Math.PI / 6;
  }

  triggerPrimaryAction() {
    if (!this.started || this.paused || this.dead) return;
    this.sound.unlock();
    if (this.activeBlueprint) {
      this.placeBlueprint();
      return;
    }
    if (this.swingCooldown > 0) return;
    this.swingTimer = 0.28;
    this.swingCooldown = 0.42;
    this.stats.energy = Math.max(0, this.stats.energy - 2.2);

    const origin = this.camera.position.clone();
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();

    // 1. Check animals in front
    let hitAnimal: AnimalEntity | null = null;
    let bestAnimDist = 4.2;
    for (const a of this.animals) {
      if (!a.alive) continue;
      const toA = new THREE.Vector3(a.x, a.y + (a.kind === 'deer' ? 1.0 : 0.3), a.z).sub(origin);
      const dist = toA.length();
      if (dist < bestAnimDist && dir.dot(toA.normalize()) > 0.82) {
        bestAnimDist = dist;
        hitAnimal = a;
      }
    }
    if (hitAnimal) {
      const dmg = this.equippedTool === 'spear' ? 2 : 1;
      hitAnimal.hp -= dmg;
      hitAnimal.hitFlash = 0.25;
      hitAnimal.state = 'flee';
      hitAnimal.stateTimer = 5;
      this.sound.playHit();
      this.shakeTimer = 0.14;
      this.spawnParticles(new THREE.Vector3(hitAnimal.x, hitAnimal.y + 0.8, hitAnimal.z), 0xb91c1c, 10);
      if (hitAnimal.hp <= 0) {
        hitAnimal.alive = false;
        this.scene.remove(hitAnimal.group);
        this.animalsHunted++;
        const qty = hitAnimal.kind === 'deer' ? 2 : 1;
        this.inventory.raw_meat += qty;
        this.sound.playPickup();
        this.showToast(`تم اصطياد ${hitAnimal.kind === 'deer' ? 'غزال' : 'أرنب'}! +${qty} لحم نيئ`);
      } else {
        this.showToast('أصبت الحيوان! تابعه قبل أن يهرب');
      }
      this.emitHud();
      return;
    }

    // 2. Check choppable trees in front
    let hitTree: TreeEntity | null = null;
    let bestDist = 4.0;
    for (const t of this.trees) {
      if (t.chopped || t.falling) continue;
      const toT = new THREE.Vector3(t.x, origin.y, t.z).sub(origin);
      const dist = Math.hypot(toT.x, toT.z);
      if (dist < bestDist && dir.dot(new THREE.Vector3(toT.x, 0, toT.z).normalize()) > 0.72) {
        bestDist = dist;
        hitTree = t;
      }
    }
    if (hitTree) {
      const dmg = this.equippedTool === 'axe' || this.equippedTool === 'stone_axe' ? 1 : 0.5;
      hitTree.hp -= dmg;
      hitTree.shakeTimer = 0.22;
      this.sound.playChop();
      this.shakeTimer = 0.12;
      const hitPos = origin.clone().addScaledVector(dir, bestDist - 0.35);
      this.spawnParticles(hitPos, 0x9c6b3f, 8);
      if (hitTree.hp <= 0) {
        hitTree.falling = true;
        hitTree.fallDir = this.yaw;
        this.sound.playTreeFall();
        this.treesChopped++;
        this.showToast('سقطت الشجرة! التقط الجذوع بـ E');
      }
      this.emitHud();
    }
  }

  triggerInteract() {
    if (!this.started || this.paused || this.dead) return;
    if (this.interactAction) {
      this.sound.unlock();
      this.interactAction();
      this.emitHud();
    }
  }

  consumeItem(id: ItemId) {
    const def = ITEM_DEFS[id];
    if (!def.consumable || this.inventory[id] <= 0) return;
    this.inventory[id]--;
    const fx = def.effects || {};
    this.stats.health = Math.min(100, Math.max(0, this.stats.health + (fx.health || 0)));
    this.stats.energy = Math.min(100, Math.max(0, this.stats.energy + (fx.energy || 0)));
    this.stats.hunger = Math.min(100, Math.max(0, this.stats.hunger + (fx.hunger || 0)));
    this.stats.thirst = Math.min(100, Math.max(0, this.stats.thirst + (fx.thirst || 0)));
    this.stats.warmth = Math.min(100, Math.max(0, this.stats.warmth + (fx.warmth || 0)));
    this.sound.playPickup();
    this.showToast(`تم استخدام: ${def.name}`);
    this.emitHud();
  }

  craftRecipe(id: ItemId) {
    const rec = RECIPES.find((r) => r.id === id);
    if (!rec) return;
    for (const [k, qty] of Object.entries(rec.cost)) {
      if ((this.inventory[k as ItemId] || 0) < (qty || 0)) {
        this.showToast('الموارد غير كافية للصناعة');
        return;
      }
    }
    for (const [k, qty] of Object.entries(rec.cost)) {
      this.inventory[k as ItemId] -= qty || 0;
    }
    this.inventory[id] = (this.inventory[id] || 0) + rec.outputQty;
    this.sound.playBuild();
    this.showToast(`تمت صناعة: ${rec.name}`);
    this.emitHud();
  }

  updateSettings(partial: Partial<GameSettings>) {
    this.settings = { ...this.settings, ...partial };
    this.sound.setVolumes(this.settings.masterVolume, this.settings.sfxVolume);
    this.camera.fov = this.settings.fov;
    this.camera.updateProjectionMatrix();

    const preset = QUALITY_PRESETS[this.settings.quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * preset.pixelRatioScale);
    this.renderer.shadowMap.enabled = preset.shadows;
    this.sunLight.castShadow = preset.shadows;
    this.camera.far = preset.viewDistance + 60;
    this.camera.updateProjectionMatrix();

    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore
    }
    this.emitHud();
  }

  private placeBlueprint() {
    if (!this.activeBlueprint || !this.ghostValid) {
      this.showToast('المكان غير مناسب للبناء أو الموارد غير كافية');
      return;
    }
    const bp = BLUEPRINTS[this.activeBlueprint];
    for (const [k, qty] of Object.entries(bp.cost)) {
      const avail = k === 'log' ? this.inventory.log + this.carriedLogs : this.inventory[k as ItemId];
      if (avail < (qty || 0)) {
        this.showToast(`ينقصك: ${ITEM_DEFS[k as ItemId].name}`);
        return;
      }
    }
    for (const [k, qty] of Object.entries(bp.cost)) {
      let need = qty || 0;
      if (k === 'log') {
        const useCarried = Math.min(need, this.carriedLogs);
        this.carriedLogs -= useCarried;
        need -= useCarried;
      }
      if (need > 0) this.inventory[k as ItemId] -= need;
    }

    const mesh = buildStructureMesh(this.activeBlueprint, this.tex);
    mesh.position.copy(this.ghostPos);
    mesh.rotation.y = this.ghostRotY;
    this.scene.add(mesh);

    this.built.push({
      data: {
        id: `b_${Date.now()}`,
        blueprintId: this.activeBlueprint,
        x: this.ghostPos.x,
        y: this.ghostPos.y,
        z: this.ghostPos.z,
        rotY: this.ghostRotY,
        lit: true,
      },
      mesh,
    });

    this.sound.playBuild();
    this.showToast(`تم بناء: ${bp.name}`);
    this.selectBlueprint(null);
    this.saveGame();
  }

  private showToast(msg: string) {
    this.toast = msg;
    this.toastTimer = 3.2;
  }

  private handleKeyDown(e: KeyboardEvent) {
    this.keys.add(e.code);
    if (!this.started) return;

    if (e.code === 'Escape') {
      if (this.activeBlueprint) this.selectBlueprint(null);
      else this.setPaused(!this.paused);
    }
    if (this.paused || this.dead) return;
    if (e.code === 'Space') this.triggerJump();
    if (e.code === 'KeyC') this.toggleCrouch();
    if (e.code === 'KeyE') this.triggerInteract();
    if (e.code === 'KeyL') this.toggleLighter();
    if (e.code === 'KeyG') this.dropLog();
    if (e.code === 'KeyQ' || e.code === 'KeyR') this.rotateBlueprint();
    if (e.code === 'KeyX') this.selectBlueprint(null);
    if (e.code === 'Digit1') this.equipTool('axe');
    if (e.code === 'Digit2') this.equipTool('lighter');
    if (e.code === 'Digit3') this.equipTool('spear');
    if (e.code === 'Digit4') this.equipTool('torch');
  }

  private handleMouseMove(e: MouseEvent) {
    if (!this.started || this.paused || this.dead) return;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.addLookDelta(e.movementX, e.movementY);
    }
  }

  private handleMouseDown(e: MouseEvent) {
    if (!this.started || this.paused || this.dead) return;
    if (e.button === 0) {
      if (document.pointerLockElement !== this.renderer.domElement && window.innerWidth >= 900) {
        this.requestPointerLockSafe();
      }
      this.triggerPrimaryAction();
    }
  }

  private handleResize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private getSurfaceAt(x: number, z: number): SurfaceType {
    const y = getTerrainHeight(x, z);
    if (isInsideLake(x, z) && y < WATER_LEVEL + 0.15) return 'water';
    if (Math.hypot(x - CABIN_POS.x, z - CABIN_POS.z) < 2.8) return 'wood';
    if (y < WATER_LEVEL + 0.6) return 'gravel';
    return 'soil';
  }

  private loop(now: number) {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    // FPS counter
    this.fpsFrames++;
    this.fpsAccum += dt;
    if (this.fpsAccum >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast = null;
    }

    // Orbit camera gently on title screen
    if (!this.started) {
      const a = this.elapsed * 0.08;
      this.camera.position.set(Math.cos(a) * 26, 13.5, Math.sin(a) * 26);
      this.camera.lookAt(0, 1.5, -2);
      this.updateAtmosphere(dt);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (!this.paused && !this.dead) {
      this.updatePlayer(dt);
      this.updateTrees(dt);
      this.updateAnimals(dt);
      this.updateParticles(dt);
      this.updateBlueprintGhost();
      this.updateInteractPrompt();
      this.updateStats(dt);
      this.updateAtmosphere(dt);

      this.saveTimer += dt;
      if (this.saveTimer > 25) {
        this.saveTimer = 0;
        this.saveGame();
      }
    }

    this.renderer.render(this.scene, this.camera);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer > 0.1) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updatePlayer(dt: number) {
    let moveX = this.mobileMove.x;
    let moveZ = this.mobileMove.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;

    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    const sprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.mobileMove.sprint) && len > 0.2 && this.stats.energy > 5 && !this.isCrouching;
    const speed = this.isCrouching ? 3.2 : sprinting ? 7.8 : 5.1;

    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const dx = (forward.x * moveZ + right.x * moveX) * speed * dt;
    const dz = (forward.z * moveZ + right.z * moveX) * speed * dt;

    let nx = this.playerPos.x + dx;
    let nz = this.playerPos.z + dz;

    // Keep inside playable mountain rim
    const r = Math.hypot(nx, nz);
    if (r > PLAYABLE_RADIUS - 1.5) {
      const k = (PLAYABLE_RADIUS - 1.5) / r;
      nx *= k;
      nz *= k;
    }

    // Simple tree & rock collisions
    for (const t of this.trees) {
      if (t.chopped || t.falling) continue;
      const d = Math.hypot(nx - t.x, nz - t.z);
      const minD = t.radius + 0.48;
      if (d < minD && d > 0.001) {
        nx = t.x + ((nx - t.x) / d) * minD;
        nz = t.z + ((nz - t.z) / d) * minD;
      }
    }
    for (const rk of this.rockColliders) {
      const d = Math.hypot(nx - rk.x, nz - rk.z);
      const minD = rk.radius + 0.45;
      if (d < minD && d > 0.001) {
        nx = rk.x + ((nx - rk.x) / d) * minD;
        nz = rk.z + ((nz - rk.z) / d) * minD;
      }
    }

    this.playerPos.x = nx;
    this.playerPos.z = nz;

    const groundY = Math.max(getTerrainHeight(nx, nz), WATER_LEVEL - 0.5);
    const targetEye = this.isCrouching ? CROUCH_HEIGHT : PLAYER_HEIGHT;
    this.currentEyeHeight += (targetEye - this.currentEyeHeight) * Math.min(1, dt * 10);

    this.velY -= 16.5 * dt;
    this.playerPos.y += this.velY * dt;
    if (this.playerPos.y <= groundY + this.currentEyeHeight) {
      this.playerPos.y = groundY + this.currentEyeHeight;
      this.velY = 0;
      this.isGrounded = true;
    }

    if (sprinting) this.stats.energy = Math.max(0, this.stats.energy - 8 * dt);
    else this.stats.energy = Math.min(100, this.stats.energy + 6.5 * dt);

    // Head bob & footsteps
    let bobY = 0;
    if (len > 0.1 && this.isGrounded) {
      this.bobTimer += dt * (sprinting ? 13 : 9);
      bobY = Math.sin(this.bobTimer) * (sprinting ? 0.065 : 0.04);
      this.stepDist += Math.hypot(dx, dz);
      if (this.stepDist > (sprinting ? 2.15 : 1.75)) {
        this.stepDist = 0;
        this.sound.playFootstep(this.getSurfaceAt(nx, nz));
      }
    }

    // Camera shake
    let sx = 0;
    let sy = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      sx = (Math.random() - 0.5) * 0.06;
      sy = (Math.random() - 0.5) * 0.06;
    }

    this.camera.position.set(this.playerPos.x + sx, this.playerPos.y + bobY + sy, this.playerPos.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    // Swing animation
    if (this.swingCooldown > 0) this.swingCooldown -= dt;
    if (this.swingTimer > 0) {
      this.swingTimer -= dt;
      const p = 1 - Math.max(0, this.swingTimer / 0.28);
      this.toolHolder.rotation.x = -Math.sin(p * Math.PI) * 1.15;
      this.toolHolder.rotation.y = Math.sin(p * Math.PI) * 0.35;
    } else {
      this.toolHolder.rotation.x = 0;
      this.toolHolder.rotation.y = Math.sin(this.bobTimer * 0.5) * 0.03;
    }
  }

  private updateTrees(dt: number) {
    for (const t of this.trees) {
      if (t.shakeTimer > 0) {
        t.shakeTimer -= dt;
        t.group.rotation.z = Math.sin(this.elapsed * 45) * 0.05;
      } else if (!t.falling) {
        t.group.rotation.z *= 0.85;
      }

      if (t.falling && !t.chopped) {
        t.fallProgress += dt * 0.95;
        t.group.rotation.z = Math.min(Math.PI / 2, t.fallProgress * t.fallProgress * (Math.PI / 2));
        if (t.fallProgress >= 1) {
          t.chopped = true;
          t.falling = false;
          this.scene.remove(t.group);
          // Spawn 2 carryable logs
          for (let i = 0; i < 2; i++) {
            const lx = t.x + Math.cos(t.fallDir) * (1.2 + i * 1.5);
            const lz = t.z + Math.sin(t.fallDir) * (1.2 + i * 1.5);
            const ly = getTerrainHeight(lx, lz);
            const mesh = createLogPickupMesh(this.tex);
            mesh.position.set(lx, ly + 0.16, lz);
            mesh.rotation.y = t.fallDir;
            this.scene.add(mesh);
            this.pickups.push({
              id: `log_${t.id}_${i}`,
              itemId: 'log',
              qty: 1,
              mesh,
              x: lx,
              y: ly,
              z: lz,
              collected: false,
            });
          }
        }
      }
    }
  }

  private updateAnimals(dt: number) {
    for (const a of this.animals) {
      if (!a.alive) continue;
      const distPlayer = Math.hypot(a.x - this.playerPos.x, a.z - this.playerPos.z);
      if (distPlayer < (a.kind === 'rabbit' ? 7 : 9)) {
        a.state = 'flee';
        a.stateTimer = 3.5;
        a.targetAngle = Math.atan2(a.x - this.playerPos.x, a.z - this.playerPos.z);
      }

      a.stateTimer -= dt;
      if (a.stateTimer <= 0) {
        a.state = 'wander';
        a.stateTimer = 2.5 + Math.random() * 4.5;
        a.targetAngle += (Math.random() - 0.5) * 2.2;
      }

      const spd = a.state === 'flee' ? a.speed * 2.3 : a.speed * 0.55;
      const nx = a.x + Math.sin(a.targetAngle) * spd * dt;
      const nz = a.z + Math.cos(a.targetAngle) * spd * dt;
      if (!isInsideLake(nx, nz) && Math.hypot(nx, nz) < PLAYABLE_RADIUS - 3) {
        a.x = nx;
        a.z = nz;
      } else {
        a.targetAngle += Math.PI * 0.6;
      }

      a.y = getTerrainHeight(a.x, a.z);
      a.group.position.set(a.x, a.y, a.z);
      a.group.rotation.y = a.targetAngle;

      // Leg stride
      const swing = Math.sin(this.elapsed * (a.state === 'flee' ? 14 : 6) + a.id) * 0.45;
      a.legs.forEach((leg, idx) => {
        leg.rotation.x = idx % 2 === 0 ? swing : -swing;
      });
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.vy -= 9.8 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  private updateBlueprintGhost() {
    if (!this.activeBlueprint || !this.ghostMesh) return;
    const dir = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    const gx = this.playerPos.x + dir.x * 4.2;
    const gz = this.playerPos.z + dir.z * 4.2;
    const gy = getTerrainHeight(gx, gz);
    this.ghostPos.set(gx, gy, gz);
    this.ghostMesh.position.set(gx, gy, gz);
    this.ghostMesh.rotation.y = this.ghostRotY;

    const bp = BLUEPRINTS[this.activeBlueprint];
    let ok = !isInsideLake(gx, gz) && getTerrainSlope(gx, gz) < 0.35;
    for (const [k, qty] of Object.entries(bp.cost)) {
      const avail = k === 'log' ? this.inventory.log + this.carriedLogs : this.inventory[k as ItemId];
      if (avail < (qty || 0)) ok = false;
    }
    this.ghostValid = ok;
  }

  private updateInteractPrompt() {
    this.interactPrompt = null;
    this.interactAction = null;

    // 1. Check pickups
    for (const p of this.pickups) {
      if (p.collected) continue;
      if (Math.hypot(p.x - this.playerPos.x, p.z - this.playerPos.z) < 2.9) {
        if (p.itemId === 'log') {
          this.interactPrompt = this.carriedLogs >= MAX_CARRIED_LOGS ? 'تحمل أقصى عدد جذوع (2)' : '[E] حمل جذع شجرة';
          this.interactAction = () => {
            if (this.carriedLogs >= MAX_CARRIED_LOGS) {
              this.inventory.log += 1;
              this.showToast('تم تخزين الجذع في الحقيبة');
            } else {
              this.carriedLogs++;
              this.showToast(`تحمل الآن ${this.carriedLogs} جذع`);
            }
            p.collected = true;
            this.scene.remove(p.mesh);
            this.sound.playPickup();
          };
        } else {
          const def = ITEM_DEFS[p.itemId];
          this.interactPrompt = `[E] التقاط ${def.name} (${p.qty})`;
          this.interactAction = () => {
            this.inventory[p.itemId] = (this.inventory[p.itemId] || 0) + p.qty;
            p.collected = true;
            this.collectedLandmarkIds.add(p.id);
            this.scene.remove(p.mesh);
            this.sound.playPickup();
            this.showToast(`+${p.qty} ${def.name}`);
          };
        }
        return;
      }
    }

    // 2. Check built structures
    for (const b of this.built) {
      const d = Math.hypot(b.data.x - this.playerPos.x, b.data.z - this.playerPos.z);
      if (d < 3.4) {
        if (b.data.blueprintId === 'campfire') {
          this.interactPrompt = this.inventory.raw_meat > 0 ? '[E] شوي لحم نيئ على النار' : 'دفء النار يحميك من البرد';
          this.interactAction = () => {
            if (this.inventory.raw_meat > 0) {
              this.inventory.raw_meat--;
              this.inventory.cooked_meat++;
              this.sound.playPickup();
              this.showToast('تم شوي قطعة لحم بنجاح! (+1 لحم مشوي)');
            }
          };
          return;
        }
        if (b.data.blueprintId === 'shelter' || b.data.blueprintId === 'cabin') {
          this.interactPrompt = '[E] نوم وحفظ التقدم';
          this.interactAction = () => {
            this.day++;
            this.timeOfDay = 7.5;
            this.stats.energy = 100;
            this.stats.warmth = Math.min(100, this.stats.warmth + 30);
            this.saveGame();
            this.showToast(`صباح اليوم ${this.day} — تم حفظ التقدم`);
          };
          return;
        }
        if (b.data.blueprintId === 'water_collector') {
          this.interactPrompt = '[E] شرب ماء نظيف';
          this.interactAction = () => {
            this.stats.thirst = Math.min(100, this.stats.thirst + 45);
            this.sound.playPickup();
            this.showToast('شربت ماءً نقياً (+45 عطش)');
          };
          return;
        }
      }
    }

    // 3. Drink from lake edge
    const lakeD = Math.hypot(this.playerPos.x - -12, this.playerPos.z - -10);
    if (lakeD > 9 && lakeD < 16.5 && this.playerPos.y < WATER_LEVEL + 2.4) {
      this.interactPrompt = '[E] شرب ماء من البحيرة';
      this.interactAction = () => {
        this.stats.thirst = Math.min(100, this.stats.thirst + 28);
        this.sound.playPickup();
        this.showToast('شربت من البحيرة (+28 عطش)');
      };
    }
  }

  private getNearestFireDist(): number {
    let min = 999;
    for (const b of this.built) {
      if (b.data.blueprintId === 'campfire') {
        const d = Math.hypot(b.data.x - this.playerPos.x, b.data.z - this.playerPos.z);
        if (d < min) min = d;
      }
    }
    return min;
  }

  private updateStats(dt: number) {
    this.stats.hunger = Math.max(0, this.stats.hunger - dt * 0.22);
    this.stats.thirst = Math.max(0, this.stats.thirst - dt * 0.30);

    const nearFire = this.getNearestFireDist() < 5.5;
    const isNight = this.timeOfDay < 6 || this.timeOfDay > 19.5;
    if (nearFire || this.equippedTool === 'torch') {
      this.stats.warmth = Math.min(100, this.stats.warmth + dt * 5.2);
    } else {
      const chill = (isNight ? 0.55 : 0.08) + (this.weather === 'rain' ? 0.45 : 0);
      this.stats.warmth = Math.max(0, this.stats.warmth - dt * chill);
    }

    if (this.stats.hunger <= 0 || this.stats.thirst <= 0 || this.stats.warmth <= 0) {
      this.stats.health = Math.max(0, this.stats.health - dt * 2.2);
      if (this.stats.health <= 0) {
        this.dead = true;
        this.deathReason =
          this.stats.hunger <= 0 ? 'مات بسبب الجوع الشديد' : this.stats.thirst <= 0 ? 'مات بسبب الجفاف والعطش' : 'مات بسبب تجمد البرد';
      }
    }
  }

  private updateAtmosphere(dt: number) {
    // Slow peaceful day/night cycle (1 game hour ~= 45 real seconds)
    if (this.started && !this.paused) {
      this.timeOfDay += dt / 45;
      if (this.timeOfDay >= 24) {
        this.timeOfDay -= 24;
        this.day++;
      }
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        this.weatherTimer = 65 + Math.random() * 55;
        const pool: WeatherState[] = ['clear', 'clear', 'mist', 'overcast', 'rain'];
        this.weather = pool[Math.floor(Math.random() * pool.length)];
      }
    }

    const sunAngle = ((this.timeOfDay - 6) / 12) * Math.PI;
    const sunDir = new THREE.Vector3(Math.cos(sunAngle) * 0.75, Math.sin(sunAngle), 0.35).normalize();
    const dayFactor = Math.max(0, Math.min(1, (Math.sin(sunAngle) + 0.15) / 1.15));
    const overcast = this.weather === 'rain' ? 0.85 : this.weather === 'overcast' ? 0.65 : this.weather === 'mist' ? 0.45 : 0.0;
    const rainVal = this.weather === 'rain' ? 1.0 : 0.0;

    this.sunLight.position.copy(sunDir).multiplyScalar(55);
    this.sunLight.intensity = Math.max(0.08, dayFactor * (1 - overcast * 0.65) * 2.45);
    this.sunLight.color.setHex(dayFactor < 0.35 ? 0xffa66b : 0xfff0d2);
    this.hemiLight.intensity = 0.22 + dayFactor * 0.62;

    const fogColor = new THREE.Color().setRGB(
      0.06 + dayFactor * 0.46,
      0.08 + dayFactor * 0.54,
      0.11 + dayFactor * 0.56
    );
    this.fog.color.copy(fogColor);
    const preset = QUALITY_PRESETS[this.settings.quality];
    this.fog.density = (0.0115 + (this.weather === 'mist' ? 0.012 : this.weather === 'rain' ? 0.008 : 0)) * preset.fogDensityScale;

    this.sky.update(this.elapsed, sunDir, dayFactor, overcast);
    this.water.update(this.elapsed, sunDir, dayFactor, rainVal);

    // Animate campfire flames
    for (const b of this.built) {
      if (b.data.blueprintId === 'campfire') {
        const fl = b.mesh.getObjectByName('flame');
        if (fl) {
          fl.scale.y = 0.88 + Math.sin(this.elapsed * 14) * 0.18;
          fl.scale.x = 0.92 + Math.cos(this.elapsed * 11) * 0.1;
        }
        const pt = b.mesh.getObjectByName('fireLight') as THREE.PointLight | undefined;
        if (pt) pt.intensity = 3.5 + Math.sin(this.elapsed * 16) * 0.65;
      }
    }

    // Rain particles
    const rMat = this.rainPoints.material as THREE.PointsMaterial;
    rMat.opacity = rainVal * 0.55;
    if (rainVal > 0.1) {
      this.rainPoints.position.set(this.playerPos.x, 0, this.playerPos.z);
      const attr = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let ry = attr.getY(i) - dt * 22;
        if (ry < 0) ry = 22;
        attr.setY(i, ry);
      }
      attr.needsUpdate = true;
    }

    const wfDist = Math.hypot(this.playerPos.x - WATERFALL_POS.x, this.playerPos.z - WATERFALL_POS.z);
    this.sound.updateAmbience(this.elapsed, rainVal, wfDist, this.getNearestFireDist(), dayFactor);
  }

  private saveGame() {
    try {
      const data: SaveData = {
        version: 1,
        day: this.day,
        timeOfDay: this.timeOfDay,
        weather: this.weather,
        player: {
          x: this.playerPos.x,
          y: this.playerPos.y,
          z: this.playerPos.z,
          yaw: this.yaw,
          pitch: this.pitch,
        },
        stats: this.stats,
        inventory: this.inventory,
        carriedLogs: this.carriedLogs,
        equippedTool: this.equippedTool,
        lighterOn: this.lighterOn,
        choppedTreeIds: this.trees.filter((t) => t.chopped).map((t) => t.id),
        collectedLandmarkIds: Array.from(this.collectedLandmarkIds),
        builtStructures: this.built.filter((b) => b.data.id.startsWith('b_')).map((b) => b.data),
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // ignore
    }
  }

  private loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as SaveData;
      if (!d || d.version !== 1) return;
      this.day = d.day || 1;
      this.timeOfDay = d.timeOfDay ?? 9.2;
      this.weather = d.weather || 'clear';
      this.stats = { ...this.stats, ...d.stats };
      this.inventory = { ...this.inventory, ...d.inventory };
      this.carriedLogs = d.carriedLogs || 0;
      if (d.player) {
        this.playerPos.set(d.player.x, d.player.y, d.player.z);
        this.yaw = d.player.yaw || 0;
        this.pitch = d.player.pitch || 0;
      }
      if (Array.isArray(d.choppedTreeIds)) {
        const set = new Set(d.choppedTreeIds);
        for (const t of this.trees) {
          if (set.has(t.id)) {
            t.chopped = true;
            this.scene.remove(t.group);
          }
        }
      }
      if (Array.isArray(d.builtStructures)) {
        for (const bd of d.builtStructures) {
          const mesh = buildStructureMesh(bd.blueprintId, this.tex);
          mesh.position.set(bd.x, bd.y, bd.z);
          mesh.rotation.y = bd.rotY;
          this.scene.add(mesh);
          this.built.push({ data: bd, mesh });
        }
      }
    } catch {
      // ignore
    }
  }

  private loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      // ignore
    }
  }

  private emitHud() {
    this.onHudUpdate({
      started: this.started,
      paused: this.paused,
      dead: this.dead,
      deathReason: this.deathReason,
      day: this.day,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      zone: getZoneLabel(this.playerPos.x, this.playerPos.z),
      stats: { ...this.stats },
      inventory: { ...this.inventory },
      carriedLogs: this.carriedLogs,
      maxLogs: MAX_CARRIED_LOGS,
      equippedTool: this.equippedTool,
      lighterOn: this.lighterOn,
      activeBlueprint: this.activeBlueprint,
      blueprintValid: this.ghostValid,
      interactPrompt: this.interactPrompt,
      toast: this.toast,
      fps: this.fps,
      isNearFire: this.getNearestFireDist() < 5.5,
      isInWater: isInsideLake(this.playerPos.x, this.playerPos.z) && this.playerPos.y < WATER_LEVEL + 2.2,
      isCrouching: this.isCrouching,
      treesChopped: this.treesChopped,
      animalsHunted: this.animalsHunted,
      settings: { ...this.settings },
      loadingProgress: this.loadingProgress,
      loadingLabel: this.loadingLabel,
      hasSave: this.hasSave,
    });
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('mousemove', this.boundMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('resize', this.boundResize);
    document.removeEventListener('pointerlockchange', this.boundPointerLockChange);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
