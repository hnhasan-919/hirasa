import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEMO_CONTACTS, DEMO_MOSQUE, isRTL, type Contact, type Incident, type LanguageCode, type Mosque, type Role } from '@hirasa/shared';
import i18n, { deviceLanguage } from './i18n';
import { loadJSON, saveJSON } from './storage';

type Settings = { role: Role; practice: boolean; language: LanguageCode };

type AppState = Settings & {
  ready: boolean;
  rtl: boolean;
  mosque: Mosque;
  contacts: Contact[];
  incidents: Incident[];
  setRole(r: Role): void;
  setPractice(p: boolean): void;
  setLanguage(l: LanguageCode): void;
  addIncident(i: Omit<Incident, 'id' | 'createdAt' | 'mosqueId'>): Incident;
};

const Ctx = createContext<AppState | null>(null);
const KEY = 'hirasa.settings.v1';

export function AppStateProvider({ children }: { children: ReactNode }) {
  // Practice mode is ON by default: a new install can never dial 911 by accident while exploring.
  const [settings, setSettings] = useState<Settings>({ role: 'admin', practice: true, language: deviceLanguage() });
  const [ready, setReady] = useState(false);
  const [incidents, setIncidents] = useState<Incident[]>([]);

  useEffect(() => {
    loadJSON<Settings>(KEY, settings).then((s) => {
      setSettings(s);
      i18n.changeLanguage(s.language);
      setReady(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = (patch: Partial<Settings>) =>
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveJSON(KEY, next);
      return next;
    });

  const value = useMemo<AppState>(
    () => ({
      ...settings,
      ready,
      rtl: isRTL(settings.language),
      mosque: DEMO_MOSQUE,
      contacts: DEMO_CONTACTS,
      incidents,
      setRole: (role) => update({ role }),
      setPractice: (practice) => update({ practice }),
      setLanguage: (language) => {
        i18n.changeLanguage(language);
        update({ language });
      },
      addIncident: (i) => {
        const incident: Incident = { ...i, id: `inc-${Date.now()}`, mosqueId: DEMO_MOSQUE.id, createdAt: new Date().toISOString() };
        setIncidents((prev) => [incident, ...prev]);
        return incident;
      },
    }),
    [settings, ready, incidents],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppStateProvider');
  return v;
}
