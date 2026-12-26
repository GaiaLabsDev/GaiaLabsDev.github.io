// Scripts of the second style guide: the picks, and the small behaviours of its parts
const root = document.documentElement, STORE = 'style-guide-2', $$ = (s, from = document) => [...from.querySelectorAll(s)];
const stored = () => { try { return JSON.parse(localStorage.getItem(STORE) ?? '{}'); } catch { return {}; } };
const save = value => { try { localStorage.setItem(STORE, JSON.stringify(value)); } catch { /* private window: the picks last until the page closes */ } };
if (window !== top) root.dataset.frame = 'phone';
const defaults = {};
for (const input of $$('[name^="pick-"]')) if (input.defaultChecked) defaults[input.dataset.key] = input.value;

// ---- Contrast, measured from the colours on the page ----
const brightness = color => { const [r, g, b] = color.match(/[\d.]+/g).map(n => { n /= 255; return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const probe = document.createElement('i');
const colour = (element, name) => { element.append(probe); probe.style.color = `var(${name})`; const c = getComputedStyle(probe).color; probe.remove(); return c; };
const ratio = (a, b) => { const [x, y] = [brightness(a), brightness(b)].sort((p, q) => q - p); return ((x + .05) / (y + .05)).toFixed(1); };
function measure() {
    for (const note of $$('[data-contrast]')) { const box = note.parentElement; note.textContent = `Text ${ratio(colour(box, '--ink'), colour(box, '--bg'))} to 1, quiet text ${ratio(colour(box, '--dim'), colour(box, '--bg'))} to 1`; }
    for (const note of $$('[data-logo-contrast]')) { const box = note.previousElementSibling, chip = colour(box, '--l-chip'), sea = colour(box, '--l-sea'); note.innerHTML = `Earth on chip <b>${ratio(sea, chip)}</b><br>Land on sea <b>${ratio(colour(box, '--l-land'), sea)}</b>`; }
}

// ---- Picks ----
function apply(picks) {
    for (const [key, value] of Object.entries({ ...defaults, ...picks })) if (!root.hasAttribute(`data-fixed-${key}`)) root.setAttribute(`data-${key}`, value);
    for (const input of $$('[data-key]')) {
        input.checked = root.getAttribute(`data-${input.dataset.key}`) === input.value;
        if (input.checked) for (const out of $$(`[data-set-value="${input.dataset.key}"]`)) out.textContent = input.closest('label').querySelector('span').textContent;
    }
    measure();
}
apply(stored());
addEventListener('change', ({ target }) => { if (!target.dataset?.key) return; const next = { ...stored(), [target.dataset.key]: target.value }; save(next); apply({ ...current(), ...next }); });
const current = () => Object.fromEntries(Object.keys(defaults).map(key => [key, root.getAttribute(`data-${key}`)]));
addEventListener('storage', event => { if (event.key === STORE) apply(stored()); });   // other tabs, and the phone frames

// ---- Messages, dialogs, copy ----
const toast = document.querySelector('.toast'); let timer;
const say = text => { toast.hidden = false; toast.textContent = text; clearTimeout(timer); timer = setTimeout(() => toast.hidden = true, 3500); };
const reset = document.querySelector('#m-reset');
reset?.addEventListener('close', () => { if (reset.returnValue === 'reset') { save({}); apply({}); say('Back to the set it started with.'); } reset.returnValue = ''; });
addEventListener('click', async ({ target }) => {
    const button = target.closest('button'); if (!button) return;
    if (button.dataset.open) document.getElementById(button.dataset.open).showModal();
    if (button.dataset.toast) say(button.dataset.toast);
    if (button.hasAttribute('aria-pressed')) button.setAttribute('aria-pressed', button.getAttribute('aria-pressed') !== 'true');
    if ('copySet' in button.dataset) {
        const text = $$('[data-set] div').map(row => `${row.children[0].textContent}: ${row.children[1].textContent}`).join('\n'), face = button.firstElementChild;
        try { await navigator.clipboard.writeText(text); face.textContent = 'Copied'; } catch { face.textContent = 'Copying is blocked'; }
        setTimeout(() => face.textContent = 'Copy my set', 2000);
    }
    if (button.dataset.busy && !button.classList.contains('busy')) {
        const face = button.firstElementChild, text = face.textContent;
        button.style.minWidth = `${button.offsetWidth}px`; button.classList.add('busy'); face.textContent = button.dataset.busy;
        setTimeout(() => { button.classList.remove('busy'); face.textContent = 'Done'; setTimeout(() => face.textContent = text, 1500); }, 3600);
    }
    if ('walk' in button.dataset) walk();
    const steps = button.closest('[data-steps]');
    if (steps) { const pages = $$('p', steps), at = pages.findIndex(p => !p.hidden), next = (at + 1) % pages.length; pages[at].hidden = true; pages[next].hidden = false; steps.querySelector('.count').textContent = `${next + 1} of ${pages.length}`; }
});
// Shows the focus on one part after the other. Browsers hide the real focus after a click, so the part wears its look with .is-focus
let walking;
function light(stop) {
    for (const e of $$('.try :is(a,button,input)')) { e.classList.toggle('is-focus', e === stop); e.parentElement.classList.toggle('spot', e === stop); }
}
function walk() {
    const row = document.querySelector('.try'), stops = $$(':is(a,button,input)', row); let at = 0; clearInterval(walking);
    const step = () => { row.dataset.f = root.dataset.focus; light(stops[at]); if (at++ === stops.length) clearInterval(walking); };
    step(); walking = setInterval(step, 1100);
}
addEventListener('keydown', () => { clearInterval(walking); light(); });
// Arrow keys in a menu with a cursor
for (const menu of $$('[data-cursor-menu]')) menu.addEventListener('keydown', event => {
    const links = $$('a', menu), at = links.indexOf(document.activeElement), to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: links.length - 1 }[event.key];
    if (to === undefined || at < 0 || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault(); links[(to + links.length) % links.length].focus();
});
// The phone frames start with their menu open
if (location.hash === '#menu' && matchMedia('(max-width: 44rem)').matches) document.querySelector('#menu')?.showPopover();
// The list of sections follows the page
const toc = new Map($$('.toc2 a').map(a => [a.hash.slice(1), a]));
if (toc.size) {
    const follow = () => { let now; for (const id of toc.keys()) if (document.getElementById(id).getBoundingClientRect().top < innerHeight * .35) now = id; for (const [id, a] of toc) if (id === now) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); };
    addEventListener('scroll', follow, { passive: true }); follow();
}
