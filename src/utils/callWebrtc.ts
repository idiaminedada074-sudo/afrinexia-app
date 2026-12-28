/**
 * Helpers purs et configuration WebRTC P2P pour le module 03. AFRI CALL.
 * Contrainte stricte : budget 0 FCFA — STUN gratuit uniquement (aucun serveur TURN payant).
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
  const audioMaxBitrate = ecoMode ? 20_000 : 48_000;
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
