import * as THREE from 'three';
import type { Discipline, InstructorProfile } from '../types';

export interface RiderPoseInput {
  dt: number;
  time: number;
  speed: number;
  carveAmount: number; // -1..1
  crouch: number; // 0..1
  inAir: boolean;
  grabbing: boolean;
  quickGrabType: 'none' | 'method' | 'spread';
  grinding: boolean;
  grindBalance: number; // -1..1
  wipeout: boolean;
  wipeoutTime: number;
}

export interface StudentPoseInput {
  dt: number;
  time: number;
  speed: number;
  carveAmount: number;
  inAir: boolean;
  skillLevel: number; // 1..7
  cheerTimer: number;
}

/* ============================================================================
 *  PROCEDURAL TEXTURES (MATCHING USER'S REFERENCE PHOTOS — ZERO COPYRIGHTED MARKS)
 * ========================================================================== */

/** Helper: Draws the exact Sielana double-ring circular peak+wave emblem at (cx, cy, r) */
function drawSielanaCircleLogo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  strokeColor: string,
  textColor: string,
  sunCircleColor?: string
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer & inner double rings
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = r * 0.05;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = r * 0.025;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.91, 0, Math.PI * 2);
  ctx.stroke();

  // Optional cyan sun circle behind right peak (exact detail on kids' Sielana bib!)
  if (sunCircleColor) {
    ctx.fillStyle = sunCircleColor;
    ctx.beginPath();
    ctx.arc(r * 0.28, -r * 0.34, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Two sharp line-art peaks (right peak taller with snow cap line)
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = r * 0.048;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.56, -r * 0.16);
  ctx.lineTo(-r * 0.24, -r * 0.58);
  ctx.lineTo(-r * 0.04, -r * 0.36);
  ctx.lineTo(r * 0.18, -r * 0.68);
  ctx.lineTo(r * 0.54, -r * 0.16);
  ctx.stroke();

  // Snow-cap chevron on taller peak
  ctx.lineWidth = r * 0.032;
  ctx.beginPath();
  ctx.moveTo(r * 0.04, -r * 0.48);
  ctx.lineTo(r * 0.18, -r * 0.42);
  ctx.lineTo(r * 0.3, -r * 0.49);
  ctx.stroke();

  // Tall condensed hand-drawn uppercase SIELANA wordmark
  ctx.save();
  ctx.scale(0.72, 1.28);
  ctx.fillStyle = textColor;
  ctx.font = `800 ${Math.round(r * 0.44)}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SIELANA', 0, r * 0.11);
  ctx.restore();

  // Three rounded wave curls below wordmark
  ctx.strokeStyle = textColor;
  ctx.lineWidth = r * 0.045;
  ctx.beginPath();
  ctx.moveTo(-r * 0.52, r * 0.46);
  ctx.quadraticCurveTo(-r * 0.34, r * 0.62, -r * 0.16, r * 0.46);
  ctx.quadraticCurveTo(0, r * 0.62, r * 0.16, r * 0.46);
  ctx.quadraticCurveTo(r * 0.34, r * 0.62, r * 0.52, r * 0.46);
  ctx.stroke();

  ctx.restore();
}

/**
 * KAROL'S EXACT ROYAL-BLUE SIELANA LONG OVER-BIB TEXTURE (front & back wrap!)
 * Directly matching photo: cobalt blue base, navy mountain silhouettes at top,
 * crisp white double-ring SIELANA logo, flowing cyan-blue stylized waves on lower hem!
 */
function createKarolBlueBibTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Vivid royal cobalt blue base
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#1354cc');
  bg.addColorStop(0.65, '#1249b8');
  bg.addColorStop(1, '#0b2f80');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Dark navy geometric mountain layers across upper chest & back
  ctx.fillStyle = 'rgba(11, 44, 122, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, 210);
  ctx.lineTo(80, 75);
  ctx.lineTo(165, 160);
  ctx.lineTo(256, 55);
  ctx.lineTo(350, 155);
  ctx.lineTo(435, 70);
  ctx.lineTo(512, 185);
  ctx.lineTo(512, 260);
  ctx.lineTo(0, 260);
  ctx.closePath();
  ctx.fill();

  // Flowing cyan/sky-blue stylized wave lines across lower skirt (matching Karol photo!)
  const drawWaves = (offsetX: number) => {
    ctx.save();
    ctx.translate(offsetX, 0);
    for (let row = 0; row < 8; row++) {
      const yBase = 345 + row * 22;
      ctx.strokeStyle = row % 2 === 0 ? 'rgba(66, 200, 250, 0.85)' : 'rgba(26, 130, 224, 0.72)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-20, yBase);
      ctx.bezierCurveTo(60, yBase - 38, 120, yBase + 34, 195, yBase - 14);
      ctx.bezierCurveTo(235, yBase - 38, 255, yBase + 22, 275, yBase);
      ctx.stroke();
    }
    ctx.restore();
  };
  drawWaves(0);
  drawWaves(256);

  // Two crisp white SIELANA circular emblems: one on FRONT (u=0.25 -> x=128) and one on BACK (u=0.75 -> x=384)
  drawSielanaCircleLogo(ctx, 128, 258, 86, '#ffffff', '#ffffff');
  drawSielanaCircleLogo(ctx, 384, 258, 86, '#ffffff', '#ffffff');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/**
 * KAROL'S SIGNATURE GRADIENT ATHLETIC SKI TIGHTS (cobalt blue -> midnight black -> bright coral-orange halftone fade!)
 */
function createKarolGradientTightsTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#1854c4'); // Cobalt blue thigh
  grad.addColorStop(0.42, '#102f7a');
  grad.addColorStop(0.58, '#0c1122'); // Dark knee
  grad.addColorStop(0.76, '#c94426');
  grad.addColorStop(1.0, '#ff6a3d'); // Bright neon coral-orange shin!
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  // Geometric halftone dot pattern transitioning from knee to coral shin (just like the photo!)
  for (let y = 148; y < 252; y += 7) {
    const t = (y - 148) / 104;
    ctx.fillStyle = t < 0.5 ? 'rgba(255, 110, 68, 0.75)' : 'rgba(15, 22, 42, 0.35)';
    const r = t < 0.5 ? 1.2 + t * 2.4 : 2.6 - (t - 0.5) * 3.0;
    for (let x = 4; x < 128; x += 8) {
      const ox = (Math.floor(y / 7) % 2) * 4;
      ctx.beginPath();
      ctx.arc(x + ox, y, Math.max(0.6, r), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * MARYSIA'S TWO-TONE CHARCOAL RAGLAN HOODIE TORSO TEXTURE (front chest print + back SIELANA emblem!)
 */
function createMarysiaHoodieTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep charcoal-anthracite hoodie base
  ctx.fillStyle = '#252830';
  ctx.fillRect(0, 0, 512, 512);

  // Authentic light heather grey raglan shoulder triangles wrapping cleanly from collar down to armpits!
  ctx.fillStyle = '#cfd4da';
  // Left shoulder seam (around x=0 / x=512) and right shoulder seam (around x=256)
  for (const cx of [0, 256, 512]) {
    ctx.beginPath();
    ctx.moveTo(cx - 56, 0);
    ctx.lineTo(cx + 56, 0);
    ctx.lineTo(cx + 40, 175);
    ctx.lineTo(cx - 40, 175);
    ctx.closePath();
    ctx.fill();
  }

  // Soft fabric fold shading
  const shade = ctx.createLinearGradient(0, 0, 0, 512);
  shade.addColorStop(0, 'rgba(255,255,255,0.06)');
  shade.addColorStop(0.5, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 512, 512);

  // Front (x=128): Vintage cream-white chest print matching Marysia's photo + subtle hoodie drawstrings
  ctx.strokeStyle = '#d8dce3';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(114, 14);
  ctx.lineTo(112, 108);
  ctx.moveTo(142, 14);
  ctx.lineTo(144, 108);
  ctx.stroke();

  ctx.fillStyle = 'rgba(235, 239, 245, 0.9)';
  ctx.font = '900 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('SIELANA', 128, 178);
  ctx.fillStyle = 'rgba(208, 214, 224, 0.78)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('winter vibes', 128, 206);

  // Kangaroo pocket front seam + hand openings
  ctx.fillStyle = 'rgba(18, 20, 25, 0.28)';
  ctx.beginPath();
  ctx.moveTo(58, 415);
  ctx.lineTo(76, 315);
  ctx.lineTo(180, 315);
  ctx.lineTo(198, 415);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(12, 14, 18, 0.65)';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Back (x=384): Clean Sielana circular emblem so she shines as a Sielana snowboard instructor!
  drawSielanaCircleLogo(ctx, 384, 238, 72, 'rgba(238,241,245,0.9)', '#eef1f5');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/**
 * REAL SIELANA KIDS MULTI-COLOR TUNIC BIB TEXTURE (directly from uploaded kids photo!):
 * Deep indigo-violet base, golden-amber & mint-green & sky-cyan abstract mountains,
 * yellow double-ring circle with cyan sun behind peaks + yellow SIELANA,
 * flowing gold/cyan/raspberry waves along the bottom skirt!
 */
function createKidSielanaBibTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep indigo-violet base matching the photo
  ctx.fillStyle = '#25287c';
  ctx.fillRect(0, 0, 512, 512);

  // Paint the vibrant mountain shapes on BOTH front (x=0..256) and back (x=256..512)
  const paintSide = (ox: number) => {
    ctx.save();
    ctx.translate(ox, 0);

    // Golden-orange top-left peak
    ctx.fillStyle = '#f29f29';
    ctx.beginPath();
    ctx.moveTo(6, 44);
    ctx.lineTo(106, 98);
    ctx.lineTo(28, 178);
    ctx.lineTo(6, 152);
    ctx.closePath();
    ctx.fill();

    // Pastel mint-green ridge below left
    ctx.fillStyle = '#9ad489';
    ctx.beginPath();
    ctx.moveTo(14, 168);
    ctx.lineTo(118, 212);
    ctx.lineTo(54, 298);
    ctx.lineTo(10, 260);
    ctx.closePath();
    ctx.fill();

    // Bright sky-cyan curved mountain sweep on the right
    ctx.fillStyle = '#28a8e2';
    ctx.beginPath();
    ctx.moveTo(160, 72);
    ctx.quadraticCurveTo(246, 118, 248, 232);
    ctx.quadraticCurveTo(242, 310, 174, 326);
    ctx.quadraticCurveTo(202, 224, 158, 150);
    ctx.closePath();
    ctx.fill();

    // Intricate flowing wave curls along bottom skirt (gold, cyan, raspberry-magenta!)
    for (let i = 0; i < 6; i++) {
      const y = 372 + i * 22;
      ctx.strokeStyle = i < 2 ? '#f5b858' : i < 4 ? '#38bdf8' : '#e11d74';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(64, y - 34, 128, y + 32, 192, y - 16);
      ctx.bezierCurveTo(222, y - 32, 242, y + 18, 256, y);
      ctx.stroke();
    }

    // Bottom raspberry-magenta wave swell accent
    ctx.fillStyle = 'rgba(219, 39, 119, 0.52)';
    ctx.beginPath();
    ctx.moveTo(96, 512);
    ctx.quadraticCurveTo(148, 412, 206, 512);
    ctx.closePath();
    ctx.fill();

    // Yellow double-ring SIELANA circle with cyan sun circle!
    drawSielanaCircleLogo(ctx, 128, 262, 82, '#f5de69', '#f5de69', '#28a8e2');

    ctx.restore();
  };

  paintSide(0);
  paintSide(256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/** Original copyright-free Frost Heart / SIELANA snowboard topsheet */
function createOriginalBoardTopsheet(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 1024, 0);
  bg.addColorStop(0.0, '#070d29');
  bg.addColorStop(0.16, '#142666');
  bg.addColorStop(0.35, '#255296');
  bg.addColorStop(0.5, '#52a3cf');
  bg.addColorStop(0.65, '#255296');
  bg.addColorStop(0.84, '#142666');
  bg.addColorStop(1.0, '#070d29');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  const mist = ctx.createRadialGradient(512, 128, 12, 512, 128, 290);
  mist.addColorStop(0, 'rgba(210, 245, 255, 0.52)');
  mist.addColorStop(0.5, 'rgba(115, 200, 245, 0.2)');
  mist.addColorStop(1, 'rgba(12, 24, 68, 0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 0, 1024, 256);

  const drawFrostHalf = (dir: 1 | -1) => {
    ctx.save();
    ctx.translate(512, 128);
    ctx.scale(dir, 1);

    ctx.strokeStyle = 'rgba(165, 224, 255, 0.55)';
    ctx.lineWidth = 4;
    for (let k = 0; k < 4; k++) {
      const x = 140 + k * 66;
      ctx.beginPath();
      ctx.moveTo(x - 28, -68 + k * 8);
      ctx.lineTo(x + 28, 0);
      ctx.lineTo(x - 28, 68 - k * 8);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(462, 0);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SIELANA', 0, 0);
    ctx.restore();
    ctx.restore();
  };

  drawFrostHalf(1);
  drawFrostHalf(-1);

  ctx.save();
  ctx.translate(512, 128);
  ctx.fillStyle = 'rgba(204, 242, 255, 0.94)';
  ctx.shadowColor = '#7dd3fc';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(32, 0);
  ctx.bezierCurveTo(32, -30, -4, -40, -28, -12);
  ctx.bezierCurveTo(-44, 0, -28, 12, -28, 12);
  ctx.bezierCurveTo(-4, 40, 32, 30, 32, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createOriginalBoardBase(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#080b12';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = '#e04631';
  ctx.lineWidth = 12;
  for (const cx of [115, 909]) {
    const dir = cx < 512 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(cx - dir * 32, 54);
    ctx.lineTo(cx + dir * 26, 128);
    ctx.lineTo(cx - dir * 32, 202);
    ctx.stroke();
  }

  ctx.fillStyle = '#22d3ee';
  ctx.shadowColor = '#22d3ee';
  ctx.shadowBlur = 12;
  ctx.font = '900 128px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SIELANA', 512, 132);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Karol's sleek alpine blue + coral-red racing skis */
function createKarolSkiTopsheet(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e1b33';
  ctx.fillRect(0, 0, 512, 96);

  ctx.fillStyle = '#1854c4';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(310, 0);
  ctx.lineTo(240, 96);
  ctx.lineTo(0, 96);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ff643c';
  ctx.beginPath();
  ctx.moveTo(318, 0);
  ctx.lineTo(360, 0);
  ctx.lineTo(290, 96);
  ctx.lineTo(248, 96);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SIELANA', 132, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Marysia's iridescent purple-violet to emerald-teal mirrored goggles */
function createVioletGoggleLensTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 96);
  grad.addColorStop(0.0, '#1aa89c');
  grad.addColorStop(0.16, '#6526d4');
  grad.addColorStop(0.48, '#a855f7');
  grad.addColorStop(0.72, '#c084fc');
  grad.addColorStop(0.86, '#6d28d9');
  grad.addColorStop(1.0, '#16b5a3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  // Crisp glossy ski-goggle vertical sheen bars
  ctx.fillStyle = 'rgba(255,255,255,0.46)';
  ctx.beginPath();
  ctx.moveTo(46, 0);
  ctx.lineTo(106, 0);
  ctx.lineTo(66, 128);
  ctx.lineTo(20, 128);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(240, 252, 255, 0.28)';
  ctx.beginPath();
  ctx.moveTo(148, 0);
  ctx.lineTo(174, 0);
  ctx.lineTo(144, 128);
  ctx.lineTo(122, 128);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Kid's oversized warm amber-orange mirrored ski goggles (from photo 2 left kid!) */
function createAmberGoggleLensTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 256, 96);
  grad.addColorStop(0.0, '#c2410c');
  grad.addColorStop(0.35, '#f97316');
  grad.addColorStop(0.65, '#fbbf24');
  grad.addColorStop(1.0, '#ea580c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.beginPath();
  ctx.moveTo(52, 0);
  ctx.lineTo(96, 0);
  ctx.lineTo(62, 128);
  ctx.lineTo(26, 128);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSculptedSnowboardGeometry(): THREE.BufferGeometry {
  const len = 1.66;
  const halfLen = len * 0.5;
  const tipWidth = 0.31;
  const waistWidth = 0.265;

  const shape = new THREE.Shape();
  shape.moveTo(-halfLen + 0.16, -tipWidth * 0.5);
  shape.quadraticCurveTo(0, -waistWidth * 0.5, halfLen - 0.16, -tipWidth * 0.5);
  shape.absarc(halfLen - 0.16, 0, tipWidth * 0.5, -Math.PI / 2, Math.PI / 2, false);
  shape.quadraticCurveTo(0, waistWidth * 0.5, -halfLen + 0.16, tipWidth * 0.5);
  shape.absarc(-halfLen + 0.16, 0, tipWidth * 0.5, Math.PI / 2, (Math.PI * 3) / 2, false);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.rotateX(Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const absX = Math.abs(px);
    const lift = absX > 0.54 ? Math.pow((absX - 0.54) / (halfLen - 0.54), 2) * 0.085 : 0;
    pos.setY(i, py + lift + 0.038);
    uv.setXY(i, (px + halfLen) / len, (pz + tipWidth * 0.5) / tipWidth);
  }
  geo.rotateY(Math.PI / 2);
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createSculptedSkiGeometry(length = 1.72, width = 0.112): THREE.BufferGeometry {
  const halfLen = length * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-halfLen + 0.08, -width * 0.48);
  shape.quadraticCurveTo(0, -width * 0.36, halfLen - 0.12, -width * 0.5);
  shape.absarc(halfLen - 0.12, 0, width * 0.5, -Math.PI / 2, Math.PI / 2, false);
  shape.quadraticCurveTo(0, width * 0.36, -halfLen + 0.08, width * 0.48);
  shape.absarc(-halfLen + 0.08, 0, width * 0.48, Math.PI / 2, (Math.PI * 3) / 2, false);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 1,
    curveSegments: 8,
  });
  geo.rotateX(Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    let lift = 0;
    if (px > halfLen * 0.62) {
      lift = Math.pow((px - halfLen * 0.62) / (halfLen * 0.38), 2) * 0.11;
    } else if (px < -halfLen * 0.72) {
      lift = Math.pow((-px - halfLen * 0.72) / (halfLen * 0.28), 2) * 0.05;
    }
    pos.setY(i, py + lift + 0.026);
    uv.setXY(i, (px + halfLen) / length, (pz + width * 0.5) / width);
  }
  geo.rotateY(Math.PI / 2);
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/* ============================================================================
 *  INSTRUCTOR RIG: MARYSIA (SNOWBOARD) & KAROL (SKI)
 * ========================================================================== */

export class InstructorRig {
  public readonly root = new THREE.Group();
  public readonly spinGroup = new THREE.Group();
  public readonly flipGroup = new THREE.Group();

  private readonly gearGroup = new THREE.Group();
  private readonly bodyRig = new THREE.Group();
  private readonly hipsGroup = new THREE.Group();
  private readonly torsoGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();

  private readonly leftUpperLeg = new THREE.Group();
  private readonly leftLowerLeg = new THREE.Group();
  private readonly rightUpperLeg = new THREE.Group();
  private readonly rightLowerLeg = new THREE.Group();

  private readonly leftUpperArm = new THREE.Group();
  private readonly leftForeArm = new THREE.Group();
  private readonly rightUpperArm = new THREE.Group();
  private readonly rightForeArm = new THREE.Group();

  private readonly leftSkiPivot = new THREE.Group();
  private readonly rightSkiPivot = new THREE.Group();

  private readonly hairLeftUpper = new THREE.Group();
  private readonly hairLeftLower = new THREE.Group();
  private readonly hairRightUpper = new THREE.Group();
  private readonly hairRightLower = new THREE.Group();
  private readonly hairBackUpper = new THREE.Group();
  private readonly hairBackLower = new THREE.Group();

  private readonly textures: THREE.Texture[] = [];
  private profile: InstructorProfile;

  constructor(profile: InstructorProfile) {
    this.profile = profile;
    this.root.add(this.spinGroup);
    this.spinGroup.add(this.flipGroup);
    this.flipGroup.add(this.gearGroup);
    this.flipGroup.add(this.bodyRig);

    this.rebuild(profile);
  }

  public getProfile(): InstructorProfile {
    return this.profile;
  }

  public rebuild(profile: InstructorProfile): void {
    this.profile = profile;
    this.clearCurrentMeshes();

    if (profile.discipline === 'SNOWBOARD') {
      this.buildSnowboardGear();
    } else {
      this.buildSkiGear();
    }
    this.buildBody();
  }

  private clearCurrentMeshes(): void {
    const clear = (g: THREE.Group) => {
      while (g.children.length > 0) g.remove(g.children[0]);
    };
    clear(this.gearGroup);
    clear(this.bodyRig);
    clear(this.hipsGroup);
    clear(this.torsoGroup);
    clear(this.headGroup);
    clear(this.leftUpperLeg);
    clear(this.leftLowerLeg);
    clear(this.rightUpperLeg);
    clear(this.rightLowerLeg);
    clear(this.leftUpperArm);
    clear(this.leftForeArm);
    clear(this.rightUpperArm);
    clear(this.rightForeArm);
    clear(this.leftSkiPivot);
    clear(this.rightSkiPivot);
    clear(this.hairLeftUpper);
    clear(this.hairLeftLower);
    clear(this.hairRightUpper);
    clear(this.hairRightLower);
    clear(this.hairBackUpper);
    clear(this.hairBackLower);

    for (const t of this.textures) t.dispose();
    this.textures.length = 0;

    this.hipsGroup.rotation.set(0, 0, 0);
    this.torsoGroup.rotation.set(0, 0, 0);
    this.headGroup.rotation.set(0, 0, 0);
    this.leftUpperLeg.rotation.set(0, 0, 0);
    this.leftLowerLeg.rotation.set(0, 0, 0);
    this.rightUpperLeg.rotation.set(0, 0, 0);
    this.rightLowerLeg.rotation.set(0, 0, 0);
    this.leftUpperArm.rotation.set(0, 0, 0);
    this.leftForeArm.rotation.set(0, 0, 0);
    this.rightUpperArm.rotation.set(0, 0, 0);
    this.rightForeArm.rotation.set(0, 0, 0);
  }

  private buildSnowboardGear(): void {
    const topsheetTex = createOriginalBoardTopsheet();
    const baseTex = createOriginalBoardBase();
    this.textures.push(topsheetTex, baseTex);

    const coreGeo = createSculptedSnowboardGeometry();
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x0f1a3c, roughness: 0.35, metalness: 0.35, flatShading: true });
    const topMat = new THREE.MeshStandardMaterial({ map: topsheetTex, roughness: 0.28, metalness: 0.14 });
    const baseMat = new THREE.MeshStandardMaterial({ map: baseTex, roughness: 0.24, metalness: 0.2 });

    const core = new THREE.Mesh(coreGeo, [topMat, edgeMat]);
    core.castShadow = true;
    core.receiveShadow = true;
    this.gearGroup.add(core);

    const basePlane = new THREE.PlaneGeometry(1.56, 0.275, 10, 1);
    basePlane.rotateX(Math.PI / 2);
    const bPos = basePlane.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bPos.count; i++) {
      const px = bPos.getX(i);
      const absX = Math.abs(px);
      const lift = absX > 0.52 ? Math.pow((absX - 0.52) / 0.26, 2) * 0.072 : 0;
      bPos.setY(i, 0.004 + lift);
    }
    basePlane.rotateY(Math.PI / 2);
    basePlane.computeVertexNormals();
    this.gearGroup.add(new THREE.Mesh(basePlane, baseMat));

    const bindMat = new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.58, flatShading: true });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.35, flatShading: true });

    for (const [zPos, yaw] of [
      [-0.28, 0.24],
      [0.28, -0.2],
    ] as const) {
      const bind = new THREE.Group();
      bind.position.set(0, 0.048, zPos);
      bind.rotation.y = yaw;
      bind.add(new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.028, 0.145), bindMat));
      const hb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.076, 0.21, 6, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
        bindMat
      );
      hb.position.set(-0.1, 0.11, 0);
      hb.rotation.y = Math.PI / 2;
      hb.rotation.z = 0.18;
      bind.add(hb);
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.024, 0.025), accentMat);
      buckle.position.set(0.03, 0.105, 0.074);
      bind.add(buckle);
      this.gearGroup.add(bind);
    }
  }

  private buildSkiGear(): void {
    const skiTopTex = createKarolSkiTopsheet();
    this.textures.push(skiTopTex);

    const skiGeo = createSculptedSkiGeometry(1.74, 0.115);
    const topMat = new THREE.MeshStandardMaterial({ map: skiTopTex, roughness: 0.28, metalness: 0.2 });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.4, flatShading: true });
    const bindMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, flatShading: true });

    const setupSki = (pivot: THREE.Group, xOffset: number) => {
      pivot.position.set(xOffset, 0, 0);
      const skiMesh = new THREE.Mesh(skiGeo, [topMat, edgeMat]);
      skiMesh.castShadow = true;
      skiMesh.receiveShadow = true;
      pivot.add(skiMesh);

      const binding = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.042, 0.34), bindMat);
      binding.position.set(0, 0.044, 0.02);
      pivot.add(binding);
      this.gearGroup.add(pivot);
    };

    setupSki(this.leftSkiPivot, -0.165);
    setupSki(this.rightSkiPivot, 0.165);
  }

  private buildBody(): void {
    const isSki = this.profile.discipline === 'SKI';
    const isKarol = this.profile.id === 'karol';

    // Leg material: Karol wears his signature cobalt-to-coral gradient athletic tights! Marysia wears baggy matte black pants.
    let upperLegMat: THREE.MeshStandardMaterial;
    let lowerLegMat: THREE.MeshStandardMaterial;
    if (this.profile.hasGradientTights) {
      const gradTex = createKarolGradientTightsTexture();
      this.textures.push(gradTex);
      upperLegMat = new THREE.MeshStandardMaterial({ color: 0x164cb8, roughness: 0.65 });
      lowerLegMat = new THREE.MeshStandardMaterial({ map: gradTex, roughness: 0.62 });
    } else {
      const pantsMat = new THREE.MeshStandardMaterial({ color: this.profile.pantsColor, roughness: 0.84, flatShading: true });
      upperLegMat = pantsMat;
      lowerLegMat = pantsMat;
    }

    const bootMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.58, flatShading: true });
    const whiteStrapMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, flatShading: true });
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: this.profile.jacketSecondary,
      roughness: isKarol ? 0.36 : 0.76, // Glossy quilted puffer for Karol, soft fleece heather grey for Marysia
      metalness: isKarol ? 0.16 : 0.02,
      flatShading: true,
    });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.8, flatShading: true });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x13151c, roughness: 0.68, flatShading: true });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xecc4ae, roughness: 0.58, flatShading: true });
    const blushMat = new THREE.MeshStandardMaterial({ color: 0xe09b92, roughness: 0.65, flatShading: true });
    const lipMat = new THREE.MeshStandardMaterial({ color: 0xc97b76, roughness: 0.52, flatShading: true });
    const teethMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const hairMainMat = new THREE.MeshStandardMaterial({ color: this.profile.hairColor, roughness: 0.72, flatShading: true });
    const strapMat = new THREE.MeshStandardMaterial({ color: 0x16181e, roughness: 0.75, flatShading: true });
    const orangeLiningMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65, flatShading: true });

    // === HIPS & ARTICULATED LEGS ===
    this.hipsGroup.position.set(0, 0.85, 0);
    this.bodyRig.add(this.hipsGroup);

    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.195, 0.2, 8), upperLegMat);
    pelvis.scale.set(isSki ? 1.18 : 0.86, 1, isSki ? 0.84 : 1.36);
    pelvis.castShadow = true;
    this.hipsGroup.add(pelvis);

    const legR = isKarol ? 0.086 : 0.114; // Athletic fitted tights for Karol vs baggy snowboard pants for Marysia!
    const buildLeg = (upper: THREE.Group, lower: THREE.Group, xPos: number, zPos: number) => {
      upper.position.set(xPos, -0.04, zPos);
      this.hipsGroup.add(upper);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(legR, legR * 0.92, 0.38, 10), upperLegMat);
      thigh.position.set(0, -0.18, 0);
      thigh.castShadow = true;
      upper.add(thigh);

      const knee = new THREE.Mesh(new THREE.SphereGeometry(legR * 0.9, 8, 6), upperLegMat);
      knee.position.set(0, -0.37, 0);
      upper.add(knee);

      lower.position.set(0, -0.37, 0);
      upper.add(lower);

      const shin = new THREE.Mesh(
        new THREE.CylinderGeometry(legR * 0.88, isKarol ? legR * 0.76 : legR * 1.12, 0.35, 10),
        lowerLegMat
      );
      shin.position.set(0, -0.175, 0);
      shin.castShadow = true;
      lower.add(shin);

      const bootGroup = new THREE.Group();
      if (isSki) bootGroup.rotation.y = Math.PI / 2;
      const bootBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.135, 0.12), bootMat);
      bootBody.position.set(0.035, -0.36, 0);
      bootBody.castShadow = true;
      bootGroup.add(bootBody);
      const bootToe = new THREE.Mesh(new THREE.SphereGeometry(0.064, 7, 6), bootMat);
      bootToe.scale.set(1.15, 0.85, 0.92);
      bootToe.position.set(0.145, -0.375, 0);
      bootGroup.add(bootToe);

      // Karol's crisp white boot cuff strap (matching his photo!)
      if (isKarol) {
        const bootStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.042, 8), whiteStrapMat);
        bootStrap.position.set(-0.01, -0.295, 0);
        bootGroup.add(bootStrap);
      }
      lower.add(bootGroup);
    };

    if (isSki) {
      buildLeg(this.leftUpperLeg, this.leftLowerLeg, -0.165, 0);
      buildLeg(this.rightUpperLeg, this.rightLowerLeg, 0.165, 0);
    } else {
      buildLeg(this.leftUpperLeg, this.leftLowerLeg, 0, -0.25);
      buildLeg(this.rightUpperLeg, this.rightLowerLeg, 0, 0.25);
    }

    // === TORSO ===
    this.torsoGroup.position.set(0, 0.08, 0);
    this.torsoGroup.rotation.y = isSki ? Math.PI / 2 : 0.56;
    this.hipsGroup.add(this.torsoGroup);

    if (this.profile.hasBlueSielanaBib) {
      // === KAROL'S ICONIC ROYAL-BLUE SIELANA LONG OVER-BIB + ORANGE-LINED BLACK PUFFER COLLAR ===
      const bibTex = createKarolBlueBibTexture();
      this.textures.push(bibTex);
      const bibMat = new THREE.MeshStandardMaterial({ map: bibTex, roughness: 0.65 });

      // Flared sleeveless tunic bib draping cleanly down over Karol's upper thighs!
      // CylinderGeometry u=0.25 is +X (front chest) and u=0.75 is -X (back) when rotation.y = 0!
      const bibMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.255, 0.72, 16, 1, false), bibMat);
      bibMesh.scale.set(0.76, 1, 1.12);
      bibMesh.position.set(0, 0.21, 0);
      bibMesh.castShadow = true;
      this.torsoGroup.add(bibMesh);

      // Puffer jacket dark collar + vivid bright orange hood lining peeking around neck!
      const darkCollar = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.04, 7, 12), sleeveMat);
      darkCollar.rotation.x = Math.PI / 2;
      darkCollar.position.set(0, 0.56, 0);
      this.torsoGroup.add(darkCollar);

      const orangeCollar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.026, 6, 12), orangeLiningMat);
      orangeCollar.rotation.x = Math.PI / 2;
      orangeCollar.position.set(0.01, 0.575, 0);
      this.torsoGroup.add(orangeCollar);

      const pufferHood = new THREE.Mesh(new THREE.SphereGeometry(0.125, 8, 6), sleeveMat);
      pufferHood.scale.set(0.84, 0.56, 1.12);
      pufferHood.position.set(-0.13, 0.54, 0);
      this.torsoGroup.add(pufferHood);
    } else {
      // === MARYSIA'S TWO-TONE CHARCOAL/HEATHER-GREY RAGLAN HOODIE + DUSTY MAUVE SLING BAG ===
      const hoodieTex = createMarysiaHoodieTexture();
      this.textures.push(hoodieTex);
      const hoodieMat = new THREE.MeshStandardMaterial({ map: hoodieTex, roughness: 0.8 });

      // Sculpted slightly tapered feminine oversized hoodie torso
      const torsoCore = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.205, 0.54, 18), hoodieMat);
      torsoCore.scale.set(0.74, 1, 1.1);
      torsoCore.position.set(0, 0.27, 0);
      torsoCore.castShadow = true;
      this.torsoGroup.add(torsoCore);

      const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.204, 0.196, 0.062, 14), cuffMat);
      hem.scale.set(0.75, 1, 1.11);
      hem.position.set(0, 0.02, 0);
      this.torsoGroup.add(hem);

      // Light heather grey collar & soft rounded hood behind neck
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.035, 8, 14), sleeveMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.545, 0);
      this.torsoGroup.add(collar);

      const hoodBack = new THREE.Mesh(new THREE.SphereGeometry(0.122, 10, 8), sleeveMat);
      hoodBack.scale.set(0.84, 0.6, 1.14);
      hoodBack.position.set(-0.132, 0.525, 0);
      hoodBack.castShadow = true;
      this.torsoGroup.add(hoodBack);

      // Sculpted curved crescent crossbody sling bag (nerka) in dusty mauve/plum (exact Photo 1 shape!)
      if (this.profile.hasSlingBag) {
        const slingMat = new THREE.MeshStandardMaterial({
          color: this.profile.slingColor ?? 0x7b626c,
          roughness: 0.72,
          flatShading: false,
        });
        const strapFront = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.54, 0.044), strapMat);
        strapFront.position.set(0.145, 0.3, 0.01);
        strapFront.rotation.x = 0.64;
        this.torsoGroup.add(strapFront);

        const strapBack = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.54, 0.044), strapMat);
        strapBack.position.set(-0.148, 0.3, 0.01);
        strapBack.rotation.x = -0.64;
        this.torsoGroup.add(strapBack);

        // Smooth organic crescent banana pouch curving naturally across Marysia's chest!
        const bagCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.155, 0.31, -0.115),
          new THREE.Vector3(0.195, 0.22, 0.0),
          new THREE.Vector3(0.16, 0.14, 0.12),
        ]);
        const bagGeo = new THREE.TubeGeometry(bagCurve, 12, 0.064, 8, false);
        const bagMesh = new THREE.Mesh(bagGeo, slingMat);
        bagMesh.scale.set(0.82, 1.0, 1.05);
        bagMesh.castShadow = true;
        this.torsoGroup.add(bagMesh);

        // Zipper seam + small dark brand tag on the sling bag
        const zipLine = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, 0.19), strapMat);
        zipLine.position.set(0.205, 0.24, 0.0);
        zipLine.rotation.x = 0.66;
        this.torsoGroup.add(zipLine);

        const tag = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.032, 0.044), strapMat);
        tag.position.set(0.205, 0.19, 0.04);
        tag.rotation.x = 0.66;
        this.torsoGroup.add(tag);
      }
    }

    // Shoulders
    for (const side of [-1, 1] as const) {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.112, 8, 6), sleeveMat);
      shoulder.scale.set(0.95, 0.9, 1.08);
      shoulder.position.set(0, 0.49, side * 0.215);
      shoulder.castShadow = true;
      this.torsoGroup.add(shoulder);
    }

    // === ARMS + QUILTED PUFFER RINGS (KAROL) / HEATHER RAGLAN SLEEVES (MARYSIA) + GLOVES/MITTENS ===
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.28, metalness: 0.75, flatShading: true });
    const basketMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7, flatShading: true });

    const buildArm = (upper: THREE.Group, fore: THREE.Group, side: -1 | 1) => {
      upper.position.set(0, 0.48, side * 0.245);
      this.torsoGroup.add(upper);

      if (isKarol) {
        // Segmented quilted black puffer jacket sleeves!
        for (let b = 0; b < 3; b++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 6), sleeveMat);
          puff.scale.set(0.96, 0.65, 0.96);
          puff.position.set(0, -0.06 - b * 0.085, 0);
          puff.castShadow = true;
          upper.add(puff);
        }
      } else {
        const upperSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.072, 0.27, 8), sleeveMat);
        upperSleeve.position.set(0, -0.13, 0);
        upperSleeve.castShadow = true;
        upper.add(upperSleeve);
      }

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.068, 7, 6), sleeveMat);
      elbow.position.set(0, -0.265, 0);
      upper.add(elbow);

      fore.position.set(0, -0.265, 0);
      upper.add(fore);

      if (isKarol) {
        for (let b = 0; b < 3; b++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(0.072 - b * 0.004, 8, 6), sleeveMat);
          puff.scale.set(0.95, 0.62, 0.95);
          puff.position.set(0, -0.055 - b * 0.078, 0);
          puff.castShadow = true;
          fore.add(puff);
        }
      } else {
        const lowerSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.24, 8), sleeveMat);
        lowerSleeve.position.set(0, -0.12, 0);
        lowerSleeve.castShadow = true;
        fore.add(lowerSleeve);
      }

      const wristCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.042, 7), cuffMat);
      wristCuff.position.set(0, -0.235, 0);
      fore.add(wristCuff);

      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), gloveMat);
      glove.scale.set(0.95, 1.32, 0.78);
      glove.position.set(0, -0.305, 0);
      glove.castShadow = true;
      fore.add(glove);

      if (isSki) {
        // Sleek silver metallic poles with black/orange strap (matching Karol's photo!)
        const pole = new THREE.Group();
        pole.position.set(0.02, -0.31, 0);
        pole.rotation.z = -1.12;
        pole.add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.14, 6), strapMat));
        const strapAccent = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.09, 0.03), orangeLiningMat);
        strapAccent.position.set(0.02, -0.02, 0);
        pole.add(strapAccent);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.008, 1.08, 5), poleMat);
        shaft.position.set(0, -0.53, 0);
        pole.add(shaft);
        const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.015, 7), basketMat);
        basket.position.set(0, -0.98, 0);
        pole.add(basket);
        fore.add(pole);
      }
    };

    buildArm(this.leftUpperArm, this.leftForeArm, -1);
    buildArm(this.rightUpperArm, this.rightForeArm, 1);

    // === HEAD, FACE, HEADWEAR & HAIR ===
    this.headGroup.position.set(0.02, 0.62, 0);
    this.headGroup.rotation.y = isSki ? 0 : Math.PI / 2 - 0.56;
    this.torsoGroup.add(this.headGroup);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.066, 0.1, 8), skinMat);
    neck.position.set(0, -0.02, 0);
    this.headGroup.add(neck);

    const face = new THREE.Mesh(new THREE.SphereGeometry(0.134, 14, 12), skinMat);
    face.scale.set(0.92, 1.06, 0.94);
    face.position.set(0, 0.12, -0.008);
    face.castShadow = true;
    this.headGroup.add(face);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.042, 5), skinMat);
    nose.rotation.x = -Math.PI * 0.42;
    nose.position.set(0, 0.108, -0.132);
    this.headGroup.add(nose);

    if (isKarol) {
      // Big cheerful open smile matching Karol's photo!
      const smileBg = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), lipMat);
      smileBg.scale.set(1.45, 0.68, 0.45);
      smileBg.position.set(0, 0.062, -0.114);
      this.headGroup.add(smileBg);

      const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.016, 0.015), teethMat);
      teeth.position.set(0, 0.068, -0.125);
      this.headGroup.add(teeth);
    } else {
      const lips = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), lipMat);
      lips.scale.set(1.38, 0.48, 0.55);
      lips.position.set(0, 0.064, -0.116);
      this.headGroup.add(lips);
    }

    for (const side of [-1, 1] as const) {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 5), blushMat);
      cheek.scale.set(1.1, 0.65, 0.4);
      cheek.position.set(side * 0.062, 0.092, -0.105);
      this.headGroup.add(cheek);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), strapMat);
      eye.position.set(side * 0.044, 0.132, -0.118);
      this.headGroup.add(eye);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.008, 0.01), hairMainMat);
      brow.position.set(side * 0.044, 0.154, -0.116);
      this.headGroup.add(brow);
    }

    if (this.profile.hasBeard) {
      // Trimmed warm light-brown beard & stubble wrapping Karol's jawline
      const beardMat = new THREE.MeshStandardMaterial({ color: 0x7a5138, roughness: 0.88, flatShading: true });
      const jawBeard = new THREE.Mesh(
        new THREE.SphereGeometry(0.126, 10, 8, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48),
        beardMat
      );
      jawBeard.scale.set(0.95, 0.96, 0.94);
      jawBeard.position.set(0, 0.104, -0.012);
      this.headGroup.add(jawBeard);
    }

    if (this.profile.headwear === 'headband') {
      // === KAROL'S DARK ATHLETIC HEADBAND + SHORT DARK BROWN HAIR ===
      const headbandMat = new THREE.MeshStandardMaterial({ color: 0x102120, roughness: 0.72, flatShading: true });
      const headband = new THREE.Mesh(new THREE.CylinderGeometry(0.134, 0.136, 0.072, 14), headbandMat);
      headband.scale.set(0.96, 1, 0.98);
      headband.position.set(0, 0.19, -0.004);
      headband.rotation.x = 0.14;
      this.headGroup.add(headband);

      // Crisp white lettering bar on the right temple of Karol's headband (matching photo!)
      const bandStripe = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.018, 0.015), whiteStrapMat);
      bandStripe.position.set(-0.088, 0.184, -0.098);
      bandStripe.rotation.y = 0.62;
      this.headGroup.add(bandStripe);

      // Short textured brown hair above headband
      const hairCrown = new THREE.Mesh(
        new THREE.SphereGeometry(0.136, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.46),
        hairMainMat
      );
      hairCrown.scale.set(0.96, 0.92, 0.98);
      hairCrown.position.set(0, 0.188, -0.002);
      hairCrown.castShadow = true;
      this.headGroup.add(hairCrown);
    } else {
      // === MARYSIA'S MATTE CHARCOAL HELMET + OVERSIZED VIOLET-TEAL MIRRORED GOGGLES ===
      const helmetMat = new THREE.MeshStandardMaterial({
        color: this.profile.helmetColor,
        roughness: 0.42,
        metalness: 0.12,
        flatShading: true,
      });
      const helmetDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.164, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
        helmetMat
      );
      helmetDome.position.set(0, 0.158, 0.008);
      helmetDome.rotation.x = 0.16;
      helmetDome.castShadow = true;
      this.headGroup.add(helmetDome);

      const helmetBackShell = new THREE.Mesh(
        new THREE.SphereGeometry(0.158, 12, 8, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.35, Math.PI * 0.45),
        helmetMat
      );
      helmetBackShell.rotation.y = Math.PI;
      helmetBackShell.position.set(0, 0.148, 0.015);
      this.headGroup.add(helmetBackShell);

      for (const side of [-1, 1] as const) {
        const earPad = new THREE.Mesh(new THREE.SphereGeometry(0.062, 7, 6), helmetMat);
        earPad.scale.set(0.55, 1.15, 0.92);
        earPad.position.set(side * 0.144, 0.092, 0.018);
        this.headGroup.add(earPad);
      }

      const chinStrap = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.009, 5, 10, Math.PI), strapMat);
      chinStrap.rotation.z = Math.PI;
      chinStrap.position.set(0, 0.065, -0.005);
      this.headGroup.add(chinStrap);

      const goggleStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.056, 14, 1, true), strapMat);
      goggleStrap.position.set(0, 0.188, 0.012);
      this.headGroup.add(goggleStrap);

      const tealClipMat = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.45, flatShading: true });
      for (const side of [-1, 1] as const) {
        const clip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.048, 0.072), tealClipMat);
        clip.position.set(side * 0.164, 0.188, -0.02);
        this.headGroup.add(clip);
      }

      // Oversized iridescent purple-violet cylindrical goggles resting slightly high on brow (exact Photo 1 look!)
      const goggleTex = createVioletGoggleLensTexture();
      this.textures.push(goggleTex);
      const goggleLensMat = new THREE.MeshStandardMaterial({
        map: goggleTex,
        roughness: 0.08,
        metalness: 0.65,
        emissive: new THREE.Color(0x5b21b6),
        emissiveIntensity: 0.35,
      });
      const goggleFrameMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.45, flatShading: true });
      const visorArc = Math.PI * 0.72;
      const goggleFrame = new THREE.Mesh(
        new THREE.CylinderGeometry(0.184, 0.184, 0.126, 16, 1, true, Math.PI - visorArc / 2, visorArc),
        goggleFrameMat
      );
      goggleFrame.position.set(0, 0.198, 0.006);
      this.headGroup.add(goggleFrame);

      const goggleLens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.19, 0.112, 16, 1, true, Math.PI - (visorArc * 0.94) / 2, visorArc * 0.94),
        goggleLensMat
      );
      goggleLens.position.set(0, 0.198, 0.006);
      this.headGroup.add(goggleLens);
    }

    // === MARYSIA'S LUSH SILKY WAVY DARK BROWN HAIR (organic CatmullRom TubeGeometry curls!) ===
    if (this.profile.hairStyle === 'longWavy') {
      const silkyHairMat = new THREE.MeshStandardMaterial({
        color: this.profile.hairColor,
        roughness: 0.58,
        flatShading: false,
      });
      const silkyHiMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(this.profile.hairColor).offsetHSL(0, 0.04, 0.08),
        roughness: 0.55,
        flatShading: false,
      });

      const buildOrganicWaveLocks = (
        upper: THREE.Group,
        lower: THREE.Group,
        sideSign: number, // -1 left, 0 back, +1 right
        isBack: boolean
      ) => {
        const strandCount = isBack ? 3 : 2;
        for (let s = 0; s < strandCount; s++) {
          const offsetX = isBack ? (s - 1) * 0.068 : sideSign * s * 0.028;
          const offsetZ = isBack ? (s === 1 ? 0.015 : 0) : -s * 0.022;
          const radius = isBack ? 0.046 : 0.042 - s * 0.006;

          const upperCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(offsetX, 0.01, offsetZ),
            new THREE.Vector3(offsetX + sideSign * 0.024, -0.09, offsetZ - (isBack ? -0.015 : 0.018)),
            new THREE.Vector3(offsetX + sideSign * 0.008, -0.18, offsetZ - (isBack ? -0.025 : 0.005)),
            new THREE.Vector3(offsetX + sideSign * 0.026, -0.26, offsetZ - (isBack ? -0.018 : 0.024)),
          ]);
          const uMesh = new THREE.Mesh(
            new THREE.TubeGeometry(upperCurve, 10, radius, 7, false),
            s % 2 === 0 ? silkyHairMat : silkyHiMat
          );
          uMesh.castShadow = true;
          upper.add(uMesh);

          const lowerCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(offsetX + sideSign * 0.024, 0, offsetZ),
            new THREE.Vector3(offsetX + sideSign * 0.004, -0.1, offsetZ + 0.018),
            new THREE.Vector3(offsetX + sideSign * 0.022, -0.2, offsetZ - 0.012),
            new THREE.Vector3(offsetX + sideSign * 0.006, -0.29, offsetZ + 0.008),
          ]);
          const lMesh = new THREE.Mesh(
            new THREE.TubeGeometry(lowerCurve, 10, radius * 0.82, 7, false),
            s % 2 === 0 ? silkyHiMat : silkyHairMat
          );
          lMesh.castShadow = true;
          lower.add(lMesh);

          // Soft tapered wave tip
          const tip = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.82, 0.11, 7), silkyHairMat);
          tip.rotation.x = Math.PI;
          tip.position.set(offsetX + sideSign * 0.006, -0.34, offsetZ + 0.008);
          lower.add(tip);
        }
        lower.position.set(0, -0.25, isBack ? 0.018 : -0.02);
        upper.add(lower);
      };

      // Framing left & right wavy locks draping gracefully forward over Marysia's collarbones & raglan shoulders!
      this.hairLeftUpper.position.set(-0.112, 0.075, -0.012);
      buildOrganicWaveLocks(this.hairLeftUpper, this.hairLeftLower, -1, false);

      this.hairRightUpper.position.set(0.112, 0.075, -0.012);
      buildOrganicWaveLocks(this.hairRightUpper, this.hairRightLower, 1, false);

      // Lush 3-strand flowing wavy back cascade
      this.hairBackUpper.position.set(0, 0.078, 0.122);
      buildOrganicWaveLocks(this.hairBackUpper, this.hairBackLower, 0, true);

      this.headGroup.add(this.hairLeftUpper, this.hairRightUpper, this.hairBackUpper);
    }
  }

  public updatePose(p: RiderPoseInput): void {
    const smooth = 1 - Math.exp(-12 * p.dt);
    const isSki = this.profile.discipline === 'SKI';

    if (p.wipeout) {
      const t = Math.min(p.wipeoutTime, 1.5);
      this.hipsGroup.position.y = THREE.MathUtils.lerp(this.hipsGroup.position.y, 0.38, smooth);
      this.bodyRig.rotation.z = THREE.MathUtils.lerp(this.bodyRig.rotation.z, 1.25, smooth);
      this.bodyRig.rotation.x = THREE.MathUtils.lerp(this.bodyRig.rotation.x, -0.7 + Math.sin(t * 9) * 0.12, smooth);
      this.leftUpperArm.rotation.z = THREE.MathUtils.lerp(this.leftUpperArm.rotation.z, 1.35, smooth);
      this.rightUpperArm.rotation.z = THREE.MathUtils.lerp(this.rightUpperArm.rotation.z, -1.35, smooth);
      return;
    }

    this.bodyRig.rotation.z = THREE.MathUtils.lerp(this.bodyRig.rotation.z, 0, smooth);
    this.bodyRig.rotation.x = THREE.MathUtils.lerp(this.bodyRig.rotation.x, 0, smooth);

    const targetCrouch = p.grabbing ? 0.92 : p.crouch;
    this.hipsGroup.position.y = THREE.MathUtils.lerp(this.hipsGroup.position.y, 0.86 - targetCrouch * 0.25, smooth);

    const thighBend = 0.18 + targetCrouch * 0.56;
    const kneeBend = -0.34 - targetCrouch * 1.02;

    if (isSki) {
      this.leftUpperLeg.rotation.x = THREE.MathUtils.lerp(this.leftUpperLeg.rotation.x, thighBend, smooth);
      this.leftLowerLeg.rotation.x = THREE.MathUtils.lerp(this.leftLowerLeg.rotation.x, kneeBend, smooth);
      this.rightUpperLeg.rotation.x = THREE.MathUtils.lerp(this.rightUpperLeg.rotation.x, thighBend, smooth);
      this.rightLowerLeg.rotation.x = THREE.MathUtils.lerp(this.rightLowerLeg.rotation.x, kneeBend, smooth);

      const skiRoll = p.inAir ? (p.grabbing ? 0.35 : 0) : -p.carveAmount * 0.44;
      this.leftSkiPivot.rotation.z = THREE.MathUtils.lerp(this.leftSkiPivot.rotation.z, skiRoll, smooth);
      this.rightSkiPivot.rotation.z = THREE.MathUtils.lerp(this.rightSkiPivot.rotation.z, skiRoll, smooth);
      const skiCross = p.grabbing && p.inAir ? 0.38 : 0;
      this.leftSkiPivot.rotation.y = THREE.MathUtils.lerp(this.leftSkiPivot.rotation.y, skiCross, smooth);
      this.rightSkiPivot.rotation.y = THREE.MathUtils.lerp(this.rightSkiPivot.rotation.y, -skiCross, smooth);

      this.torsoGroup.rotation.z = THREE.MathUtils.lerp(this.torsoGroup.rotation.z, -0.14 - targetCrouch * 0.28, smooth);
      this.torsoGroup.rotation.x = THREE.MathUtils.lerp(
        this.torsoGroup.rotation.x,
        p.grinding ? p.grindBalance * 0.42 : -p.carveAmount * 0.36,
        smooth
      );
    } else {
      this.leftUpperLeg.rotation.z = THREE.MathUtils.lerp(this.leftUpperLeg.rotation.z, thighBend, smooth);
      this.leftLowerLeg.rotation.z = THREE.MathUtils.lerp(this.leftLowerLeg.rotation.z, kneeBend, smooth);
      this.rightUpperLeg.rotation.z = THREE.MathUtils.lerp(this.rightUpperLeg.rotation.z, thighBend, smooth);
      this.rightLowerLeg.rotation.z = THREE.MathUtils.lerp(this.rightLowerLeg.rotation.z, kneeBend, smooth);

      this.torsoGroup.rotation.z = THREE.MathUtils.lerp(
        this.torsoGroup.rotation.z,
        p.inAir ? (p.grabbing ? -0.46 : -0.12) : -p.carveAmount * 0.34 - targetCrouch * 0.22,
        smooth
      );
      this.torsoGroup.rotation.x = THREE.MathUtils.lerp(
        this.torsoGroup.rotation.x,
        p.grinding ? p.grindBalance * 0.42 : -p.carveAmount * 0.16,
        smooth
      );
    }

    let lUpperX = isSki ? -0.34 : -0.42 - p.carveAmount * 0.22;
    let rUpperX = isSki ? 0.34 : 0.42 - p.carveAmount * 0.22;
    let lUpperZ = isSki ? 0.48 + targetCrouch * 0.3 : 0.16 + targetCrouch * 0.28;
    let rUpperZ = isSki ? 0.48 + targetCrouch * 0.3 : 0.14 + targetCrouch * 0.24;
    let lForeZ = isSki ? 0.65 : 0.38;
    let rForeZ = isSki ? 0.65 : 0.34;

    if (p.quickGrabType === 'spread' && p.inAir) {
      lUpperX = -1.65;
      rUpperX = 1.65;
      lUpperZ = 0.25;
      rUpperZ = 0.25;
      lForeZ = 0.12;
      rForeZ = 0.12;
    } else if (p.quickGrabType === 'method' && p.inAir) {
      lUpperX = -0.35;
      lUpperZ = -0.9;
      lForeZ = 0.35;
      rUpperX = 1.55;
      rUpperZ = 0.65;
      rForeZ = 0.2;
    } else if (p.grabbing && p.inAir) {
      if (isSki) {
        lUpperX = -0.35;
        lUpperZ = -0.75;
        lForeZ = 0.45;
        rUpperX = 1.1;
        rUpperZ = 0.55;
      } else {
        lUpperX = -0.18;
        lUpperZ = -0.78;
        lForeZ = 0.42;
        rUpperX = 1.28;
        rUpperZ = 0.55;
        rForeZ = 0.28;
      }
    } else if (p.grinding) {
      lUpperX = -1.15 + p.grindBalance * 0.45;
      rUpperX = 1.15 + p.grindBalance * 0.45;
      lUpperZ = 0.15;
      rUpperZ = 0.15;
      lForeZ = 0.22;
      rForeZ = 0.22;
    } else if (p.inAir) {
      lUpperX = -0.88;
      rUpperX = 0.88;
      lUpperZ = 0.34;
      rUpperZ = 0.34;
    }

    this.leftUpperArm.rotation.x = THREE.MathUtils.lerp(this.leftUpperArm.rotation.x, lUpperX, smooth);
    this.rightUpperArm.rotation.x = THREE.MathUtils.lerp(this.rightUpperArm.rotation.x, rUpperX, smooth);
    this.leftUpperArm.rotation.z = THREE.MathUtils.lerp(this.leftUpperArm.rotation.z, lUpperZ, smooth);
    this.rightUpperArm.rotation.z = THREE.MathUtils.lerp(this.rightUpperArm.rotation.z, rUpperZ, smooth);
    this.leftForeArm.rotation.z = THREE.MathUtils.lerp(this.leftForeArm.rotation.z, lForeZ, smooth);
    this.rightForeArm.rotation.z = THREE.MathUtils.lerp(this.rightForeArm.rotation.z, rForeZ, smooth);

    if (this.profile.hairStyle === 'longWavy') {
      const spd = THREE.MathUtils.clamp(p.speed / 34, 0.1, 1.35);
      const wave1 = Math.sin(p.time * (10.5 + spd * 6)) * 0.11 * spd;
      const wave2 = Math.cos(p.time * (12.5 + spd * 5.5)) * 0.14 * spd;
      const trail = 0.22 + spd * 0.48 + (p.inAir ? 0.26 : 0);

      this.hairBackUpper.rotation.x = THREE.MathUtils.lerp(this.hairBackUpper.rotation.x, trail + wave1 * 0.7, smooth);
      this.hairBackUpper.rotation.z = THREE.MathUtils.lerp(
        this.hairBackUpper.rotation.z,
        -p.carveAmount * 0.26 + wave2 * 0.45,
        smooth
      );
      this.hairBackLower.rotation.x = THREE.MathUtils.lerp(this.hairBackLower.rotation.x, trail * 0.45 + wave2, smooth);
      this.hairLeftUpper.rotation.x = THREE.MathUtils.lerp(this.hairLeftUpper.rotation.x, trail * 0.55 + wave2 * 0.6, smooth);
      this.hairLeftLower.rotation.x = THREE.MathUtils.lerp(this.hairLeftLower.rotation.x, trail * 0.35 - wave1, smooth);
      this.hairRightUpper.rotation.x = THREE.MathUtils.lerp(this.hairRightUpper.rotation.x, trail * 0.55 - wave2 * 0.6, smooth);
      this.hairRightLower.rotation.x = THREE.MathUtils.lerp(this.hairRightLower.rotation.x, trail * 0.35 + wave1, smooth);
    }
  }

  public dispose(): void {
    for (const tex of this.textures) tex.dispose();
  }
}

/* ============================================================================
 *  STUDENT KID RIG: EXACT REAL SIELANA MULTI-COLOR KIDS BIB FROM PHOTO 2!
 * ========================================================================== */

function createKidSnowboardTopsheet(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Vibrant orange -> turquoise -> dark teal kids board matching right kid's board in Photo 2!
  const bg = ctx.createLinearGradient(0, 0, 512, 0);
  bg.addColorStop(0.0, '#ea580c');
  bg.addColorStop(0.32, '#f97316');
  bg.addColorStop(0.55, '#fbbf24');
  bg.addColorStop(0.78, '#0d9488');
  bg.addColorStop(1.0, '#164e63');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);

  // Playful geometric mountain waves on kids board
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(40, 128);
  ctx.lineTo(145, 24);
  ctx.lineTo(256, 98);
  ctx.lineTo(368, 18);
  ctx.lineTo(472, 128);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SIELANA KIDS', 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class StudentKidRig {
  public readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly leftSki = new THREE.Group();
  private readonly rightSki = new THREE.Group();
  private readonly kidBoard = new THREE.Group();
  private readonly leftArm = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly textures: THREE.Texture[] = [];
  private discipline: Discipline = 'SNOWBOARD';

  constructor(discipline: Discipline = 'SNOWBOARD') {
    this.root.add(this.body);
    this.rebuild(discipline);
  }

  public rebuild(discipline: Discipline): void {
    this.discipline = discipline;
    while (this.body.children.length > 0) this.body.remove(this.body.children[0]);
    while (this.leftSki.children.length > 0) this.leftSki.remove(this.leftSki.children[0]);
    while (this.rightSki.children.length > 0) this.rightSki.remove(this.rightSki.children[0]);
    while (this.kidBoard.children.length > 0) this.kidBoard.remove(this.kidBoard.children[0]);
    while (this.leftArm.children.length > 0) this.leftArm.remove(this.leftArm.children[0]);
    while (this.rightArm.children.length > 0) this.rightArm.remove(this.rightArm.children[0]);
    for (const t of this.textures) t.dispose();
    this.textures.length = 0;

    this.leftSki.rotation.set(0, 0, 0);
    this.rightSki.rotation.set(0, 0, 0);
    this.kidBoard.rotation.set(0, 0, 0);
    this.body.rotation.set(0, 0, 0);

    const bibTex = createKidSielanaBibTexture();
    this.textures.push(bibTex);
    const bibMat = new THREE.MeshStandardMaterial({ map: bibTex, roughness: 0.68 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.82, flatShading: true });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf0cbb5, roughness: 0.62, flatShading: true });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x14171e, roughness: 0.78, flatShading: true });

    if (discipline === 'SNOWBOARD') {
      // === SNOWBOARD KID (MATCHING RIGHT KID IN PHOTO 2!) ===
      const boardTex = createKidSnowboardTopsheet();
      this.textures.push(boardTex);
      const boardGeo = createSculptedSnowboardGeometry();
      const boardTopMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.3, metalness: 0.1 });
      const boardEdgeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, flatShading: true });
      const boardMesh = new THREE.Mesh(boardGeo, [boardTopMat, boardEdgeMat]);
      boardMesh.scale.set(0.74, 0.85, 0.68);
      boardMesh.castShadow = true;
      this.kidBoard.add(boardMesh);

      // Bright green/teal kids bindings matching Photo 2!
      const bindMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5, flatShading: true });
      for (const zPos of [-0.18, 0.18]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.11), bindMat);
        b.position.set(0, 0.045, zPos);
        this.kidBoard.add(b);
      }
      this.body.add(this.kidBoard);

      // Kid legs in sideways snowboard stance + black boots with lime-green soles!
      const greenSoleMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.65, flatShading: true });
      for (const zPos of [-0.18, 0.18]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.088, 0.32, 8), pantsMat);
        leg.position.set(0, 0.28, zPos);
        leg.castShadow = true;
        this.body.add(leg);

        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.125, 0.1), blackMat);
        boot.position.set(0.015, 0.105, zPos);
        boot.castShadow = true;
        this.body.add(boot);

        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.025, 0.105), greenSoleMat);
        sole.position.set(0.015, 0.048, zPos);
        this.body.add(sole);
      }

      // Upper body angled slightly open downhill in natural snowboard stance
      const upperPivot = new THREE.Group();
      upperPivot.rotation.y = 0.72;
      this.body.add(upperPivot);

      // Flared SIELANA multi-color kids tunic bib!
      const tunicBib = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.215, 0.56, 16), bibMat);
      tunicBib.scale.set(0.84, 1, 1.06);
      tunicBib.position.set(0, 0.52, 0);
      tunicBib.rotation.y = Math.PI / 2;
      tunicBib.castShadow = true;
      upperPivot.add(tunicBib);

      // Periwinkle hood collar peeking under helmet (like right kid in Photo 2!)
      const hoodCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.105, 0.032, 7, 12),
        new THREE.MeshStandardMaterial({ color: 0x8ea4d2, roughness: 0.78, flatShading: true })
      );
      hoodCollar.rotation.x = Math.PI / 2;
      hoodCollar.position.set(0, 0.8, 0);
      upperPivot.add(hoodCollar);

      // Dark charcoal sleeves + black snowboard mittens
      const darkSleeveMat = new THREE.MeshStandardMaterial({ color: 0x252b34, roughness: 0.8, flatShading: true });
      const buildSnbArm = (arm: THREE.Group, side: -1 | 1) => {
        arm.position.set(side * 0.19, 0.72, 0);
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.28, 7), darkSleeveMat);
        sleeve.position.set(side * 0.04, -0.12, 0);
        sleeve.rotation.z = side * 0.34;
        sleeve.castShadow = true;
        arm.add(sleeve);
        const mitt = new THREE.Mesh(new THREE.SphereGeometry(0.056, 7, 6), blackMat);
        mitt.scale.set(0.95, 1.25, 0.88);
        mitt.position.set(side * 0.095, -0.26, 0);
        arm.add(mitt);
        upperPivot.add(arm);
      };
      buildSnbArm(this.leftArm, -1);
      buildSnbArm(this.rightArm, 1);

      // Head turned straight downhill (-Z) + smiling face + dark grey full-visor snowboard helmet (exact Photo 2 right kid!)
      const headPivot = new THREE.Group();
      headPivot.position.set(0, 0.91, 0);
      headPivot.rotation.y = -0.72;
      upperPivot.add(headPivot);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.122, 12, 10), skinMat);
      head.castShadow = true;
      headPivot.add(head);

      // Cute cheerful smiling face!
      const smileMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
      const smile = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.016, 0.015), smileMat);
      smile.position.set(0, -0.042, -0.118);
      headPivot.add(smile);
      for (const side of [-1, 1] as const) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 5), blackMat);
        eye.position.set(side * 0.042, 0.018, -0.112);
        headPivot.add(eye);
      }

      const slateHelmetMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.42, flatShading: true });
      const helmet = new THREE.Mesh(
        new THREE.SphereGeometry(0.152, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.64),
        slateHelmetMat
      );
      helmet.position.set(0, 0.032, 0.008);
      helmet.rotation.x = 0.14;
      helmet.castShadow = true;
      headPivot.add(helmet);

      // Cool visor peak & sleek full-face chin guard (matching the right kid's grey helmet in Photo 2!)
      const visorPeak = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.024, 0.13), slateHelmetMat);
      visorPeak.position.set(0, 0.115, -0.145);
      visorPeak.rotation.x = -0.22;
      headPivot.add(visorPeak);

      const chinBar = new THREE.Mesh(
        new THREE.TorusGeometry(0.128, 0.024, 6, 12, Math.PI * 0.95),
        slateHelmetMat
      );
      chinBar.rotation.x = Math.PI / 2;
      chinBar.rotation.z = Math.PI * 0.025;
      chinBar.position.set(0, -0.075, -0.04);
      headPivot.add(chinBar);
    } else {
      // === SKI KID (MATCHING LEFT KID IN PHOTO 2!) ===
      const goggleTex = createAmberGoggleLensTexture();
      this.textures.push(goggleTex);
      const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x364133, roughness: 0.82, flatShading: true });
      const bootSilverMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.25, flatShading: true });
      const redAccentMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5, flatShading: true });
      const pinkNeckMat = new THREE.MeshStandardMaterial({ color: 0xe1475c, roughness: 0.8, flatShading: true });
      const whiteHelmetMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, flatShading: true });
      const goggleMat = new THREE.MeshStandardMaterial({
        map: goggleTex,
        roughness: 0.12,
        metalness: 0.58,
        emissive: 0x9a3412,
        emissiveIntensity: 0.24,
      });
      const skiMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, flatShading: true });
      const yellowGripMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, flatShading: true });
      const poleMat = new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.3, metalness: 0.65, flatShading: true });

      const miniSkiGeo = createSculptedSkiGeometry(1.06, 0.095);
      this.leftSki.position.set(-0.145, 0, 0);
      const lsMesh = new THREE.Mesh(miniSkiGeo, skiMat);
      lsMesh.castShadow = true;
      this.leftSki.add(lsMesh);

      this.rightSki.position.set(0.145, 0, 0);
      const rsMesh = new THREE.Mesh(miniSkiGeo, skiMat);
      rsMesh.castShadow = true;
      this.rightSki.add(rsMesh);
      this.body.add(this.leftSki, this.rightSki);

      for (const side of [-1, 1] as const) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.088, 0.32, 8), pantsMat);
        leg.position.set(side * 0.135, 0.28, 0);
        leg.castShadow = true;
        this.body.add(leg);

        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.18), bootSilverMat);
        boot.position.set(side * 0.14, 0.1, -0.02);
        boot.castShadow = true;
        this.body.add(boot);

        const redBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.085, 0.04), redAccentMat);
        redBuckle.position.set(side * 0.14, 0.12, -0.105);
        this.body.add(redBuckle);
      }

      const tunicBib = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.215, 0.56, 16), bibMat);
      tunicBib.scale.set(0.84, 1, 1.06);
      tunicBib.position.set(0, 0.52, 0);
      tunicBib.rotation.y = Math.PI / 2;
      tunicBib.castShadow = true;
      this.body.add(tunicBib);

      const neckGaiter = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.036, 7, 12), pinkNeckMat);
      neckGaiter.rotation.x = Math.PI / 2;
      neckGaiter.position.set(0, 0.8, 0);
      this.body.add(neckGaiter);

      const buildKidArm = (arm: THREE.Group, side: -1 | 1) => {
        arm.position.set(side * 0.19, 0.72, 0);
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.28, 7), sleeveMat);
        sleeve.position.set(side * 0.04, -0.12, 0);
        sleeve.rotation.z = side * 0.34;
        sleeve.castShadow = true;
        arm.add(sleeve);

        const mitt = new THREE.Mesh(new THREE.SphereGeometry(0.054, 7, 6), redAccentMat);
        mitt.scale.set(0.95, 1.25, 0.88);
        mitt.position.set(side * 0.095, -0.26, 0);
        arm.add(mitt);

        const pole = new THREE.Group();
        pole.position.set(side * 0.1, -0.27, -0.02);
        pole.rotation.x = 0.55;
        pole.add(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.08, 6), yellowGripMat));
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.007, 0.62, 5), poleMat);
        shaft.position.set(0, -0.32, 0);
        pole.add(shaft);
        arm.add(pole);
        this.body.add(arm);
      };
      buildKidArm(this.leftArm, -1);
      buildKidArm(this.rightArm, 1);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.124, 12, 10), skinMat);
      head.position.set(0, 0.91, 0);
      head.castShadow = true;
      this.body.add(head);

      const chinMask = new THREE.Mesh(
        new THREE.SphereGeometry(0.128, 10, 8, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44),
        blackMat
      );
      chinMask.position.set(0, 0.905, -0.004);
      this.body.add(chinMask);

      const helmet = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
        whiteHelmetMat
      );
      helmet.position.set(0, 0.94, 0.008);
      helmet.rotation.x = 0.12;
      helmet.castShadow = true;
      this.body.add(helmet);

      const goggleStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.154, 0.154, 0.048, 14, 1, true), blackMat);
      goggleStrap.position.set(0, 0.945, 0.01);
      this.body.add(goggleStrap);

      const goggleFrame = new THREE.Mesh(
        new THREE.CylinderGeometry(0.162, 0.162, 0.105, 14, 1, true, Math.PI - 0.98, 1.96),
        blackMat
      );
      goggleFrame.position.set(0, 0.945, 0.004);
      this.body.add(goggleFrame);

      const goggles = new THREE.Mesh(
        new THREE.CylinderGeometry(0.167, 0.167, 0.09, 14, 1, true, Math.PI - 0.9, 1.8),
        goggleMat
      );
      goggles.position.set(0, 0.945, 0.004);
      this.body.add(goggles);
    }
  }

  public updatePose(p: StudentPoseInput): void {
    const smooth = 1 - Math.exp(-10 * p.dt);

    if (this.discipline === 'SKI') {
      // Levels 1–2: adorable V-shape snowplow ("Pizza!") skis; Level 3+: parallel carving skis!
      const pizzaAngle = p.skillLevel <= 2 ? 0.28 : 0.03;
      this.leftSki.rotation.y = THREE.MathUtils.lerp(this.leftSki.rotation.y, -pizzaAngle, smooth);
      this.rightSki.rotation.y = THREE.MathUtils.lerp(this.rightSki.rotation.y, pizzaAngle, smooth);
      this.body.rotation.y = THREE.MathUtils.lerp(this.body.rotation.y, 0, smooth);
    } else {
      // Snowboard kid: cute wide falling-leaf heel-edge angle at Lv 1-2, crisp linked carving at Lv 3+!
      const fallingLeafYaw = p.skillLevel <= 2 ? 0.48 : 0.0;
      this.body.rotation.y = THREE.MathUtils.lerp(
        this.body.rotation.y,
        fallingLeafYaw - p.carveAmount * 0.38,
        smooth
      );
    }

    this.body.rotation.z = THREE.MathUtils.lerp(this.body.rotation.z, -p.carveAmount * 0.26, smooth);

    const cheering = p.cheerTimer > 0;
    const bounce = cheering ? Math.abs(Math.sin(p.time * 16)) * 0.22 : Math.sin(p.time * 6) * 0.02;
    this.body.position.y = THREE.MathUtils.lerp(this.body.position.y, bounce, smooth);

    const armUp = cheering ? 2.4 + Math.sin(p.time * 22) * 0.22 : p.inAir ? 1.75 : 0.42 + Math.abs(p.carveAmount) * 0.35;
    this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, -armUp, smooth);
    this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, armUp, smooth);
  }

  public dispose(): void {
    for (const t of this.textures) t.dispose();
  }
}

/* ============================================================================
 *  DYNAMIC 3D TRAINING HARNESS LEASH
 * ========================================================================== */

export class TetherRope {
  public readonly mesh: THREE.Line;
  private readonly positions: Float32Array;
  private readonly segments = 12;

  constructor() {
    this.positions = new Float32Array((this.segments + 1) * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xe04631, linewidth: 2 });
    this.mesh = new THREE.Line(geo, mat);
    this.mesh.frustumCulled = false;
  }

  public update(ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
    const dist = Math.hypot(bx - ax, by - ay, bz - az);
    const sag = Math.max(0.05, Math.min(0.45, (3.6 - dist) * 0.16 + 0.14));

    for (let i = 0; i <= this.segments; i++) {
      const t = i / this.segments;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      const parabolicSag = 4 * t * (1 - t) * sag;
      const y = ay + (by - ay) * t - parabolicSag;
      this.positions[i * 3] = x;
      this.positions[i * 3 + 1] = y;
      this.positions[i * 3 + 2] = z;
    }
    (this.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
