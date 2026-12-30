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
