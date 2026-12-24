// Small helpers. Every page also works without them.
for (const nav of document.querySelectorAll('details.docnav')) if (matchMedia('(max-width: 60rem)').matches) nav.open = false;
// What scrolls sideways can be reached and named with the keyboard and a screen reader
const mark = () => {
    for (const box of document.querySelectorAll('.scroll, pre')) if (box.scrollWidth > box.clientWidth + 1) {
        box.tabIndex = 0; box.setAttribute('role', 'region'); box.setAttribute('aria-label', box.matches('pre') ? 'Code, scrolls sideways' : 'Table, scrolls sideways');
    } else for (const name of ['tabindex', 'role', 'aria-label']) box.removeAttribute(name);
};
mark();
addEventListener('resize', mark);
// A link into a closed <details> opens it
const reveal = () => { let e; try { e = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { return; } for (let p = e; p; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true; };
addEventListener('hashchange', reveal);
reveal();
