import { fonts } from '@hirasa/shared';
import { useApp } from './app-state';

/** Picks fonts for the current language: Questrial + Space Mono, or Noto Sans Arabic for Arabic-script languages. */
export function useFonts() {
  const { rtl } = useApp();
  return {
    body: rtl ? fonts.arabic : fonts.body,
    strong: rtl ? fonts.arabicBold : fonts.body,
    label: rtl ? fonts.arabic : fonts.label,
    /** Latin-only labels get the template's wide uppercase tracking; Arabic script must not be letter-spaced. */
    labelTracking: rtl ? 0 : 1.6,
    upper: !rtl,
  };
}
