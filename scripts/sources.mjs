// Fetches `main` of the repositories that the site is made from into .sources/. Nothing of them is kept in this repository.
// To look at work that is not merged yet, name a folder instead: GAIA_GAMES=../gaia-games npm run build
import { execFile, execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

const root = join(import.meta.dirname, '..');
export const REPOS = {
    games: { repo: 'GaiaLabsDev/gaia-games', env: 'GAIA_GAMES' },
    kit: { repo: 'GaiaLabsDev/gaia-kit', env: 'GAIA_KIT' },
};
const CONFIG = ['-c', 'core.longpaths=true', '-c', 'core.autocrlf=false'], run = promisify(execFile);
const git = (...args) => execFileSync('git', [...CONFIG, ...args], { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();

/** The commit that `main` of a repository is at */
export const remoteCommit = repo => git('ls-remote', `https://github.com/${repo}.git`, 'refs/heads/main').split(/\s/)[0];

export function fetchSources() {
    return Object.fromEntries(Object.entries(REPOS).map(([key, { repo, env }]) => {
        const url = `https://github.com/${repo}`;
        if (process.env[env]) return [key, { repo, url, dir: resolve(root, process.env[env]), commit: `local folder ${process.env[env]}` }];
        const dir = join(root, '.sources', key);
        if (existsSync(join(dir, '.git'))) {
            git('-C', dir, 'fetch', '-q', '--depth', '1', 'origin', 'main');
            git('-C', dir, 'checkout', '-q', '--force', 'FETCH_HEAD');
        } else git('clone', '-q', '--depth', '1', '--branch', 'main', `${url}.git`, dir);
        return [key, { repo, url, dir, commit: git('-C', dir, 'rev-parse', 'HEAD') }];
    }));
}

/**
 * `dev` of both repositories, for what is not released yet: every commit message (`history`, a clone without any file), and the
 * files as they are now (`files`). Undefined for a repository that cannot be read; the site is built without its notes then.
 */
export async function fetchDev(sources, warn) {
    const read = async (key, { repo, env }) => {
        const { dir, url } = sources[key];
        if (process.env[env]) {
            const has = ref => run('git', ['-C', dir, 'rev-parse', '--verify', '-q', ref]).then(() => true, () => false), ref = await has('refs/heads/dev') ? 'refs/heads/dev' : 'HEAD';
            return { history: { dir, ref }, files: { dir, ref } };
        }
        const own = join(root, '.sources', `${key}-dev.git`), quiet = (...args) => run('git', [...CONFIG, ...args], { env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
        await Promise.all([
            existsSync(join(own, 'HEAD')) ? quiet('-C', own, 'fetch', '-q', '--force', '--tags', 'origin', '+refs/heads/dev:refs/heads/dev') : quiet('clone', '-q', '--bare', '--filter=tree:0', '--single-branch', '--branch', 'dev', `${url}.git`, own),
            quiet('-C', dir, 'fetch', '-q', '--depth', '1', 'origin', '+refs/heads/dev:refs/gaia/dev'),
        ]);
        return { history: { dir: own, ref: 'refs/heads/dev' }, files: { dir, ref: 'refs/gaia/dev' } };
    };
    return Object.fromEntries(await Promise.all(Object.entries(REPOS).map(async ([key, r]) => [key, await read(key, r).catch(error => { warn(`dev of ${r.repo} could not be read: ${String(error.stderr || error.message).trim().split('\n').at(-1)}`); })])));
}
