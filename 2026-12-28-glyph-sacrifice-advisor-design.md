# Glyph sacrifice advisor for Antimatter Dimensions: design

Date: 2026-12-28. Status: approved 2026-12-28.

## Intent
The player has too many glyphs. The tool reads an exported save and says which glyphs to sacrifice and which to keep, with reasons, so that nothing needed later is lost. The player removes glyphs in game by hand. The goal "free inventory space" is an assumption, not stated by the player.

Player context (stated): currently receives glyphs around level 600 and still holds glyphs around level 130.

## Goals
- Load a save (paste or file) and show the inventory as the game's grid (10 columns, 12 rows).
- Mark every inventory glyph: keep, sacrifice, or your call, each with a reason.
- Keep rules for the whole game: built-in sets, plus the player's in-game presets, both viewable; player can edit, add and disable sets.
- Show glyph count before and after.

## Non-goals
- Modifying the save or importing anything back into the game.
- Using or imitating the game's Purge functions as the selection rule.
- Choosing new glyphs at Reality, optimizing level factors, or general progression advice.

## Anti-goals
- Marking a glyph "sacrifice" when a set needs it and no kept glyph covers it.
- Presenting an unverified set as verified.
- Sending the save anywhere.

## Approaches considered
| Approach | Trade-off | Result |
|---|---|---|
| Single HTML page | No install, any OS with a modern browser; save is loaded manually | **Chosen** |
| Desktop app (Tauri/Electron) | Easier local file access; build step and installers per OS | Rejected: the workflow needs nothing from it; can wrap the page later |

## Decisions
- One self-contained HTML file that works opened locally or on GitHub Pages. All processing in the browser.
- Effect formulas are taken from the game source (github.com/IvarK/AntimatterDimensionsSourceCode, MIT; keep the license notice). Read at commit 5409e32.

## Save data (from the source)
- Encoding: `src/core/storage/serializer.js` (prefix `AntimatterDimensionsSavefileFormat`, version `AAB`, character substitutions, base64, zlib deflate, JSON).
- `player.reality.glyphs.inventory` and `.active`: `type`, `level`, `strength` (rarity), `effects` (bitmask), `idx` (slot), optional `symbol`, `color`.
- `player.reality.glyphs.sets[]`: `name`, `glyphs` (presets).
- `player.reality.glyphs.protectedRows`, `.sac`.
- Sacrifice unlocked: Reality Upgrade 19, bit 19 of `player.reality.upgradeBits`.

## Keep rules
Applied in this order.
1. Equipped glyphs are never listed for sacrifice. They count as available when covering sets.
2. Companion glyphs: keep.
3. Glyphs in protected rows: keep by default, with a switch to include them (builder-proposed).
4. Each set (built-in or preset) reserves the best matching glyphs, as many of each type as the set uses at once. One glyph may serve several sets.
5. Of the rest, **sacrifice** a glyph when enough better ones of the same type are kept: each has all its effects, level >= and rarity >=. "Enough" is the largest number of that type any enabled set uses at once, at least 1. Of identical glyphs, keep that number.
6. Everything else is **your call**: e.g. higher rarity but lower level, or an effect no better glyph has and no set asks for. Show the closest better glyph side by side.
7. Cursed glyphs and glyphs with a custom symbol or color: your call.

Level alone is never a reason to sacrifice.

## Built-in sets
- One entry per situation: name, when it applies (unlock condition read from the save), glyph types and counts, required and preferred effects, source link, and status "checked against a save" or "unchecked".
- Scope: the whole game, including farming, Reality Machines, glyph level, upgrade and achievement requirements, and celestial Realities.
- Sources: unlock requirements from the game source, builds from community guides. Where guides disagree or nothing is found, say so in the entry.
- Sets for situations not yet unlocked still protect glyphs; the reason names the situation.
- A situation the player cannot cover with current glyphs is listed as missing.

## Player edits
Set edits and switches persist in browser storage, with export and import as a file, since browser storage can be cleared.

## Screen
```
[Paste save] [Open file]          120 slots: 97 used -> 41 after
+---------------- grid 10 x 12 -----------------+  Selected glyph
| K  K  S  S  ?  .  K  S  S  S                  |  type, level, rarity, effects
| S  S  K  ?  S  S  .  .  .  .                  |  Verdict and reason
+-----------------------------------------------+  Closest better glyph
Sets: [x] Farming (unchecked)  [x] Preset "RM" ...
```
Numbers in the sketch are illustrative. Marks must not rely on color alone.

Removal instructions shown on screen: Shift-click sacrifices a glyph, Ctrl+Shift-click skips confirmation. Re-export after removing to verify.

## Warnings
- Sacrifice not unlocked: removing a glyph deletes it with no bonus.
- Glyph alchemy unlocked: removing may refine instead, depending on the in-game setting.
- Save cannot be decoded, or contains unknown glyph types or effects: state it and give no verdicts for those.

## Verification
- A real save from the player: decoded glyph count, positions and effects must match what the game shows.
- Unit tests for decoding and for each keep rule, including: a set needing two glyphs of one type, identical duplicates, equipped glyph covering a set.

## Left to the builder
Code structure, visual style, set file format, and how set effects are ranked when several glyphs match.

## Open
No save has been provided yet. Formats above come from source code and are untested against a real save.

## Amendment 2026-12-28 (after the first real save)
Keep rules 5 and 6 freed almost nothing (2 of 89), and the player wants to reduce the count.
- A glyph is spare when **one** kept glyph of its type has all its effects and an effect number at least as big on each.
  This replaces "level >= and rarity >=" and "as many better ones as the largest set uses": sets already reserve their own glyphs (rule 4).
- A glyph nothing kept matches on every effect is kept, not "your call" (2026-12-29): a cleanup must not change other verdicts. "Your call" is for cursed and custom glyphs.
- The effect numbers come from the web game's formulas. They are not yet confirmed against the mobile app.
