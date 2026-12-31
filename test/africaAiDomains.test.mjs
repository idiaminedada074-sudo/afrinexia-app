import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  AFRICA_AI_18_DOMAINS,
  buildDomainGuidanceDirective,
  detectAfricaAiDomain,
  getStarterPromptsForCategory,
  STARTER_PROMPTS_BY_CATEGORY,
} from '../src/utils/africaAiDomains.ts';
import { buildAfricaAiSystemInstruction } from '../src/utils/africaAiHelpers.ts';
import { USER_CATEGORIES } from '../src/utils/ecosystem.ts';
import { AfricaAiView } from '../src/components/modules/AfricaAiView.tsx';

function withMockLocalStorage(fn) {
  const map = new Map();
  const prevWindow = globalThis.window;
  globalThis.window = {
    localStorage: {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k),
    },
  };
  try {
    return fn();
  } finally {
    globalThis.window = prevWindow;
  }
}

test('1. Catalogue officiel des 18 domaines complet et numéroté de 1 à 18 sans doublon', () => {
  assert.equal(AFRICA_AI_18_DOMAINS.length, 18);
  const orders = AFRICA_AI_18_DOMAINS.map((d) => d.order);
  assert.deepEqual(
    orders,
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]
  );
  const ids = new Set(AFRICA_AI_18_DOMAINS.map((d) => d.id));
  assert.equal(ids.size, 18);
});

test('2. Détection automatique exacte sur les 18 domaines professionnels', () => {
  const cases = [
    ['Rédige un courrier administratif adressé à la mairie de Brazzaville.', 'admin_redaction'],
    ['Comment préparer mon entretien d’embauche pour un poste de superviseur ?', 'emploi_recrutement'],
    ['Aide-moi à faire un business plan pour lancer mon activité à Brazzaville.', 'entrepreneuriat'],
    ['Comment calculer ma marge commerciale et négocier avec un grossiste ?', 'commerce_vente'],
    ['Aide-moi à établir un budget mensuel et suivi de trésorerie en FCFA.', 'finance_comptabilite'],
    ['Prépare une fiche de révision claire pour le baccalauréat de physique.', 'education_apprentissage'],
    ['Quel calendrier pour la culture du manioc et l’élevage de poulets ?', 'agriculture_elevage'],
    ['Quelles précautions pour prévenir le paludisme et améliorer l’hygiène ?', 'sante_prevention'],
    ['Quelles sont les bases du contrat de travail et du bail commercial OHADA ?', 'droit_reglementation'],
    ['J’ai un bug TypeScript dans mon API Node et je veux sécuriser mon code.', 'technologie_code'],
    ['Propose un slogan et une campagne réseaux sociaux pour ma marque.', 'communication_marketing'],
    ['Comment dit-on merci beaucoup en Lingala et en Kituba ?', 'culture_langues'],
    ['Prépare un itinéraire de voyage entre Brazzaville et Pointe-Noire avec visa.', 'tourisme_mobilite'],
    ['Comment dimensionner un petit kit solaire et organiser le recyclage des déchets ?', 'environnement_durable'],
    ['Propose un plan d’action et tableau de bord pour organiser mon équipe.', 'gestion_management'],
    ['Vérifie les dernières actualités sur les décisions du sommet régional.', 'actualites_recherche'],
    ['Analyse et corrige mon CV et rédige une lettre de motivation.', 'cv_dossiers'],
    ['En tant que particulier, quels conseils pratiques pour mon quotidien ?', 'assistance_profils'],
  ];

  for (const [prompt, expectedId] of cases) {
    const res = detectAfricaAiDomain(prompt);
    assert.equal(res.domain.id, expectedId, `Échec détection pour : "${prompt}"`);
  }
});

test('3. Garde-fous stricts pour Santé, Droit, Finance et signaux d’urgence médicale', () => {
  const health = detectAfricaAiDomain('Mon bébé a une fièvre élevée et je veux une ordonnance.');
  assert.equal(health.domain.id, 'sante_prevention');
  assert.equal(health.domain.isSensitive, true);
  assert.equal(health.isUrgentHealthSignal, false);

  const urgentHealth = detectAfricaAiDomain('Douleur thoracique et difficulté à respirer.');
  assert.equal(urgentHealth.domain.id, 'sante_prevention');
  assert.equal(urgentHealth.isUrgentHealthSignal, true);
  const urgentDirective = buildDomainGuidanceDirective(urgentHealth);
  assert.match(urgentDirective, /GARDE-FOU SANTÉ STRICT/);
  assert.match(urgentDirective, /JAMAIS de diagnostic médical/);
  assert.match(urgentDirective, /ALERTE URGENCE SANTÉ DÉTECTÉE/);

  const legal = detectAfricaAiDomain('Mon propriétaire veut rompre le bail, quel article de loi invoquer ?');
  assert.equal(legal.domain.id, 'droit_reglementation');
  assert.equal(legal.domain.isSensitive, true);
  const legalDirective = buildDomainGuidanceDirective(legal);
  assert.match(legalDirective, /GARDE-FOU DROIT STRICT/);
  assert.match(legalDirective, /N’invente JAMAIS un article de loi/);
  assert.match(legalDirective, /avocat/);

  const finance = detectAfricaAiDomain('Analyse ma trésorerie comptable et mes impôts en FCFA.');
  assert.equal(finance.domain.id, 'finance_comptabilite');
  assert.equal(finance.domain.isSensitive, true);
  const finDirective = buildDomainGuidanceDirective(finance);
  assert.match(finDirective, /GARDE-FOU FINANCE OBLIGATOIRE/);
  assert.match(finDirective, /expert-comptable/);
  assert.match(finDirective, /Faits vérifiés \/ Données saisies/);
  assert.match(finDirective, /Estimations/);
  assert.match(finDirective, /Hypothèses/);
});

test('4. Mode Rapport 1 bloc Android : prompt système structuré sans troncature à 90 mots', () => {
  const detected = detectAfricaAiDomain('Prépare un plan financier pour mon atelier à Brazzaville.');
  const sys = buildAfricaAiSystemInstruction({
    userCategory: 'Entrepreneur',
    todayDateContext: 'dimanche 27 décembre 2026',
    redactionLang: 'Français',
    ecoMode: true,
    useSearch: false,
    detectedDomain: detected,
    singleBlockReport: true,
  });

  assert.match(sys, /ROUTAGE AUTOMATIQUE DE DOMAINE/);
  assert.match(sys, /MODE RAPPORT COMPLET EN UN SEUL BLOC \(OPTIMISÉ COPIE ANDROID\) ACTIVÉ/);
  assert.match(sys, /Évite impérativement les tableaux complexes à colonnes/);
  assert.equal(sys.includes('<90 mots'), false);
  assert.match(sys, /MODE ECO-DATA \(SYNTHÈSE STRUCTURÉE\)/);
});

test('5. Suggestions d’accueil dédiées pour les 10 catégories officielles de profils', () => {
  assert.equal(USER_CATEGORIES.length, 10);
  for (const category of USER_CATEGORIES) {
    const prompts = STARTER_PROMPTS_BY_CATEGORY[category];
    assert.ok(Array.isArray(prompts) && prompts.length >= 2, `Prompts manquants pour ${category}`);
    assert.deepEqual(getStarterPromptsForCategory(category), prompts);
  }
  assert.deepEqual(getStarterPromptsForCategory('Inconnu'), STARTER_PROMPTS_BY_CATEGORY.Particulier);
});

test('6. Rendu UI Module 01 AFRI IA : profils étendus, bouton Rapport 1 bloc et actions rapides préservées', () => {
  const htmlPme = withMockLocalStorage(() =>
    renderToStaticMarkup(
      React.createElement(AfricaAiView, {
        userCategory: 'PME',
        userName: 'Gérant Test',
        ecoMode: false,
        isOffline: false,
        onOpenModule: () => {},
      })
    )
  );

  assert.match(htmlPme, /trésorerie et de stock en FCFA pour une PME/);
  assert.match(htmlPme, /data-testid="single-block-report-toggle"/);
  assert.match(htmlPme, /Rapport complet \(1 bloc\)/);
  assert.match(htmlPme, /data-testid="private-session-toggle"/);
  assert.match(htmlPme, /Session privée/);
  assert.doesNotMatch(htmlPme, /Rapport en 1 bloc \(Android\)/);
  assert.doesNotMatch(htmlPme, /Zéro sauvegarde/);
  assert.match(htmlPme, /Rédiger un CV/);
  assert.match(htmlPme, /Fiche projet/);
  assert.match(htmlPme, /Traduire/);
  assert.match(htmlPme, /Recherche/);
  assert.match(htmlPme, /AFRI VOICE/);
  assert.match(htmlPme, /AFRI BUSINESS/);
  assert.match(htmlPme, /AFRI LEARN/);
});
