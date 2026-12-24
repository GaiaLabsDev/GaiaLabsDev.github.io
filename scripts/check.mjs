// Checks the built site: npm run check. Broken links between pages and reserved addresses fail; missing anchors are reported.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { walk } from './lib/util.mjs';

const dist = join(import.meta.dirname, '../dist'), errors = [], anchors = new Set();
if (!existsSync(join(dist, 'index.html'))) { console.error('Run npm run build first'); process.exit(1); }
const pages = new Map(walk(dist).filter(f => f.endsWith('.html') && !f.startsWith('pagefind/')).map(f => ['/' + f.replace(/index\.html$/, ''), readFileSync(join(dist, f), 'utf-8')]));
const decode = s => s.replaceAll('&amp;', '&').replaceAll('&quot;', '"');
const ids = new Map([...pages].map(([url, html]) => {
    const list = [...html.matchAll(/\sid="([^"]*)"/g)].map(m => decode(m[1])), set = new Set(list);
    if (set.size !== list.length) errors.push(`${url}: the id "${list.find((id, i) => list.indexOf(id) !== i)}" is used twice`);
    return [url, set];
}));
for (const [url, html] of pages) {
    if ((html.match(/<h1[\s>]/g) ?? []).length !== 1) errors.push(`${url}: needs exactly one h1`);
    for (const [, raw] of html.matchAll(/<(?:a|link|script|img)\b[^>]*?\s(?:href|src)="([^"]*)"/g)) {
        const href = decode(raw);
        if (/^[a-z]+:/i.test(href)) continue;
        const [path, hash] = href.split('#'), to = decodeURI(path.split('?')[0]) || url;
        if (!to.startsWith('/')) errors.push(`${url}: relative link ${href}`);
        else if (!pages.has(to) && !(existsSync(join(dist, to)) && !to.endsWith('/'))) errors.push(`${url}: broken link ${href}`);
        else if (hash && pages.has(to) && !ids.get(to).has(decodeURIComponent(hash))) anchors.add(`${url} -> ${href}`);
    }
}
// Other repositories of the organization are served at these addresses
for (const name of ['ide', 'mapper', 'spriter', 'gaia-games', 'gaia-kit', 'gaia-gallery']) if (readdirSync(dist).includes(name)) errors.push(`/${name}/ belongs to another repository`);
for (const f of walk(dist)) if (/\.(sfc|smc|bps|ips|srm|asm|bin|pal|bgm|sfx|wav|mid|sf2|spc)$/i.test(f)) errors.push(`${f}: this kind of file must not be here`);
if (anchors.size) console.warn(`${anchors.size} links to a heading that does not exist, from the sources:\n  ${[...anchors].slice(0, 15).join('\n  ')}${anchors.size > 15 ? '\n  ...' : ''}`);
if (errors.length) { console.error(`${errors.length} errors:\n  ${errors.slice(0, 60).join('\n  ')}`); process.exit(1); }
console.log(`${pages.size} pages are fine`);
