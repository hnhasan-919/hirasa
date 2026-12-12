/**
 * Hirasa theme tokens. Soft, calm, never alarming.
 * Every text/background pair used in the apps is checked for WCAG AA in theme.test.ts.
 */
export const colors = {
  background: '#FAF7F2', // warm cream
  surface: '#FFFFFF',
  border: '#E9E2D6',
  primary: '#4F7562', // deep sage
  onPrimary: '#FFFFFF',
  primaryLight: '#DCE8DF',
  accent: '#8FAFC4', // dusty blue (decorative only)
  accentLight: '#E3EDF3',
  sand: '#E9DFCF',
  text: '#2F3A35',
  textSecondary: '#5C6B63',
  help: '#A85A43', // muted clay — "Help now"
  onHelp: '#FFFFFF',
  helpLight: '#F3E4DE',
  success: '#6E9B7B', // icons/fills only
  successText: '#3F6B4C',
  caution: '#C9A66B', // icons/fills only
  cautionText: '#7A5A1F',
} as const;

export type ColorToken = keyof typeof colors;

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const type = { body: 17, small: 15, title: 26, heading: 20, button: 18 } as const;
/** Minimum tap target, in points. */
export const minTap = 48;

/** Pairs that must pass WCAG AA (4.5:1) for normal text. */
export const textPairs: Array<[ColorToken, ColorToken]> = [
  ['text', 'background'],
  ['text', 'surface'],
  ['textSecondary', 'background'],
  ['textSecondary', 'surface'],
  ['onPrimary', 'primary'],
  ['onHelp', 'help'],
  ['text', 'primaryLight'],
  ['text', 'helpLight'],
  ['text', 'accentLight'],
  ['text', 'sand'],
  ['successText', 'surface'],
  ['cautionText', 'surface'],
  ['primary', 'surface'],
  ['primary', 'background'],
  ['help', 'surface'],
];

function channel(c: number) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function contrastRatio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
