import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COUNTRY_DIAL_CODES,
  createCallHistoryRecord,
  createUserCallContact,
  extractAllowedContactIds,
  filterCallContacts,
  filterCallRecipientsByQuery,
  formatCallDuration,
  formatDialPadNumber,
  formatTimerClock,
  getCallModeSummary,
  isGenericVisitorName,
  isValidAfriCallId,
  loadBlockedContactIds,
  loadCallHistory,
  loadCustomCallContacts,
  loadOrCreateAfriCallProfile,
  loadVoiceNotes,
  normalizeContactAfriId,
  regenerateAfriCallProfileId,
  saveAfriCallProfile,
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
    afriCallId: 'afri-7k2m9p',
    role: 'Cliente Poto-Poto',
    city: 'Brazzaville',
    phone: '+242 06 700 11 22',
  });
  assert.equal(userContact.isUserAdded, true);
  assert.equal(userContact.group, 'Contact utilisateur');
  assert.equal(userContact.afriCallId, 'AFRI-7K2M9P');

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
  const contact = createUserCallContact({ name: 'Partenaire Ouenzé', afriCallId: 'AFRI-OUZ242' });
  saveCustomCallContacts(storage, [contact]);
  const reloaded = loadCustomCallContacts(storage);
  assert.equal(reloaded.length, 1);
  assert.equal(reloaded[0].afriCallId, 'AFRI-OUZ242');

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

test('5. ID AFRI CALL permanent : création stable, régénération sécurisée et liste blanche contacts', () => {
  const storage = createMemoryStorage();
  const first = loadOrCreateAfriCallProfile(storage);
  assert.equal(isValidAfriCallId(first.afriCallId), true);
  assert.ok(first.profileSecret.length >= 16);
  assert.equal(first.contactsOnly, false);

  const second = loadOrCreateAfriCallProfile(storage);
  assert.equal(second.afriCallId, first.afriCallId);
  assert.equal(second.profileSecret, first.profileSecret);

  saveAfriCallProfile(storage, { ...second, contactsOnly: true });
  assert.equal(loadOrCreateAfriCallProfile(storage).contactsOnly, true);

  const regenerated = regenerateAfriCallProfileId(storage, second);
  assert.equal(isValidAfriCallId(regenerated.afriCallId), true);
  assert.notEqual(regenerated.afriCallId, first.afriCallId);
  assert.equal(loadOrCreateAfriCallProfile(storage).afriCallId, regenerated.afriCallId);

  assert.equal(normalizeContactAfriId(' afri-ab12cd '), 'AFRI-AB12CD');
  assert.equal(normalizeContactAfriId('+242067001122'), '');

  const allowed = extractAllowedContactIds([
    { ...SEED_CONTACTS[0], blocked: false },
    { ...SEED_CONTACTS[1], blocked: true },
  ]);
  assert.ok(allowed.includes('AFRI-SUP001'));
  assert.equal(allowed.includes('AFRI-PLT002'), false);
});

test('6. Clavier Téléphone : 55 pays UA (+242 en premier, 54 alphabétiques) + internationaux sans doublon', () => {
  assert.equal(COUNTRY_DIAL_CODES.length, 57);
  assert.equal(COUNTRY_DIAL_CODES[0].id, 'CG');
  assert.equal(COUNTRY_DIAL_CODES[0].code, '+242');
  assert.equal(COUNTRY_DIAL_CODES[0].country, 'Congo (Brazzaville)');
  assert.equal(COUNTRY_DIAL_CODES[1].country, 'Afrique du Sud');
  assert.equal(COUNTRY_DIAL_CODES[54].country, 'Zimbabwe');
  assert.equal(COUNTRY_DIAL_CODES[55].country, 'France');
  assert.equal(COUNTRY_DIAL_CODES[56].country, 'États-Unis / Canada');

  // Aucun doublon d'identifiant ni de nom de pays
  const ids = COUNTRY_DIAL_CODES.map((c) => c.id);
  const countries = COUNTRY_DIAL_CODES.map((c) => c.country.toLowerCase());
  assert.equal(new Set(ids).size, COUNTRY_DIAL_CODES.length);
  assert.equal(new Set(countries).size, COUNTRY_DIAL_CODES.length);

  // Formatage progressif propre
  assert.equal(formatDialPadNumber('+242', '067001122'), '+242 06 700 11 22');
  assert.equal(formatDialPadNumber('+242', '069860839'), '+242 06 986 08 39');
  assert.equal(formatDialPadNumber('+242', '06986'), '+242 06 986');
  assert.equal(formatDialPadNumber('+242', ''), '+242');
});

test('7. Filtrage des destinataires : exclusion des "Visiteur AFRINEXIA" et recherche rapide par nom ou ID', () => {
  assert.equal(isGenericVisitorName('Visiteur AFRINEXIA'), true);
  assert.equal(isGenericVisitorName('  visiteur afrinexia  '), true);
  assert.equal(isGenericVisitorName(''), true);
  assert.equal(isGenericVisitorName('Clarisse Makaya'), false);

  const manyUsers = [
    { id: 'u-1', name: 'Visiteur AFRINEXIA', afriCallId: 'AFRI-000001' },
    { id: 'u-2', name: 'Clarisse Makaya', afriCallId: 'AFRI-100200' },
    ...Array.from({ length: 250 }, (_, i) => ({
      id: `u-gen-${i}`,
      name: `Membre Pilote ${i}`,
      afriCallId: `AFRI-X${String(i).padStart(5, '0')}`,
    })),
  ];

  const publicList = filterCallRecipientsByQuery(manyUsers, '');
  assert.equal(publicList.length, 251);
  assert.equal(publicList.some((u) => u.name === 'Visiteur AFRINEXIA'), false);

  const byName = filterCallRecipientsByQuery(manyUsers, 'clarisse');
  assert.equal(byName.length, 1);
  assert.equal(byName[0].afriCallId, 'AFRI-100200');

  const byId = filterCallRecipientsByQuery(manyUsers, 'afri-x00123');
  assert.equal(byId.length, 1);
  assert.equal(byId[0].name, 'Membre Pilote 123');

  assert.equal(filterCallRecipientsByQuery(manyUsers, 'AFRI-000001').length, 0);
});

