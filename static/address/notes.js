// The words of /address/ that follow the settings. Without the page, so that test/address.test.mjs can read them.
import { hex } from './map.js';

export const LAYOUT={Lo:'LoROM',Hi:'HiROM',Ex:'ExHiROM'};
export const sizeName=kib=>kib>=1024?kib/1024+' MiB':kib+' KiB';
/** The header byte at $FFD5 */
export const modeByte=(layout,fast)=>({Lo:0x20,Hi:0x21,Ex:0x25})[layout]|(fast?0x10:0);
/** The header byte at $FFD7. @param size in MiB */
export const sizeByte=size=>Math.ceil(Math.log2(size*1024));
/** Why the board shows a byte in a bank range: name, speed, why it is there, how games use it */
export const WHY={
    ram:['Work RAM and its low copy','Not ROM: work RAM inside the console','The first 8 KiB of work RAM, $7E:0000 to $7E:1FFF, also shows at $0000 to $1FFF in banks $00 to $3F and $80 to $BF. The rest of work RAM, up to $7F:FFFF, shows only in banks $7E and $7F.','Games read and write their most used variables through the low copy with short 16-bit addresses, whatever bank their code runs in. Cheat codes and RAM watches usually name the $7E address; both reach the same byte.'],
    Lo:{
        sysS:['Banks $00 to $3F: system banks','Always slow, 2.68 MHz','Each bank shows 32 KiB of ROM at $8000 to $FFFF. The lower half holds the low copy of work RAM and the hardware registers. The console starts in bank $00 and every interrupt jumps into bank $00, so ROM has to appear here.','Start-up code and interrupt handlers begin here. Slow ROM games run everything from these banks, and code here can reach registers and RAM with short 16-bit addresses.'],
        plainS:['Banks $40 to $7D: plain banks','Always slow, 2.68 MHz','The same ROM again in the upper half, but the lower half has no work RAM or registers. Depending on the board the lower half repeats the upper half, stays empty, or holds save RAM from $70 on.','Rarely used for ROM. A pointer into these banks still finds the right byte, so it can turn up in some games and hacks.'],
        sysF:['Banks $80 to $BF: system banks, fast copy','Fast, 3.58 MHz, when FastROM is on','A copy of banks $00 to $3F in the upper half of the address space, with the same work RAM and registers in the lower half. With register $420D set to 1, ROM reads here run at the fast speed.','FastROM games jump here right after start-up and run their code from these banks, so their pointers and long jumps usually point here. Search for this form first in a FastROM game.'],
        plainF:['Banks $C0 to $FF: plain banks, fast copy','Fast, 3.58 MHz, when FastROM is on','A copy of banks $40 to $7F. Banks $FE and $FF matter for 4 MiB ROMs: $7E and $7F are work RAM, so these two are the only way to read the last two ROM banks.','Some FastROM games keep data tables here. Most code uses $80 to $BF instead.']},
    Hi:{
        full:['Banks $C0 to $FF: full 64 KiB banks','Fast, 3.58 MHz, when FastROM is on','Each bank shows a whole 64 KiB of ROM in file order, so a table, graphic or script can run across $8000 with no break.','Where HiROM games keep most of their data, and the usual address in pointers and disassemblies. File offset = (bank − $C0) × $10000 + address.'],
        fullS:['Banks $40 to $7D: full banks, slow copy','Always slow, 2.68 MHz','A second copy of banks $C0 to $FD. Banks $7E and $7F are work RAM, so file banks $3E and $3F have no copy here.','Rarely used. A pointer into these banks still finds the right byte, so it can turn up in some games and hacks.'],
        sysS:['Banks $00 to $3F: system banks','Always slow, 2.68 MHz','Only the upper half of each 64 KiB bank shows here, at $8000 to $FFFF; the lower half holds the low copy of work RAM and the hardware registers. The console starts and takes interrupts in bank $00, so it reads the header and vectors through $00:FFC0 and up.','Start-up code and interrupt handlers begin here. Code that needs registers, RAM and ROM in one bank can run here.'],
        sysF:['Banks $80 to $BF: system banks, fast copy','Fast, 3.58 MHz, when FastROM is on','A copy of banks $00 to $3F, upper halves only, with work RAM and registers in the lower half. With register $420D set to 1, ROM reads here run at the fast speed.','FastROM HiROM games often move their code here after start-up. Jumps and 24-bit pointers to code tend to use this form; pointers to data tend to use $C0 and up.']},
    Ex:{
        full:['Banks $C0 to $FF: the first 4 MiB, full banks','Fast, 3.58 MHz, when FastROM is on','Each bank shows a whole 64 KiB of the first 4 MiB of the file, in order.','Where an ExHiROM game keeps most of the data in its first 4 MiB. File offset = (bank − $C0) × $10000 + address.'],
        sysF:['Banks $80 to $BF: system banks for the first 4 MiB','Fast, 3.58 MHz, when FastROM is on','The upper halves of the first 4 MiB, with the low copy of work RAM and the registers in the lower half.','Most of an ExHiROM game\'s code runs here once start-up is done.'],
        fullS:['Banks $40 to $7D: the part past 4 MiB, full banks','Always slow, 2.68 MHz','These show the rest of the file, from 0x400000 on, as full 64 KiB banks. Banks $7E and $7F are work RAM, so the lower halves of the last two file banks cannot be read.','The main way to read data stored past 4 MiB.'],
        sysS:['Banks $00 to $3F: system banks for the part past 4 MiB','Always slow, 2.68 MHz','The upper halves of the part past 4 MiB. The console starts in bank $00, so it reads its header and vectors from file offset 0x40FFC0, not 0x00FFC0.','Start-up code and interrupt handlers begin here before the game jumps to $80 or $C0 and up.']}};

/**
 * The notes on each setting, from the current choices: [title, [label, text][]] for each card
 * @param s layout, size in MiB, fast, and head for a copier header
 * @param game the preset, if one is chosen: title, rom, href, layout, size, fast
 */
export function explain(s,game){
    const L=s.layout,fast=s.fast,extra=s.head?512:0,kib=s.size*1024,n=sizeByte(s.size),p=2**Math.floor(Math.log2(kib));
    const mode=modeByte(L,fast),hdr=({Lo:0x7FC0,Hi:0xFFC0,Ex:0x40FFC0})[L],at=o=>'0x'+hex(o+extra,6);
    const lay={
        Lo:[`LoROM: map mode $20, or $30 with FastROM`,
            `When: the most common board. Super Mario World, A Link to the Past and Super Metroid use it, as do Soul Blazer and Romancing SaGa in this tool's list.`,
            `Why: the board ignores address line A15, so each bank shows 32 KiB of ROM at $8000 to $FFFF. The lower half of every bank stays free for work RAM, hardware registers and save RAM, which keeps the wiring simple and cheap.`,
            `How to spot it: the internal header sits at file offset ${at(0x7FC0)} (SNES $00:FFC0). The map mode byte at $FFD5 (file ${at(0x7FD5)}) reads $20, or $30 when the FastROM bit is set, and the reset vector at $FFFC points into $8000 to $FFFF. Save RAM, when the chipset byte at $FFD6 says there is some, usually sits at $70:0000 and up; its size is in $FFD8.`,
            `Limits: up to 4 MiB. Larger LoROM games use the ExLoROM board, which this tool does not map.`],
        Hi:[`HiROM: map mode $21, or $31 with FastROM`,
            `When: games that want large unbroken blocks of data, such as Chrono Trigger, Final Fantasy VI, Secret of Mana, Illusion of Gaia and Terranigma.`,
            `Why: banks $C0 to $FF each show a full 64 KiB, so graphics, music and maps can cross the $8000 line with no bank change. Banks $00 to $3F and $80 to $BF show the upper half of the same banks, which is where the CPU starts and finds its interrupt vectors.`,
            `How to spot it: the internal header sits at file offset ${at(0xFFC0)}, still read as SNES $00:FFC0. The map mode byte at $FFD5 (file ${at(0xFFD5)}) reads $21, or $31 with FastROM. Save RAM, when the chipset byte at $FFD6 says there is some, usually sits at $20:6000 or $30:6000, 8 KiB per bank.`,
            `Limits: up to 4 MiB. Past that a game needs ExHiROM.`],
        Ex:[`ExHiROM: map mode $25, or $35 with FastROM`,
            `When: only for ROMs over 4 MiB. Tales of Phantasia and Daikaijuu Monogatari II use it, and ROM hacks use it to grow a HiROM game past 4 MiB.`,
            `Why: HiROM runs out of banks at 4 MiB. ExHiROM uses the top address line the other way round: banks $80 to $FF show the first 4 MiB of the file, and banks $00 to $7D show the rest.`,
            `How to spot it: the header the console reads at $00:FFC0 is in the second part of the file, at offset ${at(0x40FFC0)}, so look there first; some ROMs also carry a copy at ${at(0xFFC0)}. The map mode byte at $FFD5 (file ${at(0x40FFD5)}) reads $25, or $35 with FastROM, and the ROM size byte at $FFD7 reads $0D.`,
            `Limits: up to 8 MiB. Banks $7E and $7F are work RAM, so the upper halves of the last two file banks can only be read through banks $3E and $3F, and their lower halves, 64 KiB in all, not at all.`]}[L];
    const cards=[[lay[0],[`Header map mode byte for your settings: $${hex(mode,2)}, at file offset ${at(hdr+0x15)}.`,...lay.slice(1)]]];
    const sz=sizeName(kib);
    cards.push([`ROM size ${sz}: byte $FFD7 = $${hex(n,2)}`,[
        `The ROM size byte at $FFD7 (file ${at(hdr+0x17)}) holds a power of two: 1 KiB shifted left that many times, rounded up. $08 is 256 KiB, $09 512 KiB, $0A 1 MiB, $0B 2 MiB, $0C 4 MiB and $0D 8 MiB.`,
        p===kib?`${sz} is a power of two, so the byte is exact.`
            :`${sz} is not a power of two, so the byte rounds up to ${sizeName(2**n)}. The board fills the gap by repeating the last ${sizeName(kib-p)} after the first ${sizeName(p)}, which is why some colours appear twice on the map.`,
        `When: pick the size of the ROM file without any copier header. If you expand a ROM for a hack, change this byte too, or emulators may map the new part wrong.`,
        kib>4096?`Over 4 MiB, a game needs ExHiROM, or ExLoROM, which this tool does not map.`:`Up to 4 MiB fits LoROM or HiROM; past that you need ExHiROM.`]]);
    cards.push([fast?`FastROM on: map mode bit 4 set`:`FastROM off: slow ROM`,[
        fast?`The game says its ROM chips are fast enough for 3.58 MHz reads, 6 master cycles each. Bit 4 of the map mode byte is set: $30 for LoROM, $31 for HiROM, $35 for ExHiROM.`
            :`Every ROM read takes the slow 2.68 MHz timing, 8 master cycles. Bit 4 of the map mode byte is clear: $20 for LoROM, $21 for HiROM, $25 for ExHiROM.`,
        `FastROM is a speed setting, not a different layout. To get the speed, the game must also write 1 to register $420D (MEMSEL) and run from banks $80 to $FF. Reads through banks $00 to $7D are always slow, so FastROM games usually jump to bank $80 or up early in their start-up code.`,
        `When: games that need the extra speed use it. FastROM chips cost more, so many games, especially early ones, run slow.`,
        `In this tool: ${fast?'a file offset in a LoROM game is shown at its $80-and-up mirror, the address a FastROM game normally uses.':'a file offset in a LoROM game is shown at its $00-and-up address.'} HiROM and ExHiROM offsets are shown in banks $C0 and up either way, when the byte is there.`]]);
    cards.push([s.head?`Copier header: 512 bytes at the start`:`No copier header`,[
        s.head?`Your file starts with 512 extra bytes that a 1990s backup unit, such as the Super Wild Card, Pro Fighter or Super Magicom, put in front of the game. They hold settings for that device, not game data, so every file offset here is moved $200 later: ROM byte 0 is file offset 0x000200.`
            :`The file is a plain ROM image: file offset 0x000000 is the first byte of the game.`,
        `How to spot one: divide the file size by 1024. If 512 is left over, the file has a copier header. Header-free sets such as No-Intro have none.`,
        `When it matters: a patch made for a headered file will not apply cleanly to a header-free one, and the other way round. File offsets in forum posts and old documents often include the header, so check which kind they mean.`]]);
    cards.push(game?[`${game.title}: ${LAYOUT[game.layout]}, ${sizeName(game.size*1024)}, ${game.fast?'FastROM':'slow ROM'}`,[
        `These settings are for ${game.rom}. Layout, size and speed come from <a href="${game.href}">the GaiaLabs map of the game</a>. With them, the header should read $${hex(modeByte(game.layout,game.fast),2)} at $FFD5 and $${hex(sizeByte(game.size),2)} at $FFD7.`,
        `Check them in your own file at offset ${at(hdr+0x15)}. If they differ, your copy may be another version, a translation or an expanded hack, and you can set the layout and size yourself.`]]
        :[`My own settings`,[`You set the layout, size and speed yourself. To check them against a ROM, open it in a hex editor and read the header at the offset in the layout note: $FFD5 gives the layout and speed, $FFD7 the size.`,
        `Emulators find the header by trying each place it can be and checking the checksum at $FFDE and its complement at $FFDC, which add up to $FFFF.`]]);
    const label=t=>{const m=t.match(/^(When|Why|How to spot it|How to spot one|Limits|When it matters|In this tool): (.*)$/s);return m?[m[1],m[2][0].toUpperCase()+m[2].slice(1)]:['',t]};
    return cards.map(([title,list])=>[title,list.map(label)]);
}
