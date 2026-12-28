# Glyph sacrifice advisor

Reads an Antimatter Dimensions save and marks each inventory glyph keep, sacrifice or your call.
It never changes the save, and the save never leaves your browser.
It reads web exports and mobile (Apple) exports.

## Use

    npm run build

Open `dist/glyph-advisor.html` (or publish it on GitHub Pages), then paste your exported save.

## Test

    npm test

The built-in sets come from community guides (`docs/set-sources.md`) and are not checked against a save.
To check against your own, put an export (`.txt`) in `test/fixtures/` and run the tests.

Effect formulas are from the game source (MIT, `LICENSE-GAME`).

## GitHub Pages

A push to `main` runs the tests, builds the page and deploys it (`.github/workflows/pages.yml`). Once, in the repository: Settings → Pages → Source → GitHub Actions.
