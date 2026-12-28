// The docs as Markdown for AI agents and scripts: an index.md beside each docs page, and llms.txt files that list them (llmstxt.org).
// The text is the one the HTML page is made from, after withoutQuotes, so no longer quote of a game gets out here either.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** Fenced blocks and inline code, which stay as they are */
const CODE = /(^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\2[^\n]*$|(?<!`)(`+)(?!`)[^\n]*?[^`]\3(?!`))/gm;
const outsideCode = (text, change) => { const kept = []; return change(text.replace(CODE, c => `\0${kept.push(c) - 1}\0`)).replace(/\0(\d+)\0/g, (_, n) => kept[n]); };
/** A Markdown link: words (which may hold one level of brackets), address, optional title */
const LINK = /(!?)\[((?:[^[\]]|\[[^[\]]*\])*)\]\(<?([^)\s>]+)>?((?:\s+"[^"]*")?)\)/g;

/**
 * One docs page as Markdown
 * @param text without the quotes, as the HTML page has it
 * @param title of the page, used when the text has no heading of its own
 * @param lines go under the title as a quote: where it is from, its license, how much is left out
 * @param to where a link goes: an address, or undefined to keep only its words
 */
export function plainDoc(text, { title, lines, to }) {
    const body = outsideCode(text, t => t.replace(/<!--[\s\S]*?-->/g, '').replace(LINK, (all, image, words, href, name) => {
        if (image) return words;   // no pictures from the sources, as in the HTML
        const at = to(href);
        return at ? `[${words}](${at}${name})` : words;
    })).trim();
    const head = lines.map(l => `> ${l}`).join('\n>\n');
    return /^# [^\n]*/.test(body) ? `${body.replace(/^(# [^\n]*)\n*/, `$1\n\n${head}\n\n`)}\n` : `# ${title}\n\n${head}\n\n${body}\n`;
}

/** A list of pages: `- [label](address)`, with an optional note after a colon */
export const list = items => items.map(({ label, href, note }) => `- [${label}](${href})${note ? `: ${note}` : ''}`).join('\n');

/**
 * An llms.txt file: a title, a summary as a quote, some text, then sections of links
 * @param sections [heading, items or Markdown text]; empty ones are left out
 */
export const llms = ({ title, summary, text = '', sections }) => `# ${title}\n\n> ${summary}\n${text ? `\n${text}\n` : ''}${sections.filter(([, d]) => d.length).map(([h, d]) => `\n## ${h}\n\n${typeof d === 'string' ? d : list(d)}\n`).join('')}`;

/** Writes a file of the site, with its folders */
export const put = (dist, url, text) => { const file = join(dist, url); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); };

/** The folder of a doc in its game's docs/, '' at the top: the docs of a game index are grouped by it */
export const folderOf = path => path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
