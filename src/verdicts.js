import { effectsOf, isKnown } from './effects.js';

const isCustom = g => g.symbol !== undefined || g.color !== undefined;
const covers = (b, a) => b.type === a.type && (b.effects & a.effects) === a.effects
  && b.level >= a.level && b.strength >= a.strength;

// Fill every slot unit with a different glyph; earlier choices move aside when that frees a place.
function fillSet(slots, glyphs) {
  const units = slots.flatMap(s => Array(s.count).fill(s));
  const ranked = units.map(slot => {
    const has = g => effectsOf(g).map(e => e.id);
    return glyphs.filter(g => g.type === slot.type && slot.required.every(id => has(g).includes(id)))
      .map(g => [g, slot.preferred.filter(id => has(g).includes(id)).length])
      .sort(([a, pa], [b, pb]) => pb - pa || b.level - a.level || b.strength - a.strength)
      .map(([g]) => g);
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

export function judge(state, sets, { includeProtected = false } = {}) {
  const enabled = sets.filter(s => s.enabled);
  const { inventory, equipped } = state;
  const known = [...equipped, ...inventory].filter(isKnown);
  const usedBy = new Map();
  const missing = [];
  for (const set of enabled) {
    const { chosen, unfilled } = fillSet(set.slots, known);
    for (const g of chosen) usedBy.set(g, [...(usedBy.get(g) ?? []), set.name]);
    for (const type of new Set(unfilled.map(s => s.type))) {
      missing.push({ setId: set.id, type, count: unfilled.filter(s => s.type === type).length });
    }
  }
  const need = type => Math.max(1, ...enabled.map(s =>
    s.slots.reduce((n, slot) => n + (slot.type === type ? slot.count : 0), 0)));

  const results = new Map();
  const mark = (g, verdict, reason, betterId = null) => results.set(g, { verdict, reason, betterId });
  const undecided = [];
  for (const g of inventory) {
    if (!isKnown(g)) mark(g, 'unknown', 'Unknown glyph type or effect: no verdict.');
    else if (usedBy.has(g)) mark(g, 'keep', `Used by: ${usedBy.get(g).join(', ')}.`);
    else if (g.type === 'companion') mark(g, 'keep', 'Companion glyph.');
    else if (!includeProtected && g.idx < 10 * state.protectedRows) mark(g, 'keep', 'In a protected row.');
    else if (g.type === 'cursed') mark(g, 'yourCall', 'Cursed glyph.');
    else if (isCustom(g)) mark(g, 'yourCall', 'Has a custom symbol or color.');
    else undecided.push(g);
  }

  const pool = [...equipped.filter(isKnown), ...[...results].filter(([, v]) => v.verdict === 'keep').map(([g]) => g)]
    .filter(g => g.type !== 'cursed' && !isCustom(g));
  undecided.sort((a, b) => b.level - a.level || b.strength - a.strength
    || effectsOf(b).length - effectsOf(a).length || a.idx - b.idx);
  for (const a of undecided) {
    const closeness = (x, y) => x.level - y.level || x.strength - y.strength;
    const better = pool.filter(b => covers(b, a)).sort(closeness);
    const count = need(a.type);
    if (better.length >= count) {
      mark(a, 'sacrifice', `${count} better or equal ${a.type} glyph(s) stay.`, better[0].id);
      for (const b of better.filter(b => results.get(b)?.verdict === 'yourCall').slice(0, count)) {
        mark(b, 'keep', 'The copy to keep: it makes weaker glyphs spare.');
      }
    } else {
      const higher = pool.filter(b => b.type === a.type && b.level > a.level).sort((x, y) => y.level - x.level)[0];
      mark(a, 'yourCall', 'Not enough kept glyphs of this type are at least as good in every way.', higher?.id ?? null);
      pool.push(a);
    }
  }

  const verdicts = new Map(inventory.map(g => [g.id, results.get(g)]));
  const sacrificed = [...results.values()].filter(v => v.verdict === 'sacrifice').length;
  return { verdicts, missing, before: inventory.length, after: inventory.length - sacrificed };
}
