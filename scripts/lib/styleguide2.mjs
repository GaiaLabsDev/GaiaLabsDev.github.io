// The second style guide, at /style-guide-2/: the choices made from the first one, with alternatives that can be picked and tried live.
// A pick is an attribute of <html> (data-theme, data-logo ...), kept in the browser, so the sample pages and phone frames follow it.
import { join } from 'node:path';
import { legend as legendOf, mapSvg } from './games.mjs';
import { KINDS } from './kinds.mjs';
import { box, button, cards, choices, DEFAULTS, gameHero, header, landingHero, logo, mapped, mark, meter, modal, PICKS, pickedCards, pinsRow, sprite, tag } from './parts2.mjs';
import { esc, num, read } from './util.mjs';
const legend = legendOf();

const FONTS = 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:ital,wght@0,400;0,700;1,400&family=JetBrains+Mono:wght@400;700&family=Chakra+Petch:wght@400;700&family=IBM+Plex+Sans:ital,wght@0,400;0,700;1,400&family=Literata:ital,wght@0,400;0,700;1,400&family=Source+Sans+3:ital,wght@0,400;0,700;1,400&display=swap';
// Google leaves the lines of diagrams out unless a page asks for them by name
const LINES = `https://fonts.googleapis.com/css2?family=JetBrains+Mono&text=${encodeURIComponent('─│┌┐└┘├┤┬┴┼═←↑→↓►◄▲▼−±÷≠≈≤≥')}&display=swap`;
// Before the first paint, so a stored pick does not flash
const EARLY = `<script>try{for(const[k,v]of Object.entries(JSON.parse(localStorage.getItem('style-guide-2')??'{}')))if(!document.documentElement.hasAttribute('data-fixed-'+k))document.documentElement.setAttribute('data-'+k,v)}catch{}</script>`;
const SAMPLES = [['landing', 'Landing'], ['games', 'Game list'], ['document', 'Document']];

/** @param page the page function of build.mjs @param nav the main menu @param dist folder of the built site */
export function styleGuide2({ page, games, cover, nav, dist }) {
    const make = (url, { fixed = {}, current, ...options }) => page(url, {
        index: false, styles: ['/parts2.css', '/style-guide-2.css'], header: sprite + header(nav, { url, current }),
        attrs: Object.entries({ ...DEFAULTS, ...fixed }).map(([k, v]) => ` data-${k}="${v}"${k in fixed ? ` data-fixed-${k}` : ''}`).join(''),
        scripts: `\n${EARLY}\n<link rel="stylesheet" href="${esc(FONTS)}">\n<link rel="stylesheet" href="${esc(LINES)}">\n<script src="/parts2.js" type="module"></script>`, ...options,
    });
    const radio = (key, [value, name, , best], place = 'pick') => `<label><input type="radio" name="${place}-${key}" value="${value}" data-key="${key}"${value === DEFAULTS[key] ? ' checked' : ''}><span>${name}</span>${best && place === 'pick' ? `<em>${best}</em>` : ''}</label>`;
    /** One radio button per look, each with its own demo */
    const picks = (key, demo, look = '') => `<fieldset class="picks ${look}"><legend class="sr">${PICKS[key][0]}</legend>${PICKS[key][1].map(o => `<div class="pick">${radio(key, o)}${o[2] && `<p class="fine">${o[2]}</p>`}${demo(o[0])}</div>`).join('')}</fieldset>`;
    const section = (id, title, lead, html) => `<section aria-labelledby="${id}"><h2 id="${id}">${title}</h2><p class="copy">${lead}</p>${html}</section>`;
    const use = (title, note, html, look = '') => `<div class="use ${look}"><h3>${title}</h3><p class="fine">${note}</p>${html}</div>`;
    const some = [cover, ...games.filter(g => g !== cover)].slice(0, 3), main = cover.regions[0];
    const all = games.flatMap(g => g.regions.map(r => ({ g, r }))), open = all.find(({ r }) => r.test === 'fail') ?? all[0];
    const mib = n => `${n / 1048576} MiB`;
    const sample = '<p>GaiaLabs turns a ROM you own into assembly, text and graphics you can read, and builds a working ROM from them again. Name what you are <i>sure</i> of, and leave the rest <b>neutral</b>.</p><p class="alike">0O 1lI 8B 5S $C0:8B0D</p>';
    const listing = `; Wait until the screen is drawn
WaitFrame:
    SEP #$20         ; A is 8 bits wide
-   LDA $4212
    BPL -
    STA $7E0B8D,X    ; 0O 1lI 8B 5S
    RTL

┌─ ROM ─────┐    ┌─ Build ──┐
│ $C0:8000  ├───►│ game.sfc │
│ ゲーム    │    │ éñß ΔЖ ł │
└───────────┘    └──────────┘`;
    const STATES = [['', 'Rest'], ['is-hover', 'Highlight'], ['is-down', 'Press'], ['', 'Focus']];
    const states = look => `<div class="states">${STATES.map(([c, t]) => `<div>${t === 'Focus' ? '<span class="now"><span class="spot">' : ''}${button('Build', `${look} ${t === 'Focus' ? 'is-focus' : c}`, { attrs: 'tabindex="-1"' })}${t === 'Focus' ? '</span></span>' : ''}<small>${t}</small></div>`).join('')}</div>`;

    // The same three parts in every focus look: a button, a link in a sentence, a line of a menu
    const focused = v => `<div class="focus-demo" data-f="${v}"><span class="spot">${button('Build', 'main is-focus', { attrs: 'tabindex="-1"' })}</span><p>Read the <span class="spot"><a class="l is-focus" href="/docs/mapping/" tabindex="-1">mapping guide</a></span> first.</p><div class="deep"><span class="spot"><span class="menu-line is-focus">Projects</span></span></div></div>`;

    const TOC = [['themes', 'Themes'], ['logo-colours', 'Logo'], ['faces', 'Headline font'], ['headlines', 'Headline shadow'], ['text', 'Text font'], ['code', 'Code font'], ['buttons', 'Buttons'], ['links', 'Links'], ['focus', 'Focus'], ['tags', 'Tags and meters'], ['dividers', 'Dividers'], ['heroes', 'Heroes'], ['cards', 'Game cards'], ['cartridges', 'Cartridge uses'], ['dialogs', 'Dialog uses'], ['phones', 'Phone menus'], ['kit', 'Your set']];

    make('/style-guide-2/', {
        title: 'Style guide 2', description: 'Pick the looks of the GaiaLabs site and try them live.',
        body: `<div class="wrap guide"><nav class="toc2" aria-label="Sections"><ul>${TOC.map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join('')}</ul></nav><div class="sheet">
<h1>Style guide 2</h1><p class="copy lead">Pick a look and this whole page changes with it: the bar above, the headlines, the text and the links. Your picks stay in this browser, and the sample pages use them too.</p>
<p class="actions">${SAMPLES.map(([id, t]) => button(t, id === 'landing' ? 'main' : 'paper', { href: `/style-guide-2/${id}/` })).join('')}</p>

${section('themes', 'Themes', 'The three you kept. Two light ones share a navy bar and a page that is never plain white; Night shift is the dark one.', picks('theme', v => `<div class="mini" data-theme="${v}"><div class="mini-bar">${logo}<span>Games</span></div><div class="mini-page"><p class="title">Illusion of Gaia</p><p>The US ROM rebuilds byte for byte. <a class="l gold" href="/docs/mapping/">Map another</a></p><div class="mini-panel">${tag('byte-exact', 'ok')} ${tag('started', 'open')}</div></div><p class="mini-note" data-contrast></p></div>`, 'two'))}

${section('logo-colours', 'Logo colours', 'The shapes stay the same; only the colours move. The numbers compare brightness: above 3 to 1 a shape is easy to tell from what is behind it.', picks('logo', v => `<div class="logo-demo" data-logo="${v}"><div class="on-bar">${mark(104)}${mark(32, 'mark-small')}${mark(16, 'mark-small')}</div><div class="on-page">${mark(104)}${mark(32, 'mark-small')}${mark(16, 'mark-small')}</div></div><p class="fine" data-logo-contrast="${v}"></p>`))}

${section('faces', 'Headline font', 'Cut from the outlines of Cut Mono, so the corners stay sharp. The logo and the card names change with them; tags and dialog text keep the lighter face.', `${picks('face', v => `<div class="face-demo" data-face="${v}"><p class="title">Illusion of Gaia</p><p class="mid">Map a ROM, bank by bank</p><p class="low">Naming symbols from memory</p></div>`, 'two')}<h3>The cell</h3><p class="fine">Every character stands in a cell twice as high as it is wide, like the 8 × 16 of a retro font. Lines of a headline follow the same grid.</p><p class="demo cells"><span class="title">Gaia 65816<br>ROM $C08000</span></p>`)}

${section('headlines', 'Headline shadow', 'Until now the shadow was drawn by a second font file, in two fixed colours. Here CSS draws it with text-shadow, so it follows every theme and can change shape. Small headings go without, where a shadow only blurs them.', picks('head', v => `<p class="sample show-${v}">Gaia 65816</p>`, 'two'))}

${section('text', 'Text font', 'Every sample is set to the same letter height, so the comparison is fair.', `${picks('copy', v => `<div class="font-demo" data-copy="${v}">${sample}</div>`, 'two')}<h3>Text size</h3><div class="row">${PICKS.size[1].map(o => radio('size', o)).join('')}</div><p class="fine">The fonts load from Google for this comparison only. The one you pick would be served from the site itself.</p>`)}

${section('code', 'Code font', 'For code blocks, addresses and file names. The sample has what the docs are full of: opcodes, hex, and diagrams drawn with lines. None of these fonts has Japanese, so a Japanese font of the computer fills in, sized so that one character takes exactly two cells.', `${picks('code', v => `<div class="code-demo" data-code="${v}"><pre tabindex="0"><code>${listing}</code></pre></div>`, 'two')}`)}

${section('buttons', 'Buttons', 'At rest a button is matte. Under the mouse it lights up, and when pressed it drops onto its own shadow. Pick the colour of the main action; the others stay available for their jobs.', `${picks('main', v => states(v), 'two')}
<div class="uses">${use('Sizes and pairs', 'One main button and one quiet button beside it.', `<p class="actions">${button('Browse the games')}${button('Get started', 'quiet')}</p><p class="actions">${button('Copy', 'paper small')}${button('Apply', 'land small')}${button('Remove', 'ember small')}${button('Not ready', 'main small', { attrs: 'disabled' })}</p>`)}
${use('Chip', 'The pins charge up one by one under the mouse. Pressing it seats the chip in its socket.', `<p class="actions">${button('Extract', 'chip')}${button('Rebuild', 'chip green')}${button('Inspect', 'chip dark')}</p>`)}
${use('Chip switch', 'A setting that is on or off. On means seated, with its pins powered.', `<p class="actions">${button('Faster music', 'chip toggle', { attrs: 'aria-pressed="true"' })}${button('Run button', 'chip toggle', { attrs: 'aria-pressed="false"' })}</p>`)}
${use('Chip at work', 'For a job that takes a while. Press it to see the pins run.', `<p class="actions">${button('Build the ROM', 'chip', { attrs: 'data-busy="Building"' })}</p>`)}</div>`)}

${section('links', 'Links', 'Point at the words to see each one respond.', picks('link', v => `<p class="demo">Read the <a class="l ${v}" href="/docs/mapping/">ROM mapping guide</a> first, then <a class="l ${v}" href="/docs/getting-started/">get started</a> with your own copy.</p>`, 'two'))}

${section('focus', 'Focus', 'Focus answers one question for people who use the keyboard: where am I? Mouse and touch readers almost never see it.', `${picks('focus', focused, 'two')}<h3>Try it</h3><p class="fine">Press Tab through these, or let the page do it.</p><p class="actions">${button('Walk through', 'paper', { attrs: 'data-walk' })}</p><div class="demo try"><span>${button('Main')}</span><span>${button('Quiet', 'quiet')}</span><span>${button('Chip', 'chip')}</span><span><a class="l" href="/docs/">A link in text</a></span><label>A field<span><input type="text" size="12"></span></label></div>`)}

${section('tags', 'Tags and meters', 'A tag says what something is. A meter says how far it has come. They are separate because they disagree: a map can rebuild byte for byte long before all of it is understood.', `<div class="uses">${use('Tags', 'State, version, kind and place.', `<p class="tags">${tag('byte-exact', 'ok')}${tag('started', 'open')}${tag('stopped', 'stop')}${tag('new', 'new')}${tag(`v${cover.version}`)}${tag('USA')}${tag('assembly', 'info')}</p>`)}
${use('Meter in a line', 'The blocks fill by the real percentage, so even a small share shows.', `<div class="stack">${games.slice(0, 3).map(g => `<div><b>${esc(g.title)}</b><br>${g.regions.map(r => meter(r)).join('')}</div>`).join('')}</div>`)}
${use('Meter for one game', 'For the head of a game page.', meter(open.r, { big: true }))}</div>`)}

${section('dividers', 'Dividers', 'Pins between large parts of a page, not between paragraphs.', `<div class="demo stack">${pinsRow()}${pinsRow('Part two')}<hr class="pins2 short"></div>`)}

${section('heroes', 'Heroes and their jobs', 'Each hero has one job now.', `<h3>A opens the landing page</h3><div class="stage">${landingHero(cover, legend, 4)}</div><h3>B leads each game in a large list</h3><div class="stage pad">${gameHero(cover, { level: 4, text: `<p>${mib(main.map.size)}, ${num(main.map.labels)} named labels and ${num(cover.docs.length)} pages of notes.</p>` })}</div><h3>C speaks up</h3><p class="copy">The game text window is for modal windows and notices. Open one:</p><p class="actions">${button('Before you start', 'main', { attrs: 'data-open="m-rom"' })}${button('Where to?', 'paper', { attrs: 'data-open="m-where"' })}${button('Reset my picks', 'ember', { attrs: 'data-open="m-reset"' })}</p>`)}

${section('cards', 'Game cards', 'The landing sample shows the one you pick.', `${picks('card', v => cards(some, v, 4), 'one')}<h3>On a phone</h3><p class="copy">Live pages, 375 px wide. They show the card you pick above. Scroll inside them.</p><div class="phones"><div><p class="fine">Game list. <a class="l" href="/style-guide-2/phone-cards/">Open as a page</a></p><iframe class="phone" src="/style-guide-2/phone-cards/" title="Phone with the game list" loading="lazy"></iframe></div><div><p class="fine">Landing page. <a class="l" href="/style-guide-2/landing/">Open as a page</a></p><iframe class="phone" src="/style-guide-2/landing/" title="Phone with the landing page" loading="lazy"></iframe></div></div>`)}

${section('cartridges', 'More uses for the cartridge', 'The shell can hold more than a game cover.', `<div class="uses">${use('Back label', 'The facts of one ROM, printed where a cartridge has its warning text.', `<div class="cartbox"><div class="cart back"><div class="label"><b>${esc(main.title)}</b><dl><div><dt>Size</dt><dd>${mib(main.map.size)}</dd></div><div><dt>Banks</dt><dd>${main.map.size / 65536}</dd></div><div><dt>Labels</dt><dd>${num(main.map.labels)}</dd></div><div><dt>SHA-1</dt><dd><code>${main.sha1}</code></dd></div></dl></div></div></div>`)}
${use('Download', 'A release as something you can hold.', `<div class="cartbox"><div class="cart edge">${mapSvg(main.map)}<div class="face"><b class="name">${esc(cover.title)}</b><span class="tags">${tag(`v${cover.version}`)}${tag('USA')}</span>${button('Open the package', 'main small', { href: `/games/${cover.id}/#package` })}</div></div></div>`)}
${use('Empty slot', 'An invitation at the end of a list.', `<a class="empty-slot" href="/docs/mapping/"><b>Your game here</b><span>Follow the guide and map a ROM</span></a>`)}
${use('In a line', 'A small marker in search results and menus.', `<ul class="lines">${games.slice(0, 4).map(g => `<li><a href="/games/${g.id}/"><i class="tiny" aria-hidden="true"></i>${esc(g.title)}</a></li>`).join('')}</ul>`)}
${use('Shelf, kept for later', 'Not planned for a page now. Every game on one line; the bands show what each ROM holds.', `<ul class="shelf">${games.map(g => `<li><a href="/games/${g.id}/"><span class="bands" aria-hidden="true">${KINDS.map((k, i) => `<i class="k-${k.id}" style="flex:${g.regions[0].map.totals[i]}"></i>`).join('')}</span><b>${esc(g.title)}</b></a></li>`).join('')}</ul>`, 'wide')}</div>`)}

${section('dialogs', 'More uses for the dialog box', 'Navy is for moments that stop the reader. Inside a document the box takes the colours of the page, with a coloured frame for its tone.', `<div class="uses">${use('Notice', 'Good to know.', box('<p>GaiaLabs provides no ROMs. You need your own copy of the game.</p>', { name: 'Note' }))}
${use('Done', 'Something worked.', box(`<p>${esc(main.title)} passes the byte-exact test.</p>`, { tone: 'good', name: 'Byte-exact' }))}
${use('Take care', 'Something is not ready.', box(`<p>The ${open.r.name} map of ${esc(open.g.title)} has started: ${Math.floor(mapped(open.r))}% is mapped, and it does not rebuild yet.</p>`, { tone: 'warn', name: 'Not yet' }))}
${use('Stop', 'Something went wrong, and what to do next.', box('<p>This file is not the ROM this map was made for. Compare its SHA-1 with the one on the game page.</p>', { tone: 'stop', name: 'Wrong ROM' }))}
${use('Guide who talks', 'A short tip beside a long text.', box(`<div class="talk">${mark(64)}<p>Name what you are sure of. Leave the rest neutral.</p></div>`, { tone: 'game', name: 'Gaia' }))}
${use('Steps', 'One thing at a time. The arrow turns the page.', box(`<div data-steps><p>Bring your own ROM. Its SHA-1 tells you if it is the right one.</p><p hidden>Extract it. You get assembly, text and graphics you can read.</p><p hidden>Change something, then rebuild it into a working ROM.</p><button type="button" class="next"><span class="count">1 of 3</span><i class="more" aria-hidden="true"></i><span class="sr">Next step</span></button></div>`, { tone: 'game', name: 'Get started' }))}
${use('Lost page', 'The 404 page, with a way out.', box(`<p>There is nothing at this address.</p>${choices([['/games/', 'Games'], ['/docs/', 'Docs'], ['/search/', 'Search']], 'Ways out')}`, { tone: 'game', name: 'Page not found' }))}
${use('Short message', 'Appears at the lower edge and leaves on its own.', `<p class="actions">${button('Show the message', 'paper', { attrs: 'data-toast="Saved to this browser."' })}</p>`)}</div>`)}

${section('phones', 'Phone menus', 'Both frames are live pages and wear your theme. Close and open the menus, then change the theme below. The page behind the text window shows your game card.', picks('menu', v => `<iframe class="phone" src="/style-guide-2/phone-${v}/#menu" title="Phone with the menu: ${v}" loading="lazy"></iframe><p class="fine"><a class="l" href="/style-guide-2/phone-${v}/">Open as a page</a></p>`, 'two'))}

${section('kit', 'Your set', 'This is what you have picked. Copy it and send it back, and it becomes the look of the site.', `<div class="demo"><dl class="set" data-set>${Object.entries(PICKS).map(([key, [name, list]]) => `<div><dt>${name}</dt><dd data-set-value="${key}">${list.find(o => o[0] === DEFAULTS[key])[1]}</dd></div>`).join('')}</dl><p class="actions">${button('Copy my set', 'main', { attrs: 'data-copy-set' })}${button('Reset my picks', 'quiet', { attrs: 'data-open="m-reset"' })}</p></div>`)}
</div></div>
<div class="dock deep"><fieldset><legend class="sr">Theme</legend>${PICKS.theme[1].map(o => radio('theme', o, 'dock').replace('<span>', `<i data-theme="${o[0]}" aria-hidden="true"></i><span>`)).join('')}</fieldset>${button('Your set', 'gold small', { attrs: 'data-open="m-set"' })}</div>
${modal('m-rom', 'Before you start', `<p>GaiaLabs provides no ROMs. Bring your own copy of the game, and keep it: the tools read it and never change it.</p><form method="dialog" class="actions"><button class="b gold"><span>I have mine</span></button></form>`)}
${modal('m-where', 'Where to?', `${choices([['/games/', 'Browse the games'], ['/docs/getting-started/', 'Get started'], ['/docs/', 'Read the docs']], 'Where to')}<form method="dialog" class="actions"><button class="b quiet small"><span>Stay here</span></button></form>`)}
${modal('m-reset', 'Reset your picks?', `<p>Everything on this page goes back to the set it started with.</p><form method="dialog" class="actions"><button class="b ember" value="reset"><span>Reset</span></button><button class="b quiet" autofocus><span>Keep mine</span></button></form>`)}
${modal('m-set', 'Your set', `<dl class="set">${Object.entries(PICKS).map(([key, [name, list]]) => `<div><dt>${name}</dt><dd data-set-value="${key}">${list.find(o => o[0] === DEFAULTS[key])[1]}</dd></div>`).join('')}</dl><form method="dialog" class="actions">${button('Copy my set', 'gold', { attrs: 'data-copy-set' })}<button class="b quiet"><span>Close</span></button></form>`)}
<div class="toast window game" role="status" hidden></div><i class="ring" aria-hidden="true"></i>`,
    });

    const back = `<div class="wrap back-row">${pinsRow()}<p class="copy"><a href="/style-guide-2/">Back to the style guide</a></p></div><i class="ring" aria-hidden="true"></i>`;
    make('/style-guide-2/landing/', {
        title: 'Sample: landing page',
        body: `${landingHero(cover, legend)}<section class="wrap band2"><h2>Games</h2><p class="copy">Every cover is the game’s own map. The more colour, the more of the ROM is mapped.</p>${pickedCards(games)}</section>
<section class="wrap band2"><h2>What you can do</h2><dl class="cols copy"><div><dt><a href="/projects/illusion-of-gaia-retranslated/">Play a retranslation</a></dt><dd>Build Illusion of Gaia: Retranslated in your browser from your own ROM.</dd></div><div><dt><a href="/docs/kit/patch-development/">Change a game</a></dt><dd>Extract it, edit its assembly, text or graphics, and rebuild it.</dd></div><div><dt><a href="/docs/mapping/">Map a ROM</a></dt><dd>Follow the guide, and prove your map with a byte-exact rebuild.</dd></div><div><dt><a href="/contribute/">Join in</a></dt><dd>Questions, ideas and bug reports are welcome, and you can help without writing code.</dd></div></dl></section>${back}`,
    });
    make('/style-guide-2/games/', {
        title: 'Sample: game list', current: '/games/',
        body: `<div class="wrap page"><h1>Games</h1><p class="copy lead">Each label is the game’s own map: one column for each 64 KiB of the ROM, coloured by what is stored there.</p>${legend}${games.map(g => gameHero(g, { look: 'paper', text: `<p>${mib(g.regions[0].map.size)}${g.docs.length ? `, with ${num(g.docs.length)} pages of notes` : ''}.</p>` })).join('')}</div>${back}`,
    });
    // A real document of the site, to judge the text font on
    const article = /<article>([\s\S]*?)<\/article>/.exec(read(join(dist, 'docs/getting-started/index.html')))[1];
    make('/style-guide-2/document/', { title: 'Sample: document', current: '/docs/', body: `<div class="wrap page doc copy"><article>${article}</article></div>${back}` });
    make('/style-guide-2/phone-cards/', { title: 'Sample: game cards on a phone', current: '/games/', body: `<div class="wrap page"><h1>Games</h1><p class="copy">The more colour, the more of the ROM is <a href="/docs/mapping/">mapped</a>.</p>${pickedCards(games, 2)}</div>${back}` });
    for (const [value, name] of PICKS.menu[1]) make(`/style-guide-2/phone-${value}/`, {
        title: `Phone menu ${name}`, current: '/games/', fixed: { menu: value },
        body: `<base target="_parent"><div class="wrap page"><h1>Games</h1><p class="copy">The more colour, the more of the ROM is <a href="/docs/mapping/">mapped</a>.</p>${pickedCards(some, 2)}</div>${back}`,
    });
}
