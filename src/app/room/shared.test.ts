import { describe, expect, it } from 'vitest';
import { joinUrlFrom } from './shared';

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
});
