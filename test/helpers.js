import { deflateSync } from 'node:zlib';

export function encodeSave(player) {
  const body = deflateSync(JSON.stringify(player)).toString('base64')
    .replace(/=+$/, '').replace(/0/g, '0a').replace(/\+/g, '0b').replace(/\//g, '0c');
  return `AntimatterDimensionsSavefileFormatAAB${body}EndOfSavefile`;
}

let nextId = 1000;
export const glyph = (over = {}) =>
  ({ id: nextId++, type: 'time', level: 100, strength: 1.5, effects: 1, idx: 0, ...over });

export function makePlayer({ inventory = [], equipped = [], sets = [], protectedRows = 0,
  upgradeBits = 0, raBits = 0, effarigBits = 0 } = {}) {
  return {
    reality: { upgradeBits, glyphs: { inventory, active: equipped, sets, protectedRows, sac: {} } },
    celestials: { ra: { unlockBits: raBits }, effarig: { unlockBits: effarigBits } },
  };
}
