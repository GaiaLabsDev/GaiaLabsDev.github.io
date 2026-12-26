# GaiaLabs theme

The shared look of the GaiaLabs sites: colours, fonts, parts, and a theme choice that holds on every site below `gaia.studio`. Plain CSS and one small script, about 6 KB compressed without the fonts. When to use what is in the style guide, `/design/` on the site.

This is a draft. It lives in the repository of the main site until a second site uses it.

## Files

| File | What it holds |
|---|---|
| `tokens.mjs` | The one source of all colours, and which pairs must be readable |
| `fonts.css`, `base.css`, `parts.css` | Fonts; plain elements such as headings and tables; the parts, as `gl-` classes |
| `theme.js` | Theme choice, map cursor, arrow keys in game menus |
| `parts.mjs` | The parts as functions that return HTML, for builds in JavaScript |
| `build.mjs` | `node build.mjs out` writes everything a site needs. It stops if a pair of colours is hard to read |
| `icons.mjs` | Draws `favicon.ico` and the PNG icons from `logo.json` and the logo colours, at each build |
| `examples/gaia-translate.css` | A trial: Gaia Translate with these colours, without a change to its components |

## Use it

Copy the result of the build into the site. Do not load it from another site, or one failure takes all of them down.

```html
<script src="/theme/early.js"></script>
<link rel="stylesheet" href="/theme/theme.css">
<script src="/theme/theme.js" type="module"></script>
```

`theme.css` is all four style sheets in one. A site with its own base styles, or with Tailwind, takes `fonts.css`, `tokens.css` and `parts.css`; `tailwind.css` adds names such as `bg-gl-raised`. The parts are in a CSS layer, so unlayered styles of the site win.

A theme menu is any `<select data-gl-picker>` with the values `auto`, `harbor`, `shoreline` and `night`. Or call `setTheme('night')` from `theme.js`. The choice is stored in the cookie `gaia-theme`, for `gaia.studio` and all sites below it. On any other address, such as `github.io`, it stays with that site.

## Rules

`npm run check` in the main site enforces 1 to 5.

1. Colours live in `tokens.mjs` only.
2. `base.css`, `parts.css` and the site's own `hub.css` have a size limit. To add a part, make room first.
3. A part that no page uses is removed.
4. Pages use only `gl-` classes that exist.
5. `style=""` may only set a variable, such as `--n:72%`.
6. One element and one class per part. Decoration is `::before` and `::after`. No element exists only for its looks.
7. Use the element that HTML has: `button`, `dialog`, `details`, `hr`, `popover`. A script comes last.
8. With Tailwind: utilities for layout and spacing only. Colours and fonts come from the theme, without values in square brackets. What repeats three times becomes a component.

## Licenses

The code is MIT. The fonts in `fonts/` are under the SIL Open Font License 1.1: `OFL.txt` for Cut Mono, `OFL-AtkinsonNext.txt` and `OFL-JetBrainsMono.txt` for the other two.
