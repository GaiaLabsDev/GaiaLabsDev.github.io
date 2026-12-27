// Reads the game folders of gaia-games, and draws the map of a ROM.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { esc, json, read, regionName, walk } from './util.mjs';

export const KINDS = [['raw', 'Not mapped yet, or filler'], ['data', 'Tables and scripts'], ['code', 'Code'], ['text', 'Text'], ['gfx', 'Graphics and maps'], ['sound', 'Sound']];
/** Index in KINDS for a type name of the maps */
export function kindOf(type = '') {
    if (/^&?(Binary|Unknown|Filler)/.test(type)) return 0;
    if (/^&?Code/.test(type)) return 2;
    if (/String|^Text|StaffText/.test(type)) return 3;
    if (/Sound|Music|Sample|Song|Audio|Spc/.test(type)) return 5;
    if (/Bitmap|Tile|tile|Palette|palette|Sprite|sprite|MapStream|RoomMap|WorldMap|frame_def|anim_def/.test(type)) return 4;
    return 1;
}
const CELL = 512, BANK = 65536;

function readRegion(dir) {
    const blocks = Object.entries(json(join(dir, 'blocks.json')) ?? {}).map(([group, list]) => ({
        group, items: Object.entries(list).map(([name, b]) => {
            const parts = b.parts ? Object.values(b.parts) : [b];
            const sizes = KINDS.map(() => 0);
            for (const p of parts) sizes[kindOf(p.type)] += p.end - p.start;
            return { name, parts, start: Math.min(...parts.map(p => p.start)), end: Math.max(...parts.map(p => p.end)), size: sizes.reduce((a, n) => a + n, 0), kind: sizes.indexOf(Math.max(...sizes)) };
        }),
    }));
    const files = Object.entries(json(join(dir, 'files.json')) ?? {}).map(([group, scenes]) => ({
        group, items: Object.values(scenes).flatMap(scene => Object.entries(scene).map(([name, f]) => ({ name, ...f, kind: kindOf(f.type), size: f.end - f.start }))),
    }));
    const ranges = [...blocks.flatMap(g => g.items.flatMap(b => b.parts)), ...files.flatMap(g => g.items)];
    const size = Math.ceil(Math.max(...ranges.map(r => r.end)) / BANK) * BANK, bytes = new Uint8Array(size), cells = [];
    for (const r of ranges) bytes.fill(kindOf(r.type), r.start, r.end);
    const totals = KINDS.map(() => 0);
    for (let at = 0; at < size; at += CELL) {
        const n = KINDS.map(() => 0);
        for (let i = at; i < at + CELL; i++) n[bytes[i]]++;
        n.forEach((count, k) => totals[k] += count);
        cells.push(n.indexOf(Math.max(...n)));
    }
    const count = file => Object.keys(json(join(dir, file)) ?? {}).length;
    const names = existsSync(join(dir, 'names')) ? readdirSync(join(dir, 'names')).reduce((n, f) => n + count(`names/${f}`), 0) : count('names.json');
    return { size, cells, totals, blocks, files, labels: names };
}

/** Git's ID of a game folder: a report with another one was measured on an older map */
function folderOf(dir, id) {
    try { return execFileSync('git', ['-C', dir, 'rev-parse', `HEAD:games/${id}`], { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; }
}

/** What metrics/ of gaia-games has about a region. Without a report, only Mapped is known, counted from the map */
function readMetrics(root, id, key, map, folder) {
    const report = json(join(root, 'metrics', id, `${key}.json`)), history = json(join(root, 'metrics', id, `${key}.history.json`))?.entries ?? [];
    if (!report) return { report: null, history: [], stale: false, stage: map.totals[0] === map.size ? 'setup' : 'started', mapped: [map.size - map.totals[0], map.size] };
    const m = report.mapped, v = report.verified, { named, described } = report.documented;
    return {
        report, history, stale: folder !== null && report.folder !== folder, stage: report.stage, changed: history.at(-1)?.date ?? report.date,
        mapped: [m.bytes, m.of], accuracy: [v.bytes, m.bytes], named: [named.labels, named.of], described: [described.routines, described.ofRoutines],
        // reports of format 2 on: bytes in units with a name, a note and comments. Older ones do not know it
        documented: typeof report.documented.of === 'number' ? [report.documented.bytes, report.documented.of] : null,
    };
}

/** config.json of a region, with what it takes over from the region it extends */
function configOf(dir, regions, key) {
    const own = json(join(dir, 'regions', key, 'config.json')) ?? {}, r = regions[key];
    return r.extends && !r.own?.includes('config') ? { ...configOf(dir, regions, r.extends), ...own } : own;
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
            const map = readRegion(join(dir, 'regions', key)), metrics = readMetrics(source.dir, id, key, map, folder), released = report?.regions[key]?.result;
            // pass, fail or unknown. The metrics are newer than the last release
            const test = metrics.report?.test ?? (released === 'pass' ? 'pass' : released ? 'fail' : 'unknown');
            if (metrics.report && metrics.report.rom.size === map.size) map.states = metrics.report.cells.join('');
            return { key, name: regionName(key), ...r, test, released, metrics, map, config: configOf(dir, game.regions, key) };
        });
        return { ...game, id, dir, regions, report, state, about, pkg: json(join(dir, 'package.json')), docs: walk(join(dir, 'docs')).filter(f => f.endsWith('.md')) };
    }).sort((a, b) => a.title.localeCompare(b.title));
}

/** One column per bank of 64 KiB, from top to bottom, one row per 512 bytes
 * @param byBank puts each column in a <g> with its number in --i, so that styles can move it */
export function mapSvg({ size, cells, states }, label, { byBank } = {}) {
    // Each kind twice: supported by something, or only typed (faint). The last path is the outline of what is disputed
    const banks = size / BANK, rows = BANK / CELL, columns = Array.from({ length: byBank ? banks : 1 }, () => Array(KINDS.length * 2 + 1).fill('')), last = KINDS.length * 2;
    const lookOf = i => cells[i] + (states && cells[i] && states[i] !== 'v' ? KINDS.length : 0);
    for (let bank = 0; bank < banks; bank++) {
        const paths = columns[byBank ? bank : 0], runs = (of, add) => { for (let y = 0; y < rows;) { const k = of(bank * rows + y); let end = y + 1; while (end < rows && of(bank * rows + end) === k) end++; add(k, y, end - y); y = end; } };
        runs(lookOf, (k, y, h) => paths[k] += `M${bank} ${y}h.94v${h}h-.94z`);
        if (states) runs(i => states[i] === 'd', (is, y, h) => { if (is) paths[last] += `M${bank} ${y}h.94v${h}h-.94z`; });
    }
    const look = i => i === last ? 'disputed' : `k-${KINDS[i % KINDS.length][0]}${i >= KINDS.length ? ' typed' : ''}`;
    return `<svg class="map" viewBox="0 0 ${banks} ${rows}" preserveAspectRatio="none" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${columns.map((paths, bank) => { const drawn = paths.map((d, i) => d && `<path class="${look(i)}" d="${d}"/>`).join(''); return byBank ? `<g style="--i:${bank}">${drawn}</g>` : drawn; }).join('')}</svg>`;
}
export const legend = `<ul class="legend">${[...KINDS.slice(1), KINDS[0]].map(([k, t]) => `<li><i class="k-${k}"></i>${t}</li>`).join('')}<li><i class="k-code typed"></i>Faint: typed, but nothing supports it yet</li><li><i class="disputed"></i>Outlined: disputed</li></ul>`;
