import * as THREE from 'three';
import { DriverEdition, RiderCard, RiderCrestId } from '../types/rider';

const frontTextureCache = new Map<string, THREE.Texture>();
const lensTextureCache = new Map<string, THREE.CanvasTexture>();
const bezelRingCache = new Map<DriverEdition, THREE.CanvasTexture>();
const faceplateCache = new Map<DriverEdition, THREE.CanvasTexture>();
let topArchTextureCache: THREE.CanvasTexture | null = null;
let realCardBackTexture: THREE.Texture | null = null;
const textureLoader = new THREE.TextureLoader();

// Official 1:1 Heisei 20 Rider Crest Sprite Atlas (5 cols x 4 rows, 256x256 each)
// Extracted directly from the official Bandai Rider Cards in /cards/!
// Order: 0:kuuga, 1:agito, 2:ryuki, 3:faiz, 4:blade, 5:hibiki, 6:kabuto, 7:deno, 8:kiva, 9:decade,
//       10:w, 11:ooo, 12:fourze, 13:wizard, 14:gaim, 15:drive, 16:ghost, 17:exaid, 18:build, 19:zio
const ATLAS_CELL = 256;
const ATLAS_COLS = 5;
const HEISEI_ATLAS_URL = `${import.meta.env.BASE_URL}textures/heisei20_crests.png`;
let heiseiAtlasImg: HTMLImageElement | null = null;
let heiseiAtlasLoaded = false;
const atlasReadyListeners: Array<() => void> = [];

function ensureHeiseiAtlas(onReady: () => void) {
  if (heiseiAtlasLoaded && heiseiAtlasImg) {
    onReady();
    return;
  }
  atlasReadyListeners.push(onReady);
  if (!heiseiAtlasImg) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      heiseiAtlasLoaded = true;
      const list = atlasReadyListeners.splice(0, atlasReadyListeners.length);
      list.forEach((fn) => fn());
    };
    img.src = HEISEI_ATLAS_URL;
    heiseiAtlasImg = img;
  }
}

/**
 * Draws one of the 20 official Bandai Rider Crests from the clean alpha sprite atlas
 * cleanly tinted to any solid color (e.g. jet-black for faceplate print, luminous white/silver for lens).
 */
function drawAtlasCrest(
  ctx: CanvasRenderingContext2D,
  index: number,
  cx: number,
  cy: number,
  drawSize: number,
  tintColor: string
) {
  if (!heiseiAtlasImg || !heiseiAtlasLoaded) return;
  const col = index % ATLAS_COLS;
  const row = Math.floor(index / ATLAS_COLS);

  const off = document.createElement('canvas');
  off.width = ATLAS_CELL;
  off.height = ATLAS_CELL;
  const octx = off.getContext('2d')!;
  octx.drawImage(
    heiseiAtlasImg,
    col * ATLAS_CELL,
    row * ATLAS_CELL,
    ATLAS_CELL,
    ATLAS_CELL,
    0,
    0,
    ATLAS_CELL,
    ATLAS_CELL
  );
  octx.globalCompositeOperation = 'source-in';
  octx.fillStyle = tintColor;
  octx.fillRect(0, 0, ATLAS_CELL, ATLAS_CELL);

  ctx.drawImage(off, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
}

/** Maps a RiderCard to its exact Heisei 20 atlas index if applicable (null for Reiwa/Showa/Secondary -> live card extraction!) */
function matchHeiseiAtlasIndex(card: RiderCard): number | null {
  const id = card.id.toLowerCase();
  const en = card.nameEn.toLowerCase();
  if (id.includes('decade') || en.includes('decade')) return 9;
  if (id.includes('kuuga') || en.startsWith('kuuga')) return 0;
  if (id.includes('agito') && !id.includes('another')) return 1;
  if (id.includes('ryuki')) return 2;
  if (id.includes('faiz')) return 3;
  if (id.includes('blade') && !id.includes('garren') && !id.includes('chalice') && !id.includes('leangle')) return 4;
  if (id.includes('hibiki')) return 5;
  if (id.includes('kabuto') && !id.includes('dark_kabuto')) return 6;
  if ((id.includes('den-o') || id.includes('deno')) && !id.includes('nega') && !id.includes('new_den') && !id.includes('g_den')) return 7;
  if (id.includes('kiva') && !id.includes('dark_kiva') && !id.includes('kiva-la')) return 8;
  if (id.includes('_w_') || id.endsWith('_w_png') || en === 'w' || en === 'double') return 10;
  if (id.includes('ooo')) return 11;
  if (id.includes('fourze')) return 12;
  if (id.includes('wizard')) return 13;
  if (id.includes('gaim')) return 14;
  if (id.includes('drive')) return 15;
  if (id.includes('ghost')) return 16;
  if (id.includes('ex-aid') || id.includes('exaid')) return 17;
  if (id.includes('build')) return 18;
  if (id.includes('zi-o') || id.includes('zio')) return 19;
  return null;
}

/**
 * Dynamically extracts the 100% official Bandai Rider Crest directly from any card's real image
 * (bottom-right circular medallion for standard cards, bottom-right crimson emblem for FFR, or center emblem for FAR)
 * and returns a clean white-alpha silhouette canvas ready for optical lens compositing!
 */
function extractCrestCanvasFromCard(img: HTMLImageElement, card: RiderCard): HTMLCanvasElement | null {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (w < 60 || h < 60) return null;

  const src = document.createElement('canvas');
  src.width = w;
  src.height = h;
  const sctx = src.getContext('2d');
  if (!sctx) return null;
  sctx.drawImage(img, 0, 0, w, h);

  const outSize = 256;
  const out = document.createElement('canvas');
  out.width = outSize;
  out.height = outSize;
  const octx = out.getContext('2d')!;

  if (card.category === 'FINAL_ATTACK_RIDE') {
    // Final Attack Ride cards feature the giant official golden/metallic Rider Crest right in the center!
    const sx = Math.round(w * 0.14);
    const sy = Math.round(h * 0.14);
    const sw = Math.round(w * 0.72);
    const sh = Math.round(h * 0.56);
    const side = Math.max(sw, sh);
    const tmp = document.createElement('canvas');
    tmp.width = outSize;
    tmp.height = outSize;
    const tctx = tmp.getContext('2d')!;
    const drawW = (sw / side) * (outSize * 0.88);
    const drawH = (sh / side) * (outSize * 0.88);
    tctx.drawImage(src, sx, sy, sw, sh, (outSize - drawW) / 2, (outSize - drawH) / 2, drawW, drawH);

    const imgData = tctx.getImageData(0, 0, outSize, outSize);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      // Golden/bright emblem pops cleanly against the deep blue energy background
      const goldScore = (r * 0.65 + g * 0.45) - b * 0.72;
      const a = Math.max(0, Math.min(1, (goldScore - 42) / 72));
      d[i] = 255;
      d[i + 1] = 255;
      d[i + 2] = 255;
      d[i + 3] = Math.round(a * 255);
    }
    octx.putImageData(imgData, 0, 0);
    return out;
  }

  if (card.category === 'FINAL_FORM_RIDE') {
    // Final Form Ride cards feature the crisp crimson Rider Crest in the bottom-right corner box
    const sx = Math.round(w * 0.82);
    const sy = Math.round(h * 0.84);
    const sw = Math.round(w * 0.16);
    const sh = Math.round(h * 0.13);
    const tmp = document.createElement('canvas');
    tmp.width = outSize;
    tmp.height = outSize;
    const tctx = tmp.getContext('2d')!;
    tctx.drawImage(src, sx, sy, sw, sh, outSize * 0.1, outSize * 0.1, outSize * 0.8, outSize * 0.8);
    const imgData = tctx.getImageData(0, 0, outSize, outSize);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const redScore = r - Math.max(g, b) * 0.8;
      const a = Math.max(0, Math.min(1, (redScore - 48) / 75));
      d[i] = 255;
      d[i + 1] = 255;
      d[i + 2] = 255;
      d[i + 3] = Math.round(a * 255);
    }
    octx.putImageData(imgData, 0, 0);
    return out;
  }

  // Standard Kamen Ride / Form Ride / Attack Ride: locate white circular crest disc around (0.830w, 0.885h)
  const x0 = Math.round(w * 0.72);
  const y0 = Math.round(h * 0.81);
  const rw = Math.round(w * 0.23);
  const rh = Math.round(h * 0.16);
  const sub = sctx.getImageData(x0, y0, rw, rh).data;

  let sumX = 0, sumY = 0, count = 0;
  let minX = rw, maxX = 0, minY = rh, maxY = 0;
  for (let py = 0; py < rh; py++) {
    for (let px = 0; px < rw; px++) {
      const i = (py * rw + px) * 4;
      const r = sub[i], g = sub[i + 1], b = sub[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (lum > 180 && sat < 45) {
        sumX += px;
        sumY += py;
        count++;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
  }
  if (count < 40) return null;

  const cx = x0 + sumX / count;
  const cy = y0 + sumY / count + 1;
  const rad = Math.min((maxX - minX) * 0.5, (maxY - minY) * 0.5) * 0.76;
  if (rad < 8) return null;

  const tmp = document.createElement('canvas');
  tmp.width = outSize;
  tmp.height = outSize;
  const tctx = tmp.getContext('2d')!;
  tctx.drawImage(src, cx - rad, cy - rad, rad * 2, rad * 2, 0, 0, outSize, outSize);

  const imgData = tctx.getImageData(0, 0, outSize, outSize);
  const d = imgData.data;
  const half = outSize / 2;
  for (let py = 0; py < outSize; py++) {
    for (let px = 0; px < outSize; px++) {
      const i = (py * outSize + px) * 4;
      const dist = Math.hypot(px - half, py - half) / half;
      const circ = Math.max(0, Math.min(1, (0.93 - dist) / 0.08));
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const ink = Math.max(0, Math.min(1, (145 - lum) / 70));
      d[i] = 255;
      d[i + 1] = 255;
      d[i + 2] = 255;
      d[i + 3] = Math.round(ink * circ * 255);
    }
  }
  octx.putImageData(imgData, 0, 0);
  return out;
}

export const REAL_CARD_BACK_URL = `${import.meta.env.BASE_URL}cards/card_back.webp`;

function resolvePublicAsset(url: string): string {
  const clean = url.replace(/^\/+/, '');
  return `${import.meta.env.BASE_URL}${clean}`;
}

// Authentic Bandai CSM Rider Card physical ratio: 59mm x 86mm
const CARD_W = 590;
const CARD_H = 860;

/**
 * Draw authentic stylized Kamen Rider Crest (Symbol) centered at (cx, cy) with radius r.
 * Used for Card Backs, Corner Watermarks, Central Lens Display, and the Decadriver 9/20-emblem bezel ring!
 */
export function drawRiderCrest(
  ctx: CanvasRenderingContext2D,
  crest: RiderCrestId,
  cx: number,
  cy: number,
  r: number,
  primary: string,
  secondary: string,
  monochrome?: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const col1 = monochrome ?? primary;
  const col2 = monochrome ?? secondary;

  switch (crest) {
    case 'DECADE': {
      // Iconic Decade X-crest + 7 vertical barcode mask bars
      const bars = [-3, -2, -1, 0, 1, 2, 3];
      for (const i of bars) {
        const x = i * r * 0.22;
        const h = r * (1.35 - Math.abs(i) * 0.14);
        const w = i === 0 ? r * 0.13 : r * 0.095;
        ctx.fillStyle = monochrome ? col1 : i % 2 === 0 ? primary : '#f8fafc';
        ctx.fillRect(x - w / 2, -h * 0.52, w, h);
      }
      // Sharp V compound eyes
      ctx.fillStyle = monochrome ? col1 : '#84cc16';
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.06);
      ctx.lineTo(-r * 0.12, r * 0.22);
      ctx.lineTo(-r * 0.22, r * 0.42);
      ctx.lineTo(-r * 0.76, r * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.72, -r * 0.06);
      ctx.lineTo(r * 0.12, r * 0.22);
      ctx.lineTo(r * 0.22, r * 0.42);
      ctx.lineTo(r * 0.76, r * 0.14);
      ctx.closePath();
      ctx.fill();
      // Forehead O-signal diamond
      ctx.fillStyle = monochrome ? col1 : '#fde047';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.36);
      ctx.lineTo(r * 0.13, -r * 0.12);
      ctx.lineTo(0, r * 0.08);
      ctx.lineTo(-r * 0.13, -r * 0.12);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'KUUGA': {
      // Authentic Linto Kuuga Emblem
      ctx.strokeStyle = col1;
      ctx.lineWidth = r * 0.13;
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.56);
      ctx.quadraticCurveTo(-r * 0.52, r * 0.16, 0, r * 0.22);
      ctx.quadraticCurveTo(r * 0.52, r * 0.16, r * 0.72, -r * 0.56);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.78);
      ctx.lineTo(0, r * 0.8);
      ctx.moveTo(-r * 0.34, -r * 0.24);
      ctx.lineTo(0, -r * 0.62);
      ctx.lineTo(r * 0.34, -r * 0.24);
      ctx.stroke();
      ctx.fillStyle = col2;
      ctx.beginPath();
      ctx.arc(0, r * 0.18, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'AGITO': {
      ctx.fillStyle = col1;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.72);
      ctx.bezierCurveTo(-r * 0.92, r * 0.28, -r * 0.88, -r * 0.58, -r * 0.26, -r * 0.84);
      ctx.quadraticCurveTo(-r * 0.44, -r * 0.12, 0, r * 0.18);
      ctx.quadraticCurveTo(r * 0.44, -r * 0.12, r * 0.26, -r * 0.84);
      ctx.bezierCurveTo(r * 0.88, -r * 0.58, r * 0.92, r * 0.28, 0, r * 0.72);
      ctx.fill();
      break;
    }

    case 'RYUKI': {
      ctx.strokeStyle = col1;
      ctx.lineWidth = r * 0.12;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.82);
      ctx.lineTo(r * 0.68, -r * 0.32);
      ctx.lineTo(r * 0.52, r * 0.52);
      ctx.lineTo(0, r * 0.84);
      ctx.lineTo(-r * 0.52, r * 0.52);
      ctx.lineTo(-r * 0.68, -r * 0.32);
      ctx.closePath();
      ctx.stroke();
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(-r * 0.44, i * r * 0.14);
        ctx.lineTo(r * 0.44, i * r * 0.14);
        ctx.stroke();
      }
      break;
    }

    case 'FAIZ': {
      ctx.strokeStyle = col1;
      ctx.lineWidth = r * 0.15;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.54, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.84);
      ctx.lineTo(0, r * 0.84);
      ctx.stroke();
      break;
    }

    case 'BLADE': {
      ctx.fillStyle = col1;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.84);
      ctx.bezierCurveTo(r * 0.84, -r * 0.1, r * 0.76, r * 0.58, r * 0.14, r * 0.36);
      ctx.lineTo(r * 0.26, r * 0.8);
      ctx.lineTo(-r * 0.26, r * 0.8);
      ctx.lineTo(-r * 0.14, r * 0.36);
      ctx.bezierCurveTo(-r * 0.76, r * 0.58, -r * 0.84, -r * 0.1, 0, -r * 0.84);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'HIBIKI': {
      ctx.strokeStyle = col1;
      ctx.lineWidth = r * 0.14;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = col1;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.6);
      ctx.quadraticCurveTo(r * 0.4, -r * 0.1, r * 0.25, r * 0.46);
      ctx.lineTo(0, r * 0.16);
      ctx.lineTo(-r * 0.25, r * 0.46);
      ctx.quadraticCurveTo(-r * 0.4, -r * 0.1, 0, -r * 0.6);
      ctx.fill();
      break;
    }

    case 'KABUTO': {
      ctx.fillStyle = col1;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.88);
      ctx.lineTo(r * 0.24, -r * 0.32);
      ctx.lineTo(r * 0.14, r * 0.22);
      ctx.lineTo(-r * 0.14, r * 0.22);
      ctx.lineTo(-r * 0.24, -r * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 0.74, -r * 0.04);
      ctx.lineTo(-r * 0.16, r * 0.12);
      ctx.lineTo(-r * 0.24, r * 0.58);
      ctx.lineTo(-r * 0.68, r * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.74, -r * 0.04);
      ctx.lineTo(r * 0.16, r * 0.12);
      ctx.lineTo(r * 0.24, r * 0.58);
      ctx.lineTo(r * 0.68, r * 0.32);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'DENO': {
      ctx.strokeStyle = col1;
      ctx.lineWidth = r * 0.13;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.76, 0);
      ctx.lineTo(r * 0.76, 0);
      ctx.stroke();
      ctx.fillStyle = col1;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.46);
      ctx.lineTo(r * 0.42, 0);
      ctx.lineTo(0, r * 0.46);
      ctx.lineTo(-r * 0.42, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'KIVA': {
      ctx.fillStyle = col1;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.5);
      ctx.lineTo(r * 0.26, -r * 0.78);
      ctx.lineTo(r * 0.84, -r * 0.24);
      ctx.lineTo(r * 0.56, r * 0.48);
      ctx.lineTo(r * 0.22, r * 0.22);
      ctx.lineTo(0, r * 0.76);
      ctx.lineTo(-r * 0.22, r * 0.22);
      ctx.lineTo(-r * 0.56, r * 0.48);
      ctx.lineTo(-r * 0.84, -r * 0.24);
      ctx.lineTo(-r * 0.26, -r * 0.78);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'DOUBLE': {
      ctx.strokeStyle = col1;
      ctx.lineWidth = r * 0.16;
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, -r * 0.42);
      ctx.lineTo(-r * 0.28, r * 0.48);
      ctx.lineTo(0, -r * 0.06);
      ctx.lineTo(r * 0.28, r * 0.48);
      ctx.lineTo(r * 0.62, -r * 0.42);
      ctx.stroke();
      break;
    }

    case 'ZIO': {
      ctx.strokeStyle = col1;
      ctx.lineWidth = r * 0.12;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-r * 0.46, -r * 0.44);
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 0.56, -r * 0.5);
      ctx.stroke();
      break;
    }

    case 'SLASH': {
      ctx.strokeStyle = col1;
      ctx.lineWidth = r * 0.16;
      ctx.beginPath();
      ctx.moveTo(-r * 0.74, r * 0.62);
      ctx.quadraticCurveTo(0, -r * 0.1, r * 0.76, -r * 0.66);
      ctx.stroke();
      break;
    }

    case 'BLAST': {
      ctx.strokeStyle = col1;
      ctx.lineWidth = r * 0.11;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, 0);
      ctx.lineTo(r * 0.85, 0);
      ctx.moveTo(0, -r * 0.85);
      ctx.lineTo(0, r * 0.85);
      ctx.stroke();
      break;
    }

    case 'ILLUSION': {
      [-0.36, 0, 0.36].forEach((off, i) => {
        ctx.globalAlpha = i === 1 ? 1 : 0.55;
        ctx.fillStyle = col1;
        ctx.beginPath();
        ctx.moveTo(off * r, -r * 0.66);
        ctx.lineTo((off + 0.32) * r, 0);
        ctx.lineTo(off * r, r * 0.66);
        ctx.lineTo((off - 0.32) * r, 0);
        ctx.closePath();
        ctx.fill();
      });
      break;
    }

    case 'INVISIBLE': {
      [0.72, 0.46, 0.22].forEach((rad) => {
        ctx.strokeStyle = col1;
        ctx.setLineDash([r * 0.2, r * 0.12]);
        ctx.lineWidth = r * 0.1;
        ctx.beginPath();
        ctx.arc(0, 0, r * rad, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.setLineDash([]);
      break;
    }

    case 'CLOCKUP': {
      ctx.strokeStyle = col1;
      ctx.lineWidth = r * 0.13;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, -Math.PI * 0.75, Math.PI * 0.55);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, -r * 0.42);
      ctx.lineTo(r * 0.28, 0);
      ctx.lineTo(-r * 0.2, r * 0.42);
      ctx.stroke();
      break;
    }

    case 'ORESANJOU': {
      ctx.fillStyle = col1;
      ctx.font = `900 ${Math.round(r * 1.1)}px "Noto Sans SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('参', 0, r * 0.04);
      break;
    }
  }

  ctx.restore();
}

/**
 * Helper to draw realistic compound-eye hexagonal facet highlights inside the currently clipped eye path.
 */
function fillCompoundEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  coreColor: string,
  edgeColor: string
) {
  ctx.save();
  ctx.clip();
  const g = ctx.createRadialGradient(x - r * 0.18, y - r * 0.18, r * 0.05, x, y, r * 1.2);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.28, coreColor);
  g.addColorStop(1, edgeColor);
  ctx.fillStyle = g;
  ctx.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);

  // Subtle compound facet honeycomb crosshatch
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 2;
  const step = Math.max(8, r * 0.18);
  for (let gx = x - r * 1.4; gx <= x + r * 1.4; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, y - r * 1.4);
    ctx.lineTo(gx + r * 0.6, y + r * 1.4);
    ctx.moveTo(gx + r * 0.6, y - r * 1.4);
    ctx.lineTo(gx, y + r * 1.4);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Hand-crafted 1:1 Tokusatsu Helmet & Upper-Armor Portrait Illustration for every Kamen Rider Card!
 * Matches real TV-prop / Bandai CSM Kamen Ride card framing (heroic center bust/helmet!).
 */
function drawRiderPortrait(
  ctx: CanvasRenderingContext2D,
  card: RiderCard,
  cx: number,
  cy: number,
  scale: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Drop shadow behind Rider silhouette for dramatic tokusatsu studio lighting
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;

  const drawShoulders = (mainCol: string, trimCol: string, chestCol: string) => {
    // Upper chest & armored shoulders framing the bottom of portrait
    const sGrad = ctx.createLinearGradient(-220, 120, 220, 290);
    sGrad.addColorStop(0, '#11131a');
    sGrad.addColorStop(0.5, '#222634');
    sGrad.addColorStop(1, '#090a0f');
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.moveTo(-235, 290);
    ctx.quadraticCurveTo(-210, 140, -110, 118);
    ctx.lineTo(110, 118);
    ctx.quadraticCurveTo(210, 140, 235, 290);
    ctx.closePath();
    ctx.fill();

    // Shoulder armor pauldrons
    ctx.fillStyle = mainCol;
    ctx.beginPath();
    ctx.moveTo(-230, 255);
    ctx.quadraticCurveTo(-210, 130, -108, 122);
    ctx.lineTo(-82, 195);
    ctx.lineTo(-185, 275);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(230, 255);
    ctx.quadraticCurveTo(210, 130, 108, 122);
    ctx.lineTo(82, 195);
    ctx.lineTo(185, 275);
    ctx.closePath();
    ctx.fill();

    // Chest armor V-plate
    ctx.fillStyle = chestCol;
    ctx.beginPath();
    ctx.moveTo(-98, 135);
    ctx.lineTo(98, 135);
    ctx.lineTo(72, 275);
    ctx.lineTo(-72, 275);
    ctx.closePath();
    ctx.fill();

    // Neck collar
    ctx.fillStyle = '#0c0d12';
    ctx.fillRect(-52, 82, 104, 58);
    ctx.strokeStyle = trimCol;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-64, 134);
    ctx.lineTo(0, 172);
    ctx.lineTo(64, 134);
    ctx.stroke();
  };

  switch (card.crest) {
    case 'DECADE': {
      drawShoulders('#e60064', '#f8fafc', '#14151d');

      // Iconic Decade Chest X-Cross White/Black Armor Straps
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(-105, 130);
      ctx.lineTo(85, 278);
      ctx.moveTo(105, 130);
      ctx.lineTo(-85, 278);
      ctx.stroke();
      ctx.strokeStyle = '#e60064';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(-105, 130);
      ctx.lineTo(85, 278);
      ctx.moveTo(105, 130);
      ctx.lineTo(-85, 278);
      ctx.stroke();

      // Main Magenta Helmet Dome
      const hGrad = ctx.createLinearGradient(-135, -210, 135, 110);
      hGrad.addColorStop(0, '#ff4da6');
      hGrad.addColorStop(0.45, '#e60064');
      hGrad.addColorStop(1, '#7a0036');
      ctx.fillStyle = hGrad;
      ctx.beginPath();
      ctx.moveTo(0, -198);
      ctx.bezierCurveTo(118, -192, 146, -86, 136, 18);
      ctx.lineTo(102, 108);
      ctx.lineTo(0, 138);
      ctx.lineTo(-102, 108);
      ctx.lineTo(-136, 18);
      ctx.bezierCurveTo(-146, -86, -118, -192, 0, -198);
      ctx.closePath();
      ctx.fill();

      // Metallic silver lower jaw / mouthpiece crusher
      const jawGrad = ctx.createLinearGradient(-65, 36, 65, 134);
      jawGrad.addColorStop(0, '#f1f5f9');
      jawGrad.addColorStop(0.5, '#94a3b8');
      jawGrad.addColorStop(1, '#475569');
      ctx.fillStyle = jawGrad;
      ctx.beginPath();
      ctx.moveTo(-68, 40);
      ctx.lineTo(68, 40);
      ctx.lineTo(52, 118);
      ctx.lineTo(0, 138);
      ctx.lineTo(-52, 118);
      ctx.closePath();
      ctx.fill();

      // Black chin guard
      ctx.fillStyle = '#0d0e14';
      ctx.beginPath();
      ctx.moveTo(-30, 82);
      ctx.lineTo(30, 82);
      ctx.lineTo(18, 135);
      ctx.lineTo(-18, 135);
      ctx.closePath();
      ctx.fill();

      // Vivid Emerald-Green Faceted Compound Eyes!
      ctx.shadowBlur = 0;
      const drawEye = (side: -1 | 1) => {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(side * 12, 16);
        ctx.lineTo(side * 116, -42);
        ctx.quadraticCurveTo(side * 124, 18, side * 96, 48);
        ctx.lineTo(side * 22, 56);
        ctx.closePath();
        fillCompoundEye(ctx, side * 66, 8, 56, '#a3e635', '#15803d');
        ctx.strokeStyle = '#090a0f';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
      };
      drawEye(-1);
      drawEye(1);

      // THE SIGNATURE DECADE 7-BAR BLACK BARCODE CARDS SLICING ACROSS THE HELMET!
      const barSpecs = [
        { x: -112, top: -158, bot: 78, w: 17 },
        { x: -78, top: -206, bot: 102, w: 18 },
        { x: -42, top: -232, bot: 112, w: 19 },
        { x: 0, top: -244, bot: 42, w: 20 },
        { x: 42, top: -232, bot: 112, w: 19 },
        { x: 78, top: -206, bot: 102, w: 18 },
        { x: 112, top: -158, bot: 78, w: 17 }
      ];
      for (const b of barSpecs) {
        const bg = ctx.createLinearGradient(b.x - b.w / 2, b.top, b.x + b.w / 2, b.bot);
        bg.addColorStop(0, '#272a36');
        bg.addColorStop(0.5, '#090a0f');
        bg.addColorStop(1, '#1c1e28');
        ctx.fillStyle = bg;
        ctx.fillRect(b.x - b.w / 2, b.top, b.w, b.bot - b.top);
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x - b.w / 2, b.top, b.w, b.bot - b.top);
      }

      // Glowing Yellow O-Signal Forehead Diamond Crystal
      ctx.fillStyle = '#fde047';
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(0, -108);
      ctx.lineTo(18, -66);
      ctx.lineTo(0, -32);
      ctx.lineTo(-18, -66);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      break;
    }

    case 'KUUGA': {
      const isTitan = card.id.includes('titan');
      const armor = isTitan ? '#7c3aed' : '#d91620';
      const darkArmor = isTitan ? '#4c1d95' : '#7f0a12';
      drawShoulders(armor, '#f59e0b', armor);

      // Sweeping Golden Kuuga Stag/Bull Horns
      const goldGrad = ctx.createLinearGradient(-150, -250, 150, -40);
      goldGrad.addColorStop(0, '#fef08a');
      goldGrad.addColorStop(0.5, '#eab308');
      goldGrad.addColorStop(1, '#a16207');
      ctx.fillStyle = goldGrad;
      ctx.beginPath();
      ctx.moveTo(0, -112);
      ctx.bezierCurveTo(-110, -120, -158, -198, -126, -264);
      ctx.bezierCurveTo(-116, -206, -68, -162, 0, -156);
      ctx.bezierCurveTo(68, -162, 116, -206, 126, -264);
      ctx.bezierCurveTo(158, -198, 110, -120, 0, -112);
      ctx.closePath();
      ctx.fill();
      // Small secondary inner horns
      ctx.beginPath();
      ctx.moveTo(-48, -135);
      ctx.lineTo(-78, -212);
      ctx.lineTo(-28, -154);
      ctx.moveTo(48, -135);
      ctx.lineTo(78, -212);
      ctx.lineTo(28, -154);
      ctx.fill();

      // Main Metallic Crimson/Purple Kuuga Helmet
      const hGrad = ctx.createRadialGradient(-30, -90, 20, 0, -20, 180);
      hGrad.addColorStop(0, isTitan ? '#a78bfa' : '#ff3b3b');
      hGrad.addColorStop(0.6, armor);
      hGrad.addColorStop(1, darkArmor);
      ctx.fillStyle = hGrad;
      ctx.beginPath();
      ctx.ellipse(0, -24, 124, 152, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dark metallic jaw & gold mouth trim
      ctx.fillStyle = '#181a24';
      ctx.beginPath();
      ctx.moveTo(-88, 34);
      ctx.lineTo(88, 34);
      ctx.lineTo(60, 122);
      ctx.lineTo(0, 144);
      ctx.lineTo(-60, 122);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 5;
      ctx.stroke();

      // Giant Iconic Faceted Compound Eyes
      ctx.shadowBlur = 0;
      const eyeCore = isTitan ? '#c084fc' : '#ff2e2e';
      const eyeEdge = isTitan ? '#581c87' : '#7f1d1d';
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(side * 60, -2, 54, 48, side * -0.25, 0, Math.PI * 2);
        fillCompoundEye(ctx, side * 60, -2, 52, eyeCore, eyeEdge);
        ctx.strokeStyle = '#090a0f';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.restore();
      }
      // Forehead Golden Crest & Green O-Signal
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(0, -96, 14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'AGITO': {
      drawShoulders('#eab308', '#dc2626', '#d99b16');

      // Swept Golden Dragon Horns
      const gold = ctx.createLinearGradient(-140, -240, 140, 100);
      gold.addColorStop(0, '#fef08a');
      gold.addColorStop(0.5, '#eab308');
      gold.addColorStop(1, '#854d0e');
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.moveTo(0, -110);
      ctx.bezierCurveTo(-130, -150, -162, -220, -108, -264);
      ctx.bezierCurveTo(-104, -190, -52, -162, 0, -158);
      ctx.bezierCurveTo(52, -162, 104, -190, 108, -264);
      ctx.bezierCurveTo(162, -220, 130, -150, 0, -110);
      ctx.closePath();
      ctx.fill();

      // Helmet
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.moveTo(0, -184);
      ctx.bezierCurveTo(124, -172, 138, -50, 118, 62);
      ctx.lineTo(0, 138);
      ctx.lineTo(-118, 62);
      ctx.bezierCurveTo(-138, -50, -124, -172, 0, -184);
      ctx.closePath();
      ctx.fill();

      // Silver crusher jaw
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(-64, 48);
      ctx.lineTo(64, 48);
      ctx.lineTo(44, 118);
      ctx.lineTo(0, 138);
      ctx.lineTo(-44, 118);
      ctx.closePath();
      ctx.fill();

      // Sharp Crimson Agito Eyes
      ctx.shadowBlur = 0;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(side * 12, 16);
        ctx.lineTo(side * 108, -42);
        ctx.quadraticCurveTo(side * 116, 26, side * 66, 52);
        ctx.closePath();
        fillCompoundEye(ctx, side * 62, 8, 52, '#ff3333', '#7f1d1d');
        ctx.strokeStyle = '#11131a';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'RYUKI': {
      drawShoulders('#c91423', '#e2e8f0', '#b91c1c');

      // Crimson Dragon Knight Helmet
      const redG = ctx.createLinearGradient(-120, -210, 120, 120);
      redG.addColorStop(0, '#ff3b4a');
      redG.addColorStop(0.5, '#c91423');
      redG.addColorStop(1, '#6b0812');
      ctx.fillStyle = redG;
      ctx.beginPath();
      ctx.moveTo(0, -214);
      ctx.lineTo(106, -134);
      ctx.lineTo(126, 20);
      ctx.lineTo(84, 118);
      ctx.lineTo(0, 140);
      ctx.lineTo(-84, 118);
      ctx.lineTo(-126, 20);
      ctx.lineTo(-106, -134);
      ctx.closePath();
      ctx.fill();

      // Iconic Silver Dragon Visor Iron Grille Mask!
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-102, -62);
      ctx.lineTo(102, -62);
      ctx.lineTo(88, 66);
      ctx.lineTo(0, 96);
      ctx.lineTo(-88, 66);
      ctx.closePath();
      ctx.fill();

      // Glowing red eyes peeking behind iron bars
      ctx.shadowColor = '#ff2222';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#ff2b3a';
      ctx.fillRect(-74, -22, 54, 26);
      ctx.fillRect(20, -22, 54, 26);
      ctx.shadowBlur = 0;

      // Horizontal steel knight visor bars
      ctx.fillStyle = '#e2e8f0';
      for (let y = -56; y <= 58; y += 22) {
        ctx.fillRect(-98, y, 196, 10);
      }
      // Vertical center crest nosepiece
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(0, -206);
      ctx.lineTo(18, -76);
      ctx.lineTo(12, 92);
      ctx.lineTo(-12, 92);
      ctx.lineTo(-18, -76);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'FAIZ': {
      const isAccel = card.id.includes('accel');
      drawShoulders(isAccel ? '#e2e8f0' : '#1f232e', '#ef4444', isAccel ? '#dc2626' : '#cbd5e1');

      // Sleek Shark-black Faiz Helmet
      const darkG = ctx.createRadialGradient(-30, -100, 15, 0, -20, 185);
      darkG.addColorStop(0, '#475569');
      darkG.addColorStop(0.55, '#181b24');
      darkG.addColorStop(1, '#090a0f');
      ctx.fillStyle = darkG;
      ctx.beginPath();
      ctx.ellipse(0, -18, 126, 154, 0, 0, Math.PI * 2);
      ctx.fill();

      // Twin sleek silver antennae
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(-26, -158);
      ctx.lineTo(-68, -252);
      ctx.moveTo(26, -158);
      ctx.lineTo(68, -252);
      ctx.stroke();

      // Glowing Crimson Photon Stream Curves wrapping helmet!
      ctx.strokeStyle = '#ff222e';
      ctx.shadowColor = '#ff222e';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(0, -18, 118, Math.PI * 0.8, Math.PI * 2.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -162);
      ctx.lineTo(0, 118);
      ctx.stroke();

      // Massive Glowing Golden-Yellow Compound Eyes!
      ctx.shadowBlur = 0;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(side * 56, -8, 52, 56, side * -0.18, 0, Math.PI * 2);
        fillCompoundEye(
          ctx,
          side * 56,
          -8,
          54,
          isAccel ? '#ff3333' : '#fde047',
          isAccel ? '#991b1b' : '#ca8a04'
        );
        ctx.strokeStyle = '#090a0f';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'BLADE': {
      drawShoulders('#1d4ed8', '#e2e8f0', '#2563eb');

      // Tall Silver-Gold Rhinoceros Blade Horn
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(0, -275);
      ctx.lineTo(26, -145);
      ctx.lineTo(-26, -145);
      ctx.closePath();
      ctx.fill();

      // Cobalt Blue Helmet
      const blueG = ctx.createLinearGradient(-120, -190, 120, 120);
      blueG.addColorStop(0, '#60a5fa');
      blueG.addColorStop(0.5, '#1d4ed8');
      blueG.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = blueG;
      ctx.beginPath();
      ctx.moveTo(0, -186);
      ctx.lineTo(122, -74);
      ctx.lineTo(106, 78);
      ctx.lineTo(0, 138);
      ctx.lineTo(-106, 78);
      ctx.lineTo(-122, -74);
      ctx.closePath();
      ctx.fill();

      // Glowing Red Eyes behind Transparent Spade Shield
      ctx.shadowBlur = 0;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(side * 48, 2, 42, 30, side * -0.22, 0, Math.PI * 2);
        fillCompoundEye(ctx, side * 48, 2, 40, '#ff3b3b', '#991b1b');
        ctx.restore();
      }
      // Translucent Golden Spade Face Shield Overlay
      ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, -158);
      ctx.bezierCurveTo(122, -40, 108, 92, 0, 122);
      ctx.bezierCurveTo(-108, 92, -122, -40, 0, -158);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'HIBIKI': {
      drawShoulders('#5b21b6', '#dc2626', '#4c1d95');

      // Shimmering Maziora Purple-Crimson Oni Face
      const oniG = ctx.createLinearGradient(0, -210, 0, 140);
      oniG.addColorStop(0, '#dc2626');
      oniG.addColorStop(0.45, '#7c3aed');
      oniG.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = oniG;
      ctx.beginPath();
      ctx.ellipse(0, -16, 122, 152, 0, 0, Math.PI * 2);
      ctx.fill();

      // Metallic Silver Oni Mask Ridge & Twin Horns
      const silver = ctx.createLinearGradient(-90, -220, 90, 120);
      silver.addColorStop(0, '#f8fafc');
      silver.addColorStop(0.5, '#cbd5e1');
      silver.addColorStop(1, '#475569');
      ctx.fillStyle = silver;
      ctx.beginPath();
      ctx.moveTo(-48, -142);
      ctx.lineTo(-76, -242);
      ctx.lineTo(-14, -152);
      ctx.lineTo(14, -152);
      ctx.lineTo(76, -242);
      ctx.lineTo(48, -142);
      ctx.lineTo(84, 52);
      ctx.lineTo(0, 134);
      ctx.lineTo(-84, 52);
      ctx.closePath();
      ctx.fill();

      // Glowing Crimson Forehead Ring & Flame Eyes
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(0, -76, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -76, 14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'KABUTO': {
      drawShoulders('#dc2626', '#22d3ee', '#b91c1c');

      // Metallic Red Helmet
      const redG = ctx.createLinearGradient(-120, -180, 120, 120);
      redG.addColorStop(0, '#ff4d4d');
      redG.addColorStop(0.55, '#dc2626');
      redG.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = redG;
      ctx.beginPath();
      ctx.moveTo(0, -182);
      ctx.lineTo(126, -54);
      ctx.lineTo(108, 86);
      ctx.lineTo(0, 138);
      ctx.lineTo(-108, 86);
      ctx.lineTo(-126, -54);
      ctx.closePath();
      ctx.fill();

      // Piercing Electric Cyan Compound Eyes!
      ctx.shadowBlur = 0;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(side * 14, 10);
        ctx.lineTo(side * 116, -42);
        ctx.lineTo(side * 102, 54);
        ctx.lineTo(side * 22, 68);
        ctx.closePath();
        fillCompoundEye(ctx, side * 66, 14, 56, '#22d3ee', '#0369a1');
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.restore();
      }

      // Iconic Tall Curved Metallic Red Kabuto Beetle Horn!
      ctx.fillStyle = redG;
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -278);
      ctx.lineTo(36, -154);
      ctx.lineTo(20, 54);
      ctx.lineTo(-20, 54);
      ctx.lineTo(-36, -154);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'DENO': {
      drawShoulders('#ef233c', '#f8fafc', '#181a24');

      // Silver & Black Train Helmet
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(0, -18, 126, 152, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#11131a';
      ctx.fillRect(-124, -68, 248, 122);

      // Iconic Split Red Peach Visor Eyes!
      ctx.shadowBlur = 0;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(side * 6, -74);
        ctx.quadraticCurveTo(side * 118, -42, side * 110, 48);
        ctx.quadraticCurveTo(side * 42, 74, side * 6, 48);
        ctx.closePath();
        fillCompoundEye(ctx, side * 56, -8, 62, '#ff2e4c', '#881337');
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.restore();
      }
      // Horizontal white DenLiner train rail line
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-130, -16, 260, 14);
      break;
    }

    case 'KIVA': {
      drawShoulders('#991b1b', '#f59e0b', '#7f1d1d');

      // Gothic Crimson Bat Helmet
      const kivaG = ctx.createLinearGradient(-120, -220, 120, 120);
      kivaG.addColorStop(0, '#dc2626');
      kivaG.addColorStop(0.55, '#7f1d1d');
      kivaG.addColorStop(1, '#2b090c');
      ctx.fillStyle = kivaG;
      ctx.beginPath();
      ctx.moveTo(0, -162);
      ctx.lineTo(84, -242);
      ctx.lineTo(132, -32);
      ctx.lineTo(96, 102);
      ctx.lineTo(0, 142);
      ctx.lineTo(-96, 102);
      ctx.lineTo(-132, -32);
      ctx.lineTo(-84, -242);
      ctx.closePath();
      ctx.fill();

      // Golden Wing-frame Eyebrows & Glowing Amber Eyes
      ctx.shadowBlur = 0;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(side * 12, 18);
        ctx.lineTo(side * 112, -52);
        ctx.lineTo(side * 96, 44);
        ctx.lineTo(side * 24, 58);
        ctx.closePath();
        fillCompoundEye(ctx, side * 62, 6, 52, '#fbbf24', '#b45309');
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'DOUBLE': {
      // Split Cyclone Green (viewer left) / Joker Black-Purple (viewer right)
      drawShoulders('#10b981', '#a855f7', '#11131a');

      // Left half Cyclone Metallic Green
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.ellipse(0, -18, 124, 152, 0, Math.PI * 0.5, Math.PI * 1.5);
      ctx.fill();
      // Right half Joker Gloss Black/Purple
      ctx.fillStyle = '#1e1b2e';
      ctx.beginPath();
      ctx.ellipse(0, -18, 124, 152, 0, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.fill();

      // Silver center divider + iconic W twin antennae!
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-7, -172, 14, 306);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(0, -135);
      ctx.lineTo(-98, -246);
      ctx.moveTo(0, -135);
      ctx.lineTo(98, -246);
      ctx.stroke();

      // Crimson Red Compound Eyes
      ctx.shadowBlur = 0;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(side * 14, 12);
        ctx.lineTo(side * 110, -48);
        ctx.lineTo(side * 100, 44);
        ctx.lineTo(side * 18, 56);
        ctx.closePath();
        fillCompoundEye(ctx, side * 60, 6, 50, '#ff2e4c', '#881337');
        ctx.strokeStyle = '#090a0f';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'ZIO': {
      drawShoulders('#d90368', '#f8fafc', '#181822');

      // Clockwork Silver & Black Helmet
      ctx.fillStyle = '#181822';
      ctx.beginPath();
      ctx.ellipse(0, -18, 124, 150, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 14;
      ctx.stroke();

      // Sweeping Clock-Hand Antennae (10:10)
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(0, -145);
      ctx.lineTo(-105, -246);
      ctx.moveTo(0, -145);
      ctx.lineTo(122, -264);
      ctx.stroke();

      // Glowing Pink/Magenta Katakana "ライダー" Visor!
      ctx.fillStyle = '#ff1f7a';
      ctx.shadowColor = '#ff1f7a';
      ctx.shadowBlur = 20;
      ctx.font = '900 66px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ライダー', 0, -4);
      break;
    }

    default: {
      // Attack Ride / Action Symbol Dramatic Visualization
      ctx.shadowBlur = 24;
      ctx.shadowColor = card.glowColor;
      drawRiderCrest(ctx, card.crest, 0, -10, 148, card.primaryColor, card.secondaryColor);
      break;
    }
  }

  ctx.restore();
}

/**
 * Draws the authentic Bandai CSM Left-Side Vertical Optical Barcode + Lower-Left Binary Code Strip!
 */
function drawCsmBarcode(ctx: CanvasRenderingContext2D, barcode: string) {
  const bx = 26;
  const by = 132;
  const bw = 54;
  const bh = 592;

  // Clean crisp white barcode bed
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(bx, by, bw, bh);

  // Subtle dark left frame rail
  ctx.fillStyle = '#09090d';
  ctx.fillRect(bx, by, 4, bh);

  const bits = (barcode + '1011010110').slice(0, 26);
  const stepY = (bh - 28) / bits.length;

  for (let i = 0; i < bits.length; i++) {
    const bit = bits[i] === '1';
    const y = by + 14 + i * stepY;
    const h = bit ? stepY * 0.72 : stepY * 0.34;
    ctx.fillStyle = '#0a0b10';
    ctx.fillRect(bx + 8, y, bw - 14, h);
  }

  // Authentic small black registration triangle notch on barcode edge
  ctx.fillStyle = '#0a0b10';
  ctx.beginPath();
  ctx.moveTo(bx + bw, by + bh * 0.5 - 12);
  ctx.lineTo(bx + bw - 12, by + bh * 0.5);
  ctx.lineTo(bx + bw, by + bh * 0.5 + 12);
  ctx.closePath();
  ctx.fill();
}

/**
 * Generates a 1:1 Bandai CSM / TV-Prop Authentic Rider Card Front Canvas (590 x 860).
 */
export function createCardFrontCanvas(card: RiderCard): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d')!;

  const isFinal =
    card.category === 'FINAL_ATTACK_RIDE' || card.category === 'FINAL_FORM_RIDE';
  const isAttack = card.category === 'ATTACK_RIDE';

  // 1. Authentic Crisp White PVC Outer Card Border (Real CSM cards have a clean white outer margin!)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // 2. Inner Metallic Card Body Field
  const pad = 16;
  const innerW = CARD_W - pad * 2;
  const innerH = CARD_H - pad * 2;

  const fieldGrad = ctx.createLinearGradient(pad, pad, CARD_W - pad, CARD_H - pad);
  if (isFinal) {
    // Authentic Radiant Gold & Magenta Foil Final Attack / Form Card
    fieldGrad.addColorStop(0, '#f59e0b');
    fieldGrad.addColorStop(0.35, '#fde047');
    fieldGrad.addColorStop(0.65, '#d97706');
    fieldGrad.addColorStop(1, '#92400e');
  } else if (isAttack) {
    // Authentic Dark Metallic Silver/Black Attack Ride Card
    fieldGrad.addColorStop(0, '#334155');
    fieldGrad.addColorStop(0.45, '#0f172a');
    fieldGrad.addColorStop(0.75, '#1e293b');
    fieldGrad.addColorStop(1, '#090b10');
  } else if (card.crest === 'DOUBLE') {
    // Cyclone Green / Joker Purple split card backdrop!
    fieldGrad.addColorStop(0, '#059669');
    fieldGrad.addColorStop(0.49, '#10b981');
    fieldGrad.addColorStop(0.51, '#581c87');
    fieldGrad.addColorStop(1, '#3b0764');
  } else {
    // Bold authentic Kamen Ride primary Rider color field (Decade = vivid Magenta!)
    fieldGrad.addColorStop(0, card.primaryColor);
    fieldGrad.addColorStop(0.55, card.primaryColor);
    fieldGrad.addColorStop(1, '#11121a');
  }
  ctx.fillStyle = fieldGrad;
  ctx.fillRect(pad, pad, innerW, innerH);

  // 3. Authentic Subtle Metallic Foil Sunburst / Speed Lines in background
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad, pad, innerW, innerH);
  ctx.clip();

  const burstCx = CARD_W * 0.56;
  const burstCy = CARD_H * 0.46;
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI * 2) / 24;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.08)';
    ctx.beginPath();
    ctx.moveTo(burstCx, burstCy);
    ctx.lineTo(burstCx + Math.cos(a) * 620, burstCy + Math.sin(a) * 620);
    ctx.lineTo(burstCx + Math.cos(a + 0.11) * 620, burstCy + Math.sin(a + 0.11) * 620);
    ctx.closePath();
    ctx.fill();
  }

  // Large Subtle Rider Crest Watermark behind the Rider Portrait
  ctx.globalAlpha = isFinal ? 0.34 : 0.18;
  drawRiderCrest(
    ctx,
    card.crest,
    CARD_W * 0.56,
    CARD_H * 0.45,
    185,
    '#ffffff',
    '#ffffff',
    '#ffffff'
  );
  ctx.globalAlpha = 1;

  // 4. Heroic Center Rider Helmet & Upper Chest Portrait (or Final Attack Hologram Crest!)
  if (isFinal) {
    // Final Attack / Final Form iconic giant glowing Rider Crest + Decade Foil Rings
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(CARD_W * 0.56, CARD_H * 0.46, 178, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(15, 10, 20, 0.55)';
    ctx.beginPath();
    ctx.arc(CARD_W * 0.56, CARD_H * 0.46, 166, 0, Math.PI * 2);
    ctx.fill();

    drawRiderCrest(
      ctx,
      card.crest,
      CARD_W * 0.56,
      CARD_H * 0.46,
      144,
      card.primaryColor,
      '#fde047'
    );
  } else {
    drawRiderPortrait(ctx, card, CARD_W * 0.56, CARD_H * 0.49, 0.96);
  }

  ctx.restore();

  // 5. Authentic Top Category Header Bar (e.g. "KAMENRIDE" / "ATTACKRIDE" / "FINAL ATTACKRIDE")
  ctx.fillStyle = '#090a0f';
  ctx.fillRect(pad, pad, innerW, 96);

  // Diagonal metallic accent slash on header
  ctx.fillStyle = isFinal ? '#fde047' : card.primaryColor;
  ctx.beginPath();
  ctx.moveTo(pad, pad + 88);
  ctx.lineTo(CARD_W - pad, pad + 88);
  ctx.lineTo(CARD_W - pad, pad + 98);
  ctx.lineTo(pad, pad + 98);
  ctx.closePath();
  ctx.fill();

  // Small crisp Rider Crest Emblem in top-left header box
  ctx.fillStyle = '#181a24';
  ctx.fillRect(pad + 10, pad + 10, 72, 72);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad + 10, pad + 10, 72, 72);
  drawRiderCrest(ctx, card.crest, pad + 46, pad + 46, 26, card.primaryColor, '#f8fafc');

  // Authentic Tight-Tracked Header Text ("KAMENRIDE" like real Bandai cards!)
  const headerText = card.voicePrefix.replace(' ', '');
  ctx.fillStyle = isFinal ? '#fde047' : '#ffffff';
  ctx.font = `900 ${headerText.length > 12 ? 32 : 42}px "Orbitron", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(headerText, CARD_W * 0.56, pad + 48);

  // 6. Authentic Left-Edge Optical Barcode (ONLY on the left edge, true to real CSM cards!)
  drawCsmBarcode(ctx, card.barcode);

  // 7. Authentic Bottom Black Angled Nameplate (Clean English + Katakana, zero clutter!)
  ctx.fillStyle = '#090a0f';
  ctx.beginPath();
  ctx.moveTo(pad, CARD_H - pad - 114);
  ctx.lineTo(CARD_W - pad, CARD_H - pad - 114);
  ctx.lineTo(CARD_W - pad, CARD_H - pad);
  ctx.lineTo(pad, CARD_H - pad);
  ctx.closePath();
  ctx.fill();

  // Metallic silver/gold divider line above nameplate
  ctx.fillStyle = isFinal ? '#fde047' : '#e2e8f0';
  ctx.fillRect(pad, CARD_H - pad - 116, innerW, 5);

  // Bold English Rider Name
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${card.nameEn.length > 10 ? 38 : 48}px "Orbitron", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(card.nameEn, CARD_W * 0.54, CARD_H - pad - 68);

  // Authentic Japanese Katakana + tiny serial code
  ctx.fillStyle = isFinal ? '#fde047' : '#cbd5e1';
  ctx.font = '700 20px "Noto Sans SC", sans-serif';
  ctx.fillText(card.nameJp, CARD_W * 0.54, CARD_H - pad - 26);

  // Inner sharp black keyline framing the whole card
  ctx.strokeStyle = '#090a0f';
  ctx.lineWidth = 4;
  ctx.strokeRect(pad, pad, innerW, innerH);

  return canvas;
}

/**
 * Generates an AUTHENTIC 1:1 CSM Per-Rider Card Back!
 * Real Decade Rider Cards display THAT Rider's giant metallic Crest inside the iconic dark/silver circular back!
 */
export function createCardBackCanvas(card?: RiderCard): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d')!;

  const crest: RiderCrestId = card ? card.crest : 'DECADE';
  const accent = card ? card.primaryColor : '#e60064';

  // Crisp white outer PVC border
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  const pad = 16;
  const innerW = CARD_W - pad * 2;
  const innerH = CARD_H - pad * 2;

  // Classic charcoal-obsidian & brushed silver back field
  const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  bg.addColorStop(0, '#14151e');
  bg.addColorStop(0.5, '#222532');
  bg.addColorStop(1, '#0c0d13');
  ctx.fillStyle = bg;
  ctx.fillRect(pad, pad, innerW, innerH);

  // Symmetric top & bottom metallic silver chevron bands
  ctx.fillStyle = '#090a0f';
  ctx.fillRect(pad, pad, innerW, 92);
  ctx.fillRect(pad, CARD_H - pad - 92, innerW, 92);

  // Decade vertical barcode lines subtle texture
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = '#ffffff';
  for (let x = pad + 24; x < CARD_W - pad; x += 36) {
    ctx.fillRect(x, pad + 92, 10, innerH - 184);
  }
  ctx.restore();

  // Iconic Centered Metallic Circle Medallion containing the Rider's Crest
  const cx = CARD_W / 2;
  const cy = CARD_H / 2;

  // Outer chrome ring
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 198, 0, Math.PI * 2);
  ctx.stroke();

  // Colored inner accent ring
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 182, 0, Math.PI * 2);
  ctx.stroke();

  // Dark brushed disc behind Crest
  ctx.fillStyle = '#0b0c12';
  ctx.beginPath();
  ctx.arc(cx, cy, 176, 0, Math.PI * 2);
  ctx.fill();

  // Draw the giant crisp Rider Crest right in the center!
  drawRiderCrest(ctx, crest, cx, cy, 134, accent, '#f8fafc');

  // Top & Bottom mirrored "KAMEN RIDER DECADE" classic typography
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '900 24px "Orbitron", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KAMEN RIDER', cx, pad + 46);

  ctx.save();
  ctx.translate(cx, CARD_H - pad - 46);
  ctx.rotate(Math.PI);
  ctx.fillText('KAMEN RIDER', 0, 0);
  ctx.restore();

  ctx.strokeStyle = '#090a0f';
  ctx.lineWidth = 4;
  ctx.strokeRect(pad, pad, innerW, innerH);

  return canvas;
}

/**
 * 1:1 REAL-LIFE DECADRIVER CENTER FACEPLATE TEXTURE (2048x2048):
 * Matches the real Bandai CSM Decadriver Ver.2 (Classic White) & Neo Decadriver (Magenta) front face:
 * - Authentic sculpted Pearl White / Metallic Magenta front armor face
 * - Seamless horizontal matte-black channel bands at 3 & 9 o'clock connecting into left/right sliding handles
 * - Classic 2009: EXACT 9 official Heisei Phase 1 Rider Crests (Kuuga..Kiva) in razor-sharp jet-black
 *   positioned at the exact real-life angles clockwise from the 12:00 Green O-Signal!
 * - Neo 2019: ALL 19 official Heisei Rider Crests (9 Phase 1 inner + 10 Phase 2 outer, + Decade in center = 20!)
 *   extracted directly from the official Bandai Rider Cards!
 */
export function getCenterFaceplateTexture(edition: DriverEdition): THREE.CanvasTexture {
  const existing = faceplateCache.get(edition);
  if (existing) return existing;

  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const renderFaceplate = () => {
    const cx = size / 2;
    const cy = size / 2;
    // World radius mapped across [0..size] is [-1.14 .. +1.14] => 1 world unit = size / 2.28 = 898.25 px
    const scale = size / 2.28;

    // 1. Base automotive clearcoat Pearl White (Classic) or Metallic Magenta (Neo)
    const baseGrad = ctx.createRadialGradient(cx, cy - 180, 260, cx, cy, size * 0.56);
    if (edition === 'CLASSIC') {
      baseGrad.addColorStop(0, '#dfe4ee');
      baseGrad.addColorStop(0.62, '#d2d8e4');
      baseGrad.addColorStop(1, '#bfc7d6');
    } else {
      baseGrad.addColorStop(0, '#e6006b');
      baseGrad.addColorStop(0.62, '#d1005f');
      baseGrad.addColorStop(1, '#a9004c');
    }
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    // 2. Authentic Horizontal Matte-Black Center Channel Bands at 3 & 9 o'clock (connecting to handles!)
    const bandHalfH = 0.255 * scale;
    const bandGrad = ctx.createLinearGradient(0, cy - bandHalfH, 0, cy + bandHalfH);
    bandGrad.addColorStop(0, '#181a22');
    bandGrad.addColorStop(0.5, '#0d0e14');
    bandGrad.addColorStop(1, '#181a22');
    ctx.fillStyle = bandGrad;
    ctx.fillRect(0, cy - bandHalfH, size, bandHalfH * 2);

    // Crisp recessed silver-grey trim grooves bordering top & bottom of the horizontal black channel
    ctx.fillStyle = edition === 'CLASSIC' ? 'rgba(15, 18, 28, 0.24)' : 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(0, cy - bandHalfH - 10, size, 10);
    ctx.fillRect(0, cy + bandHalfH, size, 10);

    // Subtle sculpted concentric panel bevel groove around the central silver turret aperture (r = 0.705)
    ctx.strokeStyle = edition === 'CLASSIC' ? 'rgba(15, 20, 32, 0.22)' : 'rgba(10, 5, 12, 0.38)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, 0.715 * scale, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle outer sculpted border contour line
    ctx.strokeStyle = edition === 'CLASSIC' ? 'rgba(15, 20, 32, 0.14)' : 'rgba(255, 180, 220, 0.18)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 1.035 * scale, 0, Math.PI * 2);
    ctx.stroke();

    // 3. Draw 100% OFFICIAL BANDAI RIDER CRESTS directly on the faceplate!
    // Angle convention: 0 deg = 12 o'clock (top, where Green O-Signal sits), clockwise positive.
    const drawCrestAtDeg = (atlasIdx: number, degClockwise: number, worldR: number, worldSize: number) => {
      const rad = ((degClockwise - 90) * Math.PI) / 180;
      const px = cx + Math.cos(rad) * worldR * scale;
      const py = cy + Math.sin(rad) * worldR * scale;
      const pxSize = worldSize * scale;

      ctx.save();
      ctx.translate(px, py);
      // Radially aligned outward (matching the real Bandai Decadriver prop!)
      ctx.rotate((degClockwise * Math.PI) / 180);

      // Subtle micro-emboss highlight underneath for crisp physical tampo-print depth
      if (edition === 'NEO') {
        drawAtlasCrest(ctx, atlasIdx, 0, 2, pxSize, 'rgba(255, 220, 238, 0.22)');
      } else {
        drawAtlasCrest(ctx, atlasIdx, 0, 2, pxSize, 'rgba(255, 255, 255, 0.55)');
      }
      drawAtlasCrest(ctx, atlasIdx, 0, 0, pxSize, '#0f1117');
      ctx.restore();
    };

    // Exact 9 Heisei Phase 1 positions matching final_formride_decadriver_png.webp 1:1!
    // Cleanly cleared from 12:00 Green O-Signal, 3:00/9:00 black handle channels, and side wing overlap!
    const phase1Slots: Array<{ idx: number; deg: number }> = [
      { idx: 0, deg: 32 },   // Kuuga
      { idx: 1, deg: 58 },   // Agito
      { idx: 2, deg: 122 },  // Ryuki
      { idx: 3, deg: 150 },  // Faiz
      { idx: 4, deg: 180 },  // Blade (bottom center)
      { idx: 5, deg: 210 },  // Hibiki
      { idx: 6, deg: 238 },  // Kabuto
      { idx: 7, deg: 302 },  // Den-O
      { idx: 8, deg: 328 }   // Kiva
    ];

    if (edition === 'CLASSIC') {
      phase1Slots.forEach((slot) => {
        drawCrestAtDeg(slot.idx, slot.deg, 0.885, 0.21);
      });
    } else {
      // Neo Decadriver (2019 Magenta): ALL 19 Heisei Crests cleanly unclipped around the faceplate (+ Decade in center = 20!)
      // Inner arc: 9 Heisei Phase 1 crests (Kuuga..Kiva)
      phase1Slots.forEach((slot) => {
        drawCrestAtDeg(slot.idx, slot.deg, 0.798, 0.145);
      });

      // Outer arc: 10 Heisei Phase 2 crests (W..Zi-O), symmetrically balanced 2 + 3 + 3 + 2 with zero wing/band clipping!
      const phase2Slots: Array<{ idx: number; deg: number }> = [
        { idx: 10, deg: 22 },   // W (top-right)
        { idx: 11, deg: 46 },   // OOO (upper-right)
        { idx: 12, deg: 126 },  // Fourze (lower-right)
        { idx: 13, deg: 146 },  // Wizard (bottom-right)
        { idx: 14, deg: 166 },  // Gaim (bottom-right-center)
        { idx: 15, deg: 194 },  // Drive (bottom-left-center)
        { idx: 16, deg: 214 },  // Ghost (bottom-left)
        { idx: 17, deg: 234 },  // Ex-Aid (lower-left)
        { idx: 18, deg: 314 },  // Build (upper-left)
        { idx: 19, deg: 338 }   // Zi-O (top-left)
      ];
      phase2Slots.forEach((slot) => {
        drawCrestAtDeg(slot.idx, slot.deg, 0.96, 0.148);
      });
    }

    tex.needsUpdate = true;
  };

  renderFaceplate();
  ensureHeiseiAtlas(renderFaceplate);

  faceplateCache.set(edition, tex);
  return tex;
}

/**
 * Generates the authentic top metallic silver crown bar engraved with "D E C A D E"
 * matching the real Bandai Decadriver prop (as seen on final_formride_decadriver_png.webp)!
 */
export function getDecadeTopArchTexture(): THREE.CanvasTexture {
  if (topArchTextureCache) return topArchTextureCache;

  const w = 1024;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#c8d0dc');
  bg.addColorStop(0.45, '#aeb8c6');
  bg.addColorStop(1, '#8c96a6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle brushed aluminum grain
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }

  // Engraved "D  E  C  A  D  E" recessed typography
  const letters = ['D', 'E', 'C', 'A', 'D', 'E'];
  ctx.font = '900 84px "Orbitron", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  letters.forEach((ch, idx) => {
    const lx = 172 + idx * 136;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillText(ch, lx, h / 2 + 4);
    ctx.fillStyle = '#252934';
    ctx.fillText(ch, lx, h / 2);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  topArchTextureCache = tex;
  return tex;
}

/**
 * Generates the 1:1 CSM Machined Brushed-Silver Circular Camera-Lens Ring surrounding the central ruby dome
 * (clean lathe-turned chrome ring with subtle optical alignment ticks — matches final_formride_decadriver_png.webp!).
 */
export function getBezelEmblemRingTexture(edition: DriverEdition): THREE.CanvasTexture {
  const existing = bezelRingCache.get(edition);
  if (existing) return existing;

  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  // Anisotropic brushed silver/chrome camera-lens bezel gradient
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#eef3fa');
  grad.addColorStop(0.28, '#c5cedc');
  grad.addColorStop(0.5, '#f4f7fc');
  grad.addColorStop(0.75, '#aeb8c8');
  grad.addColorStop(1, '#dce3ee');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle precision concentric lathe-turned metal grooves
  for (let r = 310; r <= 496; r += 6) {
    ctx.strokeStyle = r % 12 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(20,25,38,0.08)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Stepped dark recessed bevel shadow around inner lens well & outer barrel edge
  ctx.strokeStyle = '#1d212c';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 496, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = edition === 'NEO' ? '#3a0a24' : '#181c26';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(cx, cy, 316, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp subtle camera-lens degree notch ticks around the silver ring
  ctx.strokeStyle = 'rgba(18, 22, 34, 0.24)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const r0 = i % 9 === 0 ? 452 : 466;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * 484, cy + Math.sin(a) * 484);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  bezelRingCache.set(edition, tex);
  return tex;
}

export function getCardFrontTexture(card: RiderCard): THREE.Texture {
  const existing = frontTextureCache.get(card.id);
  if (existing) return existing;

  // Load the REAL 1:1 official TV-prop Rider Card image directly as WebGL texture!
  const tex = textureLoader.load(resolvePublicAsset(card.imageUrl));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  frontTextureCache.set(card.id, tex);
  return tex;
}

export function getCardFrontDataUrl(card: RiderCard): string {
  return resolvePublicAsset(card.imageUrl);
}

export function getCardBackTexture(_card?: RiderCard): THREE.Texture {
  if (realCardBackTexture) return realCardBackTexture;
  const tex = textureLoader.load(REAL_CARD_BACK_URL);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  realCardBackTexture = tex;
  return tex;
}

export function getCardBackDataUrl(_card?: RiderCard): string {
  return REAL_CARD_BACK_URL;
}

/**
 * Generates the 1:1 CSM Ver.2 Central Ruby-Red Optical Crystal Lens Display (1024x1024):
 * - Deep crimson/ruby optical chamber matching the real TV prop ("クリアレッド" lens)
 * - Concentric Fresnel optical lens rings + subtle metallic hologram scanlines + 3-color optical bezel dots
 * - Displays the 100% OFFICIAL BANDAI RIDER CREST extracted directly from the real Rider Cards!
 */
export function getCrestLensTexture(card: RiderCard | null): THREE.CanvasTexture {
  const key = card ? card.id : 'DEFAULT_DECADE';
  const existing = lensTextureCache.get(key);
  if (existing) return existing;

  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const cx = size / 2;
  const cy = size / 2;

  const drawOpticalBackdrop = (accentColor: string, isIdleDecade: boolean) => {
    // Deep ruby-crimson CSM Ver.2 suit-prop optical chamber backdrop
    const bg = ctx.createRadialGradient(cx, cy - 36, 20, cx, cy, size * 0.5);
    if (isIdleDecade) {
      bg.addColorStop(0, '#c8143c');
      bg.addColorStop(0.45, '#7c0922');
      bg.addColorStop(0.78, '#360410');
      bg.addColorStop(1, '#120206');
    } else {
      bg.addColorStop(0, accentColor);
      bg.addColorStop(0.42, '#5c0c24');
      bg.addColorStop(0.78, '#200510');
      bg.addColorStop(1, '#090207');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Fine metallic barcode holographic micro-scanlines inside the lens chamber
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
    for (let x = 80; x < size - 80; x += 14) {
      const barW = (x * 7) % 5 === 0 ? 5 : 2;
      ctx.fillRect(x, 0, barW, size);
    }

    // Concentric camera-lens optical Fresnel rings
    for (let r = 130; r <= 440; r += 62) {
      ctx.strokeStyle = r === 440 ? 'rgba(255, 255, 255, 0.28)' : 'rgba(255, 215, 225, 0.14)';
      ctx.lineWidth = r === 440 ? 4 : 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Authentic subtle 3-color optical indicator ring (Red top, Green bottom-left, Blue bottom-right)
    // directly referencing the official Bandai Decadriver circular badge on every Rider Card!
    const ringR = 468;
    ctx.lineWidth = 10;
    const arcs: Array<{ start: number; end: number; color: string; dot: number }> = [
      { start: -Math.PI * 0.72, end: -Math.PI * 0.28, color: 'rgba(239, 68, 68, 0.72)', dot: -Math.PI * 0.5 },
      { start: Math.PI * 0.62, end: Math.PI * 1.05, color: 'rgba(34, 197, 94, 0.72)', dot: Math.PI * 0.83 },
      { start: -Math.PI * 0.05, end: Math.PI * 0.38, color: 'rgba(59, 130, 246, 0.72)', dot: Math.PI * 0.17 }
    ];
    arcs.forEach((a) => {
      ctx.strokeStyle = a.color;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, a.start, a.end);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a.dot) * ringR, cy + Math.sin(a.dot) * ringR, 9, 0, Math.PI * 2);
      ctx.fill();
    });
  };

  const compositeCrestCanvas = (crestSource: HTMLCanvasElement | null, atlasIdx: number | null) => {
    const isIdle = !card;
    const glow = card ? card.glowColor : '#ff1f7a';
    drawOpticalBackdrop(glow, isIdle);

    const crestSize = 570;

    // Luminous optical halo behind the official Rider Crest
    ctx.save();
    ctx.shadowColor = isIdle ? '#ff2a6d' : glow;
    ctx.shadowBlur = 42;

    if (atlasIdx !== null && heiseiAtlasLoaded) {
      // Dark metallic emboss drop for crisp physical depth behind the ruby glass
      drawAtlasCrest(ctx, atlasIdx, cx, cy + 8, crestSize, 'rgba(15, 2, 8, 0.72)');
      // Crisp bright metallic-silver official Bandai Rider Crest!
      drawAtlasCrest(ctx, atlasIdx, cx, cy, crestSize, isIdle ? '#ffe4ec' : '#ffffff');
    } else if (crestSource) {
      // Crisp extracted official crest directly from the inserted Rider Card!
      ctx.drawImage(crestSource, cx - crestSize / 2, cy - crestSize / 2, crestSize, crestSize);
    } else {
      // Instant vector fallback while image/atlas finishes loading (usually <5ms)
      drawRiderCrest(ctx, card ? card.crest : 'DECADE', cx, cy, 225, '#ffffff', '#ffe4ec', '#ffffff');
    }
    ctx.restore();

    // Realistic curved convex glass specular arc at top-left of crystal chamber
    const glint = ctx.createRadialGradient(cx - 135, cy - 165, 10, cx - 120, cy - 150, 240);
    glint.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
    glint.addColorStop(0.55, 'rgba(255, 255, 255, 0.06)');
    glint.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glint;
    ctx.fillRect(0, 0, size, size);

    tex.needsUpdate = true;
  };

  const atlasIdx = card ? matchHeiseiAtlasIndex(card) : 9; // Default idle = Official Decade Crest (slot 9)

  // Initial immediate render
  compositeCrestCanvas(null, atlasIdx);

  if (atlasIdx !== null) {
    ensureHeiseiAtlas(() => {
      compositeCrestCanvas(null, atlasIdx);
    });
  } else if (card) {
    // Dynamically extract the 100% official Bandai Rider Crest directly from this card's image!
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const extracted = extractCrestCanvasFromCard(img, card);
      if (extracted) {
        compositeCrestCanvas(extracted, null);
      }
    };
    img.src = resolvePublicAsset(card.imageUrl);
  }

  lensTextureCache.set(key, tex);
  return tex;
}
