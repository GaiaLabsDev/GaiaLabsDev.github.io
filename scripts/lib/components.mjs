// The parts of the site, as functions that return HTML. The style guide (/style-guide/) shows every one of them.
// A part with several looks takes `variant`. Its styles are in static-guides/components.css, its small scripts in static-guides/components.js.
import { legend, mapSvg } from './games.mjs';
import { esc } from './util.mjs';

const pick = (variants, name, part) => { if (!Object.hasOwn(variants, name)) throw new Error(`${part}: no variant "${name}", only ${Object.keys(variants).join(', ')}`); return variants[name]; };
const cursor = '<i class="cursor" aria-hidden="true"></i>';

// ---- Logo ----
const LOGO = 'width="203" height="40" alt="GaiaLabs"';
/** @param on 'light' or 'dark' background; without it the logo follows the setting of the reader */
export const logo = on => on ? `<img src="/logo-for-${on}.svg" ${LOGO}>` : `<picture><source srcset="/logo-for-dark.svg" media="(prefers-color-scheme: dark)"><img src="/logo-for-light.svg" ${LOGO}></picture>`;

// ---- Buttons and links ----
export const BUTTONS = { flat: 'btn', cut: 'btn cut', chip: 'btn chip', cursor: 'btn-cursor', line: 'btn line', soft: 'btn soft' };
export const button = (text, href, { variant = 'flat' } = {}) => `<a class="${pick(BUTTONS, variant, 'button')}" href="${esc(href)}">${variant === 'cursor' ? cursor : ''}${esc(text)}</a>`;
export const LINKS = { plain: '', gold: 'link-gold', mark: 'link-mark' };
export const link = (text, href, { variant = 'plain' } = {}) => { const name = pick(LINKS, variant, 'link'); return `<a${name && ` class="${name}"`} href="${esc(href)}">${esc(text)}</a>`; };

// ---- Status of a region ----
export const STATUS = { report: ['ok', 'byte-exact'], readme: ['ok', 'byte-exact'], unfinished: ['open', 'unfinished'], unknown: ['', 'not stated'] };
/** How much of the ROM has a type in the map, in percent. Filler counts as not mapped */
export const mapped = region => Math.floor(100 * (1 - region.map.totals[0] / region.map.size));
const TAGS = {
    plain: (r, [tone, text]) => `<span class="tag ${tone}">${r.name}: ${text}</span>`,
    cut: (r, [tone, text]) => `<span class="tag cut ${tone}">${r.name}: ${text}</span>`,
    // Five blocks only for a byte-exact map; before that, one for each full fifth that is mapped, four at most
    meter: (r, [tone, text]) => { const n = tone === 'ok' ? 5 : Math.min(4, Math.floor(mapped(r) / 20)); return `<span class="meter ${tone}"><span aria-hidden="true">${'<i class="on"></i>'.repeat(n)}${'<i></i>'.repeat(5 - n)}</span>${r.name}: ${tone === 'ok' ? text : `${mapped(r)}% mapped`}</span>`; },
};
export const tag = (region, { variant = 'plain' } = {}) => pick(TAGS, variant, 'tag')(region, STATUS[region.test]);

// ---- Dividers ----
export const DIVIDERS = { plain: '', pins: 'pins', stripe: 'stripe' };
export const divider = ({ variant = 'plain' } = {}) => { const name = pick(DIVIDERS, variant, 'divider'); return `<hr${name && ` class="${name}"`}>`; };

// ---- Game cards ----
const CARDS = {
    plain: (g, h, tags) => `<li><a href="/games/${g.id}/">${mapSvg(g.regions[0].map)}<h${h}>${esc(g.title)}</h${h}></a><p>${g.regions.map(r => tag(r, { variant: tags })).join(' ')}</p></li>`,
    cartridge: (g, h, tags) => `<li><a class="cart" href="/games/${g.id}/"><span class="label paper">${mapSvg(g.regions[0].map)}<h${h}>${esc(g.title)}</h${h}><span class="tags">${g.regions.map(r => tag(r, { variant: tags })).join(' ')}</span></span></a></li>`,
    menu: (g, h) => `<li><a href="/games/${g.id}/">${cursor}${mapSvg(g.regions[0].map)}<span><h${h}>${esc(g.title)}</h${h}><small>${g.regions.map(r => `${r.name} ${STATUS[r.test][1]}`).join(' · ')}</small></span></a></li>`,
};
const CARD_LISTS = { plain: 'class="cards"', cartridge: 'class="cards carts"', menu: 'class="saves" data-cursor-menu' };
/** @param level of the headings @param tags variant of the status tags, for the first two looks */
export const gameCards = (games, { variant = 'plain', level = 3, tags = 'plain' } = {}) => `<ul ${pick(CARD_LISTS, variant, 'gameCards')}>${games.map(g => CARDS[variant](g, level, tags)).join('')}</ul>`;

// ---- Heroes ----
const TITLE = ['Take a SNES game apart.', 'Put it back together.'];
const TEXT = 'open-source tools that turn your own ROM into readable assembly, text and graphics, and build a working ROM from them again.';
const mapLabel = game => `Map of the ${game.title} ROM: every column is a bank of 64 KiB, coloured by what it holds`;
const HEROES = {
    block: (g, h, id) => `<section class="hero-block" aria-labelledby="${id}"><div class="wrap"><h${h} class="hero-title" id="${id}">${TITLE.join('<br> ')}<i class="caret" aria-hidden="true"></i></h${h}>
<p>GaiaLabs makes ${TEXT}</p><p class="actions">${button('Browse the games', '/games/', { variant: 'cut' })} ${button('Get started', '/docs/getting-started/', { variant: 'line' })}</p></div>
${mapSvg(g.regions[0].map, mapLabel(g), { byBank: true })}
<div class="wrap">${legend}<p class="fine">This is ${esc(g.title)}, drawn from its map in gaia-games.</p></div></section>`,
    cartridge: (g, h, id) => `<section class="hero-cart" aria-labelledby="${id}"><div class="wrap"><div class="split"><div><h${h} class="hero-title" id="${id}">${TITLE.join(' ')}</h${h}>
<p>${TEXT[0].toUpperCase() + TEXT.slice(1)}</p><p class="actions">${button('Browse the games', '/games/', { variant: 'chip' })} ${button('Get started', '/docs/getting-started/', { variant: 'soft' })}</p></div>
<div class="cart big"><div class="label paper">${mapSvg(g.regions[0].map, mapLabel(g))}<div class="plate"><b>${esc(g.title)}</b>${tag(g.regions[0])}</div></div></div></div>${divider({ variant: 'pins' })}</div></section>`,
    dialog: (g, h, id) => `<section class="hero-dialog" aria-labelledby="${id}"><div class="dialog"><h${h} class="hero-title" id="${id}">${TITLE.join(' ')}</h${h}>
<p>Bring your own ROM. GaiaLabs turns it into assembly, text and graphics you can read, and builds a working ROM from them again.</p>
${cursorMenu([['/games/', 'Browse the games'], ['/docs/getting-started/', 'Get started'], ['/docs/', 'Read the docs']], 'Start')}<i class="more" aria-hidden="true"></i></div></section>`,
};
/** @param game whose map is drawn @param level of the heading @param id of the heading */
export const hero = (game, { variant = 'block', level = 1, id = 'top' } = {}) => pick(HEROES, variant, 'hero')(game, level, id);
/** Links with the cursor of a game menu. The arrow keys move it (components.js) */
export const cursorMenu = (list, label) => `<nav class="cursor-menu" data-cursor-menu aria-label="${esc(label)}">${list.map(([href, text]) => `<a href="${href}">${cursor}${esc(text)}</a>`).join('')}</nav>`;

// ---- Header with the main menu ----
const icon = path => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${path}</svg>`;
const ICONS = {
    '/games/': icon('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 21v-3M12 21v-3M16 21v-3"/>'),
    '/docs/': icon('<path d="M4 4h10l6 6v10H4z"/><path d="M8 13h8M8 17h6"/>'),
    '/projects/': icon('<path d="M9 3h6M10 3v6l-5 10h14l-5-10V3"/>'),
    '/search/': icon('<circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/>'),
};
/** What the menu becomes on a phone: wrapped lines (now), one sliding row, a full-screen list, a bar at the bottom */
export const MENUS = { wrap: '', row: 'menu-row', button: 'menu-button', bar: 'menu-bar' };
export function siteHeader(nav, { url, current, menu = 'wrap', logoOn } = {}) {
    const name = pick(MENUS, menu, 'siteHeader');
    const items = nav.map(([href, text]) => `<a href="${href}"${href === current ? ` aria-current="${href === url ? 'page' : 'true'}"` : ''}>${menu === 'button' ? cursor : menu === 'bar' ? ICONS[href] ?? '' : ''}${text}</a>`).join('');
    const extra = { row: `<a class="find-icon" href="/search/" aria-label="Search">${ICONS['/search/']}</a>`, button: '<button class="menu-toggle" type="button" popovertarget="menu"><span>Menu</span><span>Close</span></button>' }[menu] ?? '';
    return `<header${name && ` class="${name}"`}><div class="wrap"><a class="brand" href="/">${logo(logoOn)}</a>${extra}
<nav aria-label="Main"${menu === 'button' ? ' id="menu" popover' : ''}>${items}</nav></div></header>`;
}
/** Places that the bar at the bottom has no room for; the footer shows them on a phone instead */
export const outsideBar = nav => nav.filter(([href]) => !ICONS[href]);

// ---- Colour themes: `data-theme` on <html>, or on any part of a page ----
export const THEMES = {
    navy: { name: 'Brand navy', logoOn: 'dark', note: 'Today’s colours, a little bolder: a navy header bar on every page, and gold kept for the one main action.', swatches: [['bg', 'Page'], ['ink', 'Ink'], ['head', 'Navy'], ['code', 'Blue'], ['gfx', 'Gold']] },
    daybreak: { name: 'Daybreak', logoOn: 'light', note: 'The sea of the logo as the page colour. Lighter and friendlier, good for newcomers and the retranslation pages.', swatches: [['bg', 'Page'], ['ink', 'Ink'], ['head', 'Sea'], ['link', 'Land'], ['gfx', 'Gold']] },
    night: { name: 'Night shift', logoOn: 'dark', note: 'Dark first, like an emulator at 2 AM. The shadow font switches to its dark shadow, and light blue carries the links.', swatches: [['bg', 'Page'], ['head', 'Panel'], ['ink', 'Ink'], ['link', 'Links'], ['gfx', 'Gold']] },
};
