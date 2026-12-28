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
    if (!raw) return { ...DEFAULT_USER_PREFS };
    const parsed = JSON.parse(raw) as Partial<UserPrefs> | null;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_USER_PREFS };

    const userName =
      typeof parsed.userName === 'string' && parsed.userName.trim()
        ? parsed.userName
        : DEFAULT_USER_PREFS.userName;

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

    return { userName, userCategory, preferredLang, ecoMode };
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
