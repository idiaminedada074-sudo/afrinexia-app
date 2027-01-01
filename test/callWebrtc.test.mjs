import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AFRI_CALL_STUN_SERVERS,
  buildCallWebSocketUrl,
  buildMediaConstraints,
  buildRtcConfiguration,
  evaluateRtcNetworkQuality,
  hasTurnServerConfigured,
  isRtcPeerConnected,
  mapRtcFailureNotice,
  normalizeAfriCallIdInput,
  preferOpusMonoSdp,
  resolvePeerReconnectedPhase,
  shouldInitiateIceRestart,
} from '../src/utils/callWebrtc.ts';
import {
  CallSignalingHub,
  PEER_RECONNECT_GRACE_MS,
  attachCallSignalingToHttpServer,
  buildIceServersFromEnv,
  computeWebSocketAcceptKey,
  createFrameDecoderState,
  decodeWebSocketFrames,
  encodeWebSocketFrame,
  summarizeIceStatus,
} from '../src/utils/callSignaling.ts';
import { createCallHistoryRecord } from '../src/utils/callHelpers.ts';
import { AfricaCallPanel } from '../src/components/modules/AfricaCallView.tsx';

function maskClientPayload(payloadBuf, opcode = 0x1, fin = true) {
  const maskKey = crypto.randomBytes(4);
  const len = payloadBuf.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = (fin ? 0x80 : 0x00) | opcode;
    header[1] = 0x80 | len;
  } else {
    header = Buffer.alloc(4);
    header[0] = (fin ? 0x80 : 0x00) | opcode;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(len, 2);
  }
  const masked = Buffer.alloc(len);
  for (let i = 0; i < len; i += 1) {
    masked[i] = payloadBuf[i] ^ maskKey[i & 3];
  }
  return Buffer.concat([header, maskKey, masked]);
}

function createMemoryTransport() {
  const sent = [];
  let open = true;
  return {
    sent,
    transport: {
      sendJson: (payload) => sent.push(payload),
      close: () => {
        open = false;
      },
      ping: () => {},
      isOpen: () => open,
    },
    setOpen: (v) => {
      open = v;
    },
  };
}

test('1. Configuration STUN gratuite (0 FCFA, sans TURN), contraintes Éco-Data et état WebRTC strict', () => {
  const cfg = buildRtcConfiguration();
  assert.equal(cfg.iceServers.length, 2);
  assert.equal(cfg.iceServers[0].urls, AFRI_CALL_STUN_SERVERS[0].urls);
  assert.ok(cfg.iceServers.every((s) => String(s.urls).startsWith('stun:') && !s.credential));

  assert.equal(buildCallWebSocketUrl({ protocol: 'https:', host: 'afrinexia.app' }), 'wss://afrinexia.app/ws/call');
  assert.equal(buildCallWebSocketUrl({ protocol: 'http:', host: 'localhost:3000' }), 'ws://localhost:3000/ws/call');

  const ecoAudio = buildMediaConstraints('audio', true);
  assert.equal(ecoAudio.video, false);
  assert.equal(ecoAudio.audio.channelCount, 1);

  const ecoVideo = buildMediaConstraints('video', true);
  assert.equal(ecoVideo.video.frameRate.max, 15);

  assert.equal(isRtcPeerConnected('connected', 'checking'), true);
  assert.equal(isRtcPeerConnected('connecting', 'connected'), true);
  assert.equal(isRtcPeerConnected('connecting', 'checking'), false);
  assert.equal(isRtcPeerConnected('failed', 'failed'), false);

  assert.match(mapRtcFailureNotice('ICE_FAILED'), /STUN seul sans serveur TURN/i);
  assert.equal(normalizeAfriCallIdInput(' afri-7k2m '), 'AFRI-7K2M');
});

test('2. Codec RFC 6455 : trames masquées, fragmentation, >126 octets et rejet trames non masquées', () => {
  const accept = computeWebSocketAcceptKey('dGhlIHNhbXBsZSBub25jZQ==');
  assert.equal(accept, 's3pPLMBiTxaQ9kYGzzhZRbK+xOo=');

  const decoder = createFrameDecoderState();
  const longText = JSON.stringify({ type: 'test', sdp: 'a=candidate:'.repeat(30) });
  const frame = maskClientPayload(Buffer.from(longText, 'utf8'));
  const decoded = decodeWebSocketFrames(frame, decoder);
  assert.equal(decoded.protocolError, undefined);
  assert.equal(decoded.messages.length, 1);
  assert.equal(decoded.messages[0].payload.toString('utf8'), longText);

  // Trames fragmentées
  const frag1 = maskClientPayload(Buffer.from('{"type":', 'utf8'), 0x1, false);
  const frag2 = maskClientPayload(Buffer.from('"ping"}', 'utf8'), 0x0, true);
  const decodedFrag = decodeWebSocketFrames(Buffer.concat([frag1, frag2]), createFrameDecoderState());
  assert.equal(decodedFrag.messages.length, 1);
  assert.equal(decodedFrag.messages[0].payload.toString('utf8'), '{"type":"ping"}');

  // Rejet d'une trame client non masquée
  const unmasked = encodeWebSocketFrame(0x1, 'bad');
  const badRes = decodeWebSocketFrames(unmasked, createFrameDecoderState());
  assert.equal(badRes.closeCode, 1002);
});

test('3. Sécurité & routage CallSignalingHub : auth par sessionToken, anti-usurpation et cycle offre/réponse/ICE/rejet', () => {
  const hub = new CallSignalingHub({ heartbeatIntervalMs: 0, graceMs: 5000 });
  const p1 = createMemoryTransport();
  const p2 = createMemoryTransport();
  const p3 = createMemoryTransport();

  // Interdit avant register
  hub.handleRawMessage(p1.transport, JSON.stringify({ type: 'peers:refresh' }));
  assert.equal(p1.sent[0].code, 'UNAUTHORIZED');

  // Enregistrement pair 1 et pair 2
  hub.handleRawMessage(p1.transport, JSON.stringify({ type: 'register', displayName: 'Alice Brazza' }));
  hub.handleRawMessage(p2.transport, JSON.stringify({ type: 'register', displayName: 'Bob Pointe-Noire' }));
  hub.handleRawMessage(p3.transport, JSON.stringify({ type: 'register', displayName: 'Eve Intruder' }));

  const reg1 = p1.sent.find((m) => m.type === 'registered');
  const reg2 = p2.sent.find((m) => m.type === 'registered');
  assert.ok(reg1 && reg1.peerId.startsWith('AFRI-'));
  assert.ok(reg2 && reg2.peerId.startsWith('AFRI-'));

  // Vérifier qu'aucun sessionToken n'est divulgué dans peers:list
  const listMsg = p1.sent.filter((m) => m.type === 'peers:list').pop();
  assert.ok(listMsg.peers.every((p) => !('sessionToken' in p)));

  // Offre de p1 vers p2 (avec tentative de spoof fromPeerId ignorée par le serveur)
  hub.handleRawMessage(
    p1.transport,
    JSON.stringify({
      type: 'call:offer',
      fromPeerId: 'AFRI-FAKE99',
      targetPeerId: reg2.peerId,
      mediaType: 'audio',
      sdp: { type: 'offer', sdp: 'v=0\r\no=- 123 2 IN IP4 127.0.0.1\r\n' },
    })
  );

  const incoming2 = p2.sent.find((m) => m.type === 'call:incoming');
  assert.ok(incoming2);
  assert.equal(incoming2.fromPeerId, reg1.peerId);
  assert.equal(incoming2.fromName, 'Alice Brazza');

  // p3 ne peut PAS répondre ou rejeter l'appel destiné à p2
  hub.handleRawMessage(
    p3.transport,
    JSON.stringify({
      type: 'call:answer',
      callId: incoming2.callId,
      sdp: { type: 'answer', sdp: 'v=0\r\nfake' },
    })
  );
  assert.equal(p3.sent[p3.sent.length - 1].code, 'CALL_NOT_FOUND');

  // p2 accepte l'appel
  hub.handleRawMessage(
    p2.transport,
    JSON.stringify({
      type: 'call:answer',
      callId: incoming2.callId,
      sdp: { type: 'answer', sdp: 'v=0\r\no=- 456 2 IN IP4 127.0.0.1\r\n' },
    })
  );
  const ans1 = p1.sent.find((m) => m.type === 'call:answer');
  assert.ok(ans1);
  assert.equal(ans1.fromPeerId, reg2.peerId);

  // ICE relayé uniquement entre participants
  hub.handleRawMessage(
    p1.transport,
    JSON.stringify({
      type: 'call:ice',
      callId: incoming2.callId,
      candidate: { candidate: 'candidate:1 1 UDP 2122252543 192.168.1.10 54400 typ host', sdpMid: '0', sdpMLineIndex: 0 },
    })
  );
  assert.ok(p2.sent.some((m) => m.type === 'call:ice'));

  // Déconnexion temporaire de p2 -> notification reconnexion puis récupération avec bon token
  p2.setOpen(false);
  hub.handleDisconnect(p2.transport);
  assert.ok(p1.sent.some((m) => m.type === 'call:peer-reconnecting'));

  // Tentative de hijacking avec mauvais token -> refuse de récupérer peerId de p2
  const hijack = createMemoryTransport();
  hub.handleRawMessage(
    hijack.transport,
    JSON.stringify({
      type: 'register',
      displayName: 'Fake',
      requestedPeerId: reg2.peerId,
      sessionToken: 'wrong-token',
    })
  );
  const regHijack = hijack.sent.find((m) => m.type === 'registered');
  assert.notEqual(regHijack.peerId, reg2.peerId);

  // Reconnexion légitime de p2 avec bon token
  const p2Reconnected = createMemoryTransport();
  hub.handleRawMessage(
    p2Reconnected.transport,
    JSON.stringify({
      type: 'register',
      displayName: 'Bob Pointe-Noire',
      requestedPeerId: reg2.peerId,
      sessionToken: reg2.sessionToken,
    })
  );
  const regReclaimed = p2Reconnected.sent.find((m) => m.type === 'registered');
  assert.equal(regReclaimed.peerId, reg2.peerId);
  assert.equal(regReclaimed.reclaimed, true);
  assert.ok(p1.sent.some((m) => m.type === 'call:peer-reconnected'));

  // Raccrochage propre
  hub.handleRawMessage(p1.transport, JSON.stringify({ type: 'call:hangup', callId: incoming2.callId }));
  assert.ok(p2Reconnected.sent.some((m) => m.type === 'call:hangup'));
  hub.dispose();
});

test('4. Test bout-en-bout serveur HTTP + WebSocket réel (/ws/call) entre deux clients', async () => {
  const server = http.createServer((_req, res) => {
    res.writeHead(200);
    res.end('ok');
  });
  const hub = attachCallSignalingToHttpServer(server, { path: '/ws/call' });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws/call`;

  const wsA = new WebSocket(wsUrl);
  const wsB = new WebSocket(wsUrl);

  const msgsA = [];
  const msgsB = [];

  await Promise.all([
    new Promise((resolve) => wsA.addEventListener('open', resolve, { once: true })),
    new Promise((resolve) => wsB.addEventListener('open', resolve, { once: true })),
  ]);

  wsA.addEventListener('message', (ev) => msgsA.push(JSON.parse(String(ev.data))));
  wsB.addEventListener('message', (ev) => msgsB.push(JSON.parse(String(ev.data))));

  wsA.send(JSON.stringify({ type: 'register', displayName: 'Android A' }));
  wsB.send(JSON.stringify({ type: 'register', displayName: 'Android B' }));

  // Attendre enregistrement des deux clients
  await new Promise((resolve) => setTimeout(resolve, 100));
  const regA = msgsA.find((m) => m.type === 'registered');
  const regB = msgsB.find((m) => m.type === 'registered');
  assert.ok(regA && regB && regA.peerId !== regB.peerId);

  // Android A appelle Android B
  wsA.send(
    JSON.stringify({
      type: 'call:offer',
      targetPeerId: regB.peerId,
      mediaType: 'video',
      sdp: { type: 'offer', sdp: 'v=0\r\nsdp-offer-real' },
    })
  );

  await new Promise((resolve) => setTimeout(resolve, 80));
  const incomingB = msgsB.find((m) => m.type === 'call:incoming');
  assert.ok(incomingB);
  assert.equal(incomingB.mediaType, 'video');

  // Android B répond
  wsB.send(
    JSON.stringify({
      type: 'call:answer',
      callId: incomingB.callId,
      sdp: { type: 'answer', sdp: 'v=0\r\nsdp-answer-real' },
    })
  );

  await new Promise((resolve) => setTimeout(resolve, 80));
  const answerA = msgsA.find((m) => m.type === 'call:answer');
  assert.ok(answerA);
  assert.equal(answerA.sdp.sdp, 'v=0\r\nsdp-answer-real');

  wsA.close();
  wsB.close();
  await new Promise((resolve) => setTimeout(resolve, 50));
  hub.dispose();
  await new Promise((resolve) => server.close(resolve));
});

test('5. Historique honnête (0s sur refus/échec) et rendu SSR AFRI CALL EN TEST', () => {
  const rejectedRec = createCallHistoryRecord({
    contactId: 'AFRI-XYZ',
    contactName: 'Partenaire Test',
    mode: 'Audio (Mode Éco-Data)',
    durationSeconds: 0,
    outcome: 'rejected',
    remotePeerId: 'AFRI-XYZ',
  });
  assert.equal(rejectedRec.callType, 'APPEL RÉEL');
  assert.equal(rejectedRec.durationSeconds, 0);
  assert.equal(rejectedRec.durationLabel, '00 min 00 s');
  assert.match(rejectedRec.securityNote, /refusé/i);

  const html = renderToStaticMarkup(React.createElement(AfricaCallPanel, { onReport: () => {} }));
  assert.match(html, /WebRTC P2P · EN TEST/);
  assert.match(html, /Mon ID AFRI CALL/);
  assert.match(html, /Appeler par ID AFRI CALL/);
  assert.match(html, /Correspondants en ligne sur le serveur/);
});

test('6. AFRI CALL : Bouton Mode Test Local et réactivité des boutons Audio et Vidéo', () => {
  const html = renderToStaticMarkup(React.createElement(AfricaCallPanel, { onReport: () => {} }));
  assert.match(html, /data-testid="local-echo-test-btn"/);
  assert.match(html, /Tester mon micro et ma caméra \(Appel test\)/);
  assert.match(html, /data-testid="dial-audio-btn"/);
  assert.match(html, /data-testid="dial-video-btn"/);
  assert.match(html, /data-testid="dial-peer-input"/);

  const localTestRecord = createCallHistoryRecord({
    contactId: 'AFRI-TEST-LOCAL',
    contactName: 'Test Local (Micro & Caméra)',
    mode: 'Vidéo',
    durationSeconds: 15,
    outcome: 'local_test',
  });
  assert.equal(localTestRecord.callType, 'TEST LOCAL');
  assert.equal(localTestRecord.durationSeconds, 15);
  assert.match(localTestRecord.securityNote, /Test local/i);
});

test('7. Éco-Data Brazzaville : SDP Opus mono 16 kbps & évaluation qualité réseau temps réel', () => {
  const sampleSdp = [
    'v=0',
    'm=audio 9 UDP/TLS/RTP/SAVPF 111',
    'a=rtpmap:111 opus/48000/2',
    'a=fmtp:111 minptime=10;useinbandfec=1;stereo=1',
  ].join('\r\n');

  const optimized = preferOpusMonoSdp(sampleSdp, true);
  assert.match(optimized, /stereo=0/);
  assert.match(optimized, /sprop-stereo=0/);
  assert.match(optimized, /maxaveragebitrate=16000/);
  assert.equal(preferOpusMonoSdp(sampleSdp, false), sampleSdp);

  const qBest = evaluateRtcNetworkQuality({ rttMs: 90, packetLossPct: 0.4, ecoMode: true });
  assert.equal(qBest.tier, 'excellent');
  assert.equal(qBest.bars, 4);
  assert.match(qBest.codecLabel, /Opus mono/);

  const qWeak = evaluateRtcNetworkQuality({ rttMs: 520, packetLossPct: 9.2, ecoMode: true });
  assert.equal(qWeak.tier, 'poor');
  assert.equal(qWeak.bars, 1);

  const qReconn = evaluateRtcNetworkQuality({ rttMs: 100, ecoMode: true, isReconnecting: true });
  assert.equal(qReconn.tier, 'poor');
  assert.match(qReconn.label, /reconnexion/i);
});

test('8. Signalisation : ID permanent demandé, régénération et blocage CONTACTS_ONLY côté serveur', () => {
  const hub = new CallSignalingHub({ heartbeatIntervalMs: 0, graceMs: 5000 });
  const owner = createMemoryTransport();
  const stranger = createMemoryTransport();
  const friend = createMemoryTransport();

  hub.handleRawMessage(
    owner.transport,
    JSON.stringify({
      type: 'register',
      displayName: 'Ndolom',
      requestedPeerId: 'AFRI-BZV242',
      profileSecret: 'secret-token-long-1234',
      contactsOnly: true,
      allowedContactIds: ['AFRI-FRD001'],
    })
  );
  const regOwner = owner.sent.find((m) => m.type === 'registered');
  assert.equal(regOwner.peerId, 'AFRI-BZV242');

  hub.handleRawMessage(
    stranger.transport,
    JSON.stringify({
      type: 'register',
      displayName: 'Inconnu',
      requestedPeerId: 'AFRI-STR999',
    })
  );
  hub.handleRawMessage(
    friend.transport,
    JSON.stringify({
      type: 'register',
      displayName: 'Contact Autorisé',
      requestedPeerId: 'AFRI-FRD001',
    })
  );

  // Appel d'un inconnu -> refusé CONTACTS_ONLY
  hub.handleRawMessage(
    stranger.transport,
    JSON.stringify({
      type: 'call:offer',
      targetPeerId: 'AFRI-BZV242',
      mediaType: 'audio',
      sdp: { type: 'offer', sdp: 'v=0\r\noffer-stranger' },
    })
  );
  const errStranger = stranger.sent.find((m) => m.type === 'call:error');
  assert.ok(errStranger);
  assert.equal(errStranger.code, 'CONTACTS_ONLY');

  // Appel d'un contact autorisé -> accepté et sonnerie émise
  hub.handleRawMessage(
    friend.transport,
    JSON.stringify({
      type: 'call:offer',
      targetPeerId: 'AFRI-BZV242',
      mediaType: 'audio',
      sdp: { type: 'offer', sdp: 'v=0\r\noffer-friend' },
    })
  );
  assert.ok(owner.sent.some((m) => m.type === 'call:incoming' && m.fromPeerId === 'AFRI-FRD001'));

  // Raccrocher puis régénérer l'ID vers un nouvel ID synchronisé
  const callObj = friend.sent.find((m) => m.type === 'call:ringing');
  hub.handleRawMessage(
    friend.transport,
    JSON.stringify({ type: 'call:hangup', callId: callObj.callId })
  );
  hub.handleRawMessage(
    owner.transport,
    JSON.stringify({ type: 'profile:regenerate', requestedPeerId: 'AFRI-NEW777' })
  );
  const regenMsg = owner.sent.find((m) => m.type === 'profile:regenerated');
  assert.ok(regenMsg);
  assert.equal(regenMsg.peerId, 'AFRI-NEW777');
  hub.dispose();
});

test('9. Notification temps réel voice:note livrée uniquement à l’expéditeur et au destinataire', () => {
  const hub = new CallSignalingHub({ heartbeatIntervalMs: 0, graceMs: 5000 });
  const sender = createMemoryTransport();
  const receiver = createMemoryTransport();
  const bystander = createMemoryTransport();

  hub.handleRawMessage(
    sender.transport,
    JSON.stringify({ type: 'register', requestedPeerId: 'AFRI-SND111', displayName: 'Ndolom' })
  );
  hub.handleRawMessage(
    receiver.transport,
    JSON.stringify({ type: 'register', requestedPeerId: 'AFRI-RCV222', displayName: 'Clarisse' })
  );
  hub.handleRawMessage(
    bystander.transport,
    JSON.stringify({ type: 'register', requestedPeerId: 'AFRI-OTH333', displayName: 'Tiers' })
  );

  const count = hub.notifyVoiceNote({
    id: 'vn-test-1',
    senderId: 'AFRI-SND111',
    senderName: 'Ndolom',
    receiverId: 'AFRI-RCV222',
    duration: 18,
    caption: 'Message vocal test',
    createdAt: '2026-12-30T17:00:00.000Z',
  });
  assert.equal(count, 2);
  assert.ok(receiver.sent.some((m) => m.type === 'voice:note' && m.id === 'vn-test-1' && m.duration === 18));
  assert.ok(sender.sent.some((m) => m.type === 'voice:note' && m.id === 'vn-test-1'));
  assert.equal(bystander.sent.some((m) => m.type === 'voice:note'), false);
  hub.dispose();
});

test('10. Diffusion temps réel chat:delete et chat:clear', () => {
  const hub = new CallSignalingHub({ heartbeatIntervalMs: 0, graceMs: 5000 });
  const a = createMemoryTransport();
  const b = createMemoryTransport();
  const c = createMemoryTransport();

  hub.handleRawMessage(a.transport, JSON.stringify({ type: 'register', requestedPeerId: 'AFRI-AAA111', displayName: 'A' }));
  hub.handleRawMessage(b.transport, JSON.stringify({ type: 'register', requestedPeerId: 'AFRI-BBB222', displayName: 'B' }));
  hub.handleRawMessage(c.transport, JSON.stringify({ type: 'register', requestedPeerId: 'AFRI-CCC333', displayName: 'C' }));

  const delCount = hub.notifyMessageDeleted({ messageId: 42, senderId: 'AFRI-AAA111', recipientId: 'AFRI-BBB222' });
  assert.equal(delCount, 2);
  assert.ok(b.sent.some((m) => m.type === 'chat:delete' && m.messageId === 42));
  assert.equal(c.sent.some((m) => m.type === 'chat:delete'), false);

  const clearCount = hub.notifyConversationCleared({ recipientId: 'general', clearedBy: 'AFRI-ADM000' });
  assert.equal(clearCount, 3);
  assert.ok(c.sent.some((m) => m.type === 'chat:clear' && m.recipientId === 'general'));
  hub.dispose();
});

test('11. Reprise Wi-Fi <-> 3G/4G : ICE restart bidirectionnel, vérification réelle de reconnexion et grâce 30 s', () => {
  assert.equal(PEER_RECONNECT_GRACE_MS, 30_000);
  assert.match(mapRtcFailureNotice('NETWORK_LOST'), /30 s/);
  assert.match(
    mapRtcFailureNotice('ICE_FAILED', { turnConfigured: true }),
    /relais TURN configuré/i
  );

  // Déclenchement autorisé après déconnexion (appelant OU appelé), bloqué pendant cooldown ou négociation en cours
  assert.equal(
    shouldInitiateIceRestart({
      hasActivePc: true,
      callPhase: 'reconnecting',
      wasConnected: true,
      signalingState: 'stable',
      connectionState: 'disconnected',
      iceConnectionState: 'disconnected',
      nowMs: 10_000,
      lastRestartAtMs: 0,
    }),
    true
  );
  assert.equal(
    shouldInitiateIceRestart({
      hasActivePc: true,
      callPhase: 'reconnecting',
      wasConnected: true,
      signalingState: 'stable',
      connectionState: 'disconnected',
      iceConnectionState: 'disconnected',
      nowMs: 11_500,
      lastRestartAtMs: 10_000,
    }),
    false
  );
  assert.equal(
    shouldInitiateIceRestart({
      hasActivePc: true,
      callPhase: 'reconnecting',
      wasConnected: true,
      signalingState: 'have-local-offer',
      connectionState: 'disconnected',
      iceConnectionState: 'disconnected',
      nowMs: 20_000,
      lastRestartAtMs: 0,
      force: true,
    }),
    false
  );
  assert.equal(
    shouldInitiateIceRestart({
      hasActivePc: true,
      callPhase: 'connected',
      wasConnected: true,
      signalingState: 'stable',
      connectionState: 'connected',
      iceConnectionState: 'connected',
      nowMs: 20_000,
      lastRestartAtMs: 10_000,
      force: true,
    }),
    true
  );

  // Ne jamais afficher 'connected' sur call:peer-reconnected tant que ICE n'est pas réellement connecté
  assert.equal(resolvePeerReconnectedPhase('disconnected', 'checking'), 'reconnecting');
  assert.equal(resolvePeerReconnectedPhase('connected', 'connected'), 'connected');
  assert.equal(resolvePeerReconnectedPhase('connecting', 'completed'), 'connected');
});

test('12. Configuration TURN optionnelle serveur (STUN seul, TURN statique, TURN éphémère HMAC-SHA1)', () => {
  // Défaut sans variables TURN -> STUN gratuit uniquement
  const stunOnly = buildIceServersFromEnv({});
  assert.equal(stunOnly.turnConfigured, false);
  assert.equal(stunOnly.mode, 'stun-only');
  assert.equal(hasTurnServerConfigured(stunOnly.iceServers), false);

  // URL TURN sans identifiants -> repli honnête sur STUN seul
  const incomplete = buildIceServersFromEnv({
    TURN_URLS: 'turn:relay.example.org:3478?transport=udp',
  });
  assert.equal(incomplete.turnConfigured, false);
  assert.equal(incomplete.mode, 'stun-only');

  // TURN statique (ex. Metered Open Relay) + filtrage d'URL invalide
  const staticTurn = buildIceServersFromEnv({
    TURN_URLS: 'turn:relay.example.org:3478?transport=udp, http://invalid.example.org, turns:relay.example.org:5349?transport=tcp',
    TURN_USERNAME: 'demo-user',
    TURN_CREDENTIAL: 'demo-pass',
  });
  assert.equal(staticTurn.turnConfigured, true);
  assert.equal(staticTurn.mode, 'turn-static');
  assert.equal(hasTurnServerConfigured(staticTurn.iceServers), true);
  const builtStatic = buildRtcConfiguration(staticTurn.iceServers);
  const turnEntry = builtStatic.iceServers.find((s) => Array.isArray(s.urls));
  assert.ok(turnEntry);
  assert.deepEqual(turnEntry.urls, [
    'turn:relay.example.org:3478?transport=udp',
    'turns:relay.example.org:5349?transport=tcp',
  ]);
  assert.equal(turnEntry.username, 'demo-user');
  assert.equal(turnEntry.credential, 'demo-pass');

  // TURN éphémère HMAC-SHA1 (coturn static-auth-secret)
  const ephTurn = buildIceServersFromEnv(
    {
      TURN_URLS: 'turn:coturn.example.org:3478?transport=udp',
      TURN_SHARED_SECRET: 'super-secret-turn-key',
      TURN_CREDENTIAL_TTL_SECONDS: '7200',
    },
    1_700_000_000
  );
  assert.equal(ephTurn.turnConfigured, true);
  assert.equal(ephTurn.mode, 'turn-ephemeral');
  assert.equal(ephTurn.ttlSeconds, 7200);
  const ephEntry = ephTurn.iceServers.find((s) => s.username && s.credential);
  assert.ok(ephEntry);
  assert.ok(ephEntry.username.startsWith('1700007200:'));
  const expectedHmac = crypto
    .createHmac('sha1', 'super-secret-turn-key')
    .update(ephEntry.username)
    .digest('base64');
  assert.equal(ephEntry.credential, expectedHmac);

  // summarizeIceStatus ne divulgue jamais le secret
  const summary = summarizeIceStatus({
    TURN_URLS: 'turn:coturn.example.org:3478?transport=udp',
    TURN_SHARED_SECRET: 'super-secret-turn-key',
  });
  assert.equal(summary.turnConfigured, true);
  assert.equal(summary.stunOnly, false);
  assert.equal(summary.mode, 'turn-ephemeral');
  assert.equal(JSON.stringify(summary).includes('super-secret-turn-key'), false);

  // Le message registered expose turnConfigured et reconnectGraceSeconds
  const hub = new CallSignalingHub({ heartbeatIntervalMs: 0 });
  const peer = createMemoryTransport();
  hub.handleRawMessage(peer.transport, JSON.stringify({ type: 'register', displayName: 'Test' }));
  const reg = peer.sent.find((m) => m.type === 'registered');
  assert.equal(typeof reg.turnConfigured, 'boolean');
  assert.equal(reg.reconnectGraceSeconds, 30);
  hub.dispose();
});

test('13. Événement temps réel message_read livré uniquement à l’expéditeur et au lecteur', () => {
  const hub = new CallSignalingHub({ heartbeatIntervalMs: 0, graceMs: 5000 });
  const sender = createMemoryTransport();
  const reader = createMemoryTransport();
  const bystander = createMemoryTransport();

  hub.handleRawMessage(sender.transport, JSON.stringify({ type: 'register', requestedPeerId: 'AFRI-SND901', displayName: 'Alice' }));
  hub.handleRawMessage(reader.transport, JSON.stringify({ type: 'register', requestedPeerId: 'AFRI-RDR902', displayName: 'Bob' }));
  hub.handleRawMessage(bystander.transport, JSON.stringify({ type: 'register', requestedPeerId: 'AFRI-OTH903', displayName: 'Eve' }));

  const readAt = '2026-12-31T18:00:00.000Z';
  const notified = hub.notifyMessagesRead({
    senderId: 'AFRI-SND901',
    recipientId: 'AFRI-RDR902',
    readAt,
    messageIds: [11, 12],
  });
  assert.equal(notified, 2);
  assert.ok(
    sender.sent.some(
      (m) =>
        m.type === 'message_read' &&
        m.senderId === 'AFRI-SND901' &&
        m.recipientId === 'AFRI-RDR902' &&
        m.readAt === readAt
    )
  );
  assert.ok(reader.sent.some((m) => m.type === 'message_read' && m.readAt === readAt));
  assert.equal(bystander.sent.some((m) => m.type === 'message_read'), false);

  // Relais direct via message WS message_read
  hub.handleRawMessage(
    reader.transport,
    JSON.stringify({ type: 'message_read', senderId: 'AFRI-SND901', messageIds: [15] })
  );
  assert.ok(
    sender.sent.some(
      (m) => m.type === 'message_read' && m.recipientId === 'AFRI-RDR902' && Array.isArray(m.messageIds) && m.messageIds[0] === 15
    )
  );
  assert.equal(bystander.sent.some((m) => m.type === 'message_read'), false);
  hub.dispose();
});
