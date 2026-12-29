// What happens on `dev` of gaia-games and gaia-kit before a release: the days of /news/dev/, and the change notes that wait
// for the next version (the box "Coming next" on /news/). Both are read from the commit messages.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { AUTHORITY, parseUnreleased } from './news.mjs';
import { day, num } from './util.mjs';

const DAY = 86_400_000, KEEP = 60;

/** Every commit that `ref` reaches, the newest first: { head, commits: Map of hash → { hash, parents, date, message } }, dates in UTC */
export function readCommits(dir, ref) {
    const out = execFileSync('git', ['-C', dir, 'log', '--format=%H%x1f%P%x1f%ct%x1f%B%x1e', ref], { encoding: 'utf-8', maxBuffer: 1 << 29, stdio: ['ignore', 'pipe', 'ignore'] });
    const list = out.split('\x1e').map(t => t.trimStart()).filter(Boolean).map(t => { const [hash, parents, time, message] = t.split('\x1f'); return { hash, parents: parents.split(' ').filter(Boolean), date: new Date(time * 1000).toISOString().slice(0, 10), message }; });
    return { head: list[0]?.hash, commits: new Map(list.map(c => [c.hash, c])) };
}
/** The hashes of a commit and of everything before it */
export function reach(commits, from) {
    const seen = new Set(), open = [from];
    while (open.length) { const hash = open.pop(); if (seen.has(hash) || !commits.has(hash)) continue; seen.add(hash); open.push(...commits.get(hash).parents); }
    return seen;
}

/** The change notes of a message, `Change-core: <text>` with its indented lines, as [[package or game, text]]. The same
 * pattern as in the release scripts of both repositories. `fix:` at the start only sets the version, so it is not shown */
export const changeNotes = message => [...message.replace(/\r\n/g, '\n').matchAll(/^Change-([\w-]+):[ \t]*(.*(?:\n[ \t]+\S.*)*)/gm)]
    .map(([, id, text]) => [id, text.replace(/\s*\n\s*/g, ' ').trim()]).filter(([, text]) => text)
    .map(([id, text]) => { const rest = text.replace(/^fix:\s*/i, ''); return [id, rest === text ? text : rest.charAt(0).toUpperCase() + rest.slice(1)]; });

/** The branch that a merge brought in, with what its subject says about it; undefined for one that only carries others: main, dev, snapshots */
export function mergedBranch(message) {
    const m = /^Merge (?:(?:remote-tracking )?branch '([^']+)'|pull request #\d+ from [^/\s]+\/(\S+)|([\w.-]+\/[\w./-]+))[^:]*(?::\s*(.+))?/.exec(message.split('\n')[0]), name = (m?.[1] ?? m?.[2] ?? m?.[3])?.replace(/^refs\/heads\/|^origin\//, '');
    return name && !/^(main|dev|HEAD)$|^snapshot\/|(^|\/)integrate-/.test(name) ? { name, text: m[4] ?? '' } : undefined;
}

/**
 * One entry for each day, in UTC, on which something reached dev. A day gets its entry when it is over, and keeps it: a
 * commit that is pushed or merged later, with the date of a day that is closed, counts on the first day after that.
 * @param before { closed: { day, head }, entries } of the last deploy; without it every commit counts on its own date
 * @param nameOf the name of a package or game by its id
 * @returns { closed, entries }, the newest first
 */
export function daysOf({ repo, url, file, head, commits }, { before, nameOf = id => id, now = Date.now() }) {
    const today = new Date(now).toISOString().slice(0, 10), name = repo.split('/')[1], next = date => new Date(Date.parse(date) + DAY).toISOString().slice(0, 10);
    const closed = before?.closed && commits.has(before.closed.head) ? before.closed : undefined, done = closed ? reach(commits, closed.head) : new Set(), days = new Map();
    for (const c of commits.values()) {
        if (closed && done.has(c.hash) && c.date <= closed.day) continue;
        const date = closed && c.date <= closed.day ? next(closed.day) : c.date;
        if (date < today) days.set(date, [...days.get(date) ?? [], c]);
    }
    const made = [...days].sort(([a], [b]) => b.localeCompare(a)).slice(0, KEEP).map(([date, list]) => {
        const count = list.filter(c => c.parents.length < 2).length, notes = new Map(), branches = new Map();
        for (const c of list) {
            for (const [id, text] of changeNotes(c.message)) notes.set(id, (notes.get(id) ?? new Set()).add(text));
            const b = c.parents.length > 1 && mergedBranch(c.message);
            if (b && !branches.get(b.name)) branches.set(b.name, b.text);
        }
        if (!count && !branches.size) return undefined;
        const path = `dev/${name}/${date}`, sections = Object.fromEntries([...notes].sort(([a], [b]) => a.localeCompare(b)).map(([id, set]) => [nameOf(id), [...set]]));
        if (branches.size) sections['Branches merged'] = [...branches].map(([b, text]) => `\`${b}\`${text ? `: ${text}` : ''}`);
        return {
            id: `${AUTHORITY}:${path}`, anchor: path.replaceAll('/', '-'), kind: 'dev', name, state: 'listed', doneAt: date, shippedAt: `${next(date)}T00:00:00.000Z`, when: day(date),
            title: `${name}, ${day(date)}: ${num(count)} ${count === 1 ? 'commit' : 'commits'}`, note: '', sections, file,
            links: { commits: `${url}/commits/dev?since=${date}&until=${date}` }, tags: ['dev', name],
        };
    }).filter(Boolean);
    const ids = new Set(made.map(e => e.id)), kept = closed ? before.entries.filter(e => e.name === name && !ids.has(e.id)).map(e => ({ ...e, file })) : [];
    // The head stays as it was until another day is over, or what came late would count as shown before any day has it
    const yesterday = new Date(Date.parse(today) - DAY).toISOString().slice(0, 10);
    return { closed: closed?.day === yesterday ? closed : { day: yesterday, head }, entries: [...made, ...kept].sort((a, b) => b.shippedAt.localeCompare(a.shippedAt)).slice(0, KEEP) };
}

/**
 * The change notes of a package or game on dev since its last release: { after, lines }, or undefined when it cannot be told.
 * As in a release, a text under `## Unreleased` takes the place of the notes.
 * @param s a subject (lib/news.mjs) @param versions those of its changelog on dev, the newest first, with their tags @param text that changelog
 */
export function sinceRelease(s, { commits, tagged, versions, text }) {
    const after = versions[0]?.version, own = parseUnreleased(text);
    if (own.length) return { after, lines: own };
    let last;
    if (after) {
        last = tagged(versions[0].tag);
        if (!commits.has(last)) last = [...commits.values()].find(c => c.message.split('\n')[0] === `Release ${s.key} ${after}`)?.hash;
        if (!last) return undefined;
    }
    const old = last ? reach(commits, last) : new Set();
    return { after, lines: [...new Set([...commits.values()].filter(c => !old.has(c.hash)).flatMap(c => changeNotes(c.message).filter(([id]) => id === s.key).map(([, t]) => t)))] };
}

/** Reads a file as it is on dev; undefined when it is not there */
export function devFile({ dir, ref }, path) {
    try { return execFileSync('git', ['-C', dir, 'show', `${ref}:${path}`], { encoding: 'utf-8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return undefined; }
}
/** The commit of a tag */
export const tagReader = dir => tag => { try { return execFileSync('git', ['-C', dir, 'rev-parse', '--verify', '-q', `refs/tags/${tag}^{commit}`], { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return undefined; } };

/** The commits of both repositories. `file` is where relative links of a note start */
export const readDev = (dev, sources) => Object.fromEntries(Object.entries(dev).map(([key, d]) => [key, d && { ...d, repo: sources[key].repo, url: sources[key].url, file: join(sources[key].dir, 'README.md'), ...readCommits(d.history.dir, d.history.ref) }]));
