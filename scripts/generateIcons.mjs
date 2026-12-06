import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import png2icons from 'png2icons';

const BUILD_DIR = path.resolve(process.cwd(), 'build');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const crcVal = crc32(Buffer.concat([typeBuf, data]));
  crcBuf.writeUInt32BE(crcVal, 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function blendPixel(buf, width, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= width || y >= width) return;
  const idx = (y * width + x) * 4;
  const alpha = Math.max(0, Math.min(1, a));
  const inv = 1 - alpha;
  buf[idx] = Math.round(r * alpha + buf[idx] * inv);
  buf[idx + 1] = Math.round(g * alpha + buf[idx + 1] * inv);
  buf[idx + 2] = Math.round(b * alpha + buf[idx + 2] * inv);
  buf[idx + 3] = Math.round(255 * Math.min(1, alpha + (buf[idx + 3] / 255) * inv));
}

function renderGlobeIconRGBA(size) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.44;
  const swatches = [
    [212, 91, 44],
    [212, 136, 42],
    [214, 178, 39],
    [39, 169, 214],
    [35, 174, 104],
    [126, 201, 101],
    [138, 88, 214],
    [186, 82, 214],
    [223, 86, 204],
  ];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5 - cx) / radius;
      const dy = (y + 0.5 - cy) / radius;
      const dist = Math.hypot(dx, dy);
      if (dist > 1.03) continue;

      const edgeAA = dist <= 1.0 ? 1 : Math.max(0, 1 - (dist - 1.0) / 0.03);
      const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, dx * dx + dy * dy)));
      const nx = dx;
      const ny = -dy;

      // Top-left studio light
      const lx = -0.45;
      const ly = 0.68;
      const lz = 0.58;
      const diff = Math.max(0, nx * lx + ny * ly + nz * lz);
      const rim = Math.pow(1 - nz, 2.4) * 0.35;

      // Spherical grid coordinates
      const lat = Math.asin(Math.max(-1, Math.min(1, ny)));
      const lon = Math.atan2(nx, Math.max(0.01, nz));

      let r = 18;
      let g = 20;
      let b = 26;

      // Center 3x3 chromatic tiles on front face
      const colF = (lon + 0.72) / 0.48;
      const rowF = (0.72 - lat) / 0.48;
      const col = Math.floor(colF);
      const row = Math.floor(rowF);
      const fx = colF - col;
      const fy = rowF - row;

      const isGrout = fx < 0.08 || fx > 0.92 || fy < 0.08 || fy > 0.92;

      if (col >= 0 && col < 3 && row >= 0 && row < 3 && !isGrout) {
        const sw = swatches[row * 3 + col];
        const shade = 0.42 + diff * 0.72 + rim * 0.4;
        r = Math.min(255, Math.round(sw[0] * shade));
        g = Math.min(255, Math.round(sw[1] * shade));
        b = Math.min(255, Math.round(sw[2] * shade));
      } else {
        // Dark obsidian spherical body + crisp rim
        const shade = 0.25 + diff * 0.85 + rim * 1.3;
        r = Math.min(255, Math.round(22 * shade + rim * 95));
        g = Math.min(255, Math.round(25 * shade + rim * 130));
        b = Math.min(255, Math.round(33 * shade + rim * 175));
      }

      // Outer crisp ring highlight
      if (dist > 0.96 && dist <= 1.0) {
        r = Math.min(255, r + 36);
        g = Math.min(255, g + 38);
        b = Math.min(255, b + 46);
      }

      blendPixel(buf, size, x, y, r, g, b, edgeAA);
    }
  }

  return buf;
}

if (!fs.existsSync(BUILD_DIR)) {
  fs.mkdirSync(BUILD_DIR, { recursive: true });
}

const size = 512;
const rgba = renderGlobeIconRGBA(size);
const pngBuffer = encodePNG(size, size, rgba);
fs.writeFileSync(path.join(BUILD_DIR, 'icon.png'), pngBuffer);

const icoBuffer = png2icons.createICO(pngBuffer, png2icons.BICUBIC2, 0, false);
if (icoBuffer) {
  fs.writeFileSync(path.join(BUILD_DIR, 'icon.ico'), icoBuffer);
}

const icnsBuffer = png2icons.createICNS(pngBuffer, png2icons.BICUBIC2, 0);
if (icnsBuffer) {
  fs.writeFileSync(path.join(BUILD_DIR, 'icon.icns'), icnsBuffer);
}

console.log('Generated build/icon.png, build/icon.ico, and build/icon.icns');
