import { describe, expect, it } from 'vitest';
import { diz, esitle, oku, tasi } from './istaka';
import { okeyOf, tasOf } from './tas';

describe('ıstaka', () => {
  it('keeps the arrangement when tiles come and go', () => {
    expect(esitle([5, null, 7, 8], [5, 8, 9], 4)).toEqual([5, null, 9, 8]);
    expect(esitle([], [1, 2], 4)).toEqual([null, null, 2, 1]);
  });

  it('moves a tile into a gap, or in between others', () => {
    expect(tasi([1, 2, 3, null, null], 5, 1, 4)).toEqual([null, 2, 3, null, 1]);
    expect(tasi([1, 2, 3, null, null], 5, 3, 0)).toEqual([3, 1, 2, null, null]);
    expect(tasi([1, null, 2, 3, 4, 5], 3, 5, 0)).toEqual([5, 1, 2, 3, 4, null]);
    expect(tasi([1, 2, 3, 4], 2, 1, 3)).toEqual([4, 2, 3, 1]);
  });

  it('lays groups out without breaking them over a row', () => {
    expect(diz([[1, 2, 3], [4, 5, 6]], [7], 5, 10)).toEqual([1, 2, 3, null, null, 4, 5, 6, null, 7]);
    const tight = diz([[1, 2, 3], [4, 5, 6]], [7, 8, 9, 10], 5, 10);
    expect([...tight].sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('reads what lies side by side, but not around the corner', () => {
    const okey = okeyOf(tasOf(0, 8));
    const how = { cift: false, donus: false, points: true };
    const face = (p: number) => tasOf(1, p);
    expect(oku([4, 5, 6, null, 9], 5, face, okey, how).map((g) => g.yerler)).toEqual([[4, 5, 6]]);
    expect(oku([null, 4, 5, 6, null, null], 3, face, okey, how)).toEqual([]);
    expect(oku([6, 5, 4], 3, face, okey, how)[0]?.yerler).toEqual([4, 5, 6]);
  });
});
