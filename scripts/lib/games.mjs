// Reads the game folders of gaia-games, and draws the map of a ROM.
import { milestoneOf } from './milestones.mjs';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chip, isMapped, KIND, KINDS, kindOfFile, kindOfPart, ORDER, typeName } from './kinds.mjs';
import { esc, json, read, regionName, walk } from './util.mjs';

const CELL = 512, BANK = 65536;

/** The bytes of a file: with `split` it keeps to one half of each bank */
function rangesOf({ start, end, split }) {
    if (!split) return [[start, end]];
    const list = [];
    for (let half = start & ~0x7FFF; half < end; half += BANK) list.push([Math.max(start, half), Math.min(end, half + 0x8000)]);
    return list;
}
/** A shared file of a region, with what it takes over from the region it extends */
function shared(dir, regions, key, file) {
    const own = json(join(dir, 'regions', key, `${file}.json`)) ?? {}, r = regions[key];
    return r.extends && !r.own?.includes(file) ? { ...shared(dir, regions, r.extends, file), ...own } : own;
}

/**
 * What the map says about every byte, in the order of gaia-analysis (metrics/map.ts): a part of a block, then an entry of
 * types.json inside it, then a file, then the header of the cartridge.
 * @param mixed names of filler that holds more than one value and was not checked: a kind of its own, not mapped
 */
function readRegion(gameDir, regions, key, config, mixed = []) {
    const dir = join(gameDir, 'regions', key), own = file => json(join(dir, file)) ?? {}, of = file => shared(gameDir, regions, key, file);
    const structs = of('structs'), strings = of('stringTypes'), fileTypes = of('fileTypes'), unchecked = new Set(mixed);
    const partKind = (type, name) => { const k = kindOfPart(type, structs, strings); return k === KIND.filler && unchecked.has(name) ? KIND.mixed : k; };
    const blocks = Object.entries(own('blocks.json')).map(([group, list]) => ({
        group, items: Object.entries(list).map(([name, b]) => {
            const parts = Object.entries(b.parts ?? { [name]: b }).map(([part, p]) => ({ ...p, kind: partKind(p.type, part) }));
            return { name, parts, start: Math.min(...parts.map(p => p.start)), end: Math.max(...parts.map(p => p.end)), size: parts.reduce((n, p) => n + p.end - p.start, 0) };
        }),
    }));
    const files = Object.entries(own('files.json')).map(([group, scenes]) => ({
        group, items: Object.values(scenes).flatMap(scene => Object.entries(scene).map(([name, f]) => {
            const type = fileTypes[f.type], kind = kindOfFile(f.type, f.view ? { ...type, view: f.view } : type), ranges = rangesOf(f);
            return { name, ...f, packed: f.compressed ?? type?.compressed ?? false, kind: kind === KIND.filler && unchecked.has(name) ? KIND.mixed : kind, ranges, size: ranges.reduce((n, [a, b]) => n + b - a, 0) };
        })),
    }));
    const names = existsSync(join(dir, 'names')) ? Object.assign({}, ...readdirSync(join(dir, 'names')).map(f => own(`names/${f}`))) : own('names.json');
    const parts = blocks.flatMap(g => g.items.flatMap(b => b.parts)).sort((a, b) => a.start - b.start), assets = files.flatMap(g => g.items);
    const size = regions[key].rom?.size ?? Math.ceil(Math.max(...[...parts, ...assets].map(r => r.end)) / BANK) * BANK;
    // Kind and type of each byte. A type is counted by its name, so that a page can say what a kind consists of
    const bytes = new Uint8Array(size), typeOf = new Uint16Array(size), types = ['']; const ids = new Map();
    const put = (type, kind, from, to) => { const id = `${kind} ${type}`; if (!ids.has(id)) ids.set(id, types.push(type) - 1); bytes.fill(kind, from, to); typeOf.fill(ids.get(id), from, to); };
    for (const p of parts) put(typeName(p.type), p.kind, p.start, p.end);
    const entries = Object.entries(own('types.json')).filter(([at]) => /^\d+$/.test(at)).map(([at, type]) => [Number(at), type]).sort((a, b) => a[0] - b[0]);
    const stops = [...new Set([...entries.map(e => e[0]), ...Object.keys(names).filter(n => /^\d+$/.test(n)).map(Number)])].sort((a, b) => a - b);
    let part = 0, stop = 0;
    for (const [at, type] of entries) {
        while (part < parts.length && parts[part].end <= at) part++;
        if (!parts[part] || at < parts[part].start) continue;
        while (stop < stops.length && stops[stop] <= at) stop++;
        put(typeName(type), partKind(type), at, Math.min(parts[part].end, stops[stop] ?? size));
    }
    for (const f of assets) for (const [from, to] of f.ranges) put(f.type, f.kind, from, to);
    const headerEnd = config.memoryMode === 'Lo' ? 0x8000 : 0x10000;
    put('header', KIND.header, headerEnd - (config.developerId === 51 ? 0x50 : 0x40), headerEnd);

    const totals = KINDS.map(() => 0), byType = types.map(() => 0), kindOfType = [], cells = [];
    for (let at = 0; at < size; at += CELL) {
        const n = KINDS.map(() => 0);
        for (let i = at; i < at + CELL; i++) { n[bytes[i]]++; byType[typeOf[i]]++; kindOfType[typeOf[i]] = bytes[i]; }
        n.forEach((count, k) => totals[k] += count);
        cells.push(n.indexOf(Math.max(...n)));
    }
    for (const b of blocks.flatMap(g => g.items)) {
        const n = KINDS.map(() => 0);
        for (const p of b.parts) for (let i = p.start; i < p.end; i++) n[bytes[i]]++;
        b.kind = n.indexOf(Math.max(...n));
    }
    // For each kind: its files and how many of their bytes are packed, and its types, the largest first
    const kinds = KINDS.map((_, k) => { const list = assets.filter(f => f.kind === k); return { files: list.length, packed: list.filter(f => f.packed).reduce((n, f) => n + f.size, 0), types: types.map((name, i) => [name, byType[i]]).filter(([, n], i) => i && n && kindOfType[i] === k).sort((a, b) => b[1] - a[1]) }; });
    return { size, cells, totals, kinds, blocks, files, labels: Object.keys(names).length, mapped: totals.reduce((n, t, k) => n + (isMapped(k) ? t : 0), 0) };
}

/** Git's ID of a game folder: a report with another one was measured on an older map */
function folderOf(dir, id) {
    try { return execFileSync('git', ['-C', dir, 'rev-parse', `HEAD:games/${id}`], { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; }
}

/** What metrics/ of gaia-games has about a region. Without a report, only Mapped is known, counted from the map */
function readMetrics(root, id, key, report, map, folder) {
    const history = json(join(root, 'metrics', id, `${key}.history.json`))?.entries ?? [];
    if (!report) return { report: null, history: [], stale: false, milestone: null, stage: map.mapped > map.totals[KIND.header] ? 'started' : 'setup', mapped: [map.mapped, map.size] };
    const m = report.mapped, v = report.verified, { named, described } = report.documented;
    return {
        report, history, stale: folder !== null && report.folder !== folder, stage: report.stage, milestone: milestoneOf(report), changed: history.at(-1)?.date ?? report.date,
        mapped: [m.bytes, m.of], accuracy: [v.bytes, m.bytes], named: [named.labels, named.of], described: [described.routines, described.ofRoutines],
        // reports of format 2 on: bytes in units with a name, a note and comments. Older ones do not know it
        documented: typeof report.documented.of === 'number' ? [report.documented.bytes, report.documented.of] : null,
    };
}

export function readGames(source) {
    return readdirSync(join(source.dir, 'games')).filter(id => existsSync(join(source.dir, 'games', id, 'game.json'))).map(id => {
        const dir = join(source.dir, 'games', id), game = json(join(dir, 'game.json')), readme = read(join(dir, 'README.md')), found = json(join(source.dir, 'releases', `${id}.json`));
        const report = found?.version === game.version ? found : undefined;   // a report of an older version says nothing about this one
        const state = /\*\*State:\*\*\s*([\s\S]+?)\n\n/.exec(readme)?.[1];
        // What the README tells between the state and the list of links
        const about = state && readme.slice(readme.indexOf(state) + state.length).split(/^- \[/m)[0].trim();
        const folder = folderOf(source.dir, id);
        const regions = Object.entries(game.regions).map(([key, r]) => {
            const config = shared(dir, game.regions, key, 'config'), measured = json(join(source.dir, 'metrics', id, `${key}.json`)), map = readRegion(dir, game.regions, key, config, measured?.lists.mixedFillers);
            const metrics = readMetrics(source.dir, id, key, measured, map, folder), released = report?.regions[key]?.result;
            // pass, fail or unknown. The metrics are newer than the last release
            const test = metrics.report?.test ?? (released === 'pass' ? 'pass' : released ? 'fail' : 'unknown');
            if (metrics.report && metrics.report.rom.size === map.size) map.states = metrics.report.cells.join('');
            return { key, name: regionName(key), ...r, test, released, metrics, map, config };
        });
        return { ...game, id, dir, regions, report, state, about, pkg: json(join(dir, 'package.json')), docs: walk(join(dir, 'docs')).filter(f => f.endsWith('.md')) };
    }).sort((a, b) => a.title.localeCompare(b.title));
}

/** One column per bank of 64 KiB, from top to bottom, one row per 512 bytes
 * @param byBank puts each column in a <g> with its number in --i, so that styles can move it */
export function mapSvg({ size, cells, states }, label, { byBank } = {}) {
    // Each kind twice: supported by something, or only typed (faint). The last path is the outline of what is disputed
    const banks = size / BANK, rows = BANK / CELL, columns = Array.from({ length: byBank ? banks : 1 }, () => Array(KINDS.length * 2 + 1).fill('')), last = KINDS.length * 2;
    const lookOf = i => cells[i] + (states && isMapped(cells[i]) && states[i] !== 'v' ? KINDS.length : 0);
    for (let bank = 0; bank < banks; bank++) {
        const paths = columns[byBank ? bank : 0], runs = (of, add) => { for (let y = 0; y < rows;) { const k = of(bank * rows + y); let end = y + 1; while (end < rows && of(bank * rows + end) === k) end++; add(k, y, end - y); y = end; } };
        runs(lookOf, (k, y, h) => paths[k] += `M${bank} ${y}h.94v${h}h-.94z`);
        if (states) runs(i => states[i] === 'd', (is, y, h) => { if (is) paths[last] += `M${bank} ${y}h.94v${h}h-.94z`; });
    }
    const look = i => i === last ? 'disputed' : `k-${KINDS[i % KINDS.length].id}${i >= KINDS.length ? ' typed' : ''}`;
    return `<svg class="map" viewBox="0 0 ${banks} ${rows}" preserveAspectRatio="none" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${columns.map((paths, bank) => { const drawn = paths.map((d, i) => d && (i === last ? `<path class="${look(i)}" d="${d}"/>` : `<path class="${look(i)}" d="${d}"><title>${KINDS[i % KINDS.length].name}${i >= KINDS.length ? ', not supported yet' : ''}</title></path>`)).join(''); return byBank ? `<g style="--i:${bank}">${drawn}</g>` : drawn; }).join('')}</svg>`;
}
/** The colours of maps @param maps only the kinds that these hold; without them all */
export function legend(...maps) {
    const list = ORDER.filter(k => !maps.length || maps.some(m => m.cells.includes(k)));
    return `<ul class="legend">${list.map(k => `<li>${chip(k)}</li>`).join('')}<li><i class="k-code typed"></i>Faint: typed, but nothing supports it yet</li>${!maps.length || maps.some(m => m.states?.includes('d')) ? '<li><i class="disputed"></i>Outlined: disputed</li>' : ''}</ul>`;
}

