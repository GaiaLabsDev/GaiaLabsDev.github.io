// Lists what a TypeScript package exports, with the first sentence of its comment. Follows `export * from`.
import { existsSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { read } from './util.mjs';

function find(from, spec) {
    const path = join(dirname(from), spec);
    return [path, `${path}.ts`, join(path, 'index.ts')].find(p => existsSync(p) && statSync(p).isFile());
}
const summary = comment => comment?.replace(/^\/\*\*|\*\/$/g, '').split('\n').map(l => l.replace(/^\s*\*? ?/, '')).join('\n').split(/\n\s*(?:@|\n)/)[0].replace(/\s+/g, ' ').replace(/\{@link ([^}]+)\}/g, '$1').trim().split(/(?<=[.!?]) (?=[A-Z])/)[0];

export function listExports(entry, base) {
    const seen = new Set(), files = [];
    (function visit(file, only) {
        if (!file || seen.has(file + (only ?? ''))) return;
        seen.add(file + (only ?? ''));
        const text = read(file), items = [];
        for (const m of text.matchAll(/^export\s+(?:default\s+)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(function\*?|class|const|interface|type|enum)\s+([A-Za-z_$][\w$]*)/gm)) {
            if (only && !only.includes(m[2])) continue;
            const before = text.slice(0, m.index).trimEnd(), start = before.endsWith('*/') ? before.lastIndexOf('/**') : -1;
            if (!items.some(i => i.name === m[2])) items.push({ name: m[2], kind: m[1].replace('*', ''), line: text.slice(0, m.index).split('\n').length, note: start < 0 ? '' : summary(before.slice(start)) });
        }
        const path = relative(base, file).replaceAll('\\', '/'), known = files.find(f => f.path === path);
        if (known) known.items.push(...items.filter(i => !known.items.some(k => k.name === i.name)));
        else if (items.length) files.push({ path, items });
        for (const m of text.matchAll(/^export\s+(?:type\s+)?(\*|\{[^}]*\})\s+from\s+['"](\.[^'"]+)['"]/gm))
            visit(find(file, m[2]), m[1] === '*' ? only : m[1].replace(/[{}]/g, '').split(',').map(s => s.trim().replace(/^type\s+/, '').split(' as ')[0]).filter(Boolean));
    })(entry);
    return files;
}
