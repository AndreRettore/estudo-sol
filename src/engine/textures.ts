import * as THREE from 'three';

function createCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context');
  }
  return { canvas, ctx };
}

export function makeBuildingFacadeTex(
  baseHex: string,
  winHex: string,
  cols: number,
  rows: number,
  balcony?: boolean | string | null
): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(256, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle plaster grain (deterministic LCG to avoid flicker)
  let seed = 42;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(rnd() * 256, rnd() * 512, 6, 4);
  }

  if (typeof balcony === 'string' && balcony.length > 0) {
    ctx.fillStyle = balcony;
    ctx.fillRect(0, 0, 56, 512);
  }

  const cellW = canvas.width / cols;
  const cellH = canvas.height / rows;
  const hasBalcony = balcony === true;

  for (let r = 0; r < rows; r++) {
    // Horizontal floor band
    ctx.fillStyle = 'rgba(0,0,0,0.07)';
    ctx.fillRect(0, r * cellH, canvas.width, 3);

    for (let col = 0; col < cols; col++) {
      const x = col * cellW + cellW * 0.18;
      const y = r * cellH + cellH * 0.24;
      const w = cellW * 0.64;
      const h = cellH * 0.48;

      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x - 2, y - 2, w + 4, h + 4);

      ctx.fillStyle = winHex;
      ctx.fillRect(x, y, w, h);

      // Glass reflection streak
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x + 2, y + 2, w * 0.35, h - 4);

      // Sill or balcony parapet
      if (hasBalcony) {
        ctx.fillStyle = 'rgba(240,244,248,0.45)';
        ctx.fillRect(x - 4, y + h - 4, w + 8, 8);
        ctx.fillStyle = 'rgba(15,23,42,0.28)';
        ctx.fillRect(x - 4, y + h + 4, w + 8, 3);
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(x - 2, y + h, w + 4, 3);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function makeSolarPanelTex(dark = true): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(256, 256);
  ctx.fillStyle = dark ? '#111827' : '#0f1b33';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = dark ? '#334155' : '#3b82f6';
  ctx.lineWidth = dark ? 3 : 2;

  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeWoodFloorTex(): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(512, 512);
  ctx.fillStyle = '#b98d62';
  ctx.fillRect(0, 0, 512, 512);

  let seed = 1337;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const planks = 12;
  const ph = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const shade = ((i % 3) - 1) * 9;
    ctx.fillStyle = `rgb(${182 + shade}, ${138 + shade}, ${96 + shade})`;
    ctx.fillRect(0, i * ph, 512, ph - 1.5);

    ctx.fillStyle = 'rgba(70, 42, 18, 0.25)';
    ctx.fillRect(0, (i + 1) * ph - 1.5, 512, 1.5);

    // Subtle grain
    for (let g = 0; g < 16; g++) {
      ctx.fillStyle = 'rgba(95, 58, 28, 0.08)';
      ctx.fillRect(0, i * ph + rnd() * ph, 512, 1);
    }

    // Plank seam
    const seamX = ((i * 173) % 420) + 40;
    ctx.fillStyle = 'rgba(60, 35, 14, 0.28)';
    ctx.fillRect(seamX, i * ph, 2, ph);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 6);
  return tex;
}

export function makeTileTex(
  bg = '#d8d2c8',
  line = '#bfb7aa',
  cells = 4
): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(256, 256);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = line;
  ctx.lineWidth = 3;

  const step = 256 / Math.max(1, cells);
  for (let i = 0; i <= 256; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

export function makeTennisCourtTex(): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(512, 256);
  ctx.fillStyle = '#475548';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#3b4a42';
  ctx.fillRect(46, 30, 420, 196);

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(46, 30, 420, 196);
  ctx.strokeRect(46, 54, 420, 148);
  ctx.beginPath();
  ctx.moveTo(256, 22);
  ctx.lineTo(256, 234);
  ctx.moveTo(148, 54);
  ctx.lineTo(148, 202);
  ctx.moveTo(364, 54);
  ctx.lineTo(364, 202);
  ctx.moveTo(148, 128);
  ctx.lineTo(364, 128);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeBasketballCourtTex(): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(256, 384);
  ctx.fillStyle = '#3f8a63';
  ctx.fillRect(0, 0, 256, 384);
  ctx.fillStyle = '#b95843';
  ctx.fillRect(28, 32, 200, 320);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 32, 200, 320);
  ctx.beginPath();
  ctx.moveTo(28, 192);
  ctx.lineTo(228, 192);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 192, 28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(94, 32, 68, 70);
  ctx.strokeRect(94, 282, 68, 70);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeColonialTileTex(
  baseA = '#cfa06b',
  baseB = '#b78149',
  groove = '#6d4726'
): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(256, 256);
  ctx.fillStyle = baseA;
  ctx.fillRect(0, 0, 256, 256);

  // Vertical fluted colonial ceramic roof tiles
  const cols = 16;
  const cw = 256 / cols;
  for (let i = 0; i < cols; i++) {
    const x = i * cw;
    const grad = ctx.createLinearGradient(x, 0, x + cw, 0);
    grad.addColorStop(0.0, groove);
    grad.addColorStop(0.22, baseB);
    grad.addColorStop(0.55, baseA);
    grad.addColorStop(0.85, baseB);
    grad.addColorStop(1.0, groove);
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, cw, 256);
  }

  // Horizontal tile overlap rows + subtle weathering variation
  const rows = 10;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    ctx.fillStyle = 'rgba(55, 32, 16, 0.24)';
    ctx.fillRect(0, y, 256, 2.2);

    for (let i = 0; i < cols; i++) {
      const hash = Math.sin(i * 19.3 + r * 43.7) * 43758.5453;
      const v = hash - Math.floor(hash);
      if (v > 0.65) {
        ctx.fillStyle = 'rgba(80, 44, 20, 0.14)';
        ctx.fillRect(i * cw + 1, y + 2, cw - 2, rh - 2);
      } else if (v < 0.22) {
        ctx.fillStyle = 'rgba(255, 236, 205, 0.12)';
        ctx.fillRect(i * cw + 1, y + 2, cw - 2, rh - 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeStoneWallTex(): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(256, 256);
  ctx.fillStyle = '#47423c';
  ctx.fillRect(0, 0, 256, 256);

  const tones = ['#9d8f7d', '#867867', '#b1a390', '#776c60', '#a6957e', '#6f6559'];
  let y = 4;
  let seed = 1;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  while (y < 252) {
    const rowH = 18 + Math.floor(rnd() * 14);
    let x = 3;
    while (x < 252) {
      const w = 22 + Math.floor(rnd() * 26);
      ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
      ctx.beginPath();
      ctx.roundRect(x, y, Math.min(w, 253 - x), Math.min(rowH - 3, 253 - y), 5);
      ctx.fill();
      x += w + 3;
    }
    y += rowH;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 1.2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeFlagstoneTex(
  baseHex = '#cdc5b8',
  groutHex = '#b7ae9f',
  cells = 8
): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(70,62,54,0.22)';
  ctx.lineWidth = 2;

  const step = 256 / Math.max(1, cells);
  for (let row = 0; row < cells; row++) {
    for (let col = 0; col < cells; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? baseHex : groutHex;
      ctx.fillRect(col * step, row * step, step, step);
      ctx.strokeRect(col * step, row * step, step, step);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeSocietyCourtTex(): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(512, 256);
  // Sage-green painted court surface
  ctx.fillStyle = '#83ab81';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle court wear
  const g = ctx.createRadialGradient(256, 128, 15, 256, 128, 220);
  g.addColorStop(0, 'rgba(255,255,255,0.09)');
  g.addColorStop(1, 'rgba(0,0,0,0.07)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
  ctx.lineWidth = 4;
  // Outer boundary
  ctx.strokeRect(18, 16, 476, 224);
  // Halfway line
  ctx.beginPath();
  ctx.moveTo(256, 16);
  ctx.lineTo(256, 240);
  ctx.stroke();
  // Center circle & spot
  ctx.beginPath();
  ctx.arc(256, 128, 28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(256, 128, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes
  ctx.strokeRect(18, 74, 48, 108);
  ctx.strokeRect(446, 74, 48, 108);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeStreetLabelSprite(text: string): THREE.Sprite {
  const { canvas, ctx } = createCanvas(512, 96);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.font = '700 34px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif';
  const tw = Math.min(460, ctx.measureText(text).width + 44);
  const x = (512 - tw) / 2;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.beginPath();
  ctx.roundRect(x, 16, tw, 62, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(24, 4.5, 1);
  sp.renderOrder = 20;
  return sp;
}
