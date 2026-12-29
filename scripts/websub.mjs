// Tells the WebSub hub which feeds a deploy changed, in the workflow (.github/workflows/site.yml). Without --publish it only lists them.
//   node scripts/websub.mjs                 which feeds of dist/ differ from the live site
//   node scripts/websub.mjs --publish       waits until the site has $FEEDS, then tells the hub
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { json } from './lib/util.mjs';
import { changedFeeds, publish, settled } from './lib/websub.mjs';

const root = join(import.meta.dirname, '..'), { url, hub } = json(join(root, 'content/site.json'));
const read = to => fetch(to, { cache: 'no-store', signal: AbortSignal.timeout(20_000) }).then(async r => r.ok ? Buffer.from(await r.arrayBuffer()) : undefined).catch(() => undefined);
if (process.argv.includes('--publish')) {
    const feeds = JSON.parse(process.env.FEEDS || '[]'), late = await settled(feeds, url, read);
    if (late.length) console.log(`::warning::The live site does not show these feeds as they were built: ${late.map(f => f.path).join(', ')}`);
    // A feed reader that misses this finds the entry at its next look, so a hub that is down is no reason for a red run
    try { if (feeds.length) await publish(hub, feeds.map(f => url + f.path)); console.log(`${feeds.length} feeds sent to ${hub}`); }
    catch (error) { console.log(`::warning::WebSub: ${error.message}. The hub hears of these feeds again with their next change`); }
} else {
    const feeds = await changedFeeds(join(root, 'dist'), url, read);
    console.log(feeds.length ? feeds.map(f => f.path).join('\n') : 'No feed changed');
    if (process.env.GITHUB_OUTPUT && feeds.length) appendFileSync(process.env.GITHUB_OUTPUT, `feeds=${JSON.stringify(feeds)}\n`);
}
