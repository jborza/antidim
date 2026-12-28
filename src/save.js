const PREFIX = 'AntimatterDimensionsSavefileFormatAAB';
const SUFFIX = 'EndOfSavefile';

export class SaveError extends Error {}

export async function decodeSave(text) {
  const t = String(text).replace(/\s/g, '');
  if (!t.startsWith(PREFIX) || !t.endsWith(SUFFIX)) {
    throw new SaveError('This is not a complete Antimatter Dimensions save export.');
  }
  try {
    const b64 = t.slice(PREFIX.length, -SUFFIX.length)
      .replace(/0b/g, '+').replace(/0c/g, '/').replace(/0a/g, '0');
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
    const player = JSON.parse(await new Response(stream).text());
    if (typeof player !== 'object' || player === null) throw new Error('not an object');
    return player;
  } catch {
    throw new SaveError('The save is damaged and could not be decoded.');
  }
}

const bit = (bits, n) => ((bits ?? 0) & (1 << n)) !== 0;
const list = a => (Array.isArray(a) ? a.filter(Boolean) : []);

export function readState(player) {
  const glyphs = player?.reality?.glyphs ?? {};
  const ra = player?.celestials?.ra?.unlockBits;
  return {
    inventory: list(glyphs.inventory),
    equipped: list(glyphs.active),
    presets: list(glyphs.sets).filter(s => list(s.glyphs).length)
      .map(s => ({ name: String(s.name ?? ''), glyphs: list(s.glyphs) })),
    protectedRows: glyphs.protectedRows ?? 0,
    sac: glyphs.sac ?? {},
    flags: {
      sacrificeUnlocked: bit(player?.reality?.upgradeBits, 19),
      alchemyUnlocked: bit(ra, 8),
      alteredUnlocked: bit(ra, 3),
      effarigUnlocked: bit(player?.celestials?.effarig?.unlockBits, 6),
    },
    player,
  };
}
