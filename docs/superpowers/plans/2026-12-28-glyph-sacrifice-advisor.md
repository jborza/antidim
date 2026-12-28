# Glyph Sacrifice Advisor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A single HTML page that reads an Antimatter Dimensions save and marks each inventory glyph keep, sacrifice or your call, with a reason.

**Architecture:** Pure ES modules (decode, effects, verdicts, sets, storage) with no DOM access, tested in Node; one UI module; a build script inlines everything into `dist/glyph-advisor.html`.

**Tech Stack:** Plain JavaScript, Node 22+ `node:test`, browser `DecompressionStream`. No dependencies.

**Spec:** `2026-12-28-glyph-sacrifice-advisor-design.md` (project root)

**Project root:** this folder. It is not a git repository yet: Task 1 runs `git init`. `package.json` has `"type": "module"` and `"test": "node --test"`; `.gitignore` lists `dist/` and `test/fixtures/real.txt`.

**Game source:** https://github.com/IvarK/AntimatterDimensionsSourceCode at commit `5409e32`. Paths below starting `game:` refer to it.

## Global Constraints
- One self-contained HTML file that works opened locally or on GitHub Pages. No network requests; the save is never sent anywhere.
- Never modify the save.
- Effect formulas come from the game source (MIT; include its license notice in the built file).
- Level alone is never a reason to sacrifice.
- A set that was not checked against a real save is shown as "unchecked".
- Marks must not rely on color alone.
- Save-derived and imported text is inserted with `textContent`, never `innerHTML`.

## Review Focus
1. Pasted save has line breaks or spaces, is truncated, or is not a save: whitespace is accepted; anything else gives one clear error and no verdicts (Task 1).
2. Save contains an unknown glyph type or effect bit (newer game or mod): that glyph gets no verdict, fills no set and never justifies sacrificing another (Task 3).
3. Save from before Reality, with no glyphs: "no glyphs" message, no crash (Tasks 1, 5).
4. Browser storage blocked or holding corrupt data: page works with default sets (Task 4).
5. Imported set file is invalid: rejected with a message, current sets unchanged (Task 4).

## Shared types
```js
Glyph  = { id, type, level, strength, effects /* bitmask */, idx, symbol?, color? }
State  = { inventory: Glyph[], equipped: Glyph[], presets: {name, glyphs: Glyph[]}[],
           protectedRows: number, sac: {[type]: number},
           flags: {sacrificeUnlocked, alchemyUnlocked, alteredUnlocked, effarigUnlocked},
           player /* raw save */ }
Slot   = { type, count, required: string[], preferred: string[] }   // effect ids
Set    = { id, name, slots: Slot[], enabled, status: 'checked'|'unchecked'|'preset',
           url: string|null, note: string, unlock: string|null /* key of UNLOCKS, so sets stay JSON */ }
```
Effect bits (game: `src/core/secret-formula/reality/glyph-effects.js`, `bitmaskIndex`): the basic and Effarig types share indices 0-27. Index 27 is `timeshardpow`, which has an empty `glyphTypes` there but appears on `time` glyphs. `cursed` (0-3), `reality` (4-7) and `companion` (8-9) reuse low indices, so an id is resolved by **type and bit**.

---

### Task 1: Save decoding

**Files:** Create `.gitignore`, `package.json`, `src/save.js`, `test/helpers.js`, `test/save.test.js`, `LICENSE-GAME`

**Interfaces:**
- Produces: `decodeSave(text: string): Promise<object>` (throws `SaveError`), `readState(player: object): State`; test helpers `encodeSave(player): string`, `makePlayer({inventory, equipped, sets, protectedRows, upgradeBits, raBits, effarigBits}): object`, `glyph(overrides): Glyph` (defaults: type `time`, level 100, strength 1.5, effects 1, idx 0, a unique id).

Encoding (game: `src/core/storage/serializer.js`): prefix `AntimatterDimensionsSavefileFormatAAB`, body, suffix `EndOfSavefile`. Decode: strip both, replace `0b`→`+`, `0c`→`/`, `0a`→`0` in that order, base64, zlib inflate (`DecompressionStream('deflate')`), UTF-8, JSON. `encodeSave` uses `node:zlib.deflateSync` and the reverse substitutions (`0` first, strip `=`), independently of `save.js`.

Fields: `player.reality.glyphs.{inventory,active,sets,sac,protectedRows}`; `sets[i] = {name, glyphs}`. Flags: `reality.upgradeBits` bit 19 (sacrifice); `celestials.ra.unlockBits` bit 8 (alchemy), bit 3 (altered); `celestials.effarig.unlockBits` bit 6 (Effarig glyphs).

- [ ] **Step 1: Write failing tests**

```js
test('round trip', async () => {
  const p = makePlayer({ inventory: [glyph({ idx: 12, level: 600 })], upgradeBits: 1 << 19 });
  const s = readState(await decodeSave(encodeSave(p)));
  assert.equal(s.inventory[0].idx, 12);
  assert.equal(s.inventory[0].level, 600);
  assert.equal(s.flags.sacrificeUnlocked, true);
  assert.equal(s.flags.alchemyUnlocked, false);
});
test('whitespace inside the text is ignored', async () => {
  const t = encodeSave(makePlayer({})).replace(/(.{20})/g, '$1\n ');
  await assert.doesNotReject(decodeSave(t));
});
for (const bad of ['', 'hello', encodeSave(makePlayer({})).slice(0, -30)])
  test(`rejects ${JSON.stringify(bad.slice(0, 10))}`, () => assert.rejects(decodeSave(bad), SaveError));
test('save without reality data yields empty lists', () => {
  const s = readState({});
  assert.deepEqual([s.inventory, s.equipped, s.presets], [[], [], []]);
});
```

- [ ] **Step 2:** `npm test` → FAIL (module not found).
- [ ] **Step 3:** Implement `decodeSave` and `readState`; copy the game's MIT license to `LICENSE-GAME`. Presets with no glyphs are dropped.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** `git init`, commit `add save decoding`.

### Task 2: Effect table

**Files:** Create `src/effects.js`, `test/effects.test.js`

**Interfaces:**
- Produces: `TYPES: string[]` = power, infinity, replication, time, dilation, effarig, reality, cursed, companion; `effectIdsFor(type): string[]`; `effectsOf(glyph): {id, label, bit}[]`; `isKnown(glyph): boolean` (known type and no unknown bits); `describeEffect(id, glyph, state): string`; `rarity(glyph): number` = `(strength - 1) * 100 / 2.5`.

Port every `effect`, `conversion` and format precision for the ids in the game file. Alteration (game: `GlyphAlteration` in `src/core/celestials/ra/ra.js`): thresholds on `sac[type]` of 1e36 (added), 1e43 (empowered), 1e60 (boost, `log10(max(min(sac,1e100)/1e60, 1))/2`), all only when `flags.alteredUnlocked`. Labels use the game's `shortDesc`.

- [ ] **Step 1: Write failing tests**

```js
test('time effects', () => {
  const g = glyph({ type: 'time', effects: 0b1001 });
  assert.deepEqual(effectsOf(g).map(e => e.id), ['timepow', 'timeEP']);
});
test('time shard bit is known', () => {
  const g = glyph({ type: 'time', effects: 1 << 27 });
  assert.equal(isKnown(g), true);
  assert.deepEqual(effectsOf(g).map(e => e.id), ['timeshardpow']);
});
test('same bit differs by type', () =>
  assert.equal(effectsOf(glyph({ type: 'cursed', effects: 1 }))[0].id, 'cursedgalaxies'));
test('unknown bit or type', () => {
  assert.equal(isKnown(glyph({ type: 'time', effects: 1 << 29 })), false);
  assert.equal(isKnown(glyph({ type: 'newtype', effects: 1 })), false);
});
test('timepow value', () => {
  const s = readState(makePlayer({}));
  const want = 1.01 + 100 ** 0.32 * 2 ** 0.45 / 75;
  assert.ok(describeEffect('timepow', glyph({ level: 100, strength: 2 }), s).includes((want - 1).toFixed(3)));
});
test('rarity', () => assert.equal(rarity({ strength: 2 }), 40));
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement the module.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `add glyph effect table`.

### Task 3: Verdict engine

**Files:** Create `src/verdicts.js`, `test/verdicts.test.js`

**Interfaces:**
- Consumes: `State`, `Set[]`, `effectsOf`, `isKnown`.
- Produces: `judge(state, sets, {includeProtected = false}): {verdicts: Map<id, {verdict: 'keep'|'sacrifice'|'yourCall'|'unknown', reason: string, betterId: id|null}>, missing: {setId, type, count}[], before: number, after: number}`. `verdicts` covers inventory glyphs only.

Algorithm:
1. Each enabled set, independently, fills its slots from the known glyphs of inventory + equipped. A candidate has the slot's type and all `required`. Rank: number of `preferred` present, level, strength. Within one set no glyph fills two places. Unfilled places go to `missing`. Chosen inventory glyphs are `keep`, the reason naming the set. Sets not yet unlocked count too.
2. Unknown: `unknown`. Companion: `keep`. Protected (`idx < 10 * protectedRows`) and not `includeProtected`: `keep`.
3. Cursed, or has `symbol`/`color`, and not yet `keep`: `yourCall`; never used as a better glyph.
4. `need(type)` = largest total count of that type in one enabled set, minimum 1.
5. The "better" pool starts with the equipped glyphs and every `keep` from steps 1-2, without unknown, cursed or custom ones. Process the undecided glyphs best first (level, strength, effect count, lower idx). `b` covers `a` when same type, `(b.effects & a.effects) === a.effects`, `b.level >= a.level`, `b.strength >= a.strength`. With at least `need` covering glyphs in the pool: `a` is `sacrifice`, `betterId` = the closest one, and the `need` closest inventory ones that are `yourCall` become `keep`. Otherwise `a` is `yourCall`, `betterId` = the highest-level glyph of its type with a higher level, or null; `a` joins the pool.

`before` counts all inventory glyphs; `after` = `before` minus sacrifices.

- [ ] **Step 1: Write failing tests.** Helpers in the test file: `G(id, over)` = `glyph({id, ...over})`; `timeSet(n)` = enabled set `t` with one slot `{type:'time', count:n, required:[], preferred:[]}`; `judgeWith({inventory, equipped, protectedRows}, sets, opts)` returns `judge`'s result; `run(inventory, sets = [], opts = {})` returns verdict strings by id (`opts.protectedRows` goes to the state, default 0).

```js
test('dominated glyph is sacrificed, the better one kept', () => {
  const v = run([G(1, {level: 600}), G(2, {level: 130})]);
  assert.deepEqual([v[1], v[2]], ['keep', 'sacrifice']);
});
test('higher rarity, lower level is your call', () =>
  assert.equal(run([G(1, {level: 600, strength: 1.5}), G(2, {level: 130, strength: 2})])[2], 'yourCall'));
test('unique effect is not sacrificed', () =>
  assert.equal(run([G(1, {level: 600, effects: 0b1}), G(2, {level: 130, effects: 0b11})])[2], 'yourCall'));
test('set needing two time glyphs keeps two', () => {
  const v = run([G(1, {level: 600}), G(2, {level: 500}), G(3, {level: 130})], [timeSet(2)]);
  assert.deepEqual([v[1], v[2], v[3]], ['keep', 'keep', 'sacrifice']);
});
test('identical duplicates keep one', () => {
  const v = run([G(1), G(2), G(3)]);
  assert.deepEqual(Object.values(v).sort(), ['keep', 'sacrifice', 'sacrifice']);
});
test('equipped glyph covers the set', () => {
  const r = judgeWith({equipped: [G(9, {level: 600})], inventory: [G(1, {level: 130})]}, [timeSet(1)]);
  assert.equal(r.verdicts.get(1).verdict, 'sacrifice');
  assert.equal(r.verdicts.has(9), false);
});
test('unknown glyph justifies nothing and fills no set', () => {
  const v = run([G(1, {level: 900, effects: 1 | 1 << 29}), G(2, {level: 130})], [timeSet(1)]);
  assert.equal(v[1], 'unknown');
  assert.equal(v[2], 'keep');
});
test('protected rows', () => {
  const inv = [G(1, {idx: 20, level: 600}), G(2, {idx: 0, level: 130})];
  assert.equal(run(inv, [], {protectedRows: 1})[2], 'keep');
  assert.equal(run(inv, [], {protectedRows: 1, includeProtected: true})[2], 'sacrifice');
});
test('custom and cursed are your call', () => {
  assert.equal(run([G(1, {level: 600}), G(2, {level: 130, color: '#fff'})])[2], 'yourCall');
  assert.equal(run([G(1, {type: 'cursed'})])[1], 'yourCall');
});
test('companion kept, missing reported', () => {
  assert.equal(run([G(1, {type: 'companion', effects: 1 << 8})])[1], 'keep');
  assert.deepEqual(judgeWith({}, [timeSet(2)]).missing, [{setId: 't', type: 'time', count: 2}]);
});
```
Also a property test over 500 seeded random inventories: every `sacrifice` has at least `need` covering glyphs that are `keep` or equipped, and every fillable set is still fillable from non-sacrificed glyphs.

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `judge`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `add verdict engine`.

### Task 4: Sets and player edits

**Files:** Create `src/sets.js`, `src/builtin-sets.js`, `src/store.js`, `test/sets.test.js`, `docs/set-sources.md`

**Interfaces:**
- Produces: `BUILTIN_SETS: Set[]`; `UNLOCKS: {[key]: {label: string, test: (state) => boolean}}`; `presetSets(state): Set[]` (one slot per preset glyph: count 1, required = its effect ids; id `preset-<i>`, status `preset`, `unlock: null`); `mergeSets(state, edits): Set[]` (built-in, preset and custom sets with overrides and `enabled` applied); `loadEdits(storage): Edits`, `saveEdits(storage, edits): void`, `EMPTY_EDITS`, `exportEdits(edits): string`, `importEdits(text): Edits` (throws `EditsError`). `Edits = {version: 1, custom: Set[], disabled: string[], overrides: {[id]: Slot[]}, includeProtected: boolean}`.

- [ ] **Step 1: Research sets.** Cover each situation: relic shard farming, Reality Machines, glyph level, Reality upgrade requirements, Imaginary upgrade requirements, achievement requirements, Perk and Eternity farming, Teresa, Effarig, The Nameless Ones, V and V-achievements, Ra, Lai'tela, Pelle. Requirements and unlock fields from the game source (`UNLOCKS` entries); builds from community guides, starting at https://antimatter-dimensions.fandom.com/wiki/Guide and https://antimatter-dimensions.fandom.com/wiki/Celestials. Record in `docs/set-sources.md` per situation: source URL, or "no glyph requirement", or "no reliable build found". Where guides disagree, say so in the set's `note`. No build is invented; all entries start `unchecked`.
- [ ] **Step 2: Write failing tests**

```js
test('built-in sets are well formed', () => {
  for (const s of BUILTIN_SETS) {
    assert.ok(s.url?.startsWith('https://'));
    assert.equal(s.status, 'unchecked');
    assert.ok(s.unlock === null || s.unlock in UNLOCKS);
    for (const slot of s.slots) {
      assert.ok(TYPES.includes(slot.type) && slot.count > 0);
      for (const id of [...slot.required, ...slot.preferred]) assert.ok(effectIdsFor(slot.type).includes(id));
    }
  }
});
test('preset becomes a set', () => {
  const [s] = presetSets(readState(makePlayer({sets: [{name: 'RM', glyphs: [glyph({effects: 3})]}]})));
  assert.deepEqual(s.slots[0], {type: 'time', count: 1, required: ['timepow', 'timespeed'], preferred: []});
});
test('corrupt or blocked storage gives defaults', () => {
  assert.deepEqual(loadEdits({getItem: () => '{'}), EMPTY_EDITS);
  assert.deepEqual(loadEdits({getItem: () => { throw new Error(); }}), EMPTY_EDITS);
});
test('import rejects bad files', () => {
  for (const t of ['x', '{}', '{"version":2}']) assert.throws(() => importEdits(t), EditsError);
  assert.deepEqual(importEdits(exportEdits(EMPTY_EDITS)), EMPTY_EDITS);
});
```

- [ ] **Step 3:** Implement the modules. `importEdits` checks the whole `Edits` shape, including every slot, before returning.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `add keep sets and player edits`.

### Task 5: Page and build

**Files:** Create `src/index.html`, `src/style.css`, `src/ui.js`, `build.js`, `test/build.test.js`, `README.md`

**Interfaces:**
- Consumes: everything above.
- Produces: `npm run build` → `dist/glyph-advisor.html`.

Page: paste box and file picker; "N used → M after" out of 120 slots; 10 × 12 grid by `idx` (row `floor(idx/10)`, column `idx % 10`), each cell showing type symbol, level and mark `K` / `S` / `?`; detail panel with type, level, rarity, effects, verdict, reason and the `betterId` glyph side by side; equipped glyphs listed separately; set list showing name, status, source link, note and the `UNLOCKS` label ("not unlocked yet" when its test is false), with view of slots, enable, edit, add, export, import; switch "include protected rows"; missing list. A keep reason from a locked set names the situation.

Fixed copy:
- `Shift-click sacrifices a glyph, Ctrl+Shift-click skips confirmation. Export again after removing to verify.`
- Not unlocked: `Sacrifice is not unlocked: removing a glyph deletes it with no bonus.`
- Alchemy: `Glyph alchemy is unlocked: removing may refine instead, depending on your in-game setting.`
- Empty: `This save has no glyphs.`

- [ ] **Step 1: Write failing test**

```js
test('single self-contained file', () => {
  execFileSync('node', ['build.js']);
  const html = readFileSync('dist/glyph-advisor.html', 'utf8');
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href=|^import |fetch\(|innerHTML/m);
  assert.match(html, /Copyright \(c\) 2017 IvarK/);
});
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement the page and `build.js` (concatenate modules in dependency order, strip `import`/`export`, one classic `<script>` so `file://` works).
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Open the built file in a browser with an `encodeSave` fixture; check grid positions, detail panel, set toggle, each fixed message, and no console errors.
- [ ] **Step 6:** Commit `add page and build`.

### Task 6: Check against a real save (needs the player's export)

**Files:** Create `test/fixtures/real.txt` (not committed), `test/real.test.js` (skips when the file is absent)

- [ ] **Step 1:** Test: decodes; every glyph `isKnown`; no two share `idx`.
- [ ] **Step 2:** Player compares glyph count, three glyph positions and their effect values with the game, and confirms `sacrificeUnlocked` and the alchemy warning match.
- [ ] **Step 3:** Fix differences, each with a failing test first.
- [ ] **Step 4:** For sets the player confirms against their save, set status `checked` and relax the status assertion in Task 4 to allow it.
- [ ] **Step 5:** Commit `verify against a real save`.
