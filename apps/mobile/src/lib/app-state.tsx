import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  buildServices,
  DEMO_CONTACTS,
  DEMO_MEMBERS,
  DEMO_MOSQUE,
  isRTL,
  localYMD,
  newId,
  readyForShifts,
  sampleDays,
  scheduleFor,
  type Cert,
  type Contact,
  type DayTimings,
  type Answer,
  type Assessment,
  type LessonId,
  type QuestionId,
  type Member,
  type MemberRole,
  type ScheduleSettings,
  type Service,
  type Shift,
  type Incident,
  type IncidentPatch,
  type IncidentStatus,
  type LanguageCode,
  type Mosque,
  type MosqueInput,
  type Role,
} from '@hirasa/shared';
import { api, type Auth, type Fail } from './api';
import i18n, { deviceLanguage } from './i18n';
import { loadJSON, saveJSON } from './storage';
import { askForReminders, setReminders } from './reminders';
import { syncIncidents, type LocalIncident } from './sync';
import { demoShifts, myShifts, remindersFor, SAMPLE_ME } from './team';

/** welcomed: the first-launch welcome (language, then who you are) is done. */
type Settings = { role: Role; practice: boolean; language: LanguageCode; welcomed?: boolean };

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
  /** Phase 3. null = defaults (or sample data on the sample masjid). */
  schedule: ScheduleSettings | null;
  /** This week's prayer times, saved so the schedule works offline. key = where + method. */
  days: { key: string; fetchedOn: string; days: DayTimings[] } | null;
  shifts: Shift[] | null;
  /** The people list (admin only). */
  members: Member[] | null;
  /** This volunteer, once they add their name. key = their own secret for claiming shifts. */
  me: { id: string; name: string; key: string } | null;
  lessonsDone: LessonId[];
  lessonsSynced: boolean;
  /** Phase 4 (admin): the security self-assessment. Kept on the admin's phone. */
  assessment: Assessment;
  /** The admin's own email, where incident reports are sent. Only on the admin's phone. */
  adminEmail: string | null;
};

const EMPTY: Data = {
  mosque: null,
  contacts: null,
  team: null,
  incidents: [],
  remoteIncidents: [],
  post: null,
  checklist: { date: '', done: [] },
  schedule: null,
  days: null,
  shifts: null,
  members: null,
  me: null,
  lessonsDone: [],
  lessonsSynced: true,
  assessment: { answers: {} },
  adminEmail: null,
};

export type SyncState = 'idle' | 'syncing' | 'synced' | Fail;
export type SetupResult = { saved: true; shared: 'yes' | Fail };
export type ClaimResult = 'ok' | Fail | 'lessons' | 'noName' | 'noTeam';
export type DaysState = 'loading' | 'ready' | Fail;
export type EmailResult = 'sent' | 'noEmail' | 'emailNotSetUp' | 'noTeam' | Fail;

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
  /** Marks the first-launch welcome as done, with the role the person chose. */
  finishWelcome(r: Role): void;
  addIncident(i: Omit<Incident, 'id' | 'createdAt' | 'mosqueId' | 'status' | 'source'> & Partial<Pick<Incident, 'source'>>): LocalIncident;
  /** adminEmail: undefined keeps the one already saved. */
  saveSetup(m: MosqueInput, adminEmail?: string): Promise<SetupResult>;
  adminEmail: string | null;
  /** Admin: email an incident report PDF (base64) to the admin email. */
  emailIncident(id: string, report: { pdf: string; subject: string; text: string }): Promise<EmailResult>;
  saveContact(c: Contact): Promise<void>;
  /** Adds several contacts at once (setup), sending them to the server in one go. */
  addContacts(list: Contact[]): Promise<'yes' | Fail>;
  /** The admin key, for setup calls that only the admin may make. */
  adminKey: string | null;
  removeContact(id: string): Promise<void>;
  /** Joins with the team code and the volunteer's first name. */
  joinTeam(code: string, name: string): Promise<'ok' | Fail>;
  /** For volunteers who joined before names were asked for. */
  addName(name: string): Promise<'ok' | Fail>;
  schedule: ScheduleSettings;
  services: Service[];
  daysState: DaysState;
  shifts: Shift[];
  members: Member[];
  me: { id: string; name: string } | null;
  /** Who "I" am on the schedule (a stand-in on the sample masjid). */
  myId: string;
  lessonsDone: LessonId[];
  readyForShifts: boolean;
  refreshTeam(): Promise<void>;
  saveSchedule(s: ScheduleSettings): Promise<'yes' | Fail>;
  claimShift(serviceId: string, post: string): Promise<ClaimResult>;
  releaseShift(serviceId: string, post: string): Promise<'ok' | Fail>;
  assignShift(serviceId: string, post: string, memberId: string | null): Promise<'ok' | Fail>;
  completeLesson(id: LessonId): void;
  updateMember(id: string, patch: { role?: MemberRole; certs?: Cert[]; lessons?: LessonId[] }): Promise<'ok' | Fail>;
  /** Admin, after teaching a lesson in person: counts it as done for these volunteers. Returns how many failed. */
  creditLesson(lesson: LessonId, memberIds: string[]): Promise<number>;
  assessment: Assessment;
  setAnswer(q: QuestionId, a: Answer | null): void;
  removeMember(id: string): Promise<'ok' | Fail>;
  leaveTeam(): void;
  /** Admin only: erases the masjid and its reports from the server, then from this phone. */
  deleteMasjid(): Promise<'ok' | Fail>;
  syncNow(): Promise<void>;
  refreshIncidents(): Promise<void>;
  setIncidentStatus(id: string, status: IncidentStatus): Promise<void>;
  /** Admin: edit what happened, where, or the write-up. Saved on the phone first, then sent. */
  updateIncident(id: string, patch: IncidentPatch): Promise<void>;
  setPost(p: string | null): void;
  toggleChecklist(item: string): void;
};

const Ctx = createContext<AppState | null>(null);
const SETTINGS_KEY = 'hirasa.settings.v1';
const DATA_KEY = 'hirasa.data.v1';
const today = () => new Date().toISOString().slice(0, 10);
const auth = (d: Data): Auth | null => (d.team ? { teamCode: d.team.code, adminKey: d.team.adminKey, memberKey: d.me?.key } : null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  // Practice mode is ON by default: a new install can never dial 911 by accident while exploring.
  const [settings, setSettings] = useState<Settings>({ role: 'admin', practice: true, language: deviceLanguage() });
  const [data, setData] = useState<Data>(EMPTY);
  const [ready, setReady] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [daysFail, setDaysFail] = useState<Fail | null>(null);
  const [today_, setToday] = useState(localYMD());
  // Always the latest data; every change goes through updateData (or the first load), which keeps this in step.
  const dataRef = useRef(data);
  const syncing = useRef(false);

  useEffect(() => {
    Promise.all([loadJSON<Settings>(SETTINGS_KEY, settings), loadJSON<Data>(DATA_KEY, EMPTY)]).then(([s, d]) => {
      setSettings(s);
      // Older saves don't have the newer fields.
      const full = { ...EMPTY, ...d };
      setData(full);
      dataRef.current = full;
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

  /** This week's prayer times for the real masjid (by location, or by address). Cached for the day. */
  const refreshDays = useCallback(async () => {
    const d = dataRef.current;
    if (!d.mosque) return;
    const sched = scheduleFor(d.schedule, d.mosque.entrances);
    const where = d.mosque.latitude != null && d.mosque.longitude != null ? { latitude: d.mosque.latitude, longitude: d.mosque.longitude } : { address: d.mosque.address };
    const key = JSON.stringify([where, sched.method]);
    const day = localYMD();
    setToday(day);
    if (d.days?.key === key && d.days.fetchedOn === day) return;
    const r = await api.prayerCalendar(where, sched.method, day, 7);
    if (r.ok) {
      setDaysFail(null);
      updateData((cur) => ({ ...cur, days: { key, fetchedOn: day, days: r.data } }));
    } else setDaysFail(r.reason);
  }, [updateData]);

  /** Reminders for my upcoming shifts (2 hours before). */
  const syncReminders = useCallback((d: Data) => {
    if (!d.me || !d.shifts || !d.mosque) return;
    const sched = scheduleFor(d.schedule, d.mosque.entrances);
    const services = buildServices(d.days?.days ?? [], sched);
    setReminders(remindersFor(myShifts(services, d.shifts, d.me.id), i18n.t));
  }, []);

  /** Pull the latest schedule, shifts and people from the server. Everything is also kept for offline use. */
  const refreshTeam = useCallback(async () => {
    await refreshDays();
    const d = dataRef.current;
    const a = auth(d);
    if (!d.mosque || !d.team || !a) return;
    if (!d.team.adminKey) {
      // Volunteers: the admin may have changed details, contacts or the schedule.
      const t = await api.joinTeam(d.team.code);
      if (t.ok) updateData((cur) => ({ ...cur, mosque: t.data.mosque, contacts: t.data.contacts, schedule: t.data.schedule }));
    }
    if (d.me) {
      // Sends this phone's lessons and gets back the saved list, which also has any lesson the admin
      // credited after teaching it in person.
      const r = await api.updateMember({ memberKey: d.me.key }, d.me.id, { lessons: d.lessonsDone });
      if (r.ok) updateData((cur) => ({ ...cur, lessonsDone: [...new Set([...cur.lessonsDone, ...r.data.lessons])], lessonsSynced: true }));
    }
    const sh = await api.listShifts(a, localYMD());
    if (sh.ok) syncReminders(updateData((cur) => ({ ...cur, shifts: sh.data })));
    if (d.team.adminKey) {
      const m = await api.listMembers({ adminKey: d.team.adminKey });
      if (m.ok) updateData((cur) => ({ ...cur, members: m.data }));
    }
    // A new schedule may change the prayer-time method.
    await refreshDays();
  }, [refreshDays, syncReminders, updateData]);

  // Send anything left over from last time (e.g. a report saved with no signal), and catch up on the schedule.
  useEffect(() => {
    if (!ready) return;
    refreshIncidents();
    refreshTeam();
  }, [ready, refreshIncidents, refreshTeam]);

  const pushMosque = useCallback(async (d: Data): Promise<'yes' | Fail> => {
    if (!d.mosque) return 'invalid';
    const { id: _id, sample: _s, ...input } = d.mosque;
    const contacts = d.contacts ?? [];
    const email = d.adminEmail ?? undefined;
    if (d.team?.adminKey) {
      const r = await api.updateMosque({ adminKey: d.team.adminKey }, input, contacts, email);
      return r.ok ? 'yes' : r.reason;
    }
    const r = await api.registerMosque(input, contacts, email);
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
    const usingSample = !data.mosque;
    const schedule = scheduleFor(data.schedule, mosque.entrances);
    const days = usingSample ? sampleDays(new Date(`${today_}T12:00:00`)) : (data.days?.days ?? []);
    const services = buildServices(days, schedule);
    const shifts = data.shifts ?? (usingSample ? demoShifts(services, schedule.posts) : []);
    const members = data.members ?? (usingSample ? DEMO_MEMBERS : []);
    const myId = data.me?.id ?? SAMPLE_ME;
    const daysState: DaysState = usingSample || data.days ? 'ready' : (daysFail ?? 'loading');
    const local = (d: Data) => !d.mosque; // sample masjid: everything stays on this phone

    const self: AppState = {
      ...settings,
      ready,
      rtl: isRTL(settings.language),
      mosque,
      usingSample,
      contacts: data.contacts ?? (data.mosque ? [] : DEMO_CONTACTS),
      team: data.team,
      isTeamAdmin: !!data.team?.adminKey,
      incidents,
      unsentCount: data.incidents.filter((i) => !i.practice && !i.synced).length,
      syncState,
      post: data.post,
      checklistDone,
      schedule,
      services,
      daysState,
      shifts,
      members,
      me: data.me ? { id: data.me.id, name: data.me.name } : null,
      myId,
      lessonsDone: data.lessonsDone,
      readyForShifts: readyForShifts(data.lessonsDone),
      refreshTeam,
      saveSchedule: async (next) => {
        const d = updateData((cur) => ({ ...cur, schedule: next }));
        if (local(d)) return 'yes';
        if (!d.team?.adminKey) return 'notSetUp';
        const r = await api.saveSchedule({ adminKey: d.team.adminKey }, next);
        refreshDays();
        return r.ok ? 'yes' : r.reason;
      },
      claimShift: async (serviceId, post) => {
        const d = dataRef.current;
        if (!readyForShifts(d.lessonsDone)) return 'lessons';
        const mine: Shift = { serviceId, post, memberId: d.me?.id ?? SAMPLE_ME, memberName: d.me?.name ?? i18n.t('schedule.you') };
        if (local(d)) {
          updateData((cur) => ({ ...cur, shifts: [...shifts.filter((x) => !(x.serviceId === serviceId && (x.post === post || x.memberId === mine.memberId))), mine] }));
          return 'ok';
        }
        if (!d.team) return 'noTeam';
        if (!d.me) return 'noName';
        const r = await api.claimShift({ memberKey: d.me.key }, serviceId, post);
        if (!r.ok) {
          if (r.reason === 'conflict') refreshTeam();
          return r.reason;
        }
        const next = updateData((cur) => ({ ...cur, shifts: [...(cur.shifts ?? []), mine] }));
        if (await askForReminders()) syncReminders(next);
        return 'ok';
      },
      releaseShift: async (serviceId, post) => {
        const d = dataRef.current;
        const drop = (cur: Data): Data => ({ ...cur, shifts: (cur.shifts ?? shifts).filter((x) => !(x.serviceId === serviceId && x.post === post)) });
        if (local(d)) {
          updateData(drop);
          return 'ok';
        }
        const a = d.team?.adminKey ? { adminKey: d.team.adminKey } : d.me ? { memberKey: d.me.key } : null;
        if (!a) return 'denied';
        const r = await api.releaseShift(a, serviceId, post);
        if (!r.ok) return r.reason;
        syncReminders(updateData(drop));
        return 'ok';
      },
      assignShift: async (serviceId, post, memberId) => {
        const d = dataRef.current;
        const who = members.find((m) => m.id === memberId);
        const apply = (cur: Data): Data => {
          const rest = (cur.shifts ?? shifts).filter((x) => !(x.serviceId === serviceId && (x.post === post || (memberId && x.memberId === memberId))));
          return { ...cur, shifts: memberId && who ? [...rest, { serviceId, post, memberId, memberName: who.name }] : rest };
        };
        if (local(d)) {
          updateData(apply);
          return 'ok';
        }
        if (!d.team?.adminKey) return 'denied';
        const r = await api.assignShift({ adminKey: d.team.adminKey }, serviceId, post, memberId);
        if (!r.ok) return r.reason;
        updateData(apply);
        return 'ok';
      },
      completeLesson: (id) => {
        const d = updateData((cur) => (cur.lessonsDone.includes(id) ? cur : { ...cur, lessonsDone: [...cur.lessonsDone, id], lessonsSynced: false }));
        if (d.me && !d.lessonsSynced) {
          api.updateMember({ memberKey: d.me.key }, d.me.id, { lessons: d.lessonsDone }).then((r) => {
            if (r.ok) updateData((cur) => ({ ...cur, lessonsSynced: true }));
          });
        }
      },
      updateMember: async (id, patch) => {
        const d = dataRef.current;
        const apply = (cur: Data): Data => ({ ...cur, members: (cur.members ?? members).map((m) => (m.id === id ? { ...m, ...patch } : m)) });
        if (local(d)) {
          updateData(apply);
          return 'ok';
        }
        if (!d.team?.adminKey) return 'denied';
        const r = await api.updateMember({ adminKey: d.team.adminKey }, id, patch);
        if (!r.ok) return r.reason;
        updateData(apply);
        return 'ok';
      },
      creditLesson: async (lesson, ids) => {
        let failed = 0;
        for (const id of ids) {
          const m = (dataRef.current.members ?? members).find((x) => x.id === id);
          if (!m || m.lessons.includes(lesson)) continue;
          if ((await self.updateMember(id, { lessons: [...m.lessons, lesson] })) !== 'ok') failed++;
        }
        return failed;
      },
      assessment: data.assessment,
      setAnswer: (q, a) =>
        updateData((cur) => {
          const answers = { ...cur.assessment.answers };
          if (a) answers[q] = a;
          else delete answers[q];
          return { ...cur, assessment: { answers, updatedAt: new Date().toISOString() } };
        }),
      removeMember: async (id) => {
        const d = dataRef.current;
        const apply = (cur: Data): Data => ({
          ...cur,
          members: (cur.members ?? members).filter((m) => m.id !== id),
          shifts: (cur.shifts ?? shifts).filter((x) => x.memberId !== id),
        });
        if (local(d)) {
          updateData(apply);
          return 'ok';
        }
        if (!d.team?.adminKey) return 'denied';
        const r = await api.removeMember({ adminKey: d.team.adminKey }, id);
        if (!r.ok) return r.reason;
        updateData(apply);
        return 'ok';
      },
      setRole: (role) => updateSettings({ role }),
      setPractice: (practice) => updateSettings({ practice }),
      finishWelcome: (role) => updateSettings({ role, welcomed: true }),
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
      saveSetup: async (input, adminEmail) => {
        const d = updateData((cur) => ({
          ...cur,
          adminEmail: adminEmail ?? cur.adminEmail ?? null,
          mosque: { ...input, id: cur.mosque?.id ?? newId('m'), sample: false },
          // Leaving the sample masjid: drop the sample week, shifts and people.
          ...(cur.mosque ? {} : { shifts: null, members: null, days: null }),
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
      addContacts: async (list) => {
        const d = updateData((cur) => ({ ...cur, contacts: [...(cur.contacts ?? []), ...list] }));
        return d.team?.adminKey ? pushMosque(d) : 'notSetUp';
      },
      adminKey: data.team?.adminKey ?? null,
      adminEmail: data.adminEmail ?? null,
      emailIncident: async (id, report) => {
        const send = () => {
          const key = dataRef.current.team?.adminKey;
          return key ? api.emailIncident({ adminKey: key }, id, report) : null;
        };
        let r = await send();
        if (!r) return 'noTeam';
        // The server may not have the email yet (an older setup, or it was saved offline): send it, then try once more.
        if (r.ok && r.data.reason === 'noEmail' && dataRef.current.adminEmail) {
          const pushed = await pushMosque(dataRef.current);
          if (pushed !== 'yes') return pushed;
          r = (await send())!;
        }
        if (!r.ok) return r.reason;
        return r.data.sent ? 'sent' : (r.data.reason ?? 'server');
      },
      removeContact: async (id) => {
        const d = updateData((cur) => ({ ...cur, contacts: (cur.contacts ?? []).filter((x) => x.id !== id) }));
        if (d.team?.adminKey) await pushMosque(d);
      },
      joinTeam: async (code, name) => {
        const r = await api.joinTeam(code);
        if (!r.ok) return r.reason;
        const m = await api.addMember(code, name);
        if (!m.ok) return m.reason;
        updateData((cur) => ({
          ...cur,
          mosque: r.data.mosque,
          contacts: r.data.contacts,
          schedule: r.data.schedule,
          team: { code },
          me: { id: m.data.member.id, name: m.data.member.name, key: m.data.memberKey },
          shifts: null,
          days: null,
          lessonsSynced: cur.lessonsDone.length === 0,
        }));
        refreshTeam();
        return 'ok';
      },
      addName: async (name) => {
        const d = dataRef.current;
        if (!d.team) return 'denied';
        const m = await api.addMember(d.team.code, name);
        if (!m.ok) return m.reason;
        updateData((cur) => ({ ...cur, me: { id: m.data.member.id, name: m.data.member.name, key: m.data.memberKey }, lessonsSynced: cur.lessonsDone.length === 0 }));
        refreshTeam();
        return 'ok';
      },
      leaveTeam: () => updateData((cur) => ({ ...EMPTY, checklist: cur.checklist, lessonsDone: cur.lessonsDone })),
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
      setIncidentStatus: (id, status) => self.updateIncident(id, { status }),
      updateIncident: async (id, patch) => {
        const apply = <T extends Incident>(i: T): T => {
          if (i.id !== id) return i;
          const { entrance, ...rest } = patch;
          const next = { ...i, ...rest };
          if (entrance !== undefined) next.entrance = entrance ?? undefined;
          return next;
        };
        updateData((cur) => ({ ...cur, incidents: cur.incidents.map(apply), remoteIncidents: cur.remoteIncidents.map(apply) }));
        const key = dataRef.current.team?.adminKey;
        const local = dataRef.current.incidents.find((i) => i.id === id);
        const onServer = dataRef.current.remoteIncidents.some((i) => i.id === id) || !!local?.synced;
        // A record still waiting to upload carries the change with it; practice records never leave the phone.
        if (key && onServer && !local?.practice) {
          const r = await api.updateIncident({ adminKey: key }, id, patch);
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
    return self;
  }, [settings, ready, data, syncState, daysFail, today_, updateData, syncNow, refreshIncidents, refreshTeam, refreshDays, syncReminders, pushMosque]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppStateProvider');
  return v;
}
