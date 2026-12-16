export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SplitDualSkinResult {
  frontDataUrl: string;
  backDataUrl: string;
  frontBox: CropRect;
  backBox: CropRect;
}

function median(values: number[]): number {
  if (values.length === 0) return 245;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function estimateBackgroundRgb(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
): [number, number, number] {
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const marginX = Math.max(4, Math.floor(width * 0.05));
  const stepY = Math.max(1, Math.floor(height / 80));

  for (let y = 0; y < height; y += stepY) {
    for (let x = 2; x < marginX; x += 4) {
      const idx = (y * width + x) * 4;
      rs.push(rgba[idx]);
      gs.push(rgba[idx + 1]);
      bs.push(rgba[idx + 2]);
    }
    for (let x = width - marginX; x < width - 2; x += 4) {
      const idx = (y * width + x) * 4;
      rs.push(rgba[idx]);
      gs.push(rgba[idx + 1]);
      bs.push(rgba[idx + 2]);
    }
  }

  return [median(rs), median(gs), median(bs)];
}

function isForegroundPixel(
  r: number,
  g: number,
  b: number,
  bg: [number, number, number],
): boolean {
  const diff = Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2]);
  const chroma = Math.max(r, g, b) - Math.min(r, g, b);
  return diff > 85 || chroma > 32;
}

function findLargestContiguousBand(flags: boolean[], minGapBridge = 8): [number, number] | null {
  // Bridge tiny internal gaps (e.g. a thin white band across artwork)
  const bridged = [...flags];
  let i = 0;
  while (i < bridged.length) {
    if (!bridged[i]) {
      let j = i;
      while (j < bridged.length && !bridged[j]) j++;
      if (i > 0 && j < bridged.length && j - i <= minGapBridge) {
        for (let k = i; k < j; k++) bridged[k] = true;
      }
      i = j;
    } else {
      i++;
    }
  }

  let bestStart = -1;
  let bestEnd = -1;
  let curStart = -1;
  for (let idx = 0; idx < bridged.length; idx++) {
    if (bridged[idx]) {
      if (curStart === -1) curStart = idx;
    } else if (curStart !== -1) {
      if (idx - 1 - curStart > bestEnd - bestStart) {
        bestStart = curStart;
        bestEnd = idx - 1;
      }
      curStart = -1;
    }
  }
  if (curStart !== -1 && bridged.length - 1 - curStart > bestEnd - bestStart) {
    bestStart = curStart;
    bestEnd = bridged.length - 1;
  }

  if (bestStart === -1 || bestEnd - bestStart < 20) return null;
  return [bestStart, bestEnd];
}

function detectCardInBand(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  yStart: number,
  yEnd: number,
  bg: [number, number, number],
): CropRect {
  const scanXStart = Math.floor(width * 0.14);
  const scanXEnd = Math.ceil(width * 0.86);
  const scanSpan = Math.max(1, scanXEnd - scanXStart);
  const rowFlags: boolean[] = [];

  for (let y = yStart; y < yEnd; y++) {
    let fgCount = 0;
    for (let x = scanXStart; x < scanXEnd; x++) {
      const idx = (y * width + x) * 4;
      if (isForegroundPixel(rgba[idx], rgba[idx + 1], rgba[idx + 2], bg)) {
        fgCount++;
      }
    }
    rowFlags.push(fgCount > scanSpan * 0.24);
  }

  const rowBand = findLargestContiguousBand(rowFlags, Math.max(8, Math.floor(height * 0.015)));
  const fallbackRect: CropRect = {
    x: Math.round(width * 0.13),
    y: Math.round(yStart + (yEnd - yStart) * 0.18),
    width: Math.round(width * 0.74),
    height: Math.round((yEnd - yStart) * 0.56),
  };
  if (!rowBand) return fallbackRect;

  const ry0 = yStart + rowBand[0];
  const ry1 = yStart + rowBand[1];
  const boxH = ry1 - ry0 + 1;
  const colFlags: boolean[] = [];

  const sampleY0 = ry0 + Math.min(12, Math.floor(boxH * 0.08));
  const sampleY1 = ry1 - Math.min(12, Math.floor(boxH * 0.08));
  const sampleH = Math.max(1, sampleY1 - sampleY0);

  for (let x = 0; x < width; x++) {
    let fgCount = 0;
    for (let y = sampleY0; y < sampleY1; y++) {
      const idx = (y * width + x) * 4;
      if (isForegroundPixel(rgba[idx], rgba[idx + 1], rgba[idx + 2], bg)) {
        fgCount++;
      }
    }
    colFlags.push(fgCount > sampleH * 0.3);
  }

  const colBand = findLargestContiguousBand(colFlags, Math.max(8, Math.floor(width * 0.02)));
  if (!colBand) return fallbackRect;

  const rx0 = colBand[0];
  const rx1 = colBand[1];
  const rawW = rx1 - rx0 + 1;

  // Trim ~1% inward so rounded-corner background specks are cleanly removed.
  const insetX = Math.max(2, Math.round(rawW * 0.008));
  const insetY = Math.max(2, Math.round(boxH * 0.014));
  const finalX = Math.max(0, rx0 + insetX);
  const finalY = Math.max(0, ry0 + insetY);
  const finalW = Math.max(40, rawW - insetX * 2);
  const finalH = Math.max(25, boxH - insetY * 2);

  return {
    x: finalX,
    y: finalY,
    width: Math.min(width - finalX, finalW),
    height: Math.min(height - finalY, finalH),
  };
}

export function detectDualCardBoxes(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
): { frontBox: CropRect; backBox: CropRect } {
  const bg = estimateBackgroundRgb(rgba, width, height);
  const midY = Math.floor(height / 2);
  const frontBox = detectCardInBand(rgba, width, height, 0, midY, bg);
  const backBox = detectCardInBand(rgba, width, height, midY, height, bg);
  return { frontBox, backBox };
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Unable to decode image "${file.name}".`));
    };
    img.src = objectUrl;
  });
}

function cropRectToJpegDataUrl(
  sourceCanvas: HTMLCanvasElement,
  rect: CropRect,
): string {
  const target = document.createElement('canvas');
  target.width = rect.width;
  target.height = rect.height;
  const ctx = target.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.drawImage(
    sourceCanvas,
    rect.x,
    rect.y,
    rect.width,
    rect.height,
    0,
    0,
    rect.width,
    rect.height,
  );
  return target.toDataURL('image/jpeg', 0.93);
}

export async function splitDualSkinSheetFile(
  file: File,
): Promise<SplitDualSkinResult> {
  const img = await loadImageFromFile(file);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) {
    throw new Error(`Invalid image dimensions for "${file.name}".`);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.drawImage(img, 0, 0);

  const imgData = ctx.getImageData(0, 0, width, height);
  const { frontBox, backBox } = detectDualCardBoxes(imgData.data, width, height);

  return {
    frontDataUrl: cropRectToJpegDataUrl(canvas, frontBox),
    backDataUrl: cropRectToJpegDataUrl(canvas, backBox),
    frontBox,
    backBox,
  };
}
