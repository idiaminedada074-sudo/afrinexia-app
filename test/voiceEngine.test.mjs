import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveVoicePlan,
  hasNativeVoiceForLanguage,
  mapLanguageToStandardCode,
  computeSpeechParams,
  prepareTextForSpeech,
  formatForAfricanTTS,
  applyAudioPhoneticDictionary,
  isBenignSpeechError,
  isVoiceUnavailableSpeechError,
} from '../src/utils/voiceEngine.ts';

test('1. Français avec voix fr-FR disponible : assigne fr-FR et sélectionne la voix fr-FR en priorité', () => {
  const mockVoices = [
    { lang: 'en-US', name: 'Samantha' },
    { lang: 'es-ES', name: 'Diego' },
    { lang: 'fr-CA', name: 'Amélie' },
    { lang: 'fr-FR', name: 'Thomas' },
  ];

  const plan = resolveVoicePlan(mockVoices, 'Français');
  assert.equal(plan.isFrench, true);
  assert.equal(plan.langCode, 'fr-FR');
  assert.notEqual(plan.selectedVoice, null);
  assert.equal(plan.selectedVoice?.lang, 'fr-FR');
  assert.equal(plan.selectedVoice?.name, 'Thomas');
  assert.equal(plan.noFrenchVoiceFound, false);
});

test('2. Français avec voix fr-CA insensible à la casse : détecte bien la voix fr', () => {
  const mockVoices = [
    { lang: 'ES-ES', name: 'Diego' },
    { lang: 'FR-CA', name: 'Amélie' },
  ];

  const plan = resolveVoicePlan(mockVoices, 'fr');
  assert.equal(plan.isFrench, true);
  assert.equal(plan.langCode, 'FR-CA');
  assert.equal(plan.selectedVoice?.name, 'Amélie');
  assert.equal(plan.noFrenchVoiceFound, false);
});

test('3. Français SANS voix fr (avec voix es-ES et en-US présentes) : garde fr-FR sans message d\'erreur', () => {
  const mockVoices = [
    { lang: 'es-ES', name: 'Diego' },
    { lang: 'en-US', name: 'David' },
    { lang: 'pt-BR', name: 'Luciana' },
  ];

  const plan = resolveVoicePlan(mockVoices, 'Français');
  assert.equal(plan.isFrench, true);
  assert.equal(plan.langCode, 'fr-FR');
  assert.equal(plan.selectedVoice, null);
  assert.equal(plan.noFrenchVoiceFound, true);
  assert.equal(plan.warningMessage, undefined);
});

test('4. Français avec liste de voix vide : conserve fr-FR sans erreur bloquante', () => {
  const mockVoices = [];

  const plan = resolveVoicePlan(mockVoices, 'fr-FR');
  assert.equal(plan.isFrench, true);
  assert.equal(plan.langCode, 'fr-FR');
  assert.equal(plan.selectedVoice, null);
  assert.equal(plan.noFrenchVoiceFound, true);
  assert.equal(plan.warningMessage, undefined);
});

test('5. Espagnol explicite : sélectionne bien la voix espagnole', () => {
  const mockVoices = [
    { lang: 'fr-FR', name: 'Thomas' },
    { lang: 'es-ES', name: 'Diego' },
  ];

  const plan = resolveVoicePlan(mockVoices, 'Espagnol');
  assert.equal(plan.isFrench, false);
  assert.equal(plan.langCode, 'es-ES');
  assert.equal(plan.selectedVoice?.name, 'Diego');
  assert.equal(plan.noNativeVoiceFound, false);
});

test('6. Swahili / Bantu : sélectionne bien la voix swahili ou africaine', () => {
  const mockVoices = [
    { lang: 'sw-KE', name: 'Swahili Voice' },
    { lang: 'en-US', name: 'Samantha' },
  ];

  const plan = resolveVoicePlan(mockVoices, 'Swahili');
  assert.equal(plan.isFrench, false);
  assert.equal(plan.langCode, 'sw-KE');
  assert.equal(plan.selectedVoice?.name, 'Swahili Voice');
  assert.equal(plan.noNativeVoiceFound, false);
});

test('7. Erreurs audio bénignes et voix indisponible : jamais bloquantes', () => {
  assert.equal(isBenignSpeechError('interrupted'), true);
  assert.equal(isBenignSpeechError('canceled'), true);
  assert.equal(isBenignSpeechError('not-allowed'), false);
  assert.equal(isBenignSpeechError('synthesis-failed'), false);
  assert.equal(isVoiceUnavailableSpeechError('language-unavailable'), true);
  assert.equal(isVoiceUnavailableSpeechError('voice-unavailable'), true);
  assert.equal(isVoiceUnavailableSpeechError('not-allowed'), false);
});

test('8. Mapping explicite des codes BCP-47 standards et langues locales', () => {
  assert.equal(mapLanguageToStandardCode('Français').code, 'fr-FR');
  assert.equal(mapLanguageToStandardCode('Lingala').code, 'ln');
  assert.equal(mapLanguageToStandardCode('Anglais').code, 'en-US');
  assert.equal(mapLanguageToStandardCode('Portugais').code, 'pt-PT');
  assert.equal(mapLanguageToStandardCode('Espagnol').code, 'es-ES');
  assert.equal(mapLanguageToStandardCode('Arabe standard').code, 'ar-SA');
  assert.equal(mapLanguageToStandardCode('Chinois (Mandarin)').code, 'zh-CN');
  assert.equal(mapLanguageToStandardCode('Russe').code, 'ru-RU');
  assert.equal(mapLanguageToStandardCode('Kituba (Munukutuba)').code, 'kg');
  assert.equal(mapLanguageToStandardCode('Wolof').code, 'wo-SN');
  assert.equal(mapLanguageToStandardCode('Bambara').code, 'bm-ML');
});

test('9. Langues internationales (en-US, pt-PT, ar-SA, zh-CN, ru-RU) : trouvent la voix correspondante dans getVoices()', () => {
  const mockVoices = [
    { lang: 'fr-FR', name: 'Thomas' },
    { lang: 'en-US', name: 'Samantha' },
    { lang: 'pt-BR', name: 'Luciana' },
    { lang: 'ar-SA', name: 'Maged' },
    { lang: 'zh-CN', name: 'Tingting' },
    { lang: 'ru-RU', name: 'Milena' },
  ];

  const ptPlan = resolveVoicePlan(mockVoices, 'Portugais');
  assert.equal(ptPlan.targetLangCode, 'pt-PT');
  assert.equal(ptPlan.langCode, 'pt-BR');
  assert.equal(ptPlan.selectedVoice?.name, 'Luciana');
  assert.equal(ptPlan.noNativeVoiceFound, false);

  const arPlan = resolveVoicePlan(mockVoices, 'Arabe standard');
  assert.equal(arPlan.langCode, 'ar-SA');
  assert.equal(arPlan.selectedVoice?.name, 'Maged');

  const zhPlan = resolveVoicePlan(mockVoices, 'Chinois (Mandarin)');
  assert.equal(zhPlan.langCode, 'zh-CN');
  assert.equal(zhPlan.selectedVoice?.name, 'Tingting');

  const ruPlan = resolveVoicePlan(mockVoices, 'Russe');
  assert.equal(ruPlan.langCode, 'ru-RU');
  assert.equal(ruPlan.selectedVoice?.name, 'Milena');
});

test('10. Langue locale sans voix système (Lingala) : repli universel silencieux sur voix française disponible', () => {
  const mockVoices = [
    { lang: 'en-US', name: 'Samantha' },
    { lang: 'fr-FR', name: 'Thomas' },
  ];

  const lnPlan = resolveVoicePlan(mockVoices, 'Lingala');
  assert.equal(lnPlan.targetLangCode, 'ln');
  assert.equal(lnPlan.isLocalAfrican, true);
  assert.equal(lnPlan.noNativeVoiceFound, true);
  assert.equal(lnPlan.usedFallbackVoice, true);
  assert.equal(lnPlan.langCode, 'fr-FR');
  assert.equal(lnPlan.selectedVoice?.name, 'Thomas');
  assert.equal(lnPlan.warningMessage, undefined);
});

test('11. Langue locale avec voix native disponible (ln) : utilise la voix native sans message de repli', () => {
  const mockVoices = [
    { lang: 'fr-FR', name: 'Thomas' },
    { lang: 'ln-CD', name: 'Lingala Congo' },
  ];

  const lnPlan = resolveVoicePlan(mockVoices, 'ln');
  assert.equal(lnPlan.langCode, 'ln-CD');
  assert.equal(lnPlan.selectedVoice?.name, 'Lingala Congo');
  assert.equal(lnPlan.noNativeVoiceFound, false);
  assert.equal(lnPlan.usedFallbackVoice, false);
  assert.equal(lnPlan.warningMessage, undefined);
});

test('12. Langue étrangère sans voix native et sans voix française : bascule proprement sur fr-FR sans planter ni afficher d\'erreur', () => {
  const mockVoices = [
    { lang: 'en-US', name: 'Samantha' },
  ];

  const ruPlan = resolveVoicePlan(mockVoices, 'ru-RU');
  assert.equal(ruPlan.targetLangCode, 'ru-RU');
  assert.equal(ruPlan.langCode, 'fr-FR');
  assert.equal(ruPlan.selectedVoice, null);
  assert.equal(ruPlan.noNativeVoiceFound, true);
  assert.equal(ruPlan.usedFallbackVoice, true);
  assert.equal(ruPlan.warningMessage, undefined);
  assert.equal(computeSpeechParams(ruPlan).rate, 0.82);
});

test('13. Vitesse posée (rate = 0.82) pour les langues locales et tout repli fr-FR', () => {
  const mockVoices = [
    { lang: 'fr-FR', name: 'Thomas' },
    { lang: 'pt-PT', name: 'Joana' },
  ];

  const lnPlan = resolveVoicePlan(mockVoices, 'Lingala');
  assert.equal(computeSpeechParams(lnPlan).rate, 0.82);

  const kgPlan = resolveVoicePlan(mockVoices, 'Kituba');
  assert.equal(computeSpeechParams(kgPlan).rate, 0.82);

  const arFallbackPlan = resolveVoicePlan(mockVoices, 'Arabe');
  assert.equal(arFallbackPlan.langCode, 'fr-FR');
  assert.equal(arFallbackPlan.usedFallbackVoice, true);
  assert.equal(computeSpeechParams(arFallbackPlan).rate, 0.82);

  const frPlan = resolveVoicePlan(mockVoices, 'Français');
  assert.equal(computeSpeechParams(frPlan).rate, 0.82);

  const ptPlan = resolveVoicePlan(mockVoices, 'Portugais');
  assert.equal(computeSpeechParams(ptPlan).rate, 1.0);
});

test('14. Préparation du texte vocal : formatForAfricanTTS + nettoyage des tirets en repli fr-FR', () => {
  assert.equal(prepareTextForSpeech('Mbote', { isLocalAfrican: true }), "M'boté, ");
  assert.equal(prepareTextForSpeech('Mbote.', { isLocalAfrican: true }), "M'boté. ");
  assert.equal(prepareTextForSpeech('M-bo-té, san-go ni-ni ?', { isLocalAfrican: true }), "M'boté, san'go nini ?");
  assert.equal(prepareTextForSpeech('Mbote / Sango nini ?', { isLocalAfrican: true }), "M'boté, San'go nini ?");
  assert.equal(prepareTextForSpeech('Bawo ni ?', { isLocalAfrican: true }), 'Bawo ni ? ');
  assert.equal(
    prepareTextForSpeech('As-sa-la-mou a-laï-koum', { isLocalAfrican: false, usedFallbackVoice: true }),
    'Assalamou alaïkoum'
  );
  assert.equal(
    prepareTextForSpeech('Bienvenue à Brazzaville', { isLocalAfrican: false, isFrench: true }),
    'Bienvenue à Brazaville'
  );
  assert.equal(prepareTextForSpeech('Bonjour', { isLocalAfrican: false }), 'Bonjour, ');
  assert.equal(
    prepareTextForSpeech('Bonjour, comment allez-vous ?', { isLocalAfrican: false }),
    'Bonjour, comment allez vous ?'
  );
});

test('15. Repli universel fr-FR pour toutes les langues sans voix native (Arabe, Portugais, Espagnol, Mandarin, Russe)', () => {
  const onlyFrenchAndEnglish = [
    { lang: 'fr-FR', name: 'Thomas' },
    { lang: 'en-US', name: 'Samantha' },
  ];

  for (const langName of ['Portugais', 'Espagnol', 'Arabe standard', 'Chinois (Mandarin)', 'Russe']) {
    const plan = resolveVoicePlan(onlyFrenchAndEnglish, langName);
    assert.equal(plan.langCode, 'fr-FR', `${langName} sans voix native doit basculer sur fr-FR`);
    assert.equal(plan.selectedVoice?.name, 'Thomas');
    assert.equal(plan.usedFallbackVoice, true);
    assert.equal(plan.noNativeVoiceFound, true);
    assert.equal(plan.warningMessage, undefined);
    assert.equal(computeSpeechParams(plan).rate, 0.82);
  }

  // Français sans voix française : reste fr-FR sans basculer sur pt/en ni afficher d'erreur
  const withoutFrench = [
    { lang: 'pt-PT', name: 'Joana' },
    { lang: 'en-GB', name: 'Daniel' },
  ];
  const frPlan = resolveVoicePlan(withoutFrench, 'fr-FR');
  assert.equal(frPlan.selectedVoice, null);
  assert.equal(frPlan.langCode, 'fr-FR');
  assert.equal(frPlan.noFrenchVoiceFound, true);
  assert.equal(frPlan.warningMessage, undefined);
});

test("16. formatForAfricanTTS & dictionnaire audio : Brazzaville -> Brazaville, Mbote -> M'boté, Sango/Zando naturels", () => {
  assert.equal(applyAudioPhoneticDictionary('Brazzaville'), 'Brazaville');
  assert.equal(applyAudioPhoneticDictionary('Brazza-ville'), 'Brazaville');
  assert.equal(applyAudioPhoneticDictionary('Mbote na Brazzaville'), "M'boté na Brazaville");
  assert.equal(applyAudioPhoneticDictionary('mbote'), "m'boté");
  assert.equal(formatForAfricanTTS('Mbote'), "M'boté");
  assert.equal(formatForAfricanTTS('M-bo-té'), "M'boté");
  assert.equal(formatForAfricanTTS('Brazzaville'), 'Brazaville');
  assert.equal(formatForAfricanTTS('Boyei malamu na Brazzaville'), 'Boyei malamou na Brazaville');
  assert.equal(formatForAfricanTTS('San-go'), "San'go");
  assert.equal(formatForAfricanTTS('Sango'), "San'go");
  assert.equal(formatForAfricanTTS('sango'), "san'go");
  assert.equal(applyAudioPhoneticDictionary('Sango'), "San'go");
  assert.equal(applyAudioPhoneticDictionary('ndenge'), "n'déngué");
  assert.equal(applyAudioPhoneticDictionary('ntalu'), "n'talou");
  assert.equal(formatForAfricanTTS('Zan-do'), 'Zando');
  assert.equal(formatForAfricanTTS('Zando'), 'Zando');
  assert.equal(formatForAfricanTTS('Mbo-té, lo-bi o-ko-za-la na zan-do To-tal'), "M'boté, lobi okozala na zando Total");
  assert.equal(formatForAfricanTTS('Ndén-gué, Ngon-ga, Nzambi'), "N'déngué, N'gonga, N'zambi");
  assert.equal(formatForAfricanTTS('Mpo na Nkom-bo ya Ntalu'), "M'po na N'kombo ya N'talou");
  assert.equal(formatForAfricanTTS('Munu kele mbote'), "Mounou kelé m'boté");
  assert.equal(formatForAfricanTTS('Mounou kelé'), 'Mounou kelé');
  assert.equal(formatForAfricanTTS("M'boté"), "M'boté");
  assert.equal(
    formatForAfricanTTS('Mbote, boyei malamu na Brazzaville'),
    "M'boté, boyei malamou na Brazaville"
  );
  assert.equal(
    formatForAfricanTTS('Mbote, kwiza mbote na Brazzaville'),
    "M'boté, kwiza m'boté na Brazaville"
  );
  assert.equal(
    prepareTextForSpeech('Mbote, boyei malamu na Brazzaville', { isLocalAfrican: true, isFrench: true }),
    "M'boté, boyei malamou na Brazaville"
  );
  assert.equal(
    prepareTextForSpeech('Mbote, kwiza mbote na Brazzaville', { isLocalAfrican: true, isFrench: true }),
    "M'boté, kwiza m'boté na Brazaville"
  );
  assert.equal(
    prepareTextForSpeech('Talo ya su-ka e-za-li bo-ni ?', { isLocalAfrican: true, isFrench: true }),
    'Talo ya souka ezali boni ?'
  );
  assert.equal(formatForAfricanTTS('ndenge'), "n'déngué");
  assert.equal(formatForAfricanTTS('ntalu'), "n'talou");
  assert.equal(formatForAfricanTTS('Ntalu ya nsuka'), "N'talou ya n'souka");
  assert.equal(
    formatForAfricanTTS('Boyei malamu, nakoki kosalisa yo ndenge nini ?'),
    "Boyei malamou, nakoki kosalisa yo n'déngué nini ?"
  );
  assert.equal(
    prepareTextForSpeech('Mbo-té - bo-yé-i ma-la-mou', { isLocalAfrican: true, isFrench: true }),
    "M'boté boyéi malamou"
  );
});

test('17. hasNativeVoiceForLanguage détecte fidèlement la disponibilité native sur appareil', () => {
  const deviceVoices = [
    { lang: 'fr-FR', name: 'Thomas' },
    { lang: 'en-US', name: 'Samantha' },
  ];
  assert.equal(hasNativeVoiceForLanguage(deviceVoices, 'Français'), true);
  assert.equal(hasNativeVoiceForLanguage(deviceVoices, 'Anglais'), true);
  assert.equal(hasNativeVoiceForLanguage(deviceVoices, 'Arabe'), false);
  assert.equal(hasNativeVoiceForLanguage(deviceVoices, 'Swahili'), false);
  assert.equal(hasNativeVoiceForLanguage(deviceVoices, 'Lingala'), false);
});

test('18. Nouvelles langues officielles africaines : codes BCP-47, repli fr-FR à 0.82 et support Afrikaans af-ZA / nl-NL', () => {
  assert.equal(mapLanguageToStandardCode('Tshiluba').code, 'lua');
  assert.equal(mapLanguageToStandardCode('Amharique').code, 'am-ET');
  assert.equal(mapLanguageToStandardCode('IsiZulu').code, 'zu-ZA');
  assert.equal(mapLanguageToStandardCode('Afrikaans').code, 'af-ZA');
  assert.equal(mapLanguageToStandardCode('Amazigh').code, 'zgh-MA');

  // Afrikaans avec voix af-ZA ou nl-NL disponible
  const withNl = [
    { lang: 'fr-FR', name: 'Thomas' },
    { lang: 'nl-NL', name: 'Claire' },
  ];
  const afrNlPlan = resolveVoicePlan(withNl, 'Afrikaans');
  assert.equal(afrNlPlan.langCode, 'nl-NL');
  assert.equal(afrNlPlan.usedFallbackVoice, false);

  // Sans af-ZA ni nl-NL : bascule sur fr-FR à 0.82
  const onlyFr = [{ lang: 'fr-FR', name: 'Thomas' }];
  const afrFallback = resolveVoicePlan(onlyFr, 'Afrikaans');
  assert.equal(afrFallback.langCode, 'fr-FR');
  assert.equal(afrFallback.usedFallbackVoice, true);
  assert.equal(computeSpeechParams(afrFallback).rate, 0.82);

  // Swahili avec sw-TZ natif
  const withSwTz = [
    { lang: 'fr-FR', name: 'Thomas' },
    { lang: 'sw-TZ', name: 'Tanzania Swahili' },
  ];
  const swTzPlan = resolveVoicePlan(withSwTz, 'Swahili');
  assert.equal(swTzPlan.langCode, 'sw-TZ');
  assert.equal(swTzPlan.usedFallbackVoice, false);
});

test('19. Langues tchadiennes (Arabe tchadien et Sara Ngambay) : aucune collision avec Arabe standard et repli fr-FR à 0.82', () => {
  const shu = mapLanguageToStandardCode('Arabe tchadien');
  assert.equal(shu.code, 'shu');
  assert.equal(shu.isLocalAfrican, true);
  assert.equal(shu.isStandardIntl, false);

  assert.equal(mapLanguageToStandardCode('Arabe tchadien (Choa)').code, 'shu');
  assert.equal(mapLanguageToStandardCode('Arabe choa').code, 'shu');
  assert.equal(mapLanguageToStandardCode('Arabe').code, 'ar-SA');

  const sba = mapLanguageToStandardCode('Sara (Ngambay)');
  assert.equal(sba.code, 'sba');
  assert.equal(sba.isLocalAfrican, true);
  assert.equal(mapLanguageToStandardCode('Ngambay').code, 'sba');

  const androidVoices = [
    { lang: 'fr-FR', name: 'Thomas' },
    { lang: 'ar-SA', name: 'Maged' },
  ];
  const shuPlan = resolveVoicePlan(androidVoices, 'Arabe tchadien');
  assert.equal(shuPlan.langCode, 'fr-FR');
  assert.equal(shuPlan.isLocalAfrican, true);
  assert.equal(computeSpeechParams(shuPlan).rate, 0.82);

  const sbaPlan = resolveVoicePlan(androidVoices, 'Sara (Ngambay)');
  assert.equal(sbaPlan.langCode, 'fr-FR');
  assert.equal(sbaPlan.isLocalAfrican, true);
  assert.equal(computeSpeechParams(sbaPlan).rate, 0.82);
});

test('20. 25 nouvelles langues officielles africaines : aucune collision Arabe/Tigrigna et repli fr-FR à 0.82', () => {
  assert.equal(mapLanguageToStandardCode('Hassaniya').code, 'mey');
  assert.equal(mapLanguageToStandardCode('Arabe hassaniya').code, 'mey');
  assert.equal(mapLanguageToStandardCode('Arabe').code, 'ar-SA');
  assert.equal(mapLanguageToStandardCode('Tigré').code, 'tig');
  assert.equal(mapLanguageToStandardCode('Tigrigna').code, 'ti-ER');
  assert.equal(mapLanguageToStandardCode('Dioula').code, 'dyu');
  assert.equal(mapLanguageToStandardCode('Bambara').code, 'bm-ML');
  assert.equal(mapLanguageToStandardCode('Peul').code, 'ff-ML');
  assert.equal(mapLanguageToStandardCode('Éwé').code, 'ee-TG');
  assert.equal(mapLanguageToStandardCode('Igbo').code, 'ig-NG');
  assert.equal(mapLanguageToStandardCode('Créole mauricien').code, 'mfe');
  assert.equal(mapLanguageToStandardCode('Chibarwe').code, 'seh');

  const androidVoices = [
    { lang: 'fr-FR', name: 'Thomas' },
    { lang: 'ar-SA', name: 'Maged' },
  ];
  for (const lang of ['Hassaniya', 'Tigré', 'Dioula', 'Peul', 'Créole seychellois', 'Chibarwe']) {
    const plan = resolveVoicePlan(androidVoices, lang);
    assert.equal(plan.langCode, 'fr-FR', `${lang} doit utiliser fr-FR`);
    assert.equal(plan.isLocalAfrican, true);
    assert.equal(computeSpeechParams(plan).rate, 0.82);
  }
});
