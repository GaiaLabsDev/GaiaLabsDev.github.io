// What a ROM is made of: one kind for each built-in file type of @gaialabs/core (BinType), and those that blocks hold.
// A kind is an entry here, a colour `kind-<id>` in theme/tokens.mjs and a class in static/hub.css.
import { esc } from './util.mjs';

/** `of`: the built-in file types it stands for. `why`: what a game needs it for */
export const KINDS = [
    { id: 'raw', name: 'Not in the map', what: 'Bytes that the map does not mention at all.', why: 'Nobody has got to them yet.' },
    { id: 'unknown', name: 'Not understood yet', what: 'Bytes with a place in the map, but no meaning yet: the types Binary and Unknown.', why: 'They become one of the other kinds when somebody finds out what reads them.' },
    { id: 'mixed', name: 'Filler, not checked', what: 'Marked as unused, but it holds more than one value, and no trace of the running game has shown yet that nothing reads it.', why: 'Leftovers of the makers often look like this. It does not count as mapped until it is checked.' },
    { id: 'code', name: 'Code', of: ['Assembly'], what: '65C816 instructions, and actors: a few bytes of settings with their code behind them.', why: 'The main processor runs it: the engine, the menus, and how each enemy and person behaves.' },
    { id: 'script', name: 'Scripts and events', what: 'Commands in a language of the game’s own, which its code reads one by one.', why: 'Scenes, dialogue and quests are shorter and easier to write this way than as machine code.' },
    { id: 'data', name: 'Tables and records', what: 'Numbers, lists of addresses, and records such as enemies, items, exits and shops.', why: 'The code looks up here what is different from one room, item or enemy to the next.' },
    { id: 'text', name: 'Text', what: 'Dialogue, names and menus, in the character codes of the game.', why: 'It is what the player reads, and what a translation changes.' },
    { id: 'gfx', name: 'Tile graphics', of: ['Bitmap'], what: 'Pixels in tiles of 8 by 8: backgrounds, characters, fonts.', why: 'The SNES draws everything from such tiles. They hold no colours and no places, only shapes.' },
    { id: 'sprite', name: 'Sprite layouts', of: ['Spritemap'], what: 'Which tiles a character or object is put together from, frame by frame, and its animations.', why: 'A figure is larger than one tile, so each pose is a small assembly plan.' },
    { id: 'tileset', name: 'Tile sets', of: ['Tileset'], what: 'Groups of tiles, mostly 2 by 2, that a map places as one block.', why: 'A map of blocks takes a fraction of the space of a map of single tiles.' },
    { id: 'tilemap', name: 'Tile maps', of: ['Tilemap'], what: 'Which block or tile goes where in a room, a screen or the world.', why: 'With the tile set and the graphics it makes the places you walk through.' },
    { id: 'screen', name: 'Full-screen maps', of: ['Meta17'], what: 'A tile map for one fixed screen, stored with a header of 4 bytes.', why: 'Games of Quintet use it for screens such as the inventory.' },
    { id: 'palette', name: 'Palettes', of: ['Palette'], what: 'Colours, 15 bits each, and how they change over time.', why: 'Graphics only say “colour 3”. The palette says which colour that is, so one shape can have many looks.' },
    { id: 'music', name: 'Music', of: ['Music'], what: 'Songs as notes and commands for each channel.', why: 'The sound processor plays them with the samples. Notes take far less space than a recording.' },
    { id: 'sound', name: 'Samples and effects', of: ['Sound'], what: 'Short recordings of instruments, and sound effects.', why: 'Every note and noise starts from one of these.' },
    { id: 'spc', name: 'Sound program', of: ['SoundProgram'], what: 'The program of the second processor, the SPC700, and its tables.', why: 'Sound runs on a computer of its own, which gets its program from the ROM when the game starts.' },
    { id: 'other', name: 'Other files', of: ['Binary'], what: 'Files with a format that is known, at least in part, but fits none of the built-in types, such as the recorded buttons of a demo.', why: 'Each game has formats that no other game has.' },
    { id: 'filler', name: 'Filler', of: ['Filler'], what: 'Unused space, mostly one value repeated to the end of a bank.', why: 'Chips come in fixed sizes, and code and data often may not cross a bank. What is left over stays empty, and a patch can use it.' },
    { id: 'header', name: 'Cartridge header', what: 'The title, size, region and checksum of the game, and the addresses where the processor starts.', why: 'The console reads the start addresses from here. The rest was for the maker, and is used by emulators.' },
];
export const KIND = Object.fromEntries(KINDS.map((k, i) => [k.id, i]));
/** The first three are not mapped, as the metrics count, so nothing can support them */
export const isMapped = k => k > KIND.mixed;
/** The order of legends, bars and tables: what is mapped, then what is not */
export const ORDER = [...KINDS.keys()].filter(isMapped).concat(KIND.mixed, KIND.unknown, KIND.raw);
export const chip = k => `<i class="k-${KINDS[k].id}"></i>${KINDS[k].name}`;

const bare = type => type.replace(/^[&@*^~]+/, '').replace(/[($!].*$/, '');
const BASE = Object.fromEntries(KINDS.flatMap((k, i) => k.id === 'other' ? [] : (k.of ?? []).map(t => [t, i])));
const VIEW = { 'snes-planar': 'gfx', 'mode7-tiles': 'gfx', bgr555: 'palette', 'room-map': 'tilemap', 'mode7-map': 'tilemap', 'snes-tilemap': 'tilemap', metatiles: 'tileset' };

/** The kind of a file: by the built-in type of its file type, then by its view. Core guide 10, "Types" */
export function kindOfFile(name, fileType) {
    if (/^Filler$/.test(name)) return KIND.filler;
    if (/^(Binary|Unknown)$/.test(name)) return KIND.unknown;   // as Mapped counts them
    return BASE[fileType?.type] ?? KIND[VIEW[fileType?.view?.codec]] ?? (/MapStream/.test(name) ? KIND.tilemap : KIND.other);
}
/** Types of block parts are names that each game chose. The first line that fits decides */
const BY_NAME = [
    [/^(Binary|Unknown)$/, 'unknown'], [/^Filler$/, 'filler'], [/^Code$/, 'code'],
    [/Ref(High|Low)?$|[-_]ref$/, 'data'],   // addresses of something, not the thing
    [/palette|(^|[-_])pal[-_]|colou?r/i, 'palette'], [/String|^Text$|Text$/, 'text'],
    [/script|event/i, 'script'],
    [/tile[-_]?set|metatile|tile[-_]?anim|tile[-_]frames|tile[-_]pieces/i, 'tileset'],
    [/tile[-_]?map|room[-_]?map|world[-_]?map/i, 'tilemap'],
    [/sprite|frame[-_]def|anim|effect[-_]frame/i, 'sprite'], [/bitmap|icontiles|graphics/i, 'gfx'],
    [/song[-_]samples|sound|sample|instrument/i, 'sound'], [/song|music/i, 'music'],
];
/** @param structs of the region: one with code in it, such as an actor, is code @param strings its string types */
export function kindOfPart(type, structs = {}, strings = {}) {
    const name = bare(type);
    if (structs[name]?.types?.some(t => /^Code\b/.test(t))) return KIND.code;
    if (Object.hasOwn(strings, name)) return KIND.text;
    return KIND[BY_NAME.find(([test]) => test.test(name))?.[1] ?? 'data'];
}
export const typeName = bare;

const percent = (n, of) => n && 100 * n / of < .05 ? 'under 0.1%' : `${(100 * n / of).toFixed(1)}%`;
/** What a ROM holds as one bar, every kind as wide as its share. The names show on hover and are read out; a table is always near */
export function mix({ totals, size }, title) {
    const list = ORDER.filter(i => totals[i]);
    return `<div class="mix" role="img" aria-label="${esc(title)}: ${list.map(i => `${KINDS[i].name} ${percent(totals[i], size)}`).join(', ')}">${list.map(i => `<i class="k-${KINDS[i].id}" style="--n:${totals[i]}" title="${KINDS[i].name}: ${percent(totals[i], size)}"></i>`).join('')}</div>`;
}
