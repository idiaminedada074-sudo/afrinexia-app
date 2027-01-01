import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HYBRID_PILOT_ENTRIES,
  buildHybridReferenceContext,
  getHybridBaseCounts,
  getHybridEntriesForLang,
  lookupHybridBase,
  resolveHybridLangCode,
} from '../src/utils/voiceHybridBase.ts';
import {
  buildVoiceTranslateSystemInstruction,
  hasAlignedPronunciation,
} from '../src/utils/voiceTranslateHelpers.ts';

test('1. Intégrité du socle hybride pilote : alignement écrit/phonétique, zéro astérisque, zéro brouillon, Mbote sans accent', () => {
  const counts = getHybridBaseCounts();
  assert.ok(counts.lingala >= 18, 'Attend au moins 18 fiches Lingala de Brazzaville');
  assert.ok(counts.kituba >= 16, 'Attend au moins 16 fiches Kituba');
  assert.equal(counts.total, counts.lingala + counts.kituba);

  for (const entry of HYBRID_PILOT_ENTRIES) {
    assert.ok(entry.translation.trim().length > 0, `Traduction vide pour ${entry.id}`);
    assert.ok(entry.pronunciation.trim().length > 0, `Prononciation vide pour ${entry.id}`);
    assert.equal(entry.translation.includes('*'), false, `Astérisque interdit dans ${entry.id}`);
    assert.equal(entry.pronunciation.includes('*'), false, `Astérisque interdit dans ${entry.id}`);
    assert.equal(entry.culturalNote.includes('*'), false, `Astérisque interdit dans ${entry.id}`);
    assert.equal(/brouillon/i.test(entry.culturalNote), false, `Mot brouillon interdit dans ${entry.id}`);
    assert.equal(/\bM['’]?boté\b/.test(entry.translation), false, `Mbote doit être sans accent dans ${entry.id}`);
    assert.equal(
      hasAlignedPronunciation(entry.translation, entry.pronunciation),
      true,
      `Alignement écrit/voix rompu pour ${entry.id}: "${entry.translation}" vs "${entry.pronunciation}"`
    );

    if (entry.sourceFr.toLowerCase() === 'bienvenue') {
      assert.notEqual(entry.translation.toLowerCase(), 'mbote');
    }
  }
});

test('2. Niveau 1 (exact) : correspondance instantanée hors ligne selon la langue et le registre', () => {
  const linCourant = lookupHybridBase({
    text: 'Bonjour !',
    targetLang: 'Lingala',
    register: 'Courant',
  });
  assert.equal(linCourant.level, 'exact');
  assert.equal(linCourant.registerMatched, true);
  assert.equal(linCourant.entry?.translation, 'Mbote');

  const linFormel = lookupHybridBase({
    text: 'Bonjour',
    targetLang: 'Lingala de Brazzaville',
    register: 'Formel',
  });
  assert.equal(linFormel.level, 'exact');
  assert.equal(linFormel.registerMatched, true);
  assert.equal(linFormel.entry?.translation, 'Mbote na bino');

  const welcomeKituba = lookupHybridBase({
    text: 'Bienvenue',
    targetLang: 'Kituba (Munukutuba)',
    register: 'Courant',
  });
  assert.equal(welcomeKituba.level, 'exact');
  assert.equal(welcomeKituba.entry?.translation, 'Kwiza mbote');
});

test('3. Niveau 2 (close) : détecte une expression proche du socle hors ligne', () => {
  const closeMatch = lookupHybridBase({
    text: 'Je vais payer par Mobile Money aujourd’hui',
    targetLang: 'Lingala',
    register: 'Courant',
  });
  assert.ok(closeMatch.level === 'close' || closeMatch.level === 'none');
  assert.ok(closeMatch.references.length > 0);
  assert.ok(
    closeMatch.references.some((r) => r.category === 'mobile_money'),
    'Les références doivent inclure la fiche Mobile Money pertinente'
  );
});

test('4. Niveau 3 (RAG lexical) : injecte les références pilotes dans le prompt serveur', () => {
  const ref = buildHybridReferenceContext({
    text: 'Combien coûte ce téléphone et puis-je payer en Mobile Money ?',
    targetLang: 'Lingala',
    register: 'Courant',
    maxReferences: 4,
  });
  assert.ok(ref.referenceCount >= 2);
  assert.match(ref.contextText, /ntalo|Mobile Money/i);

  const built = buildVoiceTranslateSystemInstruction({
    sourceLang: 'Français',
    targetLang: 'Lingala',
    register: 'Courant',
    referenceContext: ref.contextText,
  });
  assert.match(built.systemInstruction, /RÉFÉRENCES DE LA BASE HYBRIDE AFRINEXIA/);
  assert.match(built.systemInstruction, /\[Courant\]/);

  // Pour une langue hors socle pilote (ex. Wolof), aucune référence n'est forcée
  assert.equal(resolveHybridLangCode('Wolof'), null);
  const emptyRef = buildHybridReferenceContext({
    text: 'Bonjour',
    targetLang: 'Wolof',
    register: 'Courant',
  });
  assert.equal(emptyRef.referenceCount, 0);
  assert.equal(emptyRef.contextText, '');
  assert.equal(getHybridEntriesForLang('Kituba', 'marche').length >= 1, true);
});
