import { effectsOf, effectScore, isKnown } from './effects.js';

const isCustom = g => g.symbol !== undefined || g.color !== undefined || g.cosmetic !== undefined;

export const compareHeading = verdict => (verdict === 'sacrifice'
  ? 'Closest better glyph' : 'Higher-level glyph (not better in every way)');

// Game requirements that count glyphs at once: Reality Upgrade 19 and achievement 152.
export function goalWarnings(state, after) {
  const { player, inventory, equipped } = state;
  if (after === inventory.length) return [];
  const companions = [...inventory, ...equipped].filter(g => g.type === 'companion').length;
  const total = after + equipped.length - companions;
  const has19 = state.flags.sacrificeUnlocked || ((player.reality?.upgReqs ?? 0) & (1 << 19)) !== 0;
  const has152 = (((player.achievementBits ?? player.achievements)?.[14] ?? 0) & 2) !== 0;
  return [
    !has19 && total < 30
      && `The upgrade that unlocks sacrifice needs 30 glyphs at once; after removing you would have ${total}.`,
    !has152 && after < 100
      && `An achievement needs 100 glyphs in the inventory; after removing you would have ${after}.`,
  ].filter(Boolean);
}

// Fill every slot unit with a different glyph; earlier choices move aside when that frees a place.
function fillSet(slots, glyphs, state) {
  const units = slots.flatMap(s => Array(s.count).fill(s));
  const ranked = units.map(slot => {
    const has = g => effectsOf(g).map(e => e.id);
    const fits = glyphs.filter(g => g.type === slot.type && slot.required.every(id => has(g).includes(id)));
    // Each wanted effect is worth up to 1: its number against what your highest level and rarity would give.
    const top = { type: slot.type, level: Math.max(...fits.map(g => g.level)), strength: Math.max(...fits.map(g => g.strength)) };
    const score = (g, id) => (has(g).includes(id) ? effectScore(id, g, state) : null);
    const best = slot.preferred.map(id => effectScore(id, top, state));
    const worth = g => slot.preferred.reduce((sum, id, i) => {
      const v = score(g, id);
      return v === null ? sum : sum + (best[i] > 0 ? v / best[i] : best[i] / v || 1);
    }, 0);
    return fits.map(g => [g, worth(g)])
      .sort(([a, wa], [b, wb]) => wb - wa || b.level - a.level || b.strength - a.strength)
      .map(([g]) => g);
  }).map((glyphs, unit) => {
    // A preset slot means one particular glyph: take the nearest one at least as good as it first.
    const { minLevel, minStrength } = units[unit];
    if (minLevel === undefined) return glyphs;
    const meets = g => g.level >= minLevel && g.strength >= minStrength;
    return [...glyphs.filter(meets).reverse(), ...glyphs.filter(g => !meets(g))];
  });
  const owner = new Map();
  const place = (unit, seen) => {
    const free = ranked[unit].find(g => !owner.has(g));
    if (free) return owner.set(free, unit), true;
    for (const g of ranked[unit]) {
      if (seen.has(g)) continue;
      seen.add(g);
      if (place(owner.get(g), seen)) return owner.set(g, unit), true;
    }
    return false;
  };
  const unfilled = units.filter((_, unit) => !place(unit, new Set()));
  return { chosen: [...owner.keys()], unfilled };
}

// Glyphs that can be trusted: known effects and an id of their own.
function usableGlyphs({ inventory, equipped }) {
  const all = [...equipped, ...inventory];
  const ids = all.map(g => g.id);
  return all.filter(g => isKnown(g) && g.id !== undefined && ids.indexOf(g.id) === ids.lastIndexOf(g.id));
}

const unfilledByType = unfilled => [...new Set(unfilled.map(s => s.type))]
  .map(type => ({ type, count: unfilled.filter(s => s.type === type).length }));

// The glyphs to equip for one situation: strongest wanted effects first, then level, then rarity.
export function recommend(set, state) {
  const { chosen, unfilled } = fillSet(set.slots, usableGlyphs(state), state);
  return { picks: chosen.sort((a, b) => a.type.localeCompare(b.type) || b.level - a.level), missing: unfilledByType(unfilled) };
}

export function judge(state, sets, { includeProtected = false } = {}) {
  const enabled = sets.filter(s => s.enabled);
  const { inventory, equipped } = state;
  const ids = [...equipped, ...inventory].map(g => g.id);
  const clashes = g => g.id === undefined || ids.indexOf(g.id) !== ids.lastIndexOf(g.id);
  const usable = g => isKnown(g) && !clashes(g);
  const known = [...equipped, ...inventory].filter(usable);
  const usedBy = new Map();
  const missing = [];
  for (const set of enabled) {
    const { chosen, unfilled } = fillSet(set.slots, known, state);
    for (const g of chosen) usedBy.set(g, [...(usedBy.get(g) ?? []), set.name]);
    for (const gap of unfilledByType(unfilled)) missing.push({ setId: set.id, ...gap });
  }
  // b makes a spare: same type, every effect of a, and at least as big a number on each.
  const covers = (b, a) => b.type === a.type && (b.effects & a.effects) === a.effects
    && effectsOf(a).every(e => effectScore(e.id, b, state) >= effectScore(e.id, a, state));
  const results = new Map();
  const mark = (g, verdict, reason, betterId = null) => results.set(g, { verdict, reason, betterId });
  const undecided = [];
  for (const g of inventory) {
    if (!isKnown(g)) mark(g, 'unknown', 'Unknown glyph type or effect: no verdict.');
    else if (clashes(g)) mark(g, 'unknown', 'Shares its id with another glyph: no verdict.');
    else if (usedBy.has(g)) mark(g, 'keep', `Used by: ${usedBy.get(g).join(', ')}.`);
    else if (g.type === 'companion') mark(g, 'keep', 'Companion glyph.');
    else if (!includeProtected && g.idx < 10 * state.protectedRows) mark(g, 'keep', 'In a protected row.');
    else if (g.type === 'cursed') mark(g, 'yourCall', 'Cursed glyph.');
    else if (isCustom(g)) mark(g, 'yourCall', 'Has a custom symbol or color.');
    else undecided.push(g);
  }

  const pool = [...equipped.filter(usable), ...[...results].filter(([, v]) => v.verdict === 'keep').map(([g]) => g)]
    .filter(g => g.type !== 'cursed' && !isCustom(g));
  // Weakest first, so of identical copies the one in the lowest slot survives.
  undecided.sort((a, b) => a.level - b.level || a.strength - b.strength
    || effectsOf(a).length - effectsOf(b).length || b.idx - a.idx);
  const spare = new Set();
  for (const a of undecided) {
    if ([...pool, ...undecided].some(b => b !== a && !spare.has(b) && covers(b, a))) spare.add(a);
  }
  // Point each spare glyph at a survivor; "covers" is transitive, so one always exists.
  const survivors = [...pool, ...undecided.filter(g => !spare.has(g))];
  const closest = (x, y) => x.level - y.level || x.strength - y.strength;
  const needed = new Set();
  for (const a of spare) {
    const better = survivors.filter(b => covers(b, a)).sort(closest)[0];
    needed.add(better);
    mark(a, 'sacrifice', 'A glyph you keep is at least as strong on every effect.', better.id);
  }
  for (const a of undecided.filter(g => !spare.has(g))) {
    if (needed.has(a)) {
      mark(a, 'keep', 'The copy to keep: it makes weaker glyphs spare.');
      continue;
    }
    const higher = survivors.filter(b => b !== a && b.type === a.type && b.level > a.level)
      .sort((x, y) => y.level - x.level)[0];
    mark(a, 'yourCall', 'No kept glyph matches it on every effect.', higher?.id ?? null);
  }

  const verdicts = new Map(inventory.map(g => [g.id, results.get(g)]));
  const sacrificed = [...results.values()].filter(v => v.verdict === 'sacrifice').length;
  return { verdicts, missing, before: inventory.length, after: inventory.length - sacrificed };
}
