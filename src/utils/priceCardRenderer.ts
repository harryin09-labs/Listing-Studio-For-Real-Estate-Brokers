import { LookTheme, PhotoItem, PriceCardData, PriceCardSettings } from '../types';
import { getActivePhotoCanvas } from './lightFix';

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1920;

interface LookPalette {
  baseBg: string;
  gradStops: Array<[number, string]>;
  vignetteColor: string;
  frameColor: string;
  accentColor: string;
  primaryText: string;
  secondaryText: string;
  pillBg: string;
  pillText: string;
  pillBorder: string;
  dividerColor: string;
  ctaFirstLine: string;
  ctaSecondLine: string;
  factColBorder: string;
}

const LOOK_PALETTES: Record<LookTheme, LookPalette> = {
  teal: {
    baseBg: '#071A1C',
    gradStops: [
      [0, 'rgba(7, 26, 28, 0.86)'],
      [0.45, 'rgba(13, 41, 44, 0.72)'],
      [1, 'rgba(5, 18, 20, 0.92)'],
    ],
    vignetteColor: 'rgba(2, 10, 11, 0.58)',
    frameColor: 'rgba(212, 175, 106, 0.78)',
    accentColor: '#D4AF6A',
    primaryText: '#F5EFE3',
    secondaryText: '#BFD3CF',
    pillBg: 'rgba(212, 175, 106, 0.16)',
    pillText: '#E7C88B',
    pillBorder: 'rgba(212, 175, 106, 0.65)',
    dividerColor: 'rgba(212, 175, 106, 0.6)',
    ctaFirstLine: '#D4AF6A',
    ctaSecondLine: '#F5EFE3',
    factColBorder: 'rgba(212, 175, 106, 0.28)',
  },
  ivory: {
    baseBg: '#F4EDE0',
    gradStops: [
      [0, 'rgba(246, 240, 228, 0.88)'],
      [0.48, 'rgba(241, 232, 215, 0.78)'],
      [1, 'rgba(235, 224, 204, 0.92)'],
    ],
    vignetteColor: 'rgba(42, 34, 22, 0.18)',
    frameColor: 'rgba(166, 126, 56, 0.72)',
    accentColor: '#9A6F26',
    primaryText: '#142628',
    secondaryText: '#3A5355',
    pillBg: 'rgba(154, 111, 38, 0.12)',
    pillText: '#855D1C',
    pillBorder: 'rgba(154, 111, 38, 0.5)',
    dividerColor: 'rgba(154, 111, 38, 0.45)',
    ctaFirstLine: '#9A6F26',
    ctaSecondLine: '#142628',
    factColBorder: 'rgba(20, 38, 40, 0.18)',
  },
  dusk: {
    baseBg: '#12131E',
    gradStops: [
      [0, 'rgba(16, 17, 29, 0.86)'],
      [0.48, 'rgba(28, 26, 44, 0.74)'],
      [1, 'rgba(10, 11, 19, 0.94)'],
    ],
    vignetteColor: 'rgba(5, 5, 12, 0.62)',
    frameColor: 'rgba(212, 175, 106, 0.8)',
    accentColor: '#D4AF6A',
    primaryText: '#F6F1E6',
    secondaryText: '#CBC6DC',
    pillBg: 'rgba(212, 175, 106, 0.16)',
    pillText: '#E9CC90',
    pillBorder: 'rgba(212, 175, 106, 0.6)',
    dividerColor: 'rgba(212, 175, 106, 0.55)',
    ctaFirstLine: '#D4AF6A',
    ctaSecondLine: '#F6F1E6',
    factColBorder: 'rgba(212, 175, 106, 0.25)',
  },
};

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const sw = source.width;
  const sh = source.height;
  if (!sw || !sh) return;
  const scale = Math.max(dw / sw, dh / sh);
  const drawW = sw * scale;
  const drawH = sh * scale;
  const ox = dx + (dw - drawW) / 2;
  const oy = dy + (dh - drawH) / 2;

  ctx.save();
  ctx.beginPath();
  ctx.rect(dx, dy, dw, dh);
  ctx.clip();
  ctx.drawImage(source, ox, oy, drawW, drawH);
  ctx.restore();
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 3): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        // Append remaining words on final line
        const rest = words.slice(i).join(' ');
        lines.push(rest);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines;
}

function drawHouseLineIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Roof
  ctx.beginPath();
  ctx.moveTo(cx - 64, cy + 4);
  ctx.lineTo(cx, cy - 52);
  ctx.lineTo(cx + 64, cy + 4);
  ctx.stroke();

  // Outer walls
  ctx.beginPath();
  ctx.moveTo(cx - 46, cy - 10);
  ctx.lineTo(cx - 46, cy + 56);
  ctx.lineTo(cx + 46, cy + 56);
  ctx.lineTo(cx + 46, cy - 10);
  ctx.stroke();

  // Door arch
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy + 56);
  ctx.lineTo(cx - 14, cy + 20);
  ctx.lineTo(cx + 14, cy + 20);
  ctx.lineTo(cx + 14, cy + 56);
  ctx.stroke();

  // Small top window diamond/circle
  ctx.beginPath();
  ctx.arc(cx, cy - 10, 8, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

export interface RenderPriceCardOptions {
  data: PriceCardData;
  settings: PriceCardSettings;
  reelPhotos: PhotoItem[];
  ctaPulsePhase?: number; // 0..2PI when animated as reel end card
}

export function renderPriceCard(ctx: CanvasRenderingContext2D, opts: RenderPriceCardOptions): void {
  const { data, settings, reelPhotos, ctaPulsePhase } = opts;
  const palette = LOOK_PALETTES[settings.look] ?? LOOK_PALETTES.teal;
  const W = CARD_WIDTH;
  const H = CARD_HEIGHT;

  ctx.save();
  // 1. Base background fill
  ctx.fillStyle = palette.baseBg;
  ctx.fillRect(0, 0, W, H);

  // 2. Background from home's own active photos
  const activeMode =
    reelPhotos.length === 0
      ? 'plain'
      : settings.bgMode === 'collage' && reelPhotos.length < 3
      ? 'photo'
      : settings.bgMode;

  const strength = Math.max(10, Math.min(50, settings.photoStrength)) / 100;

  if (activeMode === 'collage' && reelPhotos.length >= 3) {
    ctx.save();
    ctx.globalAlpha = strength;
    const gap = 8;
    const halfW = (W - gap) / 2;
    const halfH = (H - gap) / 2;

    if (reelPhotos.length >= 4) {
      // 2 x 2 grid with 8px gaps
      drawCoverImage(ctx, getActivePhotoCanvas(reelPhotos[0]), 0, 0, halfW, halfH);
      drawCoverImage(ctx, getActivePhotoCanvas(reelPhotos[1]), halfW + gap, 0, halfW, halfH);
      drawCoverImage(ctx, getActivePhotoCanvas(reelPhotos[2]), 0, halfH + gap, halfW, halfH);
      drawCoverImage(ctx, getActivePhotoCanvas(reelPhotos[3]), halfW + gap, halfH + gap, halfW, halfH);
    } else {
      // 3 photos: one wide on top, two below with 8px gaps
      drawCoverImage(ctx, getActivePhotoCanvas(reelPhotos[0]), 0, 0, W, halfH);
      drawCoverImage(ctx, getActivePhotoCanvas(reelPhotos[1]), 0, halfH + gap, halfW, halfH);
      drawCoverImage(ctx, getActivePhotoCanvas(reelPhotos[2]), halfW + gap, halfH + gap, halfW, halfH);
    }
    ctx.restore();
  } else if (activeMode === 'photo' && reelPhotos.length >= 1) {
    const idx = Math.max(0, Math.min(reelPhotos.length - 1, settings.selectedPhotoIndex));
    ctx.save();
    ctx.globalAlpha = strength;
    drawCoverImage(ctx, getActivePhotoCanvas(reelPhotos[idx]), 0, 0, W, H);
    ctx.restore();
  }

  // 3. Look gradient overlay for guaranteed readability
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  for (const [stop, color] of palette.gradStops) {
    bgGrad.addColorStop(stop, color);
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 4. Subtle edge vignette
  const vig = ctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, H * 0.68);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, palette.vignetteColor);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // 5. Thin brass inset frame
  const inset = 54;
  ctx.strokeStyle = palette.frameColor;
  ctx.lineWidth = 3;
  drawRoundedRectPath(ctx, inset, inset, W - inset * 2, H - inset * 2, 28);
  ctx.stroke();

  // Inner hairline accent frame
  ctx.strokeStyle = palette.factColBorder;
  ctx.lineWidth = 1.5;
  drawRoundedRectPath(ctx, inset + 16, inset + 16, W - (inset + 16) * 2, H - (inset + 16) * 2, 18);
  ctx.stroke();

  // 6. Simple line drawing of a house (positioned safely inside 15%..80% vertical band)
  drawHouseLineIcon(ctx, W / 2, 415, palette.accentColor);

  // 7. Tag pill
  const tagText = (data.tag || 'For sale').toUpperCase();
  ctx.font = '600 30px "IBM Plex Mono", monospace';
  const tagMetrics = ctx.measureText(tagText);
  const pillW = Math.max(210, tagMetrics.width + 76);
  const pillH = 66;
  const pillX = (W - pillW) / 2;
  const pillY = 532;

  ctx.fillStyle = palette.pillBg;
  drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 999);
  ctx.fill();
  ctx.strokeStyle = palette.pillBorder;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = palette.pillText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tagText, W / 2, pillY + pillH / 2 + 2);

  // 8. Very large Price (auto-scaled so long strings never overflow)
  const priceText = data.price || '₹85 lakh';
  let priceFontSize = 138;
  ctx.font = `700 ${priceFontSize}px "Outfit", sans-serif`;
  while (ctx.measureText(priceText).width > W - 180 && priceFontSize > 68) {
    priceFontSize -= 6;
    ctx.font = `700 ${priceFontSize}px "Outfit", sans-serif`;
  }
  ctx.fillStyle = palette.primaryText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(priceText, W / 2, 728);

  // 9. Subtitle line ("home type in locality")
  ctx.font = '500 44px "DM Sans", sans-serif';
  ctx.fillStyle = palette.secondaryText;
  const subLines = wrapLines(ctx, data.line || '2 BHK apartment in Wakad, Pune', W - 200, 2);
  subLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, 854 + idx * 58);
  });

  // 10. Three facts in neat columns
  const colsTop = 1020;
  const colsHeight = 176;
  const innerLeft = 110;
  const innerWidth = W - 220;
  const colWidth = innerWidth / 3;

  // Top & bottom subtle hairlines around columns
  ctx.strokeStyle = palette.factColBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerLeft, colsTop);
  ctx.lineTo(innerLeft + innerWidth, colsTop);
  ctx.moveTo(innerLeft, colsTop + colsHeight);
  ctx.lineTo(innerLeft + innerWidth, colsTop + colsHeight);
  ctx.stroke();

  // Vertical dividers between the 3 columns
  for (let c = 1; c <= 2; c++) {
    const vx = innerLeft + colWidth * c;
    ctx.beginPath();
    ctx.moveTo(vx, colsTop + 28);
    ctx.lineTo(vx, colsTop + colsHeight - 28);
    ctx.stroke();
  }

  ctx.font = '600 32px "DM Sans", sans-serif';
  ctx.fillStyle = palette.primaryText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const factsArr = data.facts ?? ['', '', ''];
  for (let i = 0; i < 3; i++) {
    const factStr = (factsArr[i] || '').trim() || 'Ask owner';
    const colCx = innerLeft + colWidth * i + colWidth / 2;
    const lines = wrapLines(ctx, factStr, colWidth - 36, 3);
    const totalH = (lines.length - 1) * 42;
    const startY = colsTop + colsHeight / 2 - totalH / 2;
    lines.forEach((l, li) => {
      ctx.fillText(l, colCx, startY + li * 42);
    });
  }

  // 11. Short centered brass divider
  const divY = 1282;
  ctx.strokeStyle = palette.dividerColor;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 58, divY);
  ctx.lineTo(W / 2 + 58, divY);
  ctx.stroke();

  // 12. CTA split at its first comma into two lines, first in brass (optionally pulsing on reel end card)
  const rawCta = (data.cta || 'Book a visit, WhatsApp 0000000000').trim();
  const commaIdx = rawCta.indexOf(',');
  const ctaLine1 = commaIdx !== -1 ? rawCta.slice(0, commaIdx).trim() : rawCta;
  const ctaLine2 = commaIdx !== -1 ? rawCta.slice(commaIdx + 1).trim() : '';

  const pulseFactor =
    typeof ctaPulsePhase === 'number' ? 1 + 0.045 * Math.sin(ctaPulsePhase) : 1;

  ctx.save();
  ctx.translate(W / 2, 1384);
  ctx.scale(pulseFactor, pulseFactor);
  ctx.font = '700 54px "Outfit", sans-serif';
  ctx.fillStyle = palette.ctaFirstLine;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ctaLine1, 0, 0);
  ctx.restore();

  if (ctaLine2) {
    ctx.font = '600 46px "DM Sans", sans-serif';
    ctx.fillStyle = palette.ctaSecondLine;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ctaLine2, W / 2, 1464);
  }

  ctx.restore();
}
