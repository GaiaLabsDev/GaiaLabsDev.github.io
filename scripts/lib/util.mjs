import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const read = path => readFileSync(path, 'utf-8').replace(/\r\n/g, '\n');
export const json = path => existsSync(path) ? JSON.parse(read(path)) : undefined;
/** A share in percent. Never 100% or 0% for what is only close to it */
export const share = (part, of) => { if (!of) return 'none'; const p = 100 * part / of; return part > 0 && p < .05 ? 'under 0.1%' : part < of && p >= 99.95 ? '99.9%' : `${p.toFixed(1)}%`; };
/** 2026-12-26 as Dec 26, 2026 */
export const day = date => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
export const num = n => n.toLocaleString('en-US');
/** Every file below a folder, as paths with forward slashes relative to it */
export function walk(dir, base = dir) {
    if (!existsSync(dir)) return [];
    return readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(dir, e.name), base) : [relative(base, join(dir, e.name)).replaceAll('\\', '/')]).sort();
}
/** Width and height of a PNG, from its header */
export const pngSize = data => [data.readUInt32BE(16), data.readUInt32BE(20)];
export const REGION = { us: 'USA', jp: 'Japan', eu: 'Europe' };
export const regionName = id => REGION[id] ?? id.toUpperCase();
/** The ROM explorer, with the map of this region named: it asks for that ROM. Without a region its start page */
export const exploreUrl = (g, r) => `${json(join(import.meta.dirname, '../../content/site.json')).links.explore}${r ? `#${g.id}/${r.key}` : ''}`;
export const external = (href, text) => `<a href="${esc(href)}">${text}</a>`;
export const table = (head, rows, caption = '') => `<div class="scroll"><table>${caption && `<caption>${caption}</caption>`}<thead><tr>${head.map(h => `<th scope="col"${h.startsWith('#') ? ' class="n"' : ''}>${h.replace(/^#/, '')}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${head[i].startsWith('#') ? ' class="n"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
