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

function paintBaseSurface(
  ctx: CanvasRenderingContext2D,
  size: number,
  baseColor: string,
  isStructural: boolean
): void {
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  if (isStructural) {
    grad.addColorStop(0, '#1C1F27');
    grad.addColorStop(1, '#12141A');
  } else {
    grad.addColorStop(0, baseColor);
    grad.addColorStop(1, shadeHex(baseColor, -18));
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural inner highlight ring
  ctx.strokeStyle = isStructural ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 6;
  drawRoundedSquare(ctx, 10, 10, size - 20, size - 20, 32);
  ctx.stroke();

  if (isStructural) {
    // Subtle precision coordinate crosshair dot in center of dark sphere tiles
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function shadeHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, parseInt(clean.slice(0, 2), 16) + amount));
  const g = Math.max(0, Math.min(255, parseInt(clean.slice(2, 4), 16) + amount));
  const b = Math.max(0, Math.min(255, parseInt(clean.slice(4, 6), 16) + amount));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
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

function drawMonogram(
  ctx: CanvasRenderingContext2D,
  size: number,
  text: string,
  fgColor: string
): void {
  const trimmed = text.trim().slice(0, 5) || 'A';
  const fontSize =
    trimmed.length === 1
      ? 250
      : trimmed.length === 2
        ? 190
        : trimmed.length === 3
          ? 142
          : 112;

  ctx.save();
  ctx.fillStyle = fgColor;
  ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.fillText(trimmed, size / 2, size / 2 + 8);
  ctx.restore();
}

export function createStructuralTileTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  paintBaseSurface(ctx, size, '#161920', true);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createTileTexture(tile: TileItem): THREE.CanvasTexture {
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

  const fallbackText = (tile.textGlyph || tile.label.slice(0, 2) || 'A').toUpperCase();

  if (tile.iconMode === 'text') {
    drawMonogram(ctx, size, tile.textGlyph || fallbackText, fgColor);
    texture.needsUpdate = true;
    return texture;
  }

  if ((tile.iconMode === 'app-icon' || tile.iconMode === 'custom-image') && tile.iconDataUrl) {
    loadImage(tile.iconDataUrl)
      .then((img) => {
        paintBaseSurface(ctx, size, tile.color, false);
        const pad = 104;
        const maxDim = size - pad * 2;
        const scale = Math.min(maxDim / (img.width || maxDim), maxDim / (img.height || maxDim));
        const w = (img.width || maxDim) * scale;
        const h = (img.height || maxDim) * scale;
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
        ctx.shadowBlur = 22;
        ctx.shadowOffsetY = 8;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        ctx.restore();
        texture.needsUpdate = true;
      })
      .catch(() => {
        drawMonogram(ctx, size, fallbackText, fgColor);
        texture.needsUpdate = true;
      });
    return texture;
  }

  // Stock icon mode (cached SVG from online Iconify OR offline Lucide SVG)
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
        const pad = 122;
        const targetSize = size - pad * 2;
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 6;
        ctx.drawImage(img, pad, pad, targetSize, targetSize);
        ctx.restore();
        texture.needsUpdate = true;
      })
      .catch(() => {
        drawMonogram(ctx, size, fallbackText, fgColor);
        texture.needsUpdate = true;
      });
    return texture;
  }

  // Fallback if no icon image/SVG available -> clean monogram text
  drawMonogram(ctx, size, fallbackText, fgColor);
  texture.needsUpdate = true;
  return texture;
}
