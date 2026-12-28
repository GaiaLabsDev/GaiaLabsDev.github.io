import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ladder, legend, milestoneLabel, milestoneOf } from '../scripts/lib/milestones.mjs';

const report = { milestone: { ladder: 'base', reached: 'M4', next: 'M5', since: '2026-12-28', rungs: [
    { id: 'M0', ok: true, now: 'the byte-exact test passes' }, { id: 'M4', ok: true, now: '0 executed bytes outside Code' },
    { id: 'M5', ok: false, now: 'Mapped 3.2 %, 0 wrong in audit --sanity' }, { id: 'M9', ok: false, now: 'not recorded yet (npm run milestone ... finished)' },
] } };

test('a report without a milestone, or with one the site does not know, shows none', () => {
    assert.equal(milestoneOf(null), null);
    assert.equal(milestoneOf({}), null);
    assert.equal(milestoneOf({ milestone: { reached: 'M12' } }), null);
});

test('the milestone of a report: its name, and a strip of its rungs up to the one reached', () => {
    const m = milestoneOf(report);
    assert.equal(milestoneLabel(m), 'M4 Code reached');
    const html = ladder(m);
    assert.match(html, /aria-label="Milestone M4 Code reached, next M5 Typed"/);
    assert.equal(html.match(/class="on/g).length, 2, 'M0 and M4 are reached');
    assert.match(html, /class=" next" title="M5 Typed: Mapped 3.2 %, 0 wrong by the checks"/);
    assert.match(html, /title="M9 Finished: not recorded yet"/, 'no commands of the tools on the site');
});

test('the legend lists every rung, and the two of a second region', () => {
    const html = legend();
    for (const name of ['M0 Set up', 'M3 Traced', 'M6 Linked', 'M9 Finished', 'P1 Ported', 'P2 Differences']) assert.ok(html.includes(name), name);
});
