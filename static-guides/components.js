// Small scripts of the parts in components.css. Everything also works without them.
// Menus with a cursor: the arrow keys, Home and End move between the links
for (const menu of document.querySelectorAll('[data-cursor-menu]')) menu.addEventListener('keydown', event => {
    const links = [...menu.querySelectorAll('a')], at = links.indexOf(document.activeElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: links.length - 1 }[event.key];
    if (to === undefined || at < 0 || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    links[(to + links.length) % links.length].focus();
});
// The sliding menu starts at the current page
const row = document.querySelector('.menu-row nav'), here = row?.querySelector('[aria-current]');
if (here) row.scrollLeft = here.offsetLeft - row.offsetLeft - 24;
// The theme switch of the style guide
const picker = document.querySelector('#theme-picker');
if (picker) {
    const source = document.querySelector('header .brand source'), auto = source.media;
    picker.hidden = false;
    const apply = () => {
        const theme = new FormData(picker).get('theme');
        if (theme) document.documentElement.dataset.theme = theme; else delete document.documentElement.dataset.theme;
        source.media = !theme ? auto : theme === 'daybreak' ? 'not all' : 'all';
    };
    picker.addEventListener('change', apply);
    apply();   // a reload keeps the choice in some browsers
}
