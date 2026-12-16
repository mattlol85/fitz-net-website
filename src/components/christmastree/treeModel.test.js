import { describe, expect, it } from 'vitest';
import {
  availableModes,
  currentEffect,
  effectCommands,
  effectsOf,
  hexToRgb,
  indexStates,
  kelvinToHex,
  previewOf,
  qrMatches,
  rankDevices,
  rgbToHex,
  treeFunctions,
} from './treeModel';

const FUNCTIONS = [
  { functionClass: 'power', functionInstance: 'light-power', type: 'category', values: [{ name: 'on' }, { name: 'off' }] },
  { functionClass: 'brightness', functionInstance: null, type: 'numeric', values: [{ name: 'b', range: { min: 1, max: 100 } }] },
  { functionClass: 'color-mode', functionInstance: null, type: 'category', values: [{ name: 'white' }, { name: 'color' }, { name: 'sequence' }] },
  { functionClass: 'color-rgb', functionInstance: null, type: 'object', values: [] },
  { functionClass: 'color-sequence', functionInstance: 'preset', type: 'category', values: [{ name: 'custom' }, { name: 'rainbow' }, { name: 'candy-cane' }] },
  { functionClass: 'color-sequence', functionInstance: 'custom', type: 'category', values: [{ name: 'red-green-chase' }] },
  { functionClass: 'speed', functionInstance: 'color-sequence', type: 'numeric', values: [{ name: 's', range: { min: 1, max: 10 } }] },
];

const states = (pairs) =>
  indexStates(pairs.map(([functionClass, functionInstance, value]) => ({ functionClass, functionInstance, value })));

describe('treeModel', () => {
  it('should find the tree functions and the modes it supports', () => {
    const s = states([['power', 'light-power', 'off']]);
    const fns = treeFunctions(FUNCTIONS, s);
    expect(fns.power.functionInstance).toBe('light-power');
    expect(fns.speed.functionInstance).toBe('color-sequence');
    expect(availableModes(fns)).toEqual(['white', 'color', 'sequence']);
  });

  it('should list preset and custom effects without the group selector', () => {
    expect(effectsOf(FUNCTIONS).map((e) => `${e.group}:${e.name}`)).toEqual([
      'preset:rainbow',
      'preset:candy-cane',
      'custom:red-green-chase',
    ]);
  });

  it('should turn the tree on, switch to effects and select a custom sequence through its group', () => {
    const s = states([['power', 'light-power', 'off'], ['color-mode', null, 'white']]);
    const fns = treeFunctions(FUNCTIONS, s);
    const custom = effectsOf(FUNCTIONS).find((e) => e.group === 'custom');
    expect(effectCommands(fns, s, custom)).toEqual([
      { functionClass: 'power', functionInstance: 'light-power', value: 'on' },
      { functionClass: 'color-mode', functionInstance: null, value: 'sequence' },
      { functionClass: 'color-sequence', functionInstance: 'preset', value: 'custom' },
      { functionClass: 'color-sequence', functionInstance: 'custom', value: 'red-green-chase' },
    ]);
  });

  it('should report the current effect, following a custom group', () => {
    const s = states([['color-sequence', 'preset', 'custom'], ['color-sequence', 'custom', 'red-green-chase']]);
    expect(currentEffect(FUNCTIONS, treeFunctions(FUNCTIONS, s), s)).toEqual({ group: 'custom', name: 'red-green-chase' });
  });

  it('should convert colours both ways and warm white towards orange', () => {
    expect(hexToRgb('#ff8000')).toEqual({ r: 255, g: 128, b: 0 });
    expect(rgbToHex({ r: 255, g: 128, b: 0 })).toBe('#ff8000');
    expect(rgbToHex({ r: 300, g: -4, b: 'x' })).toBe('#ff0000');
    expect(hexToRgb(kelvinToHex(2700)).b).toBeLessThan(hexToRgb(kelvinToHex(6500)).b);
  });

  it('should preview a coloured tree and an animated effect', () => {
    const color = states([['power', 'light-power', 'on'], ['color-mode', null, 'color'], ['color-rgb', null, { 'color-rgb': { r: 0, g: 255, b: 0 } }]]);
    expect(previewOf(FUNCTIONS, treeFunctions(FUNCTIONS, color), color)).toMatchObject({ on: true, colors: ['#00ff00'], animated: false });
    const fx = states([['power', 'light-power', 'on'], ['color-mode', null, 'sequence'], ['color-sequence', 'preset', 'rainbow']]);
    expect(previewOf(FUNCTIONS, treeFunctions(FUNCTIONS, fx), fx)).toMatchObject({ animated: true, rainbow: true });
  });

  it('should match a scanned QR code to the device whatever its case and punctuation', () => {
    const tree = { id: 'meta-1234567', deviceId: 'a1b2c3d4e5f60718', children: ['ffeeddccbbaa'], name: 'Tree' };
    expect(qrMatches(tree, 'HS:A1B2-C3D4-E5F6-0718')).toBe(true);
    expect(qrMatches(tree, 'https://example.com/d?id=FFEEDDCCBBAA')).toBe(true);
    expect(qrMatches(tree, 'c3d4e5')).toBe(true);
    expect(qrMatches(tree, '0718')).toBe(false);
    expect(qrMatches(tree, 'something-else-entirely')).toBe(false);
    expect(qrMatches(tree, '')).toBe(false);
  });

  it('should rank the QR match first, then trees, then by name', () => {
    const devices = [
      { id: 'lock', deviceId: '1111111111', name: 'A lock', model: 'Lock' },
      { id: 'tree', deviceId: '2222222222', name: 'Z tree', model: 'Christmas Tree' },
      { id: 'fan', deviceId: '3333333333', name: 'B fan', model: 'Fan' },
    ];
    expect(rankDevices(devices, '').map((r) => r.device.id)).toEqual(['tree', 'lock', 'fan']);
    expect(rankDevices(devices, '3333333333').map((r) => r.device.id)).toEqual(['fan', 'tree', 'lock']);
  });
});
