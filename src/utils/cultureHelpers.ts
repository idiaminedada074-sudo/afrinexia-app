import type { CultureItem, CultureTrack } from '../data/seedData';

export const CULTURE_CATEGORIES: Array<
  'Tous' | 'Proverbe' | 'Musique & Danse' | 'Gastronomie' | 'Patrimoine & Histoire'
> = ['Tous', 'Proverbe', 'Musique & Danse', 'Gastronomie', 'Patrimoine & Histoire'];

export const CULTURE_ECO_AUDIO_ONLY_KEY = 'aa_culture_eco_audio_only_v1';

export interface PlayableCultureTrack {
  trackId: string;
  itemId: string;
  trackTitle: string;
  albumTitle: string;
  artistName: string;
  origin: string;
  genre: string;
  coverImage?: string;
  durationSec: number;
  durationLabel: string;
  audioUrl: string;
  videoUrl?: string;
  rhythmSeed: NonNullable<CultureTrack['rhythmSeed']>;
}

const synthesizedWavCache = new Map<string, string>();

export function normalizeCultureSearchText(value: string): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function formatMediaTime(secondsInput: number): string {
  if (!Number.isFinite(secondsInput) || secondsInput < 0) return '0:00';
  const total = Math.floor(secondsInput);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function filterCultureItems(
  items: CultureItem[],
  query: string,
  categoryFilter: string
): CultureItem[] {
  const normalizedQuery = normalizeCultureSearchText(query);
  return items.filter((item) => {
    if (categoryFilter && categoryFilter !== 'Tous' && item.category !== categoryFilter) {
      return false;
    }
    if (!normalizedQuery) return true;

    const searchableParts: string[] = [
      item.title,
      item.category,
      item.origin,
      item.content,
      item.localExpression || '',
      item.artistName || '',
      item.albumTitle || '',
      item.genre || '',
      item.rightsNote,
    ];
    if (Array.isArray(item.tracks)) {
      for (const track of item.tracks) {
        searchableParts.push(track.title);
      }
    }

    const haystack = normalizeCultureSearchText(searchableParts.join(' '));
    const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
    return tokens.every((tok) => haystack.includes(tok));
  });
}

function encodeBase64Bytes(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/**
 * Génère une piste audio WAV PCM 16-bit mono authentique (hors-ligne et compatible
 * lecteur HTML5 <audio>) inspirée de motifs rythmiques africains (Rumba, Kora, Ngoma, Afrobeats).
 */
export function synthesizeAfricanRhythmWavDataUrl(
  seedKey: CultureTrack['rhythmSeed'] = 'rumba',
  durationSec = 10
): string {
  const cacheKey = `${seedKey}:${durationSec}`;
  const existing = synthesizedWavCache.get(cacheKey);
  if (existing) return existing;

  const sampleRate = 11025;
  const safeDuration = Math.max(2, Math.min(16, durationSec));
  const numSamples = Math.floor(sampleRate * safeDuration);
  const dataBytes = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM header size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  const scales: Record<NonNullable<CultureTrack['rhythmSeed']>, number[]> = {
    rumba: [261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 349.23],
    kora: [293.66, 349.23, 440.0, 523.25, 587.33, 440.0, 392.0, 349.23],
    percussion: [146.83, 196.0, 220.0, 146.83, 261.63, 196.0, 164.81, 220.0],
    afrobeats: [220.0, 261.63, 329.63, 392.0, 329.63, 293.66, 261.63, 196.0],
  };

  const notes = scales[seedKey] ?? scales.rumba;
  const stepSec = seedKey === 'percussion' ? 0.28 : 0.36;

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    const stepIndex = Math.floor(t / stepSec);
    const localT = t - stepIndex * stepSec;
    const freq = notes[stepIndex % notes.length];

    const attack = Math.min(1, localT / 0.018);
    const decayRate = seedKey === 'percussion' ? 11.5 : 5.2;
    const env = attack * Math.exp(-localT * decayRate);

    const fundamental = Math.sin(2 * Math.PI * freq * t);
    const harmonic2 = 0.35 * Math.sin(2 * Math.PI * (freq * 2) * t);
    const bassPulse =
      seedKey === 'percussion'
        ? 0.45 * Math.sin(2 * Math.PI * (freq * 0.5) * t) * Math.exp(-localT * 14)
        : 0.22 * Math.sin(2 * Math.PI * (freq * 0.5) * t);

    // Fondu doux en début et fin de piste
    const globalFadeIn = Math.min(1, t / 0.08);
    const globalFadeOut = Math.min(1, (safeDuration - t) / 0.25);

    const sampleFloat = (fundamental + harmonic2 + bassPulse) * 0.34 * env * globalFadeIn * globalFadeOut;
    const clamped = Math.max(-0.95, Math.min(0.95, sampleFloat));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  const dataUrl = `data:audio/wav;base64,${encodeBase64Bytes(new Uint8Array(buffer))}`;
  synthesizedWavCache.set(cacheKey, dataUrl);
  return dataUrl;
}

export function resolveTrackAudioSource(track: CultureTrack, item: CultureItem): string {
  if (track.audioUrl && track.audioUrl.trim()) return track.audioUrl.trim();
  if (item.audioUrl && item.audioUrl.trim()) return item.audioUrl.trim();
  return synthesizeAfricanRhythmWavDataUrl(track.rhythmSeed || 'rumba', track.durationSec || 10);
}

export function buildPlaylistFromCultureItems(items: CultureItem[]): PlayableCultureTrack[] {
  const playlist: PlayableCultureTrack[] = [];
  for (const item of items) {
    if (item.category !== 'Musique & Danse' && !item.tracks?.length && !item.audioUrl && !item.videoUrl) {
      continue;
    }
    const artist = item.artistName || 'Artiste AFRI CULTURE';
    const album = item.albumTitle || item.title;
    const genre = item.genre || 'Patrimoine musical africain';
    if (item.tracks && item.tracks.length > 0) {
      for (const trk of item.tracks) {
        playlist.push({
          trackId: trk.id,
          itemId: item.id,
          trackTitle: trk.title,
          albumTitle: album,
          artistName: artist,
          origin: item.origin,
          genre,
          coverImage: item.coverImage,
          durationSec: trk.durationSec,
          durationLabel: trk.durationLabel,
          audioUrl: resolveTrackAudioSource(trk, item),
          videoUrl: trk.videoUrl || item.videoUrl,
          rhythmSeed: trk.rhythmSeed || 'rumba',
        });
      }
    } else {
      const seed: NonNullable<CultureTrack['rhythmSeed']> = normalizeCultureSearchText(genre).includes('kora')
        ? 'kora'
        : normalizeCultureSearchText(genre).includes('percussion') || normalizeCultureSearchText(genre).includes('ngoma')
        ? 'percussion'
        : 'rumba';
      playlist.push({
        trackId: `${item.id}-main`,
        itemId: item.id,
        trackTitle: item.title,
        albumTitle: album,
        artistName: artist,
        origin: item.origin,
        genre,
        coverImage: item.coverImage,
        durationSec: 12,
        durationLabel: '0:12',
        audioUrl: item.audioUrl?.trim() || synthesizeAfricanRhythmWavDataUrl(seed, 12),
        videoUrl: item.videoUrl?.trim() || undefined,
        rhythmSeed: seed,
      });
    }
  }
  return playlist;
}

const VALID_CULTURE_CATEGORIES: CultureItem['category'][] = [
  'Proverbe',
  'Musique & Danse',
  'Gastronomie',
  'Patrimoine & Histoire',
];

function normalizeCategory(
  rawCategory: unknown,
  fallback: CultureItem['category'] = 'Patrimoine & Histoire'
): CultureItem['category'] {
  if (typeof rawCategory === 'string') {
    const clean = normalizeCultureSearchText(rawCategory);
    if (clean.includes('proverbe')) return 'Proverbe';
    if (clean.includes('musique') || clean.includes('danse') || clean.includes('rumba')) {
      return 'Musique & Danse';
    }
    if (clean.includes('gastronomie') || clean.includes('cuisine') || clean.includes('plat')) {
      return 'Gastronomie';
    }
    if (clean.includes('patrimoine') || clean.includes('histoire') || clean.includes('royaume')) {
      return 'Patrimoine & Histoire';
    }
    const exact = VALID_CULTURE_CATEGORIES.find((c) => c === rawCategory.trim());
    if (exact) return exact;
  }
  return fallback;
}

export function parseAiCultureRecord(
  query: string,
  rawText: string,
  preferredCategory?: string
): CultureItem {
  const fallbackCategory: CultureItem['category'] =
    preferredCategory && preferredCategory !== 'Tous'
      ? normalizeCategory(preferredCategory)
      : 'Patrimoine & Histoire';

  const cleaned = (rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: Record<string, unknown> | null = null;
  if (cleaned.startsWith('{')) {
    try {
      const obj = JSON.parse(cleaned);
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        parsed = obj as Record<string, unknown>;
      }
    } catch {
      parsed = null;
    }
  } else {
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const obj = JSON.parse(jsonMatch[0]);
        if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
          parsed = obj as Record<string, unknown>;
        }
      } catch {
        parsed = null;
      }
    }
  }

  const cleanTopic = query.trim() || 'Patrimoine africain';
  const title =
    parsed && typeof parsed.title === 'string' && parsed.title.trim()
      ? parsed.title.trim()
      : `${cleanTopic} — Fiche culturelle AFRI IA`;
  const category = parsed
    ? normalizeCategory(parsed.category, fallbackCategory)
    : fallbackCategory;
  const origin =
    parsed && typeof parsed.origin === 'string' && parsed.origin.trim()
      ? parsed.origin.trim()
      : 'Afrique · Archive documentée AFRI IA';
  const localExpression =
    parsed && typeof parsed.localExpression === 'string' && parsed.localExpression.trim()
      ? parsed.localExpression.trim()
      : undefined;
  const artistName =
    parsed && typeof parsed.artistName === 'string' && parsed.artistName.trim()
      ? parsed.artistName.trim()
      : undefined;
  const albumTitle =
    parsed && typeof parsed.albumTitle === 'string' && parsed.albumTitle.trim()
      ? parsed.albumTitle.trim()
      : undefined;
  const genre =
    parsed && typeof parsed.genre === 'string' && parsed.genre.trim()
      ? parsed.genre.trim()
      : undefined;
  const rawContent =
    parsed && typeof parsed.content === 'string' && parsed.content.trim()
      ? parsed.content.trim()
      : cleaned || `Notice culturelle générée par AFRI IA sur « ${cleanTopic} ».`;
  const content = rawContent.replace(/\*{1,2}/g, '').trim();

  const rawEmblematicTitles: string[] = [];
  if (parsed && Array.isArray(parsed.emblematicTitles)) {
    for (const entry of parsed.emblematicTitles) {
      if (typeof entry === 'string' && entry.trim()) {
        rawEmblematicTitles.push(entry.replace(/\*{1,2}/g, '').trim());
      }
    }
  } else if (parsed && Array.isArray(parsed.tracks)) {
    for (const entry of parsed.tracks) {
      if (typeof entry === 'string' && entry.trim()) {
        rawEmblematicTitles.push(entry.replace(/\*{1,2}/g, '').trim());
      } else if (
        entry &&
        typeof entry === 'object' &&
        typeof (entry as Record<string, unknown>).title === 'string'
      ) {
        const t = String((entry as Record<string, unknown>).title).trim();
        if (t) rawEmblematicTitles.push(t);
      }
    }
  }

  const id = `cul-ai-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const isMusic =
    category === 'Musique & Danse' ||
    Boolean(artistName) ||
    rawEmblematicTitles.length > 0;

  const item: CultureItem = {
    id,
    title,
    category,
    origin,
    localExpression,
    content,
    rightsNote: 'Fiche culturelle documentée par AFRI IA · Vérification citoyenne recommandée',
    artistName,
    albumTitle,
    genre,
    isAiGenerated: true,
    submittedAt: new Date().toISOString().slice(0, 10),
  };

  if (isMusic) {
    const trackTitles =
      rawEmblematicTitles.length > 0 ? rawEmblematicTitles.slice(0, 5) : [title];
    item.tracks = buildMusicTracksFromTitles(id, trackTitles, genre, `${title} ${origin}`);
  }

  return item;
}

export function buildMusicTracksFromTitles(
  itemId: string,
  titles: string[],
  genre?: string,
  contextText?: string
): CultureTrack[] {
  const normalizedGenre = normalizeCultureSearchText(`${genre || ''} ${contextText || ''}`);
  const inferredSeed: NonNullable<CultureTrack['rhythmSeed']> = normalizedGenre.includes('kora')
    ? 'kora'
    : normalizedGenre.includes('percussion') || normalizedGenre.includes('ngoma')
    ? 'percussion'
    : normalizedGenre.includes('afro') || normalizedGenre.includes('ndombolo') || normalizedGenre.includes('soukous')
    ? 'afrobeats'
    : 'rumba';

  return titles
    .map((t) => t.replace(/\*{1,2}/g, '').trim())
    .filter(Boolean)
    .slice(0, 5)
    .map((trackTitle, idx) => ({
      id: `${itemId}-trk-${idx + 1}`,
      title: trackTitle,
      durationSec: 12,
      durationLabel: '0:12',
      rhythmSeed: idx % 2 === 1 && inferredSeed === 'rumba' ? 'afrobeats' : inferredSeed,
    }));
}

export function extractEmblematicTitlesFromAiText(rawText: string): string[] {
  const cleaned = (rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return [];

  const tryExtractArray = (text: string): string[] => {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((v): v is string => typeof v === 'string')
          .map((v) => v.replace(/\*{1,2}/g, '').trim())
          .filter(Boolean)
          .slice(0, 5);
      }
      if (parsed && typeof parsed === 'object') {
        const obj = parsed as Record<string, unknown>;
        const arr = Array.isArray(obj.emblematicTitles)
          ? obj.emblematicTitles
          : Array.isArray(obj.titles)
          ? obj.titles
          : [];
        return arr
          .filter((v): v is string => typeof v === 'string')
          .map((v) => v.replace(/\*{1,2}/g, '').trim())
          .filter(Boolean)
          .slice(0, 5);
      }
    } catch {
      return [];
    }
    return [];
  };

  const direct = tryExtractArray(cleaned);
  if (direct.length > 0) return direct;

  const arrMatch = cleaned.match(/\[[\s\S]*\]/);
  if (arrMatch) {
    const matched = tryExtractArray(arrMatch[0]);
    if (matched.length > 0) return matched;
  }

  return cleaned
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^\s*(?:\d+[.)]|[-•*])\s*/, '')
        .replace(/^["«]|["»]$/g, '')
        .replace(/\*{1,2}/g, '')
        .trim()
    )
    .filter((line) => line.length >= 2 && line.length <= 80)
    .slice(0, 5);
}

export function formatCultureLiveHeading(item: Pick<CultureItem, 'title' | 'artistName' | 'albumTitle'>): string {
  const title = (item.title || '').trim();
  const artist = (item.artistName || '').trim();
  const album = (item.albumTitle || '').trim();

  if (artist && normalizeCultureSearchText(artist) !== normalizeCultureSearchText(title)) {
    return `${artist} — ${title}`;
  }
  if (artist && album && normalizeCultureSearchText(album) !== normalizeCultureSearchText(title)) {
    return `${artist} · Album ${album}`;
  }
  return title || artist;
}

export function validateAndBuildHeritageItem(input: {
  title: string;
  origin: string;
  category: CultureItem['category'];
  localExpression?: string;
  content: string;
  rightsChecked: boolean;
  submittedBy?: string;
}): { ok: boolean; item?: CultureItem; error?: string } {
  const title = (input.title || '').trim();
  const origin = (input.origin || '').trim() || 'République du Congo';
  const content = (input.content || '').trim();
  const localExpression = (input.localExpression || '').trim() || undefined;

  if (!title) {
    return { ok: false, error: 'Veuillez renseigner le titre du patrimoine ou du proverbe.' };
  }
  if (!content) {
    return { ok: false, error: 'Veuillez décrire la signification ou l’histoire culturelle.' };
  }
  if (!input.rightsChecked) {
    return {
      ok: false,
      error: 'Veuillez cocher la certification de respect des droits d’utilisation.',
    };
  }

  const item: CultureItem = {
    id: `cul-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    title,
    category: VALID_CULTURE_CATEGORIES.includes(input.category) ? input.category : 'Proverbe',
    origin,
    localExpression,
    content,
    rightsNote: 'Contribution communautaire avec respect des droits vérifié',
    submittedAt: new Date().toISOString().slice(0, 10),
    submittedBy: input.submittedBy?.trim() || undefined,
  };

  return { ok: true, item };
}

export function isLikelyVideoMedia(urlOrName: string, mimeType?: string): boolean {
  if (mimeType && mimeType.toLowerCase().startsWith('video/')) return true;
  const clean = (urlOrName || '').toLowerCase();
  return (
    clean.startsWith('data:video/') ||
    /\.(mp4|webm|mov|m4v|ogv)(\?.*)?$/.test(clean)
  );
}

export function validateAndBuildMusicItem(input: {
  artistName: string;
  title: string;
  genre: string;
  origin: string;
  mediaUrl?: string;
  uploadedDataUrl?: string;
  uploadedMimeType?: string;
  uploadedFileName?: string;
  description?: string;
  rightsChecked: boolean;
  submittedBy?: string;
}): { ok: boolean; item?: CultureItem; error?: string } {
  const artistName = (input.artistName || '').trim();
  const title = (input.title || '').trim();
  const genre = (input.genre || '').trim() || 'Rumba congolaise';
  const origin = (input.origin || '').trim() || 'République du Congo';
  const rawUrl = (input.mediaUrl || '').trim();
  const uploadedData = (input.uploadedDataUrl || '').trim();
  const description = (input.description || '').trim();

  if (!artistName) {
    return { ok: false, error: 'Veuillez saisir le nom de l’artiste ou du groupe.' };
  }
  if (!title) {
    return { ok: false, error: 'Veuillez saisir le titre du morceau ou de l’album.' };
  }
  if (!input.rightsChecked) {
    return {
      ok: false,
      error: 'Veuillez certifier que vous détenez ou respectez les droits d’auteur de cette œuvre.',
    };
  }

  const chosenMedia = uploadedData || rawUrl;
  const isVideo = chosenMedia
    ? isLikelyVideoMedia(chosenMedia || input.uploadedFileName || '', input.uploadedMimeType)
    : false;

  const lowerGenre = normalizeCultureSearchText(genre);
  const rhythmSeed: NonNullable<CultureTrack['rhythmSeed']> = lowerGenre.includes('kora')
    ? 'kora'
    : lowerGenre.includes('percussion') || lowerGenre.includes('ngoma')
    ? 'percussion'
    : lowerGenre.includes('afro')
    ? 'afrobeats'
    : 'rumba';

  const id = `cul-mus-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const audioUrl = !isVideo && chosenMedia ? chosenMedia : undefined;
  const videoUrl = isVideo && chosenMedia ? chosenMedia : undefined;

  const item: CultureItem = {
    id,
    title,
    category: 'Musique & Danse',
    origin,
    artistName,
    albumTitle: title,
    genre,
    content:
      description ||
      `Œuvre musicale « ${title} » interprétée par ${artistName} (${genre}, ${origin}).`,
    rightsNote: 'Droits d’auteur certifiés par le contributeur · AFRI CULTURE',
    audioUrl,
    videoUrl,
    submittedAt: new Date().toISOString().slice(0, 10),
    submittedBy: input.submittedBy?.trim() || artistName,
    tracks: [
      {
        id: `${id}-trk-1`,
        title,
        durationSec: 12,
        durationLabel: '0:12',
        audioUrl,
        videoUrl,
        rhythmSeed,
      },
    ],
  };

  return { ok: true, item };
}
