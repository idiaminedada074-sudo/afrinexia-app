import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createCallHistoryRecord,
  createUserCallContact,
  filterCallContacts,
  formatCallDuration,
  formatTimerClock,
  getCallModeSummary,
  loadBlockedContactIds,
  loadCallHistory,
  loadCustomCallContacts,
  loadVoiceNotes,
  saveBlockedContactIds,
  saveCallHistory,
  saveCustomCallContacts,
  saveVoiceNotes,
} from '../src/utils/callHelpers.ts';
import { SEED_CONTACTS } from '../src/data/seedData.ts';
import { OFFICIAL_MODULES } from '../src/utils/ecosystem.ts';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
  };
}

test('1. Statut de 03. AFRI CALL passé à Disponible sur l’accueil', () => {
  const mod = OFFICIAL_MODULES.find((m) => m.id === 'africa-call');
  assert.ok(mod);
  assert.equal(mod.defaultStatus, 'disponible');
});

test('2. Répertoire rapide contient Équipe pilote, Support AFRINEXIA et permet ajout de contacts utilisateur', () => {
  assert.ok(SEED_CONTACTS.some((c) => c.group === 'Support AFRINEXIA'));
  assert.ok(SEED_CONTACTS.some((c) => c.group === 'Équipe pilote'));

  const userContact = createUserCallContact({
    name: 'Mireille Bantsimba',
    role: 'Cliente Poto-Poto',
    city: 'Brazzaville',
    phone: '+242 06 700 11 22',
  });
  assert.equal(userContact.isUserAdded, true);
  assert.equal(userContact.group, 'Contact utilisateur');

  const combined = [userContact, ...SEED_CONTACTS];
  assert.equal(filterCallContacts(combined, 'Contact utilisateur').length, 1);
  assert.ok(filterCallContacts(combined, 'Support AFRINEXIA').length >= 1);
  assert.equal(filterCallContacts(combined, 'Tous', 'Mireille')[0].name, 'Mireille Bantsimba');
});

test('3. Mode Éco-Data, formatage de durée et enregistrement historique localStorage', () => {
  assert.equal(formatCallDuration(65), '01 min 05 s');
  assert.equal(formatTimerClock(125), '02:05');

  const ecoSummary = getCallModeSummary('Audio (Mode Éco-Data)');
  assert.match(ecoSummary.bandwidthLabel, /Éco-Data/);
  assert.match(ecoSummary.securityLabel, /Zéro publicité/);

  const storage = createMemoryStorage();
  const rec = createCallHistoryRecord({
    contactId: 'cnt-support',
    contactName: 'Support AFRINEXIA',
    mode: 'Audio (Mode Éco-Data)',
    durationSeconds: 42,
  });
  saveCallHistory(storage, [rec]);
  const loaded = loadCallHistory(storage);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].contactName, 'Support AFRINEXIA');
  assert.equal(loaded[0].durationLabel, '00 min 42 s');
});

test('4. Persistance locale des contacts ajoutés, blocages et notes vocales rapides', () => {
  const storage = createMemoryStorage();
  const contact = createUserCallContact({ name: 'Partenaire Ouenzé' });
  saveCustomCallContacts(storage, [contact]);
  assert.equal(loadCustomCallContacts(storage).length, 1);

  saveBlockedContactIds(storage, ['cnt-3']);
  assert.deepEqual(loadBlockedContactIds(storage), ['cnt-3']);

  saveVoiceNotes(storage, [
    {
      id: 'vn-1',
      recipientId: 'cnt-support',
      recipientName: 'Support AFRINEXIA',
      durationSeconds: 8,
      durationLabel: '00 min 08 s',
      createdAtLabel: 'Aujourd’hui · 13:30',
      caption: 'Demande de rappel',
    },
  ]);
  const loadedNotes = loadVoiceNotes(storage);
  assert.equal(loadedNotes.length, 1);
  assert.equal(loadedNotes[0].recipientName, 'Support AFRINEXIA');
});
