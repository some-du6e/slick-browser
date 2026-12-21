// Watches Xvfb's framebuffer file, so it sees what a person would.
import { openSync, readSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
const fd = openSync('/tmp/fb/Xvfb_screen0', 'r');
const h = Buffer.alloc(100); readSync(fd, h, 0, 100, 0);
const u = (i) => h.readUInt32BE(i * 4);
const W = u(4), H = u(5), stride = u(12), off = u(0) + u(19) * 12, buf = Buffer.alloc(stride * H);
export function grab() { readSync(fd, buf, 0, buf.length, off); return buf; }
export function colours(min = 0.02) {
  grab(); const n = {}; let total = 0;
  for (let y = 5; y < H; y += 20) for (let x = 5; x < W; x += 20) { const c = buf.readUInt32LE(y * stride + x * 4) & 0xffffff; n[c] = (n[c] ?? 0) + 1; total++; }
  delete n[0]; // empty root window
  return Object.values(n).filter((k) => k / total > min).length;
}
export function png(file) {
  grab(); const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = y * stride + x * 4, d = y * (W * 3 + 1) + 1 + x * 3; raw[d] = buf[s + 2]; raw[d + 1] = buf[s + 1]; raw[d + 2] = buf[s]; }
  const chunk = (t, b) => { const o = Buffer.alloc(b.length + 12); o.writeUInt32BE(b.length); o.write(t, 4); b.copy(o, 8); o.writeUInt32BE(crc32(o.subarray(4, b.length + 8)), b.length + 8); return o; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 2;
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
