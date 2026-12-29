import test from 'node:test';
import assert from 'node:assert/strict';
import { judge } from '../src/verdicts.js';
import { effectsOf, effectScore } from '../src/effects.js';
import { glyph } from './helpers.js';

const G = (id, over = {}) => glyph({ id, ...over });
const slot = (count, required = [], type = 'time') => ({ type, count, required, preferred: [] });
const set = (id, ...slots) => ({ id, name: id, slots, enabled: true });
const timeSet = n => set('t', slot(n));
const judgeWith = ({ inventory = [], equipped = [], protectedRows = 0 }, sets = [], opts) =>
  judge({ inventory, equipped, protectedRows }, sets, opts);
const run = (inventory, sets = [], opts = {}) => Object.fromEntries(
  [...judgeWith({ inventory, protectedRows: opts.protectedRows }, sets, opts).verdicts]
    .map(([id, v]) => [id, v.verdict]));

test('dominated glyph is sacrificed, the better one kept', () => {
  const v = run([G(1, { level: 600 }), G(2, { level: 130 })]);
  assert.deepEqual([v[1], v[2]], ['keep', 'sacrifice']);
});
test('higher level wins when every effect number is bigger, despite lower rarity', () =>
  assert.equal(run([G(1, { level: 600, strength: 1.5 }), G(2, { level: 130, strength: 2 })])[2], 'sacrifice'));
test('each glyph stronger on a different effect keeps both', () =>
  assert.equal(run([G(1, { level: 200, strength: 1.5, effects: 9 }), G(2, { level: 130, strength: 2.1, effects: 9 })])[2], 'keep'));
test('a lower level, much rarer glyph can make a higher level one spare', () => {
  const v = run([G(1, { level: 200, strength: 1.1 }), G(2, { level: 190, strength: 3.4 })]);
  assert.deepEqual([v[1], v[2]], ['sacrifice', 'keep']);
});
test('one better copy is enough even when a set uses several', () => {
  const v = run([G(1, { level: 600 }), G(2, { level: 500 }), G(3, { level: 130 }), G(4, { level: 120 })], [timeSet(2)]);
  assert.deepEqual([v[3], v[4]], ['sacrifice', 'sacrifice']);
});
test('unique effect is not sacrificed', () =>
  assert.equal(run([G(1, { level: 600, effects: 0b1 }), G(2, { level: 130, effects: 0b11 })])[2], 'keep'));
test('sacrificing the orange glyphs changes no other verdict', () => {
  const inventory = [G(1, { level: 600 }), G(2, { level: 130 })];
  const before = run(inventory);
  const after = run(inventory.filter(g => before[g.id] !== 'sacrifice'));
  assert.deepEqual(after, { 1: before[1] });
});
test('set needing two time glyphs keeps two', () => {
  const v = run([G(1, { level: 600 }), G(2, { level: 500 }), G(3, { level: 130 })], [timeSet(2)]);
  assert.deepEqual([v[1], v[2], v[3]], ['keep', 'keep', 'sacrifice']);
});
test('identical duplicates keep one', () => {
  const v = run([G(1), G(2), G(3)]);
  assert.deepEqual(Object.values(v).sort(), ['keep', 'sacrifice', 'sacrifice']);
});
test('equipped glyph covers the set', () => {
  const r = judgeWith({ equipped: [G(9, { level: 600 })], inventory: [G(1, { level: 130 })] }, [timeSet(1)]);
  assert.equal(r.verdicts.get(1).verdict, 'sacrifice');
  assert.equal(r.verdicts.has(9), false);
});
test('unknown glyph justifies nothing and fills no set', () => {
  const v = run([G(1, { level: 900, effects: 1 | 1 << 29 }), G(2, { level: 130 })], [timeSet(1)]);
  assert.equal(v[1], 'unknown');
  assert.equal(v[2], 'keep');
});
test('protected rows', () => {
  const inv = [G(1, { idx: 20, level: 600 }), G(2, { idx: 0, level: 130 })];
  assert.equal(run(inv, [], { protectedRows: 1 })[2], 'keep');
  assert.equal(run(inv, [], { protectedRows: 1, includeProtected: true })[2], 'sacrifice');
});
test('custom and cursed are your call', () => {
  assert.equal(run([G(1, { level: 600 }), G(2, { level: 130, color: '#fff' })])[2], 'yourCall');
  assert.equal(run([G(1, { type: 'cursed' })])[1], 'yourCall');
});
test('companion kept, missing reported', () => {
  assert.equal(run([G(1, { type: 'companion', effects: 1 << 8 })])[1], 'keep');
  assert.deepEqual(judgeWith({}, [timeSet(2)]).missing, [{ setId: 't', type: 'time', count: 2 }]);
});
test('a set is filled even when the best glyph fits two slots', () => {
  const sets = [set('s', slot(1, ['timepow']), slot(1, ['timespeed']))];
  const r = judgeWith({ inventory: [G(1, { level: 600, effects: 0b11 }), G(2, { level: 500, effects: 0b01 })] }, sets);
  assert.deepEqual(r.missing, []);
});
test('disabled set reserves nothing', () =>
  assert.equal(run([G(1, { level: 600 }), G(2)], [{ ...timeSet(2), enabled: false }])[2], 'sacrifice'));
test('counts, and sacrifice names the closest better glyph', () => {
  const r = judgeWith({ inventory: [G(1, { level: 600 }), G(2, { level: 200 }), G(3, { level: 130 })] });
  assert.equal(r.before, 3);
  assert.equal(r.after, 1);
  assert.equal(r.verdicts.get(3).betterId, 1); // 2 is itself sacrificed, so it cannot justify 3
});

test('random inventories never lose coverage', () => {
  let seed = 1;
  const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
  const sets = [set('a', slot(2, ['timepow']), slot(1, [], 'power')), set('b', slot(1, ['timespeed']), slot(1, ['timeEP']))];
  const covers = (b, a) => b.type === a.type && (b.effects & a.effects) === a.effects
    && effectsOf(a).every(e => effectScore(e.id, b, {}) >= effectScore(e.id, a, {}));
  for (let round = 0; round < 500; round++) {
    const make = i => {
      const type = ['time', 'power'][rnd(2)];
      return G(round * 100 + i, { type, level: 100 * (1 + rnd(4)), strength: 1 + rnd(3) / 2,
        effects: (rnd(15) + 1) << (type === 'power' ? 16 : 0), idx: i });
    };
    const inventory = Array.from({ length: 1 + rnd(12) }, (_, i) => make(i));
    const equipped = rnd(2) ? [make(99)] : [];
    const state = { inventory, equipped, protectedRows: 0 };
    const r = judge(state, sets);
    const kept = [...equipped, ...inventory.filter(g => r.verdicts.get(g.id).verdict === 'keep')];
    for (const g of inventory) {
      if (r.verdicts.get(g.id).verdict !== 'sacrifice') continue;
      assert.ok(kept.some(b => covers(b, g)), `round ${round} glyph ${g.id}`);
    }
    const remaining = inventory.filter(g => r.verdicts.get(g.id).verdict !== 'sacrifice');
    assert.deepEqual(judge({ ...state, inventory: remaining }, sets).missing, r.missing, `round ${round}`);
  }
});
