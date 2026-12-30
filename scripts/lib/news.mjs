// What's new: one entry for each released version of a package or game, read from the changelogs on main. Commits never
// become entries, so a merge of 300 commits adds at most one entry for each package or game that it releases.
// A version is Done when its section is on main, and Shipped once people can have it: a package or game when npm shows it, a
// site tool when its live page runs it. The date of an entry is when that happened.
// Two more kinds of entries are `listed`, not shipped: the weekly progress of a map (progress.mjs) and the days of dev (devlog.mjs).
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { devFile, sinceRelease, tagReader } from './devlog.mjs';
import { live, npmTimes, text as fetchText } from './remote.mjs';
import { esc, read } from './util.mjs';

/** The part of every id before the subject. It names no address, so the ids stay the same when the site moves */
export const AUTHORITY = 'tag:gaialabsdev.github.io,2026';
const KIND_NAMES = { kit: 'Kit', game: 'Game', tool: 'Tool', dev: 'On dev' };
export const kindName = kind => KIND_NAMES[kind] ?? kind;

/** Whether an entry is out: a release that people can have, or a listed entry. Only the first kind has the state `shipped` */
export const isOut = e => e.state === 'shipped' || e.state === 'listed';

/** The lines below a heading of a changelog: an optional paragraph, then `- ` lines, optionally under `### Added` and the like */
function parseSection(lines) {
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
    return { note: note.join(' '), sections };
}
/** The lines under `## Unreleased`, without those that explain a metric (`- Metrics us: …`), which are for the mapping work */
export function parseUnreleased(text) {
    const own = /^## +Unreleased[^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(text.replace(/\r\n/g, '\n'));
    return own ? Object.values(parseSection(own[1].split('\n')).sections).flat().filter(t => !/^Metrics\b/.test(t)) : [];
}

/** The released sections of a changelog, as written: `## 1.2.0 (2026-12-24)`, then an optional paragraph, then `- ` lines,
 * optionally under `### Added` and the like. `## Unreleased` and anything that is not a version are left out. */
export function parseChangelog(text) {
    const out = [];
    for (const part of text.replace(/\r\n/g, '\n').split(/^(?=## )/m).slice(1)) {
        const [head, ...lines] = part.split('\n'), m = /^## +v?(\d+\.\d+\.\d+(?:[-+][\w.-]+)?) +\((\d{4}-\d\d-\d\d)\)\s*$/.exec(head);
        if (!m) continue;
        out.push({ version: m[1], date: m[2], ...parseSection(lines) });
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
    if (s.kind !== 'game') return versions.map(v => ({ pkg: s.pkg, tag: `${s.kind === 'tool' ? '' : `${s.key}-`}v${v.version}` }));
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

const older = (a, b) => { const [x, y] = [a, b].map(v => v.split(/[-+]/)[0].split('.').map(Number)), i = x.findIndex((n, k) => n !== y[k]); return i >= 0 && x[i] < y[i]; };
/** When each version of a site tool went live, in place of what npm says about a package. A tool has no registry: the
 * version that its page runs, from its version.json, is out, and so is every older one.
 * @param now its version.json: null when there is none, undefined when it did not answer @param dates of the last deploy by version
 * @param seen the version it ran at the last deploy. Without one, nobody knows since when it runs this one: its page is built again
 * and again, so `builtAt` says nothing about that, and the date in the changelog counts */
export function toolTimes(versions, now, dates = {}, seen) {
    if (now === undefined) return undefined;
    if (!/^\d+(\.\d+)+/.test(now?.version ?? '')) return {};
    return Object.fromEntries(versions.filter(v => !older(now.version, v.version)).map(v => [v.version, dates[v.version] ?? (seen && seen !== now.version && v.version === now.version && now.builtAt ? now.builtAt : `${v.date}T00:00:00.000Z`)]));
}
/** The site tools that say in content/projects.json where their news are: `"news": { "version": "<address of version.json>" }`.
 * Their changelog is CHANGELOG.md on main of their repository, or `news.changelog` there */
export const readTools = (projects, { get = live, getText = fetchText } = {}) => Promise.all(projects.filter(p => p.news).map(async p => {
    const path = p.news.changelog ?? 'CHANGELOG.md', url = `https://github.com/${p.repo}`;
    const [text, now] = await Promise.all([getText(`https://raw.githubusercontent.com/${p.repo}/HEAD/${path}`), get(p.news.version, '')]);
    return { kind: 'tool', key: p.id, path: `tools/${p.id}`, pkg: p.id, title: p.title, text, now, source: { repo: p.repo, url }, sourcePath: path, page: p.link?.href ?? '/projects/#tools', changelog: `${url}/blob/HEAD/${path}` };
}));

/** The versions of one subject, newest first, with their state: done, shipped, or skipped when one never reached npm and a newer one did.
 * Each version is of the package it was published as (packagesOf), and npm is asked under that name.
 * The state comes from npm; without an answer (undefined) it is taken from the last deploy, and an entry never goes back from Shipped.
 * @param npm by package name, when each version went live, @param previous entries of the deployed news.json by id, @param tags those of the repository */
export function entriesOf(s, { npm, previous, tags }) {
    const versions = parseChangelog(s.text ?? read(s.file)), packages = packagesOf(s, versions);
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
            page: s.page, changelog: s.changelog ?? `${s.source.url}/blob/main/${s.sourcePath}`, npm: s.kind === 'tool' ? undefined : `https://www.npmjs.com/package/${e.subject}/v/${e.version}`,
            release: tags.has(tag) ? `${s.source.url}/releases/tag/${tag}` : undefined,
            compare: tags.has(tag) && tags.has(olderTag) ? `${s.source.url}/compare/${olderTag}...${tag}` : undefined,
        };
    });
    return list;
}

const newest = (a, b) => (b.shippedAt ?? b.doneAt).localeCompare(a.shippedAt ?? a.doneAt) || a.id.localeCompare(b.id);
/**
 * Every version of everything, newest first, and what comes next. `warn(text, pkg)` names a package that npm did not answer for
 * @param dev the commits and files of dev (readDev in devlog.mjs); a repository without them has no notes in `coming`
 * @param more entries of other kinds, such as the weekly progress
 * @returns { entries, coming: { waiting, notes }, tools } where `tools` is the version that each site tool runs
 */
export async function readNews({ site, sources, games, projects = [], docPage, warn, dev = {}, more = [] }) {
    const list = subjects({ sources, games, docPage }), [before, tools] = await Promise.all([live(site.url, '/news/news.json'), readTools(projects)]);
    const previous = new Map((before?.entries ?? []).map(e => [e.id, e])), tags = new Map([...list, ...tools].map(s => [s.source.repo, undefined]));
    for (const repo of tags.keys()) tags.set(repo, tagsOf(repo));
    const waiting = [], notes = [], readers = new Map();
    const entries = await Promise.all(list.map(async s => {
        const d = dev[s.kind === 'kit' ? 'kit' : 'games'], text = d && devFile(d.files, s.sourcePath);
        const names = new Set([s.pkg, ...packagesOf(s, parseChangelog(read(s.file))).map(p => p.pkg)]), npm = {};
        for (const name of names) {
            npm[name] = await npmTimes(name);
            if (npm[name] === undefined) warn(`npm did not answer for ${name}: its entries keep the state of the last deploy`, name);
        }
        const own = entriesOf(s, { npm, previous, tags: tags.get(s.source.repo) });
        waiting.push(...own.filter(e => e.state === 'done'));
        if (text !== undefined) {
            // A version that is released on dev and not merged to main yet waits too, and its notes are in its changelog
            const known = new Set(own.map(e => e.id)), ahead = entriesOf({ ...s, text }, { npm, previous, tags: new Set() });
            waiting.push(...ahead.filter(e => e.state === 'done' && !known.has(e.id)));
            if (!readers.has(d)) readers.set(d, tagReader(d.history.dir));
            const next = sinceRelease(s, { commits: d.commits, tagged: readers.get(d), versions: ahead, text });
            if (!next) warn(`${s.title}: no commit of its last release on dev, so its change notes are left out of "Coming next"`);
            else if (next.lines.length) notes.push({ title: s.title, page: s.page, file: s.file, ...next });
        }
        return own;
    }));
    for (const s of tools) {
        const old = [...previous.values()].filter(e => e.kind === 'tool' && e.tags[1] === s.key);
        if (s.text === undefined) { warn(`The changelog of ${s.title} could not be read: its entries stay as they were`); entries.push(old); continue; }
        if (s.text === null) continue;   // it has none yet
        const own = entriesOf(s, { npm: { [s.pkg]: toolTimes(parseChangelog(s.text), s.now, Object.fromEntries(old.filter(e => e.shippedAt).map(e => [e.version, e.shippedAt])), before?.tools?.[s.key]) }, previous, tags: tags.get(s.source.repo) });
        waiting.push(...own.filter(e => e.state === 'done'));
        entries.push(own);
    }
    const byTitle = (a, b) => a.title.localeCompare(b.title), running = s => s.now === undefined ? before?.tools?.[s.key] ?? null : s.now?.version ?? null;
    return { entries: [...entries.flat(), ...more].sort(newest), coming: { waiting: waiting.sort(newest), notes: notes.sort(byTitle) }, tools: Object.fromEntries(tools.map(s => [s.key, running(s)])) };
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
    [(e.kind === 'tool' || e.links.page?.startsWith('/')) && e.links.page, { game: 'Game page', tool: 'Open it' }[e.kind] ?? 'About it'], [e.links.progress, 'Progress, group by group'], [e.links.npm, 'npm'],
    [e.links.release, 'GitHub release'], [e.links.compare, 'Changes in the code'], [e.links.changelog, 'Changelog'], [e.links.commits, 'Commits on GitHub'],
].filter(([href]) => href);

const kindTag = e => `<span class="gl-tag">${e.type === 'progress' ? 'Progress' : kindName(e.kind)}</span>`;
const article = (e, inline) => `<article class="news" id="${e.anchor}"><h3><a href="#${e.anchor}">${esc(e.title)}</a></h3><p class="fine">${kindTag(e)} ${e.when ?? `Released on ${dayOf(e.shippedAt)}`}</p>${entryBody(e, inline, 6)}<p class="fine">${linkList(e).map(([href, text]) => `<a href="${esc(href)}">${text}</a>`).join(' · ')}</p></article>`;
/** Entries one below the other. The progress of a week is folded when more than two maps have some, so that releases stay in view */
function articles(list, inline) {
    const out = [], weeks = Map.groupBy(list.filter(e => e.type === 'progress'), e => e.week);
    for (const e of list) {
        const week = e.type === 'progress' && weeks.get(e.week);
        if (!week || week.length < 3) out.push(article(e, inline));
        else if (e === week[0]) out.push(`<details class="news"><summary>Progress of ${week.length} maps, ${e.when}</summary>${week.map(w => article(w, inline)).join('')}</details>`);
    }
    return out.join('');
}
const byMonth = (list, inline) => [...Map.groupBy(list, e => month(e.type === 'progress' || e.kind === 'dev' ? new Date(Date.parse(e.shippedAt) - 1).toISOString() : e.shippedAt))].map(([name, own]) => `<h2 id="${name.toLowerCase().replace(' ', '-')}">${name}</h2>${articles(own, inline)}`).join('');
const linksOf = list => list.map(([href, text]) => `<a href="${href}">${text}</a>`).join(' or ');

/** "Coming next": the versions that wait, and the change notes on dev since each release. Nothing at all when there are none */
export function comingBox({ waiting, notes }, { inline, box }) {
    if (!waiting.length && !notes.length) return '';
    const folded = items => items.length <= 8 ? `<ul>${items.join('')}</ul>` : `<ul>${items.slice(0, 6).join('')}</ul><details><summary>${items.length - 6} more changes</summary><ul>${items.slice(6).join('')}</ul></details>`;
    return box('Coming next', (waiting.length ? `<p>These versions are ready and wait for the last step:</p><ul>${waiting.map(e => `<li>${esc(e.title)}, ${e.kind === 'tool' ? 'until its site runs it' : 'until npm has it'}</li>`).join('')}</ul>` : '')
        + (notes.length ? `<p>Made since the last release, and part of the next one:</p>${notes.map(n => `<p><strong><a href="${esc(n.page)}">${esc(n.title)}</a></strong>${n.after ? `, after ${esc(n.after)}` : ''}</p>${folded(n.lines.map(t => `<li>${inline(t, n.file)}</li>`))}`).join('')}` : ''));
}

/** The /news/ page: what is out by month, newest first
 * @param feeds of everything, [address, name] @param others the feeds of one part: [name, [[address, name]]] @param coming the box above the list */
export function newsPage(entries, { inline, feeds, others = [], unchecked, coming = '' }) {
    const out = entries.filter(isOut);
    return `<div class="wrap page"><h1>What’s new</h1><p class="lead">Every release of the kit, the game maps and the tools, newest first, and each week how far the maps have come. A version is listed once you can use it.</p>
<p>Follow it in a feed reader: ${linksOf(feeds)}. A feed reader is an app that checks sites for new entries and collects them for you. What happens before a release is on <a href="/news/dev/">the development page</a>.</p>
${others.length ? `<details><summary>Feeds of one part only</summary><ul>${others.map(([name, list]) => `<li>${esc(name)}: ${linksOf(list)}</li>`).join('')}</ul></details>` : ''}
${unchecked.length ? `<p class="fine">npm could not be checked when this page was made, so ${unchecked.map(esc).join(', ')} ${unchecked.length === 1 ? 'shows' : 'show'} what was known before.</p>` : ''}${coming}
${out.length ? byMonth(out, inline) : '<p>Nothing is released yet.</p>'}</div>`;
}

/** The /news/dev/ page: one entry for each day and repository */
export function devPage(entries, { inline, feeds, crumbs }) {
    return `<div class="wrap page">${crumbs}<h1>Development, day by day</h1><p class="lead">What reached the <code>dev</code> branch of gaia-games and gaia-kit: the number of commits, the changes that people will notice, and the branches that were merged. Much of it is not released yet.</p>
<p>Follow it in a feed reader: ${linksOf(feeds)}. Releases are on <a href="/news/">What’s new</a>. A day goes from midnight to midnight UTC and is listed when it is over. What is pushed later counts on the next day.</p>
${entries.length ? byMonth(entries, inline) : '<p>Nothing to show yet.</p>'}</div>`;
}

/** A few entries in short, for other pages: title, date and the first line */
export const newsList = (entries, inline) => `<ul>${entries.map(e => { const lines = Object.values(e.sections).flat(); return `<li><a href="/news/#${e.anchor}">${esc(e.title)}</a> <span class="fine">${e.when ?? dayOf(e.shippedAt)}</span><br>${inline(e.type === 'progress' ? lines.filter(l => !/: still /.test(l)).map(l => l.replace(/%[^%]*$/, '%')).join(', ') : e.note || (lines[0] ?? ''), e.file)}</li>`; }).join('')}</ul>`;

const ABOUT = 'Releases of the GaiaLabs kit, game maps and tools, and the weekly progress of the maps';
/** Atom 1.0 of what is out, the newest `most`. @param id the name of the feed in its id @param hub the WebSub hub */
export function atom(entries, { site, inline, self, page, title, id = 'news', about = ABOUT, hub, most = 50 }) {
    const list = entries.filter(isOut).slice(0, most), x = s => esc(s).replaceAll("'", '&#39;');
    return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<id>${AUTHORITY}:${id}</id>
<title>${x(title)}</title>
<subtitle>${x(about)}</subtitle>${hub ? `\n<link rel="hub" href="${x(hub)}"/>` : ''}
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
export function jsonFeed(entries, { site, inline, self, page, title, about = ABOUT, hub, most = 50 }) {
    return JSON.stringify({
        version: 'https://jsonfeed.org/version/1.1', title, home_page_url: `${site.url}${page}`, feed_url: `${site.url}${self}`,
        description: about, ...(hub ? { hubs: [{ type: 'WebSub', url: hub }] } : {}), icon: `${site.url}/android-chrome-512x512.png`, favicon: `${site.url}/favicon-32x32.png`,
        authors: [{ name: site.name, url: `${site.url}/` }], language: 'en',
        items: entries.filter(isOut).slice(0, most).map(e => ({
            id: e.id, url: `${site.url}${page}#${e.anchor}`, title: e.title, content_html: absolute(entryBody(e, inline), site.url),
            date_published: e.shippedAt, tags: e.tags, external_url: (to => to.startsWith('/') ? `${site.url}${to}` : to)(e.links.page ?? e.links.commits),
        })),
    }, null, 2) + '\n';
}

/** news.json: every entry in every state, for the next build and for other pages. Paths on this computer are left out */
export const newsJson = (entries, sources, more = {}) => JSON.stringify({
    format: 1, built: new Date().toISOString(), sources: Object.fromEntries(Object.values(sources).map(s => [s.repo, s.commit])),
    ...more, entries: entries.map(({ file, ...e }) => e),
}, null, 2) + '\n';
