// Posts new versions to Discord, in the workflow (.github/workflows/site.yml). On this computer it only shows them.
//   node scripts/discord.mjs                      what a deploy of dist/ would post
//   node scripts/discord.mjs --example=<n>        the newest n entries of dist/, to see how they read
//   node scripts/discord.mjs --post               posts $MESSAGES to $DISCORD_WEBHOOK
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { messages, newlyShipped, post } from './lib/discord.mjs';
import { live } from './lib/remote.mjs';
import { json } from './lib/util.mjs';

const { url } = json(join(import.meta.dirname, '../content/site.json')), example = process.argv.find(a => a.startsWith('--example='))?.slice(10);
if (process.argv.includes('--post')) {
    const list = JSON.parse(process.env.MESSAGES || '[]');
    if (!process.env.DISCORD_WEBHOOK) console.log('::notice::There is no secret DISCORD_WEBHOOK, so nothing was posted to Discord');
    else try { await post(process.env.DISCORD_WEBHOOK, list); console.log(`Posted ${list.flatMap(m => m.embeds).map(e => e.title).join(', ')}`); }
    catch (error) { console.log(`::error::${error.message}`); process.exitCode = 1; }
} else {
    const built = json(join(import.meta.dirname, '../dist/news/news.json'));
    if (!built) throw new Error('Run npm run build first');
    const before = example ? undefined : await live(url, '/news/news.json');
    if (!example && !before) console.log('::warning::The live news.json could not be read, so nothing is posted to Discord');
    const entries = example ? built.entries.filter(e => e.state === 'shipped').slice(0, Number(example)).reverse() : newlyShipped(before, built), list = messages(entries, url);
    for (const e of list.flatMap(m => m.embeds)) console.log(`\n${e.title}\n${e.url}\n${e.description}`);
    if (!list.length) console.log('Nothing new for Discord');
    if (process.env.GITHUB_OUTPUT && list.length) appendFileSync(process.env.GITHUB_OUTPUT, `messages=${JSON.stringify(list)}\n`);
}
