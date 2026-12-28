# Glyph sacrifice advisor

Reads an Antimatter Dimensions save and marks each inventory glyph keep, sacrifice or your call.
It never changes the save, and the save never leaves your browser.

## Use

    npm run build

Open `dist/glyph-advisor.html` (or publish it on GitHub Pages), then paste your exported save.

## Test

    npm test

The built-in sets come from community guides (`docs/set-sources.md`) and are not checked against a save.
To check against your own, put an export in `test/fixtures/real.txt` and run the tests.

Effect formulas are from the game source (MIT, `LICENSE-GAME`).
