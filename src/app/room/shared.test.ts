import { describe, expect, it } from 'vitest';
import { hintFromLocation, joinUrlFrom } from './shared';

describe('joinUrlFrom', () => {
  it('uses an absolute base as is (GitHub Pages)', () => {
    expect(joinUrlFrom('/kiraathane/', 'https://user.github.io/kiraathane/#/m/ABCD', 'WXYZ')).toBe(
      'https://user.github.io/kiraathane/#/m/WXYZ',
    );
  });

  it('resolves a relative base against the page address (mounted under another site)', () => {
    expect(joinUrlFrom('./', 'https://org.github.io/hub/apps/gamehub/#/m/ABCD', 'WXYZ')).toBe(
      'https://org.github.io/hub/apps/gamehub/#/m/WXYZ',
    );
  });

  it('ignores the query and hash of the page address', () => {
    expect(joinUrlFrom('./', 'http://localhost:4100/apps/gamehub/?x=1#/', 'WXYZ')).toBe(
      'http://localhost:4100/apps/gamehub/#/m/WXYZ',
    );
  });

  it('carries the host key hint, also on the TV link', () => {
    const base = 'https://user.github.io/kiraathane/';
    expect(joinUrlFrom('/kiraathane/', base, 'WXYZ', 'AbCdEfGh_-123456')).toBe(`${base}#/m/WXYZ?k=AbCdEfGh_-123456`);
    expect(joinUrlFrom('/kiraathane/', base, 'WXYZ', 'AbCdEfGh_-123456', '/tv')).toBe(`${base}#/m/WXYZ/tv?k=AbCdEfGh_-123456`);
  });
});

describe('hintFromLocation', () => {
  it('reads a well-formed hint and ignores anything else', () => {
    expect(hintFromLocation('#/m/WXYZ?k=AbCdEfGh_-123456')).toBe('AbCdEfGh_-123456');
    expect(hintFromLocation('#/m/WXYZ')).toBeUndefined();
    expect(hintFromLocation('#/m/WXYZ?k=short')).toBeUndefined();
    expect(hintFromLocation('#/m/WXYZ?k=<script>alert(1)</s')).toBeUndefined();
  });
});
