import { describe, expect, it } from 'vitest';
import { applyKmsStyle } from '../kmsStyle';

describe('applyKmsStyle sentence starts', () => {
  it('capitalises the word after a dash it turns into a full stop', () => {
    expect(applyKmsStyle('Be Uranian creatively — lean into the unconventional.')).toBe(
      'Be Uranian creatively. Lean into the unconventional.',
    );
    expect(applyKmsStyle('Connections can be non-traditional — and may end abruptly.')).toBe(
      'Connections can be non-traditional. May end abruptly.',
    );
  });

  it('capitalises a sentence whose first word was removed', () => {
    expect(applyKmsStyle('Plan the week. Just start on Monday.')).toBe('Plan the week. Start on Monday.');
    expect(applyKmsStyle('Genuinely rest.')).toBe('Rest.');
  });

  it('leaves abbreviations and mid-sentence words alone', () => {
    expect(applyKmsStyle('Pick one arena, e.g. sales, and go all in.')).toBe('Pick one arena, e.g. sales, and go all in.');
    expect(applyKmsStyle('Your 2nd house rules income.')).toBe('Your 2nd house rules income.');
  });
});
