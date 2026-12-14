// Generates the PWA icons (PNG) without any image library: raw RGBA -> zlib -> PNG chunks.
// Run: node scripts/generate-icons.mjs
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";

const INDIGO = [79, 70, 229];
const WHITE = [255, 255, 255];
const AMBER = [252, 211, 77];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** Draws a card stack with an "L" mark. `pad` shrinks the art for maskable icons (safe zone). */
function draw(size, { rounded, pad }) {
  const px = new Uint8Array(size * size * 4);
  const s = size / 100; // design on a 100x100 grid
  const inRoundRect = (x, y, x0, y0, x1, y1, r) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return false;
    const cx = Math.min(Math.max(x, x0 + r), x1 - r), cy = Math.min(Math.max(y, y0 + r), y1 - r);
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  };
  const k = 1 - pad * 2; // scale art into the safe zone
  const art = (v) => 50 + (v - 50) * k;
  for (let py = 0; py < size; py++) {
    for (let pxl = 0; pxl < size; pxl++) {
      const x = (pxl + 0.5) / s, y = (py + 0.5) / s;
      let color = null;
      if (!rounded || inRoundRect(x, y, 0, 0, 100, 100, 22)) color = INDIGO;
      // back card (amber), front card (white)
      if (inRoundRect(x, y, art(30), art(20), art(78), art(72), 6 * k)) color = AMBER;
      if (inRoundRect(x, y, art(22), art(28), art(70), art(80), 6 * k)) color = WHITE;
      // "L" on the front card
      if (x >= art(34) && x <= art(42) && y >= art(38) && y <= art(70)) color = INDIGO;
      if (x >= art(34) && x <= art(58) && y >= art(62) && y <= art(70)) color = INDIGO;
      const i = (py * size + pxl) * 4;
      if (color) { px[i] = color[0]; px[i + 1] = color[1]; px[i + 2] = color[2]; px[i + 3] = 255; }
    }
  }
  return px;
}

function png(size, opts) {
  const rgba = draw(size, opts);
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    Buffer.from(rgba.buffer, y * size * 4, size * 4).copy(raw, y * (size * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon-192.png", png(192, { rounded: true, pad: 0 }));
writeFileSync("public/icons/icon-512.png", png(512, { rounded: true, pad: 0 }));
writeFileSync("public/icons/maskable-512.png", png(512, { rounded: false, pad: 0.1 }));
writeFileSync("public/icons/apple-touch-icon.png", png(180, { rounded: false, pad: 0 }));
console.log("icons written to public/icons");
