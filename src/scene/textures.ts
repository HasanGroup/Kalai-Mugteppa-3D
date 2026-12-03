import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 8
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function pseudoNoise(x: number, y: number, seed = 13): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Smooth warm sandy-beige brick/stucco facade matching Mug-Tepa photographs.
 */
export function createBrickPbrTextures(maxAniso: number, repeatX = 4, repeatY = 2): PbrTextureSet {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  cCtx.fillStyle = '#cfaf8c';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e4e4e4';
  rCtx.fillRect(0, 0, size, size);

  const rows = 20;
  const cols = 10;
  const rowH = size / rows;
  const colW = size / cols;
  const mortar = 1.6;

  for (let row = 0; row < rows; row++) {
    const offset = (row % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const bx = col * colW + offset;
      const by = row * rowH;
      const n = pseudoNoise(col + 10, row + 10, 41);

      const r = Math.round(218 + (n - 0.5) * 14);
      const g = Math.round(189 + (n - 0.5) * 12);
      const b = Math.round(154 + (n - 0.5) * 10);

      cCtx.fillStyle = `rgb(${r},${g},${b})`;
      cCtx.fillRect(bx + mortar, by + mortar, colW - mortar * 2, rowH - mortar * 2);

      const bh = Math.round(165 + n * 35);
      bCtx.fillStyle = `rgb(${bh},${bh},${bh})`;
      bCtx.fillRect(bx + mortar, by + mortar, colW - mortar * 2, rowH - mortar * 2);

      const rh = Math.round(210 + n * 24);
      rCtx.fillStyle = `rgb(${rh},${rh},${rh})`;
      rCtx.fillRect(bx + mortar, by + mortar, colW - mortar * 2, rowH - mortar * 2);
    }
  }

  for (let i = 0; i < 3200; i++) {
    const gx = pseudoNoise(i, 1, 7) * size;
    const gy = pseudoNoise(1, i, 19) * size;
    cCtx.fillStyle = i % 2 === 0 ? 'rgba(130, 102, 72, 0.06)' : 'rgba(245, 230, 210, 0.06)';
    cCtx.fillRect(gx, gy, 2, 2);
  }

  return {
    map: configureTexture(colorCanvas, true, repeatX, repeatY, maxAniso),
    bumpMap: configureTexture(bumpCanvas, false, repeatX, repeatY, maxAniso),
    roughnessMap: configureTexture(roughCanvas, false, repeatX, repeatY, maxAniso),
  };
}

/**
 * Metallic gold ribbed dome texture for Peshtak dome, guldastas, and finials.
 */
export function createGoldDomeTextures(maxAniso: number): PbrTextureSet {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#c9952c';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);

  const ribs = 24;
  const ribW = size / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;
    const grad = cCtx.createLinearGradient(x, 0, x + ribW, 0);
    grad.addColorStop(0, '#966b18');
    grad.addColorStop(0.5, '#f0c458');
    grad.addColorStop(1, '#966b18');
    cCtx.fillStyle = grad;
    cCtx.fillRect(x, 0, ribW, size);

    const bGrad = bCtx.createLinearGradient(x, 0, x + ribW, 0);
    bGrad.addColorStop(0, '#404040');
    bGrad.addColorStop(0.5, '#f0f0f0');
    bGrad.addColorStop(1, '#404040');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(x, 0, ribW, size);
  }

  cCtx.strokeStyle = 'rgba(92, 62, 12, 0.25)';
  cCtx.lineWidth = 1.5;
  for (let y = 0; y < size; y += 18) {
    cCtx.beginPath();
    cCtx.moveTo(0, y);
    cCtx.lineTo(size, y);
    cCtx.stroke();
  }

  return {
    map: configureTexture(colorCanvas, true, 1, 1, maxAniso),
    bumpMap: configureTexture(bumpCanvas, false, 1, 1, maxAniso),
  };
}

/**
 * Multi-pane arched classical glass window texture with crisp white mullions & subtle sky reflection.
 */
export function createArchedWindowTextures(maxAniso: number): PbrTextureSet {
  const w = 256;
  const h = 384;
  const colorCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = roughCanvas.width = w;
  colorCanvas.height = roughCanvas.height = h;

  const ctx = colorCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  // Reflective pale blue-slate window glass gradient
  const glassGrad = ctx.createLinearGradient(0, 0, w, h);
  glassGrad.addColorStop(0, '#789bb5');
  glassGrad.addColorStop(0.45, '#597a94');
  glassGrad.addColorStop(1, '#3b5368');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle diagonal reflection glint
  ctx.fillStyle = 'rgba(235, 246, 255, 0.16)';
  ctx.beginPath();
  ctx.moveTo(w * 0.1, 0);
  ctx.lineTo(w * 0.48, 0);
  ctx.lineTo(w * 0.22, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  rCtx.fillStyle = '#303030'; // Glossy glass
  rCtx.fillRect(0, 0, w, h);

  // Crisp white mullions (vertical & horizontal panes)
  ctx.strokeStyle = '#f2efe8';
  rCtx.strokeStyle = '#c8c8c8';
  ctx.lineWidth = 10;
  rCtx.lineWidth = 10;

  // Vertical mullions (3 columns)
  for (const vx of [w * 0.34, w * 0.66]) {
    ctx.beginPath();
    ctx.moveTo(vx, 0);
    ctx.lineTo(vx, h);
    ctx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(vx, 0);
    rCtx.lineTo(vx, h);
    rCtx.stroke();
  }

  // Horizontal transoms (4 rows)
  for (const hy of [h * 0.28, h * 0.52, h * 0.76]) {
    ctx.beginPath();
    ctx.moveTo(0, hy);
    ctx.lineTo(w, hy);
    ctx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(0, hy);
    rCtx.lineTo(w, hy);
    rCtx.stroke();
  }

  // Outer white frame border
  ctx.lineWidth = 16;
  ctx.strokeRect(0, 0, w, h);

  return {
    map: configureTexture(colorCanvas, true, 1, 1, maxAniso),
    roughnessMap: configureTexture(roughCanvas, false, 1, 1, maxAniso),
  };
}

/**
 * Geometric Tajik circular marble/granite mosaic texture for the amphitheater central arena floor (Photo 2/interior).
 */
export function createArenaMosaicTextures(maxAniso: number): PbrTextureSet {
  const size = 1024;
  const canvas = document.createElement('canvas');
  const bump = document.createElement('canvas');
  canvas.width = bump.width = size;
  canvas.height = bump.height = size;

  const ctx = canvas.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.fillStyle = '#dad4c8';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#c0c0c0';
  bCtx.fillRect(0, 0, size, size);

  // Subtle grey granite quadrant wedges visible in interior amphitheater photo
  for (let q = 0; q < 8; q++) {
    const a0 = (q * Math.PI) / 4;
    const a1 = ((q + 1) * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, size * 0.48, a0, a1);
    ctx.closePath();
    ctx.fillStyle = q % 2 === 0 ? '#cfc9be' : '#bcb7ad';
    ctx.fill();
  }

  // Outer perimeter ring & terracotta border accent
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.47, 0, Math.PI * 2);
  ctx.strokeStyle = '#9c5a49';
  ctx.lineWidth = 18;
  ctx.stroke();

  // Inner concentric marble rings
  for (const [rad, col, lw] of [
    [size * 0.34, '#e4dfd4', 10],
    [size * 0.22, '#999690', 12],
    [size * 0.14, '#c7a47e', 8],
  ] as Array<[number, string, number]>) {
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.stroke();

    bCtx.beginPath();
    bCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    bCtx.strokeStyle = '#606060';
    bCtx.lineWidth = lw;
    bCtx.stroke();
  }

  // Center 8-pointed Tajik geometric star medallion
  ctx.save();
  ctx.translate(cx, cy);
  for (let rot = 0; rot < 2; rot++) {
    ctx.save();
    ctx.rotate((rot * Math.PI) / 4);
    ctx.fillStyle = rot === 0 ? '#a87158' : '#737980';
    ctx.fillRect(-size * 0.08, -size * 0.08, size * 0.16, size * 0.16);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.045, 0, Math.PI * 2);
  ctx.fillStyle = '#e8e2d7';
  ctx.fill();
  ctx.restore();

  return {
    map: configureTexture(canvas, true, 1, 1, maxAniso),
    bumpMap: configureTexture(bump, false, 1, 1, maxAniso),
  };
}

/**
 * Terracotta-rose & cream carved Tajik girikh ornamental backdrop texture for the North Stage proscenium.
 */
export function createStagePanelTextures(maxAniso: number, repeatX = 2, repeatY = 2): PbrTextureSet {
  const size = 512;
  const canvas = document.createElement('canvas');
  const bump = document.createElement('canvas');
  canvas.width = bump.width = size;
  canvas.height = bump.height = size;

  const ctx = canvas.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;

  ctx.fillStyle = '#b45c66';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const cells = 4;
  const step = size / cells;
  for (let gy = 0; gy < cells; gy++) {
    for (let gx = 0; gx < cells; gx++) {
      const cx = (gx + 0.5) * step;
      const cy = (gy + 0.5) * step;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = '#efe7da';
      ctx.lineWidth = 3;
      for (let r = 0; r < 2; r++) {
        ctx.save();
        ctx.rotate((r * Math.PI) / 4);
        ctx.strokeRect(-step * 0.3, -step * 0.3, step * 0.6, step * 0.6);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, step * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = '#d8b07a';
      ctx.fill();
      ctx.restore();

      bCtx.strokeStyle = '#dadada';
      bCtx.lineWidth = 3;
      bCtx.strokeRect(gx * step + 6, gy * step + 6, step - 12, step - 12);
    }
  }

  return {
    map: configureTexture(canvas, true, repeatX, repeatY, maxAniso),
    bumpMap: configureTexture(bump, false, repeatX, repeatY, maxAniso),
  };
}

/**
 * Large-scale concentric radial granite stone pattern in muted grey, terracotta red, and beige (Photos 1 & 3).
 */
export function createRadialPlazaTextures(maxAniso: number, repeatX = 1, repeatY = 1): PbrTextureSet {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#aba59b';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#a8a8a8';
  bCtx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const hubs = [
    [cx, cy],
    [0, 0],
    [size, 0],
    [0, size],
    [size, size],
  ];

  const bands = [
    { r: size * 0.46, color: '#9c9891', spokes: 28 },
    { r: size * 0.37, color: '#a87c6f', spokes: 24 },
    { r: size * 0.27, color: '#c4bcb0', spokes: 18 },
    { r: size * 0.17, color: '#8f8b84', spokes: 14 },
    { r: size * 0.09, color: '#d0c7b8', spokes: 8 },
  ];

  for (const [hx, hy] of hubs) {
    for (const band of bands) {
      cCtx.beginPath();
      cCtx.arc(hx, hy, band.r, 0, Math.PI * 2);
      cCtx.fillStyle = band.color;
      cCtx.fill();
      cCtx.strokeStyle = 'rgba(224, 217, 205, 0.55)';
      cCtx.lineWidth = 3;
      cCtx.stroke();

      bCtx.beginPath();
      bCtx.arc(hx, hy, band.r, 0, Math.PI * 2);
      bCtx.strokeStyle = '#555555';
      bCtx.lineWidth = 4;
      bCtx.stroke();

      cCtx.strokeStyle = 'rgba(72, 66, 60, 0.22)';
      cCtx.lineWidth = 2;
      for (let s = 0; s < band.spokes; s++) {
        const a = (s / band.spokes) * Math.PI * 2;
        cCtx.beginPath();
        cCtx.moveTo(hx + Math.cos(a) * (band.r * 0.65), hy + Math.sin(a) * (band.r * 0.65));
        cCtx.lineTo(hx + Math.cos(a) * band.r, hy + Math.sin(a) * band.r);
        cCtx.stroke();
      }
    }
  }

  for (let i = 0; i < 12000; i++) {
    const sx = pseudoNoise(i, 3, 17) * size;
    const sy = pseudoNoise(7, i, 29) * size;
    cCtx.fillStyle = i % 3 === 0 ? 'rgba(55,50,48,0.09)' : 'rgba(235,230,220,0.08)';
    cCtx.fillRect(sx, sy, 2.5, 2.5);
  }

  return {
    map: configureTexture(colorCanvas, true, repeatX, repeatY, maxAniso),
    bumpMap: configureTexture(bumpCanvas, false, repeatX, repeatY, maxAniso),
  };
}

/**
 * Geometric cream/terracotta/slate-grey tile grid for the axial promenade.
 */
export function createCheckeredPromenadeTextures(maxAniso: number, repeatX = 2, repeatY = 8): PbrTextureSet {
  const size = 256;
  const canvas = document.createElement('canvas');
  const bump = document.createElement('canvas');
  canvas.width = bump.width = size;
  canvas.height = bump.height = size;

  const ctx = canvas.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;

  ctx.fillStyle = '#ddd6ca';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#c8c8c8';
  bCtx.fillRect(0, 0, size, size);

  const step = size / 4;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const px = x * step;
      const py = y * step;
      ctx.strokeStyle = '#6c7278';
      ctx.lineWidth = 4;
      ctx.strokeRect(px + 2, py + 2, step - 4, step - 4);

      ctx.fillStyle = (x + y) % 2 === 0 ? '#cba782' : '#baa38c';
      ctx.fillRect(px + 11, py + 11, step - 22, step - 22);

      ctx.fillStyle = '#e5ded2';
      ctx.fillRect(px + 20, py + 20, step - 40, step - 40);

      bCtx.strokeStyle = '#656565';
      bCtx.lineWidth = 3;
      bCtx.strokeRect(px + 2, py + 2, step - 4, step - 4);
    }
  }

  return {
    map: configureTexture(canvas, true, repeatX, repeatY, maxAniso),
    bumpMap: configureTexture(bump, false, repeatX, repeatY, maxAniso),
  };
}

/**
 * Weathered grey-taupe stone paver texture for steps and upper esplanades.
 */
export function createStonePaverTextures(maxAniso: number, repeatX = 8, repeatY = 8): PbrTextureSet {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  cCtx.fillStyle = '#8b8780';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#5a5a5a';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dadada';
  rCtx.fillRect(0, 0, size, size);

  const grid = 8;
  const step = size / grid;
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const n = pseudoNoise(x + 5, y + 5, 53);
      const tone = 160 + Math.round((n - 0.5) * 18);
      cCtx.fillStyle = `rgb(${tone + 4},${tone + 2},${tone - 2})`;
      cCtx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);

      bCtx.fillStyle = `rgb(${190 + Math.round(n * 30)},${190 + Math.round(n * 30)},${190 + Math.round(n * 30)})`;
      bCtx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);

      const rv = Math.round(180 + n * 35);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
    }
  }

  for (let i = 0; i < 3600; i++) {
    const sx = pseudoNoise(i, 3, 11) * size;
    const sy = pseudoNoise(7, i, 23) * size;
    cCtx.fillStyle = i % 3 === 0 ? 'rgba(40,40,40,0.12)' : 'rgba(230,225,215,0.1)';
    cCtx.fillRect(sx, sy, 1.5, 1.5);
  }

  return {
    map: configureTexture(colorCanvas, true, repeatX, repeatY, maxAniso),
    bumpMap: configureTexture(bumpCanvas, false, repeatX, repeatY, maxAniso),
    roughnessMap: configureTexture(roughCanvas, false, repeatX, repeatY, maxAniso),
  };
}

/**
 * Dark realistic asphalt road texture.
 */
export function createAsphaltTextures(maxAniso: number, repeatX = 4, repeatY = 20): PbrTextureSet {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#404348';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6500; i++) {
    const x = pseudoNoise(i, 1, 77) * size;
    const y = pseudoNoise(2, i, 33) * size;
    const v = 52 + Math.round(pseudoNoise(i, i, 12) * 30);
    cCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    cCtx.fillRect(x, y, 2, 2);

    const bv = 100 + Math.round(pseudoNoise(i, 5, 91) * 70);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  return {
    map: configureTexture(colorCanvas, true, repeatX, repeatY, maxAniso),
    bumpMap: configureTexture(bumpCanvas, false, repeatX, repeatY, maxAniso),
  };
}

/**
 * Natural dry Central Asian grass & earthen micro-detail texture for terrain slopes.
 */
export function createEarthDetailTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dbd6c8';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6000; i++) {
    const x = pseudoNoise(i, 4, 19) * size;
    const y = pseudoNoise(9, i, 41) * size;
    const shade = 185 + Math.round((pseudoNoise(i, i, 7) - 0.5) * 60);
    ctx.fillStyle = `rgb(${shade},${shade - 2},${shade - 10})`;
    ctx.fillRect(x, y, 2.5, 2.5);
  }

  return configureTexture(canvas, true, 36, 36, maxAniso);
}

/**
 * Carved dark walnut double gate texture.
 */
export function createCarvedWalnutTextures(maxAniso: number): PbrTextureSet {
  const w = 512;
  const h = 512;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = w;
  colorCanvas.height = bumpCanvas.height = h;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#482716';
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  for (let i = 0; i < 180; i++) {
    const x = (i / 180) * w;
    const alpha = 0.06 + pseudoNoise(i, 2, 31) * 0.1;
    cCtx.fillStyle = i % 2 === 0 ? `rgba(25, 12, 5, ${alpha})` : `rgba(98, 56, 30, ${alpha})`;
    cCtx.fillRect(x, 0, 2.5, h);
  }

  const panels = [
    { x: 24, y: 24, pw: 204, ph: 110 },
    { x: 24, y: 152, pw: 204, ph: 210 },
    { x: 24, y: 380, pw: 204, ph: 108 },
    { x: 284, y: 24, pw: 204, ph: 110 },
    { x: 284, y: 152, pw: 204, ph: 210 },
    { x: 284, y: 380, pw: 204, ph: 108 },
  ];

  for (const p of panels) {
    cCtx.strokeStyle = '#6b3e22';
    cCtx.lineWidth = 6;
    cCtx.strokeRect(p.x, p.y, p.pw, p.ph);
    cCtx.fillStyle = '#361c0f';
    cCtx.fillRect(p.x + 8, p.y + 8, p.pw - 16, p.ph - 16);

    bCtx.strokeStyle = '#dcdcdc';
    bCtx.lineWidth = 6;
    bCtx.strokeRect(p.x, p.y, p.pw, p.ph);
  }

  cCtx.fillStyle = '#180c06';
  cCtx.fillRect(w / 2 - 4, 0, 8, h);

  return {
    map: configureTexture(colorCanvas, true, 1, 1, maxAniso),
    bumpMap: configureTexture(bumpCanvas, false, 1, 1, maxAniso),
  };
}

/**
 * Warm travertine/limestone texture for the amphitheater tiers, columns, and facades.
 */
export function createTravertineTextures(maxAniso: number, repeatX = 8, repeatY = 4): PbrTextureSet {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#d9d1c2';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#b8b8b8';
  bCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 4; x++) {
      const n = pseudoNoise(x, y, 71);
      const tone = 212 + Math.round((n - 0.5) * 14);
      cCtx.fillStyle = `rgb(${tone + 4},${tone},${tone - 9})`;
      cCtx.fillRect(x * 64 + 1, y * 32 + 1, 62, 30);
      bCtx.fillStyle = '#dadada';
      bCtx.fillRect(x * 64 + 1, y * 32 + 1, 62, 30);
    }
  }

  return {
    map: configureTexture(colorCanvas, true, repeatX, repeatY, maxAniso),
    bumpMap: configureTexture(bumpCanvas, false, repeatX, repeatY, maxAniso),
  };
}
