import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_USER_PREFS,
  PREFS_KEY,
  SESSION_KEY,
  readSessionEntered,
  readUserPrefs,
  writeSessionEntered,
  writeUserPrefs,
} from '../src/utils/sessionPrefs.ts';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

test('1. Première visite : session non connectée et préférences par défaut', () => {
  const storage = createMemoryStorage();
  assert.equal(readSessionEntered(storage), false);
  assert.deepEqual(readUserPrefs(storage), DEFAULT_USER_PREFS);
});

test('2. Première connexion : mémorise nom, profil et session active dans localStorage', () => {
  const storage = createMemoryStorage();
  writeUserPrefs(storage, {
    userName: 'Ndolom Amine',
    userCategory: 'Entrepreneur',
    preferredLang: 'Français',
    ecoMode: false,
  });
  writeSessionEntered(storage, true);

  assert.equal(storage.getItem(SESSION_KEY), 'true');
  assert.ok(storage.getItem(PREFS_KEY)?.includes('Ndolom Amine'));
  assert.equal(readSessionEntered(storage), true);
  assert.deepEqual(readUserPrefs(storage), {
    userName: 'Ndolom Amine',
    userCategory: 'Entrepreneur',
    preferredLang: 'Français',
    ecoMode: false,
  });
});

test('3. Déconnexion volontaire : efface la session active tout en conservant les préférences valides', () => {
  const storage = createMemoryStorage();
  writeUserPrefs(storage, {
    userName: 'Grace M.',
    userCategory: 'Commerçant',
    preferredLang: 'Français',
    ecoMode: true,
  });
  writeSessionEntered(storage, true);
  assert.equal(readSessionEntered(storage), true);

  writeSessionEntered(storage, false);
  assert.equal(readSessionEntered(storage), false);
  assert.equal(readUserPrefs(storage).userName, 'Grace M.');
  assert.equal(readUserPrefs(storage).userCategory, 'Commerçant');
});

test('4. Données corrompues ou catégorie invalide : retombe proprement sur les valeurs par défaut', () => {
  const storage = createMemoryStorage();
  storage.setItem(PREFS_KEY, '{not-valid-json');
  assert.deepEqual(readUserPrefs(storage), DEFAULT_USER_PREFS);

  storage.setItem(
    PREFS_KEY,
    JSON.stringify({ userName: 'Test', userCategory: 'ProfilInconnu', ecoMode: true })
  );
  const prefs = readUserPrefs(storage);
  assert.equal(prefs.userName, 'Test');
  assert.equal(prefs.userCategory, 'Particulier');
  assert.equal(prefs.ecoMode, true);
});
