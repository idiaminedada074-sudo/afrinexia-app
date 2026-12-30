import { USER_CATEGORIES, type UserCategory } from './ecosystem';

export const PREFS_KEY = 'aa_user_prefs_v1';
export const SESSION_KEY = 'aa_session_active_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface UserPrefs {
  userName: string;
  userCategory: UserCategory;
  preferredLang: string;
  ecoMode: boolean;
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
}

export function resolveEffectiveDisplayName(
  displayName?: string | null,
  firstName?: string | null,
  lastName?: string | null,
  fallback = 'Visiteur AFRINEXIA'
): string {
  const cleanDisplay = (displayName || '').trim();
  const cleanFirst = (firstName || '').trim();
  const cleanLast = (lastName || '').trim();
  const combined = [cleanFirst, cleanLast].filter(Boolean).join(' ').trim();

  if (cleanDisplay && cleanDisplay.toLowerCase() !== 'visiteur afrinexia') {
    return cleanDisplay;
  }
  if (combined) {
    return combined;
  }
  if (cleanDisplay) {
    return cleanDisplay;
  }
  return fallback;
}

export const DEFAULT_USER_PREFS: UserPrefs = {
  userName: 'Visiteur AFRINEXIA',
  userCategory: 'Particulier',
  preferredLang: 'Français',
  ecoMode: false,
};

export function getSafeLocalStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // ignore storage access errors
  }
  return null;
}

export function readUserPrefs(storage: StorageLike | null): UserPrefs {
  if (!storage) return { ...DEFAULT_USER_PREFS };
  try {
    const raw = storage.getItem(PREFS_KEY);
    const firstName = storage.getItem('aa_user_firstname') || undefined;
    const lastName = storage.getItem('aa_user_lastname') || undefined;
    const phone = storage.getItem('aa_user_phone') || undefined;
    const email = storage.getItem('aa_user_email') || undefined;

    if (!raw) {
      const effective = resolveEffectiveDisplayName('', firstName, lastName);
      const res: UserPrefs = { ...DEFAULT_USER_PREFS, userName: effective };
      if (firstName) res.firstName = firstName;
      if (lastName) res.lastName = lastName;
      if (phone) res.phone = phone;
      if (email) res.email = email;
      return res;
    }
    const parsed = JSON.parse(raw) as Partial<UserPrefs> | null;
    if (!parsed || typeof parsed !== 'object') {
      const effective = resolveEffectiveDisplayName('', firstName, lastName);
      const res: UserPrefs = { ...DEFAULT_USER_PREFS, userName: effective };
      if (firstName) res.firstName = firstName;
      if (lastName) res.lastName = lastName;
      if (phone) res.phone = phone;
      if (email) res.email = email;
      return res;
    }

    const rawUserName =
      typeof parsed.userName === 'string' && parsed.userName.trim()
        ? parsed.userName.trim()
        : '';
    const resolvedFirst = firstName || parsed.firstName || '';
    const resolvedLast = lastName || parsed.lastName || '';
    const userName = resolveEffectiveDisplayName(rawUserName, resolvedFirst, resolvedLast);

    const userCategory =
      typeof parsed.userCategory === 'string' &&
      (USER_CATEGORIES as readonly string[]).includes(parsed.userCategory)
        ? (parsed.userCategory as UserCategory)
        : DEFAULT_USER_PREFS.userCategory;

    const preferredLang =
      typeof parsed.preferredLang === 'string' && parsed.preferredLang.trim()
        ? parsed.preferredLang
        : DEFAULT_USER_PREFS.preferredLang;

    const ecoMode = Boolean(parsed.ecoMode);

    const res: UserPrefs = {
      userName,
      userCategory,
      preferredLang,
      ecoMode,
    };
    if (resolvedFirst) res.firstName = resolvedFirst;
    if (resolvedLast) res.lastName = resolvedLast;
    const resolvedPhone = phone || parsed.phone;
    if (resolvedPhone) res.phone = resolvedPhone;
    const resolvedEmail = email || parsed.email;
    if (resolvedEmail) res.email = resolvedEmail;

    return res;
  } catch {
    return { ...DEFAULT_USER_PREFS };
  }
}

export function writeUserPrefs(storage: StorageLike | null, prefs: UserPrefs): void {
  if (!storage) return;
  try {
    storage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

export function readSessionEntered(storage: StorageLike | null): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(SESSION_KEY) === 'true';
  } catch {
    return false;
  }
}

export function writeSessionEntered(storage: StorageLike | null, entered: boolean): void {
  if (!storage) return;
  try {
    if (entered) {
      storage.setItem(SESSION_KEY, 'true');
    } else {
      storage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}
