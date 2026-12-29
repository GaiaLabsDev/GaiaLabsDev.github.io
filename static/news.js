// Marks what came out since this browser last opened the page. The list of entries stays in the browser; the first visit marks nothing.
const key = `gaia-news:${location.pathname}`, entries = [...document.querySelectorAll('article.news[id]')];
let seen;
try { seen = JSON.parse(localStorage.getItem(key)); localStorage.setItem(key, JSON.stringify(entries.map(e => e.id))); } catch { /* no storage: no marks */ }
if (Array.isArray(seen)) {
    const mark = place => { const tag = document.createElement('span'); tag.className = 'gl-tag ok'; tag.textContent = 'New'; place.append(' ', tag); };
    const fresh = entries.filter(e => !seen.includes(e.id));
    for (const e of fresh) mark(e.querySelector('h3'));
    for (const fold of new Set(fresh.map(e => e.closest('details')).filter(Boolean))) mark(fold.querySelector('summary'));
}
