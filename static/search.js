const form = document.querySelector('#search'), input = form.q, section = form.section, status = document.querySelector('#status'), list = document.querySelector('#results'), more = document.querySelector('#more');
const params = new URLSearchParams(location.search);
input.value = params.get('q') ?? '';
section.value = params.get('section') ?? '';
if (section.selectedIndex < 0) section.value = '';
let engine, found = [], shown = 0, run = 0;

async function show(count) {
    const now = run, first = shown, page = await Promise.all(found.slice(first, first + count).map(r => r.data()));
    if (now !== run) return;
    shown += page.length;
    list.append(...page.map(({ url, meta, excerpt }) => {
        const item = document.createElement('li'), link = document.createElement('a'), where = document.createElement('span'), text = document.createElement('p');
        link.href = url; link.textContent = meta.title;
        where.className = 'fine'; where.textContent = meta.section ?? '';
        text.innerHTML = excerpt;   // Pagefind escapes the text and adds only <mark>
        item.append(link, ' ', where, text);
        return item;
    }));
    more.hidden = shown >= found.length;
    return list.children[first]?.querySelector('a');
}
async function search() {
    const query = input.value.trim(), now = ++run;
    history.replaceState(null, '', query ? `?${new URLSearchParams({ q: query, ...(section.value && { section: section.value }) })}` : location.pathname);
    if (!query) { list.replaceChildren(); more.hidden = true; status.textContent = ''; return; }
    try {
        engine ??= await import('/pagefind/pagefind.js');
        const result = await engine.search(query, section.value ? { filters: { section: section.value } } : {});
        if (now !== run) return;
        found = result.results; shown = 0;
        list.replaceChildren();
        await show(20);
        if (now === run) status.textContent = found.length ? `${found.length} ${found.length === 1 ? 'page' : 'pages'} found` : 'Nothing found. Try fewer or other words.';
    } catch { status.textContent = 'The search could not be loaded. Please reload the page.'; }
}
let timer;
input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 250); });
section.addEventListener('change', search);
form.addEventListener('submit', event => { event.preventDefault(); clearTimeout(timer); search(); });
more.addEventListener('click', async () => (await show(20))?.focus());
search();
