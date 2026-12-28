/**
 * Logique pure et persistance locale pour le module 03. AFRI CALL (mode pilote léger) :
 * - Répertoire rapide (Équipe pilote, Support AFRINEXIA, Contacts ajoutés par l'utilisateur)
 * - Formatage des durées d'appel et estimation éco-data
 * - Sauvegarde locale (localStorage) de l'historique des appels, contacts ajoutés et notes vocales
 */

import type { CallContact, CallContactGroup } from '../data/seedData';

export const CALL_CUSTOM_CONTACTS_KEY = 'aa_call_custom_contacts_v1';
export const CALL_BLOCKED_IDS_KEY = 'aa_call_blocked_ids_v1';
export const CALL_HISTORY_STORAGE_KEY = 'aa_call_history_v1';
export const CALL_VOICE_NOTES_STORAGE_KEY = 'aa_call_voice_notes_v1';

export type CallSessionMode = 'Audio (Mode Éco-Data)' | 'Vidéo';

export type CallCallType = 'APPEL RÉEL' | 'TEST LOCAL' | 'SIMULATION';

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
}

export interface CallStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function formatBrazzavilleTimeLabel(date: Date = new Date()): string {
  try {
    const tz = 'Africa/Brazzaville';
    const nowTzStr = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const itemTzStr = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
    
    const timeFormatted = new Intl.DateTimeFormat('fr-FR', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(date);
    
    if (nowTzStr === itemTzStr) {
      return `Aujourd’hui · ${timeFormatted}`;
    }
    const yesterday = new Date(Date.now() - 86400000);
    const yestTzStr = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(yesterday);
    if (yestTzStr === itemTzStr) {
      return `Hier · ${timeFormatted}`;
    }
    const dateFormatted = new Intl.DateTimeFormat('fr-FR', { timeZone: tz, day: 'numeric', month: 'short' }).format(date);
    return `${dateFormatted} · ${timeFormatted}`;
  } catch {
    return `Aujourd’hui · ${date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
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
      bandwidthLabel: 'Mode Éco-Data (~12 ko/s · optimisé 3G/2G)',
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
    const haystack = `${c.name} ${c.role} ${c.city} ${c.phone ?? ''}`.toLowerCase();
    return haystack.includes(normQuery);
  });
}

export function createUserCallContact(input: {
  name: string;
  role?: string;
  city?: string;
  phone?: string;
}): CallContact {
  const cleanName = input.name.trim();
  const cleanRole = input.role?.trim() || 'Contact personnel';
  const cleanCity = input.city?.trim() || 'Brazzaville';
  const cleanPhone = input.phone?.trim() || undefined;

  return {
    id: `cnt-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    role: cleanRole,
    city: cleanCity,
    qualityHint: 'Audio Éco-Data & Vidéo disponibles',
    blocked: false,
    group: 'Contact utilisateur',
    phone: cleanPhone,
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
      .map((c) => ({
        ...c,
        group: 'Contact utilisateur',
        isUserAdded: true,
      }));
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
        const callType = item.callType || (item.id?.startsWith('ch-seed') ? 'SIMULATION' : 'TEST LOCAL');
        let secNote = item.securityNote;
        if (!secNote || secNote === 'Connexion sécurisée · 0 pub') {
          secNote = callType === 'SIMULATION' ? 'Donnée de démonstration · Hors ligne' : 'Test local · Sans relais distant';
        }
        return {
          ...item,
          callType,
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
  try {
    // Conserver au maximum les 15 notes les plus récentes pour préserver le quota localStorage
    storage.setItem(CALL_VOICE_NOTES_STORAGE_KEY, JSON.stringify(notes.slice(0, 15)));
  } catch {
    // En cas de dépassement de quota avec des blobs audio, sauvegarder sans audioDataUrl anciens
    try {
      const compact = notes.slice(0, 10).map((n, idx) =>
        idx < 2 ? n : { ...n, audioDataUrl: undefined }
      );
      storage.setItem(CALL_VOICE_NOTES_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // ignore
    }
  }
}
