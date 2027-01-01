import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import { normalizePhoneDigits, phonesMatch } from './callHelpers.ts';

export const AFRI_CALL_ID_PATTERN = /^AFRI-[A-Z0-9]{6}$/;

export interface StoredCallProfile {
  afriCallId: string;
  secretHash: string;
  displayName: string;
  contactsOnly: boolean;
  allowedContactIds: string[];
  updatedAt: string;
}

export interface PublicCallProfilePayload {
  afriCallId: string;
  displayName: string;
  contactsOnly: boolean;
  allowedContactIds: string[];
  updatedAt: string;
  storageBackend: 'postgresql' | 'local-store';
}

export interface StoredVoiceNote {
  id: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  audioData: string | null;
  duration: number;
  caption: string;
  createdAt: string;
}

function hashProfileSecret(secret: string): string {
  return crypto.createHash('sha256').update(secret, 'utf8').digest('hex');
}

function hashesMatch(expectedHex: string, providedSecret: string): boolean {
  const providedHex = hashProfileSecret(providedSecret);
  if (expectedHex.length !== providedHex.length) return false;
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expectedHex, 'hex'),
      Buffer.from(providedHex, 'hex')
    );
  } catch {
    return false;
  }
}

export function normalizeAfriId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return AFRI_CALL_ID_PATTERN.test(cleaned) ? cleaned : '';
}

export function sanitizeDisplayName(raw: unknown, fallback = 'Visiteur AFRINEXIA'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
  return cleaned || fallback;
}

export function sanitizeAllowedIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out = new Set<string>();
  for (const item of raw.slice(0, 100)) {
    const id = normalizeAfriId(item);
    if (id) out.add(id);
  }
  return Array.from(out);
}

export class CallProfileStore {
  private profiles = new Map<string, StoredCallProfile>();
  private memoryMessages: Array<{
    id: number;
    senderId: string;
    senderName: string;
    recipientId: string;
    text: string;
    createdAt: string;
    readAt: string | null;
  }> = [];
  private nextMemoryMessageId = 1;
  private memoryVoiceNotes: StoredVoiceNote[] = [];
  private memoryUsers = new Map<
    string,
    {
      afriCallId: string;
      firstName: string;
      lastName: string;
      displayName: string;
      phone: string;
      email: string;
      category: string;
      updatedAt: string;
    }
  >();
  private filePath: string | null = null;
  private pool: Pool | null = null;
  private pgReady = false;

  constructor(options?: { filePath?: string | null; databaseUrl?: string | null }) {
    const dbUrl =
      typeof options?.databaseUrl === 'string'
        ? options.databaseUrl.trim()
        : (process.env.DATABASE_URL || '').trim();

    if (dbUrl) {
      const useSsl = !/localhost|127\.0\.0\.1/i.test(dbUrl);
      this.pool = new Pool({
        connectionString: dbUrl,
        ssl: useSsl ? { rejectUnauthorized: false } : undefined,
        max: 5,
        idleTimeoutMillis: 30_000,
      });
    }

    if (options?.filePath) {
      const baseDir = path.resolve(process.cwd());
      const resolved = path.resolve(options.filePath);
      if (resolved.startsWith(baseDir + path.sep) || resolved === baseDir) {
        this.filePath = resolved;
        this.loadFromDisk();
      }
    }
  }

  public async init(): Promise<void> {
    if (!this.pool) return;
    try {
      await this.pool.query(`
        CREATE TABLE IF NOT EXISTS afri_call_profiles (
          afri_call_id VARCHAR(16) PRIMARY KEY,
          secret_hash CHAR(64) NOT NULL,
          display_name VARCHAR(64) NOT NULL,
          contacts_only BOOLEAN NOT NULL DEFAULT FALSE,
          allowed_contact_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS messages (
          id SERIAL PRIMARY KEY,
          sender_id VARCHAR(32) NOT NULL,
          sender_name VARCHAR(64) NOT NULL,
          recipient_id VARCHAR(32) NOT NULL,
          text TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          read_at TIMESTAMPTZ NULL
        );

        ALTER TABLE messages
          ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ NULL;

        CREATE TABLE IF NOT EXISTS calls (
          id SERIAL PRIMARY KEY,
          call_id VARCHAR(64) NOT NULL,
          caller_id VARCHAR(32) NOT NULL,
          callee_id VARCHAR(32) NOT NULL,
          mode VARCHAR(32) NOT NULL,
          duration_seconds INT NOT NULL DEFAULT 0,
          outcome VARCHAR(32) NOT NULL,
          direction VARCHAR(32) NOT NULL,
          started_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          afri_call_id VARCHAR(32) UNIQUE NOT NULL,
          first_name VARCHAR(64) DEFAULT '',
          last_name VARCHAR(64) DEFAULT '',
          display_name VARCHAR(64) NOT NULL,
          phone VARCHAR(32) DEFAULT '',
          email VARCHAR(128) DEFAULT '',
          category VARCHAR(64) DEFAULT 'Particulier',
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS voice_notes (
          id VARCHAR(64) PRIMARY KEY,
          sender_id VARCHAR(32) NOT NULL,
          sender_name VARCHAR(64) NOT NULL,
          receiver_id VARCHAR(32) NOT NULL,
          audio_data TEXT,
          duration INT NOT NULL DEFAULT 5,
          caption TEXT DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS idx_voice_notes_sender_created
          ON voice_notes (sender_id, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_voice_notes_receiver_created
          ON voice_notes (receiver_id, created_at DESC);
      `);
      this.pgReady = true;
    } catch {
      this.pgReady = false;
    }
  }

  public async upsertUser(user: {
    afriCallId: string;
    firstName?: string;
    lastName?: string;
    displayName: string;
    phone?: string;
    email?: string;
    category?: string;
  }): Promise<boolean> {
    const updatedAt = new Date().toISOString();
    if (this.pool && this.pgReady) {
      try {
        await this.pool.query(
          `INSERT INTO users (afri_call_id, first_name, last_name, display_name, phone, email, category, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::timestamptz)
           ON CONFLICT (afri_call_id) DO UPDATE SET
             first_name = EXCLUDED.first_name,
             last_name = EXCLUDED.last_name,
             display_name = EXCLUDED.display_name,
             phone = EXCLUDED.phone,
             email = EXCLUDED.email,
             category = EXCLUDED.category,
             updated_at = EXCLUDED.updated_at`,
          [
            user.afriCallId,
            user.firstName || '',
            user.lastName || '',
            user.displayName || 'Utilisateur',
            user.phone || '',
            user.email || '',
            user.category || 'Particulier',
            updatedAt,
          ]
        );
        return true;
      } catch {
        // fallback
      }
    }
    this.memoryUsers.set(user.afriCallId, {
      afriCallId: user.afriCallId,
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      displayName: user.displayName || 'Utilisateur',
      phone: user.phone || '',
      email: user.email || '',
      category: user.category || 'Particulier',
      updatedAt,
    });
    return true;
  }

  public async getUsers(): Promise<
    Array<{
      afriCallId: string;
      firstName: string;
      lastName: string;
      displayName: string;
      phone: string;
      email: string;
      category: string;
      updatedAt: string;
    }>
  > {
    if (this.pool && this.pgReady) {
      try {
        const res = await this.pool.query(
          `SELECT afri_call_id, first_name, last_name, display_name, phone, email, category, updated_at
           FROM users
           WHERE NOT (
             (LOWER(TRIM(COALESCE(display_name, ''))) IN ('', 'visiteur afrinexia'))
             AND TRIM(COALESCE(first_name, '')) = ''
             AND TRIM(COALESCE(last_name, '')) = ''
           )
           ORDER BY updated_at DESC LIMIT 500`
        );
        return res.rows.map((row) => ({
          afriCallId: row.afri_call_id,
          firstName: row.first_name || '',
          lastName: row.last_name || '',
          displayName: row.display_name,
          phone: row.phone || '',
          email: row.email || '',
          category: row.category || 'Particulier',
          updatedAt: new Date(row.updated_at).toISOString(),
        }));
      } catch {
        // fallback
      }
    }
    return Array.from(this.memoryUsers.values())
      .filter((u) => {
        const lower = (u.displayName || '').trim().toLowerCase();
        const isGeneric =
          (lower === '' || lower === 'visiteur afrinexia') &&
          !u.firstName.trim() &&
          !u.lastName.trim();
        return !isGeneric;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 500);
  }

  public async findUserByPhone(rawPhone: string): Promise<{
    afriCallId: string;
    displayName: string;
    phone: string;
    category: string;
    updatedAt: string;
  } | null> {
    const digits = normalizePhoneDigits(rawPhone);
    if (digits.length < 6) return null;
    const tail = digits.slice(-9);

    if (this.pool && this.pgReady) {
      try {
        const res = await this.pool.query(
          `SELECT afri_call_id, first_name, last_name, display_name, phone, category, updated_at
           FROM users
           WHERE TRIM(COALESCE(phone, '')) <> ''
             AND NOT (
               (LOWER(TRIM(COALESCE(display_name, ''))) IN ('', 'visiteur afrinexia'))
               AND TRIM(COALESCE(first_name, '')) = ''
               AND TRIM(COALESCE(last_name, '')) = ''
             )
             AND (
               regexp_replace(COALESCE(phone, ''), '\\D', '', 'g') = $1
               OR RIGHT(regexp_replace(COALESCE(phone, ''), '\\D', '', 'g'), 9) = $2
             )
           ORDER BY updated_at DESC
           LIMIT 20`,
          [digits, tail]
        );
        for (const row of res.rows) {
          if (phonesMatch(row.phone, rawPhone)) {
            return {
              afriCallId: String(row.afri_call_id),
              displayName: String(row.display_name),
              phone: String(row.phone || ''),
              category: String(row.category || 'Particulier'),
              updatedAt: new Date(row.updated_at).toISOString(),
            };
          }
        }
        return null;
      } catch {
        // fallback to memory below
      }
    }

    const candidates = Array.from(this.memoryUsers.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
    for (const u of candidates) {
      const lower = (u.displayName || '').trim().toLowerCase();
      const isGeneric =
        (lower === '' || lower === 'visiteur afrinexia') &&
        !u.firstName.trim() &&
        !u.lastName.trim();
      if (isGeneric) continue;
      if (phonesMatch(u.phone, rawPhone)) {
        return {
          afriCallId: u.afriCallId,
          displayName: u.displayName,
          phone: u.phone,
          category: u.category || 'Particulier',
          updatedAt: u.updatedAt,
        };
      }
    }
    return null;
  }

  public async saveMessage(msg: {
    senderId: string;
    senderName: string;
    recipientId: string;
    text: string;
  }): Promise<{ id: number; createdAt: string; readAt: string | null }> {
    const createdAt = new Date().toISOString();
    if (this.pool && this.pgReady) {
      try {
        const res = await this.pool.query(
          `INSERT INTO messages (sender_id, sender_name, recipient_id, text, created_at, read_at)
           VALUES ($1, $2, $3, $4, $5::timestamptz, NULL) RETURNING id, created_at, read_at`,
          [msg.senderId, msg.senderName, msg.recipientId, msg.text, createdAt]
        );
        if (res.rows.length > 0) {
          return {
            id: Number(res.rows[0].id),
            createdAt: new Date(res.rows[0].created_at).toISOString(),
            readAt: res.rows[0].read_at ? new Date(res.rows[0].read_at).toISOString() : null,
          };
        }
      } catch {
        // fallback
      }
    }
    const id = this.nextMemoryMessageId++;
    this.memoryMessages.push({
      id,
      senderId: msg.senderId,
      senderName: msg.senderName,
      recipientId: msg.recipientId,
      text: msg.text,
      createdAt,
      readAt: null,
    });
    if (this.memoryMessages.length > 500) {
      this.memoryMessages = this.memoryMessages.slice(-500);
    }
    return { id, createdAt, readAt: null };
  }

  public async getMessages(
    recipientId?: string,
    userId?: string
  ): Promise<
    Array<{
      id: number | string;
      senderId: string;
      senderName: string;
      recipientId: string;
      text: string;
      createdAt: string;
      readAt: string | null;
    }>
  > {
    const target = (recipientId || 'general').trim();
    const viewer = (userId || '').trim();
    if (this.pool && this.pgReady) {
      try {
        let query: string;
        let params: string[];
        if (target === 'general') {
          query = `SELECT id, sender_id, sender_name, recipient_id, text, created_at, read_at
                   FROM messages
                   WHERE recipient_id = 'general'
                   ORDER BY created_at ASC LIMIT 200`;
          params = [];
        } else if (viewer) {
          query = `SELECT id, sender_id, sender_name, recipient_id, text, created_at, read_at
                   FROM messages
                   WHERE (UPPER(sender_id) = UPPER($1) AND UPPER(recipient_id) = UPPER($2))
                      OR (UPPER(sender_id) = UPPER($2) AND UPPER(recipient_id) = UPPER($1))
                   ORDER BY created_at ASC LIMIT 200`;
          params = [viewer, target];
        } else {
          query = `SELECT id, sender_id, sender_name, recipient_id, text, created_at, read_at
                   FROM messages
                   WHERE UPPER(recipient_id) = UPPER($1) OR UPPER(sender_id) = UPPER($1)
                   ORDER BY created_at ASC LIMIT 200`;
          params = [target];
        }
        const res = await this.pool.query(query, params);
        return res.rows.map((row) => ({
          id: row.id,
          senderId: row.sender_id,
          senderName: row.sender_name,
          recipientId: row.recipient_id,
          text: row.text,
          createdAt: new Date(row.created_at).toISOString(),
          readAt: row.read_at ? new Date(row.read_at).toISOString() : null,
        }));
      } catch {
        // fallback
      }
    }
    if (target === 'general') {
      return this.memoryMessages.filter((m) => m.recipientId === 'general').slice(-200);
    }
    if (viewer) {
      const v = viewer.toUpperCase();
      const t = target.toUpperCase();
      return this.memoryMessages
        .filter(
          (m) =>
            (m.senderId.toUpperCase() === v && m.recipientId.toUpperCase() === t) ||
            (m.senderId.toUpperCase() === t && m.recipientId.toUpperCase() === v)
        )
        .slice(-200);
    }
    const t = target.toUpperCase();
    return this.memoryMessages
      .filter((m) => m.recipientId.toUpperCase() === t || m.senderId.toUpperCase() === t)
      .slice(-200);
  }

  public async markMessagesRead(params: {
    senderId: string;
    recipientId: string;
  }): Promise<{
    updatedCount: number;
    readAt: string;
    messageIds: number[];
  }> {
    const sender = (params.senderId || '').trim();
    const recipient = (params.recipientId || '').trim();
    const readAt = new Date().toISOString();
    if (!sender || !recipient || sender.toLowerCase() === 'general' || recipient.toLowerCase() === 'general') {
      return { updatedCount: 0, readAt, messageIds: [] };
    }

    if (this.pool && this.pgReady) {
      try {
        const res = await this.pool.query(
          `UPDATE messages
           SET read_at = $3::timestamptz
           WHERE UPPER(sender_id) = UPPER($1)
             AND UPPER(recipient_id) = UPPER($2)
             AND read_at IS NULL
           RETURNING id`,
          [sender, recipient, readAt]
        );
        const ids = res.rows.map((r) => Number(r.id)).filter((n) => Number.isFinite(n));
        return {
          updatedCount: ids.length,
          readAt,
          messageIds: ids,
        };
      } catch {
        // fallback mémoire
      }
    }

    const sUpper = sender.toUpperCase();
    const rUpper = recipient.toUpperCase();
    const ids: number[] = [];
    for (const m of this.memoryMessages) {
      if (
        m.senderId.toUpperCase() === sUpper &&
        m.recipientId.toUpperCase() === rUpper &&
        !m.readAt
      ) {
        m.readAt = readAt;
        ids.push(m.id);
      }
    }
    return {
      updatedCount: ids.length,
      readAt,
      messageIds: ids,
    };
  }

  public async deleteMessage(params: {
    messageId: string | number;
    senderId: string;
    isAdmin: boolean;
  }): Promise<{
    ok: boolean;
    deleted: boolean;
    recipientId?: string;
    senderId?: string;
    status?: number;
    error?: string;
  }> {
    const numericId = Number(params.messageId);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return { ok: false, deleted: false, status: 400, error: 'Identifiant de message invalide.' };
    }
    const requester = params.senderId.trim().toUpperCase();

    if (this.pool && this.pgReady) {
      try {
        const lookup = await this.pool.query(
          `SELECT id, sender_id, recipient_id FROM messages WHERE id = $1`,
          [numericId]
        );
        if (lookup.rows.length === 0) {
          return { ok: true, deleted: false };
        }
        const row = lookup.rows[0];
        if (!params.isAdmin && String(row.sender_id).trim().toUpperCase() !== requester) {
          return {
            ok: false,
            deleted: false,
            status: 403,
            error: 'Vous ne pouvez supprimer que vos propres messages.',
          };
        }
        await this.pool.query(`DELETE FROM messages WHERE id = $1`, [numericId]);
        return {
          ok: true,
          deleted: true,
          senderId: String(row.sender_id),
          recipientId: String(row.recipient_id),
        };
      } catch {
        // fallback to memory below
      }
    }

    const found = this.memoryMessages.find((m) => m.id === numericId);
    if (!found) return { ok: true, deleted: false };
    if (!params.isAdmin && found.senderId.trim().toUpperCase() !== requester) {
      return {
        ok: false,
        deleted: false,
        status: 403,
        error: 'Vous ne pouvez supprimer que vos propres messages.',
      };
    }
    this.memoryMessages = this.memoryMessages.filter((m) => m.id !== numericId);
    return {
      ok: true,
      deleted: true,
      senderId: found.senderId,
      recipientId: found.recipientId,
    };
  }

  public async clearMessages(params: {
    recipientId: string;
    userId: string;
    isAdmin: boolean;
  }): Promise<{
    ok: boolean;
    deletedCount: number;
    status?: number;
    error?: string;
  }> {
    const target = (params.recipientId || 'general').trim();
    const userId = params.userId.trim();

    if (target === 'general' && !params.isAdmin) {
      return {
        ok: false,
        deletedCount: 0,
        status: 403,
        error: 'Seul l’administrateur/fondateur peut vider le Canal général.',
      };
    }

    if (target !== 'general' && !userId && !params.isAdmin) {
      return {
        ok: false,
        deletedCount: 0,
        status: 400,
        error: 'Identifiant utilisateur requis pour effacer cette discussion.',
      };
    }

    if (this.pool && this.pgReady) {
      try {
        const res =
          target === 'general'
            ? await this.pool.query(`DELETE FROM messages WHERE recipient_id = 'general'`)
            : userId
            ? await this.pool.query(
                `DELETE FROM messages
                 WHERE (sender_id = $1 AND recipient_id = $2)
                    OR (sender_id = $2 AND recipient_id = $1)`,
                [userId, target]
              )
            : await this.pool.query(
                `DELETE FROM messages WHERE recipient_id = $1 OR sender_id = $1`,
                [target]
              );
        return { ok: true, deletedCount: res.rowCount || 0 };
      } catch {
        // fallback to memory below
      }
    }

    const before = this.memoryMessages.length;
    this.memoryMessages = this.memoryMessages.filter((m) => {
      if (target === 'general') {
        return m.recipientId !== 'general';
      }
      if (userId) {
        return !(
          (m.senderId === userId && m.recipientId === target) ||
          (m.senderId === target && m.recipientId === userId)
        );
      }
      return m.recipientId !== target && m.senderId !== target;
    });
    return { ok: true, deletedCount: before - this.memoryMessages.length };
  }

  public async saveCallRecord(rec: {
    callId: string;
    callerId: string;
    calleeId: string;
    mode: string;
    durationSeconds: number;
    outcome: string;
    direction: string;
  }): Promise<void> {
    if (this.pool && this.pgReady) {
      try {
        await this.pool.query(
          `INSERT INTO calls (call_id, caller_id, callee_id, mode, duration_seconds, outcome, direction, started_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
          [
            rec.callId,
            rec.callerId,
            rec.calleeId,
            rec.mode,
            rec.durationSeconds,
            rec.outcome,
            rec.direction,
          ]
        );
      } catch {
        // fallback
      }
    }
  }

  public async saveVoiceNote(input: {
    id?: string;
    senderId: string;
    senderName: string;
    receiverId: string;
    audioData?: string | null;
    duration?: number;
    caption?: string;
  }): Promise<StoredVoiceNote> {
    const id =
      typeof input.id === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(input.id.trim())
        ? input.id.trim()
        : `vn-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const senderId = input.senderId.trim().slice(0, 32) || 'AFRI-GUEST';
    const senderName = sanitizeDisplayName(input.senderName, 'Utilisateur');
    const receiverId = input.receiverId.trim().slice(0, 32);
    const rawAudio = typeof input.audioData === 'string' ? input.audioData.trim() : '';
    const audioData =
      rawAudio && /^data:audio\/[a-zA-Z0-9.+_-]+(?:;[a-zA-Z0-9=+._-]+)*;base64,/.test(rawAudio)
        ? rawAudio
        : null;
    const duration = Math.min(60, Math.max(1, Math.round(Number(input.duration) || 5)));
    const caption =
      typeof input.caption === 'string'
        ? input.caption.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, 300)
        : '';
    const createdAt = new Date().toISOString();

    if (this.pool && this.pgReady) {
      try {
        const res = await this.pool.query(
          `INSERT INTO voice_notes (id, sender_id, sender_name, receiver_id, audio_data, duration, caption, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::timestamptz)
           ON CONFLICT (id) DO UPDATE SET
             audio_data = EXCLUDED.audio_data,
             duration = EXCLUDED.duration,
             caption = EXCLUDED.caption
           RETURNING id, sender_id, sender_name, receiver_id, audio_data, duration, caption, created_at`,
          [id, senderId, senderName, receiverId, audioData, duration, caption, createdAt]
        );
        if (res.rows.length > 0) {
          const row = res.rows[0];
          return {
            id: String(row.id),
            senderId: String(row.sender_id),
            senderName: String(row.sender_name),
            receiverId: String(row.receiver_id),
            audioData: typeof row.audio_data === 'string' ? row.audio_data : null,
            duration: Number(row.duration) || duration,
            caption: String(row.caption || ''),
            createdAt: new Date(row.created_at).toISOString(),
          };
        }
      } catch {
        // Fallback to in-memory storage below
      }
    }

    const note: StoredVoiceNote = {
      id,
      senderId,
      senderName,
      receiverId,
      audioData,
      duration,
      caption,
      createdAt,
    };
    this.memoryVoiceNotes = [note, ...this.memoryVoiceNotes.filter((n) => n.id !== id)].slice(0, 100);
    return note;
  }

  public async getVoiceNotes(userId: string, altId?: string): Promise<StoredVoiceNote[]> {
    const cleanUser = userId.trim().slice(0, 32);
    const cleanAlt = (altId || '').trim().slice(0, 32);
    if (!cleanUser && !cleanAlt) return [];
    const ids = Array.from(new Set([cleanUser, cleanAlt].filter(Boolean)));

    if (this.pool && this.pgReady) {
      try {
        const res =
          ids.length > 1
            ? await this.pool.query(
                `SELECT id, sender_id, sender_name, receiver_id, audio_data, duration, caption, created_at
                 FROM voice_notes
                 WHERE sender_id = $1 OR receiver_id = $1 OR sender_id = $2 OR receiver_id = $2
                 ORDER BY created_at DESC LIMIT 50`,
                [ids[0], ids[1]]
              )
            : await this.pool.query(
                `SELECT id, sender_id, sender_name, receiver_id, audio_data, duration, caption, created_at
                 FROM voice_notes
                 WHERE sender_id = $1 OR receiver_id = $1
                 ORDER BY created_at DESC LIMIT 50`,
                [ids[0]]
              );
        return res.rows.map((row) => ({
          id: String(row.id),
          senderId: String(row.sender_id),
          senderName: String(row.sender_name),
          receiverId: String(row.receiver_id),
          audioData: typeof row.audio_data === 'string' ? row.audio_data : null,
          duration: Number(row.duration) || 5,
          caption: String(row.caption || ''),
          createdAt: new Date(row.created_at).toISOString(),
        }));
      } catch {
        // Fallback to in-memory storage below
      }
    }

    return this.memoryVoiceNotes
      .filter((n) => ids.includes(n.senderId) || ids.includes(n.receiverId))
      .slice(0, 50);
  }

  public async deleteVoiceNote(noteId: string, userId?: string): Promise<boolean> {
    const cleanId = noteId.trim().slice(0, 64);
    const cleanUser = (userId || '').trim().slice(0, 32);
    if (!cleanId) return false;

    if (this.pool && this.pgReady) {
      try {
        const res = cleanUser
          ? await this.pool.query(
              `DELETE FROM voice_notes WHERE id = $1 AND (sender_id = $2 OR receiver_id = $2)`,
              [cleanId, cleanUser]
            )
          : await this.pool.query(`DELETE FROM voice_notes WHERE id = $1`, [cleanId]);
        return (res.rowCount || 0) > 0;
      } catch {
        // Fallback to in-memory storage below
      }
    }

    const before = this.memoryVoiceNotes.length;
    this.memoryVoiceNotes = this.memoryVoiceNotes.filter((n) => {
      if (n.id !== cleanId) return true;
      if (cleanUser && n.senderId !== cleanUser && n.receiverId !== cleanUser) return true;
      return false;
    });
    return this.memoryVoiceNotes.length < before;
  }

  public isPostgresActive(): boolean {
    return Boolean(this.pool && this.pgReady);
  }

  public async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end().catch(() => {});
      this.pool = null;
      this.pgReady = false;
    }
  }

  private loadFromDisk(): void {
    if (!this.filePath) return;
    try {
      if (!fs.existsSync(this.filePath)) return;
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      for (const entry of parsed) {
        if (
          entry &&
          typeof entry.afriCallId === 'string' &&
          AFRI_CALL_ID_PATTERN.test(entry.afriCallId) &&
          typeof entry.secretHash === 'string' &&
          entry.secretHash.length === 64
        ) {
          this.profiles.set(entry.afriCallId, {
            afriCallId: entry.afriCallId,
            secretHash: entry.secretHash,
            displayName: sanitizeDisplayName(entry.displayName),
            contactsOnly: Boolean(entry.contactsOnly),
            allowedContactIds: sanitizeAllowedIds(entry.allowedContactIds),
            updatedAt:
              typeof entry.updatedAt === 'string' ? entry.updatedAt : new Date().toISOString(),
          });
        }
      }
    } catch {
      // Ignore unreadable cache file and start clean in memory
    }
  }

  private persistToDisk(): void {
    if (!this.filePath) return;
    try {
      const entries = Array.from(this.profiles.values()).slice(-500);
      fs.writeFileSync(this.filePath, JSON.stringify(entries, null, 2), 'utf8');
    } catch {
      // Non-fatal in read-only environments
    }
  }

  private generateUniqueId(excludeId?: string): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const bytes = crypto.randomBytes(6);
      let suffix = '';
      for (let i = 0; i < 6; i += 1) {
        suffix += alphabet[bytes[i] % alphabet.length];
      }
      const candidate = `AFRI-${suffix}`;
      if (candidate !== excludeId && !this.profiles.has(candidate)) {
        return candidate;
      }
    }
    return `AFRI-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  }

  public async getProfile(
    rawId: unknown,
    rawSecret: unknown
  ): Promise<
    { ok: true; profile: PublicCallProfilePayload | null } | { ok: false; status: number; error: string }
  > {
    const afriCallId = normalizeAfriId(rawId);
    if (!afriCallId) {
      return { ok: false, status: 400, error: 'Identifiant AFRI CALL invalide.' };
    }
    const secret = typeof rawSecret === 'string' ? rawSecret.trim() : '';

    if (this.pool && this.pgReady) {
      try {
        const res = await this.pool.query(
          `SELECT afri_call_id, secret_hash, display_name, contacts_only, allowed_contact_ids, updated_at
           FROM afri_call_profiles WHERE afri_call_id = $1 LIMIT 1`,
          [afriCallId]
        );
        if (res.rows.length === 0) {
          return { ok: true, profile: null };
        }
        const row = res.rows[0];
        if (secret.length < 12 || !hashesMatch(String(row.secret_hash), secret)) {
          return { ok: false, status: 403, error: 'Accès non autorisé à ce profil AFRI CALL.' };
        }
        return {
          ok: true,
          profile: {
            afriCallId: String(row.afri_call_id),
            displayName: sanitizeDisplayName(row.display_name),
            contactsOnly: Boolean(row.contacts_only),
            allowedContactIds: sanitizeAllowedIds(row.allowed_contact_ids),
            updatedAt: new Date(row.updated_at).toISOString(),
            storageBackend: 'postgresql',
          },
        };
      } catch {
        // Fallback to local cache below if DB query temporarily fails
      }
    }

    const existing = this.profiles.get(afriCallId);
    if (!existing) {
      return { ok: true, profile: null };
    }
    if (secret.length < 12 || !hashesMatch(existing.secretHash, secret)) {
      return { ok: false, status: 403, error: 'Accès non autorisé à ce profil AFRI CALL.' };
    }
    return {
      ok: true,
      profile: {
        afriCallId: existing.afriCallId,
        displayName: existing.displayName,
        contactsOnly: existing.contactsOnly,
        allowedContactIds: existing.allowedContactIds,
        updatedAt: existing.updatedAt,
        storageBackend: 'local-store',
      },
    };
  }

  public async upsertProfile(input: {
    afriCallId?: unknown;
    profileSecret?: unknown;
    displayName?: unknown;
    contactsOnly?: unknown;
    allowedContactIds?: unknown;
  }): Promise<
    { ok: true; profile: PublicCallProfilePayload } | { ok: false; status: number; error: string }
  > {
    const afriCallId = normalizeAfriId(input.afriCallId);
    if (!afriCallId) {
      return { ok: false, status: 400, error: 'Format AFRI-XXXXXX requis.' };
    }
    const secret = typeof input.profileSecret === 'string' ? input.profileSecret.trim() : '';
    if (secret.length < 12) {
      return { ok: false, status: 400, error: 'Jeton secret de profil manquant ou trop court.' };
    }

    const updatedAt = new Date().toISOString();
    const secretHash = hashProfileSecret(secret);

    if (this.pool && this.pgReady) {
      try {
        const existingPg = await this.pool.query(
          `SELECT secret_hash, display_name, contacts_only, allowed_contact_ids
           FROM afri_call_profiles WHERE afri_call_id = $1 LIMIT 1`,
          [afriCallId]
        );
        if (existingPg.rows.length > 0 && !hashesMatch(String(existingPg.rows[0].secret_hash), secret)) {
          return { ok: false, status: 403, error: 'Cet ID AFRI CALL appartient à un autre profil.' };
        }
        const prev = existingPg.rows[0];
        const nextDisplayName = sanitizeDisplayName(
          input.displayName,
          prev ? String(prev.display_name) : 'Visiteur AFRINEXIA'
        );
        const nextContactsOnly =
          typeof input.contactsOnly === 'boolean'
            ? input.contactsOnly
            : Boolean(prev?.contacts_only);
        const nextAllowed =
          input.allowedContactIds !== undefined
            ? sanitizeAllowedIds(input.allowedContactIds)
            : sanitizeAllowedIds(prev?.allowed_contact_ids);

        await this.pool.query(
          `INSERT INTO afri_call_profiles (afri_call_id, secret_hash, display_name, contacts_only, allowed_contact_ids, updated_at)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6::timestamptz)
           ON CONFLICT (afri_call_id) DO UPDATE SET
             display_name = EXCLUDED.display_name,
             contacts_only = EXCLUDED.contacts_only,
             allowed_contact_ids = EXCLUDED.allowed_contact_ids,
             updated_at = EXCLUDED.updated_at`,
          [
            afriCallId,
            secretHash,
            nextDisplayName,
            nextContactsOnly,
            JSON.stringify(nextAllowed),
            updatedAt,
          ]
        );

        return {
          ok: true,
          profile: {
            afriCallId,
            displayName: nextDisplayName,
            contactsOnly: nextContactsOnly,
            allowedContactIds: nextAllowed,
            updatedAt,
            storageBackend: 'postgresql',
          },
        };
      } catch {
        // Fallback to local store below
      }
    }

    const existing = this.profiles.get(afriCallId);
    if (existing && !hashesMatch(existing.secretHash, secret)) {
      return { ok: false, status: 403, error: 'Cet ID AFRI CALL appartient à un autre profil.' };
    }

    const next: StoredCallProfile = {
      afriCallId,
      secretHash: existing ? existing.secretHash : secretHash,
      displayName: sanitizeDisplayName(input.displayName, existing?.displayName || 'Visiteur AFRINEXIA'),
      contactsOnly:
        typeof input.contactsOnly === 'boolean'
          ? input.contactsOnly
          : Boolean(existing?.contactsOnly),
      allowedContactIds:
        input.allowedContactIds !== undefined
          ? sanitizeAllowedIds(input.allowedContactIds)
          : existing?.allowedContactIds || [],
      updatedAt,
    };

    this.profiles.set(afriCallId, next);
    this.persistToDisk();

    return {
      ok: true,
      profile: {
        afriCallId: next.afriCallId,
        displayName: next.displayName,
        contactsOnly: next.contactsOnly,
        allowedContactIds: next.allowedContactIds,
        updatedAt: next.updatedAt,
        storageBackend: 'local-store',
      },
    };
  }

  public async regenerateProfileId(input: {
    currentId?: unknown;
    profileSecret?: unknown;
  }): Promise<
    { ok: true; profile: PublicCallProfilePayload } | { ok: false; status: number; error: string }
  > {
    const currentId = normalizeAfriId(input.currentId);
    if (!currentId) {
      return { ok: false, status: 400, error: 'Identifiant actuel invalide.' };
    }
    const secret = typeof input.profileSecret === 'string' ? input.profileSecret.trim() : '';
    if (secret.length < 12) {
      return { ok: false, status: 400, error: 'Jeton secret requis pour régénérer l’ID.' };
    }

    const updatedAt = new Date().toISOString();

    if (this.pool && this.pgReady) {
      try {
        const existingPg = await this.pool.query(
          `SELECT secret_hash, display_name, contacts_only, allowed_contact_ids
           FROM afri_call_profiles WHERE afri_call_id = $1 LIMIT 1`,
          [currentId]
        );
        if (existingPg.rows.length > 0 && !hashesMatch(String(existingPg.rows[0].secret_hash), secret)) {
          return { ok: false, status: 403, error: 'Accès refusé : secret de profil incorrect.' };
        }
        const prev = existingPg.rows[0];
        const nextId = this.generateUniqueId(currentId);
        const nextDisplayName = prev ? String(prev.display_name) : 'Visiteur AFRINEXIA';
        const nextContactsOnly = prev ? Boolean(prev.contacts_only) : false;
        const nextAllowed = prev ? sanitizeAllowedIds(prev.allowed_contact_ids) : [];

        const client = await this.pool.connect();
        try {
          await client.query('BEGIN');
          await client.query(`DELETE FROM afri_call_profiles WHERE afri_call_id = $1`, [currentId]);
          await client.query(
            `INSERT INTO afri_call_profiles (afri_call_id, secret_hash, display_name, contacts_only, allowed_contact_ids, updated_at)
             VALUES ($1, $2, $3, $4, $5::jsonb, $6::timestamptz)`,
            [
              nextId,
              hashProfileSecret(secret),
              nextDisplayName,
              nextContactsOnly,
              JSON.stringify(nextAllowed),
              updatedAt,
            ]
          );
          await client.query('COMMIT');
        } catch (err) {
          await client.query('ROLLBACK').catch(() => {});
          throw err;
        } finally {
          client.release();
        }

        return {
          ok: true,
          profile: {
            afriCallId: nextId,
            displayName: nextDisplayName,
            contactsOnly: nextContactsOnly,
            allowedContactIds: nextAllowed,
            updatedAt,
            storageBackend: 'postgresql',
          },
        };
      } catch {
        // Fallback to local store below
      }
    }

    const existing = this.profiles.get(currentId);
    if (existing && !hashesMatch(existing.secretHash, secret)) {
      return { ok: false, status: 403, error: 'Accès refusé : secret de profil incorrect.' };
    }

    const nextId = this.generateUniqueId(currentId);
    const next: StoredCallProfile = {
      afriCallId: nextId,
      secretHash: existing ? existing.secretHash : hashProfileSecret(secret),
      displayName: existing?.displayName || 'Visiteur AFRINEXIA',
      contactsOnly: Boolean(existing?.contactsOnly),
      allowedContactIds: existing?.allowedContactIds || [],
      updatedAt,
    };

    if (existing) {
      this.profiles.delete(currentId);
    }
    this.profiles.set(nextId, next);
    this.persistToDisk();

    return {
      ok: true,
      profile: {
        afriCallId: next.afriCallId,
        displayName: next.displayName,
        contactsOnly: next.contactsOnly,
        allowedContactIds: next.allowedContactIds,
        updatedAt: next.updatedAt,
        storageBackend: 'local-store',
      },
    };
  }
}
