/**
 * Helpers purs et configuration WebRTC P2P pour le module 03. AFRI CALL.
 * Contrainte stricte : budget 0 FCFA — STUN gratuit uniquement (aucun serveur TURN payant).
 * Optimisation Brazzaville : priorité Opus mono basse bande passante & mesure qualité temps réel.
 */

export interface StunServerEntry {
  urls: string;
}

export const AFRI_CALL_STUN_SERVERS: readonly StunServerEntry[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export type WebRtcCallPhase =
  | 'idle'
  | 'requesting_media'
  | 'calling'
  | 'incoming'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'rejected'
  | 'ended'
  | 'failed';

export type SignalingConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

export interface OnlineCallPeer {
  peerId: string;
  displayName: string;
  city: string;
  ecoMode: boolean;
  busy: boolean;
  reconnecting: boolean;
  connectedAt: string;
}

export interface IncomingCallInvite {
  callId: string;
  fromPeerId: string;
  fromName: string;
  fromCity: string;
  ecoMode: boolean;
  mediaType: 'audio' | 'video';
  sdp: { type: 'offer'; sdp: string };
}

export type RtcNetworkQualityTier = 'excellent' | 'good' | 'fair' | 'poor';

export interface RtcNetworkQualitySnapshot {
  tier: RtcNetworkQualityTier;
  bars: 1 | 2 | 3 | 4;
  label: string;
  codecLabel: string;
  rttMs: number | null;
  packetLossPct: number | null;
}

export function buildRtcConfiguration(
  customStunServers?: readonly StunServerEntry[]
): RTCConfiguration {
  const servers =
    customStunServers && customStunServers.length > 0
      ? customStunServers
      : AFRI_CALL_STUN_SERVERS;
  return {
    iceServers: servers.map((s) => ({ urls: s.urls })),
    iceCandidatePoolSize: 4,
  };
}

export function buildCallWebSocketUrl(locationLike?: {
  protocol?: string;
  host?: string;
}): string {
  const proto = locationLike?.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = locationLike?.host || 'localhost:3000';
  return `${proto}//${host}/ws/call`;
}

export function buildMediaConstraints(
  mediaType: 'audio' | 'video',
  ecoMode: boolean
): MediaStreamConstraints {
  const audio: MediaTrackConstraints = ecoMode
    ? {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
        sampleRate: 16000,
      }
    : {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      };

  if (mediaType === 'audio') {
    return { audio, video: false };
  }

  const video: MediaTrackConstraints = ecoMode
    ? {
        width: { ideal: 320, max: 480 },
        height: { ideal: 240, max: 360 },
        frameRate: { ideal: 15, max: 15 },
        facingMode: 'user',
      }
    : {
        width: { ideal: 640, max: 1280 },
        height: { ideal: 480, max: 720 },
        frameRate: { ideal: 24, max: 30 },
        facingMode: 'user',
      };

  return { audio, video };
}

/**
 * Optimise le SDP WebRTC pour forcer Opus mono basse bande passante (16 kbps) en mode Éco-Data.
 */
export function preferOpusMonoSdp(sdp: string, ecoMode: boolean): string {
  if (!sdp || !ecoMode) return sdp;
  const lines = sdp.split(/\r?\n/);
  const opusRtpmap = lines.find((line) => /^a=rtpmap:(\d+)\s+opus\/48000/i.test(line));
  const match = opusRtpmap?.match(/^a=rtpmap:(\d+)\s+opus\/48000/i);
  if (!match) return sdp;

  const payloadType = match[1];
  const fmtpPrefix = `a=fmtp:${payloadType} `;
  let updated = false;

  const nextLines = lines.map((line) => {
    if (!line.startsWith(fmtpPrefix)) return line;
    updated = true;
    const rawParams = line.slice(fmtpPrefix.length).trim();
    const params = new Map<string, string>();
    for (const part of rawParams.split(';')) {
      const [k, v] = part.split('=').map((s) => s.trim());
      if (k) params.set(k, v ?? '1');
    }
    params.set('stereo', '0');
    params.set('sprop-stereo', '0');
    params.set('maxaveragebitrate', '16000');
    params.set('useinbandfec', '1');
    params.set('usedtx', '1');
    const serialized = Array.from(params.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join(';');
    return `${fmtpPrefix}${serialized}`;
  });

  if (!updated && opusRtpmap) {
    const idx = nextLines.indexOf(opusRtpmap);
    nextLines.splice(
      idx + 1,
      0,
      `a=fmtp:${payloadType} minptime=20;useinbandfec=1;stereo=0;sprop-stereo=0;maxaveragebitrate=16000;usedtx=1`
    );
  }

  return nextLines.join('\r\n');
}

export function evaluateRtcNetworkQuality(input: {
  rttMs?: number | null;
  packetLossPct?: number | null;
  ecoMode: boolean;
  isReconnecting?: boolean;
}): RtcNetworkQualitySnapshot {
  const codecLabel = input.ecoMode ? 'Opus mono · Éco-Data' : 'Audio standard';
  const rttMs =
    typeof input.rttMs === 'number' && Number.isFinite(input.rttMs)
      ? Math.max(0, Math.round(input.rttMs))
      : null;
  const packetLossPct =
    typeof input.packetLossPct === 'number' && Number.isFinite(input.packetLossPct)
      ? Math.max(0, Math.min(100, Number(input.packetLossPct.toFixed(1))))
      : null;

  if (input.isReconnecting) {
    return {
      tier: 'poor',
      bars: 1,
      label: 'Réseau instable (reconnexion)',
      codecLabel,
      rttMs,
      packetLossPct,
    };
  }

  if (rttMs === null && packetLossPct === null) {
    return {
      tier: 'good',
      bars: 3,
      label: input.ecoMode ? 'Qualité adaptée 3G/4G' : 'Qualité nominale',
      codecLabel,
      rttMs: null,
      packetLossPct: null,
    };
  }

  const loss = packetLossPct ?? 0;
  const rtt = rttMs ?? 120;

  if (rtt <= 140 && loss <= 1.5) {
    return {
      tier: 'excellent',
      bars: 4,
      label: 'Signal optimal',
      codecLabel,
      rttMs,
      packetLossPct,
    };
  }
  if (rtt <= 280 && loss <= 4) {
    return {
      tier: 'good',
      bars: 3,
      label: 'Signal bon',
      codecLabel,
      rttMs,
      packetLossPct,
    };
  }
  if (rtt <= 450 && loss <= 8) {
    return {
      tier: 'fair',
      bars: 2,
      label: 'Réseau moyen (Brazzaville Éco)',
      codecLabel,
      rttMs,
      packetLossPct,
    };
  }
  return {
    tier: 'poor',
    bars: 1,
    label: 'Réseau faible — Opus mono actif',
    codecLabel,
    rttMs,
    packetLossPct,
  };
}

export function isRtcPeerConnected(
  connectionState?: string,
  iceConnectionState?: string
): boolean {
  if (connectionState === 'connected') return true;
  if (
    (!connectionState || connectionState === 'connecting') &&
    (iceConnectionState === 'connected' || iceConnectionState === 'completed')
  ) {
    return true;
  }
  return false;
}

export function mapRtcFailureNotice(codeOrReason?: string): string {
  const code = (codeOrReason || '').toUpperCase();
  if (code.includes('CONTACTS_ONLY')) {
    return 'Ce correspondant n’autorise que les appels provenant de ses contacts enregistrés.';
  }
  if (code.includes('PEER_OFFLINE')) {
    return 'Ce correspondant n’est plus connecté sur AFRI CALL. Utilisez une note vocale hors ligne.';
  }
  if (code.includes('BUSY') || code.includes('CALLER_BUSY')) {
    return 'Le correspondant est déjà en communication.';
  }
  if (code.includes('REJECTED')) {
    return 'Appel refusé par le correspondant.';
  }
  if (code.includes('NO_ANSWER') || code.includes('TIMEOUT')) {
    return 'Aucune réponse du correspondant pour le moment.';
  }
  if (code.includes('PERMISSION') || code.includes('MEDIA')) {
    return 'Microphone ou caméra non autorisé ou absent sur cet appareil.';
  }
  if (code.includes('NETWORK_LOST')) {
    return 'Connexion réseau interrompue pendant plus de 15 s.';
  }
  return 'Échec de connexion P2P (STUN seul sans serveur TURN). Certains réseaux mobiles 3G/4G bloquent les appels directs : réessayez ou envoyez une note vocale.';
}

export async function applyEcoDataSenderParams(
  pc: RTCPeerConnection,
  ecoMode: boolean
): Promise<void> {
  if (typeof pc.getSenders !== 'function') return;
  const audioMaxBitrate = ecoMode ? 16_000 : 48_000;
  const videoMaxBitrate = ecoMode ? 150_000 : 600_000;

  for (const sender of pc.getSenders()) {
    if (!sender.track || typeof sender.getParameters !== 'function' || typeof sender.setParameters !== 'function') {
      continue;
    }
    try {
      const params = sender.getParameters();
      if (!params.encodings || params.encodings.length === 0) {
        params.encodings = [{}];
      }
      params.encodings[0].maxBitrate =
        sender.track.kind === 'video' ? videoMaxBitrate : audioMaxBitrate;
      await sender.setParameters(params);
    } catch {
      // Certains navigateurs Android WebView n'exposent pas maxBitrate sur audio
    }
  }
}

export function normalizeAfriCallIdInput(value: string): string {
  return value.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}
