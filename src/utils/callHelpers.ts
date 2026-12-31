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
  code: string;
  country: string;
  shortLabel: string;
}

export const COUNTRY_DIAL_CODES: readonly CountryDialCodeOption[] = [
  { code: '+242', country: 'République du Congo (Brazzaville)', shortLabel: 'CG +242' },
  { code: '+243', country: 'RD Congo (Kinshasa)', shortLabel: 'CD +243' },
  { code: '+221', country: 'Sénégal', shortLabel: 'SN +221' },
  { code: '+225', country: "Côte d'Ivoire", shortLabel: 'CI +225' },
  { code: '+237', country: 'Cameroun', shortLabel: 'CM +237' },
  { code: '+241', country: 'Gabon', shortLabel: 'GA +241' },
  { code: '+223', country: 'Mali', shortLabel: 'ML +223' },
  { code: '+33', country: 'France', shortLabel: 'FR +33' },
  { code: '+1', country: 'États-Unis / Canada', shortLabel: 'US +1' },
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
  if (/^\d{9}$/.test(digits)) {
    const formatted9 = digits.replace(/^(\d{2})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4');
    return `${dialCode} ${formatted9}`.trim();
  }
  const spaced = digits.replace(/(\d{2})(?=\d)/g, '$1 ').trim();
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
