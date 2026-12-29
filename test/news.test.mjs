import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { atom, entriesOf, entryBody, jsonFeed, newsJson, newsPage, parseChangelog, subjects } from '../scripts/lib/news.mjs';

const LOG = `# Changelog

## Unreleased

- Not out yet

## 1.2.0 (2026-12-26)

A note on
two lines.

### Added

- One & <two>
  goes on
* Three

### Fixed

- Four

## 1.1.0 (2026-12-25)

- Never published

## 1.0.0 (2026-12-24)

- [First](/docs/)
`;
const dir = mkdtempSync(join(tmpdir(), 'gaia-news-')), site = { url: 'https://example.test', name: 'GaiaLabs' };
after(() => rmSync(dir, { recursive: true, force: true }));
mkdirSync(join(dir, 'packages/core'), { recursive: true });
mkdirSync(join(dir, 'packages/plain'), { recursive: true });
writeFileSync(join(dir, 'packages/core/CHANGELOG.md'), LOG);
const [core, ...others] = subjects({ sources: { kit: { dir, repo: 'o/kit', url: 'https://github.com/o/kit' } }, games: [], docPage: () => undefined });
const TIMES = { '1.0.0': '2026-12-24T10:00:00.000Z', '1.2.0': '2026-12-26T10:00:00.000Z' };
const make = (npm, previous = new Map(), tags = new Set()) => entriesOf(core, { npm: npm && { '@gaialabs/core': npm }, previous, tags });
const states = list => Object.fromEntries(list.map(e => [e.version, e.state]));
const inline = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2">$1</a>');

test('only released sections of a changelog are read', () => {
    const list = parseChangelog(LOG.replaceAll('\n', '\r\n'));
    assert.deepEqual(list.map(v => v.version), ['1.2.0', '1.1.0', '1.0.0']);
    assert.equal(list[0].note, 'A note on two lines.');
    assert.deepEqual(list[0].sections, { Added: ['One & <two> goes on', 'Three'], Fixed: ['Four'] });
});
test('a folder without a changelog is left out', () => assert.deepEqual(others, []));
test('npm decides what is out; an older version that never got there is skipped', () => {
    assert.deepEqual(states(make(TIMES)), { '1.2.0': 'shipped', '1.1.0': 'skipped', '1.0.0': 'shipped' });
    assert.deepEqual(states(make({ '1.0.0': TIMES['1.0.0'] })), { '1.2.0': 'done', '1.1.0': 'done', '1.0.0': 'shipped' });
});
test('without an answer from npm the last deploy counts, and nothing goes back', () => {
    const before = new Map(make(TIMES).map(e => [e.id, e]));
    assert.deepEqual(states(make(undefined, before)), states(make(TIMES)));
    assert.equal(make({}, before)[0].shippedAt, TIMES['1.2.0']);
    assert.deepEqual(states(make(undefined)), { '1.2.0': 'done', '1.1.0': 'done', '1.0.0': 'done' });
});
test('links to GitHub only where the tags exist', () => {
    const [a, , c] = make(TIMES, new Map(), new Set(['core-v1.2.0', 'core-v1.0.0']));
    assert.equal(a.links.release, 'https://github.com/o/kit/releases/tag/core-v1.2.0');
    assert.equal(a.links.compare, 'https://github.com/o/kit/compare/core-v1.0.0...core-v1.2.0');   // 1.1.0 was never out
    assert.equal(c.links.compare, undefined);
});
test('feeds and page list what is out, with whole addresses, and nothing else', () => {
    const list = make(TIMES), options = { site, inline, self: '/news/feed.xml', page: '/news/', title: 'News' };
    const xml = atom(list, options), feed = JSON.parse(jsonFeed(list, options)), html = newsPage(list, { inline, feeds: [], unchecked: [] });
    assert.equal(xml.match(/<entry>/g).length, 2);
    assert.equal(xml.match(/<updated>(.*?)</)[1], TIMES['1.2.0']);
    assert.ok(xml.includes('href=&quot;https://example.test/docs/&quot;'));
    assert.ok(xml.includes('One &amp;amp; &amp;lt;two&gt;'));
    assert.deepEqual(feed.items.map(i => i.id), ['tag:gaialabsdev.github.io,2026:kit/core/1.2.0', 'tag:gaialabsdev.github.io,2026:kit/core/1.0.0']);
    assert.ok(feed.items.every(i => html.includes(`id="${i.url.split('#')[1]}"`)));
    assert.ok(!(xml + html + JSON.stringify(feed)).includes('Never published'));
});
test('a long list is folded on the page, and whole in the feeds', () => {
    const body = (n, fold) => entryBody({ note: '', sections: { Changes: Array.from({ length: n }, (_, i) => `line ${i}`) } }, inline, fold);
    assert.ok(!body(8, 6).includes('<details>'));   // not worth a click for two lines
    assert.ok(body(9, 6).includes('<summary>3 more changes</summary>'));
    assert.equal(body(9, 6).match(/<li>/g).length, 9);
    assert.ok(!body(30).includes('<details>'));
});
test('news.json holds no path of this computer', () => assert.ok(!newsJson(make(TIMES), {}).includes('gaia-news-')));

// The games were @gaialabs/<game>-baserom until 2026-12-29; their versions started again under @gaialabs/<game>
const GAME_OLD = `# Changelog

## 1.1.0 (2026-12-28)

- Japanese ROM

## 1.0.0 (2026-12-24)

- First map
`;
const GAME_NEW = GAME_OLD.replace('# Changelog\n', `# Changelog

## 0.9.0 (2026-12-30)

- More names

## 0.8.0 (2026-12-29)

The first version as @gaialabs/blazer. Before, the map was published as @gaialabs/blazer-baserom.

- Renamed

## 1.1.0 (2026-12-31)

- Never used: below the note, a later date does not matter
`).replace('## 1.1.0 (2026-12-28)\n\n- Japanese ROM\n\n', '');
const gameOf = (id, log) => {
    const gdir = join(dir, 'games', id);
    mkdirSync(gdir, { recursive: true });
    writeFileSync(join(gdir, 'CHANGELOG.md'), log);
    return subjects({ sources: { kit: { dir: join(dir, 'none') }, games: { dir, repo: 'o/games', url: 'https://github.com/o/games' } }, games: [{ id, dir: gdir, pkg: { name: `@gaialabs/${id}` }, title: id }], docPage: () => undefined })[0];
};
const OLD_TIMES = { '1.0.0': '2026-12-24T10:00:00.000Z', '1.1.0': '2026-12-28T10:00:00.000Z' };
test('a game changelog written before the rename is all of the -baserom package', () => {
    const list = entriesOf(gameOf('iog', GAME_OLD), { npm: { '@gaialabs/iog': {}, '@gaialabs/iog-baserom': OLD_TIMES }, previous: new Map(), tags: new Set(['iog-v1.0.0', 'iog-v1.1.0']) });
    assert.deepEqual(list.map(e => [e.version, e.subject, e.state, e.tag]), [['1.1.0', '@gaialabs/iog-baserom', 'shipped', 'iog-v1.1.0'], ['1.0.0', '@gaialabs/iog-baserom', 'shipped', 'iog-v1.0.0']]);
    assert.equal(list[0].links.npm, 'https://www.npmjs.com/package/@gaialabs/iog-baserom/v/1.1.0');
    assert.equal(list[0].links.release, 'https://github.com/o/games/releases/tag/iog-v1.1.0');
    assert.equal(list[0].links.compare, 'https://github.com/o/games/compare/iog-v1.0.0...iog-v1.1.0');
    assert.equal(list[0].id, 'tag:gaialabsdev.github.io,2026:games/iog/1.1.0');   // as deployed before the rename
});
test('the note of the first new version splits a game changelog between the two packages', () => {
    const tags = new Set(['blazer-v1.0.0', 'blazer-v1.1.0', 'blazer@0.8.0']);
    const list = entriesOf(gameOf('blazer', GAME_NEW), { npm: { '@gaialabs/blazer': { '0.8.0': '2026-12-29T10:00:00.000Z' }, '@gaialabs/blazer-baserom': OLD_TIMES }, previous: new Map(), tags });
    assert.deepEqual(list.map(e => [e.version, e.subject, e.state, e.tag]), [
        ['0.9.0', '@gaialabs/blazer', 'done', 'blazer@0.9.0'], ['0.8.0', '@gaialabs/blazer', 'shipped', 'blazer@0.8.0'],
        ['1.1.0', '@gaialabs/blazer-baserom', 'shipped', 'blazer-v1.1.0'], ['1.0.0', '@gaialabs/blazer-baserom', 'shipped', 'blazer-v1.0.0'],
    ]);
    const [, renamed, old] = list;
    assert.equal(renamed.links.npm, 'https://www.npmjs.com/package/@gaialabs/blazer/v/0.8.0');
    assert.equal(renamed.links.release, 'https://github.com/o/games/releases/tag/blazer@0.8.0');
    assert.equal(renamed.links.compare, 'https://github.com/o/games/compare/blazer-v1.1.0...blazer@0.8.0');
    assert.equal(old.links.npm, 'https://www.npmjs.com/package/@gaialabs/blazer-baserom/v/1.1.0');
    assert.equal(old.links.release, 'https://github.com/o/games/releases/tag/blazer-v1.1.0');
});
test('a version of the new name that the old name also had keeps its own id', () => {
    const log = GAME_NEW.replace('## 0.9.0 (2026-12-30)', '## 1.0.0 (2027-01-10)');
    const list = entriesOf(gameOf('terranigma', log), { npm: {}, previous: new Map(), tags: new Set() });
    const ids = list.map(e => e.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(list[0].id, 'tag:gaialabsdev.github.io,2026:games/terranigma/terranigma@1.0.0');
    assert.equal(list[0].anchor, 'games-terranigma-terranigma-1-0-0');
    assert.equal(list.at(-1).id, 'tag:gaialabsdev.github.io,2026:games/terranigma/1.0.0');
});
test('a game never published as -baserom has only the new name', () => {
    const list = entriesOf(gameOf('brainlord', '# Changelog\n\n## 0.1.0 (2027-01-02)\n\n- First\n'), { npm: { '@gaialabs/brainlord': {} }, previous: new Map(), tags: new Set() });
    assert.deepEqual(list.map(e => [e.subject, e.tag, e.id]), [['@gaialabs/brainlord', 'brainlord@0.1.0', 'tag:gaialabsdev.github.io,2026:games/brainlord/0.1.0']]);
});
test('kit packages keep their name and tags', () => assert.deepEqual(make(TIMES).map(e => [e.subject, e.tag]), [['@gaialabs/core', 'core-v1.2.0'], ['@gaialabs/core', 'core-v1.1.0'], ['@gaialabs/core', 'core-v1.0.0']]));
