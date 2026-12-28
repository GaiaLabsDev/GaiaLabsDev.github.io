// Markdown of the source repositories to HTML: links go to pages of this site, HTML is limited to harmless tags.
import MarkdownIt from 'markdown-it';
import { existsSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { esc } from './util.mjs';

const TAGS = 'br|details|summary|b|i|em|strong|code|sub|sup|kbd|p|a|ul|ol|li|table|thead|tbody|tr|th|td|hr';
/** Keeps the tags above without attributes (an anchor keeps its id); shows every other tag as text, such as <region> */
const safeHtml = html => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(\/?)([a-zA-Z][\w-]*)([^>]*)>/g, (all, close, tag, attributes) => {
    if (!new RegExp(`^(${TAGS})$`, 'i').test(tag)) return esc(all);
    const id = /\b(?:id|name)="([\w-]+)"/.exec(attributes)?.[1];
    return `<${close}${tag.toLowerCase()}${id && !close ? ` id="${id}"` : ''}>`;
});

/** The anchors that GitHub gives to headings */
export function slugger() {
    const used = new Map();
    return text => {
        const slug = text.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '').replaceAll(' ', '-'), n = used.get(slug) ?? 0;
        used.set(slug, n + 1);
        return n ? `${slug}-${n}` : slug;
    };
}
const plain = token => (token.children ?? []).map(t => t.type === 'text' || t.type === 'code_inline' ? t.content : t.type === 'softbreak' ? ' ' : '').join('');

/** Leaves out quoted sentences: in the game docs they are lines of the game or of a guide, which this site does not show */
export function withoutQuotes(text) {
    let count = 0;
    const out = text.split(/(^ {0,3}```[\s\S]*?^ {0,3}```[^\n]*$)/m).map((part, i) => {
        if (i % 2) return part;
        const codes = [];
        return part.replace(/(`+)(?!`)[^\n]*?[^`]\1(?!`)/g, c => `\0${codes.push(c) - 1}\0`)
            .replace(/["“]((?:[^"“”|\n]|\n(?![\n#|*-]))*)["”]/g, (all, quote) => quote.trim().split(/\s+/).length < 4 && !/\s\S+[.!?…]$/.test(quote.trim()) ? all : (count++, '[quote left out]'))
            .replace(/\0(\d+)\0/g, (_, n) => codes[n]);
    }).join('');
    return { text: out, count };
}

/**
 * @param pages source file (absolute path) → address on this site
 * @param own given to render() for text of this site, whose links are addresses already
 * @param sources the repositories, for links to files that have no page here
 */
export function createRenderer({ pages, sources, warn }) {
    const moved = [[/^https:\/\/github\.com\/(?:Azarem\/gaia-core|GaiaLabsDev\/gaia-kit)\/(?:blob|tree)\/\w+\/(?:packages\/core\/)?(docs\/[^#]*)/, 'kit', 'packages/core/'], [/^https:\/\/github\.com\/GaiaLabsDev\/gaia-games\/(?:blob|tree)\/\w+\/([^#]*)/, 'games', '']];
    const md = new MarkdownIt({ html: true, linkify: true });
    md.linkify.set({ fuzzyLink: false, fuzzyEmail: false });
    md.renderer.rules.html_inline = md.renderer.rules.html_block = (tokens, i) => safeHtml(tokens[i].content);
    md.renderer.rules.table_open = () => '<div class="scroll"><table>';
    md.renderer.rules.table_close = () => '</table></div>';
    md.renderer.rules.th_open = (tokens, i, options, env, self) => { tokens[i].attrSet('scope', 'col'); return self.renderToken(tokens, i, options); };
    md.renderer.rules.image = (tokens, i) => esc(tokens[i].content);   // no pictures from the sources
    const fence = md.renderer.rules.fence;
    md.renderer.rules.fence = (tokens, i, options, env, self) => tokens[i].info.trim() === 'mermaid'
        ? `<details class="diagram"><summary>Diagram, as source text${env.source ? ` (<a href="${env.source}">see it drawn on GitHub</a>)` : ''}</summary><pre><code>${esc(tokens[i].content)}</code></pre></details>`
        : fence(tokens, i, options, env, self);

    /** Where a link in a source file goes on this site; undefined when there is nothing to link to */
    function target(href, file, own) {
        if (/^(#|mailto:)/.test(href) || (own && href.startsWith('/'))) return href;
        let hash = href.includes('#') ? href.slice(href.indexOf('#')) : '', path;
        if (/^[a-z]+:/i.test(href)) {
            for (const [pattern, key, prefix] of moved) { const m = pattern.exec(href); if (m) path = join(sources[key].dir, prefix, m[1]); }
            if (!path) return href.replace(/^https:\/\/github\.com\/Azarem\/(gaia-core|gaia-analysis)\/?$/, sources.kit.url);
            if (!existsSync(path)) return href;
        } else {
            const [, rest, line] = /^(.*?)(?::(\d+)(?:-\d+)?)?$/.exec(decodeURI(href.split('#')[0]));
            path = resolve(dirname(file), rest);
            if (line) hash = `#L${line}`;
        }
        const page = pages.get(path) ?? pages.get(join(path, 'README.md')) ?? pages.get(join(path, 'index.md'));
        if (page) return page + hash;
        const source = Object.values(sources).find(s => path.startsWith(s.dir));
        if (!source || !existsSync(path)) {
            if (!/[\\/]local[\\/]/.test(path)) warn(`${file}: nothing at ${href}`);
            return undefined;
        }
        return `${source.url}/${statSync(path).isDirectory() ? 'tree' : 'blob'}/main/${relative(source.dir, path).replaceAll('\\', '/')}${hash}`;
    }

    // The link rules are shared with the Markdown copies of the pages (plain.mjs)
    render.target = target;
    return render;

    function render(text, file, { source, own } = {}) {
        const tokens = md.parse(text.replace(/^(\s*<!--[\s\S]*?-->)+\s*/, ''), {}), slug = slugger(), headings = [];
        // One h1 per page: more of them move all headings after the first a level down
        const demote = tokens.filter(t => t.type === 'heading_open' && t.tag === 'h1').length > 1;
        for (let i = 0; i < tokens.length; i++) {
            if (tokens[i].type === 'heading_open') {
                if (demote && headings.length) tokens[i].tag = tokens[i + 2].tag = `h${Math.min(6, +tokens[i].tag[1] + 1)}`;
                const title = plain(tokens[i + 1]), id = slug(title), level = +tokens[i].tag[1];
                tokens[i].attrSet('id', id);
                headings.push({ level, id, title });
            }
            const open = [];
            for (const t of tokens[i].children ?? []) {
                if (t.type === 'link_open') {
                    const to = target(t.attrGet('href'), file, own);
                    open.push(to);
                    if (to) t.attrSet('href', to); else { t.tag = 'span'; t.attrs = [['class', 'gone']]; }
                } else if (t.type === 'link_close' && !open.pop()) t.tag = 'span';
            }
        }
        // The first heading becomes the title of the page
        let title;
        if (tokens[0]?.type === 'heading_open' && tokens[0].tag === 'h1') { title = headings.shift().title; tokens.splice(0, 3); }
        const ids = new Set(), html = md.renderer.render(tokens, md.options, { source }).replace(/ id="([^"]*)"/g, (all, id) => ids.has(id) ? '' : (ids.add(id), all));
        return { title, headings, html };
    }
}
