// Parts that only this site has. The shared ones are in theme/parts.mjs.
import { button, cartridge, meters, tag } from '../../theme/parts.mjs';
import { mapSvg } from './games.mjs';
import { ladder, milestoneLabel } from './milestones.mjs';
import { day, esc, exploreUrl, share } from './util.mjs';

const SETUP = 'Set up, mapping not started';
export const stageOf = r => r.metrics.stage === 'setup' ? SETUP : 'Started';
export const regionTags = g => `<span class="tags">${g.regions.map(r => r.metrics.stage === 'setup' ? tag(`${r.name}: set up`) : r.test === 'pass' ? tag(`${r.name}: byte-exact`, 'ok') : tag(`${r.name}: started`, 'open')).join('')}${g.regions.filter(r => r.metrics.milestone).map(r => tag(`${r.name}: ${esc(milestoneLabel(r.metrics.milestone))}`)).join('')}</span>`;
/** One row for each region: its name, its stage, how far it is, and when a number last changed. A region that is only set up has no meters */
export const progress = g => g.regions.map(r => {
    const m = r.metrics, known = [['Mapped', m.mapped], ['Accuracy', m.accuracy], ['Named', m.named], ['Documented', m.documented]].filter(([, s]) => s);
    return `<div class="progress"><p><strong>${r.name}</strong> ${m.stage === 'setup' ? SETUP : 'Started'}${m.milestone ? ` · <a href="/games/milestones/">${esc(milestoneLabel(m.milestone))}</a>` : ''}${m.report ? `<span class="fine">Last changed ${day(m.changed)}</span>` : '<span class="fine">Counted from the map alone, not measured yet</span>'}</p>${m.stage === 'setup' ? '' : meters(known.map(([name, [part, of]]) => [`${name} ${share(part, of)}`, of ? 100 * part / of : 0]))}${m.milestone ? ladder(m.milestone) : ''}</div>`;
}).join('');
/** The last 30 entries of the history: Mapped as a line, verified bytes of the ROM as a dashed one */
export function trend({ history }) {
    const list = history.slice(-30), x = i => (i * 88 / (list.length - 1) + 1).toFixed(1), y = n => (23 - 22 * n).toFixed(1);
    if (list.length < 2) return 'No change yet';
    const line = of => list.map((e, i) => `${i ? 'L' : 'M'}${x(i)} ${y(of(e))}`).join(''), at = (e, k) => share(e[k], e.of), [a, b] = [list[0], list.at(-1)];
    return `<svg class="trend" viewBox="0 0 90 24" role="img" aria-label="From ${day(a.date)} to ${day(b.date)}: mapped from ${at(a, 'mapped')} to ${at(b, 'mapped')} of the ROM, verified from ${at(a, 'verified')} to ${at(b, 'verified')}"><path d="${line(e => e.mapped / e.of)}"/><path d="${line(e => e.verified / e.of)}"/></svg>`;
}
export const cover = (g, level = 3) => cartridge(mapSvg(g.regions[0].map), `<h${level}>${esc(g.title)}</h${level}>${regionTags(g)}`, `/games/${g.id}/`);
export const covers = games => `<ul class="covers">${games.map(g => `<li>${cover(g)}</li>`).join('')}</ul>`;
/** One game with its cover: an entry of the game list, or with `head` the top of its own page */
export function game(g, { head, text = '', label = `Map of the ${g.title} ROM, coloured by what it holds` }) {
    const docs = g.docs.length ? `/games/${g.id}/docs/` : '', main = head ? button('ROM contents', '', `/games/${g.id}/map/${g.regions[0].key}/`) : button('Open the map', 'sea', `/games/${g.id}/`), h = head ? 1 : 2;
    return `<${head ? 'header' : 'article'} class="entry"><div><h${h}>${esc(g.title)}</h${h}>${text}${progress(g)}<p class="gl-actions">${main}${head ? button('Explore your ROM', 'quiet', exploreUrl(g, g.regions[0])) : ''}${docs && button('Read the docs', 'quiet', docs)}</p></div>
${cartridge(mapSvg(g.regions[0].map, label), regionTags(g))}</${head ? 'header' : 'article'}>`;
}

// Pictures for what has no map of its own: # is navy, o is white
const ICONS = {
    play: '.##.........|.####.......|.######.....|.########...|.##########.|.##########.|.########...|.######.....|.####.......|.##.........',
    speech: '.##########.|############|##oooooo####|############|##oooooooo##|############|##oooo######|############|.##########.|..###.......|..##........|..#.........',
    pencil: '.........##.|........####|.......oo###|......oooo#.|.....oooo...|....oooo....|...oooo.....|..oooo......|.#ooo.......|.##o........|###.........|##..........',
    flag: '.....####...|.....######.|.....####...|.....#......|.....#......|############|#oooo#ooooo#|#oooo#oo##o#|#o##oooo#oo#|#oo#ooooooo#|#oooooo##oo#|############',
    chip: '..#.#..#.#..|.##########.|##oooooooo##|.#oooooooo#.|##oo####oo##|.#oo####oo#.|.#oo####oo#.|##oo####oo##|.#oooooooo#.|##oooooooo##|.##########.|..#.#..#.#..',
    cartridge: '.##########.|############|##oooooooo##|##oooooooo##|##oooooooo##|##oooooooo##|############|############|.##########.|..#.#..#.#..|..#.#..#.#..',
    lens: '..#####.....|.#ooooo#....|#ooooooo#...|#oo#oooo#...|#o#ooooo#...|#ooooooo#...|.#ooooo#....|..######....|.......###..|........###.|.........###|..........##',
    tiles: '###.ooo.###|###.ooo.###|###.ooo.###|...........|ooo.###.ooo|ooo.###.ooo|ooo.###.ooo|...........|###.ooo.###|###.ooo.###|###.ooo.###',
    figure: '....####....|...######...|...#oooo#...|...oooooo...|....oooo....|..########..|.##.####.##.|.oo.####.oo.|....####....|....#..#....|...##..##...|...##..##...',
    listing: '############|#o#o########|############|#o###oooooo#|#oooooooooo#|#oo####oooo#|#oooooooooo#|#oo##o###oo#|#oooooooooo#|############',
    swap: '.......##...|.......####.|###########.|############|###########.|.......####.|.......##...|............|...oo.......|.oooo.......|.ooooooooooo|oooooooooooo|.ooooooooooo|.oooo.......|...oo.......',
    picture: '############|#oooooooooo#|#oooooo##oo#|#oooooo##oo#|#oo#ooooooo#|#o###ooo#oo#|######o###o#|############|############',
};
/** @param kind colour behind it, a key of KINDS */
export function icon(name, kind) {
    const rows = ICONS[name].split('|'), path = c => rows.flatMap((row, y) => [...row.matchAll(new RegExp(`${c}+`, 'g'))].map(m => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`)).join('');
    return `<svg class="icon k-${kind}" viewBox="0 0 ${rows[0].length} ${rows.length}" aria-hidden="true"><path d="${path('#')}"/><path d="${path('o')}"/></svg>`;
}
export const cards = (list, width) => `<ul class="cards"${width ? ` style="--card:${width}"` : ''}>${list.map(card => `<li>${card}</li>`).join('')}</ul>`;
/** A card that is one link */
export const linkCard = (href, title, text, { picture = '', level = 3 } = {}) => `<a class="gl-card" href="${href}">${picture}<h${level}>${title}</h${level}><p>${text}</p></a>`;
