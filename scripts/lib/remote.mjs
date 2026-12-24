// What only the network knows: versions on npm, releases on GitHub, options of the retranslations. Each is undefined when it cannot be read.
async function get(url) {
    const headers = { 'user-agent': 'gaialabs-hub-build' };
    if (process.env.GITHUB_TOKEN && url.startsWith('https://api.github.com/')) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    for (let attempt = 1; ; attempt++) try {
        const response = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });
        if (response.status === 404) return null;
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.json();
    } catch (error) {
        if (attempt === 3) { console.warn(`! ${url}: ${error.message}`); return undefined; }
        await new Promise(r => setTimeout(r, attempt * 1000));
    }
}
/** The latest version on npm; null when the package is not there */
export const npmVersion = async name => { const data = await get(`https://registry.npmjs.org/${name.replace('/', '%2f')}`); return data && data['dist-tags'].latest; };
export const latestRelease = async repo => (await get(`https://api.github.com/repos/${repo}/releases?per_page=1`))?.[0];
export const manifest = repo => get(`https://raw.githubusercontent.com/${repo}/main/modules/manifest.json`);
