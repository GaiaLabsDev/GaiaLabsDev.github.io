import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changeNotes, daysOf, mergedBranch, reach, sinceRelease } from '../scripts/lib/devlog.mjs';
import { newlyShipped } from '../scripts/lib/discord.mjs';
import { atom, comingBox, entriesOf, jsonFeed, newsPage, parseChangelog, parseUnreleased, readTools, toolTimes } from '../scripts/lib/news.mjs';
import { monday, movesOf, progressOf } from '../scripts/lib/progress.mjs';
import { changedFeeds, publish, settled } from '../scripts/lib/websub.mjs';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const inline = text => text.replaceAll('<', '&lt;'), site = { url: 'https://example.test', name: 'GaiaLabs' };
/** Commits from oldest to newest: [hash, date, message, ...parents]; without parents, the one before */
const history = (...list) => ({ head: list.at(-1)[0], commits: new Map(list.map(([hash, date, message, ...parents], i) => [hash, { hash, date, message, parents: parents.length ? parents : i ? [list[i - 1][0]] : [] }]).reverse()) });
const repo = { repo: 'o/kit', url: 'https://github.com/o/kit', file: 'README.md' }, at = date => Date.parse(`${date}T12:00:00Z`);

test('change notes: more lines, several packages, and no fix: in public', () => {
    assert.deepEqual(changeNotes('Subject\r\n\r\nChange-core: one\r\n  goes on\r\nChange-rs1: fix: no crash\r\nCo-Authored-By: x'), [['core', 'one goes on'], ['rs1', 'No crash']]);
    assert.deepEqual(changeNotes('Changes nothing\n\nChange-core:'), []);
});
test('the branch of a merge, but not main, dev, snapshots or integration branches', () => {
    assert.deepEqual(mergedBranch("Merge branch 'tools/views' into dev"), { name: 'tools/views', text: '' });
    assert.equal(mergedBranch("Merge branch 'refs/heads/tools/render' into dev").name, 'tools/render');
    assert.deepEqual(mergedBranch('Merge tools/timings into dev: run timings'), { name: 'tools/timings', text: 'run timings' });
    assert.equal(mergedBranch('Merge pull request #3 from someone/fix-it').name, 'fix-it');
    for (const m of ['Merge pull request #15 from GaiaLabsDev/dev', 'Merge origin/main into the snapshot of dev at 617ad77', "Merge branch 'tools/integrate-1229' into dev", 'Merge pull request #9 from GaiaLabsDev/snapshot/2026-12-28-9aa75c8', 'Merge the maps']) assert.equal(mergedBranch(m), undefined, m);
});

const WEEK = history(['a', '2026-12-26', 'One\n\nChange-core: A'], ['b', '2026-12-27', 'Two'], ['c', '2026-12-27', 'Side', 'a'], ['m', '2026-12-28', "Merge branch 'x/y' into dev", 'b', 'c'], ['d', '2026-12-29', 'Today']);
test('one entry for each day that is over, merges counted as branches', () => {
    const { closed, entries } = daysOf({ ...repo, ...WEEK }, { nameOf: id => `@gaialabs/${id}`, now: at('2026-12-29') });
    assert.deepEqual(entries.map(e => e.title), ['kit, Dec 28, 2026: 0 commits', 'kit, Dec 27, 2026: 2 commits', 'kit, Dec 26, 2026: 1 commit']);
    assert.deepEqual(entries.map(e => e.sections), [{ 'Branches merged': ['`x/y`'] }, {}, { '@gaialabs/core': ['A'] }]);
    assert.deepEqual(closed, { day: '2026-12-28', head: 'd' });
});
test('a day that was shown stays; what is pushed later counts on the next day, once', () => {
    const before = daysOf({ ...repo, ...WEEK }, { now: at('2026-12-29') });
    const later = { ...WEEK, head: 'n', commits: new Map([...history(['late', '2026-12-26', 'Late\n\nChange-core: B', 'a'], ['n', '2026-12-30', 'Merge tools/late into dev', 'd', 'late']).commits, ...WEEK.commits]) };
    const same = daysOf({ ...repo, ...later }, { before, now: at('2026-12-29') });
    assert.deepEqual(same.entries.map(e => e.title), before.entries.map(e => e.title));
    // The build of the same day moved the head on, and must not lose the late commit
    const next = daysOf({ ...repo, ...later }, { before: same, now: at('2026-12-31') }), titles = next.entries.map(e => e.title);
    assert.deepEqual(titles.slice(0, 2), ['kit, Dec 30, 2026: 0 commits', 'kit, Dec 29, 2026: 2 commits']);
    assert.deepEqual(titles.slice(2), before.entries.map(e => e.title));
    assert.deepEqual(next.entries[1].sections, { core: ['B'] });
});
test('after a forced push every commit counts on its own date again', () => {
    const { entries } = daysOf({ ...repo, ...WEEK }, { before: { closed: { day: '2026-12-28', head: 'gone' }, entries: [] }, now: at('2026-12-29') });
    assert.equal(entries.length, 3);
});

const CORE = { key: 'core' }, V = [{ version: '1.0.0', tag: 'core-v1.0.0' }];
const LINE = history(['a', '2026-12-26', 'Old\n\nChange-core: old'], ['r', '2026-12-27', 'Release core 1.0.0'], ['s', '2026-12-26', 'Side\n\nChange-core: side\nChange-view: other', 'a'], ['m', '2026-12-28', 'Merge x/s', 'r', 's']);
test('the notes since the release, also from a branch that is older than it', () => {
    for (const tagged of [() => 'r', () => undefined]) assert.deepEqual(sinceRelease(CORE, { ...LINE, tagged, versions: V, text: '' }), { after: '1.0.0', lines: ['side'] });
    assert.deepEqual(sinceRelease(CORE, { ...LINE, tagged: () => undefined, versions: [], text: '' }).lines, ['side', 'old']);   // never released
    assert.equal(sinceRelease(CORE, { ...LINE, tagged: () => undefined, versions: [{ version: '2.0.0', tag: 'x' }], text: '' }), undefined);
});
test('a text under Unreleased takes the place of the notes, without the lines about metrics', () => {
    const text = '# Changelog\n\n## Unreleased\n\n- Ready\n  text\n- Metrics us: why\n\n## 1.0.0 (2026-12-27)\n\n- Out\n';
    assert.deepEqual(parseUnreleased(text), ['Ready text']);
    assert.deepEqual(parseUnreleased('# Changelog\n\n## Unreleased\n\n- Last'), ['Last']);
    assert.deepEqual(sinceRelease(CORE, { ...LINE, tagged: () => 'r', versions: V, text }).lines, ['Ready text']);
});
test('the box is not there when nothing comes', () => {
    const box = (name, html) => `<b>${name}</b>${html}`;
    assert.equal(comingBox({ waiting: [], notes: [] }, { inline, box }), '');
    const html = comingBox({ waiting: [{ title: 'core 1.1.0', kind: 'kit' }], notes: [{ title: 'core', page: '/k/', after: '1.0.0', lines: Array.from({ length: 9 }, (_, i) => `<n${i}>`) }] }, { inline, box });
    assert.ok(html.includes('core 1.1.0, until npm has it') && html.includes('3 more changes') && html.includes('&lt;n8>'));
    assert.ok(newsPage([], { inline, feeds: [], unchecked: [], coming: html }).includes('Coming next'));
});

const m = (date, folder, mapped, verified, named, stage = 'started') => ({ date, folder, stage, mapped, of: 1000, verified, named, labels: 100 });
test('weeks begin on Monday', () => assert.deepEqual(['2026-12-20', '2026-12-21', '2026-12-27', '2026-12-28'].map(monday), ['2026-12-14', '2026-12-21', '2026-12-21', '2026-12-28']));
test('a point or more in one number gives an entry with all three; less gives none', () => {
    const before = m('2026-12-18', 'a', 500, 250, 10);
    assert.deepEqual(movesOf([before, m('2026-12-22', 'b', 509, 254, 10)], '2026-12-21'), []);
    assert.deepEqual(movesOf([before, m('2026-12-22', 'b', 510, 255, 10)], '2026-12-21').map(x => x.slice(0, 3)), [['Mapped', 50, 51], ['Accuracy', 50, 50], ['Named', 10, 10]]);
    assert.equal(movesOf([before, m('2026-12-22', 'b', 480, 240, 10)], '2026-12-21').length, 3);   // down counts too
    assert.deepEqual(movesOf([before], '2026-12-21'), []);
});
test('the same map measured with other rules is no progress', () => {
    assert.deepEqual(movesOf([m('2026-12-18', 'a', 500, 250, 10), m('2026-12-22', 'a', 500, 250, 70)], '2026-12-21'), []);
    assert.deepEqual(movesOf([m('2026-12-18', 'a', 500, 250, 10), m('2026-12-22', 'a', 500, 250, 70), m('2026-12-23', 'b', 500, 250, 72)], '2026-12-21')[2].slice(1, 3), [70, 72]);
});
test('a map that was only set up has no accuracy to compare', () => assert.deepEqual(movesOf([m('2026-12-22', 'a', 1, 1, 0, 'setup'), m('2026-12-23', 'b', 300, 200, 0)], '2026-12-21').map(x => x[0]), ['Mapped', 'Named']));

const GAMES = [{ id: 'iog', title: 'Illusion of Gaia', regions: [{ key: 'us', title: 'Illusion of Gaia (USA)', metrics: { history: [m('2026-12-22', 'a', 500, 250, 10), m('2026-12-23', 'b', 600, 300, 10), m('2026-12-29', 'c', 900, 450, 10)] } }] }];
test('progress is in the feeds and on the page, and never goes to Discord', () => {
    const list = progressOf(GAMES, { progressUrl: () => undefined, now: at('2026-12-29') });
    assert.deepEqual(list.map(e => [e.id, e.shippedAt, e.when]), [['tag:gaialabsdev.github.io,2026:progress/iog/us/2026-12-21', '2026-12-28T00:00:00.000Z', 'Dec 21 to Dec 27, 2026']]);   // not the week that goes on
    assert.deepEqual(list[0].sections.Changes.map(t => t.split('%')[0]), ['Mapped: from 50.0', 'Accuracy: still 50.0', 'Named: still 10.0']);
    const options = { site, inline, self: '/x', page: '/news/', title: 'T', id: 'news/games', hub: 'https://hub.test/' }, xml = atom(list, options), feed = JSON.parse(jsonFeed(list, options));
    assert.equal(xml.match(/<entry>/g).length, 1);
    assert.ok(xml.includes('<id>tag:gaialabsdev.github.io,2026:news/games</id>') && xml.includes('<link rel="hub" href="https://hub.test/"/>'));
    assert.deepEqual([feed.items.length, feed.hubs], [1, [{ type: 'WebSub', url: 'https://hub.test/' }]]);
    assert.ok(newsPage(list, { inline, feeds: [], unchecked: [] }).includes(`id="${list[0].anchor}"`));
    assert.deepEqual(newlyShipped({ entries: [{ state: 'shipped', id: 'x' }] }, { entries: list }, at('2026-12-29')), []);
});

const LOG = '# Changelog\n\n## 0.3.0 (2026-12-30)\n\n- C\n\n## 0.10.0 (2026-12-29)\n\n- B\n\n## 0.2.0 (2026-12-27)\n\n- A\n', versions = parseChangelog(LOG.replace('0.3.0', '0.11.0'));
test('a tool is out up to the version that its page runs, and keeps the time it was first seen', () => {
    const now = { version: '0.10.0', builtAt: '2026-12-29T10:00:00.000Z' };
    assert.deepEqual(toolTimes(versions, now, {}, '0.2.0'), { '0.10.0': now.builtAt, '0.2.0': '2026-12-27T00:00:00.000Z' });
    // Seen for the first time: it may have run for long
    assert.equal(toolTimes(versions, now)['0.10.0'], '2026-12-29T00:00:00.000Z');
    assert.equal(toolTimes(versions, { ...now, builtAt: '2026-12-31T10:00:00.000Z' }, { '0.10.0': now.builtAt })['0.10.0'], now.builtAt);
    assert.deepEqual([toolTimes(versions, null), toolTimes(versions, { version: null }), toolTimes(versions, undefined)], [{}, {}, undefined]);
});
test('tools: from the project list to entries, without npm', async () => {
    const asked = [], projects = [{ id: 'gaia-kit' }, { id: 'explore', title: 'ROM explorer', repo: 'o/explore', link: { href: 'https://example.test/explore/' }, news: { version: 'https://example.test/explore/version.json' } }];
    const [tool, ...rest] = await readTools(projects, { get: async (...a) => { asked.push(a.join('')); return { version: '0.10.0', builtAt: '2026-12-29T10:00:00.000Z' }; }, getText: async u => { asked.push(u); return LOG.replace('0.3.0', '0.11.0'); } });
    assert.deepEqual(rest, []);
    assert.deepEqual(asked.sort(), ['https://example.test/explore/version.json', 'https://raw.githubusercontent.com/o/explore/HEAD/CHANGELOG.md']);
    const list = entriesOf(tool, { npm: { explore: toolTimes(versions, tool.now) }, previous: new Map(), tags: new Set(['v0.10.0', 'v0.2.0']) });
    assert.deepEqual(list.map(e => [e.version, e.state]), [['0.11.0', 'done'], ['0.10.0', 'shipped'], ['0.2.0', 'shipped']]);
    assert.equal(list[1].id, 'tag:gaialabsdev.github.io,2026:tools/explore/0.10.0');
    assert.deepEqual([list[1].links.npm, list[1].links.compare], [undefined, 'https://github.com/o/explore/compare/v0.2.0...v0.10.0']);
    assert.ok(newsPage(list, { inline, feeds: [], unchecked: [] }).includes('ROM explorer 0.10.0'));
});

test('WebSub: only changed feeds, after the site shows them, in one request', async () => {
    const dist = mkdtempSync(join(tmpdir(), 'gaia-websub-'));
    try {
        mkdirSync(join(dist, 'news/kit'), { recursive: true });
        for (const [f, t] of [['feed.xml', 'same'], ['feed.json', 'new'], ['news.json', 'x'], ['kit/feed.xml', 'first']]) writeFileSync(join(dist, 'news', f), t);
        const live = { '/news/feed.xml': 'same', '/news/feed.json': 'old' }, read = async to => live[to.slice(site.url.length)] === undefined ? undefined : Buffer.from(live[to.slice(site.url.length)]);
        const feeds = await changedFeeds(dist, site.url, read);
        assert.deepEqual(feeds.map(f => f.path), ['/news/feed.json', '/news/kit/feed.xml']);
        let waits = 0;
        assert.deepEqual(await settled(feeds, site.url, read, { pause: async () => { waits++; Object.assign(live, { '/news/feed.json': 'new', '/news/kit/feed.xml': 'first' }); } }), []);
        assert.equal(waits, 1);
        assert.equal((await settled([{ path: '/news/none', hash: 'x' }], site.url, read, { tries: 2, pause: async () => {} })).length, 1);
    } finally { rmSync(dist, { recursive: true, force: true }); }
    const sent = [], answers = [503, 204];
    await publish('https://hub.test/', ['https://a.test/1', 'https://a.test/2'], { pause: async () => {}, send: async (to, o) => { sent.push([to, o.method, String(o.body)]); const status = answers.shift(); return { ok: status < 300, status }; } });
    assert.equal(sent.length, 2);
    assert.deepEqual(sent[1], ['https://hub.test/', 'POST', 'hub.mode=publish&hub.url=https%3A%2F%2Fa.test%2F1&hub.url=https%3A%2F%2Fa.test%2F2']);
    await assert.rejects(publish('https://hub.test/', ['x'], { send: async () => ({ ok: false, status: 400 }) }), /HTTP 400/);
});
