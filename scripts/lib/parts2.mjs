// The parts of the second style guide (/style-guide-2/), as functions that return HTML. Styles: static-guides/parts2.css, scripts: static-guides/parts2.js.
// They stand alone: components.mjs and the first style guide do not use them, and no page of the site does yet.
import { join } from 'node:path';
import { mapSvg } from './games.mjs';
import { esc, read } from './util.mjs';

const shapes = file => [...read(join(import.meta.dirname, '../../static-guides', file)).matchAll(/ d="([^"]+)"/g)].map(m => m[1]);
const [pins, chip, sea, land] = shapes('logo-for-light.svg'), small = shapes('favicon.svg');
const path = (name, d, more = '') => `<path style="fill:var(--${name})${more}" d="${d}"/>`;
const body = d => path('l-chip', d, ';stroke:var(--l-edge,transparent);stroke-width:var(--l-edge-width,3)');
const ring = '<circle cx="64" cy="64" r="47" style="fill:var(--l-ring,transparent)"/>';
const earth = `${path('l-pin', pins)}${body(chip)}${ring}${path('l-sea', sea)}${path('l-land', land)}`;
// The word in each face of Cut Mono (scripts/cut-mono.mjs); --word-<face> shows the one that is picked
const words = Object.entries(JSON.parse(read(join(import.meta.dirname, 'wordmark.json')))).map(([face, { d }]) => `<g style="display:var(--word-${face},none)">${[46, 23].map(o => `<g transform="translate(${o} ${o})">${path('l-word-shade', d)}</g>`).join('')}${path('l-word', d)}</g>`).join('');
/** Once per page. The colours are custom properties, so [data-logo] and [data-theme] can change every logo below them */
export const sprite = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="logo" viewBox="-4 -4 749 136">${earth}<g transform="translate(146.7 107) scale(.1194)">${words}</g></symbol><symbol id="mark" viewBox="-3 0 134 128">${earth}</symbol><symbol id="mark-small" viewBox="0 0 128 128">${path('l-pin', small[0])}${body(small[1])}${ring}${path('l-sea', small[2])}${path('l-land', small[3])}</symbol></svg>`;
export const logo = '<svg class="logo" width="215" height="39" role="img" aria-label="GaiaLabs"><use href="#logo"/></svg>';
export const mark = (size, name = 'mark') => `<svg class="mark" width="${size}" height="${size}" aria-hidden="true"><use href="#${name}"/></svg>`;

export const cursor = '<i class="cursor" aria-hidden="true"></i>';
/** @param look 'main' (the colour picked for the main action), or gold, sea, land, ember, ink, paper; add 'quiet', 'chip' or 'small' */
export const button = (text, look = 'main', { href, attrs = '' } = {}) => href ? `<a class="b ${look}" href="${esc(href)}" ${attrs}><span>${text}</span></a>` : `<button type="button" class="b ${look}" ${attrs}><span>${text}</span></button>`;

export const STATUS = { report: ['ok', 'byte-exact'], readme: ['ok', 'byte-exact'], unfinished: ['open', 'unfinished'], unknown: ['', 'not stated'] };
export const tag = (text, tone = '') => `<span class="tag2 ${tone}">${text}</span>`;
export const regionTag = r => tag(`${r.name}: ${STATUS[r.test][1]}`, STATUS[r.test][0]);
export const regionTags = g => `<span class="tags">${g.regions.map(regionTag).join('')}</span>`;
/** Percent of the ROM that has a type in the map; filler counts as not mapped */
export const mapped = r => 100 * (1 - r.map.totals[0] / r.map.size);
export const meter = (r, { big } = {}) => `<span class="meter2 ${big ? 'big' : ''} ${STATUS[r.test][0]}"><span class="blocks" style="--n:${mapped(r).toFixed(1)}%" aria-hidden="true"></span><span>${r.name}: ${Math.floor(mapped(r))}% mapped</span></span>`;
export const pinsRow = (text = '') => text ? `<div class="pins2 named"><span>${text}</span></div>` : '<hr class="pins2">';

// ---- Game cards and cartridges ----
const mapOf = g => mapSvg(g.regions[0].map);
const CARDS = {
    cover: (g, h) => `<li><a class="cover" href="/games/${g.id}/">${mapOf(g)}<h${h}>${esc(g.title)}</h${h}></a>${regionTags(g)}</li>`,
    edge: (g, h) => `<li class="cartbox"><a class="cart edge" href="/games/${g.id}/">${mapOf(g)}<span class="face"><h${h}>${esc(g.title)}</h${h}>${regionTags(g)}</span></a></li>`,
    sleeve: (g, h) => `<li class="cartbox"><a class="cart edge light" href="/games/${g.id}/">${mapOf(g)}<span class="face"><h${h}>${esc(g.title)}</h${h}>${regionTags(g)}</span></a></li>`,
};
export const cards = (games, look = 'cover', level = 3) => `<ul class="cards2 ${look}" data-look="${look}">${games.map(g => CARDS[look](g, level)).join('')}</ul>`;
/** Hero B: one game of a large list, or the head of its page */
export const gameHero = (g, { level = 2, text = '', look = 'main' } = {}) => `<article class="game-hero"><div><h${level} class="title">${esc(g.title)}</h${level}>${text}<p class="meters">${g.regions.map(r => meter(r)).join('')}</p><p class="actions">${button('Open the map', look, { href: `/games/${g.id}/` })}${g.docs.length ? `<a class="l" href="/games/${g.id}/docs/">Read the docs</a>` : ''}</p></div>
<div class="cartbox"><div class="cart big">${mapSvg(g.regions[0].map, `Map of the ${g.title} ROM, coloured by what it holds`)}<div class="face">${regionTags(g)}</div></div></div></article>`;

// ---- Dialog boxes ----
/** @param tone info, good, warn, stop or game (the navy text window) */
export const box = (html, { tone = 'info', name = '', attrs = '' } = {}) => `<div class="window ${tone}" ${attrs}>${name && `<b class="plate2">${name}</b>`}${html}</div>`;
export const modal = (id, name, html, tone = 'game') => `<dialog class="window ${tone}" id="${id}" aria-labelledby="${id}-name"><b class="plate2" id="${id}-name">${name}</b>${html}<i class="ring" aria-hidden="true"></i></dialog>`;
export const choices = (list, label) => `<nav class="choices" data-cursor-menu aria-label="${esc(label)}">${list.map(([href, text]) => `<a href="${href}">${cursor}${text}</a>`).join('')}</nav>`;

// ---- Header. `data-menu` on <html> says what the menu becomes on a phone: "full" (a screen) or "window" (a box at the thumb) ----
export const header = (nav, { url, current } = {}) => `<header class="bar"><div class="wrap"><a class="brand" href="/">${logo}</a>
<button class="b gold small menu-toggle" type="button" popovertarget="menu"><span><i class="when-closed">Menu</i><i class="when-open">Close</i></span></button>
<nav aria-label="Main" id="menu" popover>${nav.map(([href, text]) => `<a href="${href}"${href === current ? ` aria-current="${href === url ? 'page' : 'true'}"` : ''}>${cursor}${text}</a>`).join('')}<button class="b quiet small menu-close" type="button" popovertarget="menu" popovertargetaction="hide"><span>Close</span></button></nav></div></header>`;

// ---- Hero A, for the landing page ----
export const landingHero = (g, legend, level = 1) => `<section class="landing deep"><div class="wrap"><h${level} class="title">Take a SNES game apart.<br> Put it back together.</h${level}>
<p>GaiaLabs makes open-source tools that turn your own ROM into readable assembly, text and graphics, and build a working ROM from them again.</p><p class="actions">${button('Browse the games', 'main', { href: '/games/' })}${button('Get started', 'quiet', { href: '/docs/getting-started/' })}</p></div>
${mapSvg(g.regions[0].map, `Map of the ${g.title} ROM: every column is a bank of 64 KiB, coloured by what it holds`, { byBank: true })}<div class="wrap">${legend}<p class="fine">This is ${esc(g.title)}, drawn from its map in gaia-games.</p></div></section>`;

// ---- What can be picked. The first one with a fourth value is the default; the value is its label ----
export const PICKS = {
    theme: ['Theme', [
        ['harbor', 'Harbor', 'The navy bar of Brand navy over the mist of Daybreak. A sky line joins the two, and panels are a step lighter than the page, never white.', 'Your pick'],
        ['shoreline', 'Shoreline', 'Sand instead of mist. Warm paper under navy ink; the maps stand out most here.'],
        ['night', 'Night shift', 'Kept as it was, for readers who use a dark screen.'],
    ]],
    logo: ['Logo', [
        ['deep', 'Deep chip', 'Navy chip with a sky edge, so the Earth is the brightest thing in it.'],
        ['halo', 'Halo', 'A deeper blue chip, with a white ring of atmosphere around the Earth.'],
        ['living', 'Living Earth', 'Green land on a pale sea. The most like a planet, and the map colour for text.'],
        ['gold', 'Gold board', 'Gold chip, blue pins. The loudest at small sizes.'],
        ['dawn', 'Dawn', 'A darker chip and a paler sea. The smallest step from today.', 'Your pick'],
        ['now', 'As it is now', 'Mid-blue on mid-blue: the Earth and the chip have nearly the same brightness.'],
    ]],
    face: ['Headline font', [
        ['boldwide', 'Bold Wide', 'Letters 2 px wider and strokes 1 px thicker at 32 px than today.', 'Your pick'],
        ['wide', 'Wide', 'Letters 1.5 px wider at 32 px, with the same gap and the same strokes.'],
        ['bold', 'Bold', 'Thicker strokes in the cell of today. Lines keep their length, but the holes get small.'],
        ['regular', 'As it is now', 'Narrow letters with a gap almost as wide as a stroke, which is why it looks thin.'],
    ]],
    head: ['Headline shadow', [
        ['step', 'Step', 'Closest to the shadow in the font.'],
        ['long', 'Long', 'Deeper, like a title screen. Section headings get a shorter one, so it does not run into the next letter.', 'Your pick'],
        ['split', 'Split', 'A gap between letter and shadow. Crisp at small sizes.'],
        ['none', 'None', 'Only the cut corners.'],
    ]],
    copy: ['Text font', [
        ['atkinson', 'Atkinson Hyperlegible Next', 'Made so that no two characters look alike: 0 and O, 1, l and I, 8 and B. That is the daily problem of ROM addresses, and it stays calm over long pages.', 'Your pick'],
        ['plex', 'IBM Plex Sans', 'Squared curves that echo the cut corners of the headings. The most technical voice.'],
        ['source', 'Source Sans 3', 'Quiet and narrow. Fits the most words on a line, good for wide tables.'],
        ['literata', 'Literata', 'A serif for reading books on screens. Best for stories and history, less so for reference tables.'],
        ['chakra', 'Chakra Petch', 'A wild card with cut corners of its own. Fine for short captions; tiring beyond a paragraph.'],
        ['system', 'Segoe UI, as it is now', 'Nothing to load, but every computer shows a different font.'],
    ]],
    code: ['Code font', [
        ['consolas', 'Consolas', 'What programmers on Windows know. It comes with Windows and may not be served by a website, so other computers get the second choice.', 'Your pick'],
        ['jetbrains', 'JetBrains Mono', 'Free to serve from the site, so it can stand in on Mac, Linux and phones.', 'Second choice'],
        ['cut', 'Cut Mono Code', 'The headline font with thin strokes. Kept for short labels and later use.'],
    ]],
    size: ['Text size', [['17', '17 px, as it is now', ''], ['18', '18 px', '', 'Your pick'], ['19', '19 px', '']]],
    main: ['Main button', [
        ['gold', 'Gold', 'The one bright thing on the page. Keep it to one per view.', 'Your pick'],
        ['sea', 'Sea', 'Calmer. For tools and forms with several actions.'],
        ['land', 'Land', 'For build, run and apply.'],
        ['ember', 'Ember', 'For actions that remove or overwrite.'],
        ['ink', 'Ink', 'Neutral and strong. Turns light on Night shift.'],
        ['paper', 'Paper', 'The second button beside any of these.'],
    ]],
    link: ['Links', [
        ['gold', 'Gold line', 'B from the first guide, now with a response: the line rises and fills the word like a marker.'],
        ['pins', 'Pins', 'The gold line cut into chip pins. They close up into one line under the mouse.'],
        ['sweep', 'Sweep', 'A thin line at rest; gold runs along it from the left.'],
        ['tint', 'Blue and gold', 'Blue text on the gold line. The easiest to spot in dense documents.', 'Your pick'],
    ]],
    focus: ['Focus', [
        ['parts', 'Light and frame', 'Words light up, boxes get a frame. Links and menu lines turn gold, like the selected line of a game menu. Buttons, cards and fields get one solid frame with the cut corners of the buttons.'],
        ['frame', 'Cut frame', 'The solid frame on everything, words too. The quietest choice, and the easiest to keep consistent.'],
        ['marker', 'Map cursor', 'A thin frame, and an arrow that points from above, like the cursor of a world map. It drops in at every stop. In a menu, the menu’s own arrow does this job.', 'Your pick'],
        ['socket', 'Socket', 'The dashed look from before.'],
    ]],
    card: ['Game cards', [
        ['cover', 'A. Covers', 'As in the first guide, with the new tags. The map has the page to itself.'],
        ['edge', 'B2. Edge to edge', 'The cartridge without its inner box: the map runs to the edge, and the name sits on the shell.', 'Your pick'],
        ['sleeve', 'B3. Light shell', 'The same build in the panel colour. Softer when many stand side by side.'],
    ]],
    menu: ['Phone menu', [
        ['full', 'B. Full screen', 'The menu takes the colours of the theme and the whole screen.'],
        ['window', 'B2. Text window', 'A game text window opens at the thumb, and the page stays in view behind it.', 'Your pick'],
    ]],
};
/** The cards in every look; the picked one shows */
export const pickedCards = (games, level = 3) => `<div class="picked-card">${PICKS.card[1].map(([look]) => cards(games, look, level)).join('')}</div>`;
export const DEFAULTS = Object.fromEntries(Object.entries(PICKS).map(([key, [, list]]) => [key, (list.find(o => o[3]) ?? list[0])[0]]));
