import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, effectIdsFor, effectsOf, isKnown, describeEffect, rarity } from '../src/effects.js';
import { readState } from '../src/save.js';
import { glyph, makePlayer } from './helpers.js';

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
test('every effect of every type renders, plain and altered, at high level', () => {
  const plain = readState(makePlayer({}));
  const altered = readState(makePlayer({ raBits: 1 << 3 }));
  altered.sac = Object.fromEntries(TYPES.map(t => [t, 1e80]));
  for (const state of [plain, altered]) for (const type of TYPES) for (const id of effectIdsFor(type)) {
    const text = describeEffect(id, glyph({ type, level: 30000, strength: 3.5 }), state);
    assert.doesNotMatch(text, /NaN|Infinity(?! )|undefined|\{/, `${type} ${id}: ${text}`);
  }
});
test('huge multipliers stay readable', () => {
  const text = describeEffect('powermult', glyph({ type: 'power', level: 600, strength: 2 }), readState({}));
  assert.match(text, /e\d+/);
});
test('alteration adds the secondary value only once unlocked', () => {
  const g = glyph({ type: 'time', effects: 8 });
  const s = readState(makePlayer({ raBits: 1 << 3 }));
  s.sac = { time: 1e37 };
  assert.match(describeEffect('timeEP', g, s), /and \^/);
  assert.doesNotMatch(describeEffect('timeEP', g, readState({})), /and \^/);
});
