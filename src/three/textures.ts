import * as THREE from 'three';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextureSet {
  grass: THREE.CanvasTexture;
  soil: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  paver: THREE.CanvasTexture;
  tankRib: THREE.CanvasTexture;
  solar: THREE.CanvasTexture;
  gaugeDial: THREE.CanvasTexture;
  waterFlow: THREE.CanvasTexture;
  droplet: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Lush natural grass texture
  const [gc, gctx] = makeCanvas(256, 256);
  gctx.fillStyle = '#6da056';
  gctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const len = 3 + Math.random() * 5;
    const shade = Math.random();
    gctx.strokeStyle =
      shade < 0.35 ? '#5c8d47' : shade < 0.7 ? '#79ae5f' : '#8bbf6e';
    gctx.lineWidth = 1 + Math.random() * 0.8;
    gctx.beginPath();
    gctx.moveTo(x, y);
    gctx.lineTo(x + (Math.random() - 0.5) * 3, y - len);
    gctx.stroke();
  }
  const grass = finalizeTexture(gc, maxAnisotropy, 18, 18, true);

  // 2. Organic rich soil texture (tinted dynamically by moisture)
  const [sc, sctx] = makeCanvas(256, 256);
  sctx.fillStyle = '#6f533b';
  sctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 3.5;
    const pick = Math.random();
    sctx.fillStyle =
      pick < 0.35 ? '#5a412d' : pick < 0.7 ? '#7d5f45' : pick < 0.9 ? '#8e6d50' : '#4a3525';
    sctx.beginPath();
    sctx.arc(x, y, r, 0, Math.PI * 2);
    sctx.fill();
  }
  const soil = finalizeTexture(sc, maxAnisotropy, 2, 2, true);

  // 3. Raised bed cedar/teak wood planks
  const [wc, wctx] = makeCanvas(256, 256);
  wctx.fillStyle = '#a47148';
  wctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) {
    wctx.fillStyle = y % 128 === 0 ? '#9c6644' : '#ab774f';
    wctx.fillRect(0, y, 256, 62);
    wctx.fillStyle = '#6e452a';
    wctx.fillRect(0, y + 62, 256, 2);
    for (let g = 0; g < 22; g++) {
      wctx.strokeStyle = `rgba(92, 56, 32, ${0.12 + Math.random() * 0.16})`;
      wctx.lineWidth = 1 + Math.random();
      wctx.beginPath();
      const gy = y + Math.random() * 60;
      wctx.moveTo(0, gy);
      wctx.bezierCurveTo(85, gy + (Math.random() - 0.5) * 6, 170, gy + (Math.random() - 0.5) * 6, 256, gy);
      wctx.stroke();
    }
  }
  const wood = finalizeTexture(wc, maxAnisotropy, 2, 1, true);

  // 4. Limestone/concrete walkway paver
  const [pc, pctx] = makeCanvas(256, 256);
  pctx.fillStyle = '#d8dcd7';
  pctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    pctx.fillStyle = Math.random() < 0.5 ? 'rgba(155,162,154,0.22)' : 'rgba(255,255,255,0.25)';
    pctx.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  pctx.strokeStyle = '#b4bcb5';
  pctx.lineWidth = 4;
  pctx.strokeRect(2, 2, 124, 124);
  pctx.strokeRect(130, 2, 124, 124);
  pctx.strokeRect(2, 130, 124, 124);
  pctx.strokeRect(130, 130, 124, 124);
  const paver = finalizeTexture(pc, maxAnisotropy, 4, 4, true);

  // 5. Water tank ribbed blue surface
  const [tc, tctx] = makeCanvas(256, 256);
  tctx.fillStyle = '#1b6ca8';
  tctx.fillRect(0, 0, 256, 256);
  for (let y = 24; y < 240; y += 34) {
    const grad = tctx.createLinearGradient(0, y - 6, 0, y + 6);
    grad.addColorStop(0, '#145180');
    grad.addColorStop(0.5, '#2b82c4');
    grad.addColorStop(1, '#145180');
    tctx.fillStyle = grad;
    tctx.fillRect(0, y - 6, 256, 12);
  }
  const tankRib = finalizeTexture(tc, maxAnisotropy, 1, 1, true);

  // 6. Solar panel photovoltaic cell grid
  const [slc, slctx] = makeCanvas(256, 256);
  slctx.fillStyle = '#102a54';
  slctx.fillRect(0, 0, 256, 256);
  slctx.strokeStyle = '#89b4e0';
  slctx.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    slctx.beginPath();
    slctx.moveTo(i * 64, 0);
    slctx.lineTo(i * 64, 256);
    slctx.stroke();
  }
  for (let j = 0; j <= 6; j++) {
    slctx.beginPath();
    slctx.moveTo(0, (j * 256) / 6);
    slctx.lineTo(256, (j * 256) / 6);
    slctx.stroke();
  }
  const solar = finalizeTexture(slc, maxAnisotropy, 1, 1, true);

  // 7. Pressure gauge dial
  const [dc, dctx] = makeCanvas(128, 128);
  dctx.fillStyle = '#f8fafc';
  dctx.beginPath();
  dctx.arc(64, 64, 60, 0, Math.PI * 2);
  dctx.fill();
  dctx.strokeStyle = '#334155';
  dctx.lineWidth = 5;
  dctx.stroke();
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
    dctx.strokeStyle = i >= 6 ? '#dc2626' : '#1e293b';
    dctx.lineWidth = i % 2 === 0 ? 3.5 : 2;
    dctx.beginPath();
    dctx.moveTo(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40);
    dctx.lineTo(64 + Math.cos(a) * 51, 64 + Math.sin(a) * 51);
    dctx.stroke();
  }
  dctx.fillStyle = '#0f172a';
  dctx.font = 'bold 14px sans-serif';
  dctx.textAlign = 'center';
  dctx.fillText('BAR', 64, 96);
  const gaugeDial = finalizeTexture(dc, maxAnisotropy, 1, 1, true);

  // 8. Water flow pulse stripe texture for active PVC pipes
  const [fc, fctx] = makeCanvas(128, 32);
  fctx.fillStyle = 'rgba(14, 165, 233, 0.25)';
  fctx.fillRect(0, 0, 128, 32);
  const flowGrad = fctx.createLinearGradient(0, 0, 64, 0);
  flowGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
  flowGrad.addColorStop(0.5, 'rgba(186, 230, 253, 0.95)');
  flowGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  fctx.fillStyle = flowGrad;
  fctx.fillRect(0, 0, 64, 32);
  fctx.fillRect(64, 0, 64, 32);
  const waterFlow = finalizeTexture(fc, maxAnisotropy, 6, 1, true);

  // 9. Soft radial droplet sprite
  const [drc, drctx] = makeCanvas(64, 64);
  const rg = drctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  rg.addColorStop(0, 'rgba(224, 242, 254, 1)');
  rg.addColorStop(0.45, 'rgba(56, 189, 248, 0.85)');
  rg.addColorStop(1, 'rgba(14, 165, 233, 0)');
  drctx.fillStyle = rg;
  drctx.fillRect(0, 0, 64, 64);
  const droplet = finalizeTexture(drc, maxAnisotropy, 1, 1, true);

  return {
    grass,
    soil,
    wood,
    paver,
    tankRib,
    solar,
    gaugeDial,
    waterFlow,
    droplet,
    dispose: () => {
      grass.dispose();
      soil.dispose();
      wood.dispose();
      paver.dispose();
      tankRib.dispose();
      solar.dispose();
      gaugeDial.dispose();
      waterFlow.dispose();
      droplet.dispose();
    },
  };
}
