import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';
import { resources, pickLanguage, DEFAULT_LANGUAGE } from '@hirasa/shared';

export function deviceLanguage() {
  return pickLanguage(getLocales().map((l) => l.languageCode));
}

i18n.use(initReactI18next).init({
  resources,
  lng: deviceLanguage(),
  fallbackLng: DEFAULT_LANGUAGE, // untranslated languages fall back to English
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
