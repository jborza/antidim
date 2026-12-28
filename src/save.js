// Web export is zlib; the mobile (Apple) app export is gzip with its own header. Seen on a real save.
const FORMATS = [
  ['AntimatterDimensionsSavefileFormatAAB', 'deflate'],
  ['AntimatterDimensionsAppleSaveFormatAAA', 'gzip'],
];
const SUFFIX = 'EndOfSavefile';

export class SaveError extends Error {}

export async function decodeSave(text) {
  const t = String(text).replace(/\s/g, '');
  if (!t) throw new SaveError('Paste your save into the box first, or open a file.');
  const [prefix, compression] = FORMATS.find(([p]) => t.startsWith(p)) ?? [];
  if (!prefix || !t.endsWith(SUFFIX)) {
    throw new SaveError('This is not a complete Antimatter Dimensions save export.');
  }
  try {
    const b64 = t.slice(prefix.length, -SUFFIX.length)
      .replace(/0b/g, '+').replace(/0c/g, '/').replace(/0a/g, '0');
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(compression));
    const player = JSON.parse(await new Response(stream).text());
    if (typeof player !== 'object' || player === null) throw new Error('not an object');
    return player;
  } catch {
    throw new SaveError('The save is damaged and could not be decoded.');
  }
}

const bit = (bits, n) => ((bits ?? 0) & (1 << n)) !== 0;
const list = a => (Array.isArray(a) ? a.filter(Boolean) : []);

// The mobile app stores rarity instead of strength, and the companion's two effects at bits 36 and 37.
function normalize(g) {
  const glyph = { ...g };
  if (glyph.strength === undefined && glyph.rarity !== undefined) glyph.strength = glyph.rarity / 40 + 1;
  const high = glyph.effects / 2 ** 36;
  if (glyph.type === 'companion' && Number.isInteger(high) && high > 0 && high < 4) glyph.effects = high << 8;
  return glyph;
}

export function readState(player) {
  const mobile = !player?.achievementBits && Array.isArray(player?.achievements);
  const sac = player?.reality?.glyphs?.sac ?? {};
  // Mobile numbers the one-time Reality Upgrades from 0, so upgrade 19 is bit 13 there.
  const sacrificeUnlocked = mobile
    ? bit(player.reality?.upgradeBits, 13) || Object.values(sac).some(v => v > 0)
    : bit(player?.reality?.upgradeBits, 19);
  const glyphs = player?.reality?.glyphs ?? {};
  const ra = player?.celestials?.ra?.unlockBits;
  return {
    mobile,
    inventory: list(glyphs.inventory).map(normalize),
    equipped: list(glyphs.active).map(normalize),
    presets: list(glyphs.sets).filter(s => list(s.glyphs).length)
      .map(s => ({ name: String(s.name ?? ''), glyphs: list(s.glyphs).map(normalize) })),
    protectedRows: glyphs.protectedRows ?? 0,
    sac,
    flags: {
      sacrificeUnlocked,
      alchemyUnlocked: bit(ra, 8),
      alteredUnlocked: bit(ra, 3),
      effarigUnlocked: bit(player?.celestials?.effarig?.unlockBits, 6),
    },
    player,
  };
}
