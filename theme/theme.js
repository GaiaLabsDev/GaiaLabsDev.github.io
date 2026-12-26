// The theme choice, the map cursor, and arrow keys in game menus. Load as a module; early.js goes into <head> so nothing flashes.
const root = document.documentElement, NAMES = ['harbor', 'shoreline', 'night'];
/** 'auto' follows the computer: Harbor, or Night shift when it is set to dark */
export const getTheme = () => /(?:^|; )gaia-theme=(\w+)/.exec(document.cookie)?.[1] ?? 'auto';
/** A cookie, because all sites below gaia.studio can read it; localStorage stays inside one site. It holds only the name of the theme */
export function setTheme(name) {
    const known = NAMES.includes(name), shared = /(^|\.)gaia\.studio$/.test(location.hostname) ? '; Domain=gaia.studio' : '';
    document.cookie = `gaia-theme=${known ? name : ''}; Path=/; Max-Age=${known ? 31536000 : 0}; SameSite=Lax${shared}${location.protocol === 'https:' ? '; Secure' : ''}`;
    show();
}
function show() {
    const name = getTheme();
    if (NAMES.includes(name)) root.dataset.theme = name; else delete root.dataset.theme;
    for (const select of document.querySelectorAll('[data-gl-picker]')) select.value = NAMES.includes(name) ? name : 'auto';
}
for (const select of document.querySelectorAll('[data-gl-picker]')) select.closest('[hidden]')?.removeAttribute('hidden');
addEventListener('change', ({ target }) => { if (target.matches?.('[data-gl-picker]')) setTheme(target.value); });
addEventListener('visibilitychange', () => { if (!document.hidden) show(); });   // the choice may have changed on another site
addEventListener('pageshow', show);
show();

// The map cursor. A dialog needs its own, because it lies above the page
for (const place of [document.body, ...document.querySelectorAll('dialog')]) if (!place.querySelector(':scope>.gl-ring')) { const ring = document.createElement('i'); ring.className = 'gl-ring'; ring.setAttribute('aria-hidden', 'true'); place.append(ring); }
addEventListener('keydown', event => {
    const menu = event.target.closest?.('.gl-choices'); if (!menu || event.ctrlKey || event.metaKey || event.altKey) return;
    const links = [...menu.querySelectorAll('a,button')], at = links.indexOf(event.target), to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: links.length - 1 }[event.key];
    if (to === undefined || at < 0) return;
    event.preventDefault(); links[(to + links.length) % links.length].focus();
});
