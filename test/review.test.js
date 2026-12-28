import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { presetSets, mergeSets } from '../src/sets.js';
import { judge, compareHeading, goalWarnings } from '../src/verdicts.js';
import { EMPTY_EDITS } from '../src/store.js';
import { readState } from '../src/save.js';
import { glyph, makePlayer } from './helpers.js';

const preset = (name, ...glyphs) => ({ name, glyphs });
const state = sets => readState(makePlayer({ sets }));

test('a disabled preset never moves to another preset', () => {
  const a = preset('A', glyph({ type: 'time' }));
  const b = preset('B', glyph({ type: 'power', effects: 1 << 16 }));
  const [idA] = presetSets(state([a, b])).map(s => s.id);
  assert.equal(presetSets(state([b]))[0].id === idA, false);
  assert.equal(presetSets(state([b, a]))[1].id, idA);
  const merged = mergeSets(state([b]), { ...EMPTY_EDITS, disabled: [idA] });
  assert.equal(merged.find(s => s.status === 'preset').enabled, true);
});
test('the glyph saved in a preset is the one protected', () => {
  const real = glyph({ id: 1, level: 550, strength: 3.4 });
  const weaker = glyph({ id: 2, level: 600, strength: 1.2 });
  const better = glyph({ id: 3, level: 700, strength: 3.5 });
  const s = state([preset('RM', { ...real })]);
  s.inventory = [weaker, better, real];
  const r = judge(s, presetSets(s));
  assert.match(r.verdicts.get(1).reason, /Preset/);
  assert.doesNotMatch(r.verdicts.get(2).reason, /Preset/);
  assert.doesNotMatch(r.verdicts.get(3).reason, /Preset/);
});
test('glyphs sharing an id get no verdict', () => {
  const s = state([]);
  s.inventory = [glyph({ id: 1, level: 600 }), glyph({ id: 1, level: 100 }), glyph({ id: 2, level: 50 })];
  const r = judge(s, []);
  assert.equal(r.verdicts.get(1).verdict, 'unknown');
  assert.notEqual(r.verdicts.get(2).verdict, 'sacrifice');
  assert.equal(r.after, 3);
});
test('a cosmetic look makes a glyph your call', () => {
  const s = state([]);
  s.inventory = [glyph({ id: 1, level: 600 }), glyph({ id: 2, cosmetic: 'music' })];
  assert.equal(judge(s, []).verdicts.get(2).verdict, 'yourCall');
});
test('a your-call comparison is not called better', () => {
  assert.equal(compareHeading('sacrifice'), 'Closest better glyph');
  assert.equal(compareHeading('yourCall'), 'Higher-level glyph (not better in every way)');
});
test('warns when removal drops below a glyph-count requirement', () => {
  const s = state([]);
  s.inventory = Array.from({ length: 101 }, (_, i) => glyph({ id: i }));
  assert.equal(goalWarnings(s, 101).length, 0);
  assert.equal(goalWarnings(s, 99).length, 1);
  assert.equal(goalWarnings(s, 20).length, 2);
  const done = readState({ ...makePlayer({ upgradeBits: 1 << 19 }), achievementBits: Array(18).fill(255) });
  assert.equal(goalWarnings(done, 1).length, 0);
  const earned = readState(makePlayer({}));
  earned.player.reality.upgReqs = 1 << 19;
  assert.equal(goalWarnings(earned, 1).length, 1);
});
test('no count warnings when nothing would be removed', () =>
  assert.deepEqual(goalWarnings(state([]), 0), []));
test('the page warns that positions go stale', () => {
  assert.match(readFileSync('src/index.html', 'utf8'), /Do not complete a Reality, sort or move glyphs/);
});
