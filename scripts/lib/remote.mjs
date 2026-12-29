// What only the network knows: versions on npm, releases on GitHub, options of the retranslations. Each is undefined when it cannot be read.
async function get(url, as = 'json') {
    const headers = { 'user-agent': 'gaialabs-hub-build' };
    if (process.env.GITHUB_TOKEN && url.startsWith('https://api.github.com/')) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    for (let attempt = 1; ; attempt++) try {
        const response = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
        if (response.status === 404) return null;
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response[as]();
    } catch (error) {
        if (attempt === 3) { console.warn(`! ${url}: ${error.message}`); return undefined; }
        await new Promise(r => setTimeout(r, attempt * 1000));
    }
}
const packages = new Map();
/** What npm knows of a package, read once per build; null when it is not there */
export const npmPackage = name => { if (!packages.has(name)) packages.set(name, get(`https://registry.npmjs.org/${name.replace('/', '%2f')}`)); return packages.get(name); };
/** The latest version on npm; null when the package is not there */
export const npmVersion = async name => { const data = await npmPackage(name); return data && data['dist-tags'].latest; };
/** When each version went live on npm: { '1.0.0': '2026-12-25T09:00:56.928Z' }, {} when the package is not there */
export const npmTimes = async name => { const data = await npmPackage(name); return data === undefined ? undefined : Object.fromEntries(Object.entries(data?.time ?? {}).filter(([v]) => /^\d/.test(v))); };
/** The site as it is deployed now: its own file at `path`, or null */
export const live = (site, path) => get(`${site}${path}`);
/** A file as text; null when it is not there */
export const text = url => get(url, 'text');
export const latestRelease = async repo => (await get(`https://api.github.com/repos/${repo}/releases?per_page=1`))?.[0];
export const manifest = repo => get(`https://raw.githubusercontent.com/${repo}/main/modules/manifest.json`);
