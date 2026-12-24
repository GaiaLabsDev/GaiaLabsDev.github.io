// For the scheduled run: tells whether the live site is out of date. It is when a source repository has moved on, or when
// the site is a day old, because versions on npm and releases on GitHub change without a commit there.
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { json } from './lib/util.mjs';
import { REPOS, remoteCommit } from './sources.mjs';

const { url } = json(join(import.meta.dirname, '../content/site.json'));
const live = await fetch(`${url}/build.json`, { signal: AbortSignal.timeout(20000) }).then(r => r.ok ? r.json() : undefined).catch(() => undefined);
const reasons = !live ? ['no live build found'] : Object.values(REPOS).filter(({ repo }) => live.sources[repo] !== remoteCommit(repo)).map(({ repo }) => `${repo} has changed`);
if (live && Date.now() - Date.parse(live.time) > 24 * 3600e3) reasons.push('the site is a day old');
console.log(reasons.join('\n') || 'up to date');
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `build=${reasons.length > 0}\n`);
