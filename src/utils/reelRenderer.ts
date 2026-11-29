import {
  ListingKit,
  LookTheme,
  PhotoItem,
  PriceCardSettings,
  ReelMotion,
  ReelPage,
} from '../types';
import { getActivePhotoCanvas } from './lightFix';
import { CARD_HEIGHT, CARD_WIDTH, renderPriceCard } from './priceCardRenderer';

export const REEL_WIDTH = CARD_WIDTH; // 1080
export const REEL_HEIGHT = CARD_HEIGHT; // 1920
export const CROSSFADE_SECONDS = 0.4;

function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

function easeOutBack(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function drawRoundedRect(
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

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 3): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let line = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${line} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      lines.push(line);
      line = words[i];
      if (lines.length >= maxLines - 1) {
        lines.push(words.slice(i).join(' '));
        return lines;
      }
    }
  }
  lines.push(line);
  return lines;
}

/**
 * Counts up the numeric portion of a price string from 0 to its exact target value over 1.3s,
 * locking to the exact original price string once elapsed >= 1.3s.
 */
function formatAnimatedPrice(rawPrice: string, elapsedInPage: number): string {
  const duration = 1.3;
  if (elapsedInPage >= duration) return rawPrice;
  const match = rawPrice.match(/(\d[\d,]*(?:\.\d+)?)/);
  if (!match || match.index === undefined) return rawPrice;

  const numStr = match[1];
  const hasCommas = numStr.includes(',');
  const decimalMatch = numStr.match(/\.(\d+)/);
  const decimals = decimalMatch ? decimalMatch[1].length : 0;
  const target = parseFloat(numStr.replace(/,/g, ''));
  if (!Number.isFinite(target)) return rawPrice;

  const progress = easeOutCubic(Math.max(0, elapsedInPage) / duration);
  const current = target * progress;

  let formattedNum: string;
  if (decimals > 0) {
    formattedNum = current.toFixed(decimals);
  } else if (hasCommas) {
    formattedNum = Math.round(current).toLocaleString('en-IN');
  } else {
    formattedNum = String(Math.round(current));
  }

  return rawPrice.slice(0, match.index) + formattedNum + rawPrice.slice(match.index + numStr.length);
}

export interface PageTiming {
  page: ReelPage;
  index: number;
  start: number;
  end: number;
  duration: number;
}

export function computeReelTimeline(reel: ReelPage[]): { timings: PageTiming[]; totalDuration: number } {
  let cursor = 0;
  const timings: PageTiming[] = reel.map((page, index) => {
    const duration = Math.max(1.2, Number(page.seconds) || 4);
    const start = cursor;
    const end = cursor + duration;
    cursor = end;
    return { page, index, start, end, duration };
  });
  return { timings, totalDuration: Math.max(0.1, cursor) };
}

function drawMotionPhoto(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement | null,
  motion: ReelMotion,
  progress: number,
  look: LookTheme
) {
  const W = REEL_WIDTH;
  const H = REEL_HEIGHT;
  const e = easeInOutCubic(progress);

  if (!source || !source.width || !source.height) {
    // Graceful architectural gradient if no photo assigned yet
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    if (look === 'ivory') {
      grad.addColorStop(0, '#EAE1D1');
      grad.addColorStop(1, '#D4C7B0');
    } else if (look === 'dusk') {
      grad.addColorStop(0, '#181828');
      grad.addColorStop(1, '#0E0F1A');
    } else {
      grad.addColorStop(0, '#113437');
      grad.addColorStop(1, '#071A1C');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    return;
  }

  let scale = 1.08;
  let panX = 0; // normalized -1..1 of extra horizontal slack
  let panY = 0; // normalized -1..1 of extra vertical slack

  switch (motion) {
    case 'push-in':
      scale = 1.03 + (1.12 - 1.03) * e;
      break;
    case 'pull-out':
      scale = 1.12 - (1.12 - 1.03) * e;
      break;
    case 'pan-left':
      scale = 1.11;
      panX = 0.55 - 1.1 * e;
      break;
    case 'pan-right':
      scale = 1.11;
      panX = -0.55 + 1.1 * e;
      break;
    case 'rise':
      scale = 1.11;
      panY = 0.55 - 1.1 * e;
      break;
  }

  const baseScale = Math.max(W / source.width, H / source.height);
  const finalScale = baseScale * scale;
  const drawW = source.width * finalScale;
  const drawH = source.height * finalScale;

  const extraX = Math.max(0, drawW - W);
  const extraY = Math.max(0, drawH - H);

  const dx = (W - drawW) / 2 + panX * (extraX / 2);
  const dy = (H - drawH) / 2 + panY * (extraY / 2);

  ctx.drawImage(source, dx, dy, drawW, drawH);
}

function drawScrimsAndVignette(ctx: CanvasRenderingContext2D, look: LookTheme) {
  const W = REEL_WIDTH;
  const H = REEL_HEIGHT;

  const tintRgb = look === 'dusk' ? '12, 12, 24' : '6, 22, 24';

  // Top gradient for story bars & locality legibility
  const topGrad = ctx.createLinearGradient(0, 0, 0, 520);
  topGrad.addColorStop(0, `rgba(${tintRgb}, 0.78)`);
  topGrad.addColorStop(0.6, `rgba(${tintRgb}, 0.34)`);
  topGrad.addColorStop(1, `rgba(${tintRgb}, 0)`);
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, 520);

  // Bottom gradient for captions and label card legibility
  const botGrad = ctx.createLinearGradient(0, H - 780, 0, H);
  botGrad.addColorStop(0, `rgba(${tintRgb}, 0)`);
  botGrad.addColorStop(0.45, `rgba(${tintRgb}, 0.45)`);
  botGrad.addColorStop(1, `rgba(${tintRgb}, 0.88)`);
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, H - 780, W, 780);

  // Soft cinematic edge vignette
  const vig = ctx.createRadialGradient(W / 2, H / 2, W * 0.28, W / 2, H / 2, H * 0.65);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(3, 10, 12, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

function drawCaptions(
  ctx: CanvasRenderingContext2D,
  voiceLine: string,
  elapsedInPage: number,
  pageDuration: number
) {
  const words = voiceLine.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return;

  // Group into chunks of 3 words at a time, timed evenly inside the page
  const activeSpan = Math.max(0.6, pageDuration - 0.15);
  const progress = Math.max(0, Math.min(0.999, elapsedInPage / activeSpan));
  const currentWordIndex = Math.min(words.length - 1, Math.floor(progress * words.length));
  const chunkIndex = Math.floor(currentWordIndex / 3);
  const chunkStart = chunkIndex * 3;
  const chunkWords = words.slice(chunkStart, chunkStart + 3);
  const localHighlight = currentWordIndex - chunkStart;

  ctx.save();
  ctx.font = '800 54px "Outfit", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const spaceWidth = ctx.measureText(' ').width;
  const wordWidths = chunkWords.map((w) => ctx.measureText(w).width);
  const totalWidth = wordWidths.reduce((sum, w) => sum + w, 0) + spaceWidth * Math.max(0, chunkWords.length - 1);

  // Safe zone: lower third cleanly above 20% bottom (1920 * 0.80 = 1536)
  let cursorX = (REEL_WIDTH - totalWidth) / 2;
  const y = 1445;

  // Subtle dark pill backing for extra punchy readability on bright rooms
  const padX = 32;
  const padY = 20;
  ctx.fillStyle = 'rgba(7, 26, 28, 0.56)';
  drawRoundedRect(ctx, cursorX - padX, y - 34 - padY / 2, totalWidth + padX * 2, 68 + padY, 18);
  ctx.fill();

  chunkWords.forEach((word, idx) => {
    const isCurrent = idx === localHighlight;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(5, 16, 18, 0.92)';
    ctx.strokeText(word, cursorX, y);

    ctx.fillStyle = isCurrent ? '#D4AF6A' : '#FFFFFF';
    ctx.fillText(word, cursorX, y);

    cursorX += wordWidths[idx] + spaceWidth;
  });

  ctx.restore();
}

function drawPageVisual(
  ctx: CanvasRenderingContext2D,
  timing: PageTiming,
  elapsedInPage: number,
  kit: ListingKit,
  reelPhotos: PhotoItem[],
  look: LookTheme,
  priceCardSettings: PriceCardSettings,
  totalPages: number
) {
  const { page, index, duration } = timing;
  const W = REEL_WIDTH;
  const progress = Math.max(0, Math.min(1, elapsedInPage / duration));

  // End card (photo === 0)
  if (page.photo === 0) {
    renderPriceCard(ctx, {
      data: kit.price_card,
      settings: { ...priceCardSettings, look },
      reelPhotos,
      ctaPulsePhase: elapsedInPage * 3.4,
    });
    return;
  }

  // Photo page (1-based index into reelPhotos)
  const photoItem = reelPhotos[page.photo - 1] ?? reelPhotos[0] ?? null;
  const photoCanvas = photoItem ? getActivePhotoCanvas(photoItem) : null;

  drawMotionPhoto(ctx, photoCanvas, page.motion, progress, look);
  drawScrimsAndVignette(ctx, look);

  const isFirst = index === 0;
  const isSecondToLast = index === totalPages - 2 && totalPages >= 3;

  if (isFirst) {
    // Page 1: Brass tag pill, big bold on_screen text, and price counting up from 0 in 1.3s
    const enter = easeOutCubic(Math.min(1, elapsedInPage / 0.55));
    const slideY = (1 - enter) * 34;

    ctx.save();
    ctx.globalAlpha = enter;

    const tagText = (kit.price_card.tag || 'For sale').toUpperCase();
    ctx.font = '600 28px "IBM Plex Mono", monospace';
    const tagW = Math.max(180, ctx.measureText(tagText).width + 64);
    const pillX = 72;
    const pillY = 860 + slideY;

    ctx.fillStyle = '#D4AF6A';
    drawRoundedRect(ctx, pillX, pillY, tagW, 56, 999);
    ctx.fill();

    ctx.fillStyle = '#071A1C';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagText, pillX + tagW / 2, pillY + 29);

    // Big bold on_screen headline
    ctx.font = '700 78px "Outfit", sans-serif';
    ctx.fillStyle = '#F5EFE3';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 18;
    const headLines = wrapText(ctx, page.on_screen || kit.title, W - 144, 2);
    headLines.forEach((line, li) => {
      ctx.fillText(line, 72, pillY + 80 + li * 88);
    });

    // Animated price counting up from zero over 1.3 seconds
    const animatedPrice = formatAnimatedPrice(kit.price_card.price || '₹85 lakh', elapsedInPage);
    const priceY = pillY + 88 + headLines.length * 88 + 14;
    ctx.font = '800 108px "Outfit", sans-serif';
    ctx.fillStyle = '#D4AF6A';
    ctx.fillText(animatedPrice, 72, priceY);

    ctx.restore();
  } else {
    // Middle photo pages: Label card sliding in from left at ~60% height (y ~ 1080)
    const enter = easeOutCubic(Math.min(1, elapsedInPage / 0.55));
    const slideX = (1 - enter) * -140;
    const cardY = isSecondToLast ? 920 : 1070;

    ctx.save();
    ctx.globalAlpha = enter;
    ctx.translate(slideX, 0);

    ctx.font = '700 62px "Outfit", sans-serif';
    const onScreenLines = wrapText(ctx, page.on_screen || page.label, W - 220, 2);
    const cardH = 92 + onScreenLines.length * 72;
    const cardW = W - 144;

    // Frosted dark teal card panel
    ctx.fillStyle = look === 'dusk' ? 'rgba(18, 19, 30, 0.78)' : 'rgba(7, 26, 28, 0.78)';
    drawRoundedRect(ctx, 72, cardY, cardW, cardH, 24);
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 175, 106, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Brass accent bar inside the label card
    ctx.fillStyle = '#D4AF6A';
    drawRoundedRect(ctx, 98, cardY + 26, 8, cardH - 52, 4);
    ctx.fill();

    // Label in small caps brass
    ctx.font = '600 28px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#D4AF6A';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText((page.label || '').toUpperCase(), 132, cardY + 28);

    // On-screen text big
    ctx.font = '700 60px "Outfit", sans-serif';
    ctx.fillStyle = '#F5EFE3';
    onScreenLines.forEach((line, li) => {
      ctx.fillText(line, 132, cardY + 72 + li * 70);
    });

    ctx.restore();

    // Second to last page: pop in the 3 price card facts as chips
    if (isSecondToLast) {
      const chips = kit.price_card.facts ?? ['', '', ''];
      const chipY = cardY + cardH + 34;
      const chipGap = 18;
      const totalChipsW = W - 144;
      const chipW = (totalChipsW - chipGap * 2) / 3;
      const chipH = 114;

      chips.forEach((factText, ci) => {
        const delay = 0.25 + ci * 0.18;
        const localT = Math.max(0, Math.min(1, (elapsedInPage - delay) / 0.42));
        if (localT <= 0) return;

        const scalePop = easeOutBack(localT);
        const cx = 72 + ci * (chipW + chipGap) + chipW / 2;
        const cy = chipY + chipH / 2;

        ctx.save();
        ctx.globalAlpha = Math.min(1, localT * 1.4);
        ctx.translate(cx, cy);
        ctx.scale(scalePop, scalePop);

        ctx.fillStyle = 'rgba(15, 46, 46, 0.9)';
        drawRoundedRect(ctx, -chipW / 2, -chipH / 2, chipW, chipH, 20);
        ctx.fill();
        ctx.strokeStyle = '#D4AF6A';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.font = '600 30px "DM Sans", sans-serif';
        ctx.fillStyle = '#F5EFE3';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const lines = wrapText(ctx, factText || 'Key fact', chipW - 28, 2);
        const offset = ((lines.length - 1) * 36) / 2;
        lines.forEach((l, li) => {
          ctx.fillText(l, 0, -offset + li * 36);
        });

        ctx.restore();
      });
    }
  }
}

function drawTopChrome(
  ctx: CanvasRenderingContext2D,
  timings: PageTiming[],
  activeIndex: number,
  elapsedInActive: number,
  tag: string,
  locality: string,
  showAiVoicePill: boolean,
  isIvoryEndCard: boolean
) {
  const W = REEL_WIDTH;
  const barTop = 266;
  const sidePad = 60;
  const gap = 12;
  const count = Math.max(1, timings.length);
  const barW = (W - sidePad * 2 - gap * (count - 1)) / count;
  const barH = 7;

  // Story progress bars
  for (let i = 0; i < count; i++) {
    const bx = sidePad + i * (barW + gap);
    ctx.fillStyle = isIvoryEndCard ? 'rgba(20, 38, 40, 0.2)' : 'rgba(245, 239, 227, 0.28)';
    drawRoundedRect(ctx, bx, barTop, barW, barH, 999);
    ctx.fill();

    let fillRatio = 0;
    if (i < activeIndex) fillRatio = 1;
    else if (i === activeIndex) {
      fillRatio = Math.max(0, Math.min(1, elapsedInActive / Math.max(0.1, timings[i].duration)));
    }
    if (fillRatio > 0) {
      ctx.fillStyle = isIvoryEndCard ? '#9A6F26' : '#D4AF6A';
      drawRoundedRect(ctx, bx, barTop, Math.max(barH, barW * fillRatio), barH, 999);
      ctx.fill();
    }
  }

  // Top safe text line (>= 15% from top = 288px)
  const textY = 304;
  ctx.save();
  ctx.font = '600 26px "IBM Plex Mono", monospace';
  ctx.fillStyle = isIvoryEndCard ? '#2A4345' : 'rgba(245, 239, 227, 0.92)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const headerLine = `${(tag || 'For sale').toUpperCase()}  ·  ${(locality || '').toUpperCase()}`;
  ctx.fillText(headerLine.slice(0, 42), sidePad, textY);

  // Optional "Voice created with AI" pill at top right
  if (showAiVoicePill) {
    const label = 'Voice created with AI';
    ctx.font = '600 24px "DM Sans", sans-serif';
    const textW = ctx.measureText(label).width;
    const pillW = textW + 40;
    const pillH = 44;
    const pillX = W - sidePad - pillW;
    const pillY = textY - pillH / 2;

    ctx.fillStyle = isIvoryEndCard ? 'rgba(20, 38, 40, 0.85)' : 'rgba(7, 26, 28, 0.78)';
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 999);
    ctx.fill();
    ctx.strokeStyle = '#D4AF6A';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#F5EFE3';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pillX + pillW / 2, textY + 1);
  }
  ctx.restore();
}

function drawDiagonalLightSweep(ctx: CanvasRenderingContext2D, progress: number) {
  // Soft diagonal brass/ivory light sheen sweeping across frame during the 0.4s cut
  const W = REEL_WIDTH;
  const H = REEL_HEIGHT;
  const sweepAlpha = Math.sin(progress * Math.PI) * 0.28;
  if (sweepAlpha <= 0.005) return;

  ctx.save();
  const offset = -W * 0.6 + progress * (W * 2.2);
  const grad = ctx.createLinearGradient(offset - 260, 0, offset + 260, H * 0.85);
  grad.addColorStop(0, 'rgba(245, 239, 227, 0)');
  grad.addColorStop(0.5, `rgba(212, 175, 106, ${sweepAlpha.toFixed(3)})`);
  grad.addColorStop(1, 'rgba(245, 239, 227, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// Reusable offscreen buffer for clean crossfade compositing without reallocating per frame
let transitionCanvas: HTMLCanvasElement | null = null;
function getTransitionCanvas(): HTMLCanvasElement {
  if (!transitionCanvas) {
    transitionCanvas = document.createElement('canvas');
    transitionCanvas.width = REEL_WIDTH;
    transitionCanvas.height = REEL_HEIGHT;
  }
  return transitionCanvas;
}

export interface RenderReelFrameOptions {
  time: number;
  kit: ListingKit;
  reelPhotos: PhotoItem[];
  look: LookTheme;
  locality: string;
  priceCardSettings: PriceCardSettings;
  showAiVoicePill: boolean;
}

export function renderReelFrame(ctx: CanvasRenderingContext2D, opts: RenderReelFrameOptions): {
  activePageIndex: number;
  totalDuration: number;
} {
  const { kit, reelPhotos, look, locality, priceCardSettings, showAiVoicePill } = opts;
  const { timings, totalDuration } = computeReelTimeline(kit.reel);
  if (!timings.length) {
    ctx.fillStyle = '#071A1C';
    ctx.fillRect(0, 0, REEL_WIDTH, REEL_HEIGHT);
    return { activePageIndex: 0, totalDuration: 0 };
  }

  const clampedTime = Math.max(0, Math.min(totalDuration - 0.001, opts.time));
  let activeIdx = timings.length - 1;
  for (let i = 0; i < timings.length; i++) {
    if (clampedTime < timings[i].end) {
      activeIdx = i;
      break;
    }
  }

  const current = timings[activeIdx];
  const elapsedInCurrent = clampedTime - current.start;

  ctx.save();
  ctx.clearRect(0, 0, REEL_WIDTH, REEL_HEIGHT);

  // Check if we are inside a 0.4s crossfade at the start of pages 2..N
  if (activeIdx > 0 && elapsedInCurrent < CROSSFADE_SECONDS) {
    const prev = timings[activeIdx - 1];
    const fadeProgress = Math.max(0, Math.min(1, elapsedInCurrent / CROSSFADE_SECONDS));
    const easedFade = easeInOutCubic(fadeProgress);

    // Draw outgoing page at its end state
    drawPageVisual(
      ctx,
      prev,
      prev.duration,
      kit,
      reelPhotos,
      look,
      priceCardSettings,
      timings.length
    );

    // Draw incoming page onto offscreen canvas and blend in smoothly
    const off = getTransitionCanvas();
    const offCtx = off.getContext('2d');
    if (offCtx) {
      offCtx.clearRect(0, 0, REEL_WIDTH, REEL_HEIGHT);
      drawPageVisual(
        offCtx,
        current,
        elapsedInCurrent,
        kit,
        reelPhotos,
        look,
        priceCardSettings,
        timings.length
      );
      ctx.save();
      ctx.globalAlpha = easedFade;
      ctx.drawImage(off, 0, 0);
      ctx.restore();
    }

    // Soft diagonal light sweep at every cut
    drawDiagonalLightSweep(ctx, fadeProgress);
  } else {
    drawPageVisual(
      ctx,
      current,
      elapsedInCurrent,
      kit,
      reelPhotos,
      look,
      priceCardSettings,
      timings.length
    );
  }

  // Draw captions on photo pages (skip on price card end card so CTA stays clean, or draw cleanly if voice present)
  if (current.page.photo !== 0 && current.page.voice.trim()) {
    drawCaptions(ctx, current.page.voice, elapsedInCurrent, current.duration);
  }

  const isIvoryEndCard = current.page.photo === 0 && look === 'ivory';
  drawTopChrome(
    ctx,
    timings,
    activeIdx,
    elapsedInCurrent,
    kit.price_card.tag,
    locality,
    showAiVoicePill,
    isIvoryEndCard
  );

  ctx.restore();
  return { activePageIndex: activeIdx, totalDuration };
}
