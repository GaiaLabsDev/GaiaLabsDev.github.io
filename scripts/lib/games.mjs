// Reads the game folders of gaia-games, and draws the map of a ROM.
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

export function readGames(source) {
    return readdirSync(join(source.dir, 'games')).filter(id => existsSync(join(source.dir, 'games', id, 'game.json'))).map(id => {
        const dir = join(source.dir, 'games', id), game = json(join(dir, 'game.json')), readme = read(join(dir, 'README.md')), found = json(join(source.dir, 'releases', `${id}.json`));
        const report = found?.version === game.version ? found : undefined;   // a report of an older version says nothing about this one
        const state = /\*\*State:\*\*\s*([\s\S]+?)\n\n/.exec(readme)?.[1];
        // What the README tells between the state and the list of links
        const about = state && readme.slice(readme.indexOf(state) + state.length).split(/^- \[/m)[0].trim();
        const regions = Object.entries(game.regions).map(([key, r]) => {
            const result = report?.regions[key]?.result;
            const test = r.unfinished ? 'unfinished' : result === 'pass' ? 'report' : /byte-exact/.test(state ?? '') ? 'readme' : 'unknown';
            return { key, name: regionName(key), ...r, test, map: readRegion(join(dir, 'regions', key)) };
        });
        return { ...game, id, dir, regions, report, state, about, pkg: json(join(dir, 'package.json')), docs: walk(join(dir, 'docs')).filter(f => f.endsWith('.md')) };
    }).sort((a, b) => a.title.localeCompare(b.title));
}

/** One column per bank of 64 KiB, from top to bottom, one row per 512 bytes
 * @param byBank puts each column in a <g> with its number in --i, so that styles can move it */
export function mapSvg({ size, cells }, label, { byBank } = {}) {
    const banks = size / BANK, rows = BANK / CELL, columns = Array.from({ length: byBank ? banks : 1 }, () => KINDS.map(() => ''));
    for (let bank = 0; bank < banks; bank++) for (let y = 0, paths = columns[byBank ? bank : 0]; y < rows;) {
        const k = cells[bank * rows + y]; let end = y + 1;
        while (end < rows && cells[bank * rows + end] === k) end++;
        paths[k] += `M${bank} ${y}h.94v${end - y}h-.94z`;
        y = end;
    }
    return `<svg class="map" viewBox="0 0 ${banks} ${rows}" preserveAspectRatio="none" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${columns.map((paths, bank) => { const drawn = paths.map((d, i) => d && `<path class="k-${KINDS[i][0]}" d="${d}"/>`).join(''); return byBank ? `<g style="--i:${bank}">${drawn}</g>` : drawn; }).join('')}</svg>`;
}
export const legend = `<ul class="legend">${[...KINDS.slice(1), KINDS[0]].map(([k, t]) => `<li><i class="k-${k}"></i>${t}</li>`).join('')}</ul>`;
