import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(canvas: HTMLCanvasElement, repeatX: number, repeatY: number, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function pseudo(i: number): number {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function createBarkTextures(): PBRTextureSet {
  const size = 256;
  const [cMap, ctx] = makeCanvas(size);
  const [cBump, bCtx] = makeCanvas(size);
  const [cRough, rCtx] = makeCanvas(size);

  ctx.fillStyle = '#4a3525';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const x = pseudo(i) * size;
    const w = 3 + pseudo(i + 1) * 9;
    const shade = 45 + Math.floor(pseudo(i + 2) * 38);
    ctx.fillStyle = `rgb(${shade + 20}, ${shade + 5}, ${Math.max(15, shade - 12)})`;
    ctx.fillRect(x, 0, w, size);

    const bVal = 70 + Math.floor(pseudo(i + 3) * 140);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(x, 0, w, size);
  }

  // Deep vertical bark crevices
  for (let i = 0; i < 90; i++) {
    const x = pseudo(i * 7 + 5) * size;
    const y = pseudo(i * 3 + 9) * size;
    const h = 35 + pseudo(i * 5) * 90;
    const w = 1.5 + pseudo(i * 11) * 3.5;
    ctx.fillStyle = 'rgba(20, 13, 8, 0.72)';
    ctx.fillRect(x, y, w, h);
    bCtx.fillStyle = 'rgb(20, 20, 20)';
    bCtx.fillRect(x, y, w, h);
    rCtx.fillStyle = 'rgb(245, 245, 245)';
    rCtx.fillRect(x, y, w, h);
  }

  // Subtle moss flecks
  for (let i = 0; i < 45; i++) {
    const x = pseudo(i * 17) * size;
    const y = pseudo(i * 23) * size;
    const r = 3 + pseudo(i * 29) * 8;
    ctx.fillStyle = `rgba(68, 88, 44, ${0.18 + pseudo(i) * 0.25})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: configureTexture(cMap, 1.5, 3.5, true),
    bumpMap: configureTexture(cBump, 1.5, 3.5, false),
    roughnessMap: configureTexture(cRough, 1.5, 3.5, false),
  };
}

export function createPlanksTextures(): PBRTextureSet {
  const size = 256;
  const [cMap, ctx] = makeCanvas(size);
  const [cBump, bCtx] = makeCanvas(size);
  const [cRough, rCtx] = makeCanvas(size);

  ctx.fillStyle = '#5c4632';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);

  const planks = 6;
  const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * ph;
    const tone = Math.floor((pseudo(p * 13) - 0.5) * 28);
    ctx.fillStyle = `rgb(${94 + tone}, ${72 + Math.floor(tone * 0.7)}, ${50 + Math.floor(tone * 0.5)})`;
    ctx.fillRect(0, y + 2, size, ph - 3);

    // Wood grain lines
    for (let g = 0; g < 18; g++) {
      const gy = y + 3 + pseudo(p * 50 + g) * (ph - 6);
      ctx.fillStyle = g % 2 === 0 ? 'rgba(38,26,16,0.28)' : 'rgba(135,105,74,0.18)';
      ctx.fillRect(0, gy, size, 1.2);
      bCtx.fillStyle = g % 2 === 0 ? 'rgb(65,65,65)' : 'rgb(145,145,145)';
      bCtx.fillRect(0, gy, size, 1.2);
    }

    // Gap between planks
    ctx.fillStyle = '#1e160e';
    ctx.fillRect(0, y, size, 2.5);
    bCtx.fillStyle = '#101010';
    bCtx.fillRect(0, y, size, 2.5);
    rCtx.fillStyle = '#ffffff';
    rCtx.fillRect(0, y, size, 2.5);
  }

  return {
    map: configureTexture(cMap, 2, 2, true),
    bumpMap: configureTexture(cBump, 2, 2, false),
    roughnessMap: configureTexture(cRough, 2, 2, false),
  };
}

export function createRockTextures(): PBRTextureSet {
  const size = 256;
  const [cMap, ctx] = makeCanvas(size);
  const [cBump, bCtx] = makeCanvas(size);
  const [cRough, rCtx] = makeCanvas(size);

  ctx.fillStyle = '#626661';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = pseudo(i * 3) * size;
    const y = pseudo(i * 7) * size;
    const r = 4 + pseudo(i * 11) * 18;
    const v = 72 + Math.floor(pseudo(i * 13) * 58);
    ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v - 2}, 0.36)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = 50 + Math.floor(pseudo(i * 19) * 150);
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Cracks
  ctx.strokeStyle = 'rgba(28, 30, 28, 0.55)';
  bCtx.strokeStyle = 'rgb(20, 20, 20)';
  for (let i = 0; i < 24; i++) {
    const x = pseudo(i * 31) * size;
    const y = pseudo(i * 37) * size;
    ctx.lineWidth = 1 + pseudo(i) * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (pseudo(i + 1) - 0.5) * 60, y + (pseudo(i + 2) - 0.5) * 60);
    ctx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + (pseudo(i + 1) - 0.5) * 60, y + (pseudo(i + 2) - 0.5) * 60);
    bCtx.stroke();
  }

  return {
    map: configureTexture(cMap, 2, 2, true),
    bumpMap: configureTexture(cBump, 2, 2, false),
    roughnessMap: configureTexture(cRough, 2, 2, false),
  };
}

export function createTerrainDetailTexture(): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size);
  ctx.fillStyle = '#d4d4c8';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 900; i++) {
    const x = pseudo(i * 5) * size;
    const y = pseudo(i * 11) * size;
    const r = 1 + pseudo(i * 17) * 4.5;
    const v = 165 + Math.floor(pseudo(i * 19) * 75);
    ctx.fillStyle = `rgba(${v}, ${v}, ${v - 8}, 0.25)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return configureTexture(c, 18, 18, true);
}

export function createPineNeedleTexture(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size);
  ctx.clearRect(0, 0, size, size);

  // Branch stem
  ctx.strokeStyle = '#3c2c1e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size);
  ctx.lineTo(size * 0.5, 8);
  ctx.stroke();

  // Needles radiating
  for (let i = 0; i < 70; i++) {
    const t = i / 70;
    const y = size * (0.95 - t * 0.85);
    const spread = (1 - t * 0.72) * 48;
    const side = i % 2 === 0 ? 1 : -1;
    const g = 75 + Math.floor(pseudo(i * 7) * 48);
    const r = 34 + Math.floor(pseudo(i * 3) * 26);
    const b = 26 + Math.floor(pseudo(i * 5) * 18);
    ctx.strokeStyle = `rgb(${r},${g},${b})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(size * 0.5, y);
    ctx.lineTo(size * 0.5 + side * (spread + pseudo(i) * 10), y - 10 - pseudo(i + 2) * 12);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLeafDiscTexture(): THREE.CanvasTexture {
  const size = 64;
  const [c, ctx] = makeCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.5, 'rgba(235,245,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

export interface TextureLibrary {
  bark: PBRTextureSet;
  planks: PBRTextureSet;
  rock: PBRTextureSet;
  terrainDetail: THREE.CanvasTexture;
  pineNeedle: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
}

export function createTextureLibrary(): TextureLibrary {
  return {
    bark: createBarkTextures(),
    planks: createPlanksTextures(),
    rock: createRockTextures(),
    terrainDetail: createTerrainDetailTexture(),
    pineNeedle: createPineNeedleTexture(),
    softGlow: createLeafDiscTexture(),
  };
}
