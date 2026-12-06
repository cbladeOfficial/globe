import * as THREE from 'three';
import { getContrastTextColor } from '../shared/palette';
import { buildStockSvg } from '../shared/stockIcons';
import type { TileItem } from '../shared/types';

function drawRoundedSquare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function shadeHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, parseInt(clean.slice(0, 2), 16) + amount));
  const g = Math.max(0, Math.min(255, parseInt(clean.slice(2, 4), 16) + amount));
  const b = Math.max(0, Math.min(255, parseInt(clean.slice(4, 6), 16) + amount));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function paintBaseSurface(
  ctx: CanvasRenderingContext2D,
  size: number,
  baseColor: string,
  isStructural: boolean
): void {
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  if (isStructural) {
    grad.addColorStop(0, '#181B22');
    grad.addColorStop(1, '#101217');
  } else {
    grad.addColorStop(0, shadeHex(baseColor, 6));
    grad.addColorStop(1, shadeHex(baseColor, -14));
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Crisp subtle inner edge highlight
  ctx.strokeStyle = isStructural ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 4;
  drawRoundedSquare(ctx, 8, 8, size - 16, size - 16, 28);
  ctx.stroke();

  if (isStructural) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Applies inverse spherical aspect scaling so glyphs and icons appear 1:1 circular/square
 * regardless of latitude convergence on the sphere.
 */
function withAspectCorrection(
  ctx: CanvasRenderingContext2D,
  size: number,
  surfaceAspect: number,
  drawFn: () => void
): void {
  const safeAspect = Math.max(0.45, Math.min(1.6, surfaceAspect));
  const uniformFit = Math.min(1, safeAspect) * 0.96;
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.scale(uniformFit / safeAspect, uniformFit);
  ctx.translate(-size / 2, -size / 2);
  drawFn();
  ctx.restore();
}

function drawMonogram(
  ctx: CanvasRenderingContext2D,
  size: number,
  text: string,
  fgColor: string,
  surfaceAspect: number
): void {
  const trimmed = text.trim().slice(0, 5) || 'A';
  const fontSize =
    trimmed.length === 1
      ? 216
      : trimmed.length === 2
        ? 168
        : trimmed.length === 3
          ? 126
          : 100;

  withAspectCorrection(ctx, size, surfaceAspect, () => {
    ctx.fillStyle = fgColor;
    ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    ctx.fillText(trimmed, size / 2, size / 2 + 6);
  });
}

export function createStructuralTileTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  paintBaseSurface(ctx, size, '#15181E', true);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createTileTexture(tile: TileItem, surfaceAspect = 1): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const fgColor = tile.textColor || getContrastTextColor(tile.color);
  paintBaseSurface(ctx, size, tile.color, false);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const fallbackText = (tile.textGlyph || tile.label.slice(0, 2) || 'A').toUpperCase();

  if (tile.iconMode === 'text') {
    drawMonogram(ctx, size, tile.textGlyph || fallbackText, fgColor, surfaceAspect);
    texture.needsUpdate = true;
    return texture;
  }

  if ((tile.iconMode === 'app-icon' || tile.iconMode === 'custom-image') && tile.iconDataUrl) {
    loadImage(tile.iconDataUrl)
      .then((img) => {
        paintBaseSurface(ctx, size, tile.color, false);
        const pad = 118;
        const maxDim = size - pad * 2;
        const scale = Math.min(maxDim / (img.width || maxDim), maxDim / (img.height || maxDim));
        const w = (img.width || maxDim) * scale;
        const h = (img.height || maxDim) * scale;
        withAspectCorrection(ctx, size, surfaceAspect, () => {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.24)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 4;
          ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        });
        texture.needsUpdate = true;
      })
      .catch(() => {
        drawMonogram(ctx, size, fallbackText, fgColor, surfaceAspect);
        texture.needsUpdate = true;
      });
    return texture;
  }

  let svgMarkup: string | null = null;
  if (tile.stockIconSvg) {
    svgMarkup = tile.stockIconSvg.replace(/currentColor/g, fgColor);
  } else if (tile.stockIconName) {
    svgMarkup = buildStockSvg(tile.stockIconName, fgColor);
  }

  if (svgMarkup) {
    const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
    loadImage(svgUrl)
      .then((img) => {
        paintBaseSurface(ctx, size, tile.color, false);
        const pad = 136;
        const targetSize = size - pad * 2;
        withAspectCorrection(ctx, size, surfaceAspect, () => {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.18)';
          ctx.shadowBlur = 6;
          ctx.shadowOffsetY = 2;
          ctx.drawImage(img, pad, pad, targetSize, targetSize);
        });
        texture.needsUpdate = true;
      })
      .catch(() => {
        drawMonogram(ctx, size, fallbackText, fgColor, surfaceAspect);
        texture.needsUpdate = true;
      });
    return texture;
  }

  drawMonogram(ctx, size, fallbackText, fgColor, surfaceAspect);
  texture.needsUpdate = true;
  return texture;
}
