// Draws the PNG and ICO icons from the shapes of the logo and the colours in tokens.mjs, so that they never fall behind.
// Knows only what logo.json uses: M, L, Z and round arcs (A, a).
import { crc32, deflateSync } from 'node:zlib';

/** SVG path to polygons, arcs in small steps */
function polygons(d) {
    const out = []; let line, x = 0, y = 0;
    for (const [, c, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
        const n = (rest.match(/-?[\d.]+/g) ?? []).map(Number);
        if (c === 'M') { [x, y] = n; out.push(line = [[x, y]]); }
        else if (c === 'L') { [x, y] = n; line.push([x, y]); }
        else if (c === 'A' || c === 'a') for (let i = 0; i < n.length; i += 7) {
            const [r, , , large, sweep] = n.slice(i, i + 5), ex = n[i + 5] + (c === 'a' ? x : 0), ey = n[i + 6] + (c === 'a' ? y : 0);
            const dx = ex - x, dy = ey - y, q = Math.hypot(dx, dy), h = Math.sqrt(Math.max(0, r * r - q * q / 4)) * (large === sweep ? -1 : 1);
            const cx = (x + ex) / 2 - h * dy / q, cy = (y + ey) / 2 + h * dx / q, from = Math.atan2(y - cy, x - cx); let turn = Math.atan2(ey - cy, ex - cx) - from;
            if (sweep && turn < 0) turn += 2 * Math.PI; if (!sweep && turn > 0) turn -= 2 * Math.PI;
            for (let k = 1; k <= 48; k++) line.push([cx + r * Math.cos(from + turn * k / 48), cy + r * Math.sin(from + turn * k / 48)]);
            [x, y] = [ex, ey];
        } else if (c !== 'Z') throw new Error(`icons.mjs cannot draw "${c}"`);
    }
    return out;
}
/** @param layers [colour, path] from back to front, on a field of 128 by 128, @param ground colour behind it, @param pad free edge as a part of the size */
function draw(size, layers, { ground, pad = 0 } = {}) {
    const FINE = 8, scale = size * (1 - 2 * pad) / 128, rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), px = new Float64Array(size * size * 4);
    if (ground) for (let i = 0; i < px.length; i += 4) px.set([...rgb(ground), 1], i);
    for (const [colour, d] of layers) {
        const cover = new Float64Array(size * size), lines = polygons(d).map(p => p.map(q => q.map(v => (v * scale + size * pad) * FINE)));
        for (let row = 0; row < size * FINE; row++) {
            const y = row + .5, cuts = [];
            for (const p of lines) p.forEach(([ax, ay], i) => { const [bx, by] = p[(i + 1) % p.length]; if (ay <= y !== by <= y) cuts.push([ax + (y - ay) / (by - ay) * (bx - ax), by > ay ? 1 : -1]); });
            cuts.sort((a, b) => a[0] - b[0]);
            for (let i = 0, wind = 0; i < cuts.length - 1; i++) if (wind += cuts[i][1]) for (let x = Math.max(0, Math.ceil(cuts[i][0] - .5)); x + .5 < Math.min(size * FINE, cuts[i + 1][0]); x++) cover[Math.floor(row / FINE) * size + Math.floor(x / FINE)] += 1 / FINE ** 2;
        }
        const top = rgb(colour);
        cover.forEach((a, i) => { if (!a) return; const o = i * 4, under = px[o + 3] * (1 - a), all = a + under; for (let k = 0; k < 3; k++) px[o + k] = (top[k] * a + px[o + k] * under) / all; px[o + 3] = all; });
    }
    const raw = Buffer.alloc((size * 4 + 1) * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size * 4; x++) raw[y * (size * 4 + 1) + 1 + x] = Math.round(px[y * size * 4 + x] * (x % 4 === 3 ? 255 : 1));
    const part = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length); b.write(type, 4); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
    const head = Buffer.alloc(13); head.writeUInt32BE(size); head.writeUInt32BE(size, 4); head.set([8, 6], 8);
    return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), part('IHDR', head), part('IDAT', deflateSync(raw, { level: 9 })), part('IEND', Buffer.alloc(0))]);
}
function ico(pictures) {
    const head = Buffer.alloc(6 + 16 * pictures.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(pictures.length, 4); let at = head.length;
    pictures.forEach(([size, png], i) => { const o = 6 + 16 * i; head.set([size, size, 0, 0, 1, 0, 32, 0], o); head.writeUInt32LE(png.length, o + 8); head.writeUInt32LE(at, o + 12); at += png.length; });
    return Buffer.concat([head, ...pictures.map(p => p[1])]);
}
/** @param tiny, small, large layers of the Earth chip: whole pixels at 16 px, simple shapes up to 48 px, the full ones above. File name to content */
export const icons = (tiny, small, large, ground) => ({
    'favicon-16x16.png': draw(16, tiny), 'favicon-32x32.png': draw(32, small), 'favicon.ico': ico([16, 32, 48].map(n => [n, draw(n, n === 16 ? tiny : small)])),
    'apple-touch-icon.png': draw(180, large, { ground, pad: 1 / 6 }), 'android-chrome-192x192.png': draw(192, large), 'android-chrome-512x512.png': draw(512, large),
});
