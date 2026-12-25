import { CABIN_POS, CAMP_POS, LAKE_CENTER, LAKE_RADIUS, PLAYABLE_RADIUS, SPAWN_POS, WATERFALL_POS, WATER_LEVEL } from './constants';

export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

export function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fz = smoothstep(z - iz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise2D(x * freq, z * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return value / norm;
}

export function ridged2D(x: number, z: number, octaves = 3): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(noise2D(x * freq, z * freq) * 2 - 1);
    value += amp * n * n;
    norm += amp;
    amp *= 0.5;
    freq *= 2.1;
  }
  return value / norm;
}

export function lakeFactor(x: number, z: number): number {
  const dx = (x - LAKE_CENTER.x) / LAKE_RADIUS.x;
  const dz = (z - LAKE_CENTER.z) / LAKE_RADIUS.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const warp = (fbm2D(x * 0.08 + 11.2, z * 0.08 - 4.7, 2) - 0.5) * 0.22;
  return d + warp;
}

export function isInsideLake(x: number, z: number): boolean {
  return lakeFactor(x, z) < 0.96;
}

export function getTerrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const rolling = (fbm2D(x * 0.045 + 3.1, z * 0.045 + 7.4, 4) - 0.45) * 5.2;
  const detail = (fbm2D(x * 0.16, z * 0.16, 2) - 0.5) * 0.65;
  let h = rolling + detail + 0.8;

  // Surrounding mountain rim so the compact map feels enclosed & natural
  const rimStart = PLAYABLE_RADIUS - 3;
  if (r > rimStart) {
    const t = Math.min(1, (r - rimStart) / 14);
    h += t * t * 13.5 + ridged2D(x * 0.06, z * 0.06, 3) * t * 7.5;
  }

  // Waterfall cliff in the northwest corner
  const wfDist = Math.hypot(x - WATERFALL_POS.x, z - WATERFALL_POS.z);
  if (wfDist < 14) {
    const wt = Math.max(0, 1 - wfDist / 14);
    const backBias = Math.max(0, Math.min(1, (-x - z - 36) / 12));
    h += wt * wt * (4.5 + backBias * 8.5);
  }

  // Carve the cozy lake basin
  const lf = lakeFactor(x, z);
  if (lf < 1.35) {
    const t = Math.max(0, Math.min(1, (lf - 0.35) / 1.0));
    const smooth = t * t * (3 - 2 * t);
    const bed = WATER_LEVEL - 1.95 + fbm2D(x * 0.2, z * 0.2, 2) * 0.35;
    h = bed * (1 - smooth) + h * smooth;
  }

  // Flatten slightly around spawn, camp, and cabin
  const flatSpots = [
    { x: SPAWN_POS.x, z: SPAWN_POS.z, r: 7, target: 1.1 },
    { x: CAMP_POS.x, z: CAMP_POS.z, r: 7.5, target: 1.05 },
    { x: CABIN_POS.x, z: CABIN_POS.z, r: 7.5, target: 1.85 },
  ];
  for (const s of flatSpots) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < s.r) {
      const f = Math.max(0, 1 - d / s.r);
      const sm = f * f * (3 - 2 * f);
      h = h * (1 - sm * 0.85) + s.target * (sm * 0.85);
    }
  }

  return h;
}

export function getTerrainNormal(x: number, z: number): [number, number, number] {
  const e = 0.35;
  const hL = getTerrainHeight(x - e, z);
  const hR = getTerrainHeight(x + e, z);
  const hD = getTerrainHeight(x, z - e);
  const hU = getTerrainHeight(x, z + e);
  const nx = hL - hR;
  const ny = 2 * e;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

export function getTerrainSlope(x: number, z: number): number {
  const [, ny] = getTerrainNormal(x, z);
  return 1 - Math.max(0, Math.min(1, ny));
}

export function getZoneLabel(x: number, z: number): string {
  if (Math.hypot(x - CABIN_POS.x, z - CABIN_POS.z) < 9.5) return 'الكوخ المهجور';
  if (Math.hypot(x - CAMP_POS.x, z - CAMP_POS.z) < 9) return 'المخيم القديم';
  if (Math.hypot(x - WATERFALL_POS.x, z - WATERFALL_POS.z) < 12) return 'شلال الوادي';
  if (Math.hypot(x - SPAWN_POS.x, z - SPAWN_POS.z) < 8) return 'ساحة البداية';
  if (lakeFactor(x, z) < 1.18) return 'ضفة البحيرة';
  if (Math.hypot(x, z) > PLAYABLE_RADIUS - 8) return 'السلسلة الجبلية';
  if (z < -10) return 'غابة الصنوبر الشمالية';
  return 'الغابة العميقة';
}
