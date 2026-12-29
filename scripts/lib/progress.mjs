// Weekly progress of the maps: one entry for each region whose Mapped, Accuracy or Named number moved by a point or more in
// a week, from metrics/<game>/<region>.history.json of gaia-games. A week goes from Monday to Sunday, in UTC, and gets its
// entries when it is over. They are in /news/ and its feeds with the state `listed`, not `shipped`, so nothing takes them for a release.
import { AUTHORITY } from './news.mjs';
import { day } from './util.mjs';

const DAY = 86_400_000, POINT = 1;
const iso = ms => new Date(ms).toISOString().slice(0, 10), at = date => Date.parse(`${date}T00:00:00Z`);
/** The Monday of the week that a date is in */
export const monday = date => iso(at(date) - (new Date(at(date)).getUTCDay() + 6) % 7 * DAY);
/** Monday to Sunday as "Dec 21 to Dec 27, 2026" */
const span = from => `${day(from).replace(/, \d+$/, '')} to ${day(iso(at(from) + 6 * DAY))}`;

const MEASURES = [
    ['Mapped', e => [e.mapped, e.of], 'of the ROM has a type that says what it is'],
    ['Accuracy', e => [e.verified, e.mapped], 'of that is supported by something else'],
    ['Named', e => [e.named, e.labels], 'of the labels have a name of their own'],
];
const percent = ([part, of]) => of ? 100 * part / of : 0;
const text = n => `${n.toFixed(1)}%`;

/**
 * What a region moved in the week that starts on `from`: [[name, before, after, what]], or none when nothing moved by a point.
 * An entry with the same `folder` as the one before it measured the same map again, with other rules: that is no progress.
 * So the week starts from the last measurement of the map that it began with.
 */
export function movesOf(history, from) {
    const end = iso(at(from) + 7 * DAY), known = history.filter(e => e.date < end), last = known.at(-1);
    if (!last || last.date < from) return [];
    let first = known.findLastIndex(e => e.date < from);
    if (first < 0) first = 0;   // measured for the first time in this week
    while (known[first + 1]?.folder === known[first].folder) first++;
    const before = known[first];
    // A map that is only set up holds its header alone, all of it supported: 100% that says nothing
    const list = MEASURES.filter(([name]) => name !== 'Accuracy' || before.stage !== 'setup').map(([name, of, what]) => [name, percent(of(before)), percent(of(last)), what]);
    return list.some(([, a, b]) => Math.abs(b - a) >= POINT) ? list : [];
}

/** The entries of every week that is over, for every region. `now` in milliseconds */
export function progressOf(games, { progressUrl, now = Date.now() }) {
    const current = monday(iso(now)), out = [];
    for (const g of games) for (const r of g.regions) {
        const { history } = r.metrics;
        for (const from of new Set(history.map(e => monday(e.date)))) {
            const moves = from < current ? movesOf(history, from) : [];
            if (!moves.length) continue;
            const path = `progress/${g.id}/${r.key}/${from}`;
            out.push({
                id: `${AUTHORITY}:${path}`, anchor: path.replaceAll('/', '-'), kind: 'game', type: 'progress', name: g.title, state: 'listed', week: from,
                doneAt: from, shippedAt: new Date(at(from) + 7 * DAY).toISOString(), when: span(from), title: `${r.title}: progress of the map`, note: '',
                sections: { Changes: moves.map(([name, a, b, what]) => text(a) === text(b) ? `${name}: still ${text(b)} ${what}` : `${name}: from ${text(a)} to ${text(b)} ${what}`) },
                links: { page: `/games/${g.id}/`, progress: progressUrl(g, r) }, tags: ['game', g.id, 'progress'],
            });
        }
    }
    return out;
}
