import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeSave, readState, SaveError } from '../src/save.js';
import { encodeSave, makePlayer, glyph } from './helpers.js';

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
test('presets without glyphs are dropped', () => {
  const s = readState(makePlayer({ sets: [{ name: '', glyphs: [] }, { name: 'RM', glyphs: [glyph()] }] }));
  assert.deepEqual(s.presets.map(p => p.name), ['RM']);
});
test('an empty box asks for a save instead of calling it incomplete', () =>
  assert.rejects(decodeSave('  \n'), /Paste your save into the box first, or open a file/));
