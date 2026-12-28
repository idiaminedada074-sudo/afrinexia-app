import test from 'node:test';
import assert from 'node:assert/strict';
import {
  requestMicrophonePermission,
  requestCameraAndMicPermission,
  requestGeolocationPermission,
} from '../src/utils/permissions.ts';

test('1. Ne demande jamais le micro, la caméra ou la géolocalisation sans action utilisateur explicite', async () => {
  const micDenied = await requestMicrophonePermission(false);
  assert.equal(micDenied.ok, false);

  const camDenied = await requestCameraAndMicPermission({ audio: true, video: true }, false);
  assert.equal(camDenied.ok, false);

  let geoResult = null;
  requestGeolocationPermission((res) => {
    geoResult = res;
  }, false);
  assert.equal(geoResult?.ok, false);
});

test('2. Retourne des messages clairs en français quand le navigateur n’expose pas les APIs matérielles', async () => {
  const micRes = await requestMicrophonePermission(true);
  assert.equal(micRes.ok, false);
  assert.ok(micRes.errorMessage?.includes('microphone'));

  const camRes = await requestCameraAndMicPermission({ audio: true, video: true }, true);
  assert.equal(camRes.ok, false);
  assert.ok(camRes.errorMessage?.includes('média'));

  let geoRes = null;
  requestGeolocationPermission((res) => {
    geoRes = res;
  }, true);
  assert.equal(geoRes?.ok, false);
  assert.ok(geoRes?.errorMessage?.includes('géolocalisation'));
});
