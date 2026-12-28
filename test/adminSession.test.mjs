import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_SESSION_TOKEN_KEY,
  ADMIN_VERIFIED_KEY,
  clearAdminSession,
  createAdminSession,
  generateAdminSessionToken,
  getAdminSessionToken,
  setAdminSessionToken,
  verifyAdminCredentials,
  verifyAdminSessionToken,
} from '../src/utils/adminSession.ts';
import { DEFAULT_ADMIN_SECRET_CODE } from '../src/utils/managementHelpers.ts';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

test('1. generateAdminSessionToken produit un jeton valide afrinexia_adm_ d’au moins 24 caractères', () => {
  const token = generateAdminSessionToken();
  assert.ok(token.startsWith('afrinexia_adm_'));
  assert.ok(verifyAdminSessionToken(token));
  assert.equal(verifyAdminSessionToken('faux_token'), false);
  assert.equal(verifyAdminSessionToken(null), false);
  assert.equal(verifyAdminSessionToken(''), false);
});

test('2. Au démarrage, isAdminVerified vaut false et aucun jeton admin n’est actif', () => {
  const storage = createMemoryStorage();
  clearAdminSession(storage);
  const session = createAdminSession(false);
  assert.equal(session.isAdminVerified, false);
  assert.equal(session.token, null);
  assert.equal(getAdminSessionToken(storage), null);
});

test('3. setAdminSessionToken stocke le jeton et initialise la session vérifiée', () => {
  const storage = createMemoryStorage();
  const token = generateAdminSessionToken();
  setAdminSessionToken(token, storage);

  assert.equal(storage.getItem(ADMIN_SESSION_TOKEN_KEY), token);
  assert.equal(storage.getItem(ADMIN_VERIFIED_KEY), 'true');
  assert.equal(getAdminSessionToken(storage), token);

  const session = createAdminSession(true, token);
  assert.equal(session.isAdminVerified, true);
  assert.equal(session.token, token);
});

test('4. clearAdminSession efface immédiatement le jeton et repasse isAdminVerified à false', () => {
  const storage = createMemoryStorage();
  const token = generateAdminSessionToken();
  setAdminSessionToken(token, storage);
  assert.ok(storage.getItem(ADMIN_SESSION_TOKEN_KEY));

  clearAdminSession(storage);
  assert.equal(storage.getItem(ADMIN_SESSION_TOKEN_KEY), null);
  assert.equal(storage.getItem(ADMIN_VERIFIED_KEY), null);
  assert.equal(getAdminSessionToken(storage), null);

  const session = createAdminSession(false);
  assert.equal(session.isAdminVerified, false);
  assert.equal(session.token, null);
});

test('5. verifyAdminCredentials valide le code officiel et rejette les entrées invalides', () => {
  const storage = createMemoryStorage();
  assert.equal(verifyAdminCredentials(storage, DEFAULT_ADMIN_SECRET_CODE), true);
  assert.equal(verifyAdminCredentials(storage, 'MauvaisCode'), false);
  assert.equal(verifyAdminCredentials(storage, ''), false);
});
