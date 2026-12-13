import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  DEMO_CONTACTS,
  DEMO_MOSQUE,
  isRTL,
  newId,
  type Contact,
  type Incident,
  type IncidentStatus,
  type LanguageCode,
  type Mosque,
  type MosqueInput,
  type Role,
} from '@hirasa/shared';
import { api, type Auth, type Fail } from './api';
import i18n, { deviceLanguage } from './i18n';
import { loadJSON, saveJSON } from './storage';
import { syncIncidents, type LocalIncident } from './sync';

type Settings = { role: Role; practice: boolean; language: LanguageCode };

/** Everything the phone keeps, so the app works with no connection. */
type Data = {
  /** null = still using the sample masjid. */
  mosque: Mosque | null;
  contacts: Contact[] | null;
  /** teamCode: volunteers type this to join. adminKey: only on the admin's phone. */
  team: { code: string; adminKey?: string } | null;
  incidents: LocalIncident[];
  /** The incident log from the server (admin only), kept for offline viewing. */
  remoteIncidents: Incident[];
  post: string | null;
  checklist: { date: string; done: string[] };
};

const EMPTY: Data = { mosque: null, contacts: null, team: null, incidents: [], remoteIncidents: [], post: null, checklist: { date: '', done: [] } };

export type SyncState = 'idle' | 'syncing' | 'synced' | Fail;
export type SetupResult = { saved: true; shared: 'yes' | Fail };

type AppState = Settings & {
  ready: boolean;
  rtl: boolean;
  mosque: Mosque;
  usingSample: boolean;
  contacts: Contact[];
  team: Data['team'];
  isTeamAdmin: boolean;
  /** Your own records plus the team log, newest first, one entry per id. */
  incidents: LocalIncident[];
  unsentCount: number;
  syncState: SyncState;
  post: string | null;
  checklistDone: string[];
  setRole(r: Role): void;
  setPractice(p: boolean): void;
  setLanguage(l: LanguageCode): void;
  addIncident(i: Omit<Incident, 'id' | 'createdAt' | 'mosqueId' | 'status' | 'source'> & Partial<Pick<Incident, 'source'>>): LocalIncident;
  saveSetup(m: MosqueInput): Promise<SetupResult>;
  saveContact(c: Contact): Promise<void>;
  removeContact(id: string): Promise<void>;
  joinTeam(code: string): Promise<'ok' | Fail>;
  leaveTeam(): void;
  /** Admin only: erases the masjid and its reports from the server, then from this phone. */
  deleteMasjid(): Promise<'ok' | Fail>;
  syncNow(): Promise<void>;
  refreshIncidents(): Promise<void>;
  setIncidentStatus(id: string, status: IncidentStatus): Promise<void>;
  setPost(p: string | null): void;
  toggleChecklist(item: string): void;
};

const Ctx = createContext<AppState | null>(null);
const SETTINGS_KEY = 'hirasa.settings.v1';
const DATA_KEY = 'hirasa.data.v1';
const today = () => new Date().toISOString().slice(0, 10);

export function AppStateProvider({ children }: { children: ReactNode }) {
  // Practice mode is ON by default: a new install can never dial 911 by accident while exploring.
  const [settings, setSettings] = useState<Settings>({ role: 'admin', practice: true, language: deviceLanguage() });
  const [data, setData] = useState<Data>(EMPTY);
  const [ready, setReady] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>('idle');
  // Always the latest data; every change goes through updateData (or the first load), which keeps this in step.
  const dataRef = useRef(data);
  const syncing = useRef(false);

  useEffect(() => {
    Promise.all([loadJSON<Settings>(SETTINGS_KEY, settings), loadJSON<Data>(DATA_KEY, EMPTY)]).then(([s, d]) => {
      setSettings(s);
      setData(d);
      dataRef.current = d;
      i18n.changeLanguage(s.language);
      setReady(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateSettings = (patch: Partial<Settings>) =>
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveJSON(SETTINGS_KEY, next);
      return next;
    });

  /** Saves to the phone first, always. The server is a bonus. */
  const updateData = useCallback((fn: (d: Data) => Data) => {
    const next = fn(dataRef.current);
    dataRef.current = next;
    setData(next);
    saveJSON(DATA_KEY, next);
    return next;
  }, []);

  const auth = (d: Data): Auth | null => (d.team ? { teamCode: d.team.code, adminKey: d.team.adminKey } : null);

  const syncNow = useCallback(async () => {
    if (syncing.current) return;
    const d = dataRef.current;
    const a = auth(d);
    if (!a) return;
    syncing.current = true;
    setSyncState('syncing');
    try {
      const { sent, stopped } = await syncIncidents(d.incidents, a, api.uploadIncident);
      if (sent.length) updateData((cur) => ({ ...cur, incidents: cur.incidents.map((i) => (sent.includes(i.id) ? { ...i, synced: true } : i)) }));
      setSyncState(stopped ?? 'synced');
    } finally {
      syncing.current = false;
    }
  }, [updateData]);

  const refreshIncidents = useCallback(async () => {
    await syncNow();
    const d = dataRef.current;
    if (!d.team?.adminKey) return;
    const r = await api.listIncidents({ adminKey: d.team.adminKey });
    if (r.ok) updateData((cur) => ({ ...cur, remoteIncidents: r.data }));
    else setSyncState(r.reason);
  }, [syncNow, updateData]);

  // Send anything left over from last time (e.g. a report saved with no signal).
  useEffect(() => {
    if (ready) refreshIncidents();
  }, [ready, refreshIncidents]);

  const pushMosque = useCallback(async (d: Data): Promise<'yes' | Fail> => {
    if (!d.mosque) return 'invalid';
    const { id: _id, sample: _s, ...input } = d.mosque;
    const contacts = d.contacts ?? [];
    if (d.team?.adminKey) {
      const r = await api.updateMosque({ adminKey: d.team.adminKey }, input, contacts);
      return r.ok ? 'yes' : r.reason;
    }
    const r = await api.registerMosque(input, contacts);
    if (!r.ok) return r.reason;
    updateData((cur) => ({ ...cur, mosque: { ...cur.mosque!, id: r.data.mosque.id }, team: { code: r.data.teamCode, adminKey: r.data.adminKey } }));
    return 'yes';
  }, [updateData]);

  const value = useMemo<AppState>(() => {
    const mosque = data.mosque ?? DEMO_MOSQUE;
    // Merge: the server's copy wins for status; this phone's unsent and practice records are added.
    const byId = new Map<string, LocalIncident>();
    for (const i of data.remoteIncidents) byId.set(i.id, { ...i, synced: true });
    for (const i of data.incidents) if (!byId.has(i.id)) byId.set(i.id, i);
    const incidents = [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const checklistDone = data.checklist.date === today() ? data.checklist.done : [];

    return {
      ...settings,
      ready,
      rtl: isRTL(settings.language),
      mosque,
      usingSample: !data.mosque,
      contacts: data.contacts ?? (data.mosque ? [] : DEMO_CONTACTS),
      team: data.team,
      isTeamAdmin: !!data.team?.adminKey,
      incidents,
      unsentCount: data.incidents.filter((i) => !i.practice && !i.synced).length,
      syncState,
      post: data.post,
      checklistDone,
      setRole: (role) => updateSettings({ role }),
      setPractice: (practice) => updateSettings({ practice }),
      setLanguage: (language) => {
        i18n.changeLanguage(language);
        updateSettings({ language });
      },
      addIncident: (i) => {
        const incident: LocalIncident = {
          source: 'help',
          ...i,
          id: newId('inc'),
          mosqueId: mosque.id,
          status: 'open',
          createdAt: new Date().toISOString(),
          // Records about the sample masjid are demo data and never go to the server.
          practice: i.practice || !data.mosque,
        };
        updateData((d) => ({ ...d, incidents: [incident, ...d.incidents] }));
        if (!incident.practice) syncNow();
        return incident;
      },
      saveSetup: async (input) => {
        const d = updateData((cur) => ({
          ...cur,
          mosque: { ...input, id: cur.mosque?.id ?? newId('m'), sample: false },
          // First setup starts with an empty contact list: Hirasa never invents phone numbers.
          contacts: cur.contacts ?? [],
        }));
        return { saved: true, shared: await pushMosque(d) };
      },
      saveContact: async (c) => {
        const d = updateData((cur) => {
          const list = cur.contacts ?? [];
          const exists = list.some((x) => x.id === c.id);
          return { ...cur, contacts: exists ? list.map((x) => (x.id === c.id ? c : x)) : [...list, c] };
        });
        if (d.team?.adminKey) await pushMosque(d);
      },
      removeContact: async (id) => {
        const d = updateData((cur) => ({ ...cur, contacts: (cur.contacts ?? []).filter((x) => x.id !== id) }));
        if (d.team?.adminKey) await pushMosque(d);
      },
      joinTeam: async (code) => {
        const r = await api.joinTeam(code);
        if (!r.ok) return r.reason;
        updateData((cur) => ({ ...cur, mosque: r.data.mosque, contacts: r.data.contacts, team: { code } }));
        return 'ok';
      },
      leaveTeam: () => updateData((cur) => ({ ...EMPTY, checklist: cur.checklist })),
      deleteMasjid: async () => {
        const key = dataRef.current.team?.adminKey;
        if (key) {
          const r = await api.deleteMosque({ adminKey: key });
          // denied = the server no longer knows this key (already deleted); notSetUp = nothing was ever stored there.
          if (!r.ok && r.reason !== 'denied' && r.reason !== 'notSetUp') return r.reason;
        }
        updateData(() => EMPTY);
        return 'ok';
      },
      syncNow,
      refreshIncidents,
      setIncidentStatus: async (id, status) => {
        updateData((cur) => ({
          ...cur,
          incidents: cur.incidents.map((i) => (i.id === id ? { ...i, status } : i)),
          remoteIncidents: cur.remoteIncidents.map((i) => (i.id === id ? { ...i, status } : i)),
        }));
        const key = dataRef.current.team?.adminKey;
        const isRemote = dataRef.current.remoteIncidents.some((i) => i.id === id);
        if (key && isRemote) {
          const r = await api.setIncidentStatus({ adminKey: key }, id, status);
          if (!r.ok) setSyncState(r.reason);
        }
      },
      setPost: (post) => updateData((d) => ({ ...d, post })),
      toggleChecklist: (item) =>
        updateData((d) => {
          const done = d.checklist.date === today() ? d.checklist.done : [];
          return { ...d, checklist: { date: today(), done: done.includes(item) ? done.filter((x) => x !== item) : [...done, item] } };
        }),
    };
  }, [settings, ready, data, syncState, updateData, syncNow, refreshIncidents, pushMosque]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppStateProvider');
  return v;
}
