// The style guide: every look of components.mjs side by side at /style-guide/, and heroes and phone menus as pages of their own.
// It is not in the menu, the search or the sitemap.
import { button, divider, gameCards, hero, link, logo, mapped, tag, THEMES } from './components.mjs';
import { esc, table } from './util.mjs';

const HERO_LOOKS = [
    ['block', 'A. One navy block', 'navy', 'The map of a real ROM fills in column by column when the page opens.'],
    ['cartridge', 'B. Cartridge label', undefined, 'Light, with the map as the label of a cartridge. It turns dark with the setting of the reader.'],
    ['dialog', 'C. Game dialog box', 'night', 'The hero is the text window of a game. The arrow keys and Enter move the gold cursor; a mouse works as usual.'],
];
const MENU_LOOKS = [
    ['row', 'A. One scrolling row', 'Smaller logo; the menu slides sideways, and Search becomes an icon.'],
    ['button', 'B. Menu button', 'One button opens a full-screen list in Cut Mono, with the gold cursor. Escape closes it.'],
    ['bar', 'C. Bottom bar', 'The four main places sit under the thumb. About and Support move to the footer.'],
];

/** @param page the page function of build.mjs */
export function styleGuide({ page, games, cover }) {
    const parts = { styles: ['/components.css'], scripts: '\n<script src="/components.js" type="module"></script>', index: false };
    const some = [cover, ...games.filter(g => g !== cover)].slice(0, 3);
    const regions = games.flatMap(g => g.regions), exact = regions.find(r => r.test === 'report' || r.test === 'readme'), open = regions.filter(r => r.test === 'unfinished').sort((a, b) => mapped(b) - mapped(a))[0];
    const states = [exact, open].filter(Boolean);
    const look = (name, note, demo, code, plain) => `<div class="look"><h3>${name}</h3><p class="fine">${note}</p><div class="demo${plain ? ' plain' : ''}">${demo}</div><details><summary>Code</summary><pre><code>${esc(code)}</code></pre></details></div>`;
    const looks = list => `<div class="looks">${list.join('')}</div>`;
    const guide = link('ROM mapping guide', '/docs/mapping/');

    page('/style-guide/', {
        ...parts, title: 'Style guide', description: 'The looks and parts of the GaiaLabs site.', styles: [...parts.styles, '/style-guide.css'],
        body: `<div class="wrap page"><h1>Style guide</h1><p class="lead">Every look from the canvas, built as a part that the pages can use. “In use” marks what the site shows today.</p>
<form id="theme-picker" hidden><fieldset><legend>Colours of this page</legend>${[['', 'As the site is now'], ...Object.entries(THEMES).map(([k, t]) => [k, t.name])].map(([k, t], i) => `<label><input type="radio" name="theme" value="${k}"${i ? '' : ' checked'}>${t}</label>`).join('')}</fieldset></form>
<nav class="jump" aria-label="Sections"><ul>${[['brand', 'Logo and type'], ['themes', 'Themes'], ['heroes', 'Heroes'], ['buttons', 'Buttons'], ['tags', 'Status tags'], ['links', 'Links'], ['dividers', 'Dividers'], ['focus', 'Focus and selection'], ['cards', 'Game cards'], ['menus', 'Phone menus']].map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join('')}</ul></nav>

<h2 id="brand">Logo and type</h2>${looks([
    look('Logo on light', 'In use.', `<div class="paper pad white">${logo('light')}</div>`, "logo('light')", true),
    look('Logo on dark', 'In use.', `<div class="pad navy">${logo('dark')}</div>`, "logo('dark')", true),
    look('Cut Mono Shadow', 'In use, for h1 to h3. The font draws its own shadow; on dark, font-palette picks the dark one.', '<p class="sample hero-title">Gaia 0123</p>', 'font-family: "GaiaLabs Cut Mono Shadow"; font-palette: var(--face)'),
    look('Cut Mono', 'In use, for smaller headings. The new looks also set menus and labels in it.', '<p class="sample mono">Gaia 0123</p>', 'font-family: "GaiaLabs Cut Mono"'),
])}

<h2 id="themes">Colour themes</h2><p>A theme is one attribute, on the page or on a part of it.</p><div class="looks three">${Object.entries(THEMES).map(([key, t]) => `<div class="look"><h3>${t.name}</h3><p class="fine">${t.note}</p><div class="theme" data-theme="${key}"><div class="theme-head">${logo(t.logoOn)}<span>Games</span><span>Docs</span></div><div class="theme-body"><p class="hero-title">Illusion of Gaia</p><p>The US ROM rebuilds byte for byte. Read the ${guide} to map another.</p><p>${button('Browse the games', '/games/')} <span class="tag ok">byte-exact</span></p></div><ul class="swatches">${t.swatches.map(([v, n]) => `<li><i style="background:var(--${v})"></i>${n}</li>`).join('')}</ul></div><details><summary>Code</summary><pre><code>${esc(`<html data-theme="${key}">`)}</code></pre></details></div>`).join('')}</div>

<h2 id="heroes">Heroes</h2>${HERO_LOOKS.map(([variant, name, , note]) => `<div class="look wide"><h3>${name}</h3><p class="fine">${note} <a href="/style-guide/hero-${variant}/">Open as a page</a></p><div class="stage">${hero(cover, { variant, level: 4, id: `hero-${variant}` })}</div><details><summary>Code</summary><pre><code>${esc(`hero(game, { variant: '${variant}' })`)}</code></pre></details></div>`).join('')}

<h2 id="buttons">Buttons</h2>${looks([
    ['flat', 'A. Flat', 'In use.'], ['cut', 'B. Hard shadow, clipped', 'Presses 3 px down.'], ['chip', 'C. Chip, gold pins', 'A darker blue than on the canvas, so the white text is easy to read.'], ['cursor', 'D. Menu cursor', 'For a second action, or a list of them.'], ['line', 'Outline', 'The second button of hero A.'], ['soft', 'Soft', 'The second button of hero B.'],
].map(([variant, name, note]) => look(name, note, button('Browse the games', '/games/', { variant }), `button('Browse the games', '/games/', { variant: '${variant}' })`)))}

<h2 id="tags">Status tags</h2>${looks([
    ['plain', 'A. Plain', 'In use.'], ['cut', 'B. Cut Mono, clipped', 'Stronger, for few tags on a page.'], ['meter', 'C. Progress meter', 'Five blocks mean byte-exact. Before that, a block is a full fifth of the ROM that is mapped, and filler counts as not mapped.'],
].map(([variant, name, note]) => look(name, note, states.map(r => tag(r, { variant })).join(' '), `tag(region, { variant: '${variant}' })`)))}

<h2 id="links">Links</h2>${looks([
    ['plain', 'A. Plain', 'In use.'], ['gold', 'B. Gold underline', 'Text colour, gold line.'], ['mark', 'C. Highlighter', 'Like a marker pen.'],
].map(([variant, name, note]) => look(name, note, `<p>Read the ${link('ROM mapping guide', '/docs/mapping/', { variant })} first.</p>`, `link('ROM mapping guide', '/docs/mapping/', { variant: '${variant}' })`)))}

<h2 id="dividers">Dividers</h2>${looks([
    ['plain', 'A. Line', 'In use.'], ['pins', 'B. Gold pins', 'The pins of the chip.'], ['stripe', 'C. Map stripe', 'The colours of the ROM maps.'],
].map(([variant, name, note]) => look(name, note, divider({ variant }), `divider({ variant: '${variant}' })`)))}

<h2 id="focus">Focus and selection</h2>${looks([
    look('A. Solid', 'In use.', '<p><a class="focus-solid" href="/docs/">Docs</a></p>', ':focus-visible, in site.css'),
    look('B. Dashed', 'Press Tab here to see it on the second link as well.', '<p data-focus="dashed"><a class="focus-dashed" href="/docs/">Docs</a> &nbsp; <a href="/games/">Games</a></p>', '<body data-focus="dashed">'),
    look('C. Gold selection', 'Select this text to try it.', '<p data-selection="gold"><span class="selected">Selected text looks like this</span>, and this is not selected.</p>', '<body data-selection="gold">'),
])}

<h2 id="cards">Game cards</h2>
<div class="look wide"><h3>A. Covers</h3><p class="fine">In use.</p>${gameCards(some, { level: 4 })}<details><summary>Code</summary><pre><code>gameCards(games, { variant: 'plain' })</code></pre></details></div>
<div class="look wide"><h3>B. Cartridges</h3><p class="fine">The cartridge lifts under the mouse, and its shadow grows. The state of each region is on the label.</p>${gameCards(some, { variant: 'cartridge', level: 4 })}<details><summary>Code</summary><pre><code>gameCards(games, { variant: 'cartridge' })</code></pre></details></div>
<div class="look wide"><h3>C. Save-file menu</h3><p class="fine">The arrow keys move the cursor once a row has the focus. Many games fit on one phone screen.</p>${gameCards(games, { variant: 'menu', level: 4 })}<details><summary>Code</summary><pre><code>gameCards(games, { variant: 'menu' })</code></pre></details></div>

<h2 id="menus">Phone menus</h2><p>These are real pages in a phone-sized frame. Open one and make the window narrow to try it alone; on a wide screen all three show the usual row.</p>
<div class="looks three">${MENU_LOOKS.map(([menu, name, note]) => `<div class="look"><h3>${name}</h3><p class="fine">${note} <a href="/style-guide/menu-${menu}/">Open as a page</a></p><iframe class="phone" src="/style-guide/menu-${menu}/" title="Phone menu ${name}" loading="lazy"></iframe><details><summary>Code</summary><pre><code>${esc(`siteHeader(NAV, { menu: '${menu}' })`)}</code></pre></details></div>`).join('')}</div></div>`,
    });

    const back = '<p class="wrap page"><a href="/style-guide/">Back to the style guide</a></p>';
    for (const [variant, name, theme] of HERO_LOOKS) page(`/style-guide/hero-${variant}/`, { ...parts, title: `Hero ${name}`, theme, body: `${hero(cover, { variant })}${back}` });
    // Links leave the phone frame of the guide, instead of loading the site inside it
    for (const [menu, name, note] of MENU_LOOKS) page(`/style-guide/menu-${menu}/`, {
        ...parts, title: `Phone menu ${name}`, theme: 'navy', menu, current: '/games/', styles: [...parts.styles, '/style-guide.css'], scripts: `${parts.scripts}\n<base target="_parent">`,
        body: `<div class="wrap page"><h1>Take a SNES game apart.</h1><p>Open-source tools that turn your own ROM into readable assembly, text and graphics.</p><p>${button('Browse the games', '/games/')}</p><p>${note}</p>${gameCards(some)}</div>${back}`,
    });
}
