# Getting started

GaiaLabs does not provide ROMs. Whatever you want to do, you need your own copy of the game, without the 512-byte header that some copier devices add. Each [game page](/games/) shows the SHA-1 checksum of the ROM that its map was made for.

## Play a retranslation

You need no tools for this. Open the ROM generator of [Illusion of Gaia: Retranslated](/projects/illusion-of-gaia-retranslated/) or [Robotrek: Retranslated](/projects/robotrek-retranslated/), choose your ROM and your options, and save the result. The ROM is built in your browser.

## Help with a translation

[Gaia Translate](https://translate.gaia.studio/) runs in the browser too. Pick a game and a language, suggest wording, and vote on what others wrote.

## Take a game apart

You need [Git](https://git-scm.com/) and [Node.js](https://nodejs.org/) 24 or later.

1. Get the maps and the kit:

   ```powershell
   git clone https://github.com/GaiaLabsDev/gaia-games.git
   cd gaia-games
   npm install
   ```

2. Create a file `.env.local` in that folder, with the path of your ROM. The name is made of the game and the region:

   ```text
   BLAZER_US_ROM=C:/ROMs/Soul Blazer (USA).sfc
   ```

3. Extract the game. The assembly, text and graphics go to `local/blazer/extracted/us/`:

   ```powershell
   npm run extract blazer us
   ```

4. Check that everything can be put together again. This test extracts the ROM, rebuilds it and compares the two:

   ```powershell
   npm test blazer us
   ```

5. Make the normal build, which also applies the patches of the game folder:

   ```powershell
   npm run rebuild blazer us
   ```

The names of the games and regions are those of the folders in the repository. [Working with gaia-games](/docs/games-repo/) lists every command.

Everything in `local/` is made from your ROM. Keep it to yourself, and never publish it.

## Change a game

Read [Patch development](/docs/kit/patch-development/): how a patch replaces code or data of the game, and adds its own.

## Map a game

The [ROM mapping guide](/docs/mapping/) goes from an unknown ROM to a complete map. For a game that has a map already, start with its documentation in the [game library](/games/).

## Get help

Ask on [Discord](https://discord.com/invite/TbeN7YA2F7).
