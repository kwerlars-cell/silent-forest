import * as THREE from 'three';
import { TextureLibrary } from './textures';
import type { LoadedAssets } from './assetManager';
import { createRng, getTerrainHeight, isInsideLake } from './noise';
import { CABIN_POS, CAMP_POS, PLAYABLE_RADIUS, SPAWN_POS } from './constants';

export interface TreeEntity {
  id: number;
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  falling: boolean;
  fallProgress: number;
  fallDir: number;
  chopped: boolean;
  shakeTimer: number;
}

export interface AnimalEntity {
  id: number;
  kind: 'deer' | 'rabbit';
  group: THREE.Group;
  legs: THREE.Mesh[];
  x: number;
  y: number;
  z: number;
  rotY: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  state: 'wander' | 'flee';
  stateTimer: number;
  targetAngle: number;
  speed: number;
  hitFlash: number;
}

export interface RockCollider {
  x: number;
  z: number;
  radius: number;
}

/**
 * Generates a high-detail alpha-cutout pine bough texture with woody twig + radiating needles
 */
function createDetailedBoughTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const rng = createRng(918273);

  // Main woody branch spine
  ctx.strokeStyle = '#3b2b1e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size);
  ctx.quadraticCurveTo(size * 0.48, size * 0.5, size * 0.5, 16);
  ctx.stroke();

  // Sub-twigs
  for (let i = 0; i < 8; i++) {
    const t = 0.16 + (i / 8) * 0.72;
    const y = size * (1 - t);
    const side = i % 2 === 0 ? 1 : -1;
    const len = (1 - t * 0.65) * 92 + rng() * 14;
    ctx.strokeStyle = '#433223';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(size * 0.5, y);
    ctx.lineTo(size * 0.5 + side * len * 0.85, y - len * 0.35);
    ctx.stroke();
  }

  // Dense layered pine needles
  for (let i = 0; i < 380; i++) {
    const t = Math.pow(rng(), 0.9);
    const y = size * (0.96 - t * 0.9);
    const maxSpread = (1 - t * 0.74) * 108 + 10;
    const side = rng() > 0.5 ? 1 : -1;
    const bx = size * 0.5 + side * rng() * maxSpread * 0.55;
    const angle = side * (0.25 + rng() * 1.15) - Math.PI * 0.5;
    const nLen = 16 + rng() * 26;

    const shade = 0.65 + rng() * 0.55;
    const r = Math.min(255, Math.floor(38 * shade + t * 14));
    const g = Math.min(255, Math.floor(68 * shade + t * 22));
    const b = Math.min(255, Math.floor(34 * shade));
    ctx.strokeStyle = `rgb(${r},${g},${b})`;
    ctx.lineWidth = 2.6 + rng() * 1.4;
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.lineTo(bx + Math.cos(angle) * nLen, y + Math.sin(angle) * nLen);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

let cachedBoughTex: THREE.CanvasTexture | null = null;
function getBoughTexture(): THREE.CanvasTexture {
  if (!cachedBoughTex) cachedBoughTex = createDetailedBoughTexture();
  return cachedBoughTex;
}

/**
 * Builds a realistic multi-branch conifer using Poly Haven bark PBR + alpha-cutout pine bough cards
 */
export function createRealisticTree(
  tex: TextureLibrary,
  assets: LoadedAssets | null,
  scale: number,
  seed: number,
  variant: 'fir' | 'pine' | 'dead' | 'sapling'
): THREE.Group {
  const rng = createRng(seed);
  const g = new THREE.Group();

  const isDead = variant === 'dead';
  const isSapling = variant === 'sapling';
  const sc = isSapling ? scale * 0.48 : scale;

  const trunkH = (variant === 'fir' ? 8.2 : variant === 'pine' ? 7.4 : isDead ? 6.2 : 6.0) * sc * (0.9 + rng() * 0.25);
  const trunkR = (variant === 'fir' ? 0.29 : 0.26) * sc * (0.9 + rng() * 0.2);

  const barkPbr = assets?.pbr.bark;
  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkPbr?.map ?? tex.bark.map,
    normalMap: barkPbr?.normalMap,
    bumpMap: barkPbr ? undefined : tex.bark.bumpMap,
    bumpScale: 0.08,
    roughnessMap: barkPbr?.roughnessMap ?? tex.bark.roughnessMap,
    roughness: 0.94,
    metalness: 0.01,
    color: new THREE.Color().setHex(isDead ? 0x8f8272 : 0xffffff),
  });

  // Slightly curved tapered trunk
  const trunkGeo = new THREE.CylinderGeometry(trunkR * 0.16, trunkR * 1.18, trunkH, 9, 5);
  const pos = trunkGeo.attributes.position;
  const bendX = (rng() - 0.5) * 0.42 * sc;
  const bendZ = (rng() - 0.5) * 0.42 * sc;
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    const frac = (py + trunkH * 0.5) / trunkH;
    pos.setX(i, pos.getX(i) + bendX * frac * frac);
    pos.setZ(i, pos.getZ(i) + bendZ * frac * frac);
  }
  trunkGeo.translate(0, trunkH * 0.5, 0);
  trunkGeo.computeVertexNormals();

  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Exposed flared roots at base
  const rootCount = isSapling ? 2 : 4;
  for (let i = 0; i < rootCount; i++) {
    const a = (i / rootCount) * Math.PI * 2 + rng() * 0.7;
    const root = new THREE.Mesh(
      new THREE.CylinderGeometry(trunkR * 0.16, trunkR * 0.36, trunkR * 2.8, 5),
      trunkMat
    );
    root.position.set(Math.cos(a) * trunkR * 0.9, trunkR * 0.28, Math.sin(a) * trunkR * 0.9);
    root.rotation.z = -Math.cos(a) * 0.95;
    root.rotation.x = Math.sin(a) * 0.95;
    root.castShadow = true;
    g.add(root);
  }

  // Deadwood snag: bare twisted branches only
  if (isDead) {
    for (let i = 0; i < 6; i++) {
      const a = rng() * Math.PI * 2;
      const frac = 0.35 + rng() * 0.58;
      const len = (1.1 + rng() * 1.4) * sc;
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.02 * sc, 0.065 * sc, len, 5), trunkMat);
      br.position.set(Math.cos(a) * 0.18, trunkH * frac, Math.sin(a) * 0.18);
      br.rotation.z = -Math.cos(a) * (0.85 + rng() * 0.35);
      br.rotation.x = Math.sin(a) * (0.85 + rng() * 0.35);
      br.castShadow = true;
      g.add(br);
    }
    return g;
  }

  // Foliage bough cards (real alpha-cutout branch planes, NO cones!)
  const boughTex = getBoughTexture();
  const hueShift = (rng() - 0.5) * 0.04;
  const boughMat = new THREE.MeshStandardMaterial({
    map: boughTex,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.88,
    metalness: 0.0,
    color: new THREE.Color().setHSL(0.28 + hueShift, 0.22, 0.72 + rng() * 0.16),
  });

  const tiers = isSapling ? 4 : variant === 'fir' ? 7 : 6;
  const startFrac = variant === 'pine' ? 0.38 : 0.24;

  for (let t = 0; t < tiers; t++) {
    const frac = t / Math.max(1, tiers - 1);
    const tierY = trunkH * (startFrac + frac * (0.97 - startFrac));
    const branchesInTier = isSapling ? 4 : 5 + Math.floor((1 - frac) * 3);
    const cardW = (1.65 * (1 - frac * 0.62) + 0.55) * sc;
    const cardL = (2.65 * (1 - frac * 0.58) + 0.75) * sc;

    for (let b = 0; b < branchesInTier; b++) {
      const a = (b / branchesInTier) * Math.PI * 2 + t * 0.68 + (rng() - 0.5) * 0.38;
      const cardGeo = new THREE.PlaneGeometry(cardW, cardL, 1, 2);
      // Slight downward natural droop
      const cp = cardGeo.attributes.position;
      for (let k = 0; k < cp.count; k++) {
        const y = cp.getY(k);
        const distT = (y + cardL * 0.5) / cardL;
        cp.setZ(k, -distT * distT * 0.35 * sc);
      }
      cardGeo.translate(0, cardL * 0.45, 0);
      cardGeo.computeVertexNormals();

      const card = new THREE.Mesh(cardGeo, boughMat);
      card.position.set(bendX * (tierY / trunkH) ** 2, tierY, bendZ * (tierY / trunkH) ** 2);
      card.rotation.order = 'YXZ';
      card.rotation.y = a;
      card.rotation.x = Math.PI * 0.56 - frac * 0.24 + (rng() - 0.5) * 0.14;
      card.castShadow = t % 2 === 0;
      card.receiveShadow = true;
      g.add(card);
    }
  }

  return g;
}

export function createAnimal(kind: 'deer' | 'rabbit', id: number, x: number, z: number): AnimalEntity {
  const group = new THREE.Group();
  const legs: THREE.Mesh[] = [];
  const y = getTerrainHeight(x, z);
  group.position.set(x, y, z);

  if (kind === 'deer') {
    const fur = new THREE.MeshStandardMaterial({ color: 0x7a5032, roughness: 0.88 });
    const belly = new THREE.MeshStandardMaterial({ color: 0xc2aa88, roughness: 0.92 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.8 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 1.48), fur);
    body.position.y = 1.05;
    body.castShadow = true;
    group.add(body);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 1.18), belly);
    chest.position.y = 0.74;
    group.add(chest);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.34), fur);
    neck.position.set(0, 1.42, 0.62);
    neck.rotation.x = 0.35;
    neck.castShadow = true;
    group.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.48), fur);
    head.position.set(0, 1.68, 0.86);
    head.castShadow = true;
    group.add(head);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.12), dark);
    nose.position.set(0, 1.64, 1.1);
    group.add(nose);

    for (const side of [-1, 1]) {
      const a1 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.032, 0.48, 5), belly);
      a1.position.set(side * 0.16, 1.98, 0.74);
      a1.rotation.z = -side * 0.35;
      group.add(a1);
    }

    const legGeo = new THREE.BoxGeometry(0.14, 0.88, 0.16);
    legGeo.translate(0, -0.44, 0);
    for (const [lx, ly, lz] of [
      [-0.22, 0.88, 0.5],
      [0.22, 0.88, 0.5],
      [-0.22, 0.88, -0.5],
      [0.22, 0.88, -0.5],
    ]) {
      const leg = new THREE.Mesh(legGeo, fur);
      leg.position.set(lx, ly, lz);
      leg.castShadow = true;
      legs.push(leg);
      group.add(leg);
    }

    return {
      id, kind, group, legs, x, y, z, rotY: Math.random() * Math.PI * 2,
      hp: 3, maxHp: 3, alive: true, state: 'wander', stateTimer: 2 + Math.random() * 4,
      targetAngle: Math.random() * Math.PI * 2, speed: 1.8, hitFlash: 0,
    };
  }

  const fur = new THREE.MeshStandardMaterial({ color: 0x9b8e7e, roughness: 0.94 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.28, 0.44), fur);
  body.position.y = 0.2;
  body.castShadow = true;
  group.add(body);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.24), fur);
  head.position.set(0, 0.34, 0.22);
  group.add(head);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.08), fur);
    ear.position.set(side * 0.06, 0.52, 0.18);
    group.add(ear);
  }
  return {
    id, kind, group, legs, x, y, z, rotY: Math.random() * Math.PI * 2,
    hp: 1, maxHp: 1, alive: true, state: 'wander', stateTimer: 1.5 + Math.random() * 3,
    targetAngle: Math.random() * Math.PI * 2, speed: 2.2, hitFlash: 0,
  };
}

export function isNearLandmark(x: number, z: number, pad = 5): boolean {
  if (Math.hypot(x - SPAWN_POS.x, z - SPAWN_POS.z) < pad + 1) return true;
  if (Math.hypot(x - CAMP_POS.x, z - CAMP_POS.z) < pad + 1.5) return true;
  if (Math.hypot(x - CABIN_POS.x, z - CABIN_POS.z) < pad + 2) return true;
  return false;
}

export function generateForest(
  scene: THREE.Scene,
  tex: TextureLibrary,
  assets: LoadedAssets | null,
  grassDensity: number
): { trees: TreeEntity[]; rockColliders: RockCollider[]; grassMesh: THREE.InstancedMesh } {
  const rng = createRng(20261225);
  const trees: TreeEntity[] = [];
  const rockColliders: RockCollider[] = [];

  // Playable forest trees with real biodiversity (fir, pine, deadwood, sapling)
  let treeId = 0;
  for (let attempt = 0; attempt < 460 && trees.length < 76; attempt++) {
    const angle = rng() * Math.PI * 2;
    const dist = 5.5 + Math.sqrt(rng()) * (PLAYABLE_RADIUS - 4.5);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (isInsideLake(x, z)) continue;
    if (isNearLandmark(x, z, 5.2)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 3.6)) continue;

    const rPick = rng();
    const variant = rPick < 0.48 ? 'fir' : rPick < 0.78 ? 'pine' : rPick < 0.9 ? 'sapling' : 'dead';
    const scale = 0.88 + rng() * 0.48;
    const group = createRealisticTree(tex, assets, scale, attempt * 97 + 13, variant);
    const y = getTerrainHeight(x, z);
    group.position.set(x, y - 0.14, z);
    group.rotation.y = rng() * Math.PI * 2;
    scene.add(group);

    trees.push({
      id: treeId++,
      group,
      x,
      y,
      z,
      radius: 0.42 * scale,
      hp: variant === 'sapling' ? 2 : 4,
      maxHp: variant === 'sapling' ? 2 : 4,
      falling: false,
      fallProgress: 0,
      fallDir: rng() * Math.PI * 2,
      chopped: false,
      shakeTimer: 0,
    });
  }

  // Dense outer border pines
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2 + (rng() - 0.5) * 0.08;
    const d = PLAYABLE_RADIUS + 2.5 + rng() * 7;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const group = createRealisticTree(tex, assets, 1.18 + rng() * 0.45, 9000 + i * 31, i % 2 === 0 ? 'fir' : 'pine');
    group.position.set(x, getTerrainHeight(x, z) - 0.2, z);
    group.rotation.y = rng() * Math.PI * 2;
    scene.add(group);
  }

  // Real Poly Haven mossy boulders (rock_moss_set_01)
  const rockTemplates: THREE.Object3D[] = [];
  if (assets?.models.rockMoss) {
    assets.models.rockMoss.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) rockTemplates.push(o);
    });
  }

  for (let i = 0; i < 24; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = 6 + rng() * (PLAYABLE_RADIUS - 3.5);
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    if (isNearLandmark(x, z, 4.5)) continue;
    const y = getTerrainHeight(x, z);
    if (rockTemplates.length > 0) {
      const src = rockTemplates[i % rockTemplates.length].clone();
      const sc = 0.85 + rng() * 1.4;
      src.scale.setScalar(sc);
      src.position.set(x, y + 0.08, z);
      src.rotation.y = rng() * Math.PI * 2;
      src.castShadow = true;
      src.receiveShadow = true;
      scene.add(src);
      if (!isInsideLake(x, z)) rockColliders.push({ x, z, radius: 0.9 * sc });
    }
  }

  // Real Poly Haven tree stumps (tree_stump_01)
  if (assets?.models.stump) {
    for (let i = 0; i < 8; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = 8 + rng() * (PLAYABLE_RADIUS - 10);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (isInsideLake(x, z) || isNearLandmark(x, z, 4.5)) continue;
      const st = assets.models.stump.clone();
      const sc = 0.95 + rng() * 0.5;
      st.scale.setScalar(sc);
      st.position.set(x, getTerrainHeight(x, z) - 0.05, z);
      st.rotation.y = rng() * Math.PI * 2;
      scene.add(st);
    }
  }

  // Real Poly Haven ferns (fern_02)
  if (assets?.models.fern) {
    const fernCount = Math.floor(42 * grassDensity);
    for (let i = 0; i < fernCount; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = 3 + Math.sqrt(rng()) * (PLAYABLE_RADIUS - 3);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (isInsideLake(x, z)) continue;
      const fn = assets.models.fern.clone();
      const sc = 0.75 + rng() * 0.85;
      fn.scale.setScalar(sc);
      fn.position.set(x, getTerrainHeight(x, z) - 0.03, z);
      fn.rotation.y = rng() * Math.PI * 2;
      scene.add(fn);
    }
  }

  // Instanced grass blades for lush ground cover
  const grassCount = Math.floor(900 * grassDensity);
  const tuftGeo = new THREE.PlaneGeometry(0.42, 0.52);
  tuftGeo.translate(0, 0.24, 0);
  const tuftMat = new THREE.MeshStandardMaterial({
    color: 0x4b6e35,
    roughness: 0.95,
    side: THREE.DoubleSide,
  });
  const grassMesh = new THREE.InstancedMesh(tuftGeo, tuftMat, Math.max(1, grassCount));
  grassMesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let placed = 0;
  for (let attempt = 0; attempt < grassCount * 3 && placed < grassCount; attempt++) {
    const a = rng() * Math.PI * 2;
    const d = 1.5 + Math.sqrt(rng()) * (PLAYABLE_RADIUS - 2);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (isInsideLake(x, z)) continue;
    const y = getTerrainHeight(x, z);
    const sc = 0.65 + rng() * 0.85;
    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set((rng() - 0.5) * 0.22, rng() * Math.PI * 2, (rng() - 0.5) * 0.22);
    dummy.scale.set(sc, sc * (0.7 + rng() * 0.8), sc);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(placed, dummy.matrix);
    color.setHSL(0.24 + (rng() - 0.5) * 0.06, 0.34, 0.26 + rng() * 0.14);
    grassMesh.setColorAt(placed, color);
    placed++;
  }
  grassMesh.count = placed;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  scene.add(grassMesh);

  return { trees, rockColliders, grassMesh };
}
