import * as THREE from 'three';
import { DriverEdition, RiderCard, RiderCrestId } from '../types/rider';

const frontTextureCache = new Map<string, THREE.Texture>();
const lensTextureCache = new Map<string, THREE.CanvasTexture>();
const bezelRingCache = new Map<DriverEdition, THREE.CanvasTexture>();
let realCardBackTexture: THREE.Texture | null = null;
const textureLoader = new THREE.TextureLoader();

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
 * Generates a high-resolution 1:1 CSM Central Bezel Ring Texture displaying the 9 Heisei Rider Crests
 * (Classic 2009) or 20 Heisei Rider Crests (Neo 2019) engraved cleanly around the black/silver ring!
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

  // Matte black metallic ring backing
  ctx.fillStyle = '#111218';
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric machined metallic grooves
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  for (let r = 320; r <= 485; r += 18) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Outer & inner bright brushed silver bezel rim lines
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(cx, cy, 488, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 314, 0, Math.PI * 2);
  ctx.stroke();

  const phase1: { crest: RiderCrestId; color: string }[] = [
    { crest: 'KUUGA', color: '#ef4444' },
    { crest: 'AGITO', color: '#facc15' },
    { crest: 'RYUKI', color: '#dc2626' },
    { crest: 'FAIZ', color: '#f87171' },
    { crest: 'BLADE', color: '#3b82f6' },
    { crest: 'HIBIKI', color: '#a855f7' },
    { crest: 'KABUTO', color: '#22d3ee' },
    { crest: 'DENO', color: '#fb7185' },
    { crest: 'KIVA', color: '#f59e0b' },
    { crest: 'DECADE', color: '#ff1f7a' }
  ];

  const items =
    edition === 'CLASSIC'
      ? phase1
      : [
          ...phase1,
          { crest: 'DOUBLE' as RiderCrestId, color: '#10b981' },
          { crest: 'ZIO' as RiderCrestId, color: '#ff1f7a' },
          { crest: 'KUUGA' as RiderCrestId, color: '#facc15' },
          { crest: 'FAIZ' as RiderCrestId, color: '#38bdf8' },
          { crest: 'KABUTO' as RiderCrestId, color: '#ef4444' },
          { crest: 'BLADE' as RiderCrestId, color: '#60a5fa' },
          { crest: 'HIBIKI' as RiderCrestId, color: '#c084fc' },
          { crest: 'DENO' as RiderCrestId, color: '#f43f5e' },
          { crest: 'KIVA' as RiderCrestId, color: '#fbbf24' },
          { crest: 'ZIO' as RiderCrestId, color: '#e879f9' }
        ];

  const ringR = 402;
  const medalR = edition === 'CLASSIC' ? 54 : 36;

  items.forEach((item, i) => {
    const angle = (i / items.length) * Math.PI * 2 - Math.PI / 2;
    const mx = cx + Math.cos(angle) * ringR;
    const my = cy + Math.sin(angle) * ringR;

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(angle + Math.PI / 2);

    // Recessed silver-bordered Rider emblem medallion
    ctx.fillStyle = '#08090d';
    ctx.beginPath();
    ctx.arc(0, 0, medalR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = edition === 'NEO' ? '#ff4da6' : '#cbd5e1';
    ctx.lineWidth = edition === 'CLASSIC' ? 5 : 3;
    ctx.stroke();

    drawRiderCrest(ctx, item.crest, 0, 0, medalR * 0.66, item.color, '#ffffff');
    ctx.restore();
  });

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
 * Generates the crisp Rider Emblem seen inside the Decadriver's central clear crystal window!
 */
export function getCrestLensTexture(card: RiderCard | null): THREE.CanvasTexture {
  const key = card ? card.id : 'DEFAULT_DECADE';
  const existing = lensTextureCache.get(key);
  if (existing) return existing;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#06070c';
  ctx.fillRect(0, 0, size, size);

  const primary = card ? card.primaryColor : '#e60064';
  const secondary = card ? card.secondaryColor : '#f8fafc';
  const glow = card ? card.glowColor : '#ff1f7a';
  const crest: RiderCrestId = card ? card.crest : 'DECADE';

  const rg = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, 240);
  rg.addColorStop(0, glow + '99');
  rg.addColorStop(0.55, primary + '33');
  rg.addColorStop(1, '#06070c');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric camera-lens reticle rings
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  for (let r = 74; r <= 220; r += 46) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawRiderCrest(ctx, crest, size / 2, size / 2, 148, primary, secondary);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  lensTextureCache.set(key, tex);
  return tex;
}
