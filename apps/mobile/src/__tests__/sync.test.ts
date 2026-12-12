import { newId } from '@hirasa/shared';
import { nextPrayer } from '@/lib/prayer';
import { pendingUploads, syncIncidents, type LocalIncident } from '@/lib/sync';

const inc = (extra: Partial<LocalIncident> = {}): LocalIncident => ({
  id: newId('inc'), mosqueId: 'm1', type: 'suspicious', source: 'report', description: '', status: 'open', createdAt: new Date().toISOString(), practice: false, ...extra,
});

describe('sync', () => {
  it('never uploads practice records', () => {
    const real = inc();
    expect(pendingUploads([inc({ practice: true }), real]).map((i) => i.id)).toEqual([real.id]);
  });

  it('does not re-send records that are already synced', () => {
    expect(pendingUploads([inc({ synced: true })])).toHaveLength(0);
  });

  it('with no team, nothing is sent', async () => {
    const upload = jest.fn();
    expect(await syncIncidents([inc()], null, upload)).toEqual({ sent: [] });
    expect(upload).not.toHaveBeenCalled();
  });

  it('stops when offline, keeping the rest for later', async () => {
    const [a, b] = [inc(), inc()];
    const upload = jest.fn().mockResolvedValueOnce({ ok: true, data: true }).mockResolvedValueOnce({ ok: false, reason: 'offline' });
    expect(await syncIncidents([a, b], { teamCode: 'ABCD-EFGH' }, upload)).toEqual({ sent: [a.id], stopped: 'offline' });
  });

  it('a record the server refuses does not block the others', async () => {
    const [a, b] = [inc(), inc()];
    const upload = jest.fn().mockResolvedValueOnce({ ok: false, reason: 'invalid' }).mockResolvedValueOnce({ ok: true, data: true });
    expect(await syncIncidents([a, b], { teamCode: 'ABCD-EFGH' }, upload)).toEqual({ sent: [b.id] });
  });
});

describe('next prayer', () => {
  const timings = { fajr: '05:40', dhuhr: '12:15', asr: '14:50', maghrib: '16:30 (CST)', isha: '18:00' };
  const at = (h: number, m: number) => new Date(2026, 11, 12, h, m);
  it('finds the next one', () => {
    expect(nextPrayer(timings, at(4, 0))).toBe('fajr');
    expect(nextPrayer(timings, at(15, 0))).toBe('maghrib');
  });
  it('is null after Isha', () => {
    expect(nextPrayer(timings, at(22, 0))).toBeNull();
  });
});
