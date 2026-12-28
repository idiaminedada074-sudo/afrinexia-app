import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSafeJsonResponse,
  formatNetworkErrorFrench,
} from '../src/utils/africaAiClient.ts';

test('1. Rejette proprement une réponse <!doctype html> avant JSON.parse', () => {
  const html = '<!doctype html><html><head><title>App</title></head><body>404</body></html>';
  const res = parseSafeJsonResponse(html, 'text/html; charset=utf-8', 200, true);
  assert.equal(res.ok, false);
  assert.ok(res.errorMessage?.includes('HTML'));
  assert.ok(!res.errorMessage?.includes('Unexpected token'));
});

test('2. Rejette proprement une balise HTML ou un texte brut non-JSON même avec status 200', () => {
  const htmlLower = '<html><body>Erreur serveur</body></html>';
  const resHtml = parseSafeJsonResponse(htmlLower, 'application/json', 200, true);
  assert.equal(resHtml.ok, false);
  assert.ok(resHtml.errorMessage?.includes('HTML'));

  const plainText = 'Internal Server Error';
  const resText = parseSafeJsonResponse(plainText, 'text/plain', 500, false);
  assert.equal(resText.ok, false);
  assert.ok(resText.errorMessage?.includes('JSON attendu'));
});

test('3. Rejette une réponse vide ou un JSON corrompu avec message clair en français', () => {
  const emptyRes = parseSafeJsonResponse('   ', 'application/json', 502, false);
  assert.equal(emptyRes.ok, false);
  assert.ok(emptyRes.errorMessage?.includes('502'));

  const badJsonRes = parseSafeJsonResponse('{"translatedText": ', 'application/json', 200, true);
  assert.equal(badJsonRes.ok, false);
  assert.ok(badJsonRes.errorMessage?.includes('JSON corrompu'));
});

test('4. Parse un JSON valide et remonte le champ error JSON du serveur si !ok', () => {
  const okRes = parseSafeJsonResponse(
    JSON.stringify({ translatedText: 'Mbote', phonetic: 'm-bo-té' }),
    'application/json',
    200,
    true
  );
  assert.equal(okRes.ok, true);
  assert.equal(okRes.data?.translatedText, 'Mbote');

  const serverErrRes = parseSafeJsonResponse(
    JSON.stringify({ error: 'Quota AFRI IA temporairement atteint.' }),
    'application/json',
    429,
    false
  );
  assert.equal(serverErrRes.ok, false);
  assert.equal(serverErrRes.errorMessage, 'Quota AFRI IA temporairement atteint.');
});

test('5. Formate les erreurs réseau en français clair', () => {
  const msg = formatNetworkErrorFrench(new TypeError('Failed to fetch'));
  assert.ok(msg.includes('Erreur réseau'));
  assert.ok(msg.includes('AFRI IA'));
});
