import assert from 'node:assert/strict';
import { test } from 'node:test';
import { folderOf, list, llms, plainDoc } from '../scripts/lib/plain.mjs';

const site = 'https://example.org';
/** Like the build: a page of the site gets its copy, a file without a page goes to GitHub, local/ has nowhere to go */
const to = href => ({ 'other.md': `${site}/docs/other/index.md`, 'other.md#a-b': `${site}/docs/other/index.md#a-b`, '../regions/us/blocks.json': 'https://github.com/o/r/blob/main/regions/us/blocks.json', '#here': '#here', 'https://x.org/': 'https://x.org/' })[href];
const lines = ['Source: https://github.com/o/r/blob/main/a.md, under the MIT License.'];

test('links go to the copies, to GitHub, or stay as words', () => {
    const out = plainDoc('# A\n\nSee [the other](other.md), [a part](other.md#a-b "Title"), [blocks](../regions/us/blocks.json), [here](#here), [x](https://x.org/) and [the asm](../../local/iog/extracted/us/a.asm).', { title: 'A', lines, to });
    assert.match(out, /\[the other\]\(https:\/\/example\.org\/docs\/other\/index\.md\)/);
    assert.match(out, /\[a part\]\(https:\/\/example\.org\/docs\/other\/index\.md#a-b "Title"\)/);
    assert.match(out, /\[blocks\]\(https:\/\/github\.com\/o\/r\/blob\/main\/regions\/us\/blocks\.json\)/);
    assert.match(out, /\[here\]\(#here\)/);
    assert.match(out, /and the asm\./, 'a link into local/ keeps only its words');
});

test('code is left as it is', () => {
    const text = '# A\n\n`[not](a.md)` and\n\n```text\n[also not](b.md)\n<!-- kept -->\n```\n';
    const out = plainDoc(text, { title: 'A', lines, to: () => undefined });
    assert.ok(out.includes('`[not](a.md)`'));
    assert.ok(out.includes('[also not](b.md)\n<!-- kept -->'));
});

test('comments and pictures go, as in the HTML', () => {
    const out = plainDoc('<!-- generated -->\n# A\n\n![The map](map.png) <!-- note --> text', { title: 'A', lines, to });
    assert.ok(!out.includes('<!--'));
    assert.ok(!out.includes('map.png'));
    assert.match(out, /The map {2}text/);
});

test('the source lines go under the title, once; a text without a title gets one', () => {
    const out = plainDoc('# A\n\nBody', { title: 'A', lines: ['One', 'Two'], to });
    assert.equal(out, '# A\n\n> One\n>\n> Two\n\nBody\n');
    assert.equal(plainDoc('Body', { title: 'Notes', lines: ['One'], to }), '# Notes\n\n> One\n\nBody\n');
});

test('llms.txt: title, summary, text, and only the sections that have something', () => {
    const out = llms({ title: 'Site', summary: 'What it is.', text: 'More.', sections: [['Docs', [{ label: 'A', href: `${site}/a/index.md`, note: 'about A' }]], ['Empty', []], ['Text', 'Some words']] });
    assert.equal(out, `# Site\n\n> What it is.\n\nMore.\n\n## Docs\n\n- [A](${site}/a/index.md): about A\n\n## Text\n\nSome words\n`);
    assert.equal(list([{ label: 'B', href: 'b' }]), '- [B](b)');
});

test('the folder of a doc in docs/', () => {
    assert.equal(folderOf('README.md'), '');
    assert.equal(folderOf('code/bank00/x.md'), 'code/bank00');
});
