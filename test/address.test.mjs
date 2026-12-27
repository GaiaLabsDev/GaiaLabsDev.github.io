import assert from 'node:assert/strict';
import { test } from 'node:test';
import { presets } from '../scripts/lib/address.mjs';
import { best, bytes, ggDecode, ggEncode, kindOf, look, mirrors, parDecode, parEncode, ramMirrors, read, show } from '../static/address/map.js';
import { explain, modeByte, sizeByte, WHY } from '../static/address/notes.js';

const MIB = 1048576, SHAPES = [['Lo', .25], ['Lo', 1], ['Lo', 1.5], ['Lo', 4], ['Hi', .5], ['Hi', 1.5], ['Hi', 2], ['Hi', 3], ['Hi', 4], ['Ex', 5], ['Ex', 6], ['Ex', 8]];

test('the header of each layout is read at $00:FFC0', () => {
    assert.equal(look(0x00FFC0, 'Lo', MIB).rom, 0x7FC0);
    assert.equal(look(0x00FFC0, 'Hi', 2 * MIB).rom, 0xFFC0);
    assert.equal(look(0x00FFC0, 'Ex', 6 * MIB).rom, 0x40FFC0);
});
test('known addresses', () => {
    assert.equal(look(0xC3D78A, 'Hi', 2 * MIB).rom, 0x03D78A);
    assert.equal(look(0x83D78A, 'Hi', 2 * MIB).rom, 0x03D78A);
    assert.equal(look(0x018000, 'Lo', MIB).rom, 0x8000);
    assert.equal(look(0x7E0010, 'Hi', 2 * MIB).kind, 'ram');
    assert.equal(look(0x002100, 'Lo', MIB).kind, 'reg');
    assert.equal(look(0x700000, 'Lo', MIB).kind, 'save');
    assert.equal(look(0x306000, 'Hi', 2 * MIB).kind, 'save');
});
test('a ROM of an uneven size repeats its last part', () => {
    assert.equal(look(0xD80000, 'Hi', 1.5 * MIB).rom, 0x100000);
    assert.equal(look(0xF00000, 'Hi', 3 * MIB).rom, 0x200000);
});
test('every mirror reads the byte, and the usual address is one of them', () => {
    for (const [layout, size] of SHAPES) for (let at = 0; at < size * MIB; at += 0x7FF3) {
        const all = mirrors(at, layout, size * MIB);
        for (const a of all) assert.equal(look(a, layout, size * MIB).rom, at);
        if (all.length) assert.ok(all.includes(best(all, layout, true)) && all.includes(best(all, layout, false)));
    }
});
test('only the lower halves of the last two banks of an 8 MiB ROM cannot be read', () => {
    for (let at = 0; at < 8 * MIB; at += 0x8000) assert.equal(mirrors(at, 'Ex', 8 * MIB).length === 0, at === 0x7E0000 || at === 0x7F0000, at.toString(16));
});
test('each kind of mirror has a text', () => {
    for (const [layout, size] of SHAPES) for (let bank = 0; bank < 256; bank++) {
        const a = bank << 16 | 0x8000;
        if (look(a, layout, size * MIB).rom !== undefined) assert.equal(WHY[layout][kindOf(a, layout, size * MIB).base].length, 4);
    }
});
test('the first 8 KiB of work RAM show in 128 more banks', () => {
    assert.equal(ramMirrors(0x7E0010).length, 129);
    assert.deepEqual(ramMirrors(0x000010), ramMirrors(0x7E0010));
    assert.deepEqual(ramMirrors(0x7E2000), [0x7E2000]);
});
test('Game Genie codes, both ways', () => {
    // From the alphabet and the bit order: address 0 and value 0 are all D
    assert.equal(ggEncode(0, 0), 'DDDD-DDDD');
    for (let bit = 0; bit < 24; bit++) assert.deepEqual(ggDecode(ggEncode(1 << bit, bit)), { at: 1 << bit, val: bit });
    for (let n = 0; n < 5000; n++) { const at = n * 3361 & 0xFFFFFF, val = n * 7 & 255; assert.deepEqual(ggDecode(ggEncode(at, val)), { at, val }); }
    assert.equal(ggDecode('DDDD-DDD'), null);
    assert.equal(ggDecode('DDDD-DDDG'), null);
});
test('Pro Action Replay codes, both ways', () => {
    assert.deepEqual(parDecode('7E0DBE63'), { at: 0x7E0DBE, val: 0x63 });
    assert.equal(parEncode(0x7E0DBE, 0x63), '7E0DBE63');
    assert.deepEqual(parDecode('FFFFFFFF'), { at: 0xFFFFFF, val: 0xFF });
    assert.equal(parDecode('7E0DBE'), null);
});
test('addresses are read in the usual forms', () => {
    for (const text of ['$C3:D78A', 'c3d78a', '0xC3D78A', ' C3/D78A ', '$C3D78A']) assert.equal(read(text, 0xFFFFFF), 0xC3D78A);
    for (const text of ['', '$', 'C3:D78G', '1000000']) assert.equal(read(text, 0xFFFFFF), null);
    assert.equal(show(0xC3D78A), '$C3:D78A');
    assert.equal(bytes(0xC3D78A), '8A D7 C3');
});
test('the header bytes', () => {
    assert.deepEqual([['Lo', false], ['Lo', true], ['Hi', true], ['Ex', true]].map(([l, f]) => modeByte(l, f)), [0x20, 0x30, 0x31, 0x35]);
    assert.deepEqual([.25, .5, 1, 1.5, 2, 3, 4, 6, 8].map(sizeByte), [8, 9, 10, 11, 11, 12, 12, 13, 13]);
});
test('the notes follow the settings', () => {
    const titles = s => explain({ layout: 'Hi', size: 2, fast: true, head: false, ...s }).map(([title]) => title), all = s => JSON.stringify(explain({ layout: 'Hi', size: 2, fast: true, head: false, ...s }));
    assert.deepEqual(titles({}), ['HiROM: map mode $21, or $31 with FastROM', 'ROM size 2 MiB: byte $FFD7 = $0B', 'FastROM on: map mode bit 4 set', 'No copier header', 'My own settings']);
    assert.match(all({}), /\$31, at file offset 0x00FFD5/);
    assert.match(all({ head: true }), /\$31, at file offset 0x0101D5/);
    assert.match(all({ size: 1.5 }), /repeating the last 512 KiB after the first 1 MiB/);
    for (const [layout, size] of SHAPES) assert.doesNotMatch(all({ layout, size }), /undefined|NaN|null/);
});
test('a preset is what config.json says, and a cartridge the page does not know stops the build', () => {
    const game = (memoryMode, cpuMode, mib) => [{ id: 'x', title: 'X', regions: [{ title: 'X (USA)', config: { memoryMode, cpuMode }, map: { size: mib * MIB } }] }];
    assert.deepEqual(presets(game('Hi', 'Fast', 1.5)), [{ id: 'x', title: 'X', rom: 'X (USA)', href: '/games/x/', layout: 'Hi', size: 1.5, fast: true }]);
    assert.throws(() => presets(game('Sa1', 'Fast', 4)), /X \(USA\) needs/);
    assert.throws(() => presets(game('Hi', 'Fast', 1.7)), /X \(USA\) needs/);
});
