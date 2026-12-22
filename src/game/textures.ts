import { DynamicTexture, Scene, Texture } from '@babylonjs/core';

/**
 * Generates crisp procedural canvas textures for Babylon.js matching
 * the sunlit low-poly urban rooftop aesthetic from the Pigeon Agents reference.
 */
export function createConcreteRoofTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('concreteRoofTex', { width: 512, height: 512 }, scene, true);
  const ctx = tex.getContext();

  // Base weathered concrete gray
  ctx.fillStyle = '#9b9da2';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle blotches and concrete aggregate speckles
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137 + Math.floor(i / 7) * 29) % 512;
    const r = 6 + (i % 24);
    const shade = i % 2 === 0 ? 'rgba(72,76,82,0.06)' : 'rgba(220,224,230,0.07)';
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 1600; i++) {
    const x = (i * 197 + 19) % 512;
    const y = (i * 313 + 41) % 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(55,58,64,0.14)' : 'rgba(235,238,242,0.12)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Expansion joint grid lines (characteristic concrete rooftop tiles)
  ctx.strokeStyle = 'rgba(58, 62, 68, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 508);

  ctx.strokeStyle = 'rgba(66, 70, 76, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  // Subtle light bevel beside joint seams
  ctx.strokeStyle = 'rgba(225, 228, 232, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(259, 0);
  ctx.lineTo(259, 512);
  ctx.moveTo(0, 259);
  ctx.lineTo(512, 259);
  ctx.stroke();

  tex.update();
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.uScale = 12;
  tex.vScale = 10;
  tex.anisotropicFilteringLevel = 4;
  return tex;
}

export function createBrickParapetTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('brickParapetTex', { width: 256, height: 128 }, scene, true);
  const ctx = tex.getContext();

  // Mortar background
  ctx.fillStyle = '#a89f96';
  ctx.fillRect(0, 0, 256, 128);

  const rows = 8;
  const cols = 4;
  const brickH = 128 / rows;
  const brickW = 256 / cols;
  const palette = ['#9c5947', '#8e4f3e', '#a96552', '#824a3c', '#985c4b'];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (brickW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const idx = Math.abs(r * 7 + c * 3) % palette.length;
      ctx.fillStyle = palette[idx];
      ctx.fillRect(c * brickW + offset + 2, r * brickH + 2, brickW - 4, brickH - 3);
    }
  }

  tex.update();
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  return tex;
}

export function createHvacLouverTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('hvacLouverTex', { width: 256, height: 256 }, scene, true);
  const ctx = tex.getContext();

  // Outer galvanized steel frame
  ctx.fillStyle = '#aeb4bc';
  ctx.fillRect(0, 0, 256, 256);

  // Dark recessed louver cavity
  ctx.fillStyle = '#2d333b';
  ctx.fillRect(16, 16, 224, 224);

  // Crisp horizontal metallic louver slats (matching video HVAC boxes)
  const slatCount = 14;
  const slatStep = 224 / slatCount;
  for (let i = 0; i < slatCount; i++) {
    const y = 16 + i * slatStep;
    ctx.fillStyle = '#bcc2ca';
    ctx.fillRect(18, y + 2, 220, slatStep * 0.52);
    ctx.fillStyle = '#7b828c';
    ctx.fillRect(18, y + 2 + slatStep * 0.52, 220, 2);
  }

  // Vertical support mullion
  ctx.fillStyle = '#9aa0a9';
  ctx.fillRect(124, 16, 8, 224);

  // Corner bolts
  ctx.fillStyle = '#5c636c';
  const corners = [
    [8, 8],
    [244, 8],
    [8, 244],
    [244, 244],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillRect(cx - 2, cy - 2, 5, 5);
  }

  tex.update();
  return tex;
}

export function createPenthouseWallTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('penthouseWallTex', { width: 256, height: 256 }, scene, true);
  const ctx = tex.getContext();

  ctx.fillStyle = '#b4b8be';
  ctx.fillRect(0, 0, 256, 256);

  // Concrete formwork panel seams
  ctx.strokeStyle = 'rgba(72, 78, 86, 0.32)';
  ctx.lineWidth = 2;
  for (let y = 64; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.stroke();

  // Subtle weathering gradient near base
  const grad = ctx.createLinearGradient(0, 180, 0, 256);
  grad.addColorStop(0, 'rgba(65, 70, 76, 0)');
  grad.addColorStop(1, 'rgba(65, 70, 76, 0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 180, 256, 76);

  tex.update();
  return tex;
}

export function createCityFacadeTexture(
  scene: Scene,
  name: string,
  wallHex: string,
  windowHex: string,
  cols: number,
  rows: number,
): DynamicTexture {
  const tex = new DynamicTexture(name, { width: 256, height: 512 }, scene, true);
  const ctx = tex.getContext();

  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle floor bands
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  const rowH = 512 / rows;
  const colW = 256 / cols;
  for (let r = 0; r < rows; r++) {
    ctx.fillRect(0, r * rowH, 256, 3);
    for (let c = 0; c < cols; c++) {
      const wx = c * colW + colW * 0.2;
      const wy = r * rowH + rowH * 0.22;
      const ww = colW * 0.6;
      const wh = rowH * 0.56;
      ctx.fillStyle = windowHex;
      ctx.fillRect(wx, wy, ww, wh);
      // Sky reflection hint at upper window pane
      ctx.fillStyle = 'rgba(185, 210, 232, 0.16)';
      ctx.fillRect(wx + 2, wy + 2, ww - 4, wh * 0.35);
    }
  }

  tex.update();
  return tex;
}

export function createContactShadowTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('contactShadowTex', { width: 128, height: 128 }, scene, true);
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, 128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(12, 18, 28, 0.58)');
  grad.addColorStop(0.55, 'rgba(12, 18, 28, 0.28)');
  grad.addColorStop(1, 'rgba(12, 18, 28, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  tex.hasAlpha = true;
  tex.update();
  return tex;
}
