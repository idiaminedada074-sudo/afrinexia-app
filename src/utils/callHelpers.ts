/**
 * Logique pure et persistance locale pour le module 03. AFRI CALL (mode pilote léger) :
 * - Identifiant permanent AFRI-XXXXXX et confidentialité (contacts uniquement)
 * - Répertoire rapide (Équipe pilote, Support AFRINEXIA, Contacts ajoutés par l'utilisateur)
 * - Formatage des durées d'appel, direction (émis/reçu/manqué) et estimation éco-data
 * - Clavier téléphonique (+242 République du Congo & indicatifs internationaux)
 * - Sauvegarde locale (localStorage) avec synchronisation PostgreSQL côté serveur (DATABASE_URL)
 */

import type { CallContact, CallContactGroup } from '../data/seedData';

export const CALL_CUSTOM_CONTACTS_KEY = 'aa_call_custom_contacts_v1';
export const CALL_BLOCKED_IDS_KEY = 'aa_call_blocked_ids_v1';
export const CALL_HISTORY_STORAGE_KEY = 'aa_call_history_v1';
export const CALL_VOICE_NOTES_STORAGE_KEY = 'aa_call_voice_notes_v1';
export const CALL_PROFILE_STORAGE_KEY = 'aa_call_permanent_profile_v1';

export const AFRI_CALL_ID_REGEX = /^AFRI-[A-Z0-9]{6}$/;

export interface AfriCallProfile {
  afriCallId: string;
  profileSecret: string;
  contactsOnly: boolean;
  updatedAt: string;
}

export interface CountryDialCodeOption {
  id: string;
  code: string;
  country: string;
  shortLabel: string;
}

export const COUNTRY_DIAL_CODES: readonly CountryDialCodeOption[] = [
  // Congo (Brazzaville) en premier par défaut
  { id: 'CG', code: '+242', country: 'Congo (Brazzaville)', shortLabel: 'CG +242' },
  // 54 autres pays membres de l'Union Africaine par ordre alphabétique
  { id: 'ZA', code: '+27', country: 'Afrique du Sud', shortLabel: 'ZA +27' },
  { id: 'DZ', code: '+213', country: 'Algérie', shortLabel: 'DZ +213' },
  { id: 'AO', code: '+244', country: 'Angola', shortLabel: 'AO +244' },
  { id: 'BJ', code: '+229', country: 'Bénin', shortLabel: 'BJ +229' },
  { id: 'BW', code: '+267', country: 'Botswana', shortLabel: 'BW +267' },
  { id: 'BF', code: '+226', country: 'Burkina Faso', shortLabel: 'BF +226' },
  { id: 'BI', code: '+257', country: 'Burundi', shortLabel: 'BI +257' },
  { id: 'CV', code: '+238', country: 'Cabo Verde', shortLabel: 'CV +238' },
  { id: 'CM', code: '+237', country: 'Cameroun', shortLabel: 'CM +237' },
  { id: 'KM', code: '+269', country: 'Comores', shortLabel: 'KM +269' },
  { id: 'CI', code: '+225', country: "Côte d'Ivoire", shortLabel: 'CI +225' },
  { id: 'DJ', code: '+253', country: 'Djibouti', shortLabel: 'DJ +253' },
  { id: 'EG', code: '+20', country: 'Égypte', shortLabel: 'EG +20' },
  { id: 'ER', code: '+291', country: 'Érythrée', shortLabel: 'ER +291' },
  { id: 'SZ', code: '+268', country: 'Eswatini', shortLabel: 'SZ +268' },
  { id: 'ET', code: '+251', country: 'Éthiopie', shortLabel: 'ET +251' },
  { id: 'GA', code: '+241', country: 'Gabon', shortLabel: 'GA +241' },
  { id: 'GM', code: '+220', country: 'Gambie', shortLabel: 'GM +220' },
  { id: 'GH', code: '+233', country: 'Ghana', shortLabel: 'GH +233' },
  { id: 'GN', code: '+224', country: 'Guinée', shortLabel: 'GN +224' },
  { id: 'GW', code: '+245', country: 'Guinée-Bissau', shortLabel: 'GW +245' },
  { id: 'GQ', code: '+240', country: 'Guinée équatoriale', shortLabel: 'GQ +240' },
  { id: 'KE', code: '+254', country: 'Kenya', shortLabel: 'KE +254' },
  { id: 'LS', code: '+266', country: 'Lesotho', shortLabel: 'LS +266' },
  { id: 'LR', code: '+231', country: 'Libéria', shortLabel: 'LR +231' },
  { id: 'LY', code: '+218', country: 'Libye', shortLabel: 'LY +218' },
  { id: 'MG', code: '+261', country: 'Madagascar', shortLabel: 'MG +261' },
  { id: 'MW', code: '+265', country: 'Malawi', shortLabel: 'MW +265' },
  { id: 'ML', code: '+223', country: 'Mali', shortLabel: 'ML +223' },
  { id: 'MA', code: '+212', country: 'Maroc', shortLabel: 'MA +212' },
  { id: 'MU', code: '+230', country: 'Maurice', shortLabel: 'MU +230' },
  { id: 'MR', code: '+222', country: 'Mauritanie', shortLabel: 'MR +222' },
  { id: 'MZ', code: '+258', country: 'Mozambique', shortLabel: 'MZ +258' },
  { id: 'NA', code: '+264', country: 'Namibie', shortLabel: 'NA +264' },
  { id: 'NE', code: '+227', country: 'Niger', shortLabel: 'NE +227' },
  { id: 'NG', code: '+234', country: 'Nigéria', shortLabel: 'NG +234' },
  { id: 'UG', code: '+256', country: 'Ouganda', shortLabel: 'UG +256' },
  { id: 'CF', code: '+236', country: 'République centrafricaine', shortLabel: 'CF +236' },
  { id: 'CD', code: '+243', country: 'République démocratique du Congo', shortLabel: 'CD +243' },
  { id: 'RW', code: '+250', country: 'Rwanda', shortLabel: 'RW +250' },
  { id: 'EH', code: '+212', country: 'Sahara occidental (RASD)', shortLabel: 'EH +212' },
  { id: 'ST', code: '+239', country: 'Sao Tomé-et-Principe', shortLabel: 'ST +239' },
  { id: 'SN', code: '+221', country: 'Sénégal', shortLabel: 'SN +221' },
  { id: 'SC', code: '+248', country: 'Seychelles', shortLabel: 'SC +248' },
  { id: 'SL', code: '+232', country: 'Sierra Leone', shortLabel: 'SL +232' },
  { id: 'SO', code: '+252', country: 'Somalie', shortLabel: 'SO +252' },
  { id: 'SD', code: '+249', country: 'Soudan', shortLabel: 'SD +249' },
  { id: 'SS', code: '+211', country: 'Soudan du Sud', shortLabel: 'SS +211' },
  { id: 'TZ', code: '+255', country: 'Tanzanie', shortLabel: 'TZ +255' },
  { id: 'TD', code: '+235', country: 'Tchad', shortLabel: 'TD +235' },
  { id: 'TG', code: '+228', country: 'Togo', shortLabel: 'TG +228' },
  { id: 'TN', code: '+216', country: 'Tunisie', shortLabel: 'TN +216' },
  { id: 'ZM', code: '+260', country: 'Zambie', shortLabel: 'ZM +260' },
  { id: 'ZW', code: '+263', country: 'Zimbabwe', shortLabel: 'ZW +263' },
  // Autres pays / régions déjà présents dans l'application
  { id: 'FR', code: '+33', country: 'France', shortLabel: 'FR +33' },
  { id: 'US', code: '+1', country: 'États-Unis / Canada', shortLabel: 'US +1' },
];

export type CallSessionMode = 'Audio (Mode Éco-Data)' | 'Vidéo';

export type CallCallType = 'APPEL RÉEL' | 'TEST LOCAL' | 'SIMULATION';

export type CallDirection = 'outgoing' | 'incoming' | 'missed';

export interface CallHistoryItem {
  id: string;
  contactId: string;
  contactName: string;
  mode: CallSessionMode;
  durationSeconds: number;
  durationLabel: string;
  securityNote: string;
  timeLabel: string;
  callType: CallCallType;
  direction?: CallDirection;
  remotePeerId?: string;
}

export interface VoiceNoteItem {
  id: string;
  recipientId: string;
  recipientName: string;
  durationSeconds: number;
  durationLabel: string;
  createdAtLabel: string;
  audioDataUrl?: string;
  caption?: string;
  mimeType?: string;
  senderId?: string;
  senderName?: string;
  receiverId?: string;
  direction?: 'sent' | 'received';
  synced?: boolean;
  createdAt?: string;
}

export interface CallStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function generateSecureSuffix(length = 6): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const buf = new Uint8Array(length);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < length; i += 1) {
      buf[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += alphabet[buf[i] % alphabet.length];
  }
  return out;
}

function generateProfileSecretToken(): string {
  const buf = new Uint8Array(16);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < buf.length; i += 1) {
      buf[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function generatePermanentAfriCallId(excludeId?: string): string {
  for (let i = 0; i < 12; i += 1) {
    const candidate = `AFRI-${generateSecureSuffix(6)}`;
    if (candidate !== excludeId) return candidate;
  }
  return `AFRI-${generateSecureSuffix(6)}`;
}

export function isValidAfriCallId(value: string): boolean {
  return AFRI_CALL_ID_REGEX.test(value.trim().toUpperCase());
}

export function normalizeContactAfriId(raw?: string): string {
  if (!raw) return '';
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return AFRI_CALL_ID_REGEX.test(cleaned) ? cleaned : '';
}

export function extractAllowedContactIds(contacts: CallContact[]): string[] {
  const ids = new Set<string>();
  for (const c of contacts) {
    if (c.blocked) continue;
    const fromField = normalizeContactAfriId(c.afriCallId);
    const fromPhone = normalizeContactAfriId(c.phone);
    if (fromField) ids.add(fromField);
    if (fromPhone) ids.add(fromPhone);
  }
  return Array.from(ids);
}

export function loadOrCreateAfriCallProfile(storage: CallStorageLike | null): AfriCallProfile {
  const fallback: AfriCallProfile = {
    afriCallId: generatePermanentAfriCallId(),
    profileSecret: generateProfileSecretToken(),
    contactsOnly: false,
    updatedAt: new Date().toISOString(),
  };

  if (!storage) return fallback;

  try {
    const raw = storage.getItem(CALL_PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AfriCallProfile>;
      if (
        parsed &&
        typeof parsed.afriCallId === 'string' &&
        isValidAfriCallId(parsed.afriCallId)
      ) {
        const normalized: AfriCallProfile = {
          afriCallId: parsed.afriCallId.trim().toUpperCase(),
          profileSecret:
            typeof parsed.profileSecret === 'string' && parsed.profileSecret.length >= 16
              ? parsed.profileSecret
              : generateProfileSecretToken(),
          contactsOnly: Boolean(parsed.contactsOnly),
          updatedAt:
            typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
        };
        saveAfriCallProfile(storage, normalized);
        return normalized;
      }
    }
  } catch {
    // ignore storage parse failure and recreate clean profile
  }

  saveAfriCallProfile(storage, fallback);
  return fallback;
}

export function saveAfriCallProfile(
  storage: CallStorageLike | null,
  profile: AfriCallProfile
): void {
  if (!storage) return;
  try {
    storage.setItem(CALL_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota errors
  }
}

export function regenerateAfriCallProfileId(
  storage: CallStorageLike | null,
  current: AfriCallProfile
): AfriCallProfile {
  const next: AfriCallProfile = {
    afriCallId: generatePermanentAfriCallId(current.afriCallId),
    profileSecret: current.profileSecret || generateProfileSecretToken(),
    contactsOnly: current.contactsOnly,
    updatedAt: new Date().toISOString(),
  };
  saveAfriCallProfile(storage, next);
  return next;
}

export function formatDialPadNumber(dialCode: string, localDigits: string): string {
  const digits = localDigits.replace(/[^0-9+*#]/g, '').slice(0, 15);
  if (!digits) return dialCode;
  // Formatage progressif propre XX XXX XX XX pour les numéros à 9 chiffres (ex. +242 06 986 08 39)
  if (/^\d{1,9}$/.test(digits)) {
    const parts: string[] = [];
    if (digits.length > 0) parts.push(digits.slice(0, 2));
    if (digits.length > 2) parts.push(digits.slice(2, 5));
    if (digits.length > 5) parts.push(digits.slice(5, 7));
    if (digits.length > 7) parts.push(digits.slice(7, 9));
    return `${dialCode} ${parts.join(' ')}`.trim();
  }
  const spaced = digits.replace(/(\d{3})(?=\d)/g, '$1 ').replace(/\s+/g, ' ').trim();
  return `${dialCode} ${spaced}`.trim();
}

export function normalizePhoneDigits(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\D/g, '').replace(/^00/, '');
}

export function phonesMatch(storedPhone: unknown, queryPhone: unknown): boolean {
  const stored = normalizePhoneDigits(storedPhone);
  const query = normalizePhoneDigits(queryPhone);
  if (stored.length < 6 || query.length < 6) return false;
  if (stored === query) return true;
  // Gère la saisie locale (ex. 06 123 45 67) face au format international (+242 06 123 45 67)
  if (stored.length >= 9 && query.length >= 9) {
    const storedTail = stored.slice(-9);
    const queryTail = query.slice(-9);
    if (storedTail === queryTail && (stored.length === 9 || query.length === 9)) {
      return true;
    }
  }
  // Tolère un éventuel indicatif manquant uniquement si l'un des deux formats est court
  if (stored.length <= 10 && query.endsWith(stored) && stored.length >= 8) return true;
  if (query.length <= 10 && stored.endsWith(query) && query.length >= 8) return true;
  return false;
}

export function formatBrazzavilleTimeLabel(date: Date = new Date()): string {
  try {
    const tz = 'Africa/Brazzaville';
    const nowTzStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const itemTzStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);

    const timeFormatted = new Intl.DateTimeFormat('fr-FR', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);

    if (nowTzStr === itemTzStr) {
      return `Aujourd’hui · ${timeFormatted}`;
    }
    const yesterday = new Date(Date.now() - 86400000);
    const yestTzStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(yesterday);
    if (yestTzStr === itemTzStr) {
      return `Hier · ${timeFormatted}`;
    }
    const dateFormatted = new Intl.DateTimeFormat('fr-FR', {
      timeZone: tz,
      day: 'numeric',
      month: 'short',
    }).format(date);
    return `${dateFormatted} · ${timeFormatted}`;
  } catch {
    return `Aujourd’hui · ${date.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  }
}

export const DEFAULT_CALL_HISTORY: CallHistoryItem[] = [
  {
    id: 'ch-seed-1',
    contactId: 'cnt-support',
    contactName: 'Support AFRINEXIA',
    mode: 'Audio (Mode Éco-Data)',
    durationSeconds: 185,
    durationLabel: '03 min 05 s',
    securityNote: 'Donnée de démonstration · Hors ligne',
    timeLabel: 'Hier · 16:40',
    callType: 'SIMULATION',
    direction: 'outgoing',
    remotePeerId: 'AFRI-SUP001',
  },
  {
    id: 'ch-seed-2',
    contactId: 'cnt-1',
    contactName: 'Chancelle Moukoko',
    mode: 'Audio (Mode Éco-Data)',
    durationSeconds: 252,
    durationLabel: '04 min 12 s',
    securityNote: 'Donnée de démonstration · Hors ligne',
    timeLabel: 'Hier · 14:15',
    callType: 'SIMULATION',
    direction: 'incoming',
    remotePeerId: 'AFRI-BZV103',
  },
  {
    id: 'ch-seed-3',
    contactId: 'cnt-pilot',
    contactName: 'Équipe Pilote Brazzaville',
    mode: 'Audio (Mode Éco-Data)',
    durationSeconds: 0,
    durationLabel: '00 min 00 s',
    securityNote: 'Appel sans réponse · Donnée de démonstration',
    timeLabel: 'Hier · 11:05',
    callType: 'SIMULATION',
    direction: 'missed',
    remotePeerId: 'AFRI-PLT002',
  },
];

export function formatCallDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')} min ${String(secs).padStart(2, '0')} s`;
}

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getCallModeSummary(mode: CallSessionMode): {
  bandwidthLabel: string;
  securityLabel: string;
} {
  if (mode === 'Audio (Mode Éco-Data)') {
    return {
      bandwidthLabel: 'Mode Éco-Data (Opus mono ~12 ko/s · optimisé 3G/2G)',
      securityLabel: 'Liaison chiffrée pilote · Zéro publicité',
    };
  }
  return {
    bandwidthLabel: 'Flux Vidéo adaptatif (~45 ko/s)',
    securityLabel: 'Liaison vidéo chiffrée pilote · Zéro publicité',
  };
}

export function filterCallContacts(
  contacts: CallContact[],
  groupFilter: 'Tous' | CallContactGroup,
  query = ''
): CallContact[] {
  const normQuery = query.trim().toLowerCase();
  return contacts.filter((c) => {
    const effectiveGroup: CallContactGroup = c.isUserAdded
      ? 'Contact utilisateur'
      : c.group || 'Équipe pilote';
    if (groupFilter !== 'Tous' && effectiveGroup !== groupFilter) {
      return false;
    }
    if (!normQuery) return true;
    const haystack = `${c.name} ${c.role} ${c.city} ${c.phone ?? ''} ${c.afriCallId ?? ''}`.toLowerCase();
    return haystack.includes(normQuery);
  });
}

export function createUserCallContact(input: {
  name: string;
  afriCallId?: string;
  role?: string;
  city?: string;
  phone?: string;
}): CallContact {
  const cleanName = input.name.trim();
  const cleanAfriId = normalizeContactAfriId(input.afriCallId || input.phone);
  const cleanRole = input.role?.trim() || 'Contact personnel';
  const cleanCity = input.city?.trim() || 'Brazzaville';
  const cleanPhone = input.phone?.trim() || undefined;

  return {
    id: `cnt-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    role: cleanRole,
    city: cleanCity,
    qualityHint: cleanAfriId
      ? `Appel direct en 1 clic (${cleanAfriId})`
      : 'Audio Éco-Data & Vidéo disponibles',
    blocked: false,
    group: 'Contact utilisateur',
    phone: cleanPhone,
    afriCallId: cleanAfriId || undefined,
    isUserAdded: true,
  };
}

export type CallRecordOutcome =
  | 'connected'
  | 'rejected'
  | 'failed'
  | 'missed'
  | 'cancelled'
  | 'local_test';

export function createCallHistoryRecord(input: {
  contactId: string;
  contactName: string;
  mode: CallSessionMode;
  durationSeconds: number;
  timeLabel?: string;
  callType?: CallCallType;
  outcome?: CallRecordOutcome;
  direction?: CallDirection;
  remotePeerId?: string;
}): CallHistoryItem {
  const outcome = input.outcome;
  const allowZero =
    outcome === 'rejected' ||
    outcome === 'failed' ||
    outcome === 'missed' ||
    outcome === 'cancelled';

  const safeDuration = allowZero
    ? Math.max(0, Math.floor(Number(input.durationSeconds) || 0))
    : Math.max(1, Math.floor(Number(input.durationSeconds) || 1));

  const callType =
    input.callType || (outcome && outcome !== 'local_test' ? 'APPEL RÉEL' : 'TEST LOCAL');

  const direction: CallDirection =
    input.direction || (outcome === 'missed' ? 'missed' : 'outgoing');

  let securityNote =
    callType === 'APPEL RÉEL' ? 'Appel WebRTC chiffré · 0 pub' : 'Test local · Sans relais distant';

  if (outcome === 'rejected') {
    securityNote = 'Appel refusé par le correspondant · 0 pub';
  } else if (outcome === 'failed') {
    securityNote = 'Connexion P2P non établie (STUN seul) · 0 pub';
  } else if (outcome === 'missed') {
    securityNote = 'Appel sans réponse · 0 pub';
  } else if (outcome === 'cancelled') {
    securityNote = 'Appel annulé avant réponse · 0 pub';
  }

  if (input.remotePeerId && callType === 'APPEL RÉEL') {
    securityNote = `${securityNote} · ${input.remotePeerId}`;
  }

  return {
    id: `ch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    contactId: input.contactId,
    contactName: input.contactName,
    mode: input.mode,
    durationSeconds: safeDuration,
    durationLabel: formatCallDuration(safeDuration),
    securityNote,
    timeLabel: input.timeLabel || formatBrazzavilleTimeLabel(new Date()),
    callType,
    direction,
    remotePeerId: input.remotePeerId,
  };
}

export function loadCustomCallContacts(storage: CallStorageLike | null): CallContact[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(CALL_CUSTOM_CONTACTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (c): c is CallContact =>
          Boolean(c) && typeof c.id === 'string' && typeof c.name === 'string'
      )
      .map((c) => {
        const cleanAfriId = normalizeContactAfriId(c.afriCallId || c.phone);
        return {
          ...c,
          afriCallId: cleanAfriId || undefined,
          group: 'Contact utilisateur',
          isUserAdded: true,
        };
      });
  } catch {
    return [];
  }
}

export function saveCustomCallContacts(
  storage: CallStorageLike | null,
  contacts: CallContact[]
): void {
  if (!storage) return;
  try {
    const onlyUser = contacts.filter((c) => c.isUserAdded).slice(0, 30);
    storage.setItem(CALL_CUSTOM_CONTACTS_KEY, JSON.stringify(onlyUser));
  } catch {
    // ignore storage quota errors
  }
}

export function loadBlockedContactIds(storage: CallStorageLike | null): string[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(CALL_BLOCKED_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string');
  } catch {
    return [];
  }
}

export function saveBlockedContactIds(
  storage: CallStorageLike | null,
  ids: string[]
): void {
  if (!storage) return;
  try {
    storage.setItem(CALL_BLOCKED_IDS_KEY, JSON.stringify(ids));
  } catch {
    // ignore quota errors
  }
}

export function loadCallHistory(storage: CallStorageLike | null): CallHistoryItem[] {
  if (!storage) return [...DEFAULT_CALL_HISTORY];
  try {
    const raw = storage.getItem(CALL_HISTORY_STORAGE_KEY);
    if (!raw) return [...DEFAULT_CALL_HISTORY];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_CALL_HISTORY];
    return parsed
      .filter(
        (item): item is CallHistoryItem =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.contactName === 'string' &&
          typeof item.durationLabel === 'string'
      )
      .map((item) => {
        const callType =
          item.callType || (item.id?.startsWith('ch-seed') ? 'SIMULATION' : 'TEST LOCAL');
        let secNote = item.securityNote;
        if (!secNote || secNote === 'Connexion sécurisée · 0 pub') {
          secNote =
            callType === 'SIMULATION'
              ? 'Donnée de démonstration · Hors ligne'
              : 'Test local · Sans relais distant';
        }
        const direction: CallDirection =
          item.direction === 'incoming' || item.direction === 'missed' || item.direction === 'outgoing'
            ? item.direction
            : secNote.toLowerCase().includes('sans réponse')
            ? 'missed'
            : 'outgoing';
        return {
          ...item,
          callType,
          direction,
          securityNote: secNote,
        };
      });
  } catch {
    return [...DEFAULT_CALL_HISTORY];
  }
}

export function saveCallHistory(
  storage: CallStorageLike | null,
  history: CallHistoryItem[]
): void {
  if (!storage) return;
  try {
    storage.setItem(CALL_HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 40)));
  } catch {
    // ignore quota errors
  }
}

export function loadVoiceNotes(storage: CallStorageLike | null): VoiceNoteItem[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(CALL_VOICE_NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (note): note is VoiceNoteItem =>
        Boolean(note) &&
        typeof note.id === 'string' &&
        typeof note.recipientName === 'string'
    );
  } catch {
    return [];
  }
}

export function saveVoiceNotes(
  storage: CallStorageLike | null,
  notes: VoiceNoteItem[]
): void {
  if (!storage) return;
  const serialized = notes.slice(0, 20).map((n) =>
    n.synced && n.audioDataUrl ? { ...n, audioDataUrl: undefined } : n
  );
  try {
    storage.setItem(CALL_VOICE_NOTES_STORAGE_KEY, JSON.stringify(serialized));
  } catch {
    try {
      const compact = serialized.slice(0, 10).map((n, idx) =>
        idx < 2 ? n : { ...n, audioDataUrl: undefined }
      );
      storage.setItem(CALL_VOICE_NOTES_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // ignore
    }
  }
}

export function isGenericVisitorName(name?: string | null): boolean {
  const clean = (name || '').trim().toLowerCase();
  return !clean || clean === 'visiteur afrinexia';
}

export function filterCallRecipientsByQuery<
  T extends { name?: string; displayName?: string; afriCallId?: string; id?: string }
>(items: T[], query: string): T[] {
  const normalized = query.trim().toLowerCase();
  return items.filter((item) => {
    const label = (item.name || item.displayName || '').trim();
    if (isGenericVisitorName(label)) {
      return false;
    }
    if (!normalized) return true;
    const idStr = (item.afriCallId || item.id || '').toLowerCase();
    return label.toLowerCase().includes(normalized) || idStr.includes(normalized);
  });
}
