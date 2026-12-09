// 生成 HA 加载项图标：icon.png(128x128) 与 logo.png(250x100)
// 纯手写光栅化 + PNG 编码，不依赖任何第三方库；4x 超采样做抗锯齿。
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const OUT = process.argv[2] || '.';

// ---------- PNG 编码 ----------
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- 几何 ----------
function roundedRect(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}
function segment(x, y, ax, ay, bx, by, half) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  const px = ax + t * dx - x, py = ay + t * dy - y;
  return px * px + py * py <= half * half;
}
function polyline(x, y, pts, half) {
  for (let i = 0; i + 1 < pts.length; i++) {
    if (segment(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], half)) return true;
  }
  return false;
}
const lerp = (a, b, t) => Math.round(a + (b - a) * t);
const C = {
  bgTop: [24, 38, 58],
  bgBottom: [10, 16, 26],
  mark: [86, 204, 242],
  door: [26, 43, 66],
  accent: [255, 193, 94],
};

// 画一个房子的标记（roof/body/door/dots），坐标以 box 为基准缩放
function markColor(x, y, bx, by, size) {
  const p = (fx, fy) => [bx + fx * size, by + fy * size];
  const roof = [p(0.21, 0.48), p(0.5, 0.24), p(0.79, 0.48)].map(([a, b]) => [a, b]);
  const body = [p(0.285, 0.435), p(0.285, 0.78), p(0.715, 0.78), p(0.715, 0.435)];
  const half = 0.027 * size;
  if (polyline(x, y, roof, half) || polyline(x, y, body, half)) return C.mark;
  if (x >= bx + 0.455 * size && x <= bx + 0.545 * size && y >= by + 0.64 * size && y <= by + 0.783 * size) return C.door;
  for (const fx of [0.375, 0.5, 0.625]) {
    const cx = bx + fx * size, cy = by + 0.565 * size, r = 0.023 * size;
    if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) return C.accent;
  }
  return null;
}

// 采样函数 → [r,g,b,a]（0-255）
function sampleIcon(x, y, W, H) {
  const inset = 0.012 * W, r = 0.19 * W;
  if (!roundedRect(x, y, inset, inset, W - inset, H - inset, r)) return [0, 0, 0, 0];
  const t = Math.min(1, Math.max(0, (y - inset) / (H - 2 * inset)));
  const base = [lerp(C.bgTop[0], C.bgBottom[0], t), lerp(C.bgTop[1], C.bgBottom[1], t), lerp(C.bgTop[2], C.bgBottom[2], t)];
  const mark = markColor(x, y, 0, 0, W);
  const c = mark || base;
  return [c[0], c[1], c[2], 255];
}
function sampleLogo(x, y, W, H) {
  const t = Math.min(1, Math.max(0, y / H));
  const base = [lerp(C.bgTop[0], C.bgBottom[0], t), lerp(C.bgTop[1], C.bgBottom[1], t), lerp(C.bgTop[2], C.bgBottom[2], t)];
  // 图标居中，占高度的 78%
  const box = Math.round(H * 0.78), left = Math.round((W - box) / 2), top = (H - box) / 2;
  const mark = markColor(x, y, left, top, box);
  const c = mark || base;
  return [c[0], c[1], c[2], 255];
}

// 4x 超采样后按面积平均（预乘 alpha，避免边缘发黑）
function render(W, H, sample) {
  const ss = 4, w = W * ss, h = H * ss;
  const acc = new Float64Array(W * H * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b, a] = sample((x + 0.5) / ss, (y + 0.5) / ss, W, H);
      const i = ((y / ss | 0) * W + (x / ss | 0)) * 4;
      const k = a / 255;
      acc[i] += r * k; acc[i + 1] += g * k; acc[i + 2] += b * k; acc[i + 3] += a;
    }
  }
  const out = Buffer.alloc(W * H * 4);
  const n = ss * ss;
  for (let i = 0; i < W * H; i++) {
    const alphaSum = acc[i * 4 + 3];
    const a = alphaSum / n;
    // 反预乘：rgb = Σ(r*α/255) / (Σα/255)
    const k = alphaSum > 0 ? 255 / alphaSum : 0;
    out[i * 4] = Math.min(255, Math.round(acc[i * 4] * k));
    out[i * 4 + 1] = Math.min(255, Math.round(acc[i * 4 + 1] * k));
    out[i * 4 + 2] = Math.min(255, Math.round(acc[i * 4 + 2] * k));
    out[i * 4 + 3] = Math.round(a);
  }
  return out;
}

fs.writeFileSync(path.join(OUT, 'icon.png'), encodePng(128, 128, render(128, 128, sampleIcon)));
fs.writeFileSync(path.join(OUT, 'logo.png'), encodePng(250, 100, render(250, 100, sampleLogo)));
console.log('图标已生成：icon.png 128x128，logo.png 250x100');
