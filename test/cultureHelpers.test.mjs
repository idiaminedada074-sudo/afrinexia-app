import test from 'node:test';
import assert from 'node:assert/strict';
import { SEED_CULTURE } from '../src/data/seedData.ts';
import {
  buildPlaylistFromCultureItems,
  extractEmblematicTitlesFromAiText,
  filterCultureItems,
  formatCultureLiveHeading,
  formatMediaTime,
  parseAiCultureRecord,
  synthesizeAfricanRhythmWavDataUrl,
  validateAndBuildHeritageItem,
  validateAndBuildMusicItem,
} from '../src/utils/cultureHelpers.ts';
import {
  CULTURE_APPROVED_IDS_KEY,
  CULTURE_CUSTOM_ITEMS_KEY,
  CULTURE_PENDING_APPROVAL_KEY,
  decideRealFounderProposal,
  loadCultureModerationState,
  loadPendingCultureItems,
  loadRealFounderDecisions,
  submitCultureItemForFounderApproval,
} from '../src/utils/managementHelpers.ts';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('filterCultureItems filtre en temps réel par titre, artiste, pays et titre de piste (sans accents)', () => {
  const byArtist = filterCultureItems(SEED_CULTURE, 'congo eternel', 'Tous');
  assert.equal(byArtist.length, 1);
  assert.equal(byArtist[0].id, 'cul-2');

  const byTrack = filterCultureItems(SEED_CULTURE, 'poto-poto', 'Musique & Danse');
  assert.equal(byTrack.length >= 2, true);

  const byCountry = filterCultureItems(SEED_CULTURE, 'Mali', 'Tous');
  assert.equal(byCountry.some((item) => item.id === 'cul-5'), true);

  const empty = filterCultureItems(SEED_CULTURE, 'xyz_sujet_introuvable_2026', 'Tous');
  assert.equal(empty.length, 0);
});

test('synthesizeAfricanRhythmWavDataUrl génère un WAV PCM 16-bit valide avec en-tête RIFF/WAVE', () => {
  const uri = synthesizeAfricanRhythmWavDataUrl('rumba', 3);
  assert.equal(uri.startsWith('data:audio/wav;base64,'), true);
  const b64 = uri.replace('data:audio/wav;base64,', '');
  const buf = Buffer.from(b64, 'base64');
  assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(buf.subarray(8, 12).toString('ascii'), 'WAVE');
  assert.equal(buf.length > 1000, true);
});

test('buildPlaylistFromCultureItems et formatMediaTime préparent les pistes lisibles', () => {
  const playlist = buildPlaylistFromCultureItems(SEED_CULTURE);
  assert.equal(playlist.length >= 5, true);
  assert.equal(playlist[0].artistName, 'Orchestre Congo Éternel');
  assert.equal(playlist[0].audioUrl.startsWith('data:audio/wav;base64,'), true);
  assert.equal(formatMediaTime(0), '0:00');
  assert.equal(formatMediaTime(75), '1:15');
});

test('parseAiCultureRecord transforme une réponse JSON Gemini avec titres emblématiques en CultureItem documenté', () => {
  const rawJson = `\`\`\`json
  {
    "title": "Koffi Olomidé — Parcours & Rumba",
    "category": "Musique & Danse",
    "origin": "République démocratique du Congo",
    "artistName": "Koffi Olomidé",
    "albumTitle": "Loi",
    "genre": "Rumba congolaise & Ndombolo",
    "localExpression": "",
    "emblematicTitles": ["Loi", "Effrakata", "Monde Arabe"],
    "content": "**Koffi Olomidé** est une figure majeure de la rumba congolaise et du ndombolo."
  }
  \`\`\``;
  const item = parseAiCultureRecord('Koffi Olomidé', rawJson, 'Tous');
  assert.equal(item.title, 'Koffi Olomidé — Parcours & Rumba');
  assert.equal(item.category, 'Musique & Danse');
  assert.equal(item.artistName, 'Koffi Olomidé');
  assert.equal(item.isAiGenerated, true);
  assert.equal(item.content.includes('*'), false);
  assert.equal(Array.isArray(item.tracks) && item.tracks.length === 3, true);
  assert.equal(item.tracks?.[0].title, 'Loi');

  assert.equal(
    formatCultureLiveHeading({
      title: 'Koffi Olomidé',
      artistName: 'Koffi Olomidé',
      albumTitle: 'Le Grand Mopao',
    }),
    'Koffi Olomidé · Album Le Grand Mopao'
  );
  assert.equal(
    formatCultureLiveHeading({
      title: 'Koffi Olomidé',
      artistName: 'Koffi Olomidé',
    }),
    'Koffi Olomidé'
  );
  assert.deepEqual(
    extractEmblematicTitlesFromAiText('```json\n["Loi", "Effrakata", "Monde Arabe"]\n```'),
    ['Loi', 'Effrakata', 'Monde Arabe']
  );
});

test('validateAndBuildHeritageItem et validateAndBuildMusicItem valident les champs et droits', () => {
  const missingRights = validateAndBuildHeritageItem({
    title: 'Proverbe Téké',
    origin: 'Plateaux',
    category: 'Proverbe',
    content: 'La rivière se souvient de sa source.',
    rightsChecked: false,
  });
  assert.equal(missingRights.ok, false);

  const validHeritage = validateAndBuildHeritageItem({
    title: 'Proverbe Téké',
    origin: 'Plateaux',
    category: 'Proverbe',
    localExpression: 'Nge wa mba.',
    content: 'La rivière se souvient de sa source.',
    rightsChecked: true,
  });
  assert.equal(validHeritage.ok, true);
  assert.equal(validHeritage.item?.category, 'Proverbe');

  const validMusicVideo = validateAndBuildMusicItem({
    artistName: 'Groupe Makélékélé',
    title: 'Soleil du Pool',
    genre: 'Rumba congolaise',
    origin: 'République du Congo',
    mediaUrl: 'https://example.com/clip.mp4',
    rightsChecked: true,
  });
  assert.equal(validMusicVideo.ok, true);
  assert.equal(validMusicVideo.item?.category, 'Musique & Danse');
  assert.equal(validMusicVideo.item?.videoUrl, 'https://example.com/clip.mp4');
  assert.equal(validMusicVideo.item?.tracks?.[0].videoUrl, 'https://example.com/clip.mp4');
});

test('submitCultureItemForFounderApproval envoie dans Décisions Fondateur et publie après approbation', () => {
  const storage = createMemoryStorage();
  const built = validateAndBuildMusicItem({
    artistName: 'Chorale Brazza',
    title: 'Hymne du Fleuve',
    genre: 'Rumba acoustique',
    origin: 'République du Congo',
    rightsChecked: true,
  });
  assert.equal(built.ok, true);
  const item = built.item;

  const decisionsAfterSubmit = submitCultureItemForFounderApproval(storage, item);
  assert.equal(decisionsAfterSubmit.length, 1);
  assert.equal(decisionsAfterSubmit[0].category, 'Contenu');
  assert.equal(decisionsAfterSubmit[0].proposedBy, 'AFRI CULTURE');
  assert.equal(decisionsAfterSubmit[0].linkedCultureItemId, item.id);
  assert.equal(loadPendingCultureItems(storage).length, 1);
  assert.equal(loadCultureModerationState(storage).customItems.length, 0);

  // Approbation par le Fondateur dans Module 12
  decideRealFounderProposal(storage, decisionsAfterSubmit[0].id, 'approuvee');
  assert.equal(loadPendingCultureItems(storage).length, 0);
  const modState = loadCultureModerationState(storage);
  assert.equal(modState.customItems.some((c) => c.id === item.id), true);
  assert.equal(modState.approvedIds.includes(item.id), true);
  assert.equal(loadRealFounderDecisions(storage)[0].status, 'approuvee');
  assert.equal(Boolean(storage.getItem(CULTURE_CUSTOM_ITEMS_KEY)), true);
  assert.equal(Boolean(storage.getItem(CULTURE_APPROVED_IDS_KEY)), true);
  assert.equal(storage.getItem(CULTURE_PENDING_APPROVAL_KEY), '[]');
});
