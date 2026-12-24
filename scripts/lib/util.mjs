import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const read = path => readFileSync(path, 'utf-8').replace(/\r\n/g, '\n');
export const json = path => existsSync(path) ? JSON.parse(read(path)) : undefined;
export const num = n => n.toLocaleString('en-US');
/** Every file below a folder, as paths with forward slashes relative to it */
export function walk(dir, base = dir) {
    if (!existsSync(dir)) return [];
    return readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(dir, e.name), base) : [relative(base, join(dir, e.name)).replaceAll('\\', '/')]).sort();
}
export const REGION = { us: 'USA', jp: 'Japan', eu: 'Europe' };
export const regionName = id => REGION[id] ?? id.toUpperCase();
export const external = (href, text) => `<a href="${esc(href)}">${text}</a>`;
export const table = (head, rows, caption = '') => `<div class="scroll"><table>${caption && `<caption>${caption}</caption>`}<thead><tr>${head.map(h => `<th scope="col"${h.startsWith('#') ? ' class="n"' : ''}>${h.replace(/^#/, '')}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${head[i].startsWith('#') ? ' class="n"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
