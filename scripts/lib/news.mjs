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

// On 2026-12-29 the games went from @gaialabs/<game>-baserom to @gaialabs/<game>, and their versions started again. The first
// version of a new name says so in its note; every version below it was published under the old name, with tags <game>-v<version>.
// A changelog without that note was written before the rename: what it dates before then is of the old name.
export const RENAMED = '2026-12-29';
const RENAME_NOTE = /The first version as (@[\w./-]+?)\. Before, the map was published as (@[\w./-]+?)\./;

/** The package each version of a changelog was published as, and its tag. `versions` newest first, as parseChangelog gives them */
export function packagesOf(s, versions) {
    if (s.kind !== 'game') return versions.map(v => ({ pkg: s.pkg, tag: `${s.key}-v${v.version}` }));
    const marked = versions.some(v => RENAME_NOTE.test(v.note));
    let pkg = s.pkg;
    return versions.map(v => {
        const own = marked ? pkg : v.date < RENAMED ? `${s.pkg}-baserom` : s.pkg, m = RENAME_NOTE.exec(v.note);
        if (m) pkg = m[2];
        return { pkg: own, tag: own === s.pkg ? `${s.key}@${v.version}` : `${s.key}-v${v.version}` };
    });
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

/** The versions of one subject, newest first, with their state: done, shipped, or skipped when one never reached npm and a newer one did.
 * Each version is of the package it was published as (packagesOf), and npm is asked under that name.
 * The state comes from npm; without an answer (undefined) it is taken from the last deploy, and an entry never goes back from Shipped.
 * @param npm by package name, when each version went live, @param previous entries of the deployed news.json by id, @param tags those of the repository */
export function entriesOf(s, { npm, previous, tags }) {
    const versions = parseChangelog(read(s.file)), packages = packagesOf(s, versions);
    const former = new Set(versions.filter((v, i) => packages[i].pkg !== s.pkg).map(v => v.version));
    const list = versions.map((v, i) => {
        const { pkg, tag } = packages[i];
        // A version of the current name that an older name also had (blazer 1.1.0 twice) gets the name in its id, so both keep their own
        const path = pkg === s.pkg && former.has(v.version) ? `${s.path}/${pkg.split('/').pop()}@${v.version}` : `${s.path}/${v.version}`;
        const id = `${AUTHORITY}:${path}`, old = previous.get(id), times = npm?.[pkg];
        let state = 'done', shippedAt = times?.[v.version];
        if (shippedAt) state = 'shipped';
        else if (old?.state === 'shipped' || (times === undefined && old)) ({ state, shippedAt } = old);
        return {
            id, anchor: path.replace(/[/@.]/g, '-'), kind: s.kind, subject: pkg, tag, name: s.title, version: v.version, state,
            doneAt: v.date, shippedAt, title: `${s.title} ${v.version}`, note: v.note, sections: v.sections, file: s.file, links: {}, tags: [s.kind, s.key],
        };
    });
    const newest = list.findIndex(e => e.state === 'shipped');
    if (newest >= 0) for (const e of list.slice(newest + 1)) if (e.state === 'done') e.state = 'skipped';
    list.forEach((e, i) => {
        // What changed is measured from the version before it that people could install
        const tag = e.tag, older = list.slice(i + 1).find(o => o.state === 'shipped'), olderTag = older?.tag;
        e.links = {
            page: s.page, changelog: s.changelog ?? `${s.source.url}/blob/main/${s.sourcePath}`, npm: `https://www.npmjs.com/package/${e.subject}/v/${e.version}`,
            release: tags.has(tag) ? `${s.source.url}/releases/tag/${tag}` : undefined,
            compare: tags.has(tag) && tags.has(olderTag) ? `${s.source.url}/compare/${olderTag}...${tag}` : undefined,
        };
    });
    return list;
}

/** Every released version of everything, newest first. `warn(text, pkg)` names a package that npm did not answer for */
export async function readNews({ site, sources, games, docPage, warn }) {
    const list = subjects({ sources, games, docPage }), before = await live(site.url, '/news/news.json');
    const previous = new Map((before?.entries ?? []).map(e => [e.id, e])), tags = new Map(list.map(s => [s.source.repo, undefined]));
    for (const repo of tags.keys()) tags.set(repo, tagsOf(repo));
    const entries = await Promise.all(list.map(async s => {
        const names = new Set([s.pkg, ...packagesOf(s, parseChangelog(read(s.file))).map(p => p.pkg)]), npm = {};
        for (const name of names) {
            npm[name] = await npmTimes(name);
            if (npm[name] === undefined) warn(`npm did not answer for ${name}: its entries keep the state of the last deploy`, name);
        }
        return entriesOf(s, { npm, previous, tags: tags.get(s.source.repo) });
    }));
    return entries.flat().sort((a, b) => (b.shippedAt ?? b.doneAt).localeCompare(a.shippedAt ?? a.doneAt) || a.id.localeCompare(b.id));
}

const month = iso => new Date(iso).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayOf = iso => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
/** Links of the site made absolute, for feed readers */
const absolute = (html, base) => html.replace(/(href|src)="\/(?!\/)/g, `$1="${base}/`);

/** The body of one entry as HTML: the note, then the lines of each section
 * @param inline markdown of one line to HTML, without the paragraph around it
 * @param fold a longer list shows this many lines and folds the rest; the feeds give all of them */
export function entryBody(e, inline, fold = Infinity) {
    const groups = Object.entries(e.sections), list = items => `<ul>${items.map(t => `<li>${inline(t, e.file)}</li>`).join('')}</ul>`;
    const lines = items => items.length <= fold + 2 ? list(items) : `${list(items.slice(0, fold))}<details><summary>${items.length - fold} more changes</summary>${list(items.slice(fold))}</details>`;
    return (e.note ? `<p>${inline(e.note, e.file)}</p>` : '') + groups.map(([name, items]) => (groups.length > 1 || name !== 'Changes' ? `<h4>${esc(name)}</h4>` : '') + lines(items)).join('');
}
const linkList = e => [
    [e.links.page.startsWith('/') && e.links.page, e.kind === 'game' ? 'Game page' : 'About it'], [e.links.npm, 'npm'], [e.links.release, 'GitHub release'],
    [e.links.compare, 'Changes in the code'], [e.links.changelog, 'Changelog'],
].filter(([href]) => href);

/** The /news/ page: Shipped entries by month, newest first */
export function newsPage(entries, { inline, feeds, unchecked }) {
    const shipped = entries.filter(e => e.state === 'shipped'), months = Map.groupBy(shipped, e => month(e.shippedAt));
    const article = e => `<article class="news" id="${e.anchor}"><h3><a href="#${e.anchor}">${esc(e.title)}</a></h3><p class="fine"><span class="gl-tag">${kindName(e.kind)}</span> Released on ${dayOf(e.shippedAt)}</p>${entryBody(e, inline, 6)}<p class="fine">${linkList(e).map(([href, text]) => `<a href="${esc(href)}">${text}</a>`).join(' · ')}</p></article>`;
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
