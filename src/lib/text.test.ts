import { describe, expect, it } from 'vitest';
import { cleanLine, matchesAnswer, normalizeTr } from './text';

describe('normalizeTr', () => {
  it('treats dotted/dotless i variants as equal', () => {
    const forms = ['İstanbul', 'istanbul', 'Istanbul', 'ISTANBUL', 'İSTANBUL', 'ıstanbul'];
    for (const f of forms) expect(normalizeTr(f)).toBe('istanbul');
  });

  it('folds Turkish letters and strips spaces and punctuation', () => {
    expect(normalizeTr('  Çay-Bardağı! ')).toBe('caybardagi');
    expect(normalizeTr('Şeker, Öğle & Üzüm')).toBe('sekerogleuzum');
    expect(normalizeTr('kâğıt')).toBe('kagit');
    expect(normalizeTr('Node.js')).toBe('nodejs');
  });

  it('keeps digits', () => {
    expect(normalizeTr('HTTP 2')).toBe('http2');
  });
});

describe('matchesAnswer', () => {
  it('accepts any listed answer after normalization', () => {
    expect(matchesAnswer('kubernetes', ['Kubernetes', 'k8s'])).toBe(true);
    expect(matchesAnswer('K8S', ['Kubernetes', 'k8s'])).toBe(true);
    expect(matchesAnswer('docker', ['Kubernetes', 'k8s'])).toBe(false);
  });

  it('never matches an empty guess', () => {
    expect(matchesAnswer('  ?! ', ['', 'x'])).toBe(false);
  });
});

describe('cleanLine', () => {
  it('collapses whitespace and limits length', () => {
    expect(cleanLine('  Ali   Veli  ', 20)).toBe('Ali Veli');
    expect(cleanLine('abcdefgh', 3)).toBe('abc');
  });
});
