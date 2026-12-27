// The address arithmetic of /address/, without the page: test/address.test.mjs runs it in Node.
// layout is Lo, Hi or Ex; size is the ROM in bytes; an address has 24 bits, an offset counts from the first byte of the ROM.
export const hex=(n,d)=>n.toString(16).toUpperCase().padStart(d,'0');
export const show=a=>'$'+hex(a>>>16,2)+':'+hex(a&0xFFFF,4);
/** Where a ROM smaller than its window repeats, as emulators do it: 1.5 MiB is 1 MiB, then the last half twice */
export function wrap(at,size){let base=0,bit=1<<23;while(at>=size){while(!(at&bit))bit>>=1;at-=bit;if(size>bit){size-=bit;base+=bit}bit>>=1}return base+at}
/** What a 24-bit address holds: {rom} or {what} */
export function look(address,layout,size){
    const bank=address>>>16&255,low=address&0xFFFF,b=bank&0x7F,sys=b<0x40;
    if(bank===0x7E||bank===0x7F)return{what:'Work RAM',kind:'ram'};
    if(sys&&low<0x8000){
        if(low<0x2000)return{what:'Work RAM, mirror of $7E:'+hex(low,4),kind:'ram'};
        if(low<0x6000)return{what:'Hardware registers, or unused',kind:'reg'};
        if(layout!=='Lo'&&(layout==='Hi'?b>=0x20:bank>=0x80))return{what:'Save RAM, if the cartridge has it',kind:'save'};
        return{what:'Expansion area, usually empty',kind:'none'};
    }
    if(layout==='Lo'){
        if(low<0x8000)return b>=0x70?{what:'Save RAM, if the cartridge has it',kind:'save'}:{what:'Empty or a mirror, depends on the board',kind:'none'};
        return{rom:wrap(b<<15|low&0x7FFF,size)};
    }
    const at=(bank&0x3F)<<16|low;
    return{rom:wrap(layout==='Ex'&&bank<0x80?at+0x400000:at,size)};
}
/** Every address that reads a ROM offset */
export function mirrors(offset,layout,size){
    const low=layout==='Lo'?0x8000|offset&0x7FFF:offset&0xFFFF,all=[];
    for(let bank=0;bank<256;bank++)if(look(bank<<16|low,layout,size).rom===offset)all.push(bank<<16|low);
    return all;
}
/** The usual one to write: $C0 and up in HiROM, $80 and up in a fast LoROM */
export function best(all,layout,fast){
    const from=layout==='Lo'?(fast?0x80:0):0xC0,pick=f=>all.find(a=>a>>>16>=f);
    return pick(from)??pick(0x40)??all[0];
}
export function read(text,most){const t=text.trim().replace(/^(\$|0x)/i,'').replace(/[:\/\s_]/g,'');if(!/^[0-9a-f]{1,8}$/i.test(t))return null;const n=parseInt(t,16);return n<=most?n:null}
export const bytes=a=>[a&255,a>>>8&255,a>>>16].map(x=>hex(x,2)).join(' ');
/** Game Genie: letters stand for hex digits, then the 24 address bits are shuffled (as Snes9x and bsnes decode it) */
export const GG='DF4709156BC8A23E',GGBITS='ijklqrstopabcduvwxefghmn';
export function ggDecode(text){
    const t=text.trim().toUpperCase().replace(/[-\s]/g,'');
    if(!/^[0-9A-F]{8}$/.test(t))return null;
    let n=0;for(const c of t)n=n*16+GG.indexOf(c);
    let at=0;for(let k=0;k<24;k++)if(n>>>(23-k)&1)at|=1<<(23-(GGBITS.charCodeAt(k)-97));
    return{at:at>>>0,val:n>>>24};
}
export function ggEncode(at,val){
    let r=0;for(let k=0;k<24;k++)if(at>>>(23-(GGBITS.charCodeAt(k)-97))&1)r|=1<<(23-k);
    const g=[...hex((val&255)*0x1000000+(r>>>0),8)].map(c=>GG[parseInt(c,16)]).join('');
    return g.slice(0,4)+'-'+g.slice(4);
}
/** Pro Action Replay: AAAAAAVV, plain hex */
export function parDecode(text){
    const t=text.trim().replace(/^\$/,'').replace(/[:\s-]/g,'');
    if(!/^[0-9a-f]{8}$/i.test(t))return null;
    const n=parseInt(t,16);return{at:Math.floor(n/256),val:n&255};
}
export const parEncode=(at,val)=>hex(at,6)+hex(val&255,2);
/** Which bank range an address is in, a key of WHY in notes.js, and whether it lies past the end of the ROM */
export function kindOf(address,layout,size){
    const bank=address>>>16&255,low=address&0xFFFF,b=bank&0x7F,fast=bank>=0x80,lo=layout==='Lo';
    const base=b<0x40?(fast?'sysF':'sysS'):lo?(fast?'plainF':'plainS'):(fast?'full':'fullS');
    const raw=lo?b<<15|low&0x7FFF:((bank&0x3F)<<16|low)+(layout==='Ex'&&!fast?0x400000:0);
    return{base,rep:raw>=size};
}
/** Every address that reaches a work RAM byte: the $7E/$7F address, plus the low copy for the first 8 KiB */
export function ramMirrors(a){
    const bank=a>>>16&255,low=a&0xFFFF,b=bank&0x7F,sys=b<0x40;
    const off=bank===0x7E||bank===0x7F?(bank-0x7E)<<16|low:sys&&low<0x2000?low:null;
    if(off===null)return[a];
    const all=[0x7E0000+off];
    if(off<0x2000)for(let k=0;k<256;k++)if((k&0x7F)<0x40)all.push(k<<16|off);
    return all.sort((x,y)=>x-y);
}
