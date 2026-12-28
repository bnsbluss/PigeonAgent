import { Constants, DynamicTexture, RawCubeTexture, Scene, Texture } from '@babylonjs/core';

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

/**
 * Generates a realistic, organic overlapping Rock Pigeon contour-feather texture
 * with soft scalloped barbs, subtle downy shading, and natural grey-white plumage.
 */
export function createPigeonPlumageTexture(
  scene: Scene,
  name: string,
  palette: {
    base: string;
    highlight: string;
    shadow: string;
    edgeTip: string;
  },
): DynamicTexture {
  const size = 512;
  const tex = new DynamicTexture(name, { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  // Silky natural base plumage gradient
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, palette.highlight);
  bg.addColorStop(0.55, palette.base);
  bg.addColorStop(1, palette.shadow);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Soft overlapping velvety contour feathers (flowing downward without harsh polka-dots)
  const rows = 20;
  const cols = 14;
  const rowStep = size / rows;
  const colStep = size / cols;

  for (let r = -1; r <= rows + 1; r++) {
    const stagger = (r % 2) * (colStep * 0.5);
    for (let c = -1; c <= cols + 1; c++) {
      const seed = Math.sin(r * 19.37 + c * 43.11) * 43758.5453;
      const jitter = seed - Math.floor(seed);
      const cx = c * colStep + stagger + (jitter - 0.5) * 4;
      const cy = r * rowStep + (jitter - 0.5) * 2.5;
      const fw = colStep * (0.72 + jitter * 0.14);
      const fh = rowStep * (1.85 + jitter * 0.22);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.beginPath();
      ctx.moveTo(0, -fh * 0.42);
      ctx.bezierCurveTo(fw * 0.96, -fh * 0.08, fw * 0.85, fh * 0.72, 0, fh * 0.98);
      ctx.bezierCurveTo(-fw * 0.85, fh * 0.72, -fw * 0.96, -fh * 0.08, 0, -fh * 0.42);
      ctx.closePath();

      // Gentle silky sheen gradient with subtle luminous feather edge
      const fGrad = ctx.createLinearGradient(0, -fh * 0.35, 0, fh * 0.98);
      fGrad.addColorStop(0, palette.base);
      fGrad.addColorStop(0.45, palette.highlight);
      fGrad.addColorStop(0.86, palette.edgeTip);
      fGrad.addColorStop(1, palette.shadow);
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = fGrad;
      ctx.fill();

      // Soft delicate rachis shaft highlight
      ctx.globalAlpha = 0.26;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(0, -fh * 0.25);
      ctx.lineTo(0, fh * 0.82);
      ctx.stroke();

      // Very soft downy radiating barb streaks (low contrast for natural plush fur/feather feel)
      ctx.globalAlpha = 0.09;
      ctx.strokeStyle = '#2c3646';
      ctx.lineWidth = 0.75;
      for (let b = -2; b <= 2; b++) {
        const by = fh * (0.04 + (b + 2) * 0.16);
        ctx.beginPath();
        ctx.moveTo(0, by - 3);
        ctx.lineTo(fw * 0.6, by + 6);
        ctx.moveTo(0, by - 3);
        ctx.lineTo(-fw * 0.6, by + 6);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Fine silky longitudinal down wisps for photographic softness
  ctx.globalAlpha = 0.14;
  for (let i = 0; i < 650; i++) {
    const x = (i * 197 + 19) % size;
    const y = (i * 263 + 11) % size;
    ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : '#64748b';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((i % 3) - 1) * 1.4, y + 10);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  tex.update();
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.anisotropicFilteringLevel = 4;
  return tex;
}

/**
 * Generates a true tangent-space RGB Normal Map (neutral rgb(128,128,255))
 * for smooth overlapping feather-layer lighting in Babylon.js without harsh dark speckles.
 */
export function createPigeonPlumageBumpTexture(scene: Scene): DynamicTexture {
  const size = 256;
  const tex = new DynamicTexture('pigeonPlumageBumpTex', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  // Neutral tangent-space normal (0, 0, 1) -> rgb(128, 128, 255)
  ctx.fillStyle = 'rgb(128, 128, 255)';
  ctx.fillRect(0, 0, size, size);

  const rows = 18;
  const cols = 12;
  const rowStep = size / rows;
  const colStep = size / cols;

  for (let r = -1; r <= rows + 1; r++) {
    const stagger = (r % 2) * (colStep * 0.5);
    for (let c = -1; c <= cols + 1; c++) {
      const cx = c * colStep + stagger;
      const cy = r * rowStep;
      const fw = colStep * 0.68;
      const fh = rowStep * 1.65;

      ctx.save();
      ctx.translate(cx, cy);
      // Gentle pillowed Y-slope normal per overlapping feather (subtle & silky)
      const grad = ctx.createLinearGradient(0, -fh * 0.35, 0, fh * 0.92);
      grad.addColorStop(0, 'rgb(128, 136, 254)');
      grad.addColorStop(0.55, 'rgb(128, 128, 255)');
      grad.addColorStop(0.88, 'rgb(128, 118, 253)');
      grad.addColorStop(1, 'rgb(128, 112, 251)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -fh * 0.36);
      ctx.bezierCurveTo(fw * 0.92, 0, fw * 0.8, fh * 0.7, 0, fh * 0.94);
      ctx.bezierCurveTo(-fw * 0.8, fh * 0.7, -fw * 0.92, 0, 0, -fh * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  tex.update();
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  return tex;
}

/**
 * Generates the signature iridescent muted teal-emerald & dusty plum shimmering neck collar
 * of a real Rock Pigeon (blending smoothly into grey head and pale dove-grey breast).
 */
export function createPigeonNeckIridescentTexture(
  scene: Scene,
  name: string,
  stalkerTint: boolean = false,
): DynamicTexture {
  const size = 256;
  const tex = new DynamicTexture(name, { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  if (stalkerTint) {
    grad.addColorStop(0, '#788496');
    grad.addColorStop(0.28, '#556c8a');
    grad.addColorStop(0.58, '#6c5a82');
    grad.addColorStop(0.82, '#8b99aa');
    grad.addColorStop(1, '#aeb9c6');
  } else {
    grad.addColorStop(0, '#8592a2');
    grad.addColorStop(0.26, '#4f887d');
    grad.addColorStop(0.54, '#5a827e');
    grad.addColorStop(0.76, '#7f6982');
    grad.addColorStop(1, '#bcc6d2');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 12;
  const rowStep = size / rows;
  const colStep = size / cols;

  for (let r = -1; r <= rows + 1; r++) {
    const stagger = (r % 2) * (colStep * 0.5);
    for (let c = -1; c <= cols + 1; c++) {
      const cx = c * colStep + stagger;
      const cy = r * rowStep;
      const t = Math.max(0, Math.min(1, r / rows));
      const shimmer =
        t < 0.52
          ? stalkerTint
            ? 'rgba(126, 162, 214, 0.24)'
            : 'rgba(92, 188, 164, 0.22)'
          : stalkerTint
            ? 'rgba(164, 128, 198, 0.22)'
            : 'rgba(176, 134, 184, 0.2)';

      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = shimmer;
      ctx.beginPath();
      ctx.ellipse(0, 4, colStep * 0.45, rowStep * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  tex.update();
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  return tex;
}

/**
 * Generates realistic striped flight-feather vane texture for pigeon wings and tail rectrices,
 * featuring fine angled barbs, central rachis quills, and classic dark Rock Pigeon wing bars.
 */
export function createPigeonWingFeatherTexture(
  scene: Scene,
  name: string,
  darkPrimary: boolean = false,
): DynamicTexture {
  const size = 256;
  const tex = new DynamicTexture(name, { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  if (darkPrimary) {
    grad.addColorStop(0, '#7c8a9a');
    grad.addColorStop(0.55, '#536070');
    grad.addColorStop(1, '#2d3540');
  } else {
    grad.addColorStop(0, '#b9c4d0');
    grad.addColorStop(0.4, '#9ba8b8');
    grad.addColorStop(0.52, '#2d3540');
    grad.addColorStop(0.62, '#96a4b4');
    grad.addColorStop(0.74, '#2a313c');
    grad.addColorStop(0.86, '#7d8c9c');
    grad.addColorStop(1, '#586575');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Longitudinal vane blades & fine angled barb striations
  const vaneCount = 8;
  const vaneW = size / vaneCount;
  for (let v = 0; v < vaneCount; v++) {
    const x0 = v * vaneW;
    const mid = x0 + vaneW * 0.5;

    // Quill shaft
    ctx.strokeStyle = 'rgba(242, 247, 252, 0.24)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(mid, 0);
    ctx.lineTo(mid, size);
    ctx.stroke();

    // Fine feather barbs fanning outward
    ctx.strokeStyle = 'rgba(28, 36, 48, 0.14)';
    ctx.lineWidth = 0.75;
    for (let y = 4; y < size; y += 6) {
      ctx.beginPath();
      ctx.moveTo(mid, y);
      ctx.lineTo(x0 + 2, y + 6);
      ctx.moveTo(mid, y);
      ctx.lineTo(x0 + vaneW - 2, y + 6);
      ctx.stroke();
    }

    // Vane edge separation
    ctx.strokeStyle = 'rgba(20, 26, 36, 0.2)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0, size);
    ctx.stroke();
  }

  tex.update();
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  return tex;
}

/**
 * Generates an alpha-transparent realistic slender single curved pigeon feather texture
 * (ivory quill, wispy light dove-grey/pearl-white barbs, natural margin notches)
 * for airborne/ruffled feather particles — zero boxy particles or dark blobs.
 */
export function createLooseFeatherTexture(scene: Scene): DynamicTexture {
  const w = 128;
  const h = 256;
  const tex = new DynamicTexture('looseFeatherAlphaTex', { width: w, height: h }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, w, h);

  // Slender tapered organic pigeon feather silhouette
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(64, 246); // Quill base
  ctx.bezierCurveTo(50, 210, 36, 148, 40, 88);
  ctx.bezierCurveTo(44, 42, 54, 14, 66, 8); // Delicate rounded tip
  ctx.bezierCurveTo(79, 16, 88, 48, 88, 96);
  ctx.bezierCurveTo(88, 156, 76, 208, 64, 246);
  ctx.closePath();

  const vaneGrad = ctx.createLinearGradient(0, 8, 0, 246);
  vaneGrad.addColorStop(0, '#8d9cad');
  vaneGrad.addColorStop(0.32, '#c8d3df');
  vaneGrad.addColorStop(0.68, '#e8eef5');
  vaneGrad.addColorStop(1, '#f8fafc');
  ctx.fillStyle = vaneGrad;
  ctx.fill();

  // Fine natural feather barbs radiating from quill
  ctx.clip();
  for (let y = 16; y < 228; y += 5) {
    const shade = y < 84 ? 'rgba(72, 86, 102, 0.24)' : 'rgba(130, 146, 164, 0.2)';
    ctx.strokeStyle = shade;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(64, y + 6);
    ctx.quadraticCurveTo(50, y - 1, 34, y - 9);
    ctx.moveTo(64, y + 6);
    ctx.quadraticCurveTo(78, y - 1, 94, y - 9);
    ctx.stroke();
  }
  ctx.restore();

  // Natural V-notches along feather vane margins
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  const notches: Array<[number, number, number]> = [
    [40, 74, 1],
    [88, 92, -1],
    [42, 138, 1],
    [85, 158, -1],
    [47, 194, 1],
  ];
  for (const [nx, ny, dir] of notches) {
    ctx.beginPath();
    ctx.moveTo(nx - dir * 7, ny - 5);
    ctx.lineTo(nx + dir * 9, ny + 4);
    ctx.lineTo(nx - dir * 5, ny + 3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Crisp ivory central quill shaft (rachis)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(64, 250);
  ctx.quadraticCurveTo(62, 130, 66, 14);
  ctx.stroke();

  tex.hasAlpha = true;
  tex.update();
  return tex;
}

// ==================== PBR NORMAL, METALLIC-ROUGHNESS & ATMOSPHERIC TEXTURES ====================

/**
 * Tangent-space normal map for weathered rooftop concrete slabs with recessed expansion joints
 * and fine surface aggregate micro-relief.
 */
export function createConcreteNormalTexture(scene: Scene): DynamicTexture {
  const size = 256;
  const tex = new DynamicTexture('concreteNormalTex', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  // Neutral tangent-space normal (0, 0, 1) -> rgb(128, 128, 255)
  ctx.fillStyle = 'rgb(128, 128, 255)';
  ctx.fillRect(0, 0, size, size);

  // Micro-aggregate concrete bumps
  for (let i = 0; i < 950; i++) {
    const x = (i * 197 + 13) % size;
    const y = (i * 311 + 29) % size;
    const nx = 128 + ((i % 7) - 3) * 8;
    const ny = 128 + (((i * 3) % 7) - 3) * 8;
    ctx.fillStyle = `rgb(${nx}, ${ny}, 248)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Soft weathered slab undulations
  for (let i = 0; i < 45; i++) {
    const cx = (i * 89 + 21) % size;
    const cy = (i * 149 + 37) % size;
    const r = 10 + (i % 18);
    const g = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, r);
    g.addColorStop(0, 'rgba(142, 140, 252, 0.35)');
    g.addColorStop(0.7, 'rgba(116, 118, 250, 0.25)');
    g.addColorStop(1, 'rgba(128, 128, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deep beveled expansion joint seams matching createConcreteRoofTexture()
  const drawSeamH = (y: number) => {
    ctx.fillStyle = 'rgb(128, 84, 232)';
    ctx.fillRect(0, y - 2, size, 2);
    ctx.fillStyle = 'rgb(128, 174, 232)';
    ctx.fillRect(0, y, size, 2);
  };
  const drawSeamV = (x: number) => {
    ctx.fillStyle = 'rgb(84, 128, 232)';
    ctx.fillRect(x - 2, 0, 2, size);
    ctx.fillStyle = 'rgb(174, 128, 232)';
    ctx.fillRect(x, 0, 2, size);
  };
  drawSeamH(2);
  drawSeamH(128);
  drawSeamV(2);
  drawSeamV(128);

  tex.update();
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.uScale = 12;
  tex.vScale = 10;
  return tex;
}

/**
 * Babylon PBR Metallic-Roughness texture for concrete rooftop (Green = Roughness, Blue = Metallic).
 * Wet maps automatically get glossy low-roughness puddles and damp streaks catching sky IBL highlights.
 */
export function createConcreteMetallicRoughnessTexture(
  scene: Scene,
  wetness: number,
): DynamicTexture {
  const size = 256;
  const tex = new DynamicTexture(
    `concreteMrTex_${Math.round(wetness * 100)}`,
    { width: size, height: size },
    scene,
    true,
  );
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  // Base roughness scales down as wetness increases (dry concrete ~0.88, soaked ~0.34)
  const baseRough = Math.round(Math.max(76, Math.min(232, (0.9 - wetness * 0.52) * 255)));
  const baseMetal = Math.round(8 + wetness * 22);
  ctx.fillStyle = `rgb(255, ${baseRough}, ${baseMetal})`;
  ctx.fillRect(0, 0, size, size);

  // Damp drainage streaks & specular micro-puddles (low roughness green channel)
  const patchCount = 26 + Math.round(wetness * 34);
  for (let i = 0; i < patchCount; i++) {
    const cx = (i * 113 + 31) % size;
    const cy = (i * 179 + 17) % size;
    const rx = 14 + (i % 26) * (0.7 + wetness * 0.6);
    const ry = 12 + ((i * 3) % 22) * (0.7 + wetness * 0.6);
    const wetRough = Math.round(Math.max(22, baseRough * (0.28 + (1 - wetness) * 0.45)));
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.max(rx, ry));
    grad.addColorStop(0, `rgba(255, ${wetRough}, ${baseMetal + 18}, 0.85)`);
    grad.addColorStop(0.65, `rgba(255, ${Math.round((wetRough + baseRough) * 0.5)}, ${baseMetal + 8}, 0.45)`);
    grad.addColorStop(1, `rgba(255, ${baseRough}, ${baseMetal}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, (i % 6) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Slightly rougher expansion joints
  ctx.strokeStyle = 'rgb(220, 238, 4)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1, 1, size - 2, size - 2);
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, size);
  ctx.moveTo(0, 128);
  ctx.lineTo(size, 128);
  ctx.stroke();

  tex.update();
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.uScale = 12;
  tex.vScale = 10;
  return tex;
}

/**
 * Tangent-space normal map for brick parapet walls (recessed mortar grooves + raised bricks).
 */
export function createBrickNormalTexture(scene: Scene): DynamicTexture {
  const w = 256;
  const h = 128;
  const tex = new DynamicTexture('brickNormalTex', { width: w, height: h }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  ctx.fillStyle = 'rgb(128, 128, 255)';
  ctx.fillRect(0, 0, w, h);

  const rows = 8;
  const cols = 4;
  const brickH = h / rows;
  const brickW = w / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (brickW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * brickW + offset + 2;
      const by = r * brickH + 2;
      const bw = brickW - 4;
      const bh = brickH - 3;
      // Top bevel (+Y normal)
      ctx.fillStyle = 'rgb(128, 182, 236)';
      ctx.fillRect(bx, by, bw, 2);
      // Bottom bevel (-Y normal)
      ctx.fillStyle = 'rgb(128, 76, 236)';
      ctx.fillRect(bx, by + bh - 2, bw, 2);
      // Left bevel (-X normal)
      ctx.fillStyle = 'rgb(80, 128, 236)';
      ctx.fillRect(bx, by, 2, bh);
      // Right bevel (+X normal)
      ctx.fillStyle = 'rgb(176, 128, 236)';
      ctx.fillRect(bx + bw - 2, by, 2, bh);
    }
  }

  tex.update();
  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  tex.uScale = 16;
  tex.vScale = 1;
  return tex;
}

/**
 * Tangent-space normal map for galvanized HVAC louver slats & frame bolts.
 */
export function createHvacNormalTexture(scene: Scene): DynamicTexture {
  const size = 256;
  const tex = new DynamicTexture('hvacNormalTex', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  ctx.fillStyle = 'rgb(128, 128, 255)';
  ctx.fillRect(0, 0, size, size);

  const slatCount = 14;
  const slatStep = 224 / slatCount;
  for (let i = 0; i < slatCount; i++) {
    const y = 16 + i * slatStep;
    ctx.fillStyle = 'rgb(128, 188, 232)';
    ctx.fillRect(18, y + 1, 220, 3);
    ctx.fillStyle = 'rgb(128, 68, 232)';
    ctx.fillRect(18, y + slatStep * 0.52, 220, 3);
  }
  // Vertical center mullion bevel
  ctx.fillStyle = 'rgb(84, 128, 236)';
  ctx.fillRect(123, 16, 2, 224);
  ctx.fillStyle = 'rgb(172, 128, 236)';
  ctx.fillRect(131, 16, 2, 224);

  tex.update();
  return tex;
}

/**
 * Babylon PBR Metallic-Roughness texture for HVAC units (metallic galvanized slats & frame, matte dark interior).
 */
export function createHvacMetallicRoughnessTexture(scene: Scene): DynamicTexture {
  const size = 256;
  const tex = new DynamicTexture('hvacMrTex', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  // Metallic galvanized outer frame (G=roughness ~0.42, B=metallic ~0.78)
  ctx.fillStyle = 'rgb(255, 108, 200)';
  ctx.fillRect(0, 0, size, size);

  // Dark matte interior vent cavity
  ctx.fillStyle = 'rgb(180, 225, 30)';
  ctx.fillRect(16, 16, 224, 224);

  const slatCount = 14;
  const slatStep = 224 / slatCount;
  for (let i = 0; i < slatCount; i++) {
    const y = 16 + i * slatStep;
    ctx.fillStyle = 'rgb(255, 92, 215)';
    ctx.fillRect(18, y + 2, 220, slatStep * 0.55);
  }
  ctx.fillStyle = 'rgb(255, 110, 195)';
  ctx.fillRect(124, 16, 8, 224);

  tex.update();
  return tex;
}

/**
 * Tangent-space normal map for architectural formwork penthouse concrete walls.
 */
export function createPenthouseNormalTexture(scene: Scene): DynamicTexture {
  const size = 256;
  const tex = new DynamicTexture('penthouseNormalTex', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  ctx.fillStyle = 'rgb(128, 128, 255)';
  ctx.fillRect(0, 0, size, size);

  for (let y = 64; y < size; y += 64) {
    ctx.fillStyle = 'rgb(128, 86, 236)';
    ctx.fillRect(0, y - 1, size, 2);
    ctx.fillStyle = 'rgb(128, 170, 236)';
    ctx.fillRect(0, y + 1, size, 2);
  }
  ctx.fillStyle = 'rgb(86, 128, 236)';
  ctx.fillRect(127, 0, 2, size);
  ctx.fillStyle = 'rgb(170, 128, 236)';
  ctx.fillRect(129, 0, 2, size);

  tex.update();
  return tex;
}

/**
 * Organic rooftop rainwater puddle alpha mask used for planar MirrorTexture reflections.
 * Higher wetness spreads broader, connected wet pools across the concrete deck.
 */
export function createPuddleMaskTexture(scene: Scene, wetness: number): DynamicTexture {
  const size = 512;
  const tex = new DynamicTexture(
    `puddleMask_${Math.round(wetness * 100)}`,
    { width: size, height: size },
    scene,
    true,
  );
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, size, size);

  // On soaked rainy decks (neon/industrial), add a subtle overall wet film reflection across the roof
  if (wetness > 0.65) {
    const filmAlpha = (wetness - 0.6) * 0.42;
    ctx.fillStyle = `rgba(255, 255, 255, ${filmAlpha.toFixed(3)})`;
    ctx.fillRect(24, 24, size - 48, size - 48);
  }

  // Deterministic organic rooftop puddle clusters positioned across walkable open lanes
  const puddles: Array<[number, number, number, number, number]> = [
    [256, 330, 88, 56, 0.15],
    [168, 260, 74, 48, -0.35],
    [352, 238, 82, 54, 0.28],
    [244, 152, 92, 52, -0.18],
    [118, 368, 62, 42, 0.4],
    [392, 362, 68, 44, -0.25],
    [136, 134, 66, 46, 0.22],
    [380, 126, 72, 44, -0.3],
    [275, 424, 78, 42, 0.1],
    [220, 242, 64, 48, 0.5],
  ];

  const scale = 0.72 + wetness * 0.55;
  const peakAlpha = Math.min(0.92, 0.36 + wetness * 0.58);

  for (const [cx, cy, rx, ry, rot] of puddles) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const maxR = Math.max(rx, ry) * scale;
    const grad = ctx.createRadialGradient(0, 0, maxR * 0.15, 0, 0, maxR);
    grad.addColorStop(0, `rgba(255, 255, 255, ${peakAlpha.toFixed(3)})`);
    grad.addColorStop(0.58, `rgba(255, 255, 255, ${(peakAlpha * 0.72).toFixed(3)})`);
    grad.addColorStop(0.84, `rgba(255, 255, 255, ${(peakAlpha * 0.22).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, maxR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Softly fade out at outer parapet border so reflections never poke outside walls
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  const borderGrad = ctx.createRadialGradient(256, 256, 175, 256, 256, 252);
  borderGrad.addColorStop(0, 'rgba(255,255,255,1)');
  borderGrad.addColorStop(0.88, 'rgba(255,255,255,0.92)');
  borderGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = borderGrad;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  tex.hasAlpha = true;
  tex.update();
  return tex;
}

/**
 * Window-only emissive map for surrounding skyline buildings so Emissive Bloom makes
 * lit skyscraper windows glow crisply without washing out the concrete facade walls.
 */
export function createCityFacadeEmissiveTexture(
  scene: Scene,
  name: string,
  windowHex: string,
  cols: number,
  rows: number,
  litProbability: number,
): DynamicTexture {
  const tex = new DynamicTexture(name, { width: 256, height: 512 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 256, 512);

  const rowH = 512 / rows;
  const colW = 256 / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hash = Math.abs(Math.sin(r * 17.31 + c * 31.73 + cols * 7.1)) % 1;
      if (hash > litProbability) continue;
      const wx = c * colW + colW * 0.22;
      const wy = r * rowH + rowH * 0.24;
      const ww = colW * 0.56;
      const wh = rowH * 0.52;
      const brightness = 0.55 + (hash / Math.max(0.05, litProbability)) * 0.45;
      ctx.globalAlpha = Math.min(1, brightness);
      ctx.fillStyle = windowHex;
      ctx.fillRect(wx, wy, ww, wh);
    }
  }
  ctx.globalAlpha = 1;
  tex.update();
  return tex;
}

/**
 * Soft directional volumetric light-beam gradient texture for sunlit/neon god-rays.
 */
export function createVolumetricBeamTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('volBeamTex', { width: 128, height: 256 }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, 128, 256);

  // Horizontal bell curve (soft left/right beam falloff)
  const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  hGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
  hGrad.addColorStop(0.75, 'rgba(255,255,255,0.45)');
  hGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 128, 256);

  // Multiply vertical fade (brightest at upper shaft, fading smoothly toward ground)
  ctx.globalCompositeOperation = 'destination-in';
  const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0, 'rgba(255,255,255,0)');
  vGrad.addColorStop(0.22, 'rgba(255,255,255,0.85)');
  vGrad.addColorStop(0.72, 'rgba(255,255,255,0.45)');
  vGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 128, 256);
  ctx.globalCompositeOperation = 'source-over';

  tex.hasAlpha = true;
  tex.update();
  return tex;
}

/**
 * Soft billowy cloud/mist radial texture for volumetric urban haze layers.
 */
export function createVolumetricMistTexture(scene: Scene): DynamicTexture {
  const size = 256;
  const tex = new DynamicTexture('volMistTex', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, size, size);

  const puffs: Array<[number, number, number, number]> = [
    [128, 128, 118, 0.55],
    [88, 118, 72, 0.38],
    [170, 134, 74, 0.36],
    [128, 88, 66, 0.32],
    [124, 168, 68, 0.3],
  ];
  for (const [cx, cy, r, a] of puffs) {
    const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.55, `rgba(255,255,255,${(a * 0.45).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  tex.hasAlpha = true;
  tex.update();
  return tex;
}

/**
 * Crisp concentric water ripple ring texture for raindrops splashing on wet rooftops.
 */
export function createRainSplashTexture(scene: Scene): DynamicTexture {
  const size = 64;
  const tex = new DynamicTexture('rainSplashTex', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(220, 238, 255, 0.9)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(32, 32, 23, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(32, 32, 13, 0, Math.PI * 2);
  ctx.stroke();

  tex.hasAlpha = true;
  tex.update();
  return tex;
}

/**
 * Generates a lightweight procedural 32x32x6 Sky/Horizon/Ground IBL CubeTexture
 * with zero external network assets so Babylon PBRMaterials immediately receive
 * physically-based metallic & wet specular reflections tailored to each map's sky palette.
 */
export function createProceduralSkyEnvTexture(
  scene: Scene,
  skyColor: [number, number, number],
  fogColor: [number, number, number],
  groundColor: [number, number, number],
  sunDir: [number, number, number],
  sunColor: [number, number, number],
): RawCubeTexture {
  const size = 32;
  const sunLen = Math.hypot(sunDir[0], sunDir[1], sunDir[2]) || 1;
  // Direction TOWARD the sun in the sky
  const sx = -sunDir[0] / sunLen;
  const sy = -sunDir[1] / sunLen;
  const sz = -sunDir[2] / sunLen;

  const faces: Uint8Array[] = [];
  // Cube face order in Babylon RawCubeTexture: +X, -X, +Y, -Y, +Z, -Z
  const faceDir = (face: number, u: number, v: number): [number, number, number] => {
    switch (face) {
      case 0: return [1, -v, -u];
      case 1: return [-1, -v, u];
      case 2: return [u, 1, v];
      case 3: return [u, -1, -v];
      case 4: return [u, -v, 1];
      default: return [-u, -v, -1];
    }
  };

  for (let f = 0; f < 6; f++) {
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      const v = ((y + 0.5) / size) * 2 - 1;
      for (let x = 0; x < size; x++) {
        const u = ((x + 0.5) / size) * 2 - 1;
        const [dx, dy, dz] = faceDir(f, u, v);
        const invL = 1 / (Math.hypot(dx, dy, dz) || 1);
        const nx = dx * invL;
        const ny = dy * invL;
        const nz = dz * invL;

        let r: number;
        let g: number;
        let b: number;
        if (ny >= 0) {
          // Horizon fog blending up into zenith sky
          const t = Math.pow(ny, 0.55);
          r = fogColor[0] * (1 - t) + skyColor[0] * t;
          g = fogColor[1] * (1 - t) + skyColor[1] * t;
          b = fogColor[2] * (1 - t) + skyColor[2] * t;
        } else {
          // Horizon blending downward into darker urban street bounce
          const t = Math.min(1, Math.pow(-ny, 0.5));
          r = fogColor[0] * (1 - t) + groundColor[0] * t;
          g = fogColor[1] * (1 - t) + groundColor[1] * t;
          b = fogColor[2] * (1 - t) + groundColor[2] * t;
        }

        // Crisp sun highlight lobe for metallic/wet PBR specular reflections
        const sunDot = Math.max(0, nx * sx + ny * sy + nz * sz);
        const sunGlow = Math.pow(sunDot, 14) * 0.72 + Math.pow(sunDot, 64) * 0.85;
        r = Math.min(1, r + sunColor[0] * sunGlow);
        g = Math.min(1, g + sunColor[1] * sunGlow);
        b = Math.min(1, b + sunColor[2] * sunGlow);

        const idx = (y * size + x) * 4;
        data[idx] = Math.round(r * 255);
        data[idx + 1] = Math.round(g * 255);
        data[idx + 2] = Math.round(b * 255);
        data[idx + 3] = 255;
      }
    }
    faces.push(data);
  }

  const cubeTex = new RawCubeTexture(
    scene,
    faces,
    size,
    Constants.TEXTUREFORMAT_RGBA,
    Constants.TEXTURETYPE_UNSIGNED_BYTE,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  );
  cubeTex.coordinatesMode = Texture.CUBIC_MODE;
  return cubeTex;
}

/**
 * Generates a soft wispy radial alpha-feathered gunsmoke puff sprite (no hard box/polygon edges).
 * Designed to stay lightweight, translucent, and never block the player's crosshair sightline.
 */
export function createGunsmokePuffTexture(scene: Scene): DynamicTexture {
  const size = 128;
  const tex = new DynamicTexture('gunsmokePuffTex', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, size, size);

  const puffs = [
    { x: 64, y: 64, r: 52, a: 0.42 },
    { x: 52, y: 58, r: 36, a: 0.28 },
    { x: 76, y: 60, r: 34, a: 0.26 },
    { x: 60, y: 74, r: 34, a: 0.24 },
    { x: 68, y: 50, r: 30, a: 0.22 },
  ];

  for (const puff of puffs) {
    const grad = ctx.createRadialGradient(puff.x, puff.y, 2, puff.x, puff.y, puff.r);
    grad.addColorStop(0, `rgba(240, 245, 252, ${puff.a})`);
    grad.addColorStop(0.45, `rgba(218, 226, 236, ${puff.a * 0.55})`);
    grad.addColorStop(0.78, `rgba(196, 206, 218, ${puff.a * 0.16})`);
    grad.addColorStop(1, 'rgba(180, 192, 206, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
    ctx.fill();
  }

  tex.hasAlpha = true;
  tex.update();
  tex.wrapU = Texture.CLAMP_ADDRESSMODE;
  tex.wrapV = Texture.CLAMP_ADDRESSMODE;
  return tex;
}



