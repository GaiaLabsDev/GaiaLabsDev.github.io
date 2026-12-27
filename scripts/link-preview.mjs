// Draws static/link-preview.png, the picture that Discord, X, Bluesky and others show for a link to this site: npm run link-preview
// It uses the logo, colours and fonts of the theme and the map of the landing page, so build first. Needs Chrome or Edge; CHROME names another place for it.
// The picture is kept in the repository because GitHub builds the site without a browser. Run this again when the look changes.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pngSize } from './lib/util.mjs';

const root = join(import.meta.dirname, '..'), dist = join(root, 'dist'), out = join(root, 'static/link-preview.png');
if (!existsSync(join(dist, 'index.html'))) { console.error('Run npm run build first'); process.exit(1); }
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(f => f && existsSync(f));
if (!chrome) { console.error('No Chrome or Edge found. Name it: CHROME=/path/to/chrome npm run link-preview'); process.exit(1); }
const [map] = readFileSync(join(dist, 'index.html'), 'utf-8').match(/<svg[\s\S]*?<\/svg>/) ?? [];
if (!map) { console.error('The landing page has no map'); process.exit(1); }

const work = mkdtempSync(join(tmpdir(), 'link-preview-')), file = join(work, 'page.html'), url = f => pathToFileURL(join(dist, f)).href;
writeFileSync(file, `<!doctype html><html lang="en" data-theme="harbor"><meta charset="utf-8"><link rel="stylesheet" href="${url('theme/theme.css')}"><link rel="stylesheet" href="${url('hub.css')}">
<style>html,body{margin:0;padding:0;overflow:hidden}main{margin:0;padding:0;max-width:none;position:absolute;inset:0 auto auto 0;width:1200px;height:630px;overflow:hidden;background:var(--gl-bg);color:var(--gl-ink)}
img{position:absolute;left:64px;top:52px;width:560px;height:auto}h1{position:absolute;left:72px;top:206px;margin:0;font-size:76px;line-height:1.15;white-space:nowrap}
svg{position:absolute;left:0;bottom:0;width:1200px!important;height:190px!important;max-width:none;margin:0}svg g{animation:none!important}</style>
<main class="gl-deep"><img src="${url('theme/logo.svg')}" alt=""><h1>Take a SNES game apart.<br>Put it back together.</h1>${map}</main></html>`);
try {
    execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--allow-file-access-from-files', '--virtual-time-budget=5000', '--window-size=1200,630', `--user-data-dir=${join(work, 'profile')}`, `--screenshot=${out}`, pathToFileURL(file).href], { stdio: 'ignore', timeout: 60000 });
} finally { rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); }
const size = pngSize(readFileSync(out));
if (size.join() !== '1200,630') { console.error(`The picture is ${size.join(' by ')}, not 1200 by 630`); process.exit(1); }
console.log(`Written: ${out}. Look at it before you commit it`);
