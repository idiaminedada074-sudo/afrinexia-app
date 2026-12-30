import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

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
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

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
    return false;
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
           FROM users ORDER BY updated_at DESC LIMIT 200`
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
    return [];
  }

  public async saveMessage(msg: {
    senderId: string;
    senderName: string;
    recipientId: string;
    text: string;
  }): Promise<{ id?: number; createdAt: string }> {
    const createdAt = new Date().toISOString();
    if (this.pool && this.pgReady) {
      try {
        const res = await this.pool.query(
          `INSERT INTO messages (sender_id, sender_name, recipient_id, text, created_at)
           VALUES ($1, $2, $3, $4, $5::timestamptz) RETURNING id, created_at`,
          [msg.senderId, msg.senderName, msg.recipientId, msg.text, createdAt]
        );
        if (res.rows.length > 0) {
          return {
            id: Number(res.rows[0].id),
            createdAt: new Date(res.rows[0].created_at).toISOString(),
          };
        }
      } catch {
        // fallback
      }
    }
    return { createdAt };
  }

  public async getMessages(recipientId?: string): Promise<
    Array<{
      id: number | string;
      senderId: string;
      senderName: string;
      recipientId: string;
      text: string;
      createdAt: string;
    }>
  > {
    if (this.pool && this.pgReady) {
      try {
        const query = recipientId && recipientId !== 'general'
          ? `SELECT id, sender_id, sender_name, recipient_id, text, created_at
             FROM messages
             WHERE recipient_id = $1 OR recipient_id = 'general' OR sender_id = $1
             ORDER BY created_at ASC LIMIT 200`
          : `SELECT id, sender_id, sender_name, recipient_id, text, created_at
             FROM messages
             WHERE recipient_id = 'general'
             ORDER BY created_at ASC LIMIT 200`;
        const params = recipientId && recipientId !== 'general' ? [recipientId] : [];
        const res = await this.pool.query(query, params);
        return res.rows.map((row) => ({
          id: row.id,
          senderId: row.sender_id,
          senderName: row.sender_name,
          recipientId: row.recipient_id,
          text: row.text,
          createdAt: new Date(row.created_at).toISOString(),
        }));
      } catch {
        // fallback
      }
    }
    return [];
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
