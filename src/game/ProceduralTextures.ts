import * as THREE from 'three';

export interface ProceduralTextureSet {
  woodAlbedo: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  grassAlbedo: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  waterAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Warm toy wood grain (albedo + bump)
  const [woodC, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#9c683d';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    const wave = Math.sin(y * 0.14) * 14 + Math.cos(y * 0.05) * 8;
    const shade = Math.floor(138 + wave);
    wCtx.fillStyle = `rgb(${shade}, ${Math.floor(shade * 0.66)}, ${Math.floor(shade * 0.39)})`;
    wCtx.fillRect(0, y, 256, 3);
  }
  wCtx.strokeStyle = 'rgba(72, 42, 18, 0.25)';
  wCtx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    wCtx.beginPath();
    const y0 = (i / 18) * 256;
    wCtx.moveTo(0, y0);
    wCtx.bezierCurveTo(85, y0 + Math.sin(i) * 8, 170, y0 - Math.cos(i) * 8, 256, y0);
    wCtx.stroke();
  }

  const [woodBC, wbCtx] = makeCanvas(256, 256);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    const v = Math.floor(120 + Math.sin(y * 0.2) * 35);
    wbCtx.fillStyle = `rgb(${v},${v},${v})`;
    wbCtx.fillRect(0, y, 256, 3);
  }

  // 2. Stylized sunny grass with soft painterly patches
  const [grassC, gCtx] = makeCanvas(256, 256);
  gCtx.fillStyle = '#74c254';
  gCtx.fillRect(0, 0, 256, 256);
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 420; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 4 + rand() * 14;
    const light = rand() > 0.45;
    gCtx.fillStyle = light ? 'rgba(145, 224, 96, 0.28)' : 'rgba(72, 156, 56, 0.24)';
    gCtx.beginPath();
    gCtx.arc(x, y, r, 0, Math.PI * 2);
    gCtx.fill();
  }
  for (let i = 0; i < 300; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    gCtx.strokeStyle = 'rgba(175, 240, 120, 0.35)';
    gCtx.lineWidth = 1.5;
    gCtx.beginPath();
    gCtx.moveTo(x, y);
    gCtx.lineTo(x + (rand() - 0.5) * 4, y - 6 - rand() * 5);
    gCtx.stroke();
  }

  const [grassBC, gbCtx] = makeCanvas(256, 256);
  gbCtx.fillStyle = '#808080';
  gbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i++) {
    const v = Math.floor(95 + rand() * 70);
    gbCtx.fillStyle = `rgb(${v},${v},${v})`;
    gbCtx.fillRect(rand() * 256, rand() * 256, 4, 4);
  }

  // 3. Cobblestone / tunnel masonry
  const [stoneC, sCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#8b95a2';
  sCtx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 4;
  const rh = 256 / rows;
  const cw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * cw + offset + 3;
      const by = r * rh + 3;
      const tone = Math.floor(132 + rand() * 38);
      sCtx.fillStyle = `rgb(${tone}, ${tone + 4}, ${tone + 10})`;
      sCtx.beginPath();
      sCtx.roundRect(bx, by, cw - 6, rh - 6, 5);
      sCtx.fill();
    }
  }

  const [stoneBC, sbCtx] = makeCanvas(256, 256);
  sbCtx.fillStyle = '#383838';
  sbCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * cw + offset + 3;
      const by = r * rh + 3;
      sbCtx.fillStyle = '#d4d4d4';
      sbCtx.beginPath();
      sbCtx.roundRect(bx, by, cw - 6, rh - 6, 5);
      sbCtx.fill();
    }
  }

  // 4. Sparkling river water shimmer
  const [waterC, waCtx] = makeCanvas(256, 256);
  const grad = waCtx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#29b6f6');
  grad.addColorStop(0.5, '#4fc3f7');
  grad.addColorStop(1, '#26c6da');
  waCtx.fillStyle = grad;
  waCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    const wx = rand() * 256;
    const wy = rand() * 256;
    waCtx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    waCtx.lineWidth = 3;
    waCtx.lineCap = 'round';
    waCtx.beginPath();
    waCtx.moveTo(wx, wy);
    waCtx.quadraticCurveTo(wx + 16, wy - 6, wx + 32, wy);
    waCtx.stroke();
  }

  // 5. Soft radial contact shadow
  const [shadowC, shCtx] = makeCanvas(128, 128);
  const rad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  rad.addColorStop(0, 'rgba(18, 28, 22, 0.55)');
  rad.addColorStop(0.55, 'rgba(18, 28, 22, 0.22)');
  rad.addColorStop(1, 'rgba(18, 28, 22, 0)');
  shCtx.fillStyle = rad;
  shCtx.fillRect(0, 0, 128, 128);

  const woodAlbedo = finalizeTexture(woodC, true, maxAnisotropy);
  const woodBump = finalizeTexture(woodBC, false, maxAnisotropy);
  const grassAlbedo = finalizeTexture(grassC, true, maxAnisotropy, 12, 12);
  const grassBump = finalizeTexture(grassBC, false, maxAnisotropy, 12, 12);
  const stoneAlbedo = finalizeTexture(stoneC, true, maxAnisotropy);
  const stoneBump = finalizeTexture(stoneBC, false, maxAnisotropy);
  const waterAlbedo = finalizeTexture(waterC, true, maxAnisotropy, 2, 2);
  const contactShadow = finalizeTexture(shadowC, true, 1);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  return {
    woodAlbedo,
    woodBump,
    grassAlbedo,
    grassBump,
    stoneAlbedo,
    stoneBump,
    waterAlbedo,
    contactShadow,
    dispose: () => {
      woodAlbedo.dispose();
      woodBump.dispose();
      grassAlbedo.dispose();
      grassBump.dispose();
      stoneAlbedo.dispose();
      stoneBump.dispose();
      waterAlbedo.dispose();
      contactShadow.dispose();
    },
  };
}
