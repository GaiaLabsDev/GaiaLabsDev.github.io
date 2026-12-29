// Discord: one message for the versions that a deploy adds to /news/. What is new is the difference between the news.json
// of the live site and that of the build, so nothing has to be remembered elsewhere.
const LIMIT = { lines: 6, line: 400, embed: 1500, message: 5500, embeds: 10 };   // Discord allows 6000 characters and 10 embeds in a message
const COLOURS = { kit: 0x0a86dd, game: 0xffc61a, tool: 0x17a77b };   // kind-code, gold and kind-text of theme/tokens.mjs
const DAYS = 7;

/** Releases only: the weekly progress of a map has the state `listed` and never gets here.
 * The entries that are shipped in `after` and were not in `before`, the oldest first. None without a live news.json to compare
 * with, and none that npm has had for more than a week: a mistake here must not post the whole history to the channel */
export function newlyShipped(before, after, now = Date.now()) {
    if (!before?.entries?.length) return [];
    const known = new Set(before.entries.filter(e => e.state === 'shipped').map(e => e.id));
    return after.entries.filter(e => e.state === 'shipped' && !known.has(e.id) && now - Date.parse(e.shippedAt) < DAYS * 86_400_000)
        .sort((a, b) => a.shippedAt.localeCompare(b.shippedAt));
}

/** Discord takes only whole addresses as links. A link into the repository stays as its words */
const links = (text, url) => text.replace(/\[([^\]]*)\]\(([^)\s]*)[^)]*\)/g, (_, words, to) => /^https?:/.test(to) ? `[${words}](${to})` : /^\/(?!\/)/.test(to) ? `[${words}](${url}${to})` : words);
const cut = (text, most) => text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text;

/** One entry as an embed: the note and the first lines of its changelog; the title leads to the rest */
export function embed(e, url) {
    const page = `${url}/news/#${e.anchor}`, lines = Object.values(e.sections).flat(), out = e.note ? [cut(links(e.note, url), LIMIT.line), ''] : [];
    let shown = 0;
    for (const line of lines.slice(0, lines.length <= LIMIT.lines + 2 ? undefined : LIMIT.lines)) {
        const text = `- ${cut(links(line, url), LIMIT.line)}`;
        if (out.join('\n').length + text.length > LIMIT.embed) break;
        out.push(text);
        shown++;
    }
    if (shown < lines.length) out.push(`[and ${lines.length - shown} more](${page})`);
    return { title: e.title, url: page, description: out.join('\n').trim(), color: COLOURS[e.kind], timestamp: e.shippedAt };
}

/** The messages for these entries: one, unless they do not fit. They can mention nobody, whatever a changelog says */
export function messages(entries, url) {
    const out = [];
    let size = Infinity;
    for (const item of entries.map(e => embed(e, url))) {
        const length = item.title.length + item.description.length;
        if (size + length > LIMIT.message || out.at(-1).embeds.length === LIMIT.embeds) { out.push({ allowed_mentions: { parse: [] }, embeds: [] }); size = 0; }
        out.at(-1).embeds.push(item);
        size += length;
    }
    return out;
}

/** Sends the messages. The address is a secret: whoever has it can post, so no error names it */
export async function post(webhook, list, { send = fetch, pause = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
    let to;
    try { to = new URL(webhook); } catch { /* said below */ }
    if (to?.protocol !== 'https:' || !/^((ptb|canary)\.)?discord(app)?\.com$/.test(to.hostname) || !/^\/api\/(v\d+\/)?webhooks\/\d+\/[\w-]+$/.test(to.pathname)) throw new Error('DISCORD_WEBHOOK is not the address of a Discord webhook');
    to.searchParams.set('wait', 'true');   // Discord then says whether it took the message
    for (const message of list) for (let attempt = 1; ; attempt++) {
        const response = await send(to, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(message), signal: AbortSignal.timeout(20000) })
            .catch(() => { throw new Error('Discord could not be reached'); });   // it may have the message: no second try
        if (response.ok) break;
        if (attempt === 4 || (response.status !== 429 && response.status < 500)) throw new Error(`Discord refused the message: HTTP ${response.status} ${cut(await response.text().catch(() => ''), 300)}`);
        const wait = response.status === 429 ? Number((await response.json().catch(() => ({}))).retry_after) || 5 : attempt * 2;
        await pause(Math.min(wait, 60) * 1000);
    }
}
