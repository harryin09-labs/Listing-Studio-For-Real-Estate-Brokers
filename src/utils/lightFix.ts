import { PhotoItem } from '../types';

/**
 * Loads an uploaded image File into an HTMLImageElement cleanly.
 */
function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Could not read ${file.name}`));
    };
    img.src = url;
  });
}

/**
 * Browser-local automatic light fix:
 * 1. Stretch levels between the 1st and 99th percentile of brightness
 * 2. Gentle gray world white balance (each channel gain capped at +/- 15%)
 * 3. Gentle gamma adjustment toward mid brightness
 */
function createLightFixedCanvas(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = width;
  outCanvas.height = height;
  const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
  if (!outCtx) return sourceCanvas;

  outCtx.drawImage(sourceCanvas, 0, 0);
  const imageData = outCtx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const pixelCount = width * height;
  if (pixelCount === 0) return outCanvas;

  // Step 1: Luminance histogram for 1st and 99th percentile
  const hist = new Uint32Array(256);
  const step = pixelCount > 500_000 ? 2 : 1;
  let sampled = 0;

  for (let i = 0; i < data.length; i += 4 * step) {
    const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    hist[lum < 0 ? 0 : lum > 255 ? 255 : lum]++;
    sampled++;
  }

  const lowTarget = Math.floor(sampled * 0.01);
  const highTarget = Math.floor(sampled * 0.99);

  let cumulative = 0;
  let p1 = 0;
  let p99 = 255;
  let foundLow = false;

  for (let b = 0; b < 256; b++) {
    cumulative += hist[b];
    if (!foundLow && cumulative >= lowTarget) {
      p1 = b;
      foundLow = true;
    }
    if (cumulative >= highTarget) {
      p99 = b;
      break;
    }
  }

  const range = Math.max(24, p99 - p1);
  const stretchScale = 255 / range;
  // Blend stretch gently (82%) to preserve natural room feel without harsh clipping
  const stretchStrength = 0.82;

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;

  // First pass: stretch levels and measure RGB means for white balance
  for (let i = 0; i < data.length; i += 4) {
    const r0 = data[i];
    const g0 = data[i + 1];
    const b0 = data[i + 2];

    const rS = Math.max(0, Math.min(255, (r0 - p1) * stretchScale));
    const gS = Math.max(0, Math.min(255, (g0 - p1) * stretchScale));
    const bS = Math.max(0, Math.min(255, (b0 - p1) * stretchScale));

    const r = r0 + (rS - r0) * stretchStrength;
    const g = g0 + (gS - g0) * stretchStrength;
    const b = b0 + (bS - b0) * stretchStrength;

    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;

    sumR += r;
    sumG += g;
    sumB += b;
  }

  // Step 2: Gentle gray world white balance, each channel capped at +/- 15%
  const meanR = sumR / pixelCount;
  const meanG = sumG / pixelCount;
  const meanB = sumB / pixelCount;
  const meanGray = (meanR + meanG + meanB) / 3;

  const clampGain = (val: number) => Math.max(0.85, Math.min(1.15, val));
  const gainR = meanR > 1 ? clampGain(1 + (meanGray / meanR - 1) * 0.65) : 1;
  const gainG = meanG > 1 ? clampGain(1 + (meanGray / meanG - 1) * 0.65) : 1;
  const gainB = meanB > 1 ? clampGain(1 + (meanGray / meanB - 1) * 0.65) : 1;

  // Estimate post-white-balance luminance for Step 3 gamma
  const estLum = Math.max(18, Math.min(238, 0.299 * meanR * gainR + 0.587 * meanG * gainG + 0.114 * meanB * gainB));
  const targetMid = 132;
  // Gamma exponent: < 1 brightens dark photos, > 1 tames overly bright photos
  const rawGamma = Math.log(targetMid / 255) / Math.log(estLum / 255);
  const clampedGamma = Math.max(0.76, Math.min(1.22, 1 + (rawGamma - 1) * 0.55));

  // Build 256-entry LUT for fast, clean gamma application
  const gammaLut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) {
    gammaLut[v] = Math.round(Math.pow(v / 255, clampedGamma) * 255);
  }

  for (let i = 0; i < data.length; i += 4) {
    const r = Math.min(255, Math.round(data[i] * gainR));
    const g = Math.min(255, Math.round(data[i + 1] * gainG));
    const b = Math.min(255, Math.round(data[i + 2] * gainB));

    data[i] = gammaLut[r];
    data[i + 1] = gammaLut[g];
    data[i + 2] = gammaLut[b];
  }

  outCtx.putImageData(imageData, 0, 0);
  return outCanvas;
}

/**
 * Generates a lightweight thumbnail data URL for snappy DOM grids while keeping
 * full-resolution offscreen canvases ready for 1080x1920 rendering and ZIP export.
 */
function createPreviewDataUrl(canvas: HTMLCanvasElement, maxDim = 640): string {
  const scale = Math.min(1, maxDim / Math.max(canvas.width, canvas.height));
  const thumb = document.createElement('canvas');
  thumb.width = Math.max(1, Math.round(canvas.width * scale));
  thumb.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = thumb.getContext('2d');
  if (!ctx) return canvas.toDataURL('image/jpeg', 0.85);
  ctx.drawImage(canvas, 0, 0, thumb.width, thumb.height);
  return thumb.toDataURL('image/jpeg', 0.86);
}

/**
 * Processes an uploaded File into a PhotoItem holding both original and light-fixed
 * full-resolution ready-to-draw canvases.
 */
export async function processUploadedPhoto(file: File, index: number, autoInReel: boolean): Promise<PhotoItem> {
  const img = await loadImageFromFile(file);

  // Cap extreme camera dimensions at 2400px longest side to keep memory smooth while exceeding 1080x1920 full HD
  const maxFullSide = 2400;
  const fullScale = Math.min(1, maxFullSide / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * fullScale));
  const height = Math.max(1, Math.round(img.naturalHeight * fullScale));

  const originalCanvas = document.createElement('canvas');
  originalCanvas.width = width;
  originalCanvas.height = height;
  const origCtx = originalCanvas.getContext('2d');
  if (origCtx) {
    origCtx.drawImage(img, 0, 0, width, height);
  }

  const fixedCanvas = createLightFixedCanvas(originalCanvas);
  const originalUrl = createPreviewDataUrl(originalCanvas, 640);
  const fixedUrl = createPreviewDataUrl(fixedCanvas, 640);

  // Clean fallback name from filename
  const cleanBase = file.name
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const defaultRooms = [
    'Living room',
    'Dining area',
    'Kitchen',
    'Balcony',
    'Master bedroom',
    'Second bedroom',
    'Bathroom',
    'Building view',
  ];
  const isGenericFileName = /^(img|dsc|pxl|whatsapp|photo|image|screenshot|\d+)/i.test(cleanBase);
  const roomName =
    cleanBase && !isGenericFileName && cleanBase.length <= 28
      ? cleanBase
      : defaultRooms[index % defaultRooms.length];

  return {
    id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    fileName: file.name,
    roomName,
    detail: '',
    flag: '',
    inReel: autoInReel,
    useAutoLight: true,
    width,
    height,
    originalCanvas,
    fixedCanvas,
    originalUrl,
    fixedUrl,
  };
}

export function getActivePhotoCanvas(photo: PhotoItem): HTMLCanvasElement {
  return photo.useAutoLight ? photo.fixedCanvas : photo.originalCanvas;
}

export function getActivePhotoUrl(photo: PhotoItem): string {
  return photo.useAutoLight ? photo.fixedUrl : photo.originalUrl;
}

/**
 * Encodes a photo's active version to a small 512px JPEG base64 payload for AI inspection.
 */
export function encodePhotoForAi(photo: PhotoItem): { mimeType: 'image/jpeg'; data: string } {
  const source = getActivePhotoCanvas(photo);
  const maxDim = 512;
  const scale = Math.min(1, maxDim / Math.max(source.width, source.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(source.width * scale));
  c.height = Math.max(1, Math.round(source.height * scale));
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.drawImage(source, 0, 0, c.width, c.height);
  }
  const dataUrl = c.toDataURL('image/jpeg', 0.8);
  return {
    mimeType: 'image/jpeg',
    data: dataUrl.replace(/^data:image\/jpeg;base64,/, ''),
  };
}

/**
 * Exports a photo's active full-resolution canvas as a high-quality JPEG Blob for ZIP downloads.
 */
export function exportPhotoCanvasBlob(photo: PhotoItem): Promise<Blob> {
  const source = getActivePhotoCanvas(photo);
  return new Promise((resolve, reject) => {
    source.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not export photo blob.'));
      },
      'image/jpeg',
      0.92
    );
  });
}
