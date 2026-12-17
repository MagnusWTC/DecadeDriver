import { DriverEdition, RiderCard } from '../types/rider';

export interface PhotoCaptureMeta {
  edition: DriverEdition;
  loadedCard: RiderCard | null;
  tsukasaFilter: boolean;
}

/**
 * Renders a collector-grade Decade CSM film frame from a captured WebGL snapshot image.
 * When `tsukasaFilter` is true, applies an authentic homage to Tsukasa Kadoya's
 * infamous twin-lens camera (skewed tilt, magenta/cyan chromatic ghosting, double exposure, film vignette).
 */
export function renderDecadePhoto(
  sourceImg: HTMLImageElement | HTMLCanvasElement,
  meta: PhotoCaptureMeta
): string {
  const outW = 1200;
  const outH = 820;
  const padX = 48;
  const padTop = 58;
  const photoW = outW - padX * 2;
  const photoH = 604;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Dark Collector Film Card Base
  const bgGrad = ctx.createLinearGradient(0, 0, outW, outH);
  bgGrad.addColorStop(0, '#0a0a12');
  bgGrad.addColorStop(0.5, '#11111d');
  bgGrad.addColorStop(1, '#090910');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, outW, outH);

  // Subtle outer hairline border
  ctx.strokeStyle = meta.tsukasaFilter ? 'rgba(255, 31, 122, 0.55)' : 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, outW - 20, outH - 20);

  // 2. Top Decade Barcode Accent Strip
  const barColors = ['#e60064', '#f8fafc', '#e60064', '#22d3ee', '#e60064', '#facc15'];
  let bx = padX;
  for (let i = 0; i < 18; i++) {
    const bw = i % 3 === 0 ? 10 : i % 2 === 0 ? 5 : 3;
    ctx.fillStyle = barColors[i % barColors.length];
    ctx.fillRect(bx, 22, bw, 18);
    bx += bw + 5;
  }

  ctx.font = '700 16px Orbitron, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    meta.edition === 'NEO' ? 'NEO DECADRIVER // 2019 MAGENTA' : 'DECADRIVER // 2009 CLASSIC',
    bx + 16,
    31
  );

  ctx.textAlign = 'right';
  ctx.font = '700 14px Orbitron, sans-serif';
  ctx.fillStyle = meta.tsukasaFilter ? '#ff4da6' : '#94a3b8';
  ctx.fillText(
    meta.tsukasaFilter ? 'BLACKBIRD FLY // TSUKASA MODE' : 'HIKARI STUDIO // CSM 3D',
    outW - padX,
    31
  );
  ctx.textAlign = 'left';

  // 3. Draw Photo Viewport (Aspect-fill crop centered)
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(padX, padTop, photoW, photoH, 10);
  ctx.clip();

  const srcW = sourceImg instanceof HTMLImageElement ? sourceImg.naturalWidth : sourceImg.width;
  const srcH = sourceImg instanceof HTMLImageElement ? sourceImg.naturalHeight : sourceImg.height;
  const srcAspect = srcW / Math.max(1, srcH);
  const dstAspect = photoW / photoH;

  let drawW = photoW;
  let drawH = photoH;
  if (srcAspect > dstAspect) {
    drawH = photoH;
    drawW = photoH * srcAspect;
  } else {
    drawW = photoW;
    drawH = photoW / srcAspect;
  }
  const drawX = padX + (photoW - drawW) / 2;
  const drawY = padTop + (photoH - drawH) / 2;

  if (!meta.tsukasaFilter) {
    // Clean high-definition CSM shot
    ctx.drawImage(sourceImg, drawX, drawY, drawW, drawH);
  } else {
    // Tsukasa Kadoya's Infamous "Distorted World" Twin-Lens Camera Effect!
    const cx = padX + photoW / 2;
    const cy = padTop + photoH / 2;

    // Slight crooked zoom-in base
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.048); // ~ -2.75 deg signature crooked horizon!
    ctx.scale(1.07, 1.07);
    ctx.filter = 'contrast(1.16) saturate(1.22)';
    ctx.drawImage(sourceImg, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    // Magenta chromatic ghost offset (right-shifted double exposure)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.34;
    ctx.translate(cx + 15, cy - 6);
    ctx.rotate(-0.032);
    ctx.scale(1.09, 1.05);
    ctx.filter = 'hue-rotate(-22deg) saturate(1.8) blur(1.4px)';
    ctx.drawImage(sourceImg, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    // Cyan chromatic ghost offset (left-shifted)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.24;
    ctx.translate(cx - 14, cy + 7);
    ctx.rotate(-0.064);
    ctx.scale(1.06, 1.08);
    ctx.filter = 'hue-rotate(155deg) saturate(1.6) blur(1.6px)';
    ctx.drawImage(sourceImg, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    // Horizontal dimensional distortion slice bands (subtle warp glitch)
    ctx.save();
    ctx.globalAlpha = 0.38;
    for (let i = 0; i < 4; i++) {
      const sy = padTop + 85 + i * 130;
      const sh = 14 + (i % 2) * 10;
      const shift = i % 2 === 0 ? 18 : -16;
      ctx.drawImage(canvas, padX, sy, photoW, sh, padX + shift, sy, photoW, sh);
    }
    ctx.restore();

    // Vintage magenta light leak on left edge
    const leak = ctx.createLinearGradient(padX, padTop, padX + photoW * 0.45, padTop + photoH * 0.65);
    leak.addColorStop(0, 'rgba(255, 31, 122, 0.34)');
    leak.addColorStop(0.45, 'rgba(230, 0, 100, 0.08)');
    leak.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = leak;
    ctx.fillRect(padX, padTop, photoW, photoH);

    // Classic TLR dark corner vignette
    const vig = ctx.createRadialGradient(cx, cy, photoH * 0.25, cx, cy, photoW * 0.68);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(4, 3, 10, 0.68)');
    ctx.fillStyle = vig;
    ctx.fillRect(padX, padTop, photoW, photoH);

    // Subtle film scanlines
    ctx.fillStyle = 'rgba(255, 255, 255, 0.028)';
    for (let y = padTop; y < padTop + photoH; y += 4) {
      ctx.fillRect(padX, y, photoW, 1);
    }
  }

  // Inner viewport hairline
  ctx.strokeStyle = meta.loadedCard ? `${meta.loadedCard.glowColor}88` : 'rgba(255, 31, 122, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(padX + 1, padTop + 1, photoW - 2, photoH - 2);
  ctx.restore();

  // 4. Bottom Film Footer Metadata
  const footerY = padTop + photoH + 34;
  const accent = meta.loadedCard?.glowColor || '#ff1f7a';

  ctx.fillStyle = accent;
  ctx.fillRect(padX, footerY - 12, 6, 76);

  ctx.font = '900 26px Orbitron, "Noto Sans SC", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(
    meta.loadedCard
      ? `${meta.loadedCard.voicePrefix} · ${meta.loadedCard.nameEn}`
      : 'KAMEN RIDER DECADE · STANDBY',
    padX + 20,
    footerY + 8
  );

  ctx.font = '600 17px "Noto Sans SC", Rajdhani, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(
    meta.loadedCard
      ? `${meta.loadedCard.nameCn} (${meta.loadedCard.nameJp})  //  CODE ${meta.loadedCard.code}`
      : '通りすがりの仮面ライダーだ、覚えておけ！',
    padX + 20,
    footerY + 42
  );

  // Right side stamp & date
  const now = new Date();
  const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}  ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  ctx.textAlign = 'right';
  if (meta.tsukasaFilter) {
    ctx.font = '700 15px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#ff6ba9';
    ctx.fillText('「この世界は俺を写さない…」 门矢士摄影滤镜', outW - padX, footerY + 8);
  } else {
    ctx.font = '700 14px Orbitron, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('DECADRIVER CSM 3D SNAPSHOT', outW - padX, footerY + 8);
  }

  ctx.font = '600 14px Orbitron, monospace';
  ctx.fillStyle = '#64748b';
  ctx.fillText(dateStr, outW - padX, footerY + 42);
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}
