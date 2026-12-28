import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { decodeSave, readState, SaveError } from '../src/save.js';
import { isKnown, effectsOf, rarity } from '../src/effects.js';
import { UNLOCKS } from '../src/builtin-sets.js';
import { goalWarnings } from '../src/verdicts.js';

const encodeMobile = player => `AntimatterDimensionsAppleSaveFormatAAA${gzipSync(JSON.stringify(player))
  .toString('base64').replace(/=+$/, '').replace(/0/g, '0a').replace(/\+/g, '0b').replace(/\//g, '0c')}EndOfSavefile`;
const row = (at, value) => Object.assign(Array(18).fill(0), { [at]: value });
const player = (over = {}) => ({
  achievements: row(13, 127),
  reality: { upgradeBits: 1 << 13, glyphs: {
    inventory: [
      { id: 1, type: 'companion', effects: 2 ** 36 + 2 ** 37, rarity: 0, level: 1, idx: 0 },
      { id: 2, type: 'time', effects: 1, rarity: 40, level: 130, idx: 1 },
    ],
    active: [], sets: [], protectedRows: 0, sac: {} } },
  celestials: {},
  ...over,
});

test('a mobile save is decoded', async () => {
  const s = readState(await decodeSave(encodeMobile(player())));
  assert.equal(s.mobile, true);
  assert.equal(s.inventory[1].strength, 2);
  assert.equal(rarity(s.inventory[1]), 40);
  assert.equal(s.flags.sacrificeUnlocked, true);
  assert.equal(UNLOCKS.teresa.test(s), true);
});
test('a truncated mobile save is rejected', () =>
  assert.rejects(decodeSave(encodeMobile(player()).slice(0, -30)), SaveError));
test('mobile companion bits are recognised', () => {
  const [companion] = readState(player()).inventory;
  assert.equal(isKnown(companion), true);
  assert.deepEqual(effectsOf(companion).map(e => e.id), ['companiondescription', 'companionEP']);
});
test('the save object itself is left unchanged', () => {
  const p = player();
  const before = structuredClone(p);
  readState(p);
  assert.deepEqual(p, before);
});
test('effect bits of 32 and above are unknown, not ignored', () => {
  assert.equal(isKnown({ type: 'reality', effects: 2 ** 32 }), false);
  assert.equal(isKnown({ type: 'time', effects: 2 ** 33 + 1 }), false);
});
test('mobile sacrifice unlock and achievement 152 silence the count warnings', () => {
  const s = readState(player({ achievements: row(14, 2) }));
  assert.deepEqual(goalWarnings(s, 0), []);
});
