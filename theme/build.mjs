// Writes the theme as plain files: node build.mjs <folder>. The site build calls buildTheme() itself.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { early } from './parts.mjs';
import { contrast, DEEP, FIXED, FIXED_PAIRS, LOGO, PAIRS, THEMES } from './tokens.mjs';

const here = import.meta.dirname, read = f => readFileSync(join(here, f), 'utf-8').replace(/\r\n/g, '\n');
const list = colours => Object.entries(colours).map(([k, v]) => `--gl-${k}:${v}`).join(';');
const block = (selector, { colours, scheme }) => `${selector}{${list(colours)};color-scheme:${scheme}}`;

export function tokensCss() {
    const bad = [...Object.entries({ ...THEMES, deep: { colours: DEEP } }).map(([id, t]) => [id, t.colours, PAIRS]), ['fixed', FIXED, FIXED_PAIRS]].flatMap(([id, c, pairs]) => pairs.filter(([a, b, least]) => contrast(c[a], c[b]) < least).map(([a, b, least]) => `${id}: ${a} on ${b} is ${contrast(c[a], c[b]).toFixed(2)} to 1, it needs ${least}`));
    if (bad.length) throw new Error(`Colours that are hard to read:\n  ${bad.join('\n  ')}`);
    return `/* Made by theme/build.mjs from theme/tokens.mjs. No data-theme on <html> means: Harbor, or Night shift on a dark computer */
:root{${list(FIXED)};--gl-cut:polygon(6px 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%,0 6px);--gl-head-line:1.1}
${block(':root,[data-theme=harbor]', THEMES.harbor)}
@media(prefers-color-scheme:dark){${block(':root:not([data-theme])', THEMES.night)}}
${block('[data-theme=shoreline]', THEMES.shoreline)}
${block('[data-theme=night]', THEMES.night)}
${block('.gl-deep', { colours: DEEP, scheme: 'dark' })}
`;
}
/** For Tailwind 4: bg-gl-raised, text-gl-ink, font-gl-head ... */
const tailwind = () => `/* Made by theme/build.mjs. Import after tokens.css and fonts.css */\n@theme inline{${Object.keys({ ...FIXED, ...THEMES.harbor.colours }).map(k => `--color-gl-${k}:var(--gl-${k})`).join(';')};--font-gl-head:var(--gl-head);--font-gl-label:var(--gl-label);--font-gl-copy:var(--gl-copy);--font-gl-code:var(--gl-code)}\n`;

const { earth, small, word } = JSON.parse(read('logo.json')), path = (fill, d) => `<path fill="${fill}" d="${d}"/>`;
const planet = d => ['pin', 'chip', 'sea', 'land'].map((name, i) => path(LOGO[name], d[i])).join('');
const svg = (box, html) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${html}</svg>\n`;
const logo = on => svg('-4 -4 749 136', `${planet(earth)}<g transform="translate(146.7 107) scale(.1194)">${[46, 23].map(o => `<g transform="translate(${o} ${o})">${path(LOGO[on].shade, word)}</g>`).join('')}${path(LOGO[on].word, word)}</g>`);
/** logo.svg is for dark areas, such as the top bar; mark.svg is the Earth chip; icon.svg the same with simpler shapes, for small sizes */
const PICTURES = { 'logo.svg': logo('dark'), 'logo-on-light.svg': logo('light'), 'mark.svg': svg('-3 0 134 128', planet(earth)), 'icon.svg': svg('0 0 128 128', planet(small)) };

export function buildTheme(out) {
    mkdirSync(out, { recursive: true });
    const parts = { 'fonts.css': read('fonts.css'), 'tokens.css': tokensCss(), 'base.css': read('base.css'), 'parts.css': read('parts.css') };
    for (const [name, text] of Object.entries({ ...parts, 'theme.css': Object.values(parts).join('\n'), ...PICTURES, 'tailwind.css': tailwind(), 'early.js': early + '\n', 'theme.js': read('theme.js') })) writeFileSync(join(out, name), text);
    cpSync(join(here, 'fonts'), join(out, 'fonts'), { recursive: true });
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    if (!process.argv[2]) { console.error('Name the folder to write to: node build.mjs out'); process.exit(1); }
    buildTheme(resolve(process.argv[2]));
    console.log(`Theme written to ${resolve(process.argv[2])}`);
}
