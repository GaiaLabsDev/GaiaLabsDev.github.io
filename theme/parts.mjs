// The parts as functions that return HTML. One element and one class per part, wherever that is possible; decoration is CSS. Other sites write the same classes by hand.
import { THEMES } from './tokens.mjs';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cls = (...names) => names.filter(Boolean).join(' ');
/** For <head>, before the style sheets: puts the stored theme on <html> before the first paint */
export const early = `{const m=/(?:^|; )gaia-theme=(${Object.keys(THEMES).join('|')})(?:;|$)/.exec(document.cookie);if(m)document.documentElement.dataset.theme=m[1]}`;

/** @param look nothing for gold, or sea, land, ember, paper, quiet; add 'small' */
export const button = (text, look = '', href) => href ? `<a class="${cls('gl-button', look)}" href="${esc(href)}">${text}</a>` : `<button class="${cls('gl-button', look)}">${text}</button>`;
/** @param tone ok, open or stop */
export const tag = (text, tone = '') => `<span class="${cls('gl-tag', tone)}">${text}</span>`;
export const meter = (text, percent, tone = '') => `<span class="${cls('gl-meter', tone)}" style="--n:${percent.toFixed(1)}%">${text}</span>`;
/** Several meters side by side, each short @param list [text, percent] */
export const meters = list => `<div class="gl-meters">${list.map(([text, percent]) => meter(text, percent)).join('')}</div>`;
/** @param art an <svg> or <img> that fills the label @param face what stands on the shell */
export const cartridge = (art, face, href) => href ? `<a class="gl-cart" href="${esc(href)}">${art}${face}</a>` : `<div class="gl-cart">${art}${face}</div>`;
/** @param tone nothing for a note, or good, warn, stop, game (the navy text window) */
export const box = (name, html, tone = '') => `<div class="${cls('gl-window', tone, tone === 'game' && 'gl-deep')}"><strong>${name}</strong>${html}</div>`;
export const choices = (list, label) => `<nav class="gl-choices" aria-label="${esc(label)}">${list.map(([href, text]) => `<a href="${esc(href)}">${text}</a>`).join('')}</nav>`;
/** @param nav [address, text] @param current address of the item to mark @param url address of this page @param theme folder of the theme */
export const header = (nav, { url, current, theme = '/theme' } = {}) => `<header class="gl-bar"><a href="/"><img src="${theme}/logo.svg" width="215" height="39" alt="GaiaLabs"></a>
<button class="gl-button small" popovertarget="gl-menu">Menu</button>
<nav id="gl-menu" aria-label="Main" popover>${nav.map(([href, text]) => `<a href="${esc(href)}"${href === current ? ` aria-current="${href === url ? 'page' : 'true'}"` : ''}>${text}</a>`).join('')}</nav></header>`;
/** Hidden until theme.js runs, because it does nothing without it */
export const picker = `<label hidden>Theme <select data-gl-picker><option value="auto">Like my computer</option>${Object.entries(THEMES).map(([id, t]) => `<option value="${id}">${t.name}</option>`).join('')}</select></label>`;
