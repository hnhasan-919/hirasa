/**
 * Hirasa theme tokens. Soft, calm, never alarming.
 * Every text/background pair used in the apps is checked for WCAG AA in theme.test.ts.
 */
export const colors = {
  // Palette from the "Gray Minimalist Studio" Canva template: quiet, airy, earthy.
  background: '#EFEFEB', // warm light gray
  surface: '#F7F7F4', // inputs and raised areas, a step lighter than the page
  border: '#D5D2C7', // stone — hairline dividers
  primary: '#26261F', // near-black olive — main buttons, active tab
  onPrimary: '#EFEFEB',
  primaryLight: '#D5D2C7', // stone — selected states
  accent: '#A79B88', // taupe (decorative only)
  accentLight: '#E4E1D8', // pale stone wash
  sand: '#C9C3B4', // linen
  text: '#26261F',
  textSecondary: '#504D47',
  label: '#574F44', // small uppercase monospace labels
  help: '#8B5E3C', // deep warm oak — "Help now" (template oak #BD8E64, deepened for contrast)
  onHelp: '#FFFFFF',
  helpLight: '#E9DED2',
  success: '#7D9273', // icons/fills only
  successText: '#3F5A3A',
  caution: '#C9A66B', // icons/fills only
  cautionText: '#6E5118',
} as const;

export type ColorToken = keyof typeof colors;

export const radius = { sm: 2, md: 4, lg: 6, pill: 999 } as const;
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const type = { body: 17, small: 15, title: 28, heading: 20, button: 17, label: 12 } as const;

/**
 * Font families (Google Fonts, free to embed).
 * - display/body: Questrial — the template's geometric sans
 * - label: Space Mono — the template's small uppercase labels
 * - Arabic-script languages (ar, ur, fa, ps) use Noto Sans Arabic, since Questrial and Space Mono have no Arabic letters.
 */
export const fonts = {
  body: 'Questrial_400Regular',
  label: 'SpaceMono_400Regular',
  arabic: 'NotoSansArabic_400Regular',
  arabicBold: 'NotoSansArabic_600SemiBold',
} as const;
export const webFonts = { body: 'Questrial', label: 'Space Mono', arabic: 'Noto Sans Arabic' } as const;
/** Minimum tap target, in points. */
export const minTap = 48;

/** Pairs that must pass WCAG AA (4.5:1) for normal text. */
export const textPairs: Array<[ColorToken, ColorToken]> = [
  ['text', 'background'],
  ['text', 'surface'],
  ['textSecondary', 'background'],
  ['textSecondary', 'surface'],
  ['label', 'background'],
  ['label', 'surface'],
  ['label', 'primaryLight'],
  ['textSecondary', 'primaryLight'],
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
