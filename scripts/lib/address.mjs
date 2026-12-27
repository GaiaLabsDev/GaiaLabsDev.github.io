// The SNES address map, at /address/. The page is made here, static/address/ makes it work: map.js has the arithmetic, notes.js the texts that follow the settings.
import { button } from '../../theme/parts.mjs';
import { sizeName } from '../../static/address/notes.js';
import { esc, exploreUrl, table } from './util.mjs';

const SIZES = [.25, .5, .75, 1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8];
/** One preset for each game: its first region, as config.json describes the cartridge */
export function presets(games) {
    return games.map(g => {
        const r = g.regions[0], layout = r.config.memoryMode, size = r.map.size / 1048576;
        if (!['Lo', 'Hi'].includes(layout) || !SIZES.includes(size) || size > 4) throw new Error(`/address/ has no layout ${layout} with ${size} MiB, which ${r.title} needs`);
        return { id: g.id, title: g.title, rom: r.title, href: `/games/${g.id}/`, layout, size, fast: r.config.cpuMode === 'Fast' };
    });
}

const field = (label, control) => `<label>${label}${control}</label>`;
const text = id => `<input id="${id}" autocomplete="off" spellcheck="false" autocapitalize="characters">`;
const select = (id, options) => `<select id="${id}" autocomplete="off">${options.map(([value, name, more = '']) => `<option value="${value}"${more}>${name}</option>`).join('')}</select>`;
const check = (id, label) => `<label class="check"><input type="checkbox" id="${id}" autocomplete="off">${label}</label>`;
const note = (title, list) => `<div class="note"><h3>${title}</h3>${list.map(([label, words]) => `<p><span class="label">${label}</span>${words}</p>`).join('')}</div>`;

export function address({ page, crumbs, games }) {
    const data = p => Object.entries({ title: p.title, rom: p.rom, href: p.href, layout: p.layout, size: p.size, fast: p.fast }).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
    page('/address/', {
        title: 'SNES address map', section: 'Projects', current: '/projects/', styles: ['/address/page.css'], scripts: '\n<script src="/address/page.js" type="module"></script>',
        description: 'Turn a file offset into a SNES address and back, for LoROM, HiROM and ExHiROM. With every mirror on a map of all 256 banks, Game Genie and Pro Action Replay codes, and pointer bytes.',
        body: `<div class="address"><section class="gl-deep convert" aria-labelledby="top"><div class="wrap">${crumbs([['/projects/', 'Projects']])}<h1 id="top">SNES address map</h1>
<p class="lead">Type a file offset, a SNES address or a cheat code. The others follow, and the map shows every place the game can read that byte.</p>
<noscript><p>The converter needs JavaScript. The notes on <a href="#cheats">cheat codes</a> and <a href="#compare">the three layouts</a> can be read without it.</p></noscript>
<div class="fields">${field('Game or layout', select('game', [['', 'My own settings'], ...presets(games).map(p => [p.id, esc(p.title), data(p)])]))}${field('Layout', select('layout', [['Lo', 'LoROM'], ['Hi', 'HiROM'], ['Ex', 'ExHiROM']]))}${field('ROM size', select('size', SIZES.map(n => [n, sizeName(n * 1024)])))}${check('fast', 'FastROM banks')}${check('head', 'File has a 512-byte copier header')}</div>
<div class="fields big main" style="--field:15rem">${field('SNES address', text('snes'))}${field('File offset', text('file'))}</div>
<p id="say" class="says-so" role="status"></p>
<h2 id="codes">Cheat codes</h2>
<p>Type a Game Genie or Action Replay code to decode it, or type a value to make both codes for the address above. A decoded address becomes the current address, so the file offset, map and mirrors follow it.</p>
<div class="fields big" style="--field:15rem">${field('Game Genie', text('gg'))}${field('Pro Action Replay', text('par'))}${field('Value byte', text('val'))}</div>
<p id="code-say" class="says-so" role="status"></p>
<div class="beside"><p><span class="label">Game Genie</span><span id="gg-note"></span></p><p><span class="label">Pro Action Replay</span><span id="par-note"></span></p></div>
<p class="fine">What each setting means, and which header bytes give it away, is under <a href="#why">Your settings, explained</a>. How each kind of cheat code works is under <a href="#cheats">About the cheat codes</a>.</p></div></section>

<section class="wrap" id="map"><h2>Same colour, same place in the ROM</h2>
<div class="banks gl-deep"><p id="over">Banks run left to right, addresses $0000 to $FFFF top to bottom. Click anywhere to look it up.</p>
${[0, 64, 128, 192].map(from => { const name = n => `$${n.toString(16).toUpperCase().padStart(2, '0')}`; return `<div class="row"><span>${name(from)} to ${name(from + 63)}</span><div class="bank" data-from="${from}"></div></div>`; }).join('\n')}
<ul class="key">${[['rom', 'ROM, from start to end'], ['ram', 'Work RAM'], ['reg', 'Hardware registers'], ['save', 'Save RAM'], ['none', 'Empty, or depends on the board']].map(([c, name]) => `<li><i class="${c}"></i>${name}</li>`).join('')}</ul></div>
<h2 id="mirrors-title">Mirrors</h2><p>Every address that reads this byte, grouped by the kind of mirror it is. Press one to make it the current address.</p><div id="mirrors"></div></section>

<section class="wrap beside" id="pointers"><div><h2>Pointer bytes</h2><p id="long" class="bytes"></p><p>A 24-bit pointer to this address, low byte first. Search the ROM for these in a hex editor.</p><button id="copy-long" class="gl-button quiet small">Copy bytes</button></div>
<div><h2>16-bit pointer</h2><p id="short" class="bytes"></p><p>The same without the bank, for tables whose bank is set elsewhere.</p></div></section>

<section class="wrap" id="cheats"><h2>About the cheat codes</h2><p>The code fields are at the top of the page, under the address fields. These notes explain how each kind of code works and where it can fail.</p>
<div class="beside">${note('Game Genie', [
    ['What it is', 'Galoob’s adapter sits between the cartridge and the console. Each code swaps one byte that the console reads from the cartridge at one address, and it holds up to five codes at a time.'],
    ['How the code is written', 'Eight characters, <code>XXXX-XXXX</code>. Each character is a hex digit in a shuffled alphabet: D F 4 7 0 9 1 5 6 B C 8 A 2 3 E stand for 0 to F. After that swap, the first two digits are the new value and the last six are the address, with its 24 bits put back in order from the pattern <code>ijkl qrst opab cduv wxef ghmn</code> to <code>abcd efgh ijkl mnop qrst uvwx</code>.'],
    ['When to use it', 'For changing game code or data in ROM: a branch that takes away a life, a damage table, a starting value. It suits one-byte patches that should be there from power-on.'],
    ['Limits', 'It only sees reads from the cartridge, so it cannot change work RAM at $7E and $7F or the copies at $00 to $3F, $0000 to $1FFF, which live inside the console. On a real adapter the code only fires when the game reads that exact 24-bit address, so the mirror matters: a FastROM game usually reads through banks $80 and up. Many emulators patch the ROM byte itself, which covers every mirror, so a code can work in an emulator and not on a cartridge.'],
])}${note('Pro Action Replay', [
    ['What it is', 'Datel’s cheat cartridge. It writes each code’s value into memory once every frame, so a value the game keeps changing, such as lives, health or money, stays where you put it.'],
    ['How the code is written', 'Eight plain hex digits, no scrambling: the first six are the address and the last two the value. <code>7E0DBE63</code> writes $63 to $7E:0DBE, the lives counter in Super Mario World.'],
    ['When to use it', 'For work RAM, at $7E:0000 to $7F:FFFF or the copy at $00 to $3F, $0000 to $1FFF. That is where games keep the numbers that change as you play, and the Game Genie cannot reach them.'],
    ['Limits', 'The first model holds only a few codes; the Pro Action Replay 2 holds many more and adds a search for finding new ones. Codes that point into ROM are treated by emulators such as Snes9x and bsnes as a ROM patch, the same as a Game Genie code; how a real cartridge handles them depends on the model, so a RAM address is the safe choice.'],
])}</div></section>

<section class="wrap" id="why"><h2>Your settings, explained</h2><p>These notes follow the choices at the top of the page. Each one says when that form is used, why, and which bytes in the ROM header give it away.</p><div class="beside" id="notes"></div>
<h2 id="compare">The three layouts side by side</h2><div id="layouts">${table(['Layout', 'Map mode at $FFD5', 'Header in the file', 'ROM in each bank', 'Largest ROM', 'Save RAM, usually', 'Games that use it'], [
    ['LoROM', '$20, or $30 with FastROM', '0x007FC0', '32 KiB, at $8000 to $FFFF', '4 MiB', '$70 to $7D, $0000 to $7FFF, sometimes copied at $F0 to $FF', 'Super Mario World, A Link to the Past, Super Metroid'],
    ['HiROM', '$21, or $31 with FastROM', '0x00FFC0', '64 KiB in banks $C0 to $FF', '4 MiB', '$20 or $30 and up, $6000 to $7FFF', 'Chrono Trigger, Final Fantasy VI, Secret of Mana, Illusion of Gaia'],
    ['ExHiROM', '$25, or $35 with FastROM', '0x40FFC0', '64 KiB in banks $C0 to $FF and $40 to $7D', '8 MiB', '$80 to $BF, $6000 to $7FFF', 'Tales of Phantasia, Daikaijuu Monogatari II, and large ROM hacks'],
])}</div></section>

<section class="wrap" id="convert-list"><h2>Convert a list</h2><div class="beside list"><div><label for="list">One address or code on each line</label><textarea id="list" autocomplete="off" spellcheck="false"></textarea>
<div class="fields">${field('The list holds', select('dir', [['snes', 'SNES addresses'], ['file', 'File offsets'], ['gg', 'Game Genie codes'], ['par', 'Pro Action Replay codes']]))}</div><p><button id="copy-list" class="gl-button quiet small">Copy as tab-separated text</button></p></div>
<div class="scroll" id="list-table"><table><thead><tr id="list-head"></tr></thead><tbody id="list-out"></tbody></table></div></div></section>

<section class="wrap" id="limits"><h2>What it leaves out</h2><p>The page reads no ROM and sends nothing anywhere. Your settings stay in this browser.</p><p>Save RAM, the lower half of LoROM banks $40 to $6F, and repeats of ROMs with uneven sizes depend on the cartridge board; the map shows the usual case. ExLoROM and enhancement chips such as SA-1 are not covered. Code formats follow the decoders in Snes9x and bsnes. References: SNESdev Wiki, <a href="https://snes.nesdev.org/wiki/HiROM">memory map</a> and <a href="https://snes.nesdev.org/wiki/ROM_header">ROM header</a>.</p><p class="gl-actions">${button('Open the ROM explorer', '', exploreUrl())}${button('Browse the games', 'quiet', '/games/')}</p></section></div>`,
    });
}
