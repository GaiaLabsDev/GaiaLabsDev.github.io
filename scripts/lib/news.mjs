// What's new: one entry for each released version of a package or game, read from the changelogs on main. Commits never
// become entries, so a merge of 300 commits adds at most one entry for each package or game that it releases.
// A version is Done when its section is on main, and Shipped once npm shows it. The date of an entry is when it went live there.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { live, npmTimes } from './remote.mjs';
import { esc, read } from './util.mjs';

/** The part of every id before the subject. It names no address, so the ids stay the same when the site moves */
export const AUTHORITY = 'tag:gaialabsdev.github.io,2026';
const KIND_NAMES = { kit: 'Kit', game: 'Game' };
export const kindName = kind => KIND_NAMES[kind] ?? kind;

/** The released sections of a changelog, as written: `## 1.2.0 (2026-12-24)`, then an optional paragraph, then `- ` lines,
 * optionally under `### Added` and the like. `## Unreleased` and anything that is not a version are left out. */
export function parseChangelog(text) {
    const out = [];
    for (const part of text.replace(/\r\n/g, '\n').split(/^(?=## )/m).slice(1)) {
        const [head, ...lines] = part.split('\n'), m = /^## +v?(\d+\.\d+\.\d+(?:[-+][\w.-]+)?) +\((\d{4}-\d\d-\d\d)\)\s*$/.exec(head);
        if (!m) continue;
        const sections = {}, note = [];
        let current = 'Changes', item;
        for (const line of lines) {
            const h = /^### +(.+?)\s*$/.exec(line), li = /^[-*] +(.*)$/.exec(line);
            if (h) { current = h[1]; item = undefined; }
            else if (li) (sections[current] ??= []).push(item = li[1].trim());
            else if (/^\s+\S/.test(line) && item !== undefined) { const list = sections[current]; list[list.length - 1] = item = `${item} ${line.trim()}`; }
            else if (line.trim()) { if (!Object.keys(sections).length) note.push(line.trim()); }
            else item = undefined;
        }
        out.push({ version: m[1], date: m[2], note: note.join(' '), sections });
    }
    return out;
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] });
/** The tags of a repository; an empty set when GitHub does not answer */
function tagsOf(repo) {
    try { return new Set(git('ls-remote', '--tags', `https://github.com/${repo}.git`).split('\n').map(l => l.split('refs/tags/')[1]?.replace(/\^\{\}$/, '')).filter(Boolean)); }
    catch { return new Set(); }
}

/** Everything that has a changelog of releases: the packages of gaia-kit and the games of gaia-games */
export function subjects({ sources, games, docPage }) {
    const kitDir = join(sources.kit.dir, 'packages'), list = [];
    for (const name of existsSync(kitDir) ? readdirSync(kitDir).sort() : []) {
        const file = join(kitDir, name, 'CHANGELOG.md'), pkg = `@gaialabs/${name}`;
        if (existsSync(file)) list.push({ kind: 'kit', key: name, path: `kit/${name}`, pkg, title: pkg, file, source: sources.kit, sourcePath: `packages/${name}/CHANGELOG.md`, page: docPage(`/docs/kit/${name}/`) ?? `https://www.npmjs.com/package/${pkg}` });
    }
    for (const g of games) {
        const file = join(g.dir, 'CHANGELOG.md');
        if (existsSync(file)) list.push({ kind: 'game', key: g.id, path: `games/${g.id}`, pkg: g.pkg.name, title: g.title, file, source: sources.games, sourcePath: `games/${g.id}/CHANGELOG.md`, page: `/games/${g.id}/`, changelog: `/games/${g.id}/changelog/` });
    }
    return list;
}

/** Every released version, newest first, with its state: done, shipped, or skipped when it never reached npm and a newer
 * version did. `warn(text, pkg)` names a package that npm did not answer for. The state comes from npm; when npm does not answer, it is taken
 * from the deployed news.json, and an entry never goes back from Shipped. */
export async function readNews({ site, sources, games, docPage, warn }) {
    const list = subjects({ sources, games, docPage }), tags = new Map(), previous = new Map();
    const before = await live(site.url, '/news/news.json');
    for (const e of before?.entries ?? []) previous.set(e.id, e);
    const times = Object.fromEntries(await Promise.all(list.map(async s => [s.pkg, await npmTimes(s.pkg)])));
    const entries = [];
    for (const s of list) {
        if (!tags.has(s.source.repo)) tags.set(s.source.repo, tagsOf(s.source.repo));
        const known = tags.get(s.source.repo), versions = parseChangelog(read(s.file)), npm = times[s.pkg];
        if (npm === undefined) warn(`npm did not answer for ${s.pkg}: its entries keep the state of the last deploy`, s.pkg);
        const first = entries.length;
        versions.forEach((v, i) => {
            const id = `${AUTHORITY}:${s.path}/${v.version}`, old = previous.get(id), tag = `${s.key}-v${v.version}`, olderTag = versions[i + 1] && `${s.key}-v${versions[i + 1].version}`;
            let state = 'done', shippedAt = npm?.[v.version];
            if (shippedAt) state = 'shipped';
            else if (old?.state === 'shipped' || (npm === undefined && old)) ({ state, shippedAt } = old);
            entries.push({
                id, anchor: `${s.path.replace('/', '-')}-${v.version}`.replaceAll('.', '-'), kind: s.kind, subject: s.pkg, name: s.title, version: v.version, state,
                doneAt: v.date, shippedAt, title: `${s.title} ${v.version}`, note: v.note, sections: v.sections, file: s.file,
                links: {
                    page: s.page, changelog: s.changelog ?? `${s.source.url}/blob/main/${s.sourcePath}`, npm: `https://www.npmjs.com/package/${s.pkg}/v/${v.version}`,
                    release: known.has(tag) ? `${s.source.url}/releases/tag/${tag}` : undefined,
                    compare: known.has(tag) && olderTag && known.has(olderTag) ? `${s.source.url}/compare/${olderTag}...${tag}` : undefined,
                },
                tags: [s.kind, s.key],
            });
        });
        // A version that never reached npm while a newer one did was skipped, not waiting
        const own = entries.slice(first), newest = own.findIndex(e => e.state === 'shipped');
        if (newest >= 0) for (const e of own.slice(newest + 1)) if (e.state === 'done') e.state = 'skipped';
    }
    return entries.sort((a, b) => (b.shippedAt ?? b.doneAt).localeCompare(a.shippedAt ?? a.doneAt) || a.id.localeCompare(b.id));
}

const month = iso => new Date(iso).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayOf = iso => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
/** Links of the site made absolute, for feed readers */
const absolute = (html, base) => html.replace(/(href|src)="\/(?!\/)/g, `$1="${base}/`);

/** The body of one entry as HTML: the note, then the lines of each section
 * @param inline markdown of one line to HTML, without the paragraph around it */
export function entryBody(e, inline) {
    const groups = Object.entries(e.sections), lines = items => `<ul>${items.map(t => `<li>${inline(t, e.file)}</li>`).join('')}</ul>`;
    return (e.note ? `<p>${inline(e.note, e.file)}</p>` : '') + groups.map(([name, items]) => (groups.length > 1 || name !== 'Changes' ? `<h4>${esc(name)}</h4>` : '') + lines(items)).join('');
}
const linkList = e => [
    [e.links.page.startsWith('/') && e.links.page, e.kind === 'game' ? 'Game page' : 'About it'], [e.links.npm, 'npm'], [e.links.release, 'GitHub release'],
    [e.links.compare, 'Changes in the code'], [e.links.changelog, 'Changelog'],
].filter(([href]) => href);

/** The /news/ page: Shipped entries by month, newest first */
export function newsPage(entries, { inline, feeds, unchecked }) {
    const shipped = entries.filter(e => e.state === 'shipped'), months = Map.groupBy(shipped, e => month(e.shippedAt));
    const article = e => `<article class="news" id="${e.anchor}"><h3><a href="#${e.anchor}">${esc(e.title)}</a></h3><p class="fine"><span class="gl-tag">${kindName(e.kind)}</span> Released on ${dayOf(e.shippedAt)}</p>${entryBody(e, inline)}<p class="fine">${linkList(e).map(([href, text]) => `<a href="${esc(href)}">${text}</a>`).join(' · ')}</p></article>`;
    return `<div class="wrap page"><h1>What’s new</h1><p class="lead">Every release of the kit and of the game maps, newest first. A version is listed once you can install it from npm.</p>
<p>Follow it in a feed reader: ${feeds.map(([href, text]) => `<a href="${href}">${text}</a>`).join(' or ')}. A feed reader is an app that checks sites for new entries and collects them for you.</p>
${unchecked.length ? `<p class="fine">npm could not be checked when this page was made, so ${unchecked.map(esc).join(', ')} ${unchecked.length === 1 ? 'shows' : 'show'} what was known before.</p>` : ''}
${shipped.length ? [...months].map(([name, list]) => `<h2 id="${name.toLowerCase().replace(' ', '-')}">${name}</h2>${list.map(article).join('')}`).join('') : '<p>Nothing is released yet.</p>'}</div>`;
}

/** Atom 1.0 of the Shipped entries, the newest `most` */
export function atom(entries, { site, inline, self, page, title, most = 50 }) {
    const list = entries.filter(e => e.state === 'shipped').slice(0, most), x = s => esc(s).replaceAll("'", '&#39;');
    return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<id>${AUTHORITY}:news</id>
<title>${x(title)}</title>
<subtitle>Releases of the GaiaLabs kit and game maps</subtitle>
<link rel="self" type="application/atom+xml" href="${site.url}${self}"/>
<link rel="alternate" type="text/html" href="${site.url}${page}"/>
<updated>${list[0]?.shippedAt ?? new Date(0).toISOString()}</updated>
<author><name>${x(site.name)}</name><uri>${site.url}/</uri></author>
<icon>${site.url}/favicon-32x32.png</icon>
${list.map(e => `<entry>
<id>${e.id}</id>
<title>${x(e.title)}</title>
<link rel="alternate" type="text/html" href="${site.url}${page}#${e.anchor}"/>
<published>${e.shippedAt}</published>
<updated>${e.shippedAt}</updated>
<category term="${e.kind}" label="${kindName(e.kind)}"/>
<content type="html">${x(absolute(entryBody(e, inline), site.url))}</content>
</entry>`).join('\n')}
</feed>
`;
}

/** JSON Feed 1.1 of the same entries */
export function jsonFeed(entries, { site, inline, self, page, title, most = 50 }) {
    return JSON.stringify({
        version: 'https://jsonfeed.org/version/1.1', title, home_page_url: `${site.url}${page}`, feed_url: `${site.url}${self}`,
        description: 'Releases of the GaiaLabs kit and game maps', icon: `${site.url}/android-chrome-512x512.png`, favicon: `${site.url}/favicon-32x32.png`,
        authors: [{ name: site.name, url: `${site.url}/` }], language: 'en',
        items: entries.filter(e => e.state === 'shipped').slice(0, most).map(e => ({
            id: e.id, url: `${site.url}${page}#${e.anchor}`, title: e.title, content_html: absolute(entryBody(e, inline), site.url),
            date_published: e.shippedAt, tags: e.tags, external_url: e.links.page.startsWith('/') ? `${site.url}${e.links.page}` : e.links.page,
        })),
    }, null, 2) + '\n';
}

/** news.json: every entry in every state, for the next build and for other pages. Paths on this computer are left out */
export const newsJson = (entries, sources) => JSON.stringify({
    format: 1, built: new Date().toISOString(), sources: Object.fromEntries(Object.values(sources).map(s => [s.repo, s.commit])),
    entries: entries.map(({ file, ...e }) => e),
}, null, 2) + '\n';
