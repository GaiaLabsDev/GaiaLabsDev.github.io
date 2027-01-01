// Checks the built site: npm run check. Broken links between pages and reserved addresses fail; missing anchors are reported.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { withoutQuotes } from './lib/markdown.mjs';
import { OLD_GUIDES } from './lib/options.mjs';
import { json, pngSize, walk } from './lib/util.mjs';

const dist = join(import.meta.dirname, '../dist'), errors = [], anchors = new Set();
if (!existsSync(join(dist, 'index.html'))) { console.error('Run npm run build first'); process.exit(1); }
const pages = new Map(walk(dist).filter(f => f.endsWith('.html') && !f.startsWith('pagefind/')).map(f => ['/' + f.replace(/index\.html$/, ''), readFileSync(join(dist, f), 'utf-8')]));
const decode = s => s.replaceAll('&amp;', '&').replaceAll('&quot;', '"');
const ids = new Map([...pages].map(([url, html]) => {
    const list = [...html.matchAll(/\sid="([^"]*)"/g)].map(m => decode(m[1])), set = new Set(list);
    if (set.size !== list.length) errors.push(`${url}: the id "${list.find((id, i) => list.indexOf(id) !== i)}" is used twice`);
    return [url, set];
}));
const { url: home, hub } = json(join(import.meta.dirname, '../content/site.json'));
/** Folders of the site that other repositories of the organization serve */
const OTHERS = ['explore', 'ide', 'mapper', 'colour-math', 'spriter', 'gaia-games', 'gaia-kit', 'gaia-gallery'];
/** Tags for shared links: every page has each of them once, with a text, and the picture exists in the size it claims */
const SHARE = ['og:site_name', 'og:type', 'og:title', 'og:description', 'og:url', 'og:image', 'og:image:type', 'og:image:width', 'og:image:height', 'og:image:alt', 'twitter:card', 'twitter:site', 'theme-color', 'description'];
for (const [url, html] of pages) {
    const meta = [...html.matchAll(/<meta (?:name|property)="([^"]*)" content="([^"]*)">/g)], tags = Object.fromEntries(meta.map(m => [m[1], decode(m[2])]));
    for (const name of SHARE) if (meta.filter(m => m[1] === name).length !== 1 || !tags[name]) errors.push(`${url}: needs ${name} exactly once, with a text`);
    if (tags['og:url'] !== home + url) errors.push(`${url}: og:url is ${tags['og:url']}`);
    const file = tags['og:image']?.startsWith(home + '/') && join(dist, new URL(tags['og:image']).pathname);
    if (!file || !existsSync(file)) errors.push(`${url}: og:image is not a file of this site`);
    else if (pngSize(readFileSync(file)).join() !== '1200,630' || [tags['og:image:width'], tags['og:image:height']].join() !== '1200,630') errors.push(`${url}: the picture for shared links must be 1200 by 630`);
}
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
// The Markdown copies for agents (lib/plain.mjs): every docs page has one, their links are whole addresses that resolve, and no longer quote of a game is in them
const plain = walk(dist).filter(f => f.endsWith('.md') || f.endsWith('llms.txt'));
for (const [url, html] of pages) {
    const alternate = /<link rel="alternate" type="text\/markdown" href="([^"]*)">/.exec(html)?.[1];
    if (/class="fine" data-pagefind-ignore>Made from <a /.test(html) && alternate !== `${url}index.md`) errors.push(`${url}: a docs page needs its Markdown copy at ${url}index.md`);
    if (alternate && !existsSync(join(dist, alternate))) errors.push(`${url}: no Markdown copy at ${alternate}`);
}
for (const f of plain) {
    const text = readFileSync(join(dist, f), 'utf-8'), body = text.replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\1[^\n]*$/gm, '').replace(/(`+)[^\n]*?\1/g, '');
    for (const [, href] of body.matchAll(/\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/g)) {
        if (/(^|\/)(local|extracted)\//.test(href)) errors.push(`/${f}: a link into a folder that exists only on a user's computer: ${href}`);
        if (!href.startsWith(home + '/')) { if (!/^(#|[a-z][a-z\d+.-]*:)/i.test(href)) errors.push(`/${f}: links must be whole addresses, not ${href}`); continue; }
        const to = decodeURI(new URL(href).pathname);
        if (OTHERS.includes(to.split('/')[1])) continue;
        if (!pages.has(to) && !(existsSync(join(dist, to)) && !to.endsWith('/'))) errors.push(`/${f}: broken link ${href}`);
    }
    if (f.startsWith('games/') && f.endsWith('.md')) { const { count } = withoutQuotes(text); if (count) errors.push(`/${f}: ${count} longer quotes of a game`); }
    if (/^games\/[^/]+\/llms\.txt$/.test(f) && !text.includes(`${home}/${f.replace('llms.txt', 'notice/index.md')}`)) errors.push(`/${f}: must link the notice of its game`);
}
if (!plain.includes('llms.txt') || !existsSync(join(dist, 'agents/index.md'))) errors.push('/llms.txt and /agents/index.md must exist');
// The feeds of /news/: each names its own address and the WebSub hub, and no entry twice
const feeds = walk(join(dist, 'news')).filter(f => /(^|\/)feed\.(xml|json)$/.test(f));
if (feeds.length < 10) errors.push(`/news/: only ${feeds.length} feeds`);
for (const f of feeds) {
    const text = readFileSync(join(dist, 'news', f), 'utf-8'), self = `${home}/news/${f}`;
    const { own, hubs, items } = f.endsWith('.json') ? (feed => ({ own: feed.feed_url, hubs: feed.hubs?.map(h => h.url), items: feed.items.map(i => i.id) }))(JSON.parse(text))
        : { own: /<link rel="self"[^>]* href="([^"]*)"/.exec(text)?.[1], hubs: [/<link rel="hub" href="([^"]*)"/.exec(text)?.[1]], items: [...text.matchAll(/<entry>\n<id>([^<]*)</g)].map(m => m[1]) };
    if (own !== self || !hubs?.includes(hub)) errors.push(`/news/${f}: must name its address and the hub`);
    if (new Set(items).size !== items.length) errors.push(`/news/${f}: an entry is there twice`);
}
// Rules of the theme, so that the sites stay light: see theme/README.md
const css = f => readFileSync(join(import.meta.dirname, '..', f), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, ''), theme = readFileSync(join(dist, 'theme/theme.css'), 'utf-8'), parts = css('theme/parts.css');
for (const [f, most] of [['theme/base.css', 5], ['theme/parts.css', 14], ['static/hub.css', 9], ['static/address/page.css', 6]]) {
    const text = css(f), size = text.length / 1024;
    if (size > most) errors.push(`${f}: ${size.toFixed(1)} KB, the limit is ${most} KB`);
    for (const [colour] of text.matchAll(/#(?!0000?\b)[\da-f]{3,8}\b(?=[^{}]*\})|rgba?\(/gi)) errors.push(`${f}: the colour ${colour} belongs into theme/tokens.mjs`);
}
const known = new Set([...theme.matchAll(/\.(gl-[\w-]+)/g)].map(m => m[1])), used = new Set([...readFileSync(join(dist, 'theme/theme.js'), 'utf-8').matchAll(/gl-[\w-]+/g)].map(m => m[0]));
for (const [url, html] of pages) {
    if (url.startsWith('/style-guide')) continue;   // the first two guides have styles of their own
    for (const [, list] of html.matchAll(/<[a-z][^<>]*?\sclass="([^"]*)"/g)) for (const name of list.split(' ')) if (name.startsWith('gl-')) { used.add(name); if (!known.has(name)) errors.push(`${url}: the theme has no class ${name}`); }
    for (const [, style] of html.matchAll(/<[a-z][^<>]*?\sstyle="([^"]*)"/g)) if (!/^text-align:(left|right|center)$|^(--[\w-]+:[^;]+;?)*$/.test(style)) errors.push(`${url}: style="${style}" may only set a --variable, or text-align in a table`);
}
for (const name of new Set([...parts.matchAll(/\.(gl-[\w-]+)/g)].map(m => m[1]))) if (!used.has(name)) errors.push(`theme/parts.css: no page uses ${name}`);
// Other repositories of the organization are served at these addresses
for (const name of OTHERS) if (readdirSync(dist).includes(name)) errors.push(`/${name}/ belongs to another repository`);
// The old guides are for local builds only
if (!OLD_GUIDES) for (const f of [...walk(join(import.meta.dirname, '../static-guides')), 'style-guide', 'style-guide-2']) if (existsSync(join(dist, f))) errors.push(`/${f} belongs to the old style guides and must not be published`);
for (const f of walk(dist)) if (/\.(sfc|smc|bps|ips|srm|asm|bin|pal|bgm|sfx|wav|mid|sf2|spc)$/i.test(f)) errors.push(`${f}: this kind of file must not be here`);
if (anchors.size) console.warn(`${anchors.size} links to a heading that does not exist, from the sources:\n  ${[...anchors].slice(0, 15).join('\n  ')}${anchors.size > 15 ? '\n  ...' : ''}`);
if (errors.length) { console.error(`${errors.length} errors:\n  ${errors.slice(0, 60).join('\n  ')}`); process.exit(1); }
console.log(`${pages.size} pages are fine`);
