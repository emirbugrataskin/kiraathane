import { describe, expect, it } from 'vitest';
import { escapeSvgText, misspell, tableDrink } from './drinkCore';

describe('tableDrink', () => {
  it('is çay for an empty table and for players who never said', () => {
    expect(tableDrink([], undefined)).toBe('cay');
    expect(tableDrink(['a', 'b'], {})).toBe('cay');
  });
  it('follows the majority, a tie going to the menu order', () => {
    expect(tableDrink(['a', 'b', 'c'], { a: 'kahve', b: 'kahve' })).toBe('kahve');
    expect(tableDrink(['a', 'b'], { a: 'kahve', b: 'filtre' })).toBe('kahve');
    expect(tableDrink(['a', 'b', 'c', 'd'], { a: 'filtre', b: 'filtre', c: 'kahve' })).toBe('filtre');
  });
  it('only counts the players at the table', () => {
    expect(tableDrink(['a'], { a: 'cay', gone: 'filtre', gone2: 'filtre' })).toBe('cay');
  });
});

describe('misspell', () => {
  it('changes one vowel, the way baristas write names on cups', () => {
    expect(misspell('Kerem')).toBe('Kerim');
    expect(misspell('Emir')).toBe('Emer');
    expect(misspell('Ayşe')).toBe('Ayşi');
    expect(misspell('Ozan')).toBe('Ozen');
  });
  it('keeps capitals and never returns the name unchanged', () => {
    expect(misspell('Ali')).not.toBe('Ali');
    expect(misspell('Ü')).toBe('Ö');
    expect(misspell('Ft')).toBe('Fth');
  });
});

describe('escapeSvgText', () => {
  it('keeps names from breaking the drawing', () => {
    expect(escapeSvgText('<b>"Can" & Ece')).toBe('&lt;b&gt;&quot;Can&quot; &amp; Ece');
  });
});
