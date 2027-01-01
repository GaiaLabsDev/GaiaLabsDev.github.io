# GaiaLabs site

The main site of GaiaLabs: what it is, the game library, the documentation, the projects. It is a static site on GitHub Pages.

The game pages and the documentation are made from `main` of [gaia-games](https://github.com/GaiaLabsDev/gaia-games) and [gaia-kit](https://github.com/GaiaLabsDev/gaia-kit) at build time. No copy of them is kept here, so correct them there.

## Work on it

You need Git and Node.js 22.18 or later.

```bash
npm install --no-package-lock
npm run build      # fetches the sources into .sources/ and writes dist/
npm run check      # tests, broken links, headings, reserved addresses
npm run preview    # http://localhost:4173, the style guide is at /design/
```

To see changes of the sources before they are merged, name your own folders:

```bash
GAIA_GAMES=../gaia-games GAIA_KIT=../gaia-kit npm run build
```

| Folder | What it holds |
|---|---|
| `content/` | The pages that are written for this site, the project list, and the links and address of the site (`site.json`) |
| `theme/` | The look that all GaiaLabs sites can share, with [its own README](theme/README.md) |
| `static/` | `hub.css` (layout of this site) and scripts, copied as they are. `address/` belongs to the [address map](#address-map) |
| `static-guides/` | Files of the two old style guides, only in local builds |
| `scripts/` | The build: `build.mjs` makes the pages, `lib/` reads the sources |

What a ROM holds is counted by kind: `scripts/lib/kinds.mjs` has one for each built-in file type of `@gaialabs/core`, and those that blocks hold. For a new one, add an entry there, its colour in `theme/tokens.mjs` and its class in `static/hub.css`. The build warns when these counts and a report in `metrics/` of gaia-games disagree about what is mapped.

## Shared links

Every page carries the tags for link previews (`shareTags` in `scripts/build.mjs`), with its own title and description and one picture for all: `static/link-preview.png`, 1200 by 630. After a change of the logo, theme or headline, draw it again:

```bash
npm run build && npm run link-preview && npm run build
```

It needs Chrome or Edge, so it is kept in the repository. The build puts a hash of the picture into its address, so that Discord and others load a new one. `npm run check` tests the tags of every page.

## Address map

`/address/` is a tool of this site: it converts between file offsets, SNES addresses and cheat codes. It runs in the browser and reads no ROM.

| File | What it holds |
|---|---|
| `scripts/lib/address.mjs` | The page, and the presets: one for each game, from the `config.json` of its first region |
| `static/address/map.js` | The arithmetic: layouts, mirrors, cheat codes |
| `static/address/notes.js` | The texts that follow the settings |
| `static/address/page.js`, `static/address/page.css` | What connects them with the page, and its layout |
| `test/address.test.mjs` | Tests of the first three |

## What's new

`/news/` lists every released version of the gaia-kit packages, the gaia-games maps and the site tools, newest first, and the weekly progress of the maps, with an Atom feed (`/news/feed.xml`) and a JSON Feed (`/news/feed.json`). Every page names both feeds in its head. The same two files are in `/news/kit/`, `/news/tools/`, `/news/games/` and `/news/games/<id>/` for one part only. A game page shows the three newest entries of its game, the home page the three newest releases. It is made by `scripts/lib/news.mjs`:

- An entry is a `## 1.2.0 (2026-12-24)` section of a changelog on `main`: `packages/*/CHANGELOG.md` in gaia-kit, `games/*/CHANGELOG.md` in gaia-games. Commits never become entries, and `## Unreleased` is not shown.
- A version is listed once npm shows it, with the time npm gives as its date. A version on `main` that npm does not have yet waits; one that never reached npm while a newer one did is skipped.
- `/news/news.json` keeps every entry with its state. When npm does not answer, the build keeps the state of the deployed `news.json`, and an entry never goes back once it was listed.
- Ids are `tag:` URIs without the address of the site, so a new domain does not show old entries again in feed readers.
- The hourly run also rebuilds when npm now has a version that `news.json` still lists as waiting.
- The page folds a list of more than 8 changes after the first 6; the feeds hold all of them. The lines come from the change notes in commit messages, or from a text under `## Unreleased` (gaia-kit `AGENTS.md`, "Change notes" and "Prepare a release"). Releases up to 2026-12-27 still list their commits.
- `test/news.test.mjs` and `test/coming.test.mjs` test it without the network.
- `static/news.js` marks as "New" what was not on the page when this browser last opened it. The list stays in the browser (`localStorage`), and the first visit marks nothing.

### Coming next

The box at the top of `/news/` lists the versions that are in a changelog but not on npm yet, and the change notes on `dev` since the last release of each package and game. A text under `## Unreleased` takes the place of the notes, as in a release. Without either, the box is not there. The commit of a release is found by its tag, or else by its subject, `Release core 1.3.0`.

### Development, day by day

`/news/dev/` has one entry a day for each of gaia-games and gaia-kit, with feeds of its own: the number of commits on `dev` without merges, the change notes, and the merged branches (`scripts/lib/devlog.mjs`). For this the build also reads the commit messages of `dev`, without the files (`.sources/*-dev.git`).

- A day is in UTC and gets its entry when it is over, so the hourly run rebuilds the site once after midnight UTC.
- An entry does not change any more. `/news/dev/days.json` keeps the entries and the commit up to which they count; what is pushed later with an older date counts on the next day.

### Weekly progress

A region gets an entry for each week, Monday to Sunday, in which its Mapped, Accuracy or Named number moved by a point or more, up or down (`scripts/lib/progress.mjs`, from `metrics/<game>/<region>.history.json` on `main`). When only the rules of measuring changed, and the map did not, it does not count. These entries have the state `listed` instead of `shipped` in `news.json`, which keeps them off Discord. The page folds the progress of a week when more than two maps have some.

### Site tools

A site tool has no npm package, so two files take its place, and an entry in `content/projects.json` turns it on:

```json
"news": { "version": "https://gaialabsdev.github.io/explore/version.json" }
```

1. `CHANGELOG.md` on the default branch of its `repo`, with sections such as `## 0.3.0 (2026-12-30)`. `"changelog"` beside `"version"` names another path.
2. `version.json` on its live site (a desktop tool attaches it to its GitHub release), written by its build: `{ "version": "0.3.0", "builtAt": "2026-12-30T10:00:00.000Z" }`. This site publishes the same file.

A version is out when the live site runs it or a newer one. Its date is when that was first seen, or the date in the changelog for versions that ran before this site knew the tool. The hourly run rebuilds this site when that version changes. The ROM explorer is turned on and has neither file yet, so it has no entries. The map editor and the color math simulator have the line since they are live. The sprite viewer needs the same line, and its `repo`, once it has an address.

### WebSub

After a deploy, the job `websub` tells a public hub (`hub` in `content/site.json`) which feeds changed (`scripts/websub.mjs`). Feed readers that support [WebSub](https://www.w3.org/TR/websub/) then hear of a new entry at once instead of at their next look. It needs no account and no secret, and waits up to five minutes until the live site gives out the new files. When the hub does not answer, the run shows a warning and nothing else is lost. After `npm run build`, `npm run websub` lists the feeds that a deploy would send, and sends nothing.

### Discord

After a deploy, the workflow posts the versions that it added to `/news/` to a Discord channel, in one message (`scripts/discord.mjs`, `scripts/lib/discord.mjs`). What is new is what the `news.json` of the live site did not list as released before the deploy. Versions that npm has had for more than a week are never posted, and nothing is posted when the live file cannot be read.

Once, to turn it on:

1. In Discord: Edit channel, Integrations, Webhooks, New webhook. Give it a name and a picture, and copy its address. Whoever has the address can post to the channel, so keep it out of files and chats.
2. On GitHub, in this repository: Settings, Secrets and variables, Actions, New repository secret, with the name `DISCORD_WEBHOOK`.

Only releases are posted, never the weekly progress or the days of `dev`. Without the secret, nothing is posted. After `npm run build`, `npm run discord` shows what a deploy would post, and `npm run discord -- --example=3` how the newest three entries would read; neither sends anything. When the job "discord" fails, "Re-run failed jobs" posts again.

## Style guide

`/design/` is the style guide: what the look is, when to use which part, and how another site takes it over. It is made by `scripts/lib/design.mjs`. The shared parts are in `theme/parts.mjs`, those of this site in `scripts/lib/hub.mjs`.

The two guides below were for choosing the look. They keep the old `site.css`, and no page uses their parts. They are part of local builds only: GitHub builds without them, and `npm run check` fails there if one of their files is in the site. `OLD_GUIDES=0 npm run build` gives the site as it is published, `OLD_GUIDES=1` forces them in. Everything that only they need is in `static-guides/`.

### Style guide 1

`/style-guide/` shows every part of the site with all its looks. It is not in the menu, the search or the sitemap.

| File | What it holds |
|---|---|
| `scripts/lib/components.mjs` | The parts as functions that return HTML: `hero`, `button`, `link`, `tag`, `divider`, `gameCards`, `siteHeader`, `logo`, and the list of themes |
| `static-guides/components.css`, `static-guides/components.js` | Their styles, the colour themes, and the arrow keys of the menus |
| `scripts/lib/styleguide.mjs`, `static-guides/style-guide.css` | The guide itself |

### Style guide 2

`/style-guide-2/` holds the looks chosen from the first guide, with alternatives. Every pick changes the page at once, stays in the browser, and also reaches the sample pages (landing, game list, document) and the phone frames. "Your set" copies the picks as text.

| File | What it holds |
|---|---|
| `scripts/lib/parts2.mjs` | The parts, and `PICKS`: every choice with its name and note, and which one is the default |
| `scripts/cut-mono.mjs` | Cuts the Wide, Bold, Bold Wide and Code faces of Cut Mono from the Regular TTF, and the word of the logo in each face (`scripts/lib/wordmark.json`). Run it again only to change a face |
| `static-guides/parts2.css`, `static-guides/parts2.js` | Their styles, themes and logo colours, and the picks |
| `scripts/lib/styleguide2.mjs`, `static-guides/style-guide-2.css` | The guide and its sample pages |

A pick is an attribute of `<html>`, such as `data-theme="harbor"`. The text fonts load from Google Fonts for the comparison only; put the chosen one into `static-guides/fonts` before a page of the site uses it. Consolas comes with Windows and may not be served, so JetBrains Mono goes into `static-guides/fonts` too, for other computers, with `size-adjust: 91.6%` to give it the cell width of Consolas.

## For AI agents

`/agents/` is where an AI agent starts to research GaiaLabs: how the site is laid out, and where to look for each kind of question. It is linked from the footer of every page and named in `robots.txt`. The build also writes, from the same text as the HTML (`scripts/lib/plain.mjs`):

- `index.md` beside every page made from a Markdown file of gaia-games or gaia-kit, with the source, its license and the web page under the title. Like the HTML it leaves out the longer quotes (`withoutQuotes`), keeps links into `local/` or `extracted/` as words, and sends links to files without a page to GitHub; links to other pages go to their copies. Each page names its copy in its head (`rel="alternate"`) and in its "Made from" line.
- `/llms.txt` ([llmstxt.org](https://llmstxt.org/)): every docs page by section, and a list for each game.
- `/games/<id>/llms.txt` for each game with docs: its notice and changelog, its docs by folder, its ROM pages, and its data in gaia-games.
- `/agents/index.md`, the same page as Markdown.

Pages made from data, such as the exports, the files of a game folder and the ROM pages, have no copy yet. GitHub Pages can't answer `Accept: text/markdown`, so agents find the copies through these links. `npm run check` fails when a docs page has no copy, a link in a copy or an `llms.txt` does not resolve, a copy of a game doc holds a longer quote, or a game list lacks its notice. `test/plain.test.mjs` tests the copies without a build.

## Rules

- Every fact comes from a repository or a live page. Planned work is called planned.
- No ROMs, extracted graphics, music, script text or screenshots of games. The build leaves out longer quotes in the game docs (`withoutQuotes` in `scripts/lib/markdown.mjs`), because they are lines of a game or of a guide.
- `/explore`, `/ide`, `/mapper`, `/spriter` and the names of other repositories stay free: GitHub serves those repositories at these addresses. `npm run check` fails when a page takes one.

## Publishing

Work goes to `dev`, and a merge to `main` publishes the site. [The workflow](.github/workflows/site.yml) also looks every hour whether a source repository has changed on `main`, and rebuilds the site if so.

Once, on GitHub:

1. Settings, Pages: set the source to "GitHub Actions".
2. Settings, Environments, `github-pages`: allow both `main` and `dev` to deploy. Scheduled runs belong to the default branch, `dev`, but they build `main`.

### Rebuild within minutes

The Publish workflows of gaia-games and gaia-kit ask this site to rebuild after every merge to `main` and after every publish to npm (a `repository_dispatch` of the type `sources-changed`), so `/news/` and the docs follow within minutes. `GITHUB_TOKEN` cannot start a workflow in another repository, so they use a GitHub App of the organization. Until it exists they skip that step, and the hourly run below still finds every change. Once, on GitHub:

1. Organization settings, Developer settings, GitHub Apps, New GitHub App: any name, such as "GaiaLabs site rebuild"; no webhook; Repository permissions, Contents: Read and write; nothing else. Only this organization may install it.
2. Install it on the organization, for the repository `GaiaLabsDev.github.io` only.
3. In the app, generate a private key.
4. In gaia-games and in gaia-kit, Settings, Secrets and variables, Actions: the variable `NEWS_APP_ID` (the App ID) and the secret `NEWS_APP_KEY` (the whole private key file).

The app can do nothing but write to this repository, and the build reads every source itself: the payload of the event only names, in the log, who asked.

GitHub turns the schedule off after 60 days without activity in this repository; the Actions tab turns it on again. When the address of the site changes, change `url` in `content/site.json`.

## Support

GaiaLabs is free. If you would like to help it along: [GitHub Sponsors](https://github.com/sponsors/GaiaLabsDev), [Patreon](https://www.patreon.com/GaiaLabs) or [Ko-fi](https://ko-fi.com/gaialabs).

## License

The code and pages of this site are under the [MIT License](LICENSE). The fonts in `theme/fonts/` and `static-guides/fonts/` are under the SIL Open Font License 1.1, whose texts are beside them; "GaiaLabs" is a reserved font name. The documentation it shows comes from other repositories and keeps their licenses.
