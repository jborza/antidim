// Formulas ported from the game (MIT, see LICENSE-GAME): glyph-effects.js and GlyphAlteration in ra.js.
export const TYPES = ['power', 'infinity', 'replication', 'time', 'dilation', 'effarig', 'reality', 'cursed', 'companion'];

let exact = false; // set while effectScore reads the unrounded number
const fix = (x, p) => (exact ? x : Math.abs(x) < 1000 ? x.toFixed(p) : x.toExponential(2).replace('+', ''));
// For values too large for a double: takes log10 of the value.
const fromLog = l => (exact ? l : l < 3 ? (10 ** l).toFixed(2)
  : `${(10 ** (l - Math.floor(l))).toFixed(2)}e${Math.floor(l)}`);
const lg = Math.log10;

// [type, bit, id, text, value(level, strength, alteration), added text, secondary(level, strength)]
const EFFECTS = [
  ['time', 0, 'timepow', 'TD power +{}', (l, s) => fix(0.01 + l ** 0.32 * s ** 0.45 / 75, 3)],
  ['time', 1, 'timespeed', 'Game speed ×{}', (l, s, a) => fix(a.emp ? 1 + l ** 0.35 : 1 + l ** 0.3 * s ** 0.65 / 20, 3)],
  ['time', 2, 'timeetermult', 'Eternities ×{}', (l, s, a) => fix(((s + 3) * l) ** 0.9 * 3 ** a.boost, 2)],
  ['time', 3, 'timeEP', 'EP ×{}', (l, s) => fix((l * s) ** 3 * 100, 2),
    ' and ^{}', (l, s) => fix(1 + lg((l * s) ** 3 * 100) / 1000, 4)],
  ['dilation', 4, 'dilationDT', 'DT ×{}', (l, s, a) => fromLog(a.emp ? l * lg(1.005) + lg(15) : 1.5 * lg(l * s) + lg(2))],
  ['dilation', 5, 'dilationgalaxyThreshold', 'TG threshold ×{}',
    (l, s, a) => fix(1 - l ** 0.17 * s ** 0.35 / 100 - a.boost / 50, 3)],
  ['dilation', 6, 'dilationTTgen', '{} TT/hr', (l, s) => fix(3600 * (l * s) ** 0.5 / 10000, 2),
    ' and TTgen ×{}', (l, s) => fix(Math.max(((l * s) ** 0.5) ** 1.6, 1), 2)],
  ['dilation', 7, 'dilationpow', 'Dilated AD power +{}', (l, s) => fix(0.1 + l ** 0.7 * s ** 0.7 / 25, 2)],
  ['replication', 8, 'replicationspeed', 'Replication speed ×{}',
    (l, s, a) => fromLog(a.emp ? l * lg(1.007) + 1 : lg(l * s * 3))],
  ['replication', 9, 'replicationpow', 'Replicanti mult. power +{}',
    (l, s, a) => fix(0.1 + l ** 0.5 * s / 25 + a.boost * 3, 2)],
  ['replication', 10, 'replicationdtgain', '×DT by +{} per 1e10000 replicanti',
    (l, s) => fix(3 * l ** 0.3 * s ** 0.65, 2), ' (also Replicanti speed)', () => ''],
  ['replication', 11, 'replicationglyphlevel', 'Replicanti pow. for level +{}',
    (l, s) => fix((l ** 0.25 * s ** 0.4) ** 0.5 / 50, 3)],
  ['infinity', 12, 'infinitypow', 'ID power +{}', (l, s, a) => fix(0.007 + l ** 0.21 * s ** 0.4 / 75 + a.boost / 50, 3)],
  ['infinity', 13, 'infinityrate', 'Infinity Power conversion +{}', (l, s) => fix(l ** 0.2 * s ** 0.4 * 0.04, 2)],
  ['infinity', 14, 'infinityIP', 'IP ×{}', (l, s) => fix((l * (s + 1)) ** 6 * 10000, 2),
    ' and ^{}', (l, s) => fix(1 + lg((l * (s + 1)) ** 6 * 10000) / 1800, 4)],
  ['infinity', 15, 'infinityinfmult', 'Infinities ×{}',
    (l, s, a) => fromLog(a.emp ? l * lg(1.02) : 1.5 * lg(l * s) + lg(2))],
  ['power', 16, 'powerpow', 'AD power +{}', (l, s) => fix(0.015 + l ** 0.2 * s ** 0.4 / 75, 3),
    ' and AG cost ×{}', (l, s) => fix(2 / (2.015 + l ** 0.2 * s ** 0.4 / 75), 3)],
  ['power', 17, 'powermult', 'AD ×{}',
    (l, s, a) => fromLog(a.emp ? l * 220 * lg(11111) : l * s * 10 * lg(l * s * 10))],
  ['power', 18, 'powerdimboost', 'Dimboost mult. ×{}', (l, s, a) => fix((l * s) ** 0.5 * (1 + a.boost) ** 3, 2)],
  ['power', 19, 'powerbuy10', 'AD "Buy 10" mult. ×{}', (l, s) => fix(1 + l * s / 12, 2)],
  ['effarig', 20, 'effarigrm', 'RM ×{}', (l, s, a) => fix(a.emp ? l ** 1.5 : l ** 0.6 * s, 2)],
  ['effarig', 21, 'effarigglyph', 'Instability delay +{}', (l, s) => String(Math.floor(10 * (l * s) ** 0.5))],
  ['effarig', 22, 'effarigblackhole', 'Game speed power +{}', (l, s) => fix(l ** 0.25 * s ** 0.4 / 75, 3)],
  ['effarig', 23, 'effarigachievement', 'Achievement mult. power +{}',
    (l, s, a) => fix(l ** 0.4 * s ** 0.6 / 60 + a.boost / 10, 3)],
  ['effarig', 24, 'effarigforgotten', 'Buy 10 mult. ^{}', (l, s) => fix(1 + 2 * l ** 0.25 * s ** 0.4, 2),
    ', Dimboost mult. ^{}', (l, s) => fix((1 + 2 * l ** 0.25 * s ** 0.4) ** 0.4, 2)],
  ['effarig', 25, 'effarigdimensions', 'All Dimension power +{}', (l, s) => fix(l ** 0.25 * s ** 0.4 / 500, 3)],
  ['effarig', 26, 'effarigantimatter', 'AM production exponent ^{}', (l, s) => fix(1 + l ** 0.25 * s ** 0.4 / 5000, 4)],
  ['time', 27, 'timeshardpow', 'Time Shard power +{}', (l, s) => fix((s / 3.5) * l ** 0.35 / 400, 3)],
  ['cursed', 0, 'cursedgalaxies', 'Galaxy Strength -{}', l => `${fix(100 * (1 - l ** -0.03), 2)}%`],
  ['cursed', 1, 'curseddimensions', 'All Dimensions ^{}', l => fix(l ** -0.035, 3)],
  ['cursed', 2, 'cursedtickspeed', 'TD Tickspeed threshold ×{}', l => fix(Math.max(lg(l), 1), 3)],
  ['cursed', 3, 'cursedEP', 'EP / {}', l => fromLog(l / 10)],
  ['reality', 4, 'realityglyphlevel', 'Basic Glyph Level +{}', l => String(Math.floor(Math.sqrt(l * 90)))],
  ['reality', 5, 'realitygalaxies', 'Galaxy Strength +{}', l => `${fix(100 * (l / 100000) ** 0.5, 2)}%`],
  ['reality', 6, 'realityrow1pow', 'Amplifier Multiplier ^{}', l => fix(1 + l / 125000, 3)],
  ['reality', 7, 'realityDTglyph', 'DT pow. for level +{}', () => '0.10'],
  ['companion', 8, 'companiondescription', "Doesn't want to hurt you", () => ''],
  ['companion', 9, 'companionEP', 'It loves you very, very much ({})', (l, s) => fromLog(1e6 * (s - 1) * 40)],
].map(([type, bit, id, text, value, addedText, secondary]) =>
  ({ type, bit, id, text, value, addedText, secondary, label: text.replace('{}', '…') }));

const byType = type => EFFECTS.filter(e => e.type === type);
export const effectIdsFor = type => byType(type).map(e => e.id);
export const effectsOf = glyph => byType(glyph.type)
  .filter(e => glyph.effects & (1 << e.bit)).map(({ id, label, bit }) => ({ id, label, bit }));
// BigInt because ordinary bit operators silently drop bits 32 and up.
export const isKnown = glyph => TYPES.includes(glyph.type) && Number.isSafeInteger(glyph.effects) && glyph.effects >= 0
  && (BigInt(glyph.effects) & ~BigInt(byType(glyph.type).reduce((mask, e) => mask | (1 << e.bit), 0))) === 0n;
export const rarity = glyph => (glyph.strength - 1) * 100 / 2.5;

function context(id, glyph, state) {
  const e = EFFECTS.find(x => x.type === glyph.type && x.id === id);
  const sac = state.flags?.alteredUnlocked ? state.sac?.[glyph.type] ?? 0 : 0;
  const alteration = { emp: sac >= 1e43, boost: lg(Math.max(Math.min(sac, 1e100) / 1e60, 1)) / 2 };
  return { e, sac, alteration };
}

// A number that only compares glyphs on the same effect: bigger is better. NaN (not comparable) never covers.
export function effectScore(id, glyph, state) {
  const { e, alteration } = context(id, glyph, state);
  exact = true;
  const value = Number(e.value(glyph.level, glyph.strength, alteration));
  exact = false;
  return id === 'dilationgalaxyThreshold' ? -value : value;
}

export function describeEffect(id, glyph, state) {
  const { e, sac, alteration } = context(id, glyph, state);
  const { level: l, strength: s } = glyph;
  const main = e.text.replace('{}', e.value(l, s, alteration));
  return e.addedText && sac >= 1e36 ? main + e.addedText.replace('{}', e.secondary(l, s)) : main;
}
