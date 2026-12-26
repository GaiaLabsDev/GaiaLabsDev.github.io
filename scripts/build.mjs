// Builds the site into dist/: npm run build
// The docs and game pages are made from `main` of gaia-games and gaia-kit (sources.mjs), the other pages from content/.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { listExports } from './lib/api.mjs';
import { KINDS, legend, mapSvg, readGames } from './lib/games.mjs';
import { createRenderer, withoutQuotes } from './lib/markdown.mjs';
import { latestRelease, manifest, npmVersion } from './lib/remote.mjs';
import { esc, external, json, num, read, table, walk } from './lib/util.mjs';
import { fetchSources } from './sources.mjs';

const root = join(import.meta.dirname, '..'), dist = join(root, 'dist');
const site = json(join(root, 'content/site.json')), projects = json(join(root, 'content/projects.json'));
const sources = fetchSources(), games = readGames(sources.games), warnings = [];
const kitDir = join(sources.kit.dir, 'packages'), coreDocs = join(kitDir, 'core/docs');
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(join(root, 'static'), dist, { recursive: true });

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
const FOOT = [['/docs/getting-started/', 'Getting started'], ['/contribute/', 'Contribute'], ['/licenses/', 'Licenses and credits'], ...site.social.map(([t, h]) => [h, t])];
const links = list => list.map(([href, text]) => `<li><a href="${href}">${text}</a></li>`).join('');
/** @param section filter of the search; undefined keeps the page out of it */
function page(url, { title, description = site.description, body, section, scripts = '', index = true }) {
    const full = url === '/' ? `${site.name}: take a SNES game apart, put it back together` : `${title} | ${site.name}`;
    const current = NAV.find(([href]) => url.startsWith(href))?.[0];
    const file = url.endsWith('/') ? join(dist, url, 'index.html') : join(dist, url);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(description)}">
${index ? `<link rel="canonical" href="${site.url}${url}">` : '<meta name="robots" content="noindex">'}
<meta property="og:title" content="${esc(full)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="website"><meta property="og:url" content="${site.url}${url}"><meta property="og:image" content="${site.url}/android-chrome-512x512.png">
<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon-32x32.png" type="image/png" sizes="32x32"><link rel="icon" href="/favicon-16x16.png" type="image/png" sizes="16x16"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/GaiaLabsCutMonoShadow-Regular.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css">
<script src="/site.js" type="module"></script>${scripts}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header><div class="wrap"><a class="brand" href="/"><picture><source srcset="/logo-for-dark.svg" media="(prefers-color-scheme: dark)"><img src="/logo-for-light.svg" width="203" height="40" alt="GaiaLabs"></picture></a>
<nav aria-label="Main">${NAV.map(([href, text]) => `<a href="${href}"${href === current ? ` aria-current="${href === url ? 'page' : 'true'}"` : ''}>${text}</a>`).join('')}</nav></div></header>
<main id="main" tabindex="-1"${section ? ' data-pagefind-body' : ''}>${section ? `<span hidden data-pagefind-filter="section" data-pagefind-meta="section">${esc(section)}</span>` : ''}
${body}
</main>
<footer><div class="wrap"><nav aria-label="More"><ul>${links(FOOT)}</ul></nav>
<p>GaiaLabs is a fan project. It is not affiliated with the rights holders of any game, and provides no ROMs: you need your own copy.</p></div></footer>
</body>
</html>
`);
    written.push({ url, index });
}
const crumbs = list => `<nav class="crumb" data-pagefind-ignore aria-label="Breadcrumb">${list.map(([href, text]) => `<a href="${href}">${esc(text)}</a>`).join(' / ')}</nav>`;
const summaryOf = html => /<p>([\s\S]*?)<\/p>/.exec(html)?.[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&').trim().slice(0, 200);
const searchForm = section => `<form class="find" role="search" action="/search/"><label>Search the docs<input type="search" name="q"></label>${section ? `<input type="hidden" name="section" value="${esc(section)}">` : ''}<button class="btn">Search</button></form>`;

// ---- Read all docs first: menus need every title ----
for (const doc of docs) {
    let text = read(doc.file), left = 0;
    if (doc.game) ({ text, count: left } = withoutQuotes(text));
    const source = Object.values(sources).find(s => doc.file.startsWith(s.dir));
    doc.sourcePath = doc.file.slice(source.dir.length + 1).replaceAll('\\', '/');
    doc.sourceUrl = `${source.url}/blob/main/${doc.sourcePath}`;
    doc.repo = source.repo.split('/')[1];
    const out = render(text, doc.file, { source: doc.sourceUrl });
    Object.assign(doc, out, { left, title: doc.title ?? out.title ?? basename(doc.file, '.md') });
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
const docsMenu = url => `<details class="docnav" open><summary>Documentation menu</summary>${searchForm('Docs')}<nav aria-label="Documentation">${['Start', 'Map a ROM', 'Kit', 'Game folders', 'Whitepapers'].map(nav => `<h2>${nav}</h2><ul>${menuOf(nav).map(d => item(d, url)).join('')}</ul>`).join('')}<h2>Games</h2><ul>${games.map(g => item({ url: g.docs.length ? `/games/${g.id}/docs/` : `/games/${g.id}/`, label: g.title }, url)).join('')}</ul></nav></details>`;
/** The docs of a game, with folders that open where you are */
function gameMenu(g, url) {
    const own = docs.filter(d => d.game === g && d.path), isIndex = d => /(^|\/)(README|index)\.md$/i.test(d.path);
    const level = prefix => {
        const here = own.filter(d => d.path.startsWith(prefix)), direct = here.filter(d => !d.path.slice(prefix.length).includes('/'));
        const folders = [...new Set(here.map(d => d.path.slice(prefix.length)).filter(p => p.includes('/')).map(p => p.split('/')[0]))];
        return `<ul>${direct.sort((a, b) => isIndex(b) - isIndex(a)).map(d => item(isIndex(d) ? { ...d, label: 'Overview' } : d, url)).join('')}${folders.map(f => `<li><details${url.startsWith(`/games/${g.id}/docs/${prefix}${f}/`.toLowerCase()) ? ' open' : ''}><summary>${esc(f.replaceAll('-', ' ').replaceAll('_', ' '))}</summary>${level(`${prefix}${f}/`)}</details></li>`).join('')}</ul>`;
    };
    return `<details class="docnav" open><summary>${esc(g.title)} docs menu</summary>${searchForm('Game docs')}<nav aria-label="${esc(g.title)} documentation"><ul>${item({ url: `/games/${g.id}/`, label: 'About the map' }, url)}${g.regions.map(r => item({ url: `/games/${g.id}/map/${r.key}/`, label: `ROM contents, ${r.name}` }, url)).join('')}</ul>${own.length ? `<h2>Docs</h2>${level('')}` : ''}</nav></details>`;
}
const toc = headings => { const h = headings.filter(h => h.level === 2 && h.title); return h.length > 3 ? `<details class="toc" data-pagefind-ignore><summary>On this page</summary><ul>${h.map(x => `<li><a href="#${encodeURIComponent(x.id)}">${esc(x.title)}</a></li>`).join('')}</ul></details>` : ''; };
function docPage(url, { title, menu, trail, from = '', headings = [], html, section, description }) {
    page(url, { title, section, description: description ?? summaryOf(html), body: `<div class="wrap docs"><div data-pagefind-ignore>${menu}</div><article>${crumbs(trail)}<h1>${esc(title)}</h1>${from}${toc(headings)}${html}</article></div>` });
}
for (const d of docs) {
    const g = d.game;
    docPage(d.url, {
        ...d, title: d.title, menu: g ? gameMenu(g, d.url) : docsMenu(d.url), section: g ? 'Game docs' : 'Docs',
        trail: g ? [['/games/', 'Games'], [`/games/${g.id}/`, g.title]] : [['/docs/', 'Docs']],
        from: `<p class="fine" data-pagefind-ignore>Made from <a href="${d.sourceUrl}">${esc(d.sourcePath)}</a> in ${d.repo}.${d.left ? ` ${d.left === 1 ? 'One longer quote of the game or a guide is' : `${d.left} longer quotes of the game or a guide are`} left out here.` : ''}${g && d.path ? ' Files under <code>extracted/</code> exist only on your computer, after you extract your own ROM.' : ''}</p>`,
    });
}
for (const g of games.filter(g => g.docs.length && !pages.has(join(g.dir, 'docs/README.md')) && !pages.has(join(g.dir, 'docs/index.md'))))
    docPage(`/games/${g.id}/docs/`, { title: `${g.title} documentation`, menu: gameMenu(g, `/games/${g.id}/docs/`), section: 'Game docs', trail: [['/games/', 'Games'], [`/games/${g.id}/`, g.title]], description: `Documentation of the ${g.title} ROM.`, html: `<ul>${docs.filter(d => d.game === g && d.path).map(d => `<li><a href="${d.url}">${esc(d.title)}</a></li>`).join('')}</ul>` });

const fill = {
    social: `<ul>${links(site.social.map(([t, h]) => [h, t]))}<li>Email: <a href="mailto:${site.links.email}">${site.links.email}</a></li></ul>`,
    funding: `<ul>${links(site.funding.map(([t, h]) => [h, t]))}</ul>`,
    notices: `<ul>${links(games.map(g => [`/games/${g.id}/notice/`, esc(g.title)]))}</ul>`,
    credits: `<ul>${games.flatMap(g => g.credits.map(c => `<li>${esc(g.title)}: ${external(c.url, esc(c.name))}, ${esc(c.role.replace('see NOTICE.md', 'see the notice of the game'))}</li>`)).join('')}</ul>`,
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
    body: `<div class="wrap page"><h1>Documentation</h1>${searchForm('')}<div class="cols">
<div><h2><a href="/docs/getting-started/">Getting started</a></h2><p>Play a retranslation, or take a game apart on your computer.</p></div>
<div><h2><a href="/docs/mapping/">ROM mapping guide</a></h2><p>From an unknown ROM to a complete map that rebuilds byte for byte.</p></div>
<div><h2><a href="/docs/kit/">Kit and packages</a></h2><p>What <code>@gaialabs/core</code> and <code>@gaialabs/analysis</code> do, and what they export.</p></div>
<div><h2><a href="/docs/kit/patch-development/">Patch development</a></h2><p>Write assembly that changes a game.</p></div>
<div><h2><a href="/docs/format/">Files of a game folder</a></h2><p>How a game is stored as data. The format is still a draft.</p></div>
<div><h2><a href="/docs/whitepapers/">Whitepapers and engine docs</a></h2><p>How the games work inside, one by one.</p></div></div></div>`,
});

// ---- Games ----
const npm = Object.fromEntries(await Promise.all([...games.map(g => g.pkg.name), '@gaialabs/core', '@gaialabs/analysis'].map(async n => [n, await npmVersion(n)])));
const TEST = { report: ['ok', 'byte-exact'], readme: ['ok', 'byte-exact'], unfinished: ['open', 'unfinished'], unknown: ['', 'not stated'] };
const tag = r => `<span class="tag ${TEST[r.test][0]}">${r.name}: ${TEST[r.test][1]}</span>`;
const cards = level => `<ul class="cards">${games.map(g => `<li><a href="/games/${g.id}/">${mapSvg(g.regions[0].map)}<h${level}>${esc(g.title)}</h${level}></a><p>${g.regions.map(tag).join(' ')}</p></li>`).join('')}</ul>`;
const exact = 'Byte-exact means that the map rebuilds the original ROM without a single changed byte.';
const mib = n => `${n / 1048576} MiB`, hex = n => n.toString(16).toUpperCase().padStart(6, '0');
page('/games/', { title: 'Games', section: 'Games', description: `Maps of ${games.length} SNES games: ${games.map(g => g.title).join(', ')}.`, body: `<div class="wrap page"><h1>Games</h1><p class="lead">Every cover is the game’s own map: one column for each 64 KiB of the ROM, coloured by what is stored there. The more colour, the more is mapped. ${exact}</p>${legend}${cards(2)}<p class="note">No ROMs are provided. The games belong to their rights holders, and GaiaLabs is not affiliated with them.</p></div>` });

for (const g of games) {
    const main = g.regions[0], url = `/games/${g.id}/`, version = npm[g.pkg.name], related = projects.filter(p => p.games?.includes(g.id));
    const testText = r => ({ report: `Passes, in the release report of ${g.report?.date} (gaia-core ${g.report?.core.version})`, readme: 'Passes, as stated in gaia-games. There is no release report for this version yet', unfinished: 'Unfinished: it does not pass yet', unknown: 'Not stated' })[r.test];
    page(url, {
        title: g.title, section: 'Games', description: `Map of ${g.regions.map(r => r.title).join(' and ')} for GaiaLabs: regions, state, version and documentation.`,
        body: `<div class="wrap page">${crumbs([['/games/', 'Games']])}<h1>${esc(g.title)}</h1>
<div class="lead">${g.state ? inline(g.state, join(g.dir, 'README.md')) : ''}</div>${mapSvg(main.map, `Map of the ${main.title} ROM: ${main.map.size / 65536} banks, coloured by what they hold. The table below has the numbers.`)}
${table(['Kind', '#Bytes', '#Share'], [...KINDS.keys()].slice(1).concat(0).map(k => [`<i class="k-${KINDS[k][0]}"></i>${KINDS[k][1]}`, num(main.map.totals[k]), `${(100 * main.map.totals[k] / main.map.size).toFixed(1)}%`]), `What ${esc(main.title)} holds, counted from the map`)}
<h2 id="regions">Regions</h2>${table(['ROM', 'Byte-exact test', '#Size', '#Assembly files', '#Assets', '#Labels', 'SHA-1 of the ROM'], g.regions.map(r => [`<a href="/games/${g.id}/map/${r.key}/">${esc(r.title)}</a>`, testText(r), mib(r.map.size), num(r.map.blocks.reduce((n, x) => n + x.items.length, 0)), num(r.map.files.reduce((n, x) => n + x.items.length, 0)), num(r.map.labels), `<code>${r.sha1}</code>`]))}
${g.regions.filter(r => r.extends).map(r => `<p>${esc(r.title)} builds on the ${g.regions.find(o => o.key === r.extends).name} map: it shares settings and record layouts with it. The table counts only what is mapped for each ROM itself.</p>`).join('')}
${g.about ? inline(g.about, join(g.dir, 'README.md')) : ''}
<h2 id="docs">Documentation</h2>${g.docs.length ? `<p><a href="/games/${g.id}/docs/">Read the ${esc(g.title)} docs</a>: ${num(g.docs.length)} ${g.docs.length === 1 ? 'page' : 'pages'}.</p>` : '<p>There are no docs for this game yet.</p>'}
<h2 id="package">Version and package</h2>${table(['Where', 'Version'], [['gaia-games', esc(g.version) + (pages.has(join(g.dir, 'CHANGELOG.md')) ? `, <a href="/games/${g.id}/changelog/">changelog</a>` : '')], [`npm, <code>${esc(g.pkg.name)}</code>`, version ? external(`https://www.npmjs.com/package/${g.pkg.name}`, esc(version)) + (version === g.version ? '' : ', older than the repository') : version === null ? 'Not published yet' : 'Unknown: npm did not answer when this page was made'], ['Needs <code>@gaialabs/core</code>', `${esc(g.minCore)} or later`]])}
${version === g.version ? `<pre><code>npm install ${esc(g.pkg.name)}</code></pre>` : ''}<p><a href="${sources.games.url}/tree/main/games/${g.id}">Open the folder on GitHub</a></p>
${related.length ? `<h2 id="related">Mods and tools</h2><ul>${related.map(p => `<li><a href="/projects/${p.kind === 'retranslation' ? `${p.id}/` : `#${p.id}`}">${esc(p.title)}</a>: ${esc(p.summary)}</li>`).join('')}</ul>` : ''}
${g.credits.length ? `<h2 id="credits">Credits</h2><ul>${g.credits.map(c => `<li>${external(c.url, esc(c.name))}: ${esc(c.role.replace('see NOTICE.md', 'see the notice'))}</li>`).join('')}</ul>` : ''}
<p class="note">No ROM is provided. ${esc(g.regions.map(r => r.title.replace(/ \(.*/, '')).filter((t, i, a) => a.indexOf(t) === i).join(' and '))} and everything in the game belong to the rights holders. GaiaLabs is a fan project and not affiliated with them. <a href="/games/${g.id}/notice/">Notice and licenses</a></p></div>`,
    });
    for (const r of g.regions) {
        const own = `/games/${g.id}/map/${r.key}/`, kind = k => `<i class="k-${KINDS[k][0]}"></i>${k ? KINDS[k][1] : 'Not mapped, or filler'}`;
        const group = (title, items, head, row) => `<details><summary>${esc(title.replaceAll('_', ' '))} (${num(items.length)})</summary>${table(head, items.sort((a, b) => a.start - b.start).map(row))}</details>`;
        docPage(own, {
            title: `${r.title}: ROM contents`, menu: gameMenu(g, own), section: 'Games', trail: [['/games/', 'Games'], [`/games/${g.id}/`, g.title]],
            description: `Every assembly file and asset in the map of ${r.title}, with its place in the ROM.`,
            html: `<p>What the map says about this ROM. Offsets are positions in the ROM file, in hexadecimal; the end is not included.</p>${mapSvg(r.map, `Map of the ${r.title} ROM`)}${legend}<h2 id="assembly">Assembly files</h2>${r.map.blocks.map(b => group(b.group, b.items, ['Name', '#Start', '#End', '#Bytes', '#Parts', 'Mostly'], x => [`<code>${esc(x.name)}</code>`, hex(x.start), hex(x.end), num(x.size), num(x.parts.length), kind(x.kind)])).join('') || '<p>None yet.</p>'}<h2 id="assets">Assets</h2>${r.map.files.map(f => group(f.group || 'other', f.items, ['Name', '#Start', '#End', '#Bytes', 'Type'], x => [`<code>${esc(x.name)}</code>`, hex(x.start), hex(x.end), num(x.size), `<code>${esc(x.type)}</code>${x.compressed ? ', packed' : ''}`])).join('') || '<p>None yet.</p>'}`,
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
        body: `<article class="wrap page">${crumbs([['/projects/', 'Projects']])}<h1>${esc(p.title)}</h1><p class="lead">${esc(p.summary)}</p><p><span class="tag">${esc(p.status)}</span></p><p><a class="btn" href="${p.link.href}">${esc(p.link.text)}</a></p>${p.body.map(inline).join('')}
<h2 id="rom">The ROM you need</h2><p>${esc(games.flatMap(g => g.regions).find(r => r.sha1 === p.sha1)?.title ?? '')}, SHA-1 <code>${p.sha1}</code>. It is not provided here.</p>
${options ? `<h2 id="generator">In the ROM generator</h2><p>Version ${esc(options.name)}. Its notes:</p><ul>${(options.notes ?? []).map(n => `<li>${esc(n)}</li>`).join('')}</ul><details><summary>All options</summary>${table(['Section', 'Option', 'Choices'], options.modules.flatMap(s => s.groups.map(g => [clean(s.name), clean(g.name ?? s.name), g.options.map(o => esc(o.name) + (o.default && g.options.length > 1 ? ' (default)' : '')).join(', ')])))}</details>` : ''}
<h2 id="downloads">Ready-made patches</h2>${assets.length ? `<p>${external(release.html_url, esc(release.name || release.tag_name))}, released on ${release.published_at.slice(0, 10)}. Apply a patch to your ROM with a patcher such as <a href="https://www.marcrobledo.com/RomPatcher.js/">RomPatcher.js</a>, which runs in the browser.${options && !release.name.includes(options.name) ? ' The ROM generator is newer.' : ''}</p>${table(['File', '#Size'], assets.map(a => [external(a.browser_download_url, esc(a.name)), `${num(Math.round(a.size / 1024))} KB`]))}` : release === undefined && !p.credits.length ? '<p>There are none yet. Use the ROM generator.</p>' : `<p>See the <a href="https://github.com/${p.repo}/releases">releases on GitHub</a>.</p>`}
${p.credits.length ? `<h2 id="credits">Credits</h2><ul>${p.credits.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}<p>${repoLink(p)}, under ${esc(p.license)}. <a href="/games/${p.games[0]}/">About the map of the game</a></p></article>`,
    });
}
const mesen = projects.find(p => p.release), mesenRelease = mesen && await latestRelease(mesen.repo);
const entry = p => `<div id="${p.id}"><h3>${p.kind === 'retranslation' ? `<a href="/projects/${p.id}/">${esc(p.title)}</a>` : esc(p.title)}</h3><p><span class="tag${p.kind === 'planned' ? ' open' : ''}">${esc(p.status)}</span></p><p>${esc(p.summary)}</p>${p === mesen && mesenRelease ? `<p>Latest: ${external(mesenRelease.html_url, esc(mesenRelease.tag_name))}, ${mesenRelease.published_at.slice(0, 10)}</p>` : ''}<p>${[p.link && `<a href="${p.link.href}">${esc(p.link.text)}</a>`, repoLink(p)].filter(Boolean).join(' · ')}</p></div>`;
page('/projects/', {
    title: 'Projects', section: 'Projects', description: 'Retranslations, tools and planned work of GaiaLabs.',
    body: `<div class="wrap page"><h1>Projects</h1><h2 id="retranslations">Retranslations</h2><div class="cols">${projects.filter(p => p.kind === 'retranslation').map(entry).join('')}</div><h2 id="tools">Tools</h2><div class="cols">${projects.filter(p => p.kind === 'tool').map(entry).join('')}</div>
<h3>On npm</h3>${table(['Package', 'Version'], ['@gaialabs/core', '@gaialabs/analysis'].map(n => [external(`https://www.npmjs.com/package/${n}`, `<code>${n}</code>`), esc(npm[n] ?? 'Unknown')]))}
<h2 id="planned">Planned</h2><p>These do not exist yet.</p><div class="cols">${projects.filter(p => p.kind === 'planned').map(entry).join('')}</div></div>`,
});

// ---- Home, search, 404 ----
const cover = games.find(g => g.id === 'iog') ?? games[0];
page('/', {
    title: site.name, section: 'About',
    body: `<section class="hero" aria-labelledby="top"><div class="wrap"><h1 id="top">Take a SNES game apart.<br> Put it back together.</h1>
<p>GaiaLabs makes open-source tools that turn your own ROM into readable assembly, text and graphics, and build a working ROM from them again.</p>
<p><a class="btn" href="/games/">Browse the games</a> <a class="btn quiet" href="/docs/getting-started/">Get started</a></p></div>
${mapSvg(cover.regions[0].map, `Map of the ${cover.title} ROM: every column is a bank of 64 KiB, coloured by what it holds`)}
<div class="wrap">${legend}<p class="fine">This is ${esc(cover.title)}: one column for each 64 KiB bank, drawn from its map in gaia-games.</p></div></section>
<section class="wrap band"><h2>Games</h2><p>Every cover is the game’s own map. The more colour, the more of the ROM is mapped. ${exact}</p>${cards(3)}</section>
<section class="wrap band"><h2>What you can do</h2><dl class="cols">
<div><dt><a href="/projects/illusion-of-gaia-retranslated/">Play a retranslation</a></dt><dd>Build Illusion of Gaia: Retranslated in your browser from your own ROM, or try the early preview of <a href="/projects/robotrek-retranslated/">Robotrek: Retranslated</a>.</dd></div>
<div><dt><a href="https://translate.gaia.studio/">Translate</a></dt><dd>Suggest wording, vote and discuss, line by line, on Gaia Translate.</dd></div>
<div><dt><a href="/docs/kit/patch-development/">Change a game</a></dt><dd>Extract it, edit its assembly, text or graphics, and rebuild it.</dd></div>
<div><dt><a href="/docs/mapping/">Map a ROM</a></dt><dd>Follow the guide, and prove your map with a byte-exact rebuild.</dd></div></dl></section>
<section class="wrap band"><h2>Current projects</h2><div class="cols">${projects.filter(p => ['retranslation', 'tool'].includes(p.kind) && p.link && p.id !== 'gaia-games').map(entry).join('').replaceAll(/<div id="[^"]+">/g, '<div>')}</div><p><a href="/projects/">All projects, and what is planned</a></p></section>
<section class="wrap band"><h2>Join in</h2><p>Questions, ideas and bug reports are welcome on <a href="${site.links.discord}">Discord</a>. You can <a href="/contribute/">contribute</a> without writing code, or <a href="/support/">support the work</a>.</p></section>`,
});
page('/search/', {
    title: 'Search', index: false, scripts: '\n<script src="/search.js" type="module"></script>',
    body: `<div class="wrap page"><h1>Search</h1><form id="search" class="find" role="search"><label>Words<input type="search" name="q" autocomplete="off" size="30"></label><label>Where<select name="section"><option value="">Everywhere</option>${['Docs', 'Game docs', 'Games', 'Projects', 'About'].map(s => `<option>${s}</option>`).join('')}</select></label><button class="btn">Search</button></form><noscript><p>The search needs JavaScript. The <a href="/docs/">documentation</a> and <a href="/games/">games</a> pages list everything.</p></noscript><p id="status" role="status"></p><ol id="results"></ol><button id="more" class="btn" hidden>Show more</button></div>`,
});
page('/404.html', { title: 'Page not found', index: false, body: '<div class="wrap page"><h1>Page not found</h1><p>There is nothing at this address. Try the <a href="/search/">search</a>, the <a href="/games/">games</a> or the <a href="/docs/">documentation</a>.</p></div>' });

writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${written.filter(p => p.index).map(p => `<url><loc>${esc(site.url + encodeURI(p.url))}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
// The scheduled check of the workflow compares this with the sources
writeFileSync(join(dist, 'build.json'), JSON.stringify({ time: new Date().toISOString(), sources: Object.fromEntries(Object.values(sources).map(s => [s.repo, s.commit])) }, null, 2) + '\n');

const { createIndex, close } = await import('pagefind'), { index } = await createIndex();
const { errors, page_count } = await index.addDirectory({ path: dist });
if (errors.length) throw new Error(errors.join('\n'));
await index.writeFiles({ outputPath: join(dist, 'pagefind') });
await close();

for (const w of new Set(warnings)) console.warn(`! ${w}`);
console.log(`${written.length} pages, ${page_count} searchable, ${docs.reduce((n, d) => n + d.left, 0)} quotes left out`);
for (const s of Object.values(sources)) console.log(`  ${s.repo} ${s.commit}`);
