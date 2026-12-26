// Parts that only this site has. The shared ones are in theme/parts.mjs.
import { button, cartridge, meter, tag } from '../../theme/parts.mjs';
import { mapSvg } from './games.mjs';
import { esc } from './util.mjs';

const STATE = { report: ['ok', 'byte-exact'], readme: ['ok', 'byte-exact'], unfinished: ['open', 'unfinished'], unknown: ['', 'not stated'] };
/** Percent of the ROM that has a type in the map; filler counts as not mapped */
const mapped = r => 100 * (1 - r.map.totals[0] / r.map.size);
export const regionTags = g => `<span class="tags">${g.regions.map(r => tag(`${r.name}: ${STATE[r.test][1]}`, STATE[r.test][0])).join('')}</span>`;
export const meters = g => g.regions.map(r => meter(`${r.name}: ${Math.floor(mapped(r))}% mapped`, mapped(r), STATE[r.test][0])).join('');
export const cover = (g, level = 3) => cartridge(mapSvg(g.regions[0].map), `<h${level}>${esc(g.title)}</h${level}>${regionTags(g)}`, `/games/${g.id}/`);
export const covers = games => `<ul class="covers">${games.map(g => `<li>${cover(g)}</li>`).join('')}</ul>`;
/** One game with its cover: an entry of the game list, or with `head` the top of its own page */
export function game(g, { head, text = '', label = `Map of the ${g.title} ROM, coloured by what it holds` }) {
    const docs = g.docs.length ? `/games/${g.id}/docs/` : '', main = head ? button('ROM contents', '', `/games/${g.id}/map/${g.regions[0].key}/`) : button('Open the map', 'sea', `/games/${g.id}/`), h = head ? 1 : 2;
    return `<${head ? 'header' : 'article'} class="entry"><div><h${h}>${esc(g.title)}</h${h}>${text}${meters(g)}<p class="gl-actions">${main}${docs && button('Read the docs', 'quiet', docs)}</p></div>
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
/** Three covers on a pile, for the look of the landing page only */
export const pile = games => `<div class="stack" aria-hidden="true">${games.map(g => cartridge(mapSvg(g.regions[0].map), `<strong>${esc(g.title)}</strong>`)).join('')}</div>`;
