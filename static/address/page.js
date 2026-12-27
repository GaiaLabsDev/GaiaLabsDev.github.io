// The page /address/: fields, map, mirrors and list. The arithmetic is in map.js, the longer texts in notes.js, the page itself in scripts/lib/address.mjs.
import { best, bytes, ggDecode, ggEncode, hex, kindOf, look, mirrors, parDecode, parEncode, ramMirrors, read, show } from './map.js';
import { explain, sizeName, WHY } from './notes.js';

const $ = id => document.getElementById(id), KEY = 'gaia-address', LAYOUTS = ['Lo', 'Hi', 'Ex'];
const values = id => [...$(id).options].map(o => o.value);
/** The presets stand in the menu: scripts/lib/address.mjs reads them from the game maps */
const GAMES = Object.fromEntries([...$('game').options].filter(o => o.value).map(({ value: id, dataset: d }) => [id, { title: d.title, rom: d.rom, href: d.href, layout: d.layout, size: d.size, fast: d.fast === 'true' }]));
const START = { game: 'iog', layout: 'Hi', size: '2', fast: true, head: false, at: 0xC3D78A, val: 0xEA, dir: 'snes', list: '$C0:8000\n$83:D78A\n$C1:0200\n$7E:0010\n$00:2100' };

/** What was chosen last time, as far as it still makes sense */
function restore() {
    let old;
    try { old = JSON.parse(localStorage.getItem(KEY)); } catch { /* blocked, or not JSON */ }
    if (!old || typeof old !== 'object') return { ...START };
    const whole = (n, most) => Number.isInteger(n) && n >= 0 && n <= most;
    const fits = { game: v => v === '' || Object.hasOwn(GAMES, v), layout: v => LAYOUTS.includes(v), size: v => values('size').includes(v), fast: v => typeof v === 'boolean', head: v => typeof v === 'boolean', at: v => whole(v, 0xFFFFFF), val: v => whole(v, 0xFF), dir: v => values('dir').includes(v), list: v => typeof v === 'string' };
    const s = Object.fromEntries(Object.entries(START).map(([k, v]) => [k, fits[k](old[k]) ? old[k] : v])), g = GAMES[s.game];
    // The map of a game may have changed since
    return g ? { ...s, layout: g.layout, size: g.size, fast: g.fast } : s;
}
const s = restore();
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* then the next visit starts anew */ } };
const size = () => s.size * 1048576, extra = () => s.head ? 512 : 0, sizeText = () => sizeName(s.size * 1024);
const count = (n, one = 'address', many = 'addresses') => `${n} ${n === 1 ? one : many}`;

// ---- The map ----
const bands = [...document.querySelectorAll('.bank')];
const PARTS = [[0, .5], [.5, 1], [1, 1.5], [1.5, 2], [2, 3], [3, 4], [4, 6], [6, 8]];   // in steps of $2000
function drawMap() {
    for (const el of bands) {
        let r = '';
        for (let i = 0; i < 64; i++) for (const [y, end] of PARTS) {
            const v = look(+el.dataset.from + i << 16 | y * 0x2000, s.layout, size());
            if (v.kind === 'none') continue;
            const at = v.rom / size() * 5, step = Math.min(4, Math.floor(at));
            r += `<rect x="${i}" y="${y}" width="1.03" height="${end - y + .02}" class="${v.rom === undefined ? v.kind : `s${step}`}"${v.rom === undefined ? '' : ` style="--n:${Math.round((at - step) * 100)}%"`}/>`;
        }
        el.innerHTML = `<svg viewBox="0 0 64 8" preserveAspectRatio="none" aria-hidden="true">${r}</svg>`;
    }
}
function pins(all) {
    for (const el of bands) {
        el.querySelectorAll('i').forEach(pin => pin.remove());
        const from = +el.dataset.from;
        for (const a of all.filter(a => a >>> 16 >= from && a >>> 16 < from + 64)) {
            const pin = document.createElement('i');
            pin.classList.toggle('here', a === s.at);
            pin.style.setProperty('--x', `${((a >>> 16) - from + .5) / 64 * 100}%`);
            pin.style.setProperty('--y', `${(a & 0xFFFF) / 65536 * 100}%`);
            el.append(pin);
        }
    }
}
const spot = (el, e) => { const box = el.getBoundingClientRect(), cell = (n, most) => Math.max(0, Math.min(most, Math.floor(n))); return +el.dataset.from + cell((e.clientX - box.left) / box.width * 64, 63) << 16 | cell((e.clientY - box.top) / box.height * 256, 255) << 8; };
for (const el of bands) {
    el.addEventListener('click', e => { s.at = spot(el, e); update(); });
    el.addEventListener('pointermove', e => { const a = spot(el, e), v = look(a, s.layout, size()); $('over').textContent = show(a) + (v.rom === undefined ? `: ${v.what}` : ` reads ROM 0x${hex(v.rom, 6)}`); });
}

// ---- The current address ----
const says = (id, text, wrong = false) => { $(id).classList.toggle('no', wrong); $(id).textContent = text; };
/** @param typing the field somebody types in: it keeps their text */
function update(typing) {
    const v = look(s.at, s.layout, size()), rom = v.rom !== undefined, all = rom ? mirrors(v.rom, s.layout, size()) : v.kind === 'ram' ? ramMirrors(s.at) : [s.at];
    if (typing !== 'snes') $('snes').value = show(s.at);
    if (typing !== 'file') $('file').value = rom ? `0x${hex(v.rom + extra(), 6)}` : '';
    says('say', rom ? `${show(s.at)} reads byte 0x${hex(v.rom, 6)} of the ROM${s.head ? ` (0x${hex(v.rom + 512, 6)} in your file with its header)` : ''}.` : `${show(s.at)} is not ROM: ${v.what}.`);
    $('long').textContent = bytes(s.at);
    $('short').textContent = bytes(s.at).slice(0, 5);
    $('copy-long').disabled = false;
    $('mirrors-title').textContent = rom ? count(all.length, 'address reads this byte', 'mirrors') : v.kind === 'ram' ? `Work RAM: ${count(all.length)}` : 'Not in the ROM';
    drawMirrors(all, v);
    pins(all);
    codes(typing, v, all);
    keep();
}
function fail(text) {
    says('say', text, true);
    says('code-say', '');
    for (const id of ['long', 'short']) $(id).textContent = '–';
    for (const id of ['mirrors', 'gg-note', 'par-note']) $(id).replaceChildren();
    for (const id of ['gg', 'par']) $(id).value = '';
    $('copy-long').disabled = true;
    $('mirrors-title').textContent = 'Mirrors';
    pins([]);
}
/** The two cheat codes for the current address and value, and what each would do */
function codes(typing, v, all) {
    const at = show(s.at), val = `$${hex(s.val, 2)}`, rom = v.rom !== undefined, others = all.length - 1;
    if (typing !== 'gg') $('gg').value = ggEncode(s.at, s.val);
    if (typing !== 'par') $('par').value = parEncode(s.at, s.val);
    if (typing !== 'val') $('val').value = hex(s.val, 2);
    says('code-say', `Both codes put ${val} at ${at}.`);
    $('gg-note').textContent = rom ? `For ${at}: when the console reads ROM byte 0x${hex(v.rom, 6)} at this address, it gets ${val} instead.${others ? ` On a real Game Genie it only fires for this exact address; the same byte can also be read through ${count(others, 'other address', 'other addresses')}. If the code does nothing, press the mirror the game reads from in the mirrors list under the map to get its code.` : ''}`
        : v.kind === 'ram' ? `For ${at}: this is work RAM, inside the console. A Game Genie cannot change it, so this code would do nothing on real hardware. Use the Action Replay code.`
            : `For ${at}: ${v.what}. A Game Genie code here only works if the cartridge answers at this address.`;
    $('par-note').textContent = v.kind === 'ram' ? `For ${at}: writes ${val} to work RAM every frame.`
        : rom ? `For ${at}: this points into ROM, not RAM. Emulators apply it as a ROM patch, the same as the Game Genie code.`
            : `For ${at}: ${v.what}. An Action Replay write here may do nothing.`;
}

// ---- Mirrors, grouped by kind ----
const buttons = list => `<div class="addresses">${list.map(a => `<button type="button" data-at="${a}"${a === s.at ? ' aria-current="true"' : ''}>${show(a)}</button>`).join('')}</div>`;
const labelled = ([label, text]) => `<p>${label && `<span class="label">${label}</span>`}${text}</p>`;
const group = (now, title, line, list, more, why, use) => `<div class="group${now ? ' now' : ''}"><h3>${title}</h3><p class="fine">${line}</p>${buttons(list)}${more}${labelled(['Why it is there', why])}${labelled(['How games use it', use])}</div>`;
function drawMirrors(all, v) {
    if (v.kind === 'ram') {
        const [title, speed, why, use] = WHY.ram, low = s.at & 0xFFFF, many = all.length > 1;
        const few = many ? [...new Set([low, 0x7E0000 | low, 0x800000 | low, s.at])].sort((a, b) => a - b) : all;
        $('mirrors').innerHTML = group(true, title, `${speed}. ${count(all.length)}${many ? ', shown here as the main one and the first of each copy' : ''}.`, few, many ? '<p>The low copy repeats in every bank from $00 to $3F and from $80 to $BF, at the same address.</p>' : '', why, use);
        return;
    }
    if (v.rom === undefined) { $('mirrors').innerHTML = `${buttons(all)}<p>${show(s.at)} is not ROM or work RAM: ${v.what}. It has no mirrors to list.</p>`; return; }
    const id = a => { const k = kindOf(a, s.layout, size()); return k.rep ? 'rep' : k.base; }, here = id(s.at);
    // The repeats come last, the others in the order of their banks
    const groups = Object.entries(Object.groupBy(all, id)).sort(([a], [b]) => (a === 'rep') - (b === 'rep'));
    $('mirrors').innerHTML = `<p><strong>Your current address, ${show(s.at)}, is in ${here === 'rep' ? 'the repeats past the end of the ROM' : WHY[s.layout][here][0]}.</strong></p>${groups.map(([key, list]) => {
        if (key === 'rep') return group(here === key, 'Repeats past the end of the ROM', `Same speed as the bank range each one sits in. ${count(list.length)}.`, list, '', `These banks lie past the end of a ${sizeText()} ROM. The board leaves the top address lines unconnected, so the same data shows again here.`, 'Games do not use these addresses on purpose, and some boards and emulators fill them differently. Use one of the other forms in a pointer or patch.');
        const [title, speed, why, use] = WHY[s.layout][key], quick = speed.startsWith('Fast');
        return group(here === key, title, `${speed}. ${quick ? `Your settings say ${s.fast ? 'FastROM, so this copy is the fast one' : 'slow ROM, so this copy runs slow too'}. ` : ''}${count(list.length)}.`, list, '', why, use);
    }).join('')}`;
}
$('mirrors').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { s.at = +b.dataset.at; update(); $('mirrors').querySelector('[aria-current]')?.focus(); } });

// ---- The notes on the settings ----
function drawNotes() {
    $('notes').innerHTML = explain(s, GAMES[s.game]).map(([title, list]) => `<div class="note"><h3>${title}</h3>${list.map(labelled).join('')}</div>`).join('');
    document.querySelectorAll('#layouts tbody tr').forEach((row, i) => row.classList.toggle('now', LAYOUTS[i] === s.layout));
}

// ---- The list ----
const CODES = { gg: ['Game Genie', ggDecode], par: ['Pro Action Replay', parDecode] };
const heads = () => CODES[s.dir] ? ['Code', 'SNES', 'File', 'Value', 'Note'] : ['SNES', 'File', 'Pointer', 'Note'];
function rows() {
    const file = v => v.rom === undefined ? '' : `0x${hex(v.rom + extra(), 6)}`;
    return s.list.split('\n').map(line => line.trim()).filter(Boolean).slice(0, 2000).flatMap(line => {
        if (CODES[s.dir]) {
            const [name, decode] = CODES[s.dir];
            return line.split(/\s+/)[0].split('+').filter(Boolean).map(code => {
                const d = decode(code);
                if (!d) return [code.slice(0, 40), '', '', '', `Not a ${name} code`];
                const v = look(d.at, s.layout, size());
                return [code.toUpperCase(), show(d.at), file(v), `$${hex(d.val, 2)}`, s.dir === 'gg' && v.kind === 'ram' ? 'Work RAM: a Game Genie cannot change it' : v.what ?? ''];
            });
        }
        const n = read(line.split(/[\s,;]+/)[0], 0xFFFFFF);
        if (n === null) return [[line.slice(0, 40), '', '', 'Not an address']];
        if (s.dir === 'snes') { const v = look(n, s.layout, size()); return [[show(n), file(v), bytes(n), v.what ?? '']]; }
        const at = n - extra(), name = `0x${hex(n, 6)}`;
        if (at < 0 || at >= size()) return [['', name, '', at < 0 ? 'Inside the copier header' : 'After the end of the ROM']];
        const a = best(mirrors(at, s.layout, size()), s.layout, s.fast);
        return [a === undefined ? ['', name, '', 'Hidden behind work RAM'] : [show(a), name, bytes(a), '']];
    });
}
function drawList() {
    const cells = (tag, list) => list.map(text => { const cell = document.createElement(tag); cell.textContent = text; if (tag === 'th') cell.scope = 'col'; return cell; });
    $('list-head').replaceChildren(...cells('th', heads()));
    $('list-out').replaceChildren(...rows().map(r => { const row = document.createElement('tr'); row.append(...cells('td', r)); return row; }));
    dispatchEvent(new Event('resize'));   // site.js looks again at what scrolls sideways
}

// ---- Fields ----
function goFile(offset, typing) {
    if (offset < 0) return fail('That is inside the 512-byte copier header, before the ROM starts.');
    if (offset >= size()) return fail(`That is after the end of a ${sizeText()} ROM. Its last byte is 0x${hex(size() - 1 + extra(), 6)}.`);
    const a = best(mirrors(offset, s.layout, size()), s.layout, s.fast);
    if (a === undefined) return fail('The game cannot read this byte: work RAM lies in front of it.');
    s.at = a;
    update(typing);
}
$('snes').addEventListener('input', e => { const n = read(e.target.value, 0xFFFFFF); if (n === null) { $('file').value = ''; return fail('Type a hexadecimal address, such as $C3:D78A.'); } s.at = n; update('snes'); });
$('file').addEventListener('input', e => { $('snes').value = ''; const n = read(e.target.value, 0xFFFFFF); if (n === null) return fail('Type a hexadecimal offset, such as 0x03D78A.'); goFile(n - extra(), 'file'); });
const codeField = (id, decode, wrong) => $(id).addEventListener('input', e => { const d = decode(e.target.value); if (!d) return says('code-say', wrong(), true); Object.assign(s, d); update(id); });
codeField('gg', ggDecode, () => `A Game Genie code is 8 characters from 0 to 9 and A to F, with a dash in the middle, like ${ggEncode(s.at, s.val)}.`);
codeField('par', parDecode, () => `A Pro Action Replay code is 8 hex digits, the address then the value, like ${parEncode(s.at, s.val)}.`);
codeField('val', text => { const val = read(text, 0xFF); return val === null ? null : { val }; }, () => 'Type a value from 00 to FF.');
// Leaving a field writes its value in the usual form, unless something is wrong with it
for (const id of ['snes', 'file', 'gg', 'par', 'val']) $(id).addEventListener('change', () => { if (!document.querySelector('.says-so.no')) update(); });

function draw() {
    for (const k of ['game', 'layout', 'size', 'dir', 'list']) $(k).value = s[k];
    for (const k of ['fast', 'head']) $(k).checked = s[k];
    drawMap(); drawList(); drawNotes();
}
/** A new layout keeps the byte, not the address */
function change(what) {
    const { rom } = look(s.at, s.layout, size());
    Object.assign(s, what);
    draw();
    if (rom === undefined) update(); else goFile(Math.min(rom, size() - 1));
    keep();
}
$('game').addEventListener('change', e => { const game = e.target.value, g = GAMES[game]; change(g ? { game, layout: g.layout, size: g.size, fast: g.fast } : { game }); });
$('layout').addEventListener('change', e => { const layout = e.target.value; change({ game: '', layout, size: layout === 'Ex' ? s.size < 5 ? '6' : s.size : s.size > 4 ? '4' : s.size }); });
$('size').addEventListener('change', e => { const size = e.target.value; change({ game: '', size, layout: size > 4 ? 'Ex' : s.layout === 'Ex' ? 'Hi' : s.layout }); });
$('fast').addEventListener('change', e => change({ game: '', fast: e.target.checked }));
$('head').addEventListener('change', e => { s.head = e.target.checked; draw(); update(); });
$('dir').addEventListener('change', e => { s.dir = e.target.value; drawList(); keep(); });
$('list').addEventListener('input', e => { s.list = e.target.value; drawList(); keep(); });

async function copy(b, text) {
    const was = b.dataset.text ??= b.textContent;
    try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { b.textContent = 'Copying was blocked'; }
    setTimeout(() => { b.textContent = was; }, 1500);
}
$('copy-long').addEventListener('click', e => copy(e.currentTarget, $('long').textContent));
$('copy-list').addEventListener('click', e => copy(e.currentTarget, [heads(), ...rows()].map(r => r.join('\t')).join('\n')));

draw();
update();
