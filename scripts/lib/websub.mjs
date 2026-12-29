// WebSub (https://www.w3.org/TR/websub/): every feed names a public hub. After a deploy the hub is told which feeds changed;
// it reads them and passes the new entries on to the feed readers that subscribed there. The hub needs no account and no secret.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { walk } from './util.mjs';

const hash = text => createHash('sha256').update(text).digest('hex').slice(0, 16);

/** The feeds of dist/ that differ from the live site: [{ path, hash }] of what is built. A feed that cannot be read counts as changed */
export async function changedFeeds(dist, site, read) {
    const list = walk(join(dist, 'news')).filter(f => /(^|\/)feed\.(xml|json)$/.test(f)).map(f => ({ path: `/news/${f}`, hash: hash(readFileSync(join(dist, 'news', f))) }));
    const live = await Promise.all(list.map(f => read(site + f.path)));
    return list.filter((f, i) => live[i] === undefined || hash(live[i]) !== f.hash);
}

/** Waits until the live site gives out the new feeds, because the hub reads them at once. Returns those that never came */
export async function settled(feeds, site, read, { tries = 15, pause = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
    let open = feeds;
    for (let i = 0; open.length && i < tries; i++) {
        if (i) await pause(20_000);
        const live = await Promise.all(open.map(f => read(site + f.path)));
        open = open.filter((f, n) => live[n] === undefined || hash(live[n]) !== f.hash);
    }
    return open;
}

/** Tells the hub about the feeds, all in one request */
export async function publish(hub, topics, { send = fetch, pause = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
    const body = new URLSearchParams([['hub.mode', 'publish'], ...topics.map(t => ['hub.url', t])]);
    for (let attempt = 1; ; attempt++) {
        const response = await send(hub, { method: 'POST', body, signal: AbortSignal.timeout(20_000) }).catch(() => undefined);
        if (response?.ok) return;
        if (attempt === 4 || (response && response.status < 500 && response.status !== 429)) throw new Error(response ? `the hub answered HTTP ${response.status}` : 'the hub could not be reached');
        await pause(attempt * 5000);
    }
}
