import { JsonbArrayTransformer } from '../entities/jsonb-array.transformer';

describe('JsonbArrayTransformer (Phase 33)', () => {
  it('hands arrays and objects to the driver unchanged (no JSON string inside jsonb)', () => {
    const list = ['https://a.example/prot/foto-kegiatan/1.jpg'];
    const items = [{ nama: 'Gasing', fotoAlat: list }];
    expect(JsonbArrayTransformer.to(list)).toBe(list);
    expect(JsonbArrayTransformer.to(items)).toBe(items);
    expect(typeof JsonbArrayTransformer.to(list)).not.toBe('string');
  });

  it('writes null as [] and leaves undefined out', () => {
    expect(JsonbArrayTransformer.to(null)).toEqual([]);
    expect(JsonbArrayTransformer.to(undefined)).toBeUndefined();
  });

  it('reads both shapes: a real array and the older JSON string', () => {
    expect(JsonbArrayTransformer.from(['a'])).toEqual(['a']);
    expect(JsonbArrayTransformer.from('["a"]')).toEqual(['a']);
    expect(
      JsonbArrayTransformer.from('[{"nama":"x","fotoAlat":["b"]}]'),
    ).toEqual([{ nama: 'x', fotoAlat: ['b'] }]);
    expect(JsonbArrayTransformer.from(null)).toBeNull();
  });

  it('never throws on a string that is not JSON', () => {
    expect(JsonbArrayTransformer.from('not json [')).toBe('not json [');
  });
});
