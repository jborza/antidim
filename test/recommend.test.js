import test from 'node:test';
import assert from 'node:assert/strict';
import { recommend } from '../src/verdicts.js';
import { glyph } from './helpers.js';

const set = (...slots) => ({ id: 's', name: 's', slots, enabled: true });
const slot = (type, count, preferred = []) => ({ type, count, required: [], preferred });
const state = (inventory, equipped = []) => ({ inventory, equipped });

test('picks wanted effects first, then level, from equipped and inventory', () => {
  const low = glyph({ id: 1, level: 90, effects: 0b11 });
  const high = glyph({ id: 2, level: 600, effects: 0b01 });
  const worn = glyph({ id: 3, level: 500, effects: 0b01 });
  const r = recommend(set(slot('time', 1, ['timespeed']), slot('time', 1)), state([low, high], [worn]));
  assert.deepEqual(r.picks.map(g => g.id).sort(), [1, 2]);
  assert.deepEqual(r.missing, []);
});
test('reports what you do not have, and never picks an unknown glyph', () => {
  const r = recommend(set(slot('time', 2)), state([glyph({ id: 1, effects: 2 ** 40 }), glyph({ id: 2 })]));
  assert.deepEqual(r.picks.map(g => g.id), [2]);
  assert.deepEqual(r.missing, [{ type: 'time', count: 1 }]);
});
test('a weak glyph with more wanted effects does not beat a much stronger one', () => {
  const weak = glyph({ id: 1, type: 'replication', level: 17, effects: 1 << 8 | 1 << 10 | 1 << 11 });
  const strong = glyph({ id: 2, type: 'replication', level: 526, effects: 1 << 8 | 1 << 11 });
  const wanted = ['replicationglyphlevel', 'replicationspeed', 'replicationdtgain'];
  const r = recommend(set(slot('replication', 1, wanted)), state([weak, strong]));
  assert.deepEqual(r.picks.map(g => g.id), [2]);
});
