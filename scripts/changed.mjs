// For the scheduled run: tells whether the live site is out of date. It is when a source repository has moved on, or when
// a new day began (UTC), because /news/dev/ and the weekly progress get the entries of the day before, and versions on npm and
// releases on GitHub change without a commit there, or when npm has approved a version that /news/ still lists as waiting, or
// when a site tool runs another version than at the last build.
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { live as liveFile, npmTimes } from './lib/remote.mjs';
import { json } from './lib/util.mjs';
import { REPOS, remoteCommit } from './sources.mjs';

const { url } = json(join(import.meta.dirname, '../content/site.json'));
const live = await fetch(`${url}/build.json`, { signal: AbortSignal.timeout(20000) }).then(r => r.ok ? r.json() : undefined).catch(() => undefined);
const reasons = !live ? ['no live build found'] : Object.values(REPOS).filter(({ repo }) => live.sources[repo] !== remoteCommit(repo)).map(({ repo }) => `${repo} has changed`);
if (live && live.time.slice(0, 10) !== new Date().toISOString().slice(0, 10)) reasons.push('a new day began');
// A version on main that npm did not have at the last build may have been approved since: then it belongs on /news/
const news = live && await fetch(`${url}/news/news.json`, { signal: AbortSignal.timeout(20000) }).then(r => r.ok ? r.json() : undefined).catch(() => undefined);
for (const e of news?.entries.filter(e => e.state === 'done' && e.kind !== 'tool') ?? []) if ((await npmTimes(e.subject))?.[e.version]) reasons.push(`${e.subject} ${e.version} is on npm now`);
// Compared with what the last build saw, not with the entries: a version without a section in the changelog must not rebuild the site every hour
for (const p of news?.tools ? json(join(import.meta.dirname, '../content/projects.json')).filter(p => p.news) : []) {
    const now = await liveFile(p.news.version, '');
    if (now !== undefined && (now?.version ?? null) !== (news.tools[p.id] ?? null)) reasons.push(`${p.title} runs ${now?.version ?? 'no known version'} now`);
}
console.log(reasons.join('\n') || 'up to date');
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `build=${reasons.length > 0}\n`);
