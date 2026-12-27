// The one source of all colours. build.mjs turns it into CSS and refuses pairs that are hard to read.
const harbor = {
    bg: '#e6eff7', raised: '#f4f8fc', soft: '#d5e4f1', warm: '#fff0c4', ink: '#14324f', dim: '#456079', line: '#b3cadf',
    link: '#07599e', 'on-link': '#ffffff', rule: '#e0a100', fill: '#ffd95c', pointer: '#07599e', shade: '#9cc7ea',
    bar: '#07294a', 'bar-line': '#5cc6ff', 'bar-ink': '#eaf3fb', drop: '#07599e', 'drop-2': '#07294a',
    'ink-face': '#07294a', 'ink-text': '#eaf3fb', shell: '#07294a', 'shell-shade': '#a4c6e2',
    good: '#0b6047', 'good-soft': '#cfeadd', warn: '#6b4800', 'warn-soft': '#ffe7a8', bad: '#992a11', 'bad-soft': '#fbdcd2',
    'ok-bg': '#08543c', 'ok-ink': '#d9f3e8', 'open-bg': '#ffdc80', 'open-ink': '#4a3300', 'stop-bg': '#8f2a12', 'stop-ink': '#ffe5dc',
    'kind-code': '#0a86dd', 'kind-gfx': '#ffc61a', 'kind-sound': '#f2663f', 'kind-text': '#17a77b', 'kind-data': '#6f9cc2', 'kind-raw': '#c5d7e6',
    // One hue for each family: drawing yellow to brown, sound red. Chosen with a search so that any two differ as much as they can, also for colour-blind readers
    'kind-script': '#7541d1', 'kind-sprite': '#befe72', 'kind-tileset': '#63521a', 'kind-tilemap': '#b25b00', 'kind-screen': '#f1b088', 'kind-palette': '#f79df9', 'kind-music': '#c10049', 'kind-spc': '#75022c',
    'kind-other': '#5bd8b3', 'kind-filler': '#787979', 'kind-unknown': '#b0a6c7', 'kind-mixed': '#a8a39b', 'kind-header': '#14324f',
};
const night = {
    ...harbor, bg: '#0a1a2d', raised: '#11263e', soft: '#1a3350', warm: '#2b2713', ink: '#eaf3fb', dim: '#a5bbd0', line: '#28425e',
    link: '#5cc6ff', 'on-link': '#07203a', rule: '#ffc61a', fill: '#7a5c00', pointer: '#ffc61a', shade: '#0a5da3',
    bar: '#11263e', 'bar-line': '#28425e', drop: '#0a86dd', 'drop-2': '#8ec9f2',
    'ink-face': '#eaf3fb', 'ink-text': '#07294a', shell: '#123d66', 'shell-shade': '#050f1c',
    good: '#7fe3bf', 'good-soft': '#0d4030', warn: '#ffd86b', 'warn-soft': '#4a3805', bad: '#ffb8a5', 'bad-soft': '#5e2213',
    'ok-bg': '#0d4030', 'ok-ink': '#a5efd2', 'open-bg': '#4a3805', 'open-ink': '#ffe08a', 'stop-bg': '#5e2213', 'stop-ink': '#ffc9b8',
    'kind-data': '#5f86a8', 'kind-raw': '#1d3550', 'kind-unknown': '#3a628a', 'kind-mixed': '#4d5358', 'kind-header': '#eaf3fb',
};
export const THEMES = {
    harbor: { name: 'Harbor', scheme: 'light', note: 'The standard. A navy bar over a page of mist, with a sky line between them.', colours: harbor },
    shoreline: {
        name: 'Shoreline', scheme: 'light', note: 'Warm paper under navy ink. The maps stand out most here.', colours: {
            ...harbor, bg: '#f0eadc', raised: '#f9f5ea', soft: '#e4dbc6', warm: '#ffe9ad', ink: '#1d2f42', dim: '#565c65', line: '#cfc3a6', 'bar-line': '#ffc61a',
            shade: '#d6c493', 'shell-shade': '#d6c9a6', 'kind-raw': '#d9cfb7', rule: '#dd9c00',
        },
    },
    night: { name: 'Night shift', scheme: 'dark', note: 'For a dark screen. It is also what readers get whose computer is set to dark.', colours: night },
};
/** Navy areas inside any theme: the landing hero, game text windows, cartridges. Class gl-deep */
export const DEEP = { ...night, bg: '#07294a', raised: '#0d3761', soft: '#15446f', dim: '#bcd3e7', line: '#2c5a85', 'kind-raw': '#123d66', 'kind-data': '#6f9cc2' };
/** The same in every theme */
export const FIXED = {
    navy: '#07294a', gold: '#ffc61a', 'gold-lit': '#ffe48a', 'gold-press': '#dc9e00', 'gold-ink': '#0b2038', 'on-dark': '#ffffff',
    sea: '#0873bf', 'sea-lit': '#0a67a8', 'sea-press': '#064f8c', land: '#0d7a58', 'land-lit': '#0b6b4d', 'land-press': '#08543c', ember: '#b8391c', 'ember-lit': '#a43217', 'ember-press': '#8f2a12',
    'shell-soft': '#1c4d7c', 'shell-raw': '#123d66', 'shell-data': '#6f9cc2', 'shell-unknown': '#3a628a', 'shell-mixed': '#4d5358', 'window-gap': '#0a1a2d', 'window-edge': '#0a86dd', scrim: '#050f1cb8', 'scrim-line': '#050f1c33',
};

/** The logo in the colours called Dawn. The word is light on dark, navy on light */
export const LOGO = { pin: '#ffc61a', chip: '#0868ad', sea: '#b4e5ff', land: '#0a76c4', dark: { word: '#eaf3fb', shade: '#0a5da3' }, light: { word: '#0b2038', shade: '#9cc7ea' } };

/** What each colour is for, in the order of the style guide */
export const ROLES = {
    bg: 'The page', raised: 'Panels, fields and code blocks', soft: 'Quiet fills: the current menu line, code in a sentence', warm: 'A band that breaks up the blue, once per page', line: 'Thin lines and frames',
    ink: 'Text', dim: 'Quiet text: captions, notes', link: 'Links, and the text of a tool’s main action', 'on-link': 'Text on the link colour',
    rule: 'The gold line under links, and the pins', fill: 'Highlight behind words', pointer: 'Focus, and what is selected',
    shade: 'Shadow of headlines', bar: 'Top bar', 'bar-line': 'Line below the top bar', shell: 'Cartridges',
    good: 'Worked', warn: 'Take care', bad: 'Went wrong',
};
/** [text, behind it, least contrast] */
export const PAIRS = [
    ...['bg', 'raised', 'soft', 'warm'].flatMap(b => [['ink', b, 7], ['dim', b, 4.5], ['link', b, 4.5]]),
    ...['good', 'warn', 'bad'].flatMap(c => [[c, 'bg', 4.5], [c, 'raised', 4.5], [c, `${c}-soft`, 4.5]]),
    ['on-link', 'link', 4.5], ['bar-ink', 'bar', 7], ['ink-text', 'ink-face', 7], ['ink', 'fill', 4.5],
    ['ok-ink', 'ok-bg', 4.5], ['open-ink', 'open-bg', 4.5], ['stop-ink', 'stop-bg', 4.5], ['pointer', 'bg', 3], ['pointer', 'raised', 3],
];
/** The same for the colours that never change */
export const FIXED_PAIRS = ['gold', 'gold-lit', 'gold-press'].map(b => ['gold-ink', b, 4.5]).concat(['sea', 'land', 'ember'].flatMap(c => [c, `${c}-lit`, `${c}-press`]).map(b => ['on-dark', b, 4.5]));
const light = hex => { const [r, g, b] = [1, 3, 5].map(i => { const n = parseInt(hex.slice(i, i + 2), 16) / 255; return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
