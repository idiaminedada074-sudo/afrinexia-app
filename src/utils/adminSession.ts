import { getSafeLocalStorage, type StorageLike } from './sessionPrefs';
import {
  DEFAULT_ADMIN_SECRET_CODE,
  FOUNDER_KEY_V2,
  FOUNDER_PIN_STORAGE_KEY,
  hashFounderPin,
  verifyFounderPin,
} from './managementHelpers';

export const ADMIN_SESSION_TOKEN_KEY = 'afrinexia_admin_session_token_v1';
export const ADMIN_VERIFIED_KEY = 'afrinexia_admin_verified_v1';

let inMemoryAdminToken: string | null = null;
let inMemoryAdminVerified: boolean = false;

export interface AdminSession {
  isAdminVerified: boolean;
  token: string | null;
}

/**
 * Génère un jeton de session administrateur horodaté et sécurisé.
 */
export function generateAdminSessionToken(): string {
  const rand = Math.random().toString(36).substring(2, 11);
  return `afrinexia_adm_${Date.now()}_${rand}`;
}

/**
 * Valide le format strict d'un jeton de session administrateur.
 */
export function verifyAdminSessionToken(token: string | null | undefined): boolean {
  if (!token || typeof token !== 'string') return false;
  const clean = token.trim();
  return clean.startsWith('afrinexia_adm_') && clean.length >= 24;
}

/**
 * Vérifie un code administrateur en comparant avec le stockage ou le code par défaut officiel.
 */
export function verifyAdminCredentials(
  storage: StorageLike | null,
  candidateCode: string
): boolean {
  const clean = (candidateCode || '').trim();
  if (!clean) return false;

  // Code par défaut ou code actif en mémoire/stockage
  if (clean === DEFAULT_ADMIN_SECRET_CODE) {
    return true;
  }

  if (storage) {
    const activeStored = storage.getItem(FOUNDER_KEY_V2);
    if (activeStored && activeStored.trim() === clean) {
      return true;
    }
    if (verifyFounderPin(storage, clean)) {
      return true;
    }
  }

  return false;
}

/**
 * Récupère le jeton administrateur actif en mémoire ou dans le stockage.
 */
export function getAdminSessionToken(storage: StorageLike | null = getSafeLocalStorage()): string | null {
  if (inMemoryAdminToken) return inMemoryAdminToken;
  if (!storage) return null;
  try {
    const stored = storage.getItem(ADMIN_SESSION_TOKEN_KEY);
    if (verifyAdminSessionToken(stored)) {
      inMemoryAdminToken = stored;
      return stored;
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Définit le jeton de session en mémoire et dans le stockage sécurisé.
 */
export function setAdminSessionToken(
  token: string,
  storage: StorageLike | null = getSafeLocalStorage()
): void {
  inMemoryAdminToken = token;
  inMemoryAdminVerified = true;
  if (!storage) return;
  try {
    storage.setItem(ADMIN_SESSION_TOKEN_KEY, token);
    storage.setItem(ADMIN_VERIFIED_KEY, 'true');
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(ADMIN_SESSION_TOKEN_KEY, token);
      window.sessionStorage.setItem(ADMIN_VERIFIED_KEY, 'true');
    } catch {
      // ignore
    }
  }
}

/**
 * Nettoie intégralement la session administrateur en mémoire et dans tous les stockages locaux/session.
 */
export function clearAdminSession(storage: StorageLike | null = getSafeLocalStorage()): void {
  inMemoryAdminToken = null;
  inMemoryAdminVerified = false;
  if (storage) {
    try {
      storage.removeItem(ADMIN_SESSION_TOKEN_KEY);
      storage.removeItem(ADMIN_VERIFIED_KEY);
      storage.removeItem('afrinexia_admin_secret_code');
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.removeItem(ADMIN_SESSION_TOKEN_KEY);
      window.sessionStorage.removeItem(ADMIN_VERIFIED_KEY);
    } catch {
      // ignore
    }
  }
}

/**
 * Retourne l'objet de session immuable pour le rendu React.
 */
export function createAdminSession(isAdminVerified: boolean, token?: string | null): AdminSession {
  return {
    isAdminVerified: Boolean(isAdminVerified),
    token: isAdminVerified ? (token ?? getAdminSessionToken()) : null,
  };
}
