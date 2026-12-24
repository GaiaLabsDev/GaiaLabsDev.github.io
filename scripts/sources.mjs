// Fetches `main` of the repositories that the site is made from into .sources/. Nothing of them is kept in this repository.
// To look at work that is not merged yet, name a folder instead: GAIA_GAMES=../gaia-games npm run build
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = join(import.meta.dirname, '..');
export const REPOS = {
    games: { repo: 'GaiaLabsDev/gaia-games', env: 'GAIA_GAMES' },
    kit: { repo: 'GaiaLabsDev/gaia-kit', env: 'GAIA_KIT' },
};
const git = (...args) => execFileSync('git', ['-c', 'core.longpaths=true', '-c', 'core.autocrlf=false', ...args], { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();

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
