// Builds the site into dist/: npm run build
// The docs and game pages are made from `main` of gaia-games and gaia-kit (sources.mjs), the other pages from content/.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { address } from './lib/address.mjs';
import { listExports } from './lib/api.mjs';
import { outsideBar, siteHeader, THEMES } from './lib/components.mjs';
import { design } from './lib/design.mjs';
import { legend, mapSvg, readGames } from './lib/games.mjs';
import { chip, KIND, KINDS, mix, ORDER } from './lib/kinds.mjs';
import { cards, covers, game, icon, linkCard, stageOf, trend } from './lib/hub.mjs';
import { ladder, legend as ladderLegend, milestoneLabel, MILESTONES } from './lib/milestones.mjs';
import { createRenderer, withoutQuotes } from './lib/markdown.mjs';
import { folderOf, llms, plainDoc, put } from './lib/plain.mjs';
import { daysOf, readDev } from './lib/devlog.mjs';
import { atom, comingBox, devPage, isOut, jsonFeed, newsJson, newsList, newsPage, readNews } from './lib/news.mjs';
import { progressOf } from './lib/progress.mjs';
import { latestRelease, live, manifest, npmVersion } from './lib/remote.mjs';
import { OLD_GUIDES } from './lib/options.mjs';
import { styleGuide } from './lib/styleguide.mjs';
import { styleGuide2 } from './lib/styleguide2.mjs';
import { day, esc, exploreUrl, external, json, num, pngSize, read, share, table, walk } from './lib/util.mjs';
import { buildTheme } from '../theme/build.mjs';
import { box, button, choices, early, header as bar, picker, tag } from '../theme/parts.mjs';
import { FIXED } from '../theme/tokens.mjs';
import { fetchDev, fetchSources } from './sources.mjs';

const root = join(import.meta.dirname, '..'), dist = join(root, 'dist');
const site = json(join(root, 'content/site.json')), projects = json(join(root, 'content/projects.json'));
const sources = fetchSources(), games = readGames(sources.games), warnings = [];
const kitDir = join(sources.kit.dir, 'packages'), coreDocs = join(kitDir, 'core/docs');
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(join(root, 'static'), dist, { recursive: true });
if (OLD_GUIDES) cpSync(join(root, 'static-guides'), dist, { recursive: true });
buildTheme(join(dist, 'theme'), dist);

// ---- Which source file becomes which page ----
const pages = new Map(), docs = [];
/** @param nav section of the docs menu; pages without one are not in it */
function addDoc(file, url, options = {}) {
    if ([...pages.values()].includes(url)) throw new Error(`Two pages want ${url}`);
    pages.set(file, url);
    docs.push({ file, url, ...options });
}
const drop = path => path.replace(/(^|\/)(README|index)\.md$/i, '$1').replace(/\.md$/, '/').toLowerCase();

addDoc(join(sources.kit.dir, 'README.md'), '/docs/kit/', { nav: 'Kit', label: 'Overview' });
for (const f of walk(join(coreDocs, 'rom-mapping')).filter(f => f.endsWith('.md')).sort((a, b) => (b === 'README.md') - (a === 'README.md') || a.localeCompare(b)))
    addDoc(join(coreDocs, 'rom-mapping', f), `/docs/mapping/${drop(f).replace(/^\d+-/, '')}`, { nav: 'Map a ROM', label: f === 'README.md' ? 'Overview' : undefined });
addDoc(join(kitDir, 'core/README.md'), '/docs/kit/core/', { nav: 'Kit', label: '@gaialabs/core' });
addDoc(join(kitDir, 'analysis/README.md'), '/docs/kit/analysis/', { nav: 'Kit', label: '@gaialabs/analysis' });
addDoc(join(kitDir, 'analysis/AGENTS.md'), '/docs/kit/mapping-commands/', { nav: 'Kit', label: 'Mapping commands' });
for (const f of walk(coreDocs).filter(f => /^[^/]+\.md$/.test(f) && !site.skip.includes(f)))
    if (site.whitepapers.includes(f)) addDoc(join(coreDocs, f), `/docs/whitepapers/${drop(f)}`, { nav: 'Whitepapers' });
    else addDoc(join(coreDocs, f), `/docs/kit/${drop(f)}`, { nav: 'Kit' });
if (site.skip.includes('rom-mapping-guide.md')) pages.set(join(coreDocs, 'rom-mapping-guide.md'), '/docs/mapping/');
addDoc(join(sources.games.dir, 'README.md'), '/docs/games-repo/', { nav: 'Game folders', label: 'Working with gaia-games', title: 'Working with gaia-games' });
for (const g of games) {
    pages.set(join(g.dir, 'README.md'), `/games/${g.id}/`);
    for (const [f, name] of [['NOTICE.md', 'notice'], ['CHANGELOG.md', 'changelog']]) if (existsSync(join(g.dir, f))) addDoc(join(g.dir, f), `/games/${g.id}/${name}/`, { game: g, plain: true });
    for (const f of g.docs) addDoc(join(g.dir, 'docs', f), `/games/${g.id}/docs/${drop(f)}`, { game: g, path: f });
}

const render = createRenderer({ pages, sources, warn: text => warnings.push(text.replace(sources.games.dir, 'gaia-games').replace(sources.kit.dir, 'gaia-kit').replaceAll('\\', '/')) });
/** @param file of the text; without it the text is from this repository */
const inline = (text, file) => render(text, file ?? root, { own: !file }).html;

// ---- Page frame ----
const written = [];
const NAV = [['/games/', 'Games'], ['/docs/', 'Docs'], ['/projects/', 'Projects'], ['/about/', 'About'], ['/support/', 'Support'], ['/search/', 'Search']];
const FOOT = [['/news/', 'What’s new'], ['/docs/getting-started/', 'Getting started'], ['/agents/', 'For AI agents'], ['/contribute/', 'Contribute'], ['/licenses/', 'Licenses and credits'], ...site.social.map(([t, h]) => [h, t])];
// The feeds of /news/, named in the head of every page so that feed readers find them
const NEWS_TITLE = `${site.name}: what’s new`, FEEDS = [['/news/feed.xml', 'Atom', 'application/atom+xml'], ['/news/feed.json', 'JSON Feed', 'application/feed+json']];
const links = list => list.map(([href, text]) => `<li><a href="${href}">${text}</a></li>`).join('');
/** The picture of shared links, drawn by link-preview.mjs. Its address changes with its content, because Discord and others keep a picture for as long as the address stays */
const picture = readFileSync(join(root, 'static/link-preview.png')), [wide, high] = pngSize(picture);
const pictureUrl = `${site.url}/link-preview.png?v=${createHash('sha256').update(picture).digest('hex').slice(0, 8)}`;
/** What a shared link shows. X reads the title, text and picture from the og: tags. theme-color is the edge of the card in Discord, and the browser bar on phones */
const shareTags = (url, title, description) => [
    ['og:site_name', site.name], ['og:type', 'website'], ['og:title', title], ['og:description', description], ['og:url', site.url + url],
    ['og:image', pictureUrl], ['og:image:type', 'image/png'], ['og:image:width', wide], ['og:image:height', high], ['og:image:alt', site.pictureAlt],
].map(([name, text]) => `<meta property="${name}" content="${esc(text)}">`).join('') + `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:site" content="${site.xName}"><meta name="theme-color" content="${FIXED.navy}">`;
/** @param section filter of the search; undefined keeps the page out of it
 * @param old the frame of the first two style guides, with site.css; the options after it are only for that
 * @param theme key of THEMES, @param menu key of MENUS (both in components.mjs), @param current menu item to mark, if the address does not tell
 * @param feeds more feeds to name in the head: [address, format, type, title] @param styles more style sheets @param markdown address of a Markdown copy of the page, for agents */
function page(url, { title, description = site.description, body, section, scripts = '', index = true, markdown, old, theme, menu, header, attrs = '', feeds = [], styles = [], current = NAV.find(([href]) => url.startsWith(href))?.[0] }) {
    const full = url === '/' ? `${site.name}: take a SNES game apart, put it back together` : `${title} | ${site.name}`;
    const file = url.endsWith('/') ? join(dist, url, 'index.html') : join(dist, url);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `<!doctype html>
<html lang="en"${theme ? ` data-theme="${theme}"` : ''}${attrs}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(description)}">
${index ? `<link rel="canonical" href="${site.url}${url}">` : '<meta name="robots" content="noindex">'}
${shareTags(url, full, description)}
<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/theme/icon.svg" type="image/svg+xml"><link rel="icon" href="/favicon-32x32.png" type="image/png" sizes="32x32"><link rel="icon" href="/favicon-16x16.png" type="image/png" sizes="16x16"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
${old ? `<link rel="preload" href="/fonts/GaiaLabsCutMonoShadow-Regular.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css">` : `<script>${early}</script>
<link rel="preload" href="/theme/fonts/GaiaLabsCutMono-BoldWide.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/theme/theme.css"><link rel="stylesheet" href="/hub.css">`}${[...FEEDS, ...feeds].map(([href, , type, of = NEWS_TITLE]) => `<link rel="alternate" type="${type}" title="${esc(of)}" href="${href}">`).join('')}${markdown ? `<link rel="alternate" type="text/markdown" href="${markdown}">` : ''}${styles.map(href => `<link rel="stylesheet" href="${href}">`).join('')}
<script src="/site.js" type="module"></script>${old ? '' : '<script src="/theme/theme.js" type="module"></script>'}${scripts}
</head>
<body>
<a class="${old ? 'skip' : 'gl-skip'}" href="#main">Skip to content</a>
${old ? header ?? siteHeader(NAV, { url, current, menu, logoOn: THEMES[theme]?.logoOn }) : bar(NAV, { url, current })}
<main id="main" tabindex="-1"${section ? ' data-pagefind-body' : ''}>${section ? `<span hidden data-pagefind-filter="section" data-pagefind-meta="section">${esc(section)}</span>` : ''}
${body}
</main>
<footer>${old ? '<div class="wrap">' : ''}<nav aria-label="More"><ul>${menu === 'bar' ? links(outsideBar(NAV)).replaceAll('<li>', '<li class="outside">') : ''}${links(FOOT)}</ul></nav>
<p>GaiaLabs is a fan project. It is not affiliated with the rights holders of any game, and provides no ROMs: you need your own copy.</p>${old ? '</div>' : picker}</footer>
</body>
</html>
`);
    written.push({ url, index });
}
/** A person or source that a game credits. In game.json only the name is required */
const credit = (c, colon, notice) => (c.url ? external(c.url, esc(c.name)) : esc(c.name)) + (c.role ? colon + esc(c.role.replace('see NOTICE.md', notice)) : '');
const crumbs = list => `<nav class="crumb" data-pagefind-ignore aria-label="Breadcrumb">${list.map(([href, text]) => `<a href="${href}">${esc(text)}</a>`).join(' / ')}</nav>`;
const summaryOf = html => /<p>([\s\S]*?)<\/p>/.exec(html)?.[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&').trim().slice(0, 200);
const searchForm = section => `<form class="find" role="search" action="/search/"><label>Search the docs<input type="search" name="q"></label>${section ? `<input type="hidden" name="section" value="${esc(section)}">` : ''}${button('Search', 'paper small')}</form>`;

// ---- Read all docs first: menus need every title ----
for (const doc of docs) {
    let text = read(doc.file), left = 0;
    if (doc.game) ({ text, count: left } = withoutQuotes(text));
    const source = Object.values(sources).find(s => doc.file.startsWith(s.dir));
    doc.sourcePath = doc.file.slice(source.dir.length + 1).replaceAll('\\', '/');
    doc.sourceUrl = `${source.url}/blob/main/${doc.sourcePath}`;
    doc.repo = source.repo.split('/')[1];
    const out = render(text, doc.file, { source: doc.sourceUrl });
    // text: what the Markdown copy for agents is made from, without the quotes like the HTML (lib/plain.mjs)
    Object.assign(doc, out, { text, left, title: doc.title ?? out.title ?? basename(doc.file, '.md') });
    doc.title = doc.title.replace(/^\d\d /, '');
    doc.label ??= doc.title;
}

// ---- Documentation ----
const extra = [
    { url: '/docs/getting-started/', nav: 'Start', label: 'Getting started' },
    { url: '/docs/kit/core-api/', nav: 'Kit', label: 'Exports of @gaialabs/core' },
    { url: '/docs/kit/analysis-api/', nav: 'Kit', label: 'Exports of @gaialabs/analysis' },
    { url: '/docs/format/', nav: 'Game folders', label: 'Files of a game folder' },
    { url: '/docs/whitepapers/', nav: 'Whitepapers', label: 'Overview' },
];
const menuOf = nav => [...extra.filter(d => d.nav === nav && nav !== 'Kit'), ...docs.filter(d => d.nav === nav), ...extra.filter(d => d.nav === nav && nav === 'Kit')];
const item = (d, url) => `<li><a href="${d.url}"${d.url === url ? ' aria-current="page"' : ''}>${esc(d.label)}</a></li>`;
const docsMenu = url => `<details class="docnav" open><summary>Documentation menu</summary>${searchForm('Docs')}<nav class="gl-list" aria-label="Documentation">${['Start', 'Map a ROM', 'Kit', 'Game folders', 'Whitepapers'].map(nav => `<h2>${nav}</h2><ul>${menuOf(nav).map(d => item(d, url)).join('')}</ul>`).join('')}<h2>Games</h2><ul>${games.map(g => item({ url: g.docs.length ? `/games/${g.id}/docs/` : `/games/${g.id}/`, label: g.title }, url)).join('')}</ul></nav></details>`;
/** A region with a report has a page about it, once its mapping started */
const hasProgress = r => r.metrics.report && r.metrics.stage !== 'setup', progressUrl = (g, r) => `/games/${g.id}/progress/${r.key}/`;
/** The docs of a game, with folders that open where you are */
function gameMenu(g, url) {
    const own = docs.filter(d => d.game === g && d.path), isIndex = d => /(^|\/)(README|index)\.md$/i.test(d.path);
    const level = prefix => {
        const here = own.filter(d => d.path.startsWith(prefix)), direct = here.filter(d => !d.path.slice(prefix.length).includes('/'));
        const folders = [...new Set(here.map(d => d.path.slice(prefix.length)).filter(p => p.includes('/')).map(p => p.split('/')[0]))];
        return `<ul>${direct.sort((a, b) => isIndex(b) - isIndex(a)).map(d => item(isIndex(d) ? { ...d, label: 'Overview' } : d, url)).join('')}${folders.map(f => `<li><details${url.startsWith(`/games/${g.id}/docs/${prefix}${f}/`.toLowerCase()) ? ' open' : ''}><summary>${esc(f.replaceAll('-', ' ').replaceAll('_', ' '))}</summary>${level(`${prefix}${f}/`)}</details></li>`).join('')}</ul>`;
    };
    return `<details class="docnav" open><summary>${esc(g.title)} docs menu</summary>${searchForm('Game docs')}<nav class="gl-list" aria-label="${esc(g.title)} documentation"><ul>${item({ url: `/games/${g.id}/`, label: 'About the map' }, url)}${g.regions.map(r => item({ url: `/games/${g.id}/map/${r.key}/`, label: `ROM contents, ${r.name}` }, url) + (hasProgress(r) ? item({ url: progressUrl(g, r), label: `Progress, ${r.name}` }, url) : '')).join('')}</ul>${own.length ? `<h2>Docs</h2>${level('')}` : ''}</nav></details>`;
}
const toc = headings => { const h = headings.filter(h => h.level === 2 && h.title); return h.length > 3 ? `<details class="toc" data-pagefind-ignore><summary>On this page</summary><ul>${h.map(x => `<li><a href="#${encodeURIComponent(x.id)}">${esc(x.title)}</a></li>`).join('')}</ul></details>` : ''; };
function docPage(url, { title, menu, trail, from = '', headings = [], html, section, description, markdown }) {
    page(url, { title, section, markdown, description: description ?? summaryOf(html), body: `<div class="wrap docs"><div data-pagefind-ignore>${menu}</div><article>${crumbs(trail)}<h1>${esc(title)}</h1>${from}${toc(headings)}${html}</article></div>` });
}
for (const d of docs) {
    const g = d.game;
    docPage(d.url, {
        ...d, title: d.title, menu: g ? gameMenu(g, d.url) : docsMenu(d.url), section: g ? 'Game docs' : 'Docs',
        trail: g ? [['/games/', 'Games'], [`/games/${g.id}/`, g.title]] : [['/docs/', 'Docs']], markdown: `${d.url}index.md`,
        from: `<p class="fine" data-pagefind-ignore>Made from <a href="${d.sourceUrl}">${esc(d.sourcePath)}</a> in ${d.repo}.${d.left ? ` ${d.left === 1 ? 'One longer quote of the game or a guide is' : `${d.left} longer quotes of the game or a guide are`} left out here.` : ''}${g && d.path ? ' Files under <code>extracted/</code> exist only on your computer, after you extract your own ROM.' : ''} <a href="${d.url}index.md">Read as Markdown</a>.</p>`,
    });
}
for (const g of games.filter(g => g.docs.length && !pages.has(join(g.dir, 'docs/README.md')) && !pages.has(join(g.dir, 'docs/index.md'))))
    docPage(`/games/${g.id}/docs/`, { title: `${g.title} documentation`, menu: gameMenu(g, `/games/${g.id}/docs/`), section: 'Game docs', trail: [['/games/', 'Games'], [`/games/${g.id}/`, g.title]], description: `Documentation of the ${g.title} ROM.`, html: `<ul>${docs.filter(d => d.game === g && d.path).map(d => `<li><a href="${d.url}">${esc(d.title)}</a></li>`).join('')}</ul>` });

const fill = {
    social: `<ul>${links(site.social.map(([t, h]) => [h, t]))}<li>Email: <a href="mailto:${site.links.email}">${site.links.email}</a></li></ul>`,
    funding: `<ul>${links(site.funding.map(([t, h]) => [h, t]))}</ul>`,
    notices: `<ul>${links(games.map(g => [`/games/${g.id}/notice/`, esc(g.title)]))}</ul>`,
    credits: `<ul>${games.flatMap(g => g.credits.map(c => `<li>${esc(g.title)}: ${credit(c, ', ', 'see the notice of the game')}</li>`)).join('')}</ul>`,
    projectCredits: projects.filter(p => p.credits?.length).map(p => `<p><a href="/projects/${p.id}/">${esc(p.title)}</a>:</p><ul>${p.credits.map(c => `<li>${esc(c)}</li>`).join('')}</ul>`).join(''),
};
const content = name => { const out = render(read(join(root, `content/${name}.md`)), root, { own: true }); return { ...out, html: out.html.replace(/<p>\{\{(\w+)\}\}<\/p>/g, (_, key) => fill[key]) }; };
docPage('/docs/getting-started/', { ...content('getting-started'), menu: docsMenu('/docs/getting-started/'), section: 'Docs', trail: [['/docs/', 'Docs']] });
for (const name of ['about', 'contribute', 'licenses', 'support']) { const c = content(name); page(`/${name}/`, { title: c.title, description: summaryOf(c.html), section: 'About', body: `<article class="wrap page"><h1>${esc(c.title)}</h1>${c.html}</article>` }); }

for (const [name, entry] of [['core', 'core/src/index.ts'], ['analysis', 'analysis/src/index.ts']]) {
    const files = listExports(join(kitDir, entry), join(kitDir, name)), url = `/docs/kit/${name}-api/`, total = files.reduce((n, f) => n + f.items.length, 0);
    if (!total) throw new Error(`No exports found in ${entry}`);
    docPage(url, {
        title: `Exports of @gaialabs/${name}`, menu: docsMenu(url), section: 'Docs', trail: [['/docs/', 'Docs'], ['/docs/kit/', 'Kit']], headings: [],
        html: `<p>${num(total)} names, read from the source code at <code>main</code>. The description is the first sentence of the comment in the code, where there is one.</p>` + files.map(f => `<h2>${esc(f.path)}</h2>${table(f.items.some(i => i.note) ? ['Name', 'Kind', 'Description'] : ['Name', 'Kind'], f.items.map(i => [`<a href="${sources.kit.url}/blob/main/packages/${name}/${f.path}#L${i.line}"><code>${esc(i.name)}</code></a>`, i.kind, ...(f.items.some(i => i.note) ? [esc(i.note)] : [])]))}`).join(''),
    });
}

const readmeSection = (file, heading) => { const text = read(file), at = text.indexOf(`\n## ${heading}\n`); if (at < 0) return; const end = text.indexOf('\n## ', at + 5); return text.slice(at + heading.length + 5, end < 0 ? undefined : end); };
{
    const readme = join(sources.games.dir, 'README.md'), intro = readmeSection(readme, 'A game folder');
    if (!intro) warnings.push('gaia-games/README.md: no section "A game folder" for /docs/format/');
    const schemas = walk(join(sources.games.dir, 'schema/v1')).map(f => ({ f, ...json(join(sources.games.dir, 'schema/v1', f)) }));
    const typeOf = p => p.type ?? (p.enum ? 'one of ' + p.enum.join(', ') : p.const !== undefined ? JSON.stringify(p.const) : p.$ref ? p.$ref.split('/').pop() : '');
    docPage('/docs/format/', {
        title: 'Files of a game folder', menu: docsMenu('/docs/format/'), section: 'Docs', trail: [['/docs/', 'Docs']],
        html: `<p class="fine" data-pagefind-ignore>Made from the README and the schemas in <a href="${sources.games.url}/tree/main/schema/v1">gaia-games</a>. See also <a href="/docs/mapping/game-folders/">how the kit loads a game folder</a>.</p>${render(intro ?? '', readme).html}<h2 id="all-files">Files</h2>${schemas.map(s => `<h3 id="${s.f.split('.')[0].toLowerCase()}">${esc(s.title)}</h3><p>${esc(s.description ?? '')} <a href="${sources.games.url}/blob/main/schema/v1/${s.f}">Schema<span class="fine"> (${esc(s.f)})</span></a></p>${s.properties ? table(['Property', 'Type', 'Description'], Object.entries(s.properties).filter(([k]) => !k.startsWith('$')).map(([k, p]) => [`<code>${esc(k)}</code>${s.required?.includes(k) ? ' (required)' : ''}`, esc([typeOf(p)].flat().join(' or ')), esc(p.description ?? '')])) : ''}`).join('')}`,
    });
}
docPage('/docs/whitepapers/', {
    title: 'Whitepapers and engine docs', menu: docsMenu('/docs/whitepapers/'), section: 'Docs', trail: [['/docs/', 'Docs']],
    html: `<p>Long reads about how the games work inside.</p><h2 id="papers">Papers</h2><ul>${docs.filter(d => d.nav === 'Whitepapers').map(d => `<li><a href="${d.url}">${esc(d.title)}</a></li>`).join('')}</ul><h2 id="engines">Engines, game by game</h2><p>What the mapping of each game found out: code, scripts, memory, sound.</p>${table(['Game', '#Pages'], games.map(g => [g.docs.length ? `<a href="/games/${g.id}/docs/">${esc(g.title)}</a>` : esc(g.title), num(g.docs.length)]))}`,
});
page('/docs/', {
    title: 'Documentation', section: 'Docs', description: 'Guides for extracting, changing and mapping SNES games with GaiaLabs, the reference of the kit, and the engine docs of each game.',
    body: `<div class="wrap page"><h1>Documentation</h1>${searchForm('')}${cards([
    ['/docs/getting-started/', 'Getting started', 'Play a retranslation, or take a game apart on your computer.'],
    ['/docs/mapping/', 'ROM mapping guide', 'From an unknown ROM to a complete map that rebuilds byte for byte.'],
    ['/docs/kit/', 'Kit and packages', 'What <code>@gaialabs/core</code> and <code>@gaialabs/analysis</code> do, and what they export.'],
    ['/docs/kit/patch-development/', 'Patch development', 'Write assembly that changes a game.'],
    ['/docs/format/', 'Files of a game folder', 'How a game is stored as data. The format is still a draft.'],
    ['/docs/whitepapers/', 'Whitepapers and engine docs', 'How the games work inside, one by one.'],
].map(c => linkCard(...c, { level: 2 })))}</div>`,
});

// ---- What's new: releases, the weekly progress of the maps, and the days of dev (lib/news.mjs, progress.mjs, devlog.mjs) ----
// Before the games and the home page, which show the newest entries
/** One changelog line as HTML, without the paragraph around it */
const line = (text, file) => inline(text, file).trim().replace(/^<p>([\s\S]*)<\/p>$/, '$1');
const unchecked = [], dev = readDev(await fetchDev(sources, text => warnings.push(text)), sources);
const { entries: news, coming, tools } = await readNews({
    site, sources, games, projects, dev, docPage: url => [...pages.values()].includes(url) ? url : undefined, warn: (text, pkg) => { warnings.push(text); if (pkg) unchecked.push(pkg); },
    more: progressOf(games, { progressUrl: (g, r) => hasProgress(r) ? progressUrl(g, r) : undefined }),
});
/** Writes the Atom and the JSON feed of some entries into a folder, and returns their addresses for feedLinks */
const FORMATS = [['feed.xml', 'Atom', 'application/atom+xml'], ['feed.json', 'JSON Feed', 'application/feed+json']], feedsAt = folder => FORMATS.map(([file, name, type]) => [`${folder}${file}`, name, type]);
function writeFeeds(folder, entries, options) {
    const all = { site, inline: line, page: '/news/', hub: site.hub, ...options }, feeds = feedsAt(folder);
    mkdirSync(join(dist, folder), { recursive: true });
    writeFileSync(join(dist, feeds[0][0]), atom(entries, { ...all, self: feeds[0][0] }));
    writeFileSync(join(dist, feeds[1][0]), jsonFeed(entries, { ...all, self: feeds[1][0] }));
    return feeds;
}
writeFeeds('/news/', news, { title: NEWS_TITLE });
const partFeeds = [
    ['The kit', '/news/kit/', e => e.kind === 'kit', 'Releases of the GaiaLabs kit'], ['The tools', '/news/tools/', e => e.kind === 'tool', 'Releases of the GaiaLabs tools that run in the browser'],
    ['All games', '/news/games/', e => e.kind === 'game', 'Releases and weekly progress of the GaiaLabs game maps'],
    ...games.map(g => [g.title, `/news/games/${g.id}/`, e => e.kind === 'game' && e.tags[1] === g.id, `Releases and weekly progress of the map of ${g.title}`]),
].map(([name, folder, of, about]) => { const own = news.filter(of); return [name + (own.some(isOut) ? '' : ' (nothing yet)'), writeFeeds(folder, own, { title: `${NEWS_TITLE}: ${name.replace(/^(The|All) /, m => m.toLowerCase())}`, id: folder.slice(1, -1), about })]; });
const newsScript = '\n<script src="/news.js" type="module"></script>';
page('/news/', { title: 'What’s new', section: 'About', scripts: newsScript, description: `Releases of the ${site.name} kit, game maps and tools, newest first, with Atom and JSON feeds.`, body: newsPage(news, { inline: line, feeds: FEEDS, others: partFeeds, unchecked, coming: comingBox(coming, { inline: line, box }) }) });
writeFileSync(join(dist, 'news/news.json'), newsJson(news, sources, { tools }));
{
    // What a day showed when it was over stays: days.json of the live site has it, and the commit of dev up to which it was counted
    const before = await live(site.url, '/news/dev/days.json'), closed = {}, days = [], url = '/news/dev/', title = `${site.name}: development`, about = 'What reached dev of gaia-games and gaia-kit, day by day';
    for (const [key, { repo }] of Object.entries(sources)) {
        const old = { closed: before?.closed?.[repo], entries: (before?.entries ?? []).filter(e => e.name === repo.split('/')[1]) };
        const now = dev[key] ? daysOf(dev[key], { before: old, nameOf: id => key === 'kit' ? `@gaialabs/${id}` : games.find(g => g.id === id)?.title ?? id }) : old;
        closed[repo] = now.closed;
        days.push(...now.entries);
    }
    days.sort((a, b) => b.shippedAt.localeCompare(a.shippedAt) || a.id.localeCompare(b.id));
    const feeds = writeFeeds(url, days, { page: url, title, id: 'news/dev', about });
    page(url, { title: 'Development, day by day', section: 'About', scripts: newsScript, feeds: feeds.map(f => [...f, title]), description: `${about}: commits, change notes and merged branches.`, body: devPage(days, { inline: line, feeds, crumbs: crumbs([['/news/', 'What’s new']]) }) });
    writeFileSync(join(dist, 'news/dev/days.json'), JSON.stringify({ format: 1, built: new Date().toISOString(), closed, entries: days.map(({ file, ...e }) => e) }, null, 2) + '\n');
    console.log(`What's new: ${news.filter(e => e.state === 'shipped').length} shipped, ${coming.waiting.length} waiting, ${coming.notes.reduce((n, s) => n + s.lines.length, 0)} notes for the next versions, ${news.filter(e => e.state === 'listed').length} of weekly progress, ${days.length} days of dev`);
}

// ---- Games ----
// The games were published as @gaialabs/<game>-baserom before 2026-12-29 (lib/news.mjs); their page names that package while npm has it
const npm = Object.fromEntries(await Promise.all([...games.flatMap(g => [g.pkg.name, `${g.pkg.name}-baserom`]), '@gaialabs/core', '@gaialabs/analysis'].map(async n => [n, await npmVersion(n)])));
const exact = 'Byte-exact means that the map rebuilds the original ROM without a single changed byte.';
const measures = `<ul><li><b>Mapped:</b> the share of the ROM with a type that says what it is.</li><li><b>Accuracy:</b> the share of that which something else supports, such as code that leads there.</li><li><b>Named:</b> the share of labels with a name of their own.</li><li><b>Documented:</b> the share of what is mapped whose routine, table or file has a name, a note of some length and, in code, comments. It measures how much is explained, not whether the explanations are right.</li></ul>`;
const started = games.flatMap(g => g.regions.filter(r => r.metrics.stage !== 'setup').map(r => ({ g, r })));
const says = text => `<div class="says">${text}</div>`;
/** What each region of a game holds, kind by kind */
function holds(g) {
    const list = g.regions.filter(r => r.metrics.stage !== 'setup'), all = list.length ? list : g.regions.slice(0, 1), kinds = ORDER.filter(k => all.some(r => r.map.totals[k]));
    return `${all.map(r => `<p><strong>${r.name}</strong></p>${mix(r.map, r.title)}`).join('')}
${table(['Kind', ...all.flatMap(r => [`#${r.name}, bytes`, '#Share']), 'What it is'], kinds.map(k => [chip(k), ...all.flatMap(r => [num(r.map.totals[k]), r.map.totals[k] ? share(r.map.totals[k], r.map.size) : '']), says(KINDS[k].what)]), `What ${esc(g.title)} holds, counted from the map`)}
${all.map(r => { const files = r.map.kinds.reduce((n, k) => n + k.files, 0), bytes = r.map.files.flatMap(x => x.items).filter(f => f.kind !== KIND.filler && f.kind !== KIND.mixed).reduce((n, f) => n + f.size, 0), packed = r.map.kinds.reduce((n, k) => n + k.packed, 0); return files ? `<p>${r.name}: ${packed ? `${share(packed, bytes)} of the bytes in asset files are packed, and unfold to more when the game runs` : 'no asset file is packed'}. ${r.map.totals[KIND.filler] ? `${num(r.map.totals[KIND.filler])} bytes are filler, which a patch can use.` : `No checked filler is marked yet${r.map.totals[KIND.mixed] ? `, but ${num(r.map.totals[KIND.mixed])} bytes look like it` : ''}.`}</p>` : ''; }).join('')}`;
}
const mib = n => `${n / 1048576} MiB`, hex = n => n.toString(16).toUpperCase().padStart(6, '0');
page('/games/', { title: 'Games', section: 'Games', description: `Maps of ${games.length} SNES games: ${games.map(g => g.title).join(', ')}.`, body: `<div class="wrap page"><h1>Games</h1><p class="lead">Every cover is the game’s own map: one column for each 64 KiB of the ROM, coloured by what is stored there. The more colour, the more is mapped, and the stronger the colour, the more of it is supported by something else. ${exact} It says that nothing was lost, not that the map is right. So each region also has four numbers.</p>${measures}${legend(...games.map(g => g.regions[0].map))}<p class="gl-actions">${button('What a game ROM is made of', 'quiet', '/games/contents/')}</p>${games.map(g => game(g, { text: `<p>${mib(g.regions[0].map.size)}, ${num(g.regions[0].map.labels)} named labels${g.docs.length ? ` and ${num(g.docs.length)} ${g.docs.length === 1 ? 'page' : 'pages'} of notes` : ''}.</p>` })).join('')}${box('Note', '<p>No ROMs are provided. The games belong to their rights holders, and GaiaLabs is not affiliated with them.</p>')}</div>` });

{
    const listed = games.flatMap(g => g.regions.filter(r => r.metrics.milestone).map(r => ({ g, r, m: r.metrics.milestone })));
    page('/games/milestones/', {
        title: 'Milestones of a map', section: 'Games', description: 'The steps of mapping a SNES ROM, from setting it up to a finished map, and where each game stands.',
        body: `<div class="wrap page">${crumbs([['/games/', 'Games']])}<h1>Milestones of a map</h1><p class="lead">Mapping a ROM goes step by step. Each step ends with a check that the tools measure, so the milestone of a map is what its numbers show, not what anyone says about it.</p>
${ladderLegend()}
<h2 id="games">Where the games stand</h2>${listed.length ? table(['ROM', 'Milestone', 'Next', 'Since', 'The steps'], listed.map(({ g, r, m }) => [`<a href="/games/${g.id}/#regions">${esc(r.title)}</a>`, esc(milestoneLabel(m)), m.next ? esc(`${m.next} ${MILESTONES[m.next][0]}`) : '', m.since ? day(m.since) : '', ladder(m)])) : '<p>No map is measured with milestones yet. They appear here with the next measurement of each game.</p>'}
${listed.length < games.reduce((n, g) => n + g.regions.length, 0) ? '<p class="fine">A map that is not listed has not been measured since the milestones were added.</p>' : ''}</div>`,
    });
}

{
    const url = '/games/contents/', bars = started.filter(({ r }) => r.map.mapped > r.map.size / 2);
    const range = k => { const list = bars.map(({ g, r }) => [100 * r.map.totals[k] / r.map.size, g, r]).filter(([n]) => n).sort((a, b) => b[0] - a[0]); return list.length ? `${share(list[0][2].map.totals[k], list[0][2].map.size)}, <a href="/games/${list[0][1].id}/">${esc(list[0][2].title)}</a>` : ''; };
    const sum = k => bars.reduce((n, { r }) => n + r.map.totals[k], 0), size = bars.reduce((n, { r }) => n + r.map.size, 0);
    page(url, {
        title: 'What a game ROM is made of', section: 'Games', description: 'Every kind of data in the ROM of a SNES game: what it is, why it is there, and how much of it each game has.',
        body: `<div class="wrap page">${crumbs([['/games/', 'Games']])}<h1>What a game ROM is made of</h1><p class="lead">A cartridge has no folders and no file names. It is one long row of bytes, and only the code of the game knows where each thing begins. A map finds that out again. These are the kinds of things in it.</p>
<h2 id="games">Game by game</h2><p>Each bar is a whole ROM. Point at a part to see what it is. Here are the maps that cover more than half of their ROM; the numbers are on the page of each game.</p>${bars.map(({ g, r }) => `<p><a href="/games/${g.id}/">${esc(r.title)}</a>, ${mib(r.map.size)}</p>${mix(r.map, r.title)}`).join('')}${legend(...bars.map(({ r }) => r.map))}
<h2 id="kinds">Kind by kind</h2><p>The type is the one that <a href="/docs/mapping/files-graphics-audio/#types">the kit has built in</a> for files. Kinds without one are parts of assembly files, where each game names its own types. The average is that of all bytes in the bars above.</p>
${table(['Kind', 'What it is', 'Why it is there', 'Type', '#Average', 'Most of it'], ORDER.map(k => [chip(k), says(KINDS[k].what), says(KINDS[k].why), (KINDS[k].of ?? []).map(t => `<code>${t}</code>`).join(', '), sum(k) ? share(sum(k), size) : '', range(k)]))}
<h2 id="why">Why it looks like this</h2><ul><li><b>Pictures take the most room,</b> even packed. The code that shows them is small beside them.</li><li><b>Much is stored in layers.</b> A room is tiles, a tile set, a tile map and a palette. Each layer is used many times, which saves far more than packing alone.</li><li><b>Banks shape everything.</b> The processor sees the ROM in pieces of 64 KiB, or half of that. What does not fit goes to another bank, and leaves filler behind.</li><li><b>Not understood is not the same as unused.</b> The game may need those bytes at some moment that nobody has looked at yet.</li></ul></div>`,
    });
}

const COUNTRY = ['Japan', 'North America', 'Europe', 'Scandinavia', 'Finland', 'Denmark', 'France', 'Netherlands', 'Spain', 'Germany', 'Italy', 'China', 'Indonesia', 'South Korea', 'Common', 'Canada', 'Brazil', 'Australia'];
/** What the header of a ROM says, as game.json and config.json have it */
function headerTable({ title, config: c, rom, map }) {
    const vectors = Object.entries(c).filter(([k, v]) => /^(native|emulation)/.test(k) && v).map(([k, v]) => `${k.replace(/([A-Z])/g, ' $1').toLowerCase()} <code>${esc(typeof v === 'number' ? `$${v.toString(16).toUpperCase().padStart(4, '0')}` : v)}</code>`);
    return table(['Header', 'Value'], [
        ['Title', `<code>${esc(c.gameTitle)}</code>`], ['Layout', `${esc(c.memoryMode)}ROM, ${c.cpuMode === 'Fast' ? 'fast' : 'slow'}`], ['Size', mib(rom?.size ?? map.size)], ['Memory on the cartridge', c.ramSize ? `${2 ** c.ramSize} KiB` : 'None'], ['Chipset', num(c.chipset)],
        ['Country', COUNTRY[c.countryCode] ?? num(c.countryCode)], ['Maker', esc(c.developerId === 51 && c.makerCode ? c.makerCode : num(c.developerId))], ...(c.gameCode ? [['Game code', `<code>${esc(c.gameCode)}</code>`]] : []), ['Version', `1.${c.gameVersion}`], ...(vectors.length ? [['Vectors', vectors.join(', ')]] : []),
    ], `Header of ${esc(title)}`);
}

/** How far a region is, group by group, and the places to work on */
function progressPage(g, r) {
    const url = progressUrl(g, r), { report: m, stale } = r.metrics, v = m.verified, d = m.documented, of = (a, b) => b ? `${num(a)} of ${num(b)}` : 'none', MOST = 40;
    const list = (id, title, lead, items, head, row, total = items.length) => items.length ? `<h2 id="${id}">${title} (${num(total)})</h2><p>${lead}</p>${table(head, items.slice(0, MOST).map(row))}${total > MOST ? `<p>${num(total - MOST)} more: <code>npm run metrics ${g.id} ${r.key}</code> in gaia-games.</p>` : ''}` : '';
    const place = f => [`<code>${esc(f.name)}</code>`, hex(f.at), num(f.bytes)], groups = Object.entries(m.groups).sort(([, a], [, b]) => b.unnamedRefs - a.unnamedRefs || b.bytes - a.bytes);
    docPage(url, {
        title: `${r.title}: progress of the map`, menu: gameMenu(g, url), section: 'Games', trail: [['/games/', 'Games'], [`/games/${g.id}/`, g.title]],
        description: `How much of ${r.title} is mapped, supported and explained, group by group.`,
        html: `<p>Measured on ${day(m.date)}${stale ? '; the map has changed since' : ''}. None of these numbers alone says that a map is finished.</p>${mapSvg(r.map, `Map of the ${r.title} ROM: strong colours are supported by something else, faint ones only typed, outlined ones disputed`)}${legend(r.map)}
${table(['Measure', '#Share', 'What it counts'], [
            ['Mapped', share(m.mapped.bytes, m.mapped.of), `${num(m.mapped.bytes)} of ${num(m.mapped.of)} bytes have a type that says what they are`],
            ['Accuracy', share(v.bytes, m.mapped.bytes), `Of those, ${num(v.bytes)} bytes are supported: ${num(v.byReference)} by code or data that leads to them, ${num(v.byTrace)} by a trace of the running game, ${num(v.byCheck)} by what they hold, ${num(v.byReview)} by a review${v.byTwin ? `, ${num(v.byTwin)} by the same bytes or code in another region of the game` : ''}. ${num(v.disputed)} are disputed`],
            ['Named', share(d.named.labels, d.named.of), `${of(d.named.labels, d.named.of)} labels have a name of their own`],
            ...(typeof d.of === 'number' ? [['Documented', share(d.bytes, d.of), `${num(d.bytes)} of ${num(d.of)} mapped bytes are in a routine, table or file with a name of its own, a note of ${d.rule.noteWords} words or more and, in a routine of more than ${d.rule.commentFrom} instructions, a comment for each ${d.rule.commentEvery}: ${of(d.units, d.ofUnits)} units. It counts names, notes and comments, not whether they are right`],
                ['Documented, code', share(d.code.bytes, d.code.of), `${num(d.code.bytes)} of ${num(d.code.of)} bytes of code`], ['Documented, data', share(d.data.bytes, d.data.of), `${num(d.data.bytes)} of ${num(d.data.of)} bytes of tables, text and files`]] : []),
            ['Described', share(d.described.routines, d.described.ofRoutines), `${of(d.described.routines, d.described.ofRoutines)} routines and ${of(d.described.blocks, d.described.ofBlocks)} blocks have a note of any length`],
            ['Reviewed', share(d.reviewed.bytes, m.mapped.bytes), `${num(d.reviewed.people)} bytes were read by people, ${num(d.reviewed.agents)} by AI agents`],
        ])}
${d.missing ? `<h2 id="missing">What the documentation lacks</h2><p>${num(d.ofUnits - d.units)} units are not documented yet. One can lack several of these.</p>${table(['Lacks', '#Units'], [['A name of its own', num(d.missing.name)], ['Only the name', num(d.onlyName ?? 0)], ['Any note', num(d.missing.note)], ['A longer note', num(d.missing.thinNote)], ['Comments in the code', num(d.missing.comments)]])}` : ''}
<h2 id="groups">Group by group</h2><p>First the groups with the most references to labels without a name: a name helps most there.</p>${table(['Group', '#Unnamed references', '#Bytes', '#Mapped', '#Accuracy', '#Named', '#Documented', '#Routines with notes', '#Reviewed parts'], groups.map(([name, x]) => [esc(name.replaceAll('_', ' ') || 'other'), num(x.unnamedRefs), num(x.bytes), share(x.mapped, x.bytes), share(x.verified, x.bytes), of(x.named, x.of), x.documented === undefined ? '' : share(x.documented, x.mapped), of(x.noted, x.routines), of(x.reviewed, x.parts)]))}
${m.agreement ? `<h2 id="agreement">Names shared with ${esc(g.regions.find(o => o.key === m.agreement.with)?.name ?? m.agreement.with)}</h2><p>${num(m.agreement.shared)} names are in both maps.${m.lists.conflicts.length ? '' : ' All of them mean the same.'}</p>${m.lists.conflicts.length ? table(['Name', 'What differs'], m.lists.conflicts.map(c => [`<code>${esc(c.name)}</code>`, esc(c.why)])) : ''}` : ''}
${list('disputed', 'Disputed', 'The bytes speak against the type here.', m.lists.disputed, ['Name', '#Start', '#Bytes', 'Why'], f => [...place(f), esc(f.why)])}
${list('unfit', 'Does not fit', 'Something leads here, but the range or the type is not quite right.', m.lists.unfit, ['Name', '#Start', '#Bytes', 'Why'], f => [...place(f), esc(f.why)])}
${list('undocumented', 'Not documented', 'Routines, tables and files without a name, a note above the floor or their comments, the largest first. Each says what it lacks.', m.lists.undocumented ?? [], ['Name', '#Start', '#Bytes', 'Lacks'], f => [...place(f), esc(f.why)], (m.documented.ofUnits ?? 0) - (m.documented.units ?? 0))}
${list('thin', 'Thin notes', 'These lack only a longer note: the note is short, says little more than the name, or repeats a template.', m.lists.thinNotes ?? [], ['Name', '#Start', '#Bytes', 'Why'], f => [...place(f), esc(f.why)], m.documented.thin ?? 0)}
${list('unreferenced', 'Nothing refers to it', 'Typed data without a known use, the largest first. Mostly the map lacks a link, not the data a use.', m.lists.unreferencedData, ['Name', '#Start', '#Bytes'], place, m.unreferenced.places)}`,
    });
}

for (const g of games) {
    const main = g.regions[0], url = `/games/${g.id}/`, version = npm[g.pkg.name], related = projects.filter(p => p.games?.includes(g.id)), gameFeeds = feedsAt(`/news/games/${g.id}/`), latest = news.filter(e => isOut(e) && e.kind === 'game' && e.tags[1] === g.id).slice(0, 3);
    const testText = r => ({ pass: `Passes${r.released === 'pass' ? `, also in the release of ${day(g.report.date)}` : ''}`, fail: 'Does not pass yet', unknown: 'Not tested yet' })[r.test];
    const of = s => s ? share(...s) : 'Unknown';
    const progressRow = r => { const m = r.metrics, setup = m.stage === 'setup'; return [hasProgress(r) ? `<a href="${progressUrl(g, r)}">${esc(r.title)}</a>` : esc(r.title), stageOf(r), m.milestone ? `<a href="/games/milestones/">${esc(milestoneLabel(m.milestone))}</a>` : '—', testText(r), ...(setup ? ['', '', '', ''] : [of(m.mapped), of(m.accuracy), of(m.named), of(m.documented)]), m.report ? day(m.changed) : '', setup || !m.report ? '' : trend(m)]; };
    /** What a reader should know about the numbers of a region */
    const notes = r => { const m = r.metrics, a = m.report?.agreement; return [
        m.stale && `<p>${esc(r.title)}: measured on ${day(m.report.date)}; the map has changed since.</p>`,
        !m.report && `<p>${esc(r.title)}: not measured yet. Mapped is counted from the map alone.</p>`,
        a && m.stage !== 'setup' && `<p>${esc(r.title)} shares ${num(a.shared)} names with the ${g.regions.find(o => o.key === a.with)?.name ?? a.with} map. ${a.conflicts ? `<a href="${progressUrl(g, r)}#agreement">${num(a.conflicts)} of them ${a.conflicts === 1 ? 'means' : 'mean'} something else there</a>.` : 'All of them mean the same there.'}</p>`,
        m.stage === 'setup' && `<p>${esc(r.title)}: ${stageOf(r)}. The ROM is known, and this is what its header says.</p>${headerTable(r)}`,
    ].filter(Boolean).join(''); };
    page(url, {
        title: g.title, section: 'Games', feeds: gameFeeds.map(f => [...f, `${NEWS_TITLE}: ${g.title}`]), description: `Map of ${g.regions.map(r => r.title).join(' and ')} for GaiaLabs: regions, state, version and documentation.`,
        body: `<div class="wrap page">${crumbs([['/games/', 'Games']])}${game(g, { head: true, text: g.state ? inline(g.state, join(g.dir, 'README.md')) : '', label: `Map of the ${main.title} ROM: ${main.map.size / 65536} banks, coloured by what they hold. The table below has the numbers.` })}
<h2 id="contents">What is in it</h2>${holds(g)}<p><a href="/games/contents/">Why a ROM has all this, and how the games compare</a></p>
<h2 id="regions">Regions</h2><p>Mapped is a share of the ROM, accuracy a share of what is mapped, named a share of the labels. Documented is a share of what is mapped: the bytes whose routine, table or file has a name of its own, a note of 15 words or more and, in code, a comment for each few instructions. It measures how much of the map is explained by names, notes and comments, not whether they are correct. In the trend, the line is what is mapped and the dashed line what is verified. The milestone is the step of the work that the map has reached, as <a href="/games/milestones/">the ladder</a> measures it; a dash means it is not measured yet.</p>${table(['ROM', 'Stage', 'Milestone', 'Byte-exact test', '#Mapped', '#Accuracy', '#Named', '#Documented', 'Last changed', 'Trend'], g.regions.map(progressRow))}${g.regions.map(notes).join('')}
<h2 id="roms">ROMs</h2>${table(['ROM', '#Size', '#Assembly files', '#Assets', '#Labels', 'Explore', 'CRC-32', 'Checksum in the header', 'SHA-1'], g.regions.map(r => [`<a href="/games/${g.id}/map/${r.key}/">${esc(r.title)}</a>`, mib(r.rom?.size ?? r.map.size), num(r.map.blocks.reduce((n, x) => n + x.items.length, 0)), num(r.map.files.reduce((n, x) => n + x.items.length, 0)), num(r.map.labels), r.metrics.stage === 'setup' ? '' : external(exploreUrl(g, r), 'Open in the explorer'), r.rom ? `<code>${r.rom.crc32}</code>` : '', r.rom ? `<code>${r.rom.checksum}</code>, ${r.rom.checksumMatches ? 'matches' : 'does not match'}` : '', `<code>${r.sha1}</code>`]))}
${g.regions.filter(r => r.extends).map(r => `<p>${esc(r.title)} builds on the ${g.regions.find(o => o.key === r.extends).name} map: it shares settings and record layouts with it. The table counts only what is mapped for each ROM itself.</p>`).join('')}
${g.about ? inline(g.about, join(g.dir, 'README.md')) : ''}
<h2 id="news">What’s new</h2>${latest.length ? newsList(latest, line) : '<p>Nothing is released yet.</p>'}<p><a href="/news/">All news</a>. Feeds of this game: ${gameFeeds.map(([href, name]) => `<a href="${href}">${name}</a>`).join(' or ')}.</p>
<h2 id="docs">Documentation</h2>${g.docs.length ? `<p><a href="/games/${g.id}/docs/">Read the ${esc(g.title)} docs</a>: ${num(g.docs.length)} ${g.docs.length === 1 ? 'page' : 'pages'}.</p>` : '<p>There are no docs for this game yet.</p>'}
<h2 id="package">Version and package</h2>${table(['Where', 'Version'], [['gaia-games', esc(g.version) + (pages.has(join(g.dir, 'CHANGELOG.md')) ? `, <a href="/games/${g.id}/changelog/">changelog</a>` : '')], [`npm, <code>${esc(g.pkg.name)}</code>`, version ? external(`https://www.npmjs.com/package/${g.pkg.name}`, esc(version)) + (version === g.version ? '' : ', older than the repository') : version === null ? 'Not published yet' : 'Unknown: npm did not answer when this page was made'], ...(npm[`${g.pkg.name}-baserom`] ? [[`npm, before 2026-12-29, <code>${esc(g.pkg.name)}-baserom</code>`, external(`https://www.npmjs.com/package/${g.pkg.name}-baserom`, esc(npm[`${g.pkg.name}-baserom`]))]] : []), ['Needs <code>@gaialabs/core</code>', `${esc(g.minCore)} or later`]])}
${version === g.version ? `<pre><code>npm install ${esc(g.pkg.name)}</code></pre>` : ''}<p><a href="${sources.games.url}/tree/main/games/${g.id}">Open the folder on GitHub</a></p>
${related.length ? `<h2 id="related">Mods and tools</h2><ul>${related.map(p => `<li><a href="/projects/${p.kind === 'retranslation' ? `${p.id}/` : `#${p.id}`}">${esc(p.title)}</a>: ${esc(p.summary)}</li>`).join('')}</ul>` : ''}
${g.credits.length ? `<h2 id="credits">Credits</h2><ul>${g.credits.map(c => `<li>${credit(c, ': ', 'see the notice')}</li>`).join('')}</ul>` : ''}
${box('Note', `<p>No ROM is provided. ${esc(g.regions.map(r => r.title.replace(/ \(.*/, '')).filter((t, i, a) => a.indexOf(t) === i).join(' and '))} and everything in the game belong to the rights holders. GaiaLabs is a fan project and not affiliated with them. <a href="/games/${g.id}/notice/">Notice and licenses</a></p>`)}</div>`,
    });
    for (const r of g.regions.filter(hasProgress)) progressPage(g, r);
    for (const r of g.regions) {
        const own = `/games/${g.id}/map/${r.key}/`, MOST = 6;
        const group = (title, items, head, row) => `<details><summary>${esc(title.replaceAll('_', ' '))} (${num(items.length)})</summary>${table(head, items.sort((a, b) => a.start - b.start).map(row))}</details>`;
        docPage(own, {
            title: `${r.title}: ROM contents`, menu: gameMenu(g, own), section: 'Games', trail: [['/games/', 'Games'], [`/games/${g.id}/`, g.title]],
            description: `Every assembly file and asset in the map of ${r.title}, with its place in the ROM.`,
            html: `<p>What the map says about this ROM. Offsets are positions in the ROM file, in hexadecimal; the end is not included.</p>${r.metrics.stage === 'setup' ? '' : `<p class="gl-actions">${button('Explore your ROM', 'small', exploreUrl(g, r))}</p><p class="fine">The explorer opens your own copy in the browser and shows this map on it, down to single bytes. Nothing is uploaded.</p>`}${mapSvg(r.map, `Map of the ${r.title} ROM`)}${legend(r.map)}<h2 id="kinds">Kind by kind</h2><p>The types are the names that the map uses, the largest first. Packed is the share of the bytes in asset files that the game has to unpack.</p>${mix(r.map, r.title)}${table(['Kind', '#Bytes', '#Share', '#Asset files', '#Packed', 'Types'], ORDER.filter(k => r.map.totals[k]).map(k => { const { files, packed, types } = r.map.kinds[k], bytes = r.map.files.flatMap(x => x.items).filter(f => f.kind === k).reduce((n, f) => n + f.size, 0); return [chip(k), num(r.map.totals[k]), share(r.map.totals[k], r.map.size), files ? num(files) : '', packed ? share(packed, bytes) : '', types.slice(0, MOST).map(([name, n]) => `<code>${esc(name)}</code> ${num(n)}`).join(', ') + (types.length > MOST ? ` and ${num(types.length - MOST)} more` : '')]; }))}<h2 id="assembly">Assembly files</h2>${r.map.blocks.map(b => group(b.group, b.items, ['Name', '#Start', '#End', '#Bytes', '#Parts', 'Mostly'], x => [`<code>${esc(x.name)}</code>`, hex(x.start), hex(x.end), num(x.size), num(x.parts.length), chip(x.kind)])).join('') || '<p>None yet.</p>'}<h2 id="assets">Assets</h2>${r.map.files.map(f => group(f.group || 'other', f.items, ['Name', '#Start', '#End', '#Bytes', 'Kind', 'Type'], x => [`<code>${esc(x.name)}</code>`, hex(x.start), hex(x.end), num(x.size), chip(x.kind), `<code>${esc(x.type)}</code>${x.packed ? ', packed' : ''}`])).join('') || '<p>None yet.</p>'}`,
        });
    }
}

// ---- Projects ----
const repoLink = p => p.repo ? `<a href="https://github.com/${p.repo}">Source code</a>` : '';
for (const p of projects.filter(p => p.kind === 'retranslation')) {
    const [release, options] = await Promise.all([latestRelease(p.repo), manifest(p.repo)]), clean = s => esc(s.replace(/^[^\p{L}\p{N}]+/u, ''));
    const assets = release?.assets?.filter(a => /\.(bps|ips|zip)$/.test(a.name)) ?? [];
    page(`/projects/${p.id}/`, {
        title: p.title, section: 'Projects', description: p.summary,
        body: `<article class="wrap page">${crumbs([['/projects/', 'Projects']])}<h1>${esc(p.title)}</h1><p class="lead">${esc(p.summary)}</p><p>${tag(esc(p.status), p.tone)}</p><p class="gl-actions">${button(esc(p.link.text), '', p.link.href)}${button('Source code', 'quiet', `https://github.com/${p.repo}`)}</p>${p.body.map(inline).join('')}
<h2 id="rom">The ROM you need</h2><p>${esc(games.flatMap(g => g.regions).find(r => r.sha1 === p.sha1)?.title ?? '')}, SHA-1 <code>${p.sha1}</code>. It is not provided here.</p>
${options ? `<h2 id="generator">In the ROM generator</h2><p>Version ${esc(options.name)}. Its notes:</p><ul>${(options.notes ?? []).map(n => `<li>${esc(n)}</li>`).join('')}</ul><details><summary>All options</summary>${table(['Section', 'Option', 'Choices'], options.modules.flatMap(s => s.groups.map(g => [clean(s.name), clean(g.name ?? s.name), g.options.map(o => esc(o.name) + (o.default && g.options.length > 1 ? ' (default)' : '')).join(', ')])))}</details>` : ''}
<h2 id="downloads">Ready-made patches</h2>${assets.length ? `<p>${external(release.html_url, esc(release.name || release.tag_name))}, released on ${release.published_at.slice(0, 10)}. Apply a patch to your ROM with a patcher such as <a href="https://www.marcrobledo.com/RomPatcher.js/">RomPatcher.js</a>, which runs in the browser.${options && !release.name.includes(options.name) ? ' The ROM generator is newer.' : ''}</p>${table(['File', '#Size'], assets.map(a => [external(a.browser_download_url, esc(a.name)), `${num(Math.round(a.size / 1024))} KB`]))}` : release === undefined && !p.credits.length ? '<p>There are none yet. Use the ROM generator.</p>' : `<p>See the <a href="https://github.com/${p.repo}/releases">releases on GitHub</a>.</p>`}
${p.credits.length ? `<h2 id="credits">Credits</h2><ul>${p.credits.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}<p>${repoLink(p)}, under ${esc(p.license)}. <a href="/games/${p.games[0]}/">About the map of the game</a></p></article>`,
    });
}
const mesen = projects.find(p => p.release), mesenRelease = mesen && await latestRelease(mesen.repo);
const projectCard = (p, anchor = true) => {
    const own = p.kind === 'retranslation' && `/projects/${p.id}/`, picture = p.icon ? icon(...p.icon) : mapSvg(games.find(g => g.id === p.games[0]).regions[0].map);
    const buttons = [p.link && button(esc(p.link.text), own ? 'small' : 'sea small', p.link.href), own && button('About it', 'quiet small', own), !own && p.repo && button('Source code', 'quiet small', `https://github.com/${p.repo}`)].filter(Boolean).join('');
    return `<div class="gl-card"${anchor ? ` id="${p.id}"` : ''}>${picture}<h3>${esc(p.title)}</h3>${tag(esc(p.status), p.tone)}<p>${esc(p.summary)}</p>${p === mesen && mesenRelease ? `<p>Latest: ${external(mesenRelease.html_url, esc(mesenRelease.tag_name))}, ${mesenRelease.published_at.slice(0, 10)}</p>` : ''}${buttons && `<p class="gl-actions">${buttons}</p>`}</div>`;
};
const projectCards = kind => cards(projects.filter(p => p.kind === kind).map(p => projectCard(p)), kind === 'retranslation' ? '24rem' : '');
page('/projects/', {
    title: 'Projects', section: 'Projects', description: 'Retranslations, tools and planned work of GaiaLabs.',
    body: `<div class="wrap page"><h1>Projects</h1><h2 id="retranslations">Retranslations</h2>${projectCards('retranslation')}<h2 id="tools">Tools</h2>${projectCards('tool')}
<h3>On npm</h3>${table(['Package', 'Version'], ['@gaialabs/core', '@gaialabs/analysis'].map(n => [external(`https://www.npmjs.com/package/${n}`, `<code>${n}</code>`), esc(npm[n] ?? 'Unknown')]))}
<h2 id="planned">Planned</h2><p>These do not exist yet.</p>${projectCards('planned')}</div>`,
});

// ---- Tools that are part of this site ----
address({ page, crumbs, games });

// ---- Home, search, 404 ----
const cover = games.find(g => g.id === 'iog') ?? games[0];
page('/', {
    title: site.name, section: 'About',
    body: `<section class="landing gl-deep" aria-labelledby="top"><div class="wrap"><h1 id="top">Take a SNES game apart.<br> Put it back together.</h1>
<p>GaiaLabs makes open-source tools that turn your own ROM into readable assembly, text and graphics, and build a working ROM from them again.</p>
<p class="gl-actions">${button('Browse the games', '', '/games/')}${button('Get started', 'quiet', '/docs/getting-started/')}</p></div>
${mapSvg(cover.regions[0].map, `Map of the ${cover.title} ROM: every column is a bank of 64 KiB, coloured by what it holds`, { byBank: true })}
<div class="wrap">${legend(cover.regions[0].map)}<p class="fine">This is ${esc(cover.title)}: one column for each 64 KiB bank, drawn from its map in gaia-games. <a href="/games/contents/">What the colours mean</a></p></div></section>
<section class="wrap band"><h2>What you can do</h2>${cards([
    ['/projects/illusion-of-gaia-retranslated/', 'Play', 'Build Illusion of Gaia: Retranslated in your browser, from your own ROM.', { picture: icon('play', 'gfx') }],
    ['https://translate.gaia.studio/', 'Translate', 'Suggest wording, vote and discuss, line by line, on Gaia Translate.', { picture: icon('speech', 'sound') }],
    ['/docs/kit/patch-development/', 'Change a game', 'Extract it, edit its assembly, text or graphics, and rebuild it.', { picture: icon('pencil', 'text') }],
    ['/docs/mapping/', 'Map a ROM', 'Follow the guide, and prove your map with a byte-exact rebuild.', { picture: icon('flag', 'code') }],
].map(c => linkCard(...c)), '15rem')}</section>
<section class="wrap"><h2>Games</h2><p>Every cover is the game’s own map. The more colour, the more of the ROM is mapped, and strong colours are supported by something else. ${exact} <a href="/games/milestones/">How far each map is</a>.</p>${covers(games)}</section>
<section class="wrap band"><h2>What’s new</h2>${newsList(news.filter(e => e.state === 'shipped').slice(0, 3), line)}<p class="gl-actions">${button('Everything new, and the feeds', 'quiet', '/news/')}</p></section>
<section class="wrap"><h2>Projects</h2>${cards(projects.filter(p => p.link && p.id !== 'gaia-games').map(p => projectCard(p, false)))}<p class="gl-actions">${button('All projects, and what is planned', 'quiet', '/projects/')}</p></section>
<section class="wrap band gold"><h2>Join in</h2><p>Questions, ideas and bug reports are welcome, and you can help without writing code.</p><p class="gl-actions">${button('Join the Discord', 'paper', site.links.discord)}${button('Contribute', 'paper', '/contribute/')}${button('Support the work', 'paper', '/support/')}</p></section>`,
});
page('/search/', {
    title: 'Search', index: false, scripts: '\n<script src="/search.js" type="module"></script>',
    body: `<div class="wrap page"><h1>Search</h1><form id="search" class="find" role="search"><label>Words<input type="search" name="q" autocomplete="off" size="30"></label><label>Where<select name="section"><option value="">Everywhere</option>${['Docs', 'Game docs', 'Games', 'Projects', 'About'].map(s => `<option>${s}</option>`).join('')}</select></label>${button('Search', 'small')}</form><noscript><p>The search needs JavaScript. The <a href="/docs/">documentation</a> and <a href="/games/">games</a> pages list everything.</p></noscript><p id="status" role="status"></p><ol id="results"></ol><button id="more" class="gl-button paper" hidden>Show more</button></div>`,
});
page('/404.html', { title: 'Page not found', index: false, body: `<div class="wrap page"><h1>Page not found</h1>${box('Where to?', `<p>There is nothing at this address.</p>${choices([['/search/', 'Search'], ['/games/', 'Games'], ['/docs/', 'Documentation']], 'Ways out')}`, 'game')}</div>` });

// ---- For AI agents: a Markdown copy beside each docs page, llms.txt lists of them, and /agents/ to start from (lib/plain.mjs) ----
{
    const LICENSE = { 'gaia-games': 'MIT License', 'gaia-kit': 'GNU GPL, version 3 or later' };
    const md = url => `${url}index.md`, abs = url => site.url + url, copied = new Set([...docs.map(d => d.url), '/agents/']);
    /** Where a link of the Markdown copies goes: to the copy of a page where there is one, else to the page or to GitHub */
    const plainLink = href => { if (!href || href.startsWith('#') || /^[a-z]+:/i.test(href)) return href; const [path, hash] = href.split('#'); return abs(copied.has(path) ? md(path) : path) + (hash ? `#${hash}` : ''); };
    for (const d of docs) {
        const lines = [`Source: ${d.sourceUrl}, under the ${LICENSE[d.repo]}. Web page: ${abs(d.url)}`];
        if (d.left) lines.push(`${d.left === 1 ? 'One longer quote of the game or a guide is' : `${d.left} longer quotes of the game or a guide are`} left out here, ${d.left === 1 ? 'marked' : 'each marked'} [quote left out].`);
        if (d.game && d.path) lines.push('Files under extracted/ exist only on the computer of someone who extracted their own ROM, so links to them are kept as words.');
        put(dist, md(d.url), d.plain = plainDoc(d.text, { title: d.title, lines, to: href => plainLink(render.target(href, d.file)) }));
    }
    const short = s => /^[\da-f]{40}$/.test(s.commit) ? s.commit.slice(0, 7) : s.commit;
    const stamp = `Built from ${Object.values(sources).map(s => `${s.repo.split('/')[1]} ${short(s)}`).join(' and ')} on ${new Date().toISOString().slice(0, 10)}.`;
    const copyOf = d => ({ label: d.label, href: abs(md(d.url)) }), size = d => `${Math.max(1, Math.round(Buffer.byteLength(d.plain) / 1024))} KB`, web = (label, url, note = 'web page') => ({ label, href: abs(url), note });
    const howTo = `Each link ending in index.md is a Markdown copy of a page of ${site.url}; the same address without index.md is the web page.`;
    const isIndex = d => /(^|\/)(README|index)\.md$/i.test(d.path);
    const withDocs = games.filter(g => docs.some(d => d.game === g && d.path)), ownDocs = g => docs.filter(d => d.game === g && d.path);
    for (const g of withDocs) {
        // A game list gives the size of each copy, and the file of a page whose title another page has too
        const own = ownDocs(g), twice = new Set(own.map(d => d.label).filter((l, i, all) => all.indexOf(l) !== i)), folders = [...new Set(own.map(d => folderOf(d.path)))].sort();
        put(dist, `/games/${g.id}/llms.txt`, llms({
            title: `${g.title}: ROM documentation`,
            summary: `How the ${g.title} ROM works, from its map in gaia-games. No ROM is provided, and longer quotes of the game are left out.`,
            text: `${num(own.length)} pages. ${howTo} ${stamp} The notice says what belongs to the rights holders of the game.`,
            sections: [
                ['About', [web('The map of the game', `/games/${g.id}/`, 'regions, state and version (web page)'), ...docs.filter(d => d.game === g && !d.path).map(copyOf)]],
                ...folders.map(f => [f ? `Docs: ${f}` : 'Docs', own.filter(d => folderOf(d.path) === f).sort((a, b) => isIndex(b) - isIndex(a)).map(d => ({ ...copyOf(d), note: twice.has(d.label) ? `${d.path}, ${size(d)}` : size(d) }))]),
                ['Each ROM', g.regions.flatMap(r => [web(`ROM contents, ${r.title}`, `/games/${g.id}/map/${r.key}/`), ...(hasProgress(r) ? [web(`Progress, ${r.title}`, progressUrl(g, r))] : [])])],
                ['Data', [{ label: 'game.json', href: `${sources.games.url}/blob/main/games/${g.id}/game.json`, note: 'regions, SHA-1 of each ROM, credits' }, { label: 'Reports of the map', href: `${sources.games.url}/tree/main/metrics/${g.id}`, note: 'mapped, accuracy, named and documented, by region' }]],
            ],
        }));
    }
    put(dist, '/llms.txt', llms({
        title: site.name,
        summary: `${site.description} No ROM is provided, and longer quotes of the games are left out.`,
        text: `${howTo} ${stamp} With a browser, start at ${abs('/agents/')}.`,
        sections: [
            ['Start', [{ label: 'For AI agents', href: abs(md('/agents/')), note: 'how this site is laid out, and where to start for each kind of question' }, web('Getting started', '/docs/getting-started/')]],
            ...['Map a ROM', 'Kit', 'Game folders', 'Whitepapers'].map(nav => [nav, docs.filter(d => d.nav === nav).map(copyOf)]),
            ['Games, each with its own list', withDocs.map(g => ({ label: g.title, href: abs(`/games/${g.id}/llms.txt`), note: `${num(ownDocs(g).length)} pages` }))],
            ['Optional', [web('Exports of @gaialabs/core', '/docs/kit/core-api/'), web('Exports of @gaialabs/analysis', '/docs/kit/analysis-api/'), web('Files of a game folder', '/docs/format/'), web('What a game ROM is made of', '/games/contents/'), web('Milestones of a map', '/games/milestones/'), { label: 'What’s new, as a JSON Feed', href: abs('/news/feed.json') }]],
        ],
    }));
    const text = `GaiaLabs maps SNES games: what every address of a ROM holds, with names and notes, so that its tools can turn your own ROM into readable files and build it again. This page is where an AI agent can start to research GaiaLabs and its games. No ROM is provided anywhere here, and longer quotes of the games are left out of every page.

## How this site is laid out

- Every docs page has a Markdown copy beside it: add \`index.md\` to its address, as in [/docs/mapping/index.md](/docs/mapping/index.md). It is usually less than half the size of the web page.
- [/llms.txt](/llms.txt) lists every docs page with the address of its copy.
- Each game has its own list:
${withDocs.map(g => `    - [${g.title}](/games/${g.id}/llms.txt), ${num(ownDocs(g).length)} pages`).join('\n')}
- A link to a file that has no page here goes to GitHub. Paths into \`local/\` or \`extracted/\` exist only on the computer of someone who extracted their own ROM, so they are words, not links.

## Where to start

| Question | Start at |
| --- | --- |
| How is a ROM mapped, from the first look to a byte-exact rebuild? | [ROM mapping guide](/docs/mapping/) |
| How does the engine of one game work? | The list of that game, above |
| What does the kit do, and what does it export? | [Kit](/docs/kit/), [exports of @gaialabs/core](/docs/kit/core-api/) |
| How is a game stored as data? | [Files of a game folder](/docs/format/) |
| How are patches and edited graphics stored? | [Game folders](/docs/mapping/game-folders/), under Graphics in patches |
| How do I change a game? | [Patch development](/docs/kit/patch-development/) |
| What is in a ROM, kind by kind? | [What a game ROM is made of](/games/contents/) |
| How far is each map? | [Milestones of a map](/games/milestones/), and the page of each game |
| What changed lately? | [What’s new](/news/), also as [Atom](/news/feed.xml) and [JSON Feed](/news/feed.json), and [day by day on dev](/news/dev/) |

The pages made from data, such as the exports, the files of a game folder, ROM contents and progress, are web pages only for now, and so are the pages of this site that are not docs, such as [Licenses and credits](/licenses/). Each game list gives the size of each copy, because a few run to several hundred KB.

## Data

- [gaia-games](${sources.games.url}) holds the maps themselves: \`games/<id>/game.json\` and the files under \`regions/\`, and the reports of each map in [metrics/](${sources.games.url}/tree/main/metrics).
- [/build.json](/build.json) names the commits of gaia-games and gaia-kit that this site was built from.
- [/version.json](/version.json) names the version and commit of this site that is deployed, with the same commits of the sources.
- The [ROM explorer](${site.links.explore}) shows what is inside a ROM in the browser, from your own copy.
- The [map editor](${site.links.mapper}) opens the maps, metatiles and colors of a ROM in the browser, from your own copy, and exports changed files.
- The [color math simulator](${site.links.colourMath}) shows how the layers of a scene are mixed, from your own pictures or your own copy of a ROM.

## To change a map

This site is for reading. To work on a map, clone [gaia-games](${sources.games.url}) and follow its [AGENTS.md](${sources.games.url}/blob/main/AGENTS.md). The tools are in [gaia-kit](${sources.kit.url}), which has an AGENTS.md of its own.

## This copy and its licenses

${stamp}

The maps, notes and docs of gaia-games are under the MIT License, the kit and its docs under the GNU GPL, version 3 or later. The games, with their code, text, graphics, music, names and trademarks, belong to their rights holders, and each game has a notice. See [Licenses and credits](/licenses/).
`;
    const title = 'For AI agents';
    page('/agents/', { title, section: 'About', markdown: md('/agents/'), description: 'Where an AI agent can start to research GaiaLabs and its game maps: Markdown copies of the docs, llms.txt lists, and where to look for each kind of question.', body: `<article class="wrap page"><h1>${title}</h1>${inline(text)}</article>` });
    put(dist, md('/agents/'), `# ${title}\n\n> Web page: ${abs('/agents/')}\n\n${text.replace(/\]\((\/[^)\s]*)\)/g, (_, href) => `](${plainLink(href)})`)}`);
}

if (OLD_GUIDES) {
    const oldPage = (url, options) => page(url, { ...options, old: true });
    styleGuide({ page: oldPage, games, cover });
    styleGuide2({ page: oldPage, games, cover, nav: NAV, dist });
}
console.log(OLD_GUIDES ? 'With the two old style guides: /style-guide/ and /style-guide-2/' : 'Without the two old style guides');
design({ page, games, cover });

writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${written.filter(p => p.index).map(p => `<url><loc>${esc(site.url + encodeURI(p.url))}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(dist, 'robots.txt'), `# AI agents: start at ${site.url}/agents/ or ${site.url}/llms.txt\nUser-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
// The scheduled check of the workflow compares this with the sources
writeFileSync(join(dist, 'build.json'), JSON.stringify({ time: new Date().toISOString(), sources: Object.fromEntries(Object.values(sources).map(s => [s.repo, s.commit])) }, null, 2) + '\n');
// What is deployed, for /news/ and for anyone who checks: the site's own commit, its date as the site version (2026.12.27),
// and the commits of the sources. Each web tool of GaiaLabs is meant to publish the same file.
{
    const own = (...args) => { try { return execFileSync('git', ['-C', root, ...args], { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return undefined; } };
    const sha = own('rev-parse', 'HEAD'), date = own('log', '-1', '--format=%cs', 'HEAD');
    writeFileSync(join(dist, 'version.json'), JSON.stringify({ name: 'gaialabs-hub', version: date?.split('-').map(Number).join('.') ?? null, sha: sha ?? null, builtAt: new Date().toISOString(), includes: Object.fromEntries(Object.values(sources).map(s => [s.repo, s.commit])) }, null, 2) + '\n');
}

const { createIndex, close } = await import('pagefind'), { index } = await createIndex();
const { errors, page_count } = await index.addDirectory({ path: dist });
if (errors.length) throw new Error(errors.join('\n'));
await index.writeFiles({ outputPath: join(dist, 'pagefind') });
await close();

// The pages count the kinds themselves, so they must agree with the report about what is mapped
for (const { g, r } of started) { const m = r.metrics; if (m.report && !m.stale && m.report.mapped.bytes !== r.map.mapped) warnings.push(`${g.id} ${r.key}: ${r.map.mapped} bytes are mapped by lib/kinds.mjs, ${m.report.mapped.bytes} by the report`); }
for (const w of new Set(warnings)) console.warn(`! ${w}`);
console.log(`${written.length} pages, ${page_count} searchable, ${docs.reduce((n, d) => n + d.left, 0)} quotes left out`);
for (const s of Object.values(sources)) console.log(`  ${s.repo} ${s.commit}`);
