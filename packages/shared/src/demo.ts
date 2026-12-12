import type { Contact, Mosque } from './schemas';

/**
 * FICTIONAL demo data. Not a real mosque, person or phone number.
 * 555-01xx numbers are reserved for fiction. The only real number in Hirasa is 911.
 */
export const DEMO_MOSQUE: Mosque = {
  id: 'demo-masjid-an-noor',
  name: 'Masjid An-Noor',
  address: '123 Sample Street, Springfield',
  crossStreet: 'Sample St & Example Ave',
  entrances: ['Main entrance', 'Side entrance', "Women's entrance", 'Parking lot'],
  typicalHeadcount: 150,
  sample: true,
};

export const DEMO_CONTACTS: Contact[] = [
  { id: 'c-police', kind: 'police', name: 'Springfield Police, District 3', phone: '555-0101', verifiedBy: 'Sample Admin', verifiedAt: '2026-12-01', sample: true },
  { id: 'c-fbi', kind: 'fbi', name: 'FBI tips', url: 'https://tips.fbi.gov', sample: true },
  { id: 'c-cair', kind: 'cair', name: 'CAIR (sample chapter)', phone: '555-0103', verifiedBy: 'Sample Admin', verifiedAt: '2026-12-01', sample: true },
  { id: 'c-cisa', kind: 'cisa', name: 'CISA Protective Security Advisor', email: 'central@cisa.gov', sample: true },
  { id: 'c-hospital', kind: 'hospital', name: 'Springfield General (sample)', phone: '555-0105', sample: true },
];
