import { describe, expect, it } from 'vitest';
import { colors, contrastRatio, textPairs } from './theme';

describe('theme contrast (WCAG AA, 4.5:1)', () => {
  it.each(textPairs)('%s on %s', (fg, bg) => {
    expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(4.5);
  });
});
