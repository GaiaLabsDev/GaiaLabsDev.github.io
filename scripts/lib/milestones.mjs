// The milestones of a region: the rung of its ladder that the metrics report of gaia-games keeps as `milestone`
// (gaia-kit, core guide 04, "Order of work"). The site only shows what a report says: a report without the field
// shows no milestone, and nothing is computed here.
import { esc } from './util.mjs';

/** The rungs in their order, with the name and the exit check in a few words. Kept in step with gaia-analysis metrics/milestone.ts */
export const MILESTONES = {
    M0: ['Set up', 'The ROM is known, and the map of it passes the byte-exact test'],
    M1: ['Boots', 'The rebuilt ROM boots in an emulator to the title or the first input screen'],
    M2: ['Researched', 'What is known about the game is collected with its sources, and its scenes have ids'],
    M3: ['Traced', 'A play-through is recorded as a code/data log'],
    M4: ['Code reached', 'Every byte the logs ran is typed as code'],
    M5: ['Typed', 'Most of the ROM (95 %) is mapped, and nothing speaks against a type'],
    M6: ['Linked', 'Most of what is mapped (90 %) is supported by a reference, a log or a review'],
    M7: ['Named', 'Most labels (90 %) have a name of their own'],
    M8: ['Documented', 'Most of the map (90 %) has names, notes and comments'],
    M9: ['Finished', 'The final checklist of the guide is done'],
    P1: ['Ported', 'The map of the base region is carried over to this ROM'],
    P2: ['Differences', 'What differs from the base region is read and written down'],
};
const LADDERS = { base: ['M0', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9'], port: ['M0', 'P1', 'P2', 'M7', 'M8', 'M9'] };

/** The milestone of a report, or null: only a rung the site knows, with the rungs it lists */
export function milestoneOf(report) {
    const m = report?.milestone;
    if (!m || typeof m !== 'object' || !(m.reached in MILESTONES)) return null;
    const rungs = Array.isArray(m.rungs) ? m.rungs.filter(r => r && r.id in MILESTONES) : [];
    return { ladder: m.ladder === 'port' ? 'port' : 'base', reached: m.reached, next: m.next in MILESTONES ? m.next : null, since: m.since ?? null, rungs };
}

/** "M6 Linked" */
export const milestoneLabel = m => `${m.reached} ${MILESTONES[m.reached][0]}`;

/** The words of a rung for readers of the site: without the commands of the tools */
const plain = now => now?.replace(/\s*\((?:npm run|guide)[^)]*\)/g, '').replace(/ in audit --sanity/g, ' by the checks').trim();

/** A strip of the rungs of the ladder, each filled when it is reached, with its check and today's number as a title */
export function ladder(m) {
    const ids = m.rungs.length ? m.rungs.map(r => r.id) : LADDERS[m.ladder], at = Object.fromEntries(m.rungs.map(r => [r.id, r]));
    const upTo = ids.indexOf(m.reached);
    return `<ol class="ladder" aria-label="Milestone ${esc(milestoneLabel(m))}${m.next ? `, next ${esc(`${m.next} ${MILESTONES[m.next][0]}`)}` : ''}">${ids.map((id, i) => {
        const now = plain(at[id]?.now), title = `${id} ${MILESTONES[id][0]}${now ? `: ${now}` : ''}`;
        return `<li class="${i <= upTo ? 'on' : ''}${id === m.next ? ' next' : ''}" title="${esc(title)}"><span>${id}</span></li>`;
    }).join('')}</ol>`;
}

/** The page that explains the ladder */
export const legend = () => `<ol class="milestones">${LADDERS.base.map(id => `<li><strong>${id} ${MILESTONES[id][0]}</strong>. ${MILESTONES[id][1]}.</li>`).join('')}</ol>
<p>A second region of a game, such as the Japanese one, builds on the map of the first. After it is set up, it climbs a shorter ladder:</p>
<ol class="milestones">${['P1', 'P2'].map(id => `<li><strong>${id} ${MILESTONES[id][0]}</strong>. ${MILESTONES[id][1]}.</li>`).join('')}</ol>`;
