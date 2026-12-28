import assert from 'node:assert/strict';
import { test } from 'node:test';
import { embed, messages, newlyShipped, post } from '../scripts/lib/discord.mjs';

const url = 'https://example.test', now = Date.parse('2026-12-28T12:00:00Z'), HOOK = 'https://discord.com/api/webhooks/123/secret-part';
const entry = (version, state = 'shipped', shippedAt = '2026-12-28T10:00:00.000Z', lines = ['One']) => ({ id: `kit/core/${version}`, anchor: `kit-core-${version.replaceAll('.', '-')}`, kind: 'kit', title: `core ${version}`, state, shippedAt, note: '', sections: { Changes: lines } });
const news = (...entries) => ({ entries });

test('only what this deploy ships is new, the oldest first', () => {
    const before = news(entry('1.0.0'), entry('1.1.0', 'done', undefined));
    const after = news(entry('1.2.0', 'shipped', '2026-12-28T11:00:00.000Z'), entry('1.1.0'), entry('1.0.0'), entry('1.3.0', 'done', undefined));
    assert.deepEqual(newlyShipped(before, after, now).map(e => e.title), ['core 1.1.0', 'core 1.2.0']);
    assert.deepEqual(newlyShipped(after, after, now), []);
});
test('the history is never posted: not without a live site to compare with, and not what is old', () => {
    const after = news(entry('1.1.0'));
    for (const before of [undefined, null, {}, news()]) assert.deepEqual(newlyShipped(before, after, now), []);
    assert.deepEqual(newlyShipped(news(entry('0.9.0')), news(entry('1.0.0', 'shipped', '2026-12-01T00:00:00.000Z')), now), []);
});
test('an embed has whole links, a few lines, and leads to the rest', () => {
    const e = embed({ ...entry('1.1.0', 'shipped', undefined, ['**Changed:** see [docs](/docs/) and [npm](https://npm.test/x "T")', '[a file](docs/a.md)', ...Array(8).fill('x')]), note: 'Hello' }, url);
    assert.equal(e.url, 'https://example.test/news/#kit-core-1-1-0');
    assert.ok(e.description.startsWith('Hello\n\n- **Changed:** see [docs](https://example.test/docs/) and [npm](https://npm.test/x)\n- a file\n- x'));
    assert.ok(e.description.endsWith('\n[and 4 more](https://example.test/news/#kit-core-1-1-0)'));
    assert.ok(!embed(entry('1.1.0', 'shipped', undefined, Array(8).fill('x')), url).description.includes('more'));   // as on the page
});
test('messages keep to the limits of Discord and mention nobody', () => {
    const list = messages(Array.from({ length: 25 }, (_, i) => entry(`1.${i}.0`, 'shipped', undefined, Array(20).fill('@everyone '.repeat(i % 2 ? 1 : 90)))), url);
    assert.equal(list.flatMap(m => m.embeds).length, 25);
    for (const m of list) {
        assert.ok(m.embeds.length <= 10 && m.embeds.reduce((n, e) => n + e.title.length + e.description.length, 0) <= 6000);
        assert.deepEqual(m.allowed_mentions, { parse: [] });
    }
    assert.deepEqual(messages([], url), []);
});
test('posting waits when Discord asks for it, and stops at a refusal', async () => {
    const answers = [new Response('{"retry_after":0.5}', { status: 429 }), new Response('', { status: 502 }), new Response('{}')], pauses = [], asked = [];
    const send = async (to, options) => { asked.push([String(to), JSON.parse(options.body)]); return answers.shift(); };
    await post(HOOK, [{ embeds: [] }], { send, pause: async ms => pauses.push(ms) });
    assert.deepEqual(pauses, [500, 4000]);
    assert.deepEqual(asked[2], [`${HOOK}?wait=true`, { embeds: [] }]);
    let calls = 0;
    await assert.rejects(post(HOOK, [{}], { send: async () => { calls++; return new Response('no', { status: 404 }); } }), /HTTP 404 no/);
    assert.equal(calls, 1);
});
test('no error gives the address away', async () => {
    const quiet = async (hook, send) => assert.rejects(post(hook, [{}], { send }), e => !`${e.message}${e.stack}`.includes('secret-part') && e.cause === undefined);
    await quiet(HOOK, async to => { throw new Error(`fetch failed: ${to}`); });
    await quiet('https://evil.test/api/webhooks/123/secret-part');
    await quiet('secret-part');
});
