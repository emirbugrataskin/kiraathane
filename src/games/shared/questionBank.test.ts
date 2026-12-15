import { describe, expect, it } from 'vitest';
import { createRng } from '../../lib/rng';
import { createMemoryStore } from '../../lib/storage';
import { questionKey, rankPool, recentQuestions, rememberQuestions, type BankQuestion } from './questionBank';

const q = (question: string, category: BankQuestion['category'], difficulty: BankQuestion['difficulty']): BankQuestion => ({ question, category, difficulty });

describe('question bank', () => {
  it('ranks the chosen category and level first, then the category, then the level', () => {
    const pool = [q('spor kolay', 'spor', 1), q('sanat zor', 'sanat', 3), q('spor zor', 'spor', 3), q('sanat kolay', 'sanat', 1)];
    const ranked = rankPool(pool, { category: 'spor', difficulty: 'hard' }, createRng(5));
    expect(ranked.map((x) => x.question)).toEqual(['spor zor', 'spor kolay', 'sanat zor', 'sanat kolay']);
    expect(rankPool(pool, { category: 'mixed', difficulty: 'mixed' }, createRng(5))).toHaveLength(4);
  });

  it('puts recently asked questions after fresh ones of the same rank', () => {
    const pool = [q('bir', 'tech', 2), q('iki', 'tech', 2), q('üç', 'tech', 2)];
    const recent = new Set(pool.slice(0, 2).map(questionKey));
    for (const seed of [1, 2, 3, 4]) expect(rankPool(pool, { category: 'mixed', difficulty: 'mixed' }, createRng(seed), recent)[0]?.question).toBe('üç');
  });

  it('remembers recent questions per game, newest last, up to a limit', () => {
    const store = createMemoryStore();
    rememberQuestions(store, 'oyun', ['a', 'b'], 3);
    rememberQuestions(store, 'oyun', ['c', 'a'], 3);
    expect([...recentQuestions(store, 'oyun')]).toEqual(['b', 'c', 'a']);
    rememberQuestions(store, 'oyun', ['d'], 3);
    expect([...recentQuestions(store, 'oyun')]).toEqual(['c', 'a', 'd']);
    expect(recentQuestions(store, 'başka').size).toBe(0);
    expect(recentQuestions(null, 'oyun').size).toBe(0);
    store.setItem('kiraathane:recent:oyun', '{bozuk');
    expect(recentQuestions(store, 'oyun').size).toBe(0);
  });

  it('keys questions by their text, ignoring case and Turkish letters', () => {
    expect(questionKey({ question: 'Işık Yılı nedir?' })).toBe(questionKey({ question: 'isik yili nedir?' }));
    expect(questionKey({ question: 'bir' })).not.toBe(questionKey({ question: 'iki' }));
  });
});
