# GaiaLabs site

The main site of GaiaLabs: what it is, the game library, the documentation, the projects. It is a static site on GitHub Pages.

The game pages and the documentation are made from `main` of [gaia-games](https://github.com/GaiaLabsDev/gaia-games) and [gaia-kit](https://github.com/GaiaLabsDev/gaia-kit) at build time. No copy of them is kept here, so correct them there.

## Work on it

You need Git and Node.js 22.18 or later.

```bash
npm install --no-package-lock
npm run build      # fetches the sources into .sources/ and writes dist/
npm run check      # broken links, headings, reserved addresses
npm run preview    # http://localhost:4173
```

To see changes of the sources before they are merged, name your own folders:

```bash
GAIA_GAMES=../gaia-games GAIA_KIT=../gaia-kit npm run build
```

| Folder | What it holds |
|---|---|
| `content/` | The pages that are written for this site, the project list, and the links and address of the site (`site.json`) |
| `static/` | Styles, scripts and icons, copied as they are |
| `scripts/` | The build: `build.mjs` makes the pages, `lib/` reads the sources |

## Rules

- Every fact comes from a repository or a live page. Planned work is called planned.
- No ROMs, extracted graphics, music, script text or screenshots of games. The build leaves out longer quotes in the game docs (`withoutQuotes` in `scripts/lib/markdown.mjs`), because they are lines of a game or of a guide.
- `/ide`, `/mapper`, `/spriter` and the names of other repositories stay free: GitHub serves those repositories at these addresses. `npm run check` fails when a page takes one.

## Publishing

Work goes to `dev`, and a merge to `main` publishes the site. [The workflow](.github/workflows/site.yml) also looks every hour whether a source repository has changed on `main`, and rebuilds the site if so.

Once, on GitHub:

1. Settings, Pages: set the source to "GitHub Actions".
2. Settings, Environments, `github-pages`: allow both `main` and `dev` to deploy. Scheduled runs belong to the default branch, `dev`, but they build `main`.

GitHub turns the schedule off after 60 days without activity in this repository; the Actions tab turns it on again. When the address of the site changes, change `url` in `content/site.json`.

## Support

GaiaLabs is free. If you would like to help it along: [GitHub Sponsors](https://github.com/sponsors/GaiaLabsDev), [Patreon](https://www.patreon.com/GaiaLabs) or [Ko-fi](https://ko-fi.com/gaialabs).

## License

The code and pages of this site are under the [MIT License](LICENSE). The GaiaLabs Cut Mono fonts in `static/fonts/` are under the [SIL Open Font License 1.1](static/fonts/OFL.txt), with the reserved font name "GaiaLabs". The documentation it shows comes from other repositories and keeps their licenses.
