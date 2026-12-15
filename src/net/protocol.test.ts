import { describe, expect, it } from 'vitest';
import { parseEnvelope } from './protocol';

describe('parseEnvelope', () => {
  it('accepts well-formed envelopes', () => {
    expect(
      parseEnvelope({ t: 'hello', from: 'p1', name: 'Ali', color: '#fff', pubKey: { kty: 'EC' }, role: 'player' }),
    ).not.toBeNull();
    expect(parseEnvelope({ t: 'action', from: 'p1', seq: 1, action: { k: 'cay' } })).not.toBeNull();
    expect(parseEnvelope({ t: 'action', from: 'p1', seq: 2, enc: { iv: 'a', data: 'b' } })).not.toBeNull();
    expect(parseEnvelope({ t: 'snapshot', from: 'h', body: '{"rev":3}', sig: 'c2ln' })).not.toBeNull();
    expect(parseEnvelope({ t: 'private', from: 'h', to: 'p1', rev: 3, iv: 'a', data: 'b' })).not.toBeNull();
    expect(
      parseEnvelope({ t: 'stroke', from: 'p1', points: [1, 2, 3, 4], meta: { color: '#000', size: 4, id: 's1' } }),
    ).not.toBeNull();
  });

  it('drops malformed or unknown messages', () => {
    const bad: unknown[] = [
      null,
      'hello',
      42,
      [],
      {},
      { t: 'hello', from: 'p1' },
      { t: 'hello', from: 'p1', name: 'A', color: 'c', pubKey: {}, role: 'admin' },
      { t: 'action', from: 'p1', seq: 'one' },
      { t: 'action', from: 'p1', seq: 1, enc: { iv: 1 } },
      { t: 'snapshot', from: 'h', rev: 1, hostNow: 1, public: {} },
      { t: 'snapshot', from: 'h', body: '{}' },
      { t: 'snapshot', from: 'h', body: 1, sig: 'x' },
      { t: 'private', from: 'h', rev: 1, iv: 'a', data: 'b' },
      { t: 'stroke', from: 'p', points: ['x'], meta: { color: '#000', size: 1, id: 's' } },
      { t: 'nope', from: 'p1' },
      { t: 'action', from: '', seq: 1 },
    ];
    for (const raw of bad) expect(parseEnvelope(raw)).toBeNull();
  });

  it('strips unknown fields', () => {
    const parsed = parseEnvelope({ t: 'action', from: 'p1', seq: 1, action: 1, extra: 'x' });
    expect(parsed).toEqual({ t: 'action', from: 'p1', seq: 1, action: 1 });
  });
});
