import { useTranslation } from 'react-i18next';
import { LANGUAGES } from '@hirasa/shared';
import { useApp } from '@/lib/app-state';
import { ChoiceCard } from './ui';

/** Every language Hirasa offers, in its own name. Ones not translated yet say so. */
export function LanguagePicker() {
  const { t } = useTranslation();
  const app = useApp();
  return (
    <>
      {LANGUAGES.map((l) => (
        <ChoiceCard
          key={l.code}
          testID={`lang-${l.code}`}
          label={l.status === 'missing' ? t('settings.englishForNow', { name: l.nativeName }) : l.nativeName}
          icon="language-outline"
          selected={app.language === l.code}
          onPress={() => app.setLanguage(l.code)}
        />
      ))}
    </>
  );
}
