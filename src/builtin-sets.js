// Builds come from community guides; see docs/set-sources.md. None is checked against a save.
const BUBBA = "https://antimatter-dimensions.fandom.com/wiki/BubbaCow's_Antimatter_Dimensions_Guide";

const bits = (value, n) => ((value ?? 0) & (1 << n)) !== 0;
const unlock = (label, test) => ({ label, test: state => test(state.player ?? {}) });
export const UNLOCKS = {
  teresa: unlock('Teresa', p => bits((p.achievementBits ?? p.achievements)?.[13], 6)),
  effarig: unlock('Effarig', p => bits(p.celestials?.teresa?.unlockBits, 3)),
  nameless: unlock('The Nameless Ones', p => bits(p.celestials?.effarig?.unlockBits, 5)),
  v: unlock('V', p => bits(p.celestials?.v?.unlockBits, 0)),
  ra: unlock('Ra', p => bits(p.celestials?.v?.unlockBits, 6)),
  laitela: unlock("Lai'tela", p => bits(p.reality?.imaginaryUpgradeBits, 15)),
  pelle: unlock('Pelle', p => bits(p.reality?.imaginaryUpgradeBits, 25)),
};

const LETTERS = { P: 'power', I: 'infinity', R: 'replication', T: 'time', D: 'dilation',
  E: 'effarig', Y: 'reality', C: 'cursed' };
const LEVEL = ['replicationglyphlevel', 'replicationspeed', 'replicationdtgain'];
const RA_EFFARIG = ['effarigachievement', 'effarigblackhole', 'effarigforgotten', 'effarigantimatter'];

// code is the guide's shorthand, one letter per glyph; prefer lists effect ids of any type.
function build(id, name, code, unlockKey, prefer = [], note = '') {
  const types = [...code].map(c => LETTERS[c]);
  const slots = [...new Set(types)].map(type => ({
    type, count: types.filter(t => t === type).length, required: [],
    preferred: prefer.filter(e => e.startsWith(type === 'time' ? 'time' : type)),
  }));
  return { id, name, slots, enabled: true, status: 'unchecked', url: BUBBA, unlock: unlockKey,
    note: `Guide setup ${code}. ${note}`.trim() };
}

export const BUILTIN_SETS = [
  build('rm', 'Reality Machines', 'PPIIR', null, ['infinityinfmult', 'replicationspeed', 'replicationdtgain']),
  build('glyph-level', 'Glyph level farming', 'RRRRD', null, LEVEL),
  build('effortless', 'Reality upgrade: Effortless Existence', 'PPIIR', null, [], 'RRTDD also works.'),
  build('row5', 'Reality upgrades: Cosmic Conglomerate, Temporal Transcendence', 'RRTDD', null,
    ['replicationspeed', 'dilationDT', 'timespeed', 'timeetermult']),
  build('royal-flush', 'Achievement: Royal Flush', 'PIRTD', null),
  build('teresa', "Teresa's Reality", 'RRRTT', 'teresa', ['replicationdtgain', 'timeEP'],
    'TT generation does not work there.'),
  build('shards', 'Relic shard farming (variety)', 'PIRTD', 'effarig'),
  build('effarig-infinity', "Effarig's Infinity", 'PPPPP', 'effarig', ['powermult']),
  build('effarig-eternity', "Effarig's Eternity", 'PIRRD', 'effarig',
    ['powermult', 'infinityinfmult', 'infinityIP', 'replicationpow', 'dilationTTgen'], 'IIRRD also works.'),
  build('effarig-reality', "Effarig's Reality", 'PIRTD', 'effarig'),
  build('charge-early', 'Black Hole charging', 'TTTTT', 'nameless', ['timespeed']),
  build('nameless', "The Nameless Ones' Reality", 'EPPTT', 'nameless',
    ['effarigblackhole', 'effarigforgotten', 'effarigantimatter', 'timeEP'],
    'Without a suitable Effarig glyph, use another Time glyph.'),
  build('rm-effarig', 'Reality Machines and Teresa, with Effarig', 'EPRRT', 'nameless',
    ['effarigrm', 'replicationspeed', 'timespeed'], 'Also used for V with inverted Black Holes. ERRRT also works.'),
  build('glyph-level-effarig', 'Glyph level and sacrifice farming, with Effarig', 'ERRRR', 'nameless', LEVEL,
    'Also used for the V challenge Shutter Glyph and alchemy.'),
  build('shards-effarig', 'Relic shard farming, with Effarig', 'EPIRT', 'nameless', ['effarigrm']),
  build('charge', 'Black Hole charging, with Effarig', 'ETTTT', 'nameless', ['effarigblackhole', 'timespeed'],
    'Also used for the V challenge Young Boy.'),
  build('v-unlock', 'Unlock V', 'RRTTD', 'nameless'),
  build('v-antistellar', 'V challenge: AntiStellar', 'ERDDD', 'v'),
  build('v-se7en', 'V challenge: Se7en Deadly Matters', 'EPPPP', 'v'),
  build('v-matterception', 'V challenge: Matterception', 'EPDDD', 'v'),
  build('v-sunshine', 'V challenge: Eternal Sunshine', 'ERRTT', 'v'),
  build('v-requiem', 'V challenge: Requiem for a Glyph', 'CCCCC', 'ra', [], 'Cursed glyphs.'),
  build('ra', "Ra's Reality", 'EPIRT', 'ra', RA_EFFARIG),
  build('laitela', "Lai'tela's Reality, first destabilizations", 'YEDDD', 'laitela'),
  build('im-termination', 'Imaginary upgrade: Total Termination', 'CCCCD', 'laitela'),
  build('im-planar', 'Imaginary upgrade: Planar Purification', 'CYER', 'laitela'),
  build('im-annulment', 'Imaginary upgrade: Absolute Annulment', 'EPIII', 'laitela'),
  build('im-obliteration', 'Imaginary upgrade: Omnipresent Obliteration', 'D', 'laitela'),
  build('pelle', 'Pelle, first glyph slot', 'P', 'pelle', [],
    'The guide gives no setup for the rest of Pelle.'),
];
