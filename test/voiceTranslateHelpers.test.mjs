import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVoiceCacheKey,
  buildVoiceTranslateSystemInstruction,
  cleanPronunciationForSpeech,
  clearVoiceTranslationCache,
  getCachedVoiceTranslation,
  hasAlignedPronunciation,
  normalizeVoiceRegister,
  normalizeVoiceTranslationResponse,
  resolveAlignedPronunciationForSpeech,
  sanitizeAfricanPronunciation,
  saveCachedVoiceTranslation,
  stripSpeechUiLabels,
} from '../src/utils/voiceTranslateHelpers.ts';

test('1. Normalise le registre vers Courant ou Formel', () => {
  assert.equal(normalizeVoiceRegister('Courant'), 'Courant');
  assert.equal(normalizeVoiceRegister('courant'), 'Courant');
  assert.equal(normalizeVoiceRegister('Formel'), 'Formel');
  assert.equal(normalizeVoiceRegister('poli'), 'Formel');
  assert.equal(normalizeVoiceRegister('Respectueux & Formel'), 'Formel');
  assert.equal(normalizeVoiceRegister(undefined), 'Courant');
});

test('2. Construit le systemInstruction combinant détection de langue + traduction en 1 appel + phonétique francophone', () => {
  const built = buildVoiceTranslateSystemInstruction({
    sourceLang: 'Détection automatique',
    targetLang: 'Lingala',
    register: 'Formel',
  });

  assert.equal(built.sourceLang, 'Détection automatique');
  assert.equal(built.targetLang, 'Lingala');
  assert.equal(built.register, 'Formel');
  assert.match(built.systemInstruction, /En un seul traitement/);
  assert.match(built.systemInstruction, /detectedLanguage/);
  assert.match(built.systemInstruction, /vers Lingala/);
  assert.match(built.systemInstruction, /registre Formel/);
  assert.match(built.systemInstruction, /100 % francophone/);
  assert.match(built.systemInstruction, /Mb, Nd, Ng, Nz/);
  assert.match(built.systemInstruction, /Mbo-té/);
  assert.match(built.systemInstruction, /accent aigu "é"/);
  assert.match(built.systemInstruction, /culturalNote/);
});

test('3. Normalise la langue détectée (detectedLanguage) et attache les préfixes nasals sans tiret séparateur', () => {
  assert.equal(sanitizeAfricanPronunciation('M-bo-té, N-de-ngué, N-go-nga'), 'Mbo-té, Nde-ngué, Ngo-nga');
  assert.equal(sanitizeAfricanPronunciation('Mbo-té na bé-no, n-guém-ba'), 'Mbo-té na bé-no, nguém-ba');

  const res = normalizeVoiceTranslationResponse(
    {
      detectedLanguage: 'Français',
      translation: 'Mbote, limpa oyo ezali ntalo boni ?',
      pronunciation: 'M-bo-té, lim-pa o-yo é-za-li n-ta-lo bo-ni ?',
      culturalNote: 'Formule courante pour demander le prix du pain à Brazzaville.',
    },
    { sourceLang: 'Détection automatique', register: 'Courant' }
  );

  assert.equal(res.langue_detectee, 'Français');
  assert.equal(res.translation, 'Mbote, limpa oyo ezali ntalo boni ?');
  assert.equal(res.pronunciation, 'Mbo-té, lim-pa o-yo é-za-li nta-lo bo-ni ?');
  assert.equal(res.culturalNote, 'Formule courante pour demander le prix du pain à Brazzaville.');
  assert.equal(res.registre, 'Courant');
});

test('4. Nettoie les tirets de la ligne Prononciation et applique formatForAfricanTTS pour une lecture audio fluide', () => {
  assert.equal(cleanPronunciationForSpeech('M-bo-té'), "M'boté");
  assert.equal(cleanPronunciationForSpeech('Mbo-té, lo-bi o-ko-za-la na zan-do To-tal'), "M'boté, lobi okozala na zando Total");
  assert.equal(cleanPronunciationForSpeech('Mbo-té / San-go ni-ni ?'), "M'boté, San'go nini ?");
  assert.equal(cleanPronunciationForSpeech('Ndén-gué, Ngon-ga, N-zou-ri'), "N'déngué, N'gonga, N'zouri");
});

test('5. Cache local des traductions : évite les appels redondants sur phrases identiques', () => {
  clearVoiceTranslationCache();
  const keyA = buildVoiceCacheKey({
    text: '  Bonjour,   comment ça va ? ',
    sourceLang: 'Détection automatique',
    targetLang: 'Lingala',
    register: 'Courant',
  });
  const keyB = buildVoiceCacheKey({
    text: 'bonjour, comment ça va ?',
    sourceLang: 'Détection automatique',
    targetLang: 'Lingala',
    register: 'Courant',
  });
  assert.equal(keyA, keyB);
  assert.equal(getCachedVoiceTranslation(keyA), null);

  saveCachedVoiceTranslation(keyA, {
    translation: 'Mbote, sango nini ?',
    pronunciation: 'Mbo-té, san-go ni-ni ?',
    culturalNote: 'Salutation usuelle à Brazzaville.',
    langue_detectee: 'Français',
    registre: 'Courant',
  });

  const cached = getCachedVoiceTranslation(keyB);
  assert.ok(cached);
  assert.equal(cached.translation, 'Mbote, sango nini ?');
  assert.equal(cached.langue_detectee, 'Français');
  clearVoiceTranslationCache();
});

test('6. Traduction idiomatique Brazzaville, Mbote sans accent et suppression stricte des astérisques (** et *)', () => {
  const built = buildVoiceTranslateSystemInstruction({
    sourceLang: 'Français',
    targetLang: 'Lingala',
    register: 'Courant',
  });
  assert.match(built.systemInstruction, /Boyei malamu/);
  assert.match(built.systemInstruction, /Kwiza mbote/);
  assert.match(built.systemInstruction, /"Mbote" sans accent/);
  assert.match(built.systemInstruction, /JAMAIS d'astérisques/);

  const res = normalizeVoiceTranslationResponse(
    {
      detectedLanguage: '**Français**',
      translation: '**Mboté**, *Boyei malamu* !',
      pronunciation: '**Mbo-té**, *bo-yé-i ma-la-mou* !',
      culturalNote: '*Expression courante* à **Brazzaville**.',
    },
    { sourceLang: 'Français', register: 'Courant' }
  );

  assert.equal(res.langue_detectee, 'Français');
  assert.equal(res.translation, 'Mbote, Boyei malamu !');
  assert.equal(res.pronunciation, 'Mbo-té, bo-yé-i ma-la-mou !');
  assert.equal(res.culturalNote, 'Expression courante à Brazzaville.');
});

test('7. Interdit strictement Bienvenue -> mbote et force boyei malamu (Lingala) / kwiza mbote (Kituba)', () => {
  const built = buildVoiceTranslateSystemInstruction({
    sourceLang: 'Français',
    targetLang: 'Kituba',
    register: 'Courant',
  });
  assert.match(built.systemInstruction, /ne traduis JAMAIS "Bienvenue" par "mbote"/);

  const linRes = normalizeVoiceTranslationResponse(
    {
      detectedLanguage: 'Français',
      translation: 'Mbote',
      pronunciation: 'Mbo-té',
      culturalNote: 'Accueil',
    },
    { sourceLang: 'Français', targetLang: 'Lingala', sourceText: 'Bienvenue', register: 'Courant' }
  );
  assert.equal(linRes.translation, 'Boyei malamu');

  const kgRes = normalizeVoiceTranslationResponse(
    {
      detectedLanguage: 'Français',
      translation: 'mbote',
      pronunciation: 'mbo-té',
      culturalNote: 'Accueil',
    },
    { sourceLang: 'Français', targetLang: 'Kituba (Munukutuba)', sourceText: 'Bienvenue !', register: 'Courant' }
  );
  assert.equal(kgRes.translation, 'Kwiza mbote');

  const linPhraseRes = normalizeVoiceTranslationResponse(
    {
      detectedLanguage: 'Français',
      translation: 'Mbote, mbote na Brazzaville',
      pronunciation: 'Mbo-té, mbo-té na Bra-za-vil',
      culturalNote: 'Accueil',
    },
    {
      sourceLang: 'Français',
      targetLang: 'Lingala',
      sourceText: 'Bonjour, bienvenue à Brazzaville',
      register: 'Courant',
    }
  );
  assert.equal(linPhraseRes.translation, 'Mbote, boyei malamu na Brazzaville');

  const kgPhraseRes = normalizeVoiceTranslationResponse(
    {
      detectedLanguage: 'Français',
      translation: 'Mbote, mbote na Brazzaville',
      pronunciation: 'Mbo-té, mbo-té na Bra-za-vil',
      culturalNote: 'Accueil',
    },
    {
      sourceLang: 'Français',
      targetLang: 'Kituba',
      sourceText: 'Bonjour, bienvenue à Brazzaville',
      register: 'Courant',
    }
  );
  assert.equal(kgPhraseRes.translation, 'Mbote, kwiza mbote na Brazzaville');
});

test('8. stripSpeechUiLabels supprime les libellés Négociation ou Prononciation : avant la lecture vocale', () => {
  assert.equal(
    stripSpeechUiLabels('Négociation : Talo ya suka ezali boni ?'),
    'Talo ya suka ezali boni ?'
  );
  assert.equal(
    stripSpeechUiLabels('Prononciation : Mbo-té, bo-yé-i ma-la-mou'),
    'Mbo-té, bo-yé-i ma-la-mou'
  );
  assert.equal(
    stripSpeechUiLabels('Mbote, boyei malamu na Brazzaville\nPrononciation : Mbo-té...'),
    'Mbote, boyei malamu na Brazzaville'
  );
});

test('9. buildVoiceTranslateSystemInstruction impose l\'Arabe tchadien authentique (N\'Djaména, Abéché, Moundou)', () => {
  const built = buildVoiceTranslateSystemInstruction({
    sourceLang: 'Français',
    targetLang: 'Arabe tchadien',
    register: 'Courant',
  });
  assert.match(built.systemInstruction, /Arabe tchadien/);
  assert.match(built.systemInstruction, /Lalêkou/);
  assert.match(built.systemInstruction, /jamais d'arabe égyptien ou moyen-oriental/);
});

test('10. buildVoiceTranslateSystemInstruction interdit strictement le mot brouillon', () => {
  const built = buildVoiceTranslateSystemInstruction({
    sourceLang: 'Français',
    targetLang: 'Lingala',
    register: 'Courant',
  });
  assert.match(built.systemInstruction, /ni le mot « brouillon »/);
});

test('11. Alignement strict écrit / voix : rejette une prononciation divergente et lit la traduction écrite', () => {
  assert.equal(
    hasAlignedPronunciation('Mbote, boyei malamu na Brazzaville', 'Mbo-té, bo-yé-i ma-la-mou na Bra-za-vil'),
    true
  );
  assert.equal(
    hasAlignedPronunciation('Mbote, sango nini ?', 'Mbo-té, san-go ni-ni ?'),
    true
  );
  assert.equal(
    hasAlignedPronunciation('Nalobi lingala na Brazzaville', 'Mbo-té, bo-yé-i ma-la-mou'),
    false
  );
  assert.equal(
    resolveAlignedPronunciationForSpeech(
      'Nalobi lingala na Brazzaville',
      'Mbo-té, bo-yé-i ma-la-mou (variante)'
    ),
    'Nalobi lingala na Brazzaville'
  );
  assert.equal(
    resolveAlignedPronunciationForSpeech(
      'Mbote, boyei malamu na Brazzaville',
      'Mbo-té, bo-yé-i ma-la-mou na Bra-za-vil'
    ),
    'Mboté, boyéi malamou na Brazavil'
  );

  // normalizeVoiceTranslationResponse corrige aussi une prononciation hallucinée ou différente
  const mismatched = normalizeVoiceTranslationResponse(
    {
      detectedLanguage: 'Français',
      translation: 'Talo ya suka ezali boni ?',
      pronunciation: 'Mbo-té, o-za-li ma-la-mou ?',
      culturalNote: 'Négociation au marché.',
    },
    { sourceLang: 'Français', targetLang: 'Lingala', register: 'Courant' }
  );
  assert.equal(mismatched.translation, 'Talo ya suka ezali boni ?');
  assert.equal(mismatched.pronunciation, 'Talo ya suka ezali boni ?');
});

