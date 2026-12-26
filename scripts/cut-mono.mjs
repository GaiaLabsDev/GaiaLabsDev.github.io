// Cuts the heavier and wider faces of GaiaLabs Cut Mono from the outlines of the Regular face:
//   node scripts/cut-mono.mjs path/to/GaiaLabsCutMono-Regular.ttf
// Writes static-guides/fonts/GaiaLabsCutMono-<Face>.woff2, and scripts/lib/wordmark.json with the word "GaiaLabs" in each face, for the logo.
// Every outline is made of straight lines, so a face is two steps: stretch the parts between the stems, then move every edge outward.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';

// In units of 1/1000 em. wide: added to a full letter (stems and cut corners keep their shape); stem, bar: how far an edge moves out; advance: width of the cell
const FACES = {
    Regular: { wide: 0, stem: 0, bar: 0, advance: 580, weight: 700 },   // only its word for the logo; the font stays as it is
    Wide: { wide: 48, stem: 0, bar: 0, advance: 628, weight: 700 },
    Bold: { wide: 0, stem: 15, bar: 8, advance: 580, weight: 800 },
    BoldWide: { wide: 44, stem: 15, bar: 8, advance: 616, weight: 800 },
    Code: { wide: 30, stem: -26, bar: -12, advance: 560, weight: 400, signs: true },   // lighter, with the lines and arrows of diagrams
};
// Three uprights or tiny holes: these take half the weight, or their gaps would close
const CROWDED = 'MWmw@#%©…';
// In the light face: slanted strokes start out wider, so they lose more; dots lose almost nothing, or they would vanish
const SLANTED = 'KVXYkvxy^<>*', DOTS = '.,:;·•…';
const CELL = 580, LETTER = 458, CAPS = 720;
const root = join(import.meta.dirname, '..'), file = readFileSync(process.argv[2]);

// ---- Read ----
const tables = {};
for (let i = 0; i < file.readUInt16BE(4); i++) { const e = 12 + i * 16, at = file.readUInt32BE(e + 8); tables[file.toString('latin1', e, e + 4)] = file.subarray(at, at + file.readUInt32BE(e + 12)); }
const count = tables.maxp.readUInt16BE(4), at = i => tables.head.readInt16BE(50) ? tables.loca.readUInt32BE(i * 4) : tables.loca.readUInt16BE(i * 2) * 2;
const outlines = Array.from({ length: count }, (_, i) => {
    const g = tables.glyf.subarray(at(i), at(i + 1)); if (!g.length) return [];
    const contours = g.readInt16BE(0), ends = []; let p = 10;
    if (contours < 0) throw new Error(`Glyph ${i} is composite`);
    for (; ends.length < contours; p += 2) ends.push(g.readUInt16BE(p));
    p += 2 + g.readUInt16BE(p);
    const flags = [], total = ends.at(-1) + 1;
    while (flags.length < total) { const f = g[p++]; let times = f & 8 ? g[p++] + 1 : 1; while (times--) flags.push(f); }
    if (flags.some(f => !(f & 1))) throw new Error(`Glyph ${i} has curves`);
    const axis = (short, same) => { let v = 0; return flags.map(f => { if (f & short) v += f & same ? g[p++] : -g[p++]; else if (!(f & same)) { v += g.readInt16BE(p); p += 2; } return v; }); };
    const x = axis(2, 16), y = axis(4, 32); let from = 0;
    return ends.map(end => { const points = []; for (; from <= end; from++) points.push([x[from], y[from]]); return points; });
});
function glyphOf(char) {
    const c = tables.cmap, code = char.codePointAt(0);
    for (let i = 0; i < c.readUInt16BE(2); i++) {
        const o = c.readUInt32BE(8 + i * 8); if (c.readUInt16BE(o) !== 4) continue;
        const n = c.readUInt16BE(o + 6), end = o + 14, start = end + n + 2;
        for (let k = 0; k < n; k += 2) if (code <= c.readUInt16BE(end + k)) {
            const range = start + 2 * n + k, r = c.readUInt16BE(range), delta = c.readUInt16BE(start + n + k), first = c.readUInt16BE(start + k);
            if (code < first) return 0;
            return (r ? c.readUInt16BE(range + r + (code - first) * 2) + delta : code + delta) & 0xffff;
        }
    }
}

// ---- Cut ----
const edges = points => points.map((a, i) => [a, points[(i + 1) % points.length]]);
const extent = glyph => { const x = glyph.flat().map(p => p[0]); return [Math.min(...x), Math.max(...x)]; };
/** Spans of x that must keep their width: upright stems, and corners cut at 45 degrees */
function rigid(glyph) {
    const spans = [], all = glyph.flatMap(edges), levels = [...new Set(glyph.flat().map(p => p[1]))].sort((a, b) => a - b);
    for (const [[x1, y1], [x2, y2]] of all) if (Math.abs(x1 - x2) === Math.abs(y1 - y2) && Math.abs(x1 - x2) <= 104) spans.push([Math.min(x1, x2), Math.max(x1, x2)]);
    for (let i = 1; i < levels.length; i++) {
        const y = (levels[i - 1] + levels[i]) / 2, hits = all.filter(([a, b]) => (a[1] < y) !== (b[1] < y)).map(([a, b]) => ({ x: a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), up: a[0] === b[0] })).sort((a, b) => a.x - b.x);
        for (let k = 0; k + 1 < hits.length; k += 2) if (hits[k].up && hits[k + 1].up && hits[k + 1].x - hits[k].x <= 150) spans.push([hits[k].x, hits[k + 1].x]);
    }
    return spans;
}
function stretch(glyph, add) {
    const [min, max] = extent(glyph), spans = rigid(glyph), cuts = [...new Set([min, max, ...spans.flat()])].sort((a, b) => a - b);
    const soft = cuts.slice(1).map((x, i) => !spans.some(([a, b]) => a < x && b > cuts[i])), room = cuts.slice(1).reduce((sum, x, i) => sum + (soft[i] ? x - cuts[i] : 0), 0);
    if (room < 60) return glyph.map(c => c.map(([x, y]) => [min + (x - min) * (max - min + add) / (max - min), y]));
    const to = [min]; cuts.slice(1).forEach((x, i) => to.push(to[i] + (x - cuts[i]) * (soft[i] ? 1 + add / room : 1)));
    return glyph.map(c => c.map(([x, y]) => { const i = Math.max(1, cuts.findIndex(v => v >= x)); return [to[i - 1] + (x - cuts[i - 1]) * (to[i] - to[i - 1]) / (cuts[i] - cuts[i - 1]), y]; }));
}
/** Moves every edge outward. The filled side is on the right of an edge, for outer lines and for holes */
function thicken(glyph, stem, bar) {
    if (!stem) return glyph;
    const k = stem / bar;
    return glyph.map(contour => {
        const p = contour.map(([x, y]) => [x, y * k]).filter((a, i, all) => { const b = all[(i + 1) % all.length]; return a[0] !== b[0] || a[1] !== b[1]; });
        return p.map((b, i) => {
            const a = p.at(i - 1), c = p[(i + 1) % p.length], normal = ([x1, y1], [x2, y2]) => { const l = Math.hypot(x2 - x1, y2 - y1); return [(y1 - y2) / l, (x2 - x1) / l]; };
            const m = normal(a, b), n = normal(b, c), s = Math.max(1 + m[0] * n[0] + m[1] * n[1], .3);
            // Back to the old height of the capitals, so the line of text does not move
            return [b[0] + stem * (m[0] + n[0]) / s, ((b[1] + stem * (m[1] + n[1]) / s) / k + bar) * CAPS / (CAPS + 2 * bar)];
        });
    });
}
function cut(glyph, { wide, stem, bar, advance }) {
    if (!glyph.length) return glyph;
    const [min, max] = extent(glyph);
    // Lines that run from cell to cell must still meet
    if (min <= 0 && max >= CELL) return thicken(glyph, stem, bar).map(c => c.map(([x, y]) => [Math.round(Math.min(Math.max(x, 0), CELL) * advance / CELL), Math.round(y)]));
    const shift = min + max - CELL, out = thicken(stretch(glyph, wide * Math.min(1, (max - min) / LETTER)), stem, bar), [a, b] = extent(out);
    return out.map(c => c.map(([x, y]) => [Math.round(x + (advance + shift - a - b) / 2), Math.round(y)]));
}

/** Signs that the Regular face lacks and code blocks use, made from the finished glyphs. Outer lines run clockwise */
function signs(glyphs, W) {
    const of = char => glyphs[glyphOf(char)], bar = 36, post = 42, L = 62, R = W - 62, rect = (x1, y1, x2, y2) => [[x1, y1], [x1, y2], [x2, y2], [x2, y1]];
    const map = (glyph, f) => glyph.map(c => c.map(p => f(...p).map(Math.round))), flip = glyph => map(glyph, (x, y) => [W - x, y]).map(c => c.reverse()), move = (glyph, by) => map(glyph, (x, y) => [x, y + by]);
    const [, low, , high] = box(of('+')), M = Math.round((low + high) / 2), X = W / 2, TOP = 1050, END = -450;   // long enough to meet the next line
    const left = rect(0, M - bar, X + post, M + bar), right = rect(X - post, M - bar, W, M + bar), up = rect(X - post, M - bar, X + post, TOP), down = rect(X - post, END, X + post, M + bar), line = y => rect(L, y - bar, R, y + bar);
    const arrow = of('→'), turned = map(arrow, (x, y) => [X - (y - M), M + (x - X)]), dot = y => rect(X - 55, y - 50, X + 55, y + 50);
    const round = [[350, -110], [185, 80], [185, 620], [350, 810], [410, 758], [269, 596], [269, 104], [410, -58]];
    return {
        // Redrawn: at small sizes the 8 of Cut Mono reads as B, and its round brackets as square ones
        '8': [[[172, 0], [62, 110], [62, 285], [145, 368], [100, 413], [100, 620], [200, 720], [360, 720], [460, 620], [460, 413], [415, 368], [498, 285], [498, 110], [388, 0]],
            [[206, 72], [354, 72], [414, 132], [414, 262], [344, 332], [216, 332], [146, 262], [146, 132]], [[234, 404], [326, 404], [376, 454], [376, 590], [318, 648], [242, 648], [184, 590], [184, 454]]],
        '(': [round], ')': flip([round]),
        '─': [rect(0, M - bar, W, M + bar)], '│': [rect(X - post, END, X + post, TOP)], '┌': [right, down], '┐': [left, down], '└': [right, up], '┘': [left, up],
        '├': [rect(X - post, END, X + post, TOP), right], '┤': [rect(X - post, END, X + post, TOP), left], '┬': [left, right, down], '┴': [left, right, up], '┼': [left, right, up, down],
        '═': [rect(0, M + 45, W, M + 105), rect(0, M - 105, W, M - 45)],
        '←': flip(arrow), '↑': turned, '↓': map(turned, (x, y) => [x, 2 * M - y]).map(c => c.reverse()), 
        '►': [[[L, M - 230], [L, M + 230], [R, M]]], '◄': [[[L, M], [R, M + 230], [R, M - 230]]], '▲': [[[L, M - 200], [X, M + 220], [R, M - 200]]], '▼': [[[L, M + 200], [R, M + 200], [X, M - 220]]],
        '−': [line(M)], '±': [...move(of('+'), 70), line(low - 40)], '÷': [line(M), dot(M + 190), dot(M - 190)], '≠': [...of('='), [[X - 150, M - 250], [X + 70, M + 250], [X + 150, M + 250], [X - 70, M - 250]]],
        '≈': [...move(of('~'), 100), ...move(of('~'), -100)], '≤': [...move(of('<'), 70), line(20)], '≥': [...move(of('>'), 70), line(20)],
        '²': map(of('2'), (x, y) => [X + (x - X) * .62, 330 + y * .55]), 'Δ': [[[40, 0], [X - 45, CAPS], [X + 45, CAPS], [W - 40, 0]], [[145, 72], [W - 145, 72], [X, 570]]],
    };
}
/** A character map with one segment for each character, after those of the source */
function cmap(extra) {
    const codes = []; for (let c = 32; c < 0xffff; c++) { const g = glyphOf(String.fromCharCode(c)); if (g) codes.push([c, g]); }
    const all = [...codes, ...extra].sort((a, b) => a[0] - b[0]), n = all.length + 1, power = Math.floor(Math.log2(n)), range = 2 * 2 ** power;
    const u = (...values) => { const b = Buffer.alloc(values.length * 2); values.forEach((v, i) => b.writeUInt16BE(v & 0xffff, i * 2)); return b; };
    const table = Buffer.concat([u(4, 16 + n * 8, 0, n * 2, range, power, n * 2 - range), u(...all.map(a => a[0]), 0xffff), u(0), u(...all.map(a => a[0]), 0xffff), u(...all.map(([c, g]) => g - c), 1), u(...Array(n).fill(0))]);
    return Buffer.concat([u(0, 2, 0, 3, 0, 20, 3, 1, 0, 20), table]);
}

// ---- Write ----
const int16 = (...values) => { const b = Buffer.alloc(values.length * 2); values.forEach((v, i) => b.writeInt16BE(v, i * 2)); return b; };
const box = glyph => { const x = glyph.flat().map(p => p[0]), y = glyph.flat().map(p => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
function names(face) {
    const t = tables.name, strings = t.readUInt16BE(4), records = [], data = []; let offset = 0;
    for (let i = 0; i < t.readUInt16BE(2); i++) {
        const r = Buffer.from(t.subarray(6 + i * 12, 18 + i * 12)), wide = r.readUInt16BE(0) !== 1, raw = Buffer.from(t.subarray(strings + r.readUInt16BE(10), strings + r.readUInt16BE(10) + r.readUInt16BE(8)));
        const label = face.replace(/(?!^)([A-Z])/g, ' $1'), old = wide ? raw.swap16().toString('utf16le') : raw.toString('latin1');
        const text = old.replace('GaiaLabsCutMono-Regular', `GaiaLabsCutMono-${face}`).replace(/^GaiaLabs Cut Mono$/, `GaiaLabs Cut Mono ${label}`), next = wide ? Buffer.from(text, 'utf16le').swap16() : Buffer.from(text, 'latin1');
        r.writeUInt16BE(next.length, 8); r.writeUInt16BE(offset, 10); offset += next.length; records.push(r); data.push(next);
    }
    return Buffer.concat([int16(0, records.length, 6 + records.length * 12), ...records, ...data]);
}
const TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca'];
const base128 = n => { const out = [n & 127]; while (n >>= 7) out.unshift(n & 127 | 128); return Buffer.from(out); };
function woff2(font) {
    const order = ['OS/2', 'cmap', 'glyf', 'loca', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'post'], raw = Buffer.concat(order.map(tag => font[tag]));
    // glyf and loca are stored as they are (transform 3)
    const directory = Buffer.concat(order.flatMap(tag => [Buffer.from([TAGS.indexOf(tag) | (/glyf|loca/.test(tag) ? 0xc0 : 0)]), base128(font[tag].length)]));
    const data = brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_FONT, [constants.BROTLI_PARAM_QUALITY]: 11 } }), head = Buffer.alloc(48);
    const length = Math.ceil((48 + directory.length + data.length) / 4) * 4;
    head.write('wOF2'); head.writeUInt32BE(0x00010000, 4); head.writeUInt32BE(length, 8); head.writeUInt16BE(order.length, 12);
    head.writeUInt32BE(12 + 16 * order.length + order.reduce((n, tag) => n + Math.ceil(font[tag].length / 4) * 4, 0), 16); head.writeUInt32BE(data.length, 20); head.writeUInt16BE(1, 24);
    const out = Buffer.alloc(length); Buffer.concat([head, directory, data]).copy(out); return out;
}

const words = {}, among = (list, i) => [...list].some(char => glyphOf(char) === i);
function tuned(i, options) {
    const by = part => ({ ...options, stem: options.stem * part, wide: options.wide + options.stem * 2 * (1 - part) });
    if (options.signs) return among(DOTS, i) ? { ...options, stem: -4, bar: -2 } : among(SLANTED, i) ? by(1.4) : among('Mm@#%©', i) ? by(.5) : options;
    return among(CROWDED, i) ? by(.5) : options;
}
for (const [face, options] of Object.entries(FACES)) {
    const glyphs = outlines.map((g, i) => cut(g, tuned(i, options))), offsets = [0], parts = [];
    const drawnSigns = options.signs ? Object.entries(signs(glyphs, options.advance)) : [], more = drawnSigns.filter(([char]) => !glyphOf(char));
    for (const [char, glyph] of drawnSigns) if (glyphOf(char)) glyphs[glyphOf(char)] = glyph;
    glyphs.push(...more.map(([, glyph]) => glyph));
    for (const glyph of glyphs) {
        if (glyph.length) {
            const points = glyph.flat(); let n = -1;
            const b = Buffer.concat([int16(glyph.length, ...box(glyph)), int16(...glyph.map(c => n += c.length)), int16(0), Buffer.alloc(points.length, 1), int16(...points.map((p, i) => p[0] - (points[i - 1]?.[0] ?? 0))), int16(...points.map((p, i) => p[1] - (points[i - 1]?.[1] ?? 0)))]);
            parts.push(b, Buffer.alloc(-b.length & 3));
        }
        offsets.push(parts.reduce((sum, p) => sum + p.length, 0));
    }
    const drawn = glyphs.filter(g => g.length).map(box), font = Object.fromEntries(Object.entries(tables).map(([tag, t]) => [tag, Buffer.from(t)]));
    const low = i => Math.min(...drawn.map(b => b[i])), high = i => Math.max(...drawn.map(b => b[i]));
    font.glyf = Buffer.concat(parts); font.loca = Buffer.alloc(offsets.length * 4); offsets.forEach((o, i) => font.loca.writeUInt32BE(o, i * 4));
    font.hmtx = int16(options.advance, ...glyphs.map(g => g.length ? box(g)[0] : 0));
    [low(0), low(1), high(2), high(3)].forEach((v, i) => font.head.writeInt16BE(v, 36 + i * 2));
    font.head.writeInt16BE(1, 50); font.head.writeUInt16BE(font.head.readUInt16BE(16) | 0x800, 16);
    font.hhea.writeUInt16BE(options.advance, 10); font.hhea.writeInt16BE(low(0), 12); font.hhea.writeInt16BE(options.advance - high(2), 14); font.hhea.writeInt16BE(high(2), 16);
    font['OS/2'].writeInt16BE(options.advance, 2); font['OS/2'].writeUInt16BE(options.weight, 4);
    font.name = names(face);
    if (more.length) {
        font.cmap = cmap(more.map(([char], i) => [char.codePointAt(0), count + i]));
        font.maxp.writeUInt16BE(glyphs.length, 4); font.maxp.writeUInt16BE(Math.max(...glyphs.map(g => g.flat().length)), 6); font.maxp.writeUInt16BE(Math.max(...glyphs.map(g => g.length)), 8);
        font.post = Buffer.from(font.post.subarray(0, 32)); font.post.writeUInt32BE(0x00030000, 0);   // without glyph names
    }
    if (face !== 'Regular') writeFileSync(join(root, `static-guides/fonts/GaiaLabsCutMono-${face}.woff2`), woff2(font));
    if (face !== 'Code') words[face.toLowerCase()] = { width: options.advance * 8, d: [...'GaiaLabs'].flatMap((char, i) => glyphs[glyphOf(char)].map(c => `M${c.map(([x, y]) => `${x + i * options.advance} ${-y}`).join('L')}Z`)).join('') };
    const g = extent(glyphs[glyphOf('H')]);
    console.log(`${face}: H is ${g[1] - g[0]} wide in a cell of ${options.advance}, gap ${options.advance - g[1] + g[0]}`);
}
writeFileSync(join(root, 'scripts/lib/wordmark.json'), `${JSON.stringify(words)}\n`);
