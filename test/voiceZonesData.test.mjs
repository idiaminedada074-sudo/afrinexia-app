import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VOICE_FICHES_DATA,
  resolveZoneSelectionForTargetLanguage,
} from '../src/utils/voiceZonesData.ts';
import { CENTRAL_LANGUAGE_CATALOG } from '../src/utils/ecosystem.ts';

function getZoneDetails(targetLang) {
  const match = resolveZoneSelectionForTargetLanguage(targetLang);
  if (!match) return null;
  const fiche = VOICE_FICHES_DATA.find((f) => f.fiche_id === match.ficheId);
  const zone = fiche?.zones.find((z) => z.zone_id === match.zoneId);
  const expr = fiche?.expressions[zone?.langue_code];
  return { fiche, zone, expr };
}

test('1. Par défaut au démarrage (Lingala) : République du Congo (+242), Brazzaville & Nord & Lingala de Brazzaville', () => {
  const res = getZoneDetails('Lingala');
  assert.ok(res);
  assert.equal(res.fiche.pays, 'République du Congo');
  assert.equal(res.fiche.indicatif, '+242');
  assert.match(res.zone.nom_zone, /Brazzaville & Nord/i);
  assert.equal(res.zone.langue_nom, 'Lingala de Brazzaville');
  assert.equal(res.expr.usages.salutation, 'Mbote / Sango nini ?');
});

test('2. Kituba (Munukutuba) : Pointe-Noire / Sud Congo (+242) et 5 expressions Kituba', () => {
  const res = getZoneDetails('Kituba (Munukutuba)');
  assert.ok(res);
  assert.equal(res.fiche.pays, 'République du Congo');
  assert.equal(res.fiche.indicatif, '+242');
  assert.match(res.zone.nom_zone, /Pointe-Noire \/ Sud Congo/i);
  assert.equal(res.zone.langue_nom, 'Kituba (Munukutuba)');
  assert.equal(res.expr.usages.salutation, 'Mbote / Inki mutindu ?');
});

test('3. Bambara : Mali (+223), zone Bamako et 5 expressions Bambara', () => {
  const res = getZoneDetails('Bambara');
  assert.ok(res);
  assert.equal(res.fiche.pays, 'Mali');
  assert.equal(res.fiche.indicatif, '+223');
  assert.match(res.zone.langue_nom, /Bambara/);
  assert.match(res.expr.usages.salutation, /I ni sogoma/);
});

test('4. Wolof : Sénégal (+221), zone Dakar et 5 expressions Wolof', () => {
  const res = getZoneDetails('Wolof');
  assert.ok(res);
  assert.equal(res.fiche.pays, 'Sénégal');
  assert.equal(res.fiche.indicatif, '+221');
  assert.equal(res.zone.langue_nom, 'Wolof');
  assert.match(res.expr.usages.salutation, /Nanga def/);
});

test("5. Swahili : Afrique de l'Est (+254 / +255) et 5 expressions Kiswahili", () => {
  const res = getZoneDetails('Swahili');
  assert.ok(res);
  assert.match(res.fiche.pays, /Afrique de l'Est/);
  assert.match(res.zone.langue_nom, /Swahili/);
  assert.match(res.expr.usages.salutation, /Habari gani/);
});

test('6. Yoruba, Haoussa/Hausa, Français, Anglais, Sango, Espagnol, Portugais, Arabe, Kikongo, Lingala de Brazzaville : chaque fiche comporte les 5 expressions', () => {
  for (const lang of [
    'Yoruba',
    'Haoussa',
    'Hausa',
    'Français',
    'Anglais',
    'Sango',
    'Espagnol',
    'Portugais',
    'Arabe',
    'Kikongo',
    'Lingala de Brazzaville',
  ]) {
    const res = getZoneDetails(lang);
    assert.ok(res, `Doit résoudre ${lang}`);
    for (const k of ['salutation', 'reponse_polie', 'accueil', 'prix', 'negociation']) {
      assert.ok(
        typeof res.expr.usages[k] === 'string' && res.expr.usages[k].trim().length > 0,
        `${lang} doit contenir l'expression ${k}`
      );
    }
  }
});

test('7. Arabe, Portugais et Espagnol disposent d\'une prononciation phonétique lisible en français pour le repli universel fr-FR', () => {
  for (const lang of ['Arabe', 'Portugais', 'Espagnol']) {
    const res = getZoneDetails(lang);
    assert.ok(res);
    for (const k of ['salutation', 'reponse_polie', 'accueil', 'prix', 'negociation']) {
      assert.ok(
        typeof res.expr.phonetics[k] === 'string' && res.expr.phonetics[k].trim().length > 0,
        `${lang} doit contenir la phonétique ${k}`
      );
    }
  }
});

test('8. Source unique : les 65 langues du Lexique hors-ligne correspondent exactement à Fiche Pays & Zones sans doublons', () => {
  assert.equal(CENTRAL_LANGUAGE_CATALOG.length, 65);
  const canonicalSet = new Set(CENTRAL_LANGUAGE_CATALOG.map((e) => e.canonicalName.toLowerCase()));
  assert.equal(canonicalSet.size, 65, 'Zéro doublon toléré dans CENTRAL_LANGUAGE_CATALOG');
  const keys = ['salutation', 'reponse_polie', 'accueil', 'prix', 'negociation'];

  for (const entry of CENTRAL_LANGUAGE_CATALOG) {
    const zoneDetails = getZoneDetails(entry.canonicalName);
    assert.ok(zoneDetails, `La langue ${entry.canonicalName} doit résoudre une fiche pays`);
    assert.equal(entry.samplePhrases.length, 5, `${entry.canonicalName} doit exposer les 5 expressions`);

    keys.forEach((key, idx) => {
      const phrase = entry.samplePhrases[idx];
      assert.equal(
        phrase.local,
        zoneDetails.expr.usages[key],
        `${entry.canonicalName} (${key}) local doit être identique entre Lexique et Fiche Pays`
      );
      assert.equal(
        phrase.phonetic,
        zoneDetails.expr.phonetics[key],
        `${entry.canonicalName} (${key}) phonétique doit être identique entre Lexique et Fiche Pays`
      );
    });
  }

  const arabic = CENTRAL_LANGUAGE_CATALOG.find((l) => l.id === 'arb');
  assert.ok(arabic);
  assert.equal(arabic.samplePhrases[0].local, 'Assalamu alaykum / Kayfa haluka?');
  assert.equal(arabic.samplePhrases[0].phonetic, 'As-sa-la-mou a-laï-koum / Kaï-fa ha-lou-ka ?');
});

test('9. Phonétique 100 % francophone dans tout le lexique hors-ligne (zéro "ay", "oo", "ee" ou "u" prononcé "ou")', () => {
  for (const entry of CENTRAL_LANGUAGE_CATALOG) {
    for (const phrase of entry.samplePhrases) {
      assert.equal(/ay/i.test(phrase.phonetic), false, `${entry.id}: "ay" interdit dans "${phrase.phonetic}"`);
      assert.equal(/oo/i.test(phrase.phonetic), false, `${entry.id}: "oo" interdit dans "${phrase.phonetic}"`);
      assert.equal(/ee/i.test(phrase.phonetic), false, `${entry.id}: "ee" interdit dans "${phrase.phonetic}"`);
      assert.equal(
        /[^\u0000-\u024F\s.,!?;:'"’«»()-]/.test(phrase.phonetic),
        false,
        `${entry.id}: caractère non-latin interdit dans la phonétique "${phrase.phonetic}"`
      );
      if (entry.id !== 'fra') {
        assert.equal(
          /(?<![oOgGqQ])u/i.test(phrase.phonetic),
          false,
          `${entry.id}: "u" isolé interdit dans "${phrase.phonetic}" (utiliser "ou")`
        );
      }
    }
  }
});

test('10. Les 24 nouvelles langues officielles africaines sont toutes présentes avec pays, alias et 5 phrases', () => {
  const expectedAdded = [
    'Sango',
    'Tshiluba',
    'Kinyarwanda',
    'Kirundi',
    'Amharique',
    'Oromo',
    'Tigrigna',
    'Somali',
    'Afar',
    'Malgache',
    'Comorien',
    'Chichewa',
    'Shona',
    'Ndébélé',
    'Sesotho',
    'Setswana',
    'Siswati',
    'IsiZulu',
    'IsiXhosa',
    'Sepedi',
    'Xitsonga',
    'Tshivenda',
    'Afrikaans',
    'Amazigh',
  ];
  for (const name of expectedAdded) {
    const entry = CENTRAL_LANGUAGE_CATALOG.find((l) => l.canonicalName === name);
    assert.ok(entry, `Langue officielle manquante dans CENTRAL_LANGUAGE_CATALOG : ${name}`);
    assert.equal(entry.samplePhrases.length, 5, `${name} doit avoir 5 phrases hors-ligne`);
    assert.ok(entry.region.trim().length > 0);
    assert.ok(entry.nativeName.trim().length > 0);
    assert.ok(entry.aliases.length > 0);
  }
});

test('11. Fiche n°11 — Tchad (+235) placée juste après la Fiche n°10 avec Arabe tchadien (Choa) et Sara (Ngambay)', () => {
  const idx10 = VOICE_FICHES_DATA.findIndex((f) => f.fiche_id === 10);
  assert.ok(idx10 >= 0);
  const fiche11 = VOICE_FICHES_DATA[idx10 + 1];
  assert.ok(fiche11);
  assert.equal(fiche11.fiche_id, 11);
  assert.equal(fiche11.pays, 'Tchad');
  assert.equal(fiche11.indicatif, '+235');
  assert.equal(fiche11.sous_region, 'Afrique Centrale');
  assert.equal(fiche11.zones.length, 2);
  assert.equal(fiche11.zones[0].nom_zone, "N'Djaména, Abéché & Centre");
  assert.equal(fiche11.zones[0].langue_nom, 'Arabe tchadien (Choa)');
  assert.equal(fiche11.zones[1].nom_zone, 'Moundou, Sarh & Sud');
  assert.equal(fiche11.zones[1].langue_nom, 'Sara (Ngambay)');

  const arabeTchad = getZoneDetails('Arabe tchadien');
  assert.ok(arabeTchad);
  assert.equal(arabeTchad.fiche.fiche_id, 11);
  assert.equal(arabeTchad.expr.usages.salutation, 'Salaam alekoum / Lalêkou / Inta afé ?');
  assert.equal(arabeTchad.expr.usages.reponse_polie, 'Alekoum salaam, ana afé, shukkran.');
  assert.equal(arabeTchad.expr.usages.accueil, "Marhaban, kef ana nagdar ni'aawinak ?");
  assert.equal(arabeTchad.expr.usages.prix, 'Da bekam ?');
  assert.equal(arabeTchad.expr.usages.negociation, 'Naggis al-taman chiya, min fadlak.');
  assert.equal(arabeTchad.expr.phonetics.salutation, 'Sa-lam a-lé-koum, la-lé-kou, in-ta a-fé ?');
  assert.equal(arabeTchad.expr.phonetics.reponse_polie, 'A-lé-koum sa-lam, a-na a-fé, chouk-rane.');
  assert.equal(arabeTchad.expr.phonetics.accueil, 'Mar-ha-bane, kéf a-na nag-dar ni-a-wi-nak ?');
  assert.equal(arabeTchad.expr.phonetics.prix, 'Da bé-kam ?');
  assert.equal(arabeTchad.expr.phonetics.negociation, 'Nag-guiss al-ta-mane chi-ya, mine fad-lak.');

  const sara = getZoneDetails('Sara (Ngambay)');
  assert.ok(sara);
  assert.equal(sara.fiche.fiche_id, 11);
  assert.equal(sara.expr.usages.salutation, 'Lale / I bi kɔɔ ?');
  assert.equal(sara.expr.phonetics.salutation, 'La-lé, i bi kô ?');
  assert.equal(sara.expr.phonetics.negociation, 'Tô gô né tô.');
});

test('12. Les 25 langues officielles et administratives africaines ajoutées sont toutes présentes sans doublon ni fusion Bambara/Dioula', () => {
  const expected25 = [
    'Peul',
    'Mooré',
    'Dioula',
    'Bissa',
    'Soninké',
    'Tamasheq',
    'Songhaï',
    'Hassaniya',
    'Éwé',
    'Kabiyè',
    'Akan',
    'Igbo',
    'Créole de Guinée-Bissau',
    'Créole cap-verdien',
    'Forro',
    'Créole seychellois',
    'Créole mauricien',
    'Tigré',
    'Sidama',
    'Wolaytta',
    'Tonga',
    'Kalanga',
    'Nambya',
    'Ndau',
    'Chibarwe',
  ];
  assert.equal(expected25.length, 25);

  for (const name of expected25) {
    const entry = CENTRAL_LANGUAGE_CATALOG.find((l) => l.canonicalName === name);
    assert.ok(entry, `Langue officielle manquante dans CENTRAL_LANGUAGE_CATALOG : ${name}`);
    assert.equal(entry.samplePhrases.length, 5, `${name} doit avoir 5 phrases hors-ligne`);
    assert.ok(entry.region.trim().length > 0);
    assert.ok(entry.nativeName.trim().length > 0);
    assert.ok(entry.aliases.length > 0);
  }

  const bambara = CENTRAL_LANGUAGE_CATALOG.find((l) => l.id === 'bam');
  const dioula = CENTRAL_LANGUAGE_CATALOG.find((l) => l.id === 'dyu');
  assert.ok(bambara && dioula);
  assert.notEqual(bambara.id, dioula.id);
  assert.notEqual(bambara.canonicalName, dioula.canonicalName);
});


