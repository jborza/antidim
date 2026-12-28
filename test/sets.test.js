import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN_SETS, UNLOCKS } from '../src/builtin-sets.js';
import { presetSets, mergeSets, availableSets } from '../src/sets.js';
import { loadEdits, saveEdits, exportEdits, importEdits, EMPTY_EDITS, EditsError } from '../src/store.js';
import { TYPES, effectIdsFor } from '../src/effects.js';
import { readState } from '../src/save.js';
import { glyph, makePlayer } from './helpers.js';

test('built-in sets are well formed', () => {
  assert.ok(BUILTIN_SETS.length > 0);
  for (const s of BUILTIN_SETS) {
    assert.ok(s.url?.startsWith('https://'));
    assert.equal(s.status, 'unchecked');
    assert.ok(s.unlock === null || s.unlock in UNLOCKS, s.id);
    for (const slot of s.slots) {
      assert.ok(TYPES.includes(slot.type) && slot.count > 0);
      for (const id of [...slot.required, ...slot.preferred]) {
        assert.ok(effectIdsFor(slot.type).includes(id), `${s.id} ${id}`);
      }
    }
  }
  assert.equal(new Set(BUILTIN_SETS.map(s => s.id)).size, BUILTIN_SETS.length);
});
test('unlocks are read from the save', () => {
  const none = readState({});
  for (const u of Object.values(UNLOCKS)) assert.equal(u.test(none), false);
  const all = readState({
    achievementBits: Array(18).fill(0b11111111),
    celestials: { teresa: { unlockBits: 1 << 3 }, effarig: { unlockBits: 1 << 5 },
      v: { unlockBits: 1 | 1 << 6 } },
    reality: { imaginaryUpgradeBits: 1 << 15 | 1 << 25 },
  });
  for (const [key, u] of Object.entries(UNLOCKS)) assert.equal(u.test(all), true, key);
});
test('preset becomes a set', () => {
  const [s] = presetSets(readState(makePlayer({ sets: [{ name: 'RM', glyphs: [glyph({ effects: 3 })] }] })));
  assert.deepEqual(s.slots[0], { type: 'time', count: 1, required: ['timepow', 'timespeed'], preferred: [],
    minLevel: 100, minStrength: 1.5 });
});
test('merge applies disabled and overrides without touching the built-ins', () => {
  const [first, second] = BUILTIN_SETS;
  const slots = [{ type: 'time', count: 1, required: [], preferred: [] }];
  const merged = mergeSets(readState({}), { ...EMPTY_EDITS, disabled: [first.id], overrides: { [second.id]: slots } });
  assert.equal(merged[0].enabled, false);
  assert.deepEqual(merged[1].slots, slots);
  assert.equal(first.enabled, true);
  assert.notDeepEqual(second.slots, slots);
});
test('corrupt or blocked storage gives defaults', () => {
  assert.deepEqual(loadEdits({ getItem: () => '{' }), EMPTY_EDITS);
  assert.deepEqual(loadEdits({ getItem: () => { throw new Error(); } }), EMPTY_EDITS);
  assert.doesNotThrow(() => saveEdits({ setItem: () => { throw new Error(); } }, EMPTY_EDITS));
});
test('import rejects bad files', () => {
  const custom = over => JSON.stringify({ ...EMPTY_EDITS, custom: [{ id: 'c', name: 'n', enabled: true,
    status: 'unchecked', url: null, note: '', unlock: null, slots: [], ...over }] });
  for (const t of ['x', '{}', '{"version":2}', custom({ url: 'javascript:alert(1)' }),
    custom({ slots: [{ type: 'time', count: 0, required: [], preferred: [] }] }),
    custom({ slots: [{ type: 'time', count: 1, required: ['nope'], preferred: [] }] })]) {
    assert.throws(() => importEdits(t), EditsError, t);
  }
  assert.deepEqual(importEdits(exportEdits(EMPTY_EDITS)), EMPTY_EDITS);
  assert.equal(importEdits(custom({})).custom[0].id, 'c');
});
test('locked situations can be left out, and presets and own sets stay', () => {
  const s = readState(makePlayer({ sets: [{ name: 'RM', glyphs: [glyph({ effects: 3 })] }] }));
  const all = mergeSets(s, EMPTY_EDITS);
  assert.equal(availableSets(all, s, false).length, all.length);
  const shown = availableSets(all, s, true);
  assert.ok(shown.length < all.length);
  assert.ok(shown.every(x => x.unlock === null));
  assert.ok(shown.some(x => x.status === 'preset'));
});
test('edits stored before the checkbox existed still load', () => {
  const { unlockedOnly, ...old } = { ...EMPTY_EDITS, disabled: ['rm'] };
  const loaded = loadEdits({ getItem: () => JSON.stringify(old) });
  assert.deepEqual(loaded.disabled, ['rm']);
  assert.equal(loaded.unlockedOnly, false);
});
