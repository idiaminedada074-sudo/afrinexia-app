import crypto from 'node:crypto';
import type http from 'node:http';
import type { Socket as NetSocket } from 'node:net';
import type { Duplex } from 'node:stream';

export const WS_MAGIC_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
export const MAX_SIGNALING_FRAME_BYTES = 64 * 1024; // 64 Ko max par trame SDP/ICE
export const MAX_CONNECTED_PEERS = 200;
export const SIGNALING_RATE_WINDOW_MS = 10_000;
export const SIGNALING_RATE_MAX_MSGS = 120; // Suffisant pour rafale ICE WebRTC
export const PEER_RECONNECT_GRACE_MS = 30_000;

export const FREE_STUN_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
] as const;

export interface ServerIceServerEntry {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export type IceRelayMode = 'stun-only' | 'turn-static' | 'turn-ephemeral';

export interface IceConfigResult {
  iceServers: ServerIceServerEntry[];
  turnConfigured: boolean;
  mode: IceRelayMode;
  ttlSeconds: number | null;
}

function parseIceUrls(raw?: string): string[] {
  if (!raw || typeof raw !== 'string') return [];
  const seen = new Set<string>();
  const valid: string[] = [];
  for (const part of raw.split(/[\s,;]+/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (!/^(stuns?|turns?):/i.test(trimmed)) continue;
    if (!seen.has(trimmed)) {
      seen.add(trimmed);
      valid.push(trimmed);
    }
  }
  return valid;
}

/**
 * Construit la configuration ICE côté serveur à partir des variables d'environnement.
 * - Par défaut (budget 0 FCFA) : STUN gratuit uniquement.
 * - TURN éphémère (TURN REST API HMAC-SHA1, ex: coturn use-auth-secret) si TURN_SHARED_SECRET est défini.
 * - TURN statique si TURN_USERNAME et TURN_CREDENTIAL sont définis.
 * Aucun secret n'est jamais journalisé ni exposé dans /api/call/status.
 */
export function buildIceServersFromEnv(
  env: Record<string, string | undefined> = process.env,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): IceConfigResult {
  const baseStun: ServerIceServerEntry[] = FREE_STUN_ICE_SERVERS.map((s) => ({
    urls: s.urls,
  }));

  const turnUrls = parseIceUrls(env.TURN_URLS).filter((u) =>
    /^turns?:/i.test(u)
  );
  const extraStunUrls = parseIceUrls(env.TURN_URLS).filter((u) =>
    /^stuns?:/i.test(u)
  );
  const combinedStun: ServerIceServerEntry[] = [...baseStun];
  for (const stunUrl of extraStunUrls) {
    if (!combinedStun.some((entry) => entry.urls === stunUrl)) {
      combinedStun.push({ urls: stunUrl });
    }
  }

  if (turnUrls.length === 0) {
    return {
      iceServers: combinedStun,
      turnConfigured: false,
      mode: 'stun-only',
      ttlSeconds: null,
    };
  }

  const sharedSecret = typeof env.TURN_SHARED_SECRET === 'string'
    ? env.TURN_SHARED_SECRET.trim()
    : '';
  if (sharedSecret.length >= 8) {
    const rawTtl = Number.parseInt(String(env.TURN_CREDENTIAL_TTL_SECONDS || '3600'), 10);
    const ttlSeconds = Number.isFinite(rawTtl)
      ? Math.max(300, Math.min(86_400, rawTtl))
      : 3600;
    const expiry = Math.floor(nowSeconds) + ttlSeconds;
    const nonce = crypto.randomBytes(6).toString('hex');
    const username = `${expiry}:${nonce}`;
    const credential = crypto
      .createHmac('sha1', sharedSecret)
      .update(username)
      .digest('base64');

    return {
      iceServers: [
        ...combinedStun,
        {
          urls: turnUrls,
          username,
          credential,
        },
      ],
      turnConfigured: true,
      mode: 'turn-ephemeral',
      ttlSeconds,
    };
  }

  const staticUsername = typeof env.TURN_USERNAME === 'string' ? env.TURN_USERNAME.trim() : '';
  const staticCredential = typeof env.TURN_CREDENTIAL === 'string' ? env.TURN_CREDENTIAL.trim() : '';
  if (staticUsername && staticCredential) {
    return {
      iceServers: [
        ...combinedStun,
        {
          urls: turnUrls,
          username: staticUsername,
          credential: staticCredential,
        },
      ],
      turnConfigured: true,
      mode: 'turn-static',
      ttlSeconds: null,
    };
  }

  // URLs TURN fournies mais sans identifiants valides -> repli honnête sur STUN seul
  return {
    iceServers: combinedStun,
    turnConfigured: false,
    mode: 'stun-only',
    ttlSeconds: null,
  };
}

export function summarizeIceStatus(
  env: Record<string, string | undefined> = process.env
): { turnConfigured: boolean; stunOnly: boolean; mode: IceRelayMode; serverCount: number } {
  const turnUrls = parseIceUrls(env.TURN_URLS).filter((u) => /^turns?:/i.test(u));
  const sharedSecret = typeof env.TURN_SHARED_SECRET === 'string'
    ? env.TURN_SHARED_SECRET.trim()
    : '';
  const staticUsername = typeof env.TURN_USERNAME === 'string' ? env.TURN_USERNAME.trim() : '';
  const staticCredential = typeof env.TURN_CREDENTIAL === 'string' ? env.TURN_CREDENTIAL.trim() : '';

  if (turnUrls.length > 0 && sharedSecret.length >= 8) {
    return {
      turnConfigured: true,
      stunOnly: false,
      mode: 'turn-ephemeral',
      serverCount: FREE_STUN_ICE_SERVERS.length + turnUrls.length,
    };
  }
  if (turnUrls.length > 0 && staticUsername && staticCredential) {
    return {
      turnConfigured: true,
      stunOnly: false,
      mode: 'turn-static',
      serverCount: FREE_STUN_ICE_SERVERS.length + turnUrls.length,
    };
  }
  return {
    turnConfigured: false,
    stunOnly: true,
    mode: 'stun-only',
    serverCount: FREE_STUN_ICE_SERVERS.length,
  };
}

export interface DecodedWsFrame {
  fin: boolean;
  opcode: number;
  payload: Buffer;
}

export interface FrameDecoderState {
  buffer: Buffer;
  fragmentOpcode: number | null;
  fragments: Buffer[];
  totalFragmentBytes: number;
}

export interface PublicPeerSummary {
  peerId: string;
  displayName: string;
  city: string;
  ecoMode: boolean;
  busy: boolean;
  reconnecting: boolean;
  connectedAt: string;
}

export interface SignalingStats {
  onlinePeers: number;
  activeCalls: number;
  ringingCalls: number;
}

export interface SignalingTransport {
  sendJson: (payload: Record<string, unknown>) => void;
  close: (code?: number, reason?: string) => void;
  ping?: () => void;
  isOpen: () => boolean;
}

const AFRI_ID_REGEX = /^AFRI-[A-Z0-9]{6}$/;

function sanitizeAllowedPeerIds(raw: unknown): Set<string> {
  const result = new Set<string>();
  if (!Array.isArray(raw)) return result;
  for (const entry of raw.slice(0, 100)) {
    if (typeof entry !== 'string') continue;
    const cleaned = entry.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (AFRI_ID_REGEX.test(cleaned)) {
      result.add(cleaned);
    }
  }
  return result;
}

interface InternalPeerSession {
  peerId: string;
  sessionToken: string;
  profileSecret?: string;
  displayName: string;
  city: string;
  ecoMode: boolean;
  contactsOnly: boolean;
  allowedContactIds: Set<string>;
  connectedAt: string;
  transport: SignalingTransport | null;
  lastPongAt: number;
  rateWindowStart: number;
  rateCount: number;
  activeCallId: string | null;
  reconnecting: boolean;
  graceTimer: ReturnType<typeof setTimeout> | null;
}

interface InternalCallSession {
  callId: string;
  callerPeerId: string;
  calleePeerId: string;
  mediaType: 'audio' | 'video';
  state: 'ringing' | 'active';
  createdAt: number;
}

export function sanitizeSignalingText(value: unknown, fallback: string, maxLen = 48): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

export function computeWebSocketAcceptKey(secWebSocketKey: string): string {
  return crypto
    .createHash('sha1')
    .update(`${secWebSocketKey.trim()}${WS_MAGIC_GUID}`, 'utf8')
    .digest('base64');
}

export function encodeWebSocketFrame(opcode: number, payload: Buffer | string = Buffer.alloc(0)): Buffer {
  const data = typeof payload === 'string' ? Buffer.from(payload, 'utf8') : payload;
  const len = data.length;
  let header: Buffer;

  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = len;
  } else if (len <= 0xffff) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }

  return Buffer.concat([header, data]);
}

export function encodeWebSocketCloseFrame(code = 1000, reason = ''): Buffer {
  const reasonBuf = Buffer.from(reason.slice(0, 100), 'utf8');
  const payload = Buffer.alloc(2 + reasonBuf.length);
  payload.writeUInt16BE(code, 0);
  reasonBuf.copy(payload, 2);
  return encodeWebSocketFrame(0x8, payload);
}

export function createFrameDecoderState(): FrameDecoderState {
  return {
    buffer: Buffer.alloc(0),
    fragmentOpcode: null,
    fragments: [],
    totalFragmentBytes: 0,
  };
}

export function decodeWebSocketFrames(
  chunk: Buffer,
  state: FrameDecoderState
): {
  messages: Array<{ opcode: number; payload: Buffer }>;
  controlFrames: DecodedWsFrame[];
  closeCode?: number;
  protocolError?: string;
} {
  state.buffer = state.buffer.length > 0 ? Buffer.concat([state.buffer, chunk]) : chunk;
  const messages: Array<{ opcode: number; payload: Buffer }> = [];
  const controlFrames: DecodedWsFrame[] = [];

  while (state.buffer.length >= 2) {
    const b0 = state.buffer[0];
    const b1 = state.buffer[1];
    const fin = (b0 & 0x80) !== 0;
    const rsv = b0 & 0x70;
    const opcode = b0 & 0x0f;
    const masked = (b1 & 0x80) !== 0;
    let payloadLen = b1 & 0x7f;
    let offset = 2;

    if (rsv !== 0) {
      return { messages, controlFrames, closeCode: 1002, protocolError: 'Unsupported RSV bits' };
    }
    if (!masked) {
      return { messages, controlFrames, closeCode: 1002, protocolError: 'Client frames must be masked' };
    }

    if (payloadLen === 126) {
      if (state.buffer.length < offset + 2) break;
      payloadLen = state.buffer.readUInt16BE(offset);
      offset += 2;
    } else if (payloadLen === 127) {
      if (state.buffer.length < offset + 8) break;
      const bigLen = state.buffer.readBigUInt64BE(offset);
      if (bigLen > BigInt(MAX_SIGNALING_FRAME_BYTES)) {
        return { messages, controlFrames, closeCode: 1009, protocolError: 'Frame too large' };
      }
      payloadLen = Number(bigLen);
      offset += 8;
    }

    if (payloadLen > MAX_SIGNALING_FRAME_BYTES) {
      return { messages, controlFrames, closeCode: 1009, protocolError: 'Payload exceeds limit' };
    }

    const maskSize = 4;
    if (state.buffer.length < offset + maskSize + payloadLen) {
      break;
    }

    const maskKey = state.buffer.subarray(offset, offset + 4);
    offset += 4;
    const rawPayload = state.buffer.subarray(offset, offset + payloadLen);
    const unmasked = Buffer.alloc(payloadLen);
    for (let i = 0; i < payloadLen; i += 1) {
      unmasked[i] = rawPayload[i] ^ maskKey[i & 3];
    }

    state.buffer = state.buffer.subarray(offset + payloadLen);

    // Control frames (0x8 close, 0x9 ping, 0xA pong)
    if (opcode >= 0x8) {
      if (!fin || payloadLen > 125) {
        return { messages, controlFrames, closeCode: 1002, protocolError: 'Invalid control frame' };
      }
      controlFrames.push({ fin, opcode, payload: unmasked });
      continue;
    }

    // Data frames (0x0 continuation, 0x1 text, 0x2 binary)
    if (opcode === 0x0) {
      if (state.fragmentOpcode === null) {
        return { messages, controlFrames, closeCode: 1002, protocolError: 'Unexpected continuation frame' };
      }
      state.totalFragmentBytes += unmasked.length;
      if (state.totalFragmentBytes > MAX_SIGNALING_FRAME_BYTES) {
        return { messages, controlFrames, closeCode: 1009, protocolError: 'Message exceeds limit' };
      }
      state.fragments.push(unmasked);
      if (fin) {
        const full = Buffer.concat(state.fragments);
        const msgOpcode = state.fragmentOpcode;
        state.fragmentOpcode = null;
        state.fragments = [];
        state.totalFragmentBytes = 0;
        messages.push({ opcode: msgOpcode, payload: full });
      }
    } else if (opcode === 0x1 || opcode === 0x2) {
      if (state.fragmentOpcode !== null) {
        return { messages, controlFrames, closeCode: 1002, protocolError: 'Fragmented frame interrupted' };
      }
      if (fin) {
        messages.push({ opcode, payload: unmasked });
      } else {
        state.fragmentOpcode = opcode;
        state.fragments = [unmasked];
        state.totalFragmentBytes = unmasked.length;
      }
    } else {
      return { messages, controlFrames, closeCode: 1003, protocolError: 'Unsupported opcode' };
    }
  }

  return { messages, controlFrames };
}

function generateAfriCallId(existingIds: Set<string>): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const bytes = crypto.randomBytes(6);
    let suffix = '';
    for (let i = 0; i < 6; i += 1) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
    const candidate = `AFRI-${suffix.slice(0, 3)}${suffix.slice(3)}`;
    if (!existingIds.has(candidate)) {
      return candidate;
    }
  }
  return `AFRI-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function tokensMatch(expected: string, provided: string): boolean {
  if (!expected || !provided || expected.length !== provided.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(provided, 'utf8'));
  } catch {
    return false;
  }
}

export class CallSignalingHub {
  private peers = new Map<string, InternalPeerSession>();
  private calls = new Map<string, InternalCallSession>();
  private transportToPeerId = new Map<SignalingTransport, string>();
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private graceMs: number;

  constructor(options?: { heartbeatIntervalMs?: number; graceMs?: number }) {
    this.graceMs = options?.graceMs ?? PEER_RECONNECT_GRACE_MS;
    const heartbeatMs = options?.heartbeatIntervalMs ?? 25_000;
    if (heartbeatMs > 0) {
      this.heartbeatTimer = setInterval(() => this.runHeartbeat(), heartbeatMs);
      this.heartbeatTimer.unref?.();
    }
  }

  public dispose(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const peer of this.peers.values()) {
      if (peer.graceTimer) clearTimeout(peer.graceTimer);
      peer.transport?.close(1001, 'Server shutting down');
    }
    this.peers.clear();
    this.calls.clear();
    this.transportToPeerId.clear();
  }

  public getStats(): SignalingStats {
    let activeCalls = 0;
    let ringingCalls = 0;
    for (const call of this.calls.values()) {
      if (call.state === 'active') activeCalls += 1;
      else ringingCalls += 1;
    }
    return {
      onlinePeers: this.peers.size,
      activeCalls,
      ringingCalls,
    };
  }

  public getPublicPeers(): PublicPeerSummary[] {
    const result: PublicPeerSummary[] = [];
    for (const peer of this.peers.values()) {
      result.push({
        peerId: peer.peerId,
        displayName: peer.displayName,
        city: peer.city,
        ecoMode: peer.ecoMode,
        busy: Boolean(peer.activeCallId),
        reconnecting: peer.reconnecting,
        connectedAt: peer.connectedAt,
      });
    }
    return result;
  }

  public updatePeerDisplayName(peerId: string, displayName: string): void {
    const peer = this.peers.get(peerId);
    if (peer && displayName) {
      peer.displayName = sanitizeSignalingText(displayName, peer.displayName, 48);
      this.broadcastPeersList();
    }
  }

  public notifyVoiceNote(note: {
    id: string;
    senderId: string;
    senderName: string;
    receiverId: string;
    duration: number;
    caption?: string;
    createdAt: string;
  }): number {
    const packet = {
      type: 'voice:note',
      id: note.id,
      senderId: note.senderId,
      senderName: sanitizeSignalingText(note.senderName, 'Utilisateur', 48),
      receiverId: note.receiverId,
      duration: note.duration,
      caption: typeof note.caption === 'string' ? note.caption.slice(0, 140) : '',
      createdAt: note.createdAt,
    };

    let notified = 0;
    const seen = new Set<string>();
    const targetIds =
      note.receiverId === 'general'
        ? Array.from(this.peers.keys())
        : [note.receiverId, note.senderId];

    for (const pid of targetIds) {
      if (!pid || seen.has(pid)) continue;
      seen.add(pid);
      const peer = this.peers.get(pid);
      if (peer?.transport?.isOpen()) {
        peer.transport.sendJson(packet);
        notified += 1;
      }
    }
    return notified;
  }

  public notifyMessageDeleted(payload: {
    messageId: string | number;
    recipientId: string;
    senderId: string;
  }): number {
    const packet = {
      type: 'chat:delete',
      messageId: payload.messageId,
      recipientId: payload.recipientId,
      senderId: payload.senderId,
    };

    let notified = 0;
    if (payload.recipientId === 'general') {
      for (const peer of this.peers.values()) {
        if (peer.transport?.isOpen()) {
          peer.transport.sendJson(packet);
          notified += 1;
        }
      }
      return notified;
    }

    const seen = new Set<string>();
    for (const pid of [payload.recipientId, payload.senderId]) {
      if (!pid || seen.has(pid)) continue;
      seen.add(pid);
      const peer = this.peers.get(pid);
      if (peer?.transport?.isOpen()) {
        peer.transport.sendJson(packet);
        notified += 1;
      }
    }
    return notified;
  }

  public notifyMessagesRead(payload: {
    senderId: string;
    recipientId: string;
    readAt: string;
    messageIds?: Array<number | string>;
  }): number {
    const packet = {
      type: 'message_read',
      senderId: payload.senderId,
      recipientId: payload.recipientId,
      readAt: payload.readAt,
      ...(Array.isArray(payload.messageIds) ? { messageIds: payload.messageIds } : {}),
    };

    let notified = 0;
    const seen = new Set<string>();
    for (const pid of [payload.senderId, payload.recipientId]) {
      const normalized = (pid || '').trim().toUpperCase();
      if (!normalized || seen.has(normalized)) continue;
      seen.add(normalized);
      const peer = this.peers.get(normalized);
      if (peer?.transport?.isOpen()) {
        peer.transport.sendJson(packet);
        notified += 1;
      }
    }
    return notified;
  }

  public notifyConversationCleared(payload: {
    recipientId: string;
    clearedBy: string;
  }): number {
    const packet = {
      type: 'chat:clear',
      recipientId: payload.recipientId,
      clearedBy: payload.clearedBy,
    };

    let notified = 0;
    if (payload.recipientId === 'general') {
      for (const peer of this.peers.values()) {
        if (peer.transport?.isOpen()) {
          peer.transport.sendJson(packet);
          notified += 1;
        }
      }
      return notified;
    }

    const seen = new Set<string>();
    for (const pid of [payload.recipientId, payload.clearedBy]) {
      if (!pid || seen.has(pid)) continue;
      seen.add(pid);
      const peer = this.peers.get(pid);
      if (peer?.transport?.isOpen()) {
        peer.transport.sendJson(packet);
        notified += 1;
      }
    }
    return notified;
  }

  public handlePong(transport: SignalingTransport): void {
    const peerId = this.transportToPeerId.get(transport);
    if (!peerId) return;
    const peer = this.peers.get(peerId);
    if (peer) {
      peer.lastPongAt = Date.now();
    }
  }

  public handleDisconnect(transport: SignalingTransport): void {
    const peerId = this.transportToPeerId.get(transport);
    this.transportToPeerId.delete(transport);
    if (!peerId) return;
    const peer = this.peers.get(peerId);
    if (!peer || peer.transport !== transport) return;

    peer.transport = null;

    if (peer.activeCallId) {
      const call = this.calls.get(peer.activeCallId);
      if (call) {
        const otherPeerId =
          call.callerPeerId === peerId ? call.calleePeerId : call.callerPeerId;
        const otherPeer = this.peers.get(otherPeerId);
        peer.reconnecting = true;

        if (call.state === 'ringing' && call.callerPeerId === peerId) {
          // L'appelant a fermé avant la réponse : annulation immédiate
          this.terminateCall(call.callId, peerId, 'caller_disconnected');
          this.removePeer(peerId);
          return;
        }

        otherPeer?.transport?.sendJson({
          type: 'call:peer-reconnecting',
          callId: call.callId,
          peerId,
          graceSeconds: Math.round(this.graceMs / 1000),
        });

        this.broadcastPeersList();

        if (peer.graceTimer) clearTimeout(peer.graceTimer);
        peer.graceTimer = setTimeout(() => {
          const stale = this.peers.get(peerId);
          if (!stale || stale.transport) return;
          if (stale.activeCallId) {
            this.terminateCall(stale.activeCallId, peerId, 'network_lost');
          }
          this.removePeer(peerId);
        }, this.graceMs);
        peer.graceTimer.unref?.();
        return;
      }
    }

    this.removePeer(peerId);
  }

  public handleRawMessage(transport: SignalingTransport, rawText: string): void {
    let parsed: Record<string, unknown>;
    try {
      const value = JSON.parse(rawText);
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        transport.sendJson({ type: 'error', code: 'INVALID_JSON', message: 'Payload JSON invalide.' });
        return;
      }
      parsed = value as Record<string, unknown>;
    } catch {
      transport.sendJson({ type: 'error', code: 'INVALID_JSON', message: 'Format JSON invalide.' });
      return;
    }

    const msgType = typeof parsed.type === 'string' ? parsed.type : '';

    if (msgType === 'register') {
      this.handleRegister(transport, parsed);
      return;
    }

    const senderPeerId = this.transportToPeerId.get(transport);
    if (!senderPeerId) {
      transport.sendJson({
        type: 'error',
        code: 'UNAUTHORIZED',
        message: 'Enregistrement AFRI CALL requis avant toute signalisation.',
      });
      return;
    }

    const sender = this.peers.get(senderPeerId);
    if (!sender) return;

    // Rate limiting par connexion
    const now = Date.now();
    if (now - sender.rateWindowStart > SIGNALING_RATE_WINDOW_MS) {
      sender.rateWindowStart = now;
      sender.rateCount = 0;
    }
    sender.rateCount += 1;
    if (sender.rateCount > SIGNALING_RATE_MAX_MSGS) {
      transport.sendJson({
        type: 'error',
        code: 'RATE_LIMITED',
        message: 'Trop de messages de signalisation. Patientez quelques secondes.',
      });
      return;
    }
    sender.lastPongAt = now;

    switch (msgType) {
      case 'ping':
        transport.sendJson({ type: 'pong', ts: now });
        break;
      case 'profile:update':
        sender.displayName = sanitizeSignalingText(parsed.displayName, sender.displayName, 48);
        sender.city = sanitizeSignalingText(parsed.city, sender.city, 48);
        if (typeof parsed.ecoMode === 'boolean') sender.ecoMode = parsed.ecoMode;
        if (typeof parsed.contactsOnly === 'boolean') sender.contactsOnly = parsed.contactsOnly;
        if (parsed.allowedContactIds !== undefined) {
          sender.allowedContactIds = sanitizeAllowedPeerIds(parsed.allowedContactIds);
        }
        this.broadcastPeersList();
        break;
      case 'profile:regenerate':
        this.handleRegeneratePeerId(sender, parsed.requestedPeerId);
        break;
      case 'peers:refresh':
        this.sendPeersListTo(sender);
        break;
      case 'call:offer':
        this.handleCallOffer(sender, parsed);
        break;
      case 'call:answer':
        this.handleCallAnswer(sender, parsed);
        break;
      case 'call:ice':
        this.handleCallIce(sender, parsed);
        break;
      case 'call:renegotiate':
        this.handleCallRenegotiate(sender, parsed);
        break;
      case 'call:reject':
        this.handleCallReject(sender, parsed);
        break;
      case 'call:hangup':
        this.handleCallHangup(sender, parsed);
        break;
      case 'chat:message':
        this.handleChatWebSocketMessage(sender, parsed);
        break;
      case 'message_read': {
        const targetSenderId =
          typeof parsed.senderId === 'string' ? parsed.senderId.trim().toUpperCase() : '';
        if (!targetSenderId || targetSenderId === 'GENERAL') break;
        const readAt =
          typeof parsed.readAt === 'string' && parsed.readAt.trim()
            ? parsed.readAt.trim()
            : new Date().toISOString();
        const messageIds = Array.isArray(parsed.messageIds)
          ? parsed.messageIds.filter(
              (id): id is number | string => typeof id === 'number' || typeof id === 'string'
            )
          : undefined;
        this.notifyMessagesRead({
          senderId: targetSenderId,
          recipientId: sender.peerId,
          readAt,
          messageIds,
        });
        break;
      }
      default:
        transport.sendJson({
          type: 'error',
          code: 'UNKNOWN_MESSAGE',
          message: 'Type de message de signalisation inconnu.',
        });
    }
  }

  private handleChatWebSocketMessage(
    sender: InternalPeerSession,
    payload: Record<string, unknown>
  ): void {
    const recipientId =
      typeof payload.recipientId === 'string' ? payload.recipientId.trim() : 'general';
    const text = typeof payload.text === 'string' ? payload.text.trim().slice(0, 2000) : '';
    if (!text) return;

    const msgId =
      typeof payload.id === 'number' || (typeof payload.id === 'string' && payload.id.trim())
        ? payload.id
        : undefined;
    const chatPacket = {
      type: 'chat:message',
      ...(msgId !== undefined ? { id: msgId } : {}),
      senderId: sender.peerId,
      senderName: sender.displayName,
      recipientId,
      text,
      createdAt: new Date().toISOString(),
    };

    if (recipientId === 'general') {
      for (const peer of this.peers.values()) {
        if (peer.transport?.isOpen()) {
          peer.transport.sendJson(chatPacket);
        }
      }
    } else {
      const target = this.peers.get(recipientId);
      if (target?.transport?.isOpen()) {
        target.transport.sendJson(chatPacket);
      }
      sender.transport?.sendJson(chatPacket);
    }
  }

  private handleRegeneratePeerId(sender: InternalPeerSession, requestedRaw?: unknown): void {
    if (sender.activeCallId) {
      sender.transport?.sendJson({
        type: 'call:error',
        code: 'BUSY',
        message: 'Terminez l’appel en cours avant de régénérer votre identifiant AFRI CALL.',
      });
      return;
    }
    const oldPeerId = sender.peerId;
    const requestedClean =
      typeof requestedRaw === 'string'
        ? requestedRaw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '')
        : '';
    const canUseRequested =
      Boolean(requestedClean) &&
      AFRI_ID_REGEX.test(requestedClean) &&
      requestedClean !== oldPeerId &&
      !this.peers.has(requestedClean);

    const existingKeys = new Set(this.peers.keys());
    existingKeys.add(oldPeerId);
    const nextPeerId = canUseRequested ? requestedClean : generateAfriCallId(existingKeys);

    this.peers.delete(oldPeerId);
    sender.peerId = nextPeerId;
    this.peers.set(nextPeerId, sender);
    if (sender.transport) {
      this.transportToPeerId.set(sender.transport, nextPeerId);
    }

    sender.transport?.sendJson({
      type: 'profile:regenerated',
      peerId: nextPeerId,
      previousPeerId: oldPeerId,
      sessionToken: sender.sessionToken,
      peers: this.getPublicPeers(),
    });

    this.broadcastPeersList();
  }

  private handleRegister(transport: SignalingTransport, payload: Record<string, unknown>): void {
    const existingBoundPeerId = this.transportToPeerId.get(transport);
    if (existingBoundPeerId) {
      const existing = this.peers.get(existingBoundPeerId);
      if (existing) {
        existing.displayName = sanitizeSignalingText(payload.displayName, existing.displayName, 48);
        existing.city = sanitizeSignalingText(payload.city, existing.city, 48);
        existing.ecoMode = Boolean(payload.ecoMode);
        if (typeof payload.contactsOnly === 'boolean') {
          existing.contactsOnly = payload.contactsOnly;
        }
        if (payload.allowedContactIds !== undefined) {
          existing.allowedContactIds = sanitizeAllowedPeerIds(payload.allowedContactIds);
        }
        this.sendPeersListTo(existing);
        this.broadcastPeersList();
        return;
      }
    }

    const displayName = sanitizeSignalingText(payload.displayName, 'Utilisateur AFRINEXIA', 48);
    const city = sanitizeSignalingText(payload.city, 'Brazzaville', 48);
    const ecoMode = Boolean(payload.ecoMode);
    const contactsOnly = Boolean(payload.contactsOnly);
    const allowedContactIds = sanitizeAllowedPeerIds(payload.allowedContactIds);
    const requestedPeerIdRaw =
      typeof payload.requestedPeerId === 'string'
        ? payload.requestedPeerId.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '')
        : '';
    const requestedPeerId = AFRI_ID_REGEX.test(requestedPeerIdRaw) ? requestedPeerIdRaw : '';
    const sessionToken =
      typeof payload.sessionToken === 'string' ? payload.sessionToken.trim() : '';
    const profileSecret =
      typeof payload.profileSecret === 'string' && payload.profileSecret.trim().length >= 12
        ? payload.profileSecret.trim()
        : undefined;

    // Reconnexion sécurisée sur session existante (par sessionToken ou profileSecret)
    if (requestedPeerId) {
      const candidate = this.peers.get(requestedPeerId);
      const tokenAuthorized = Boolean(sessionToken && candidate && tokensMatch(candidate.sessionToken, sessionToken));
      const secretAuthorized = Boolean(
        profileSecret && candidate?.profileSecret && tokensMatch(candidate.profileSecret, profileSecret)
      );
      if (candidate && (tokenAuthorized || secretAuthorized)) {
        if (candidate.graceTimer) {
          clearTimeout(candidate.graceTimer);
          candidate.graceTimer = null;
        }
        if (candidate.transport && candidate.transport !== transport) {
          this.transportToPeerId.delete(candidate.transport);
          candidate.transport.close(1000, 'Replaced by reconnected session');
        }
        candidate.transport = transport;
        candidate.reconnecting = false;
        candidate.lastPongAt = Date.now();
        candidate.displayName = displayName;
        candidate.city = city;
        candidate.ecoMode = ecoMode;
        if (typeof payload.contactsOnly === 'boolean') {
          candidate.contactsOnly = contactsOnly;
        }
        if (payload.allowedContactIds !== undefined) {
          candidate.allowedContactIds = allowedContactIds;
        }
        if (profileSecret) {
          candidate.profileSecret = profileSecret;
        }
        this.transportToPeerId.set(transport, candidate.peerId);

        transport.sendJson({
          type: 'registered',
          peerId: candidate.peerId,
          sessionToken: candidate.sessionToken,
          reclaimed: true,
          stunServers: FREE_STUN_ICE_SERVERS,
          turnConfigured: summarizeIceStatus().turnConfigured,
          reconnectGraceSeconds: Math.round(this.graceMs / 1000),
          peers: this.getPublicPeers(),
        });

        if (candidate.activeCallId) {
          const activeCall = this.calls.get(candidate.activeCallId);
          if (activeCall) {
            const otherId =
              activeCall.callerPeerId === candidate.peerId
                ? activeCall.calleePeerId
                : activeCall.callerPeerId;
            this.peers.get(otherId)?.transport?.sendJson({
              type: 'call:peer-reconnected',
              callId: activeCall.callId,
              peerId: candidate.peerId,
            });
          }
        }
        this.broadcastPeersList();
        return;
      }
    }

    if (this.peers.size >= MAX_CONNECTED_PEERS) {
      transport.sendJson({
        type: 'error',
        code: 'CAPACITY_REACHED',
        message: 'Serveur de signalisation complet temporairement.',
      });
      transport.close(1013, 'Server busy');
      return;
    }

    // Attribuer l'ID permanent demandé s'il n'est pas déjà occupé par une session active
    const canUseRequestedPermanentId =
      Boolean(requestedPeerId) && !this.peers.has(requestedPeerId);
    const peerId = canUseRequestedPermanentId
      ? requestedPeerId
      : generateAfriCallId(new Set(this.peers.keys()));
    const newToken = crypto.randomBytes(24).toString('hex');
    const now = Date.now();

    const session: InternalPeerSession = {
      peerId,
      sessionToken: newToken,
      profileSecret,
      displayName,
      city,
      ecoMode,
      contactsOnly,
      allowedContactIds,
      connectedAt: new Date(now).toISOString(),
      transport,
      lastPongAt: now,
      rateWindowStart: now,
      rateCount: 0,
      activeCallId: null,
      reconnecting: false,
      graceTimer: null,
    };

    this.peers.set(peerId, session);
    this.transportToPeerId.set(transport, peerId);

    transport.sendJson({
      type: 'registered',
      peerId,
      sessionToken: newToken,
      reclaimed: false,
      stunServers: FREE_STUN_ICE_SERVERS,
      turnConfigured: summarizeIceStatus().turnConfigured,
      reconnectGraceSeconds: Math.round(this.graceMs / 1000),
      peers: this.getPublicPeers(),
    });

    this.broadcastPeersList();
  }

  private handleCallOffer(sender: InternalPeerSession, payload: Record<string, unknown>): void {
    const targetPeerId =
      typeof payload.targetPeerId === 'string' ? payload.targetPeerId.trim().toUpperCase() : '';
    const mediaType = payload.mediaType === 'video' ? 'video' : 'audio';
    const sdp = payload.sdp as { type?: unknown; sdp?: unknown } | undefined;

    if (!targetPeerId || targetPeerId === sender.peerId) {
      sender.transport?.sendJson({
        type: 'call:error',
        code: 'INVALID_TARGET',
        message: 'Identifiant AFRI CALL du correspondant invalide.',
      });
      return;
    }

    if (
      !sdp ||
      typeof sdp !== 'object' ||
      sdp.type !== 'offer' ||
      typeof sdp.sdp !== 'string' ||
      sdp.sdp.length === 0 ||
      sdp.sdp.length > 32_000
    ) {
      sender.transport?.sendJson({
        type: 'call:error',
        code: 'INVALID_SDP',
        message: 'Offre SDP WebRTC invalide.',
      });
      return;
    }

    if (sender.activeCallId) {
      sender.transport?.sendJson({
        type: 'call:error',
        code: 'CALLER_BUSY',
        message: 'Vous avez déjà un appel en cours.',
      });
      return;
    }

    const target = this.peers.get(targetPeerId);
    if (!target || !target.transport || !target.transport.isOpen()) {
      sender.transport?.sendJson({
        type: 'call:error',
        code: 'PEER_OFFLINE',
        targetPeerId,
        message: `Le correspondant ${targetPeerId} n'est pas connecté en ligne sur AFRI CALL.`,
      });
      return;
    }

    if (target.contactsOnly && !target.allowedContactIds.has(sender.peerId)) {
      sender.transport?.sendJson({
        type: 'call:error',
        code: 'CONTACTS_ONLY',
        targetPeerId,
        message: `${target.displayName} n’autorise que les appels provenant de ses contacts enregistrés.`,
      });
      return;
    }

    if (target.activeCallId) {
      sender.transport?.sendJson({
        type: 'call:busy',
        targetPeerId,
        targetName: target.displayName,
        message: `${target.displayName} est déjà en communication.`,
      });
      return;
    }

    const callId = `call-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const call: InternalCallSession = {
      callId,
      callerPeerId: sender.peerId,
      calleePeerId: target.peerId,
      mediaType,
      state: 'ringing',
      createdAt: Date.now(),
    };

    this.calls.set(callId, call);
    sender.activeCallId = callId;
    target.activeCallId = callId;

    sender.transport?.sendJson({
      type: 'call:ringing',
      callId,
      targetPeerId: target.peerId,
      targetName: target.displayName,
      targetCity: target.city,
      mediaType,
    });

    target.transport.sendJson({
      type: 'call:incoming',
      callId,
      fromPeerId: sender.peerId,
      fromName: sender.displayName,
      fromCity: sender.city,
      ecoMode: sender.ecoMode,
      mediaType,
      sdp: { type: 'offer', sdp: sdp.sdp },
    });

    this.broadcastPeersList();
  }

  private handleCallAnswer(sender: InternalPeerSession, payload: Record<string, unknown>): void {
    const callId = typeof payload.callId === 'string' ? payload.callId : '';
    const sdp = payload.sdp as { type?: unknown; sdp?: unknown } | undefined;
    const call = this.calls.get(callId);

    if (!call || call.calleePeerId !== sender.peerId) {
      sender.transport?.sendJson({
        type: 'call:error',
        code: 'CALL_NOT_FOUND',
        message: 'Appel introuvable ou accès non autorisé.',
      });
      return;
    }

    if (
      !sdp ||
      typeof sdp !== 'object' ||
      sdp.type !== 'answer' ||
      typeof sdp.sdp !== 'string' ||
      sdp.sdp.length === 0 ||
      sdp.sdp.length > 32_000
    ) {
      sender.transport?.sendJson({
        type: 'call:error',
        code: 'INVALID_SDP',
        message: 'Réponse SDP WebRTC invalide.',
      });
      return;
    }

    call.state = 'active';
    const caller = this.peers.get(call.callerPeerId);
    caller?.transport?.sendJson({
      type: 'call:answer',
      callId: call.callId,
      fromPeerId: sender.peerId,
      fromName: sender.displayName,
      sdp: { type: 'answer', sdp: sdp.sdp },
    });
  }

  private handleCallIce(sender: InternalPeerSession, payload: Record<string, unknown>): void {
    const callId = typeof payload.callId === 'string' ? payload.callId : '';
    const call = this.calls.get(callId);
    if (!call || (call.callerPeerId !== sender.peerId && call.calleePeerId !== sender.peerId)) {
      return;
    }

    const candidate = payload.candidate as Record<string, unknown> | undefined;
    if (!candidate || typeof candidate !== 'object' || typeof candidate.candidate !== 'string') {
      return;
    }
    if (candidate.candidate.length > 4096) return;

    const otherPeerId =
      call.callerPeerId === sender.peerId ? call.calleePeerId : call.callerPeerId;
    const otherPeer = this.peers.get(otherPeerId);
    otherPeer?.transport?.sendJson({
      type: 'call:ice',
      callId: call.callId,
      fromPeerId: sender.peerId,
      candidate: {
        candidate: candidate.candidate,
        sdpMid: typeof candidate.sdpMid === 'string' ? candidate.sdpMid : null,
        sdpMLineIndex:
          typeof candidate.sdpMLineIndex === 'number' ? candidate.sdpMLineIndex : null,
      },
    });
  }

  private handleCallRenegotiate(
    sender: InternalPeerSession,
    payload: Record<string, unknown>
  ): void {
    const callId = typeof payload.callId === 'string' ? payload.callId : '';
    const call = this.calls.get(callId);
    if (!call || (call.callerPeerId !== sender.peerId && call.calleePeerId !== sender.peerId)) {
      return;
    }
    const sdp = payload.sdp as { type?: unknown; sdp?: unknown } | undefined;
    if (
      !sdp ||
      typeof sdp !== 'object' ||
      (sdp.type !== 'offer' && sdp.type !== 'answer') ||
      typeof sdp.sdp !== 'string' ||
      sdp.sdp.length === 0 ||
      sdp.sdp.length > 32_000
    ) {
      return;
    }

    const otherPeerId =
      call.callerPeerId === sender.peerId ? call.calleePeerId : call.callerPeerId;
    this.peers.get(otherPeerId)?.transport?.sendJson({
      type: 'call:renegotiate',
      callId: call.callId,
      fromPeerId: sender.peerId,
      sdp: { type: sdp.type, sdp: sdp.sdp },
    });
  }

  private handleCallReject(sender: InternalPeerSession, payload: Record<string, unknown>): void {
    const callId = typeof payload.callId === 'string' ? payload.callId : '';
    const call = this.calls.get(callId);
    if (!call || call.calleePeerId !== sender.peerId) return;

    const reason = sanitizeSignalingText(payload.reason, 'rejected_by_callee', 64);
    const caller = this.peers.get(call.callerPeerId);
    this.clearCallReferences(call);
    caller?.transport?.sendJson({
      type: 'call:rejected',
      callId,
      fromPeerId: sender.peerId,
      fromName: sender.displayName,
      reason,
    });
    this.broadcastPeersList();
  }

  private handleCallHangup(sender: InternalPeerSession, payload: Record<string, unknown>): void {
    const callId =
      typeof payload.callId === 'string' && payload.callId
        ? payload.callId
        : sender.activeCallId || '';
    if (!callId) return;
    const call = this.calls.get(callId);
    if (!call || (call.callerPeerId !== sender.peerId && call.calleePeerId !== sender.peerId)) {
      return;
    }
    const reason = sanitizeSignalingText(payload.reason, 'hangup', 64);
    this.terminateCall(call.callId, sender.peerId, reason);
  }

  private terminateCall(callId: string, initiatorPeerId: string, reason: string): void {
    const call = this.calls.get(callId);
    if (!call) return;
    const otherPeerId =
      call.callerPeerId === initiatorPeerId ? call.calleePeerId : call.callerPeerId;
    const otherPeer = this.peers.get(otherPeerId);
    this.clearCallReferences(call);
    otherPeer?.transport?.sendJson({
      type: 'call:hangup',
      callId,
      fromPeerId: initiatorPeerId,
      reason,
    });
    this.broadcastPeersList();
  }

  private clearCallReferences(call: InternalCallSession): void {
    this.calls.delete(call.callId);
    const caller = this.peers.get(call.callerPeerId);
    if (caller && caller.activeCallId === call.callId) caller.activeCallId = null;
    const callee = this.peers.get(call.calleePeerId);
    if (callee && callee.activeCallId === call.callId) callee.activeCallId = null;
  }

  private removePeer(peerId: string): void {
    const peer = this.peers.get(peerId);
    if (!peer) return;
    if (peer.graceTimer) clearTimeout(peer.graceTimer);
    this.peers.delete(peerId);
    this.broadcastPeersList();
  }

  private sendPeersListTo(peer: InternalPeerSession): void {
    peer.transport?.sendJson({
      type: 'peers:list',
      peers: this.getPublicPeers(),
    });
  }

  private broadcastPeersList(): void {
    const publicPeers = this.getPublicPeers();
    for (const peer of this.peers.values()) {
      if (peer.transport?.isOpen()) {
        peer.transport.sendJson({
          type: 'peers:list',
          peers: publicPeers,
        });
      }
    }
  }

  private runHeartbeat(): void {
    const now = Date.now();
    for (const peer of this.peers.values()) {
      if (!peer.transport || !peer.transport.isOpen()) continue;
      if (now - peer.lastPongAt > 65_000) {
        peer.transport.close(1001, 'Heartbeat timeout');
        this.handleDisconnect(peer.transport);
      } else {
        peer.transport.ping?.();
      }
    }
  }
}

export function attachCallSignalingToHttpServer(
  httpServer: http.Server,
  options?: { path?: string; hub?: CallSignalingHub }
): CallSignalingHub {
  const wsPath = options?.path || '/ws/call';
  const hub = options?.hub || new CallSignalingHub();

  httpServer.on('upgrade', (req: http.IncomingMessage, socket: Duplex, head: Buffer) => {
    const rawUrl = req.url || '/';
    let pathname = '/';
    try {
      pathname = new URL(rawUrl, 'http://localhost').pathname;
    } catch {
      pathname = rawUrl.split('?')[0];
    }

    if (pathname !== wsPath) {
      return;
    }

    const upgradeHeader = String(req.headers.upgrade || '').toLowerCase();
    const secKey = req.headers['sec-websocket-key'];
    if (upgradeHeader !== 'websocket' || typeof secKey !== 'string' || !secKey.trim()) {
      socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const acceptKey = computeWebSocketAcceptKey(secKey);
    const responseHeaders = [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${acceptKey}`,
      '',
      '',
    ].join('\r\n');

    const netSocket = socket as NetSocket;
    netSocket.setNoDelay?.(true);
    netSocket.setKeepAlive?.(true, 15_000);
    socket.write(responseHeaders);

    let closed = false;
    const decoder = createFrameDecoderState();

    const transport: SignalingTransport = {
      sendJson: (payload) => {
        if (closed || socket.destroyed) return;
        try {
          socket.write(encodeWebSocketFrame(0x1, JSON.stringify(payload)));
        } catch {
          // ignore write errors on closing sockets
        }
      },
      ping: () => {
        if (closed || socket.destroyed) return;
        try {
          socket.write(encodeWebSocketFrame(0x9, Buffer.from('afrinexia-hb')));
        } catch {
          // ignore
        }
      },
      close: (code = 1000, reason = '') => {
        if (closed) return;
        closed = true;
        try {
          if (!socket.destroyed) {
            socket.end(encodeWebSocketCloseFrame(code, reason));
          }
        } catch {
          socket.destroy();
        }
      },
      isOpen: () => !closed && !socket.destroyed,
    };

    const processChunk = (chunk: Buffer) => {
      if (closed || chunk.length === 0) return;
      const decoded = decodeWebSocketFrames(chunk, decoder);

      for (const ctrl of decoded.controlFrames) {
        if (ctrl.opcode === 0x8) {
          closed = true;
          try {
            if (!socket.destroyed) {
              socket.end(encodeWebSocketFrame(0x8, ctrl.payload.subarray(0, 2)));
            }
          } catch {
            socket.destroy();
          }
          hub.handleDisconnect(transport);
          return;
        }
        if (ctrl.opcode === 0x9) {
          hub.handlePong(transport);
          if (!closed && !socket.destroyed) {
            socket.write(encodeWebSocketFrame(0xA, ctrl.payload));
          }
        } else if (ctrl.opcode === 0xA) {
          hub.handlePong(transport);
        }
      }

      if (decoded.protocolError) {
        transport.close(decoded.closeCode || 1002, decoded.protocolError);
        hub.handleDisconnect(transport);
        return;
      }

      for (const msg of decoded.messages) {
        if (msg.opcode === 0x1) {
          hub.handleRawMessage(transport, msg.payload.toString('utf8'));
        }
      }
    };

    if (head && head.length > 0) {
      processChunk(head);
    }

    socket.on('data', (data: Buffer) => processChunk(data));
    socket.on('close', () => {
      if (!closed) {
        closed = true;
      }
      hub.handleDisconnect(transport);
    });
    socket.on('error', () => {
      if (!closed) {
        closed = true;
      }
      hub.handleDisconnect(transport);
    });
  });

  return hub;
}
