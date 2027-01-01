import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import { CallProfileStore } from '../src/utils/callProfileStore.ts';

test('1. CallProfileStore async : upsert, get avec vérification secret, régénération et repli local-store sans DATABASE_URL', async () => {
  const store = new CallProfileStore({ filePath: null, databaseUrl: '' });
  await store.init();
  assert.equal(store.isPostgresActive(), false);

  const secret = 'secret-afrinexia-123456';
  const created = await store.upsertProfile({
    afriCallId: 'AFRI-BZV001',
    profileSecret: secret,
    displayName: 'Mireille Brazza',
    contactsOnly: true,
    allowedContactIds: ['AFRI-SUP001', 'invalid-id'],
  });
  assert.equal(created.ok, true);
  assert.equal(created.profile.afriCallId, 'AFRI-BZV001');
  assert.equal(created.profile.contactsOnly, true);
  assert.deepEqual(created.profile.allowedContactIds, ['AFRI-SUP001']);
  assert.equal(created.profile.storageBackend, 'local-store');

  const denied = await store.getProfile('AFRI-BZV001', 'wrong-secret-0000');
  assert.equal(denied.ok, false);
  assert.equal(denied.status, 403);

  const fetched = await store.getProfile('AFRI-BZV001', secret);
  assert.equal(fetched.ok, true);
  assert.equal(fetched.profile.displayName, 'Mireille Brazza');

  const regen = await store.regenerateProfileId({
    currentId: 'AFRI-BZV001',
    profileSecret: secret,
  });
  assert.equal(regen.ok, true);
  assert.notEqual(regen.profile.afriCallId, 'AFRI-BZV001');
  assert.match(regen.profile.afriCallId, /^AFRI-[A-Z0-9]{6}$/);

  const oldGone = await store.getProfile('AFRI-BZV001', secret);
  assert.equal(oldGone.ok, true);
  assert.equal(oldGone.profile, null);

  await store.close();
});

test('2. Routes Express /api/call/profile et /api/call/profile/regenerate bout-en-bout', async () => {
  const store = new CallProfileStore({ filePath: null, databaseUrl: '' });
  await store.init();

  const app = express();
  app.use(express.json());

  app.get('/api/call/profile', async (req, res) => {
    const headerSecret = req.headers['x-afri-profile-secret'];
    const secret = typeof headerSecret === 'string' && headerSecret.trim() ? headerSecret : req.query.secret;
    const result = await store.getProfile(req.query.id, secret);
    if (!result.ok) return res.status(result.status).json({ ok: false, error: result.error });
    return res.json({ ok: true, profile: result.profile });
  });

  app.put('/api/call/profile', async (req, res) => {
    const result = await store.upsertProfile(req.body ?? {});
    if (!result.ok) return res.status(result.status).json({ ok: false, error: result.error });
    return res.json({ ok: true, profile: result.profile });
  });

  app.post('/api/call/profile/regenerate', async (req, res) => {
    const result = await store.regenerateProfileId(req.body ?? {});
    if (!result.ok) return res.status(result.status).json({ ok: false, error: result.error });
    return res.json({ ok: true, profile: result.profile });
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const secret = 'client-secret-render-999';
    const putResp = await fetch(`${baseUrl}/api/call/profile`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        afriCallId: 'AFRI-PNR242',
        profileSecret: secret,
        displayName: 'Test Pointe-Noire',
        contactsOnly: false,
        allowedContactIds: ['AFRI-PLT002'],
      }),
    });
    assert.equal(putResp.status, 200);
    const putJson = await putResp.json();
    assert.equal(putJson.profile.afriCallId, 'AFRI-PNR242');

    const getForbidden = await fetch(`${baseUrl}/api/call/profile?id=AFRI-PNR242`, {
      headers: { 'x-afri-profile-secret': 'mauvais-secret-1234' },
    });
    assert.equal(getForbidden.status, 403);

    const getOk = await fetch(`${baseUrl}/api/call/profile?id=AFRI-PNR242`, {
      headers: { 'x-afri-profile-secret': secret },
    });
    assert.equal(getOk.status, 200);
    const getJson = await getOk.json();
    assert.equal(getJson.profile.displayName, 'Test Pointe-Noire');

    const regenResp = await fetch(`${baseUrl}/api/call/profile/regenerate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentId: 'AFRI-PNR242', profileSecret: secret }),
    });
    assert.equal(regenResp.status, 200);
    const regenJson = await regenResp.json();
    assert.notEqual(regenJson.profile.afriCallId, 'AFRI-PNR242');
    assert.match(regenJson.profile.afriCallId, /^AFRI-[A-Z0-9]{6}$/);
  } finally {
    await store.close();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('3. Notes vocales : sauvegarde, récupération envoyées/reçues, validation audio/durée et suppression', async () => {
  const store = new CallProfileStore({ filePath: null, databaseUrl: '' });
  await store.init();

  const saved = await store.saveVoiceNote({
    senderId: 'AFRI-SND001',
    senderName: 'Clarisse Makaya',
    receiverId: 'AFRI-RCV002',
    audioData: 'data:audio/webm;base64,T2dnUwACAAAAAAAAAAB=',
    duration: 95,
    caption: 'Rendez-vous demain matin à Poto-Poto',
  });
  assert.equal(saved.senderId, 'AFRI-SND001');
  assert.equal(saved.receiverId, 'AFRI-RCV002');
  assert.equal(saved.duration, 60); // Clampé à 60 s max
  assert.equal(saved.audioData, 'data:audio/webm;base64,T2dnUwACAAAAAAAAAAB=');

  // Visible chez l'expéditeur ET le destinataire
  const forSender = await store.getVoiceNotes('AFRI-SND001');
  const forReceiver = await store.getVoiceNotes('AFRI-RCV002');
  const forOther = await store.getVoiceNotes('AFRI-OTH003');
  assert.equal(forSender.length, 1);
  assert.equal(forReceiver.length, 1);
  assert.equal(forOther.length, 0);

  // Rejet d'un autre utilisateur lors de la suppression
  const deniedDelete = await store.deleteVoiceNote(saved.id, 'AFRI-OTH003');
  assert.equal(deniedDelete, false);
  const okDelete = await store.deleteVoiceNote(saved.id, 'AFRI-RCV002');
  assert.equal(okDelete, true);
  assert.equal((await store.getVoiceNotes('AFRI-SND001')).length, 0);

  await store.close();
});

test('4. Messages : suppression individuelle contrôlée et vidage Canal général réservé à l’admin', async () => {
  const store = new CallProfileStore({ filePath: null, databaseUrl: '' });
  await store.init();

  const m1 = await store.saveMessage({
    senderId: 'AFRI-USR001',
    senderName: 'Jean',
    recipientId: 'general',
    text: 'Bonjour le canal général',
  });
  const m2 = await store.saveMessage({
    senderId: 'AFRI-USR002',
    senderName: 'Marie',
    recipientId: 'AFRI-USR001',
    text: 'Salut en privé',
  });

  // Un tiers ne peut pas supprimer le message de Jean
  const deniedDel = await store.deleteMessage({
    messageId: m1.id,
    senderId: 'AFRI-USR002',
    isAdmin: false,
  });
  assert.equal(deniedDel.ok, false);
  assert.equal(deniedDel.status, 403);

  // Jean peut supprimer son propre message
  const okDel = await store.deleteMessage({
    messageId: m1.id,
    senderId: 'AFRI-USR001',
    isAdmin: false,
  });
  assert.equal(okDel.ok, true);
  assert.equal(okDel.deleted, true);

  // Canal général protégé contre le vidage par un non-admin
  await store.saveMessage({
    senderId: 'AFRI-USR001',
    senderName: 'Jean',
    recipientId: 'general',
    text: 'Autre message public',
  });
  const deniedClear = await store.clearMessages({
    recipientId: 'general',
    userId: 'AFRI-USR001',
    isAdmin: false,
  });
  assert.equal(deniedClear.ok, false);
  assert.equal(deniedClear.status, 403);

  // L'administrateur peut vider le Canal général
  const adminClear = await store.clearMessages({
    recipientId: 'general',
    userId: 'AFRI-ADM000',
    isAdmin: true,
  });
  assert.equal(adminClear.ok, true);
  assert.equal(adminClear.deletedCount, 1);

  // Un utilisateur peut effacer sa discussion privée sans toucher aux autres
  assert.equal((await store.getMessages('AFRI-USR002', 'AFRI-USR001')).length, 1);
  const privClear = await store.clearMessages({
    recipientId: 'AFRI-USR002',
    userId: 'AFRI-USR001',
    isAdmin: false,
  });
  assert.equal(privClear.ok, true);
  assert.equal(privClear.deletedCount, 1);
  assert.equal((await store.getMessages('AFRI-USR002', 'AFRI-USR001')).length, 0);

  assert.ok(m2.id > 0);
  await store.close();
});

test('5. Recherche utilisateur par téléphone : normalisation +242/local, filtrage profils incomplets et absence', async () => {
  const store = new CallProfileStore({ filePath: null, databaseUrl: '' });
  await store.init();

  await store.upsertUser({
    afriCallId: 'AFRI-BZV777',
    firstName: 'Serge',
    lastName: 'Moungali',
    displayName: 'Serge Moungali',
    phone: '+242 06 123 45 67',
    category: 'Entreprise',
  });

  // Profil générique incomplet -> ne doit pas être retourné
  await store.upsertUser({
    afriCallId: 'AFRI-INC999',
    firstName: '',
    lastName: '',
    displayName: 'Visiteur AFRINEXIA',
    phone: '+242 05 999 88 77',
  });

  const exact = await store.findUserByPhone('+242 06 123 45 67');
  assert.ok(exact);
  assert.equal(exact.afriCallId, 'AFRI-BZV777');
  assert.equal(exact.displayName, 'Serge Moungali');

  // Recherche avec numéro local 9 chiffres
  const local = await store.findUserByPhone('061234567');
  assert.ok(local);
  assert.equal(local.afriCallId, 'AFRI-BZV777');

  // Recherche avec préfixe international 00242
  const intl = await store.findUserByPhone('00242061234567');
  assert.ok(intl);
  assert.equal(intl.afriCallId, 'AFRI-BZV777');

  // Profil générique exclu
  const incomplete = await store.findUserByPhone('+242 05 999 88 77');
  assert.equal(incomplete, null);

  // Numéro non inscrit / trop court
  assert.equal(await store.findUserByPhone('+242 06 000 00 00'), null);
  assert.equal(await store.findUserByPhone('+242'), null);

  await store.close();
});

test('6. Routes Express DELETE /api/messages/:id et DELETE /api/messages bout-en-bout', async () => {
  const store = new CallProfileStore({ filePath: null, databaseUrl: '' });
  await store.init();

  const events = [];
  const app = express();
  app.use(express.json());

  app.delete('/api/messages/:id', async (req, res) => {
    const senderId =
      (typeof req.query.userId === 'string' ? req.query.userId : '') ||
      (typeof req.headers['x-afri-user-id'] === 'string' ? req.headers['x-afri-user-id'] : '');
    const result = await store.deleteMessage({
      messageId: req.params.id,
      senderId,
      isAdmin: false,
    });
    if (!result.ok) return res.status(result.status || 400).json({ ok: false, error: result.error });
    if (result.deleted) events.push({ type: 'chat:delete', messageId: Number(req.params.id) });
    return res.json({ ok: true, deleted: result.deleted, messageId: Number(req.params.id) });
  });

  app.delete('/api/messages', async (req, res) => {
    const recipientId = typeof req.query.recipientId === 'string' ? req.query.recipientId : 'general';
    const userId =
      (typeof req.query.userId === 'string' ? req.query.userId : '') ||
      (typeof req.headers['x-afri-user-id'] === 'string' ? req.headers['x-afri-user-id'] : '');
    const result = await store.clearMessages({ recipientId, userId, isAdmin: false });
    if (!result.ok) return res.status(result.status || 400).json({ ok: false, error: result.error });
    events.push({ type: 'chat:clear', recipientId });
    return res.json({ ok: true, deletedCount: result.deletedCount });
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const m1 = await store.saveMessage({
      senderId: 'AFRI-MOB001',
      senderName: 'Claire',
      recipientId: 'AFRI-MOB002',
      text: 'Test mobile 1',
    });
    await store.saveMessage({
      senderId: 'AFRI-MOB002',
      senderName: 'Paul',
      recipientId: 'AFRI-MOB001',
      text: 'Test mobile 2',
    });

    // Refus si un autre utilisateur tente de supprimer le message de Claire
    const forbidden = await fetch(`${baseUrl}/api/messages/${m1.id}?userId=AFRI-MOB002`, {
      method: 'DELETE',
    });
    assert.equal(forbidden.status, 403);

    // Suppression autorisée (insensible à la casse de l'identifiant)
    const okDel = await fetch(`${baseUrl}/api/messages/${m1.id}?userId=afri-mob001`, {
      method: 'DELETE',
    });
    assert.equal(okDel.status, 200);
    const delJson = await okDel.json();
    assert.equal(delJson.ok, true);
    assert.equal(delJson.deleted, true);

    // Effacement de la conversation privée
    const clearRes = await fetch(`${baseUrl}/api/messages?recipientId=AFRI-MOB002&userId=AFRI-MOB001`, {
      method: 'DELETE',
    });
    assert.equal(clearRes.status, 200);
    const clearJson = await clearRes.json();
    assert.equal(clearJson.deletedCount, 1);

    assert.equal((await store.getMessages('AFRI-MOB002', 'AFRI-MOB001')).length, 0);
    assert.equal(events.length, 2);
    assert.equal(events[0].type, 'chat:delete');
    assert.equal(events[1].type, 'chat:clear');
  } finally {
    await store.close();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('7. Accusés de lecture : readAt initial null, marquage ciblé expéditeur -> lecteur et idempotence', async () => {
  const store = new CallProfileStore({ filePath: null, databaseUrl: '' });
  await store.init();

  const m1 = await store.saveMessage({
    senderId: 'AFRI-AAA111',
    senderName: 'Alice',
    recipientId: 'AFRI-BBB222',
    text: 'Salut Bob',
  });
  const m2 = await store.saveMessage({
    senderId: 'AFRI-BBB222',
    senderName: 'Bob',
    recipientId: 'AFRI-AAA111',
    text: 'Salut Alice',
  });
  const mGen = await store.saveMessage({
    senderId: 'AFRI-AAA111',
    senderName: 'Alice',
    recipientId: 'general',
    text: 'Message public',
  });

  assert.equal(m1.readAt, null);
  assert.equal(m2.readAt, null);
  assert.equal(mGen.readAt, null);

  // Le canal général ne déclenche pas de marquage lu individuel
  const genRead = await store.markMessagesRead({
    senderId: 'AFRI-AAA111',
    recipientId: 'general',
  });
  assert.equal(genRead.updatedCount, 0);

  // Bob ouvre la discussion avec Alice -> seul le message d'Alice vers Bob est marqué lu
  const readRes = await store.markMessagesRead({
    senderId: 'afri-aaa111',
    recipientId: 'AFRI-BBB222',
  });
  assert.equal(readRes.updatedCount, 1);
  assert.deepEqual(readRes.messageIds, [m1.id]);
  assert.ok(readRes.readAt);

  const thread = await store.getMessages('AFRI-BBB222', 'AFRI-AAA111');
  const storedM1 = thread.find((m) => m.id === m1.id);
  const storedM2 = thread.find((m) => m.id === m2.id);
  assert.equal(storedM1.readAt, readRes.readAt);
  assert.equal(storedM2.readAt, null);

  // Idempotence : un second appel ne modifie rien
  const readAgain = await store.markMessagesRead({
    senderId: 'AFRI-AAA111',
    recipientId: 'AFRI-BBB222',
  });
  assert.equal(readAgain.updatedCount, 0);

  await store.close();
});
