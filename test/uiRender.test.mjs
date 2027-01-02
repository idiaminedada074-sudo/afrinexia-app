import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HomeHub } from '../src/components/HomeHub.tsx';
import { AfricaBusinessPanel } from '../src/components/modules/AfricaBusinessView.tsx';
import { AfricaCallPanel } from '../src/components/modules/AfricaCallView.tsx';
import { AfricaPayPanel } from '../src/components/modules/AfricaPayView.tsx';
import { AfricaConnectPanel, AfricaCommunityPanel } from '../src/components/modules/SocialManagementView.tsx';
import { AfricaManagementPanel } from '../src/components/modules/AfricaManagementView.tsx';
import { AfricaVoiceView } from '../src/components/modules/AfricaVoiceView.tsx';
import {
  AfricaCulturePanel,
  AfricaNewsPanel,
  AfricaMapPanel,
  AfricaLearnPanel,
} from '../src/components/modules/KnowledgeModulesView.tsx';
import { AfricaAiView } from '../src/components/modules/AfricaAiView.tsx';
import { ModuleContainer } from '../src/components/ModuleContainer.tsx';
import {
  ProfileView,
  PrivacyPolicyModal,
  SupportContactModal,
} from '../src/components/ProfileView.tsx';
import { TopBar } from '../src/components/TopBar.tsx';
import { UpcomingFeatureModal } from '../src/components/UpcomingFeatureModal.tsx';
import { AboutRoadmapModal } from '../src/components/AboutRoadmapModal.tsx';
import { AdminUnlockModal } from '../src/components/AdminUnlockModal.tsx';
import { OFFICIAL_LOGO_ASSET } from '../src/components/OfficialLogo.tsx';
import { BUSINESS_LISTINGS_STORAGE_KEY } from '../src/utils/businessHelpers.ts';
import { CALL_BLOCKED_IDS_KEY } from '../src/utils/callHelpers.ts';
import { SEED_CONTACTS } from '../src/data/seedData.ts';
import { USER_CATEGORIES } from '../src/utils/ecosystem.ts';

function withMockLocalStorage(seedMap, fn) {
  const map = new Map(Object.entries(seedMap || {}));
  const previousWindow = globalThis.window;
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
    globalThis.window = previousWindow;
  }
}

test('1. Rendu HomeHub Super-App (accueil) : recherche rapide, Mode Eco-Data, grille 3/4 colonnes, points de statut et boutons Feuille de route & Vision / Profil', () => {
  const html = renderToStaticMarkup(
    React.createElement(HomeHub, {
      userCategory: 'Particulier',
      onChangeCategory: () => {},
      userName: 'Visiteur Brazzaville',
      onChangeUserName: () => {},
      ecoMode: true,
      onToggleEcoMode: () => {},
      statusOverrides: {},
      onOpenModule: () => {},
      showHero: true,
    })
  );

  // En-tête officiel + recherche rapide + indicateur Mode Eco-Data + grille 3/4 colonnes
  assert.match(html, /data-testid="home-superapp-hero"/);
  assert.match(html, /data-testid="home-quick-search"/);
  assert.match(html, /placeholder="Rechercher\.\.\."/);
  assert.match(html, /data-testid="home-eco-indicator"/);
  assert.match(html, /Mode Eco-Data : ON/);
  assert.match(html, /grid-cols-3 sm:grid-cols-4/);
  assert.match(html, /w-16 h-16/);
  assert.match(html, /data-testid="open-about-roadmap-btn"/);
  assert.match(html, /Feuille de route &amp; Vision/);
  assert.match(html, /data-testid="open-profile-btn"/);
  assert.match(html, /Profil/);
  // Pastille verte (#10B981) uniquement sur 03 AFRI CALL, orange (#F59E0B) sur tous les autres + cadenas sur 12 AFRI MANAGEMENT
  assert.match(html, /data-testid="module-status-dot-africa-call" data-status="disponible"[^>]*bg-\[#10B981\]/);
  for (const modId of [
    'africa-ai',
    'africa-voice',
    'africa-business',
    'africa-pay',
    'africa-culture',
    'africa-news',
    'africa-map',
    'africa-learn',
    'africa-community',
    'africa-connect',
    'africa-management',
  ]) {
    assert.match(html, new RegExp(`data-testid="module-status-dot-${modId}" data-status="en-test"[^>]*bg-\\[#F59E0B\\]`));
  }
  assert.match(html, /data-testid="admin-only-badge"/);
  // La feuille de route et les formulaires de profil ne sont plus empilés sur l'accueil
  assert.doesNotMatch(html, /data-testid="official-roadmap-section"/);
  assert.doesNotMatch(html, /id="user-name-input"/);
  assert.doesNotMatch(html, />Ouvrir</);

  // Libellés accessibles alignés sur les pastilles de l'accueil
  assert.match(html, /aria-label="03 AFRI CALL — Disponible"/);
  assert.match(html, /aria-label="04 AFRI BUSINESS — En test"/);
  assert.match(html, /aria-label="05 AFRI PAY — En test"/);
  assert.match(html, /aria-label="12 AFRI MANAGEMENT — En test · Accès administrateur requis"/);

  // Vérification de la vue catalogue détaillée (showHero: false)
  const catalogHtml = renderToStaticMarkup(
    React.createElement(HomeHub, {
      userCategory: 'Particulier',
      onChangeCategory: () => {},
      userName: 'Visiteur Brazzaville',
      onChangeUserName: () => {},
      ecoMode: false,
      onToggleEcoMode: () => {},
      statusOverrides: {},
      onOpenModule: () => {},
      showHero: false,
    })
  );
  const callIdx = catalogHtml.indexOf('AFRI CALL');
  const callSlice = catalogHtml.slice(callIdx, catalogHtml.indexOf('</button>', callIdx));
  assert.match(callSlice, /Disponible/);
  const bizIdx = catalogHtml.indexOf('AFRI BUSINESS');
  const bizSlice = catalogHtml.slice(bizIdx, catalogHtml.indexOf('</button>', bizIdx));
  assert.match(bizSlice, /Disponible/);
  const payIdx = catalogHtml.indexOf('AFRI PAY');
  const paySlice = catalogHtml.slice(payIdx, catalogHtml.indexOf('</button>', payIdx));
  assert.match(paySlice, /En préparation/);
});

test('2. Rendu AFRI BUSINESS : badge Exemple Démo, note explicative et badge Ajouté par utilisateur', () => {
  const customOffer = [
    {
      id: 'biz-local-999',
      name: 'Atelier Couture Bacongo Test',
      category: 'Artisanat & Mode',
      district: 'Bacongo',
      city: 'Brazzaville',
      description: 'Créations locales.',
      priceLabel: 'Robe',
      priceFcfa: 15000,
      verified: false,
      isUserAdded: true,
    },
  ];

  const html = withMockLocalStorage(
    { [BUSINESS_LISTINGS_STORAGE_KEY]: JSON.stringify(customOffer) },
    () =>
      renderToStaticMarkup(
        React.createElement(AfricaBusinessPanel, {
          ecoMode: false,
          isOffline: false,
        })
      )
  );

  assert.match(html, /Les fiches marquées <strong>Exemple Démo<\/strong> illustrent le fonctionnement du catalogue/);
  assert.match(html, /Exemple Démo/);
  assert.match(html, /Ajouté par utilisateur/);
  assert.match(html, /Atelier Couture Bacongo Test/);
  assert.doesNotMatch(html, /· Vérifié/);
});

test('3. Rendu AFRI CONNECT : badge Exemple Démo et note explicative sans Vérifié', () => {
  const html = renderToStaticMarkup(React.createElement(AfricaConnectPanel));
  assert.match(html, /Les fiches marquées <strong>Exemple Démo<\/strong> illustrent le fonctionnement du catalogue/);
  assert.match(html, /Exemple Démo/);
  assert.doesNotMatch(html, /· Vérifié/);
});

test('4. Rendu AFRI CALL : répertoire rapide, Appel Audio (Mode Éco-Data), Appel Vidéo, Notes vocales rapides et historique', () => {
  const html = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaCallPanel, {
        onReport: () => {},
      })
    )
  );

  assert.match(html, /Mode Pilote Léger · Actif/);
  assert.match(html, /Connexion sécurisée · 0 publicité/);
  assert.match(html, /Support AFRINEXIA/);
  assert.match(html, /Équipe Pilote Brazzaville/);
  assert.match(html, /Appel Audio \(Mode Éco-Data\)/);
  assert.match(html, /Appel Vidéo/);
  assert.match(html, /Notes vocales rapides/);
  assert.match(html, /Enregistrer une note vocale/);

  const htmlHistory = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaCallPanel, {
        onReport: () => {},
        initialTab: 'history',
      })
    )
  );
  assert.match(htmlHistory, /Historique des appels récents/);
});

test('5. Rendu AFRI PAY : bannière réglementaire, simulateur Mobile Money, QR SPECIMEN / DÉMO et journal des reçus', () => {
  const html = withMockLocalStorage({}, () =>
    renderToStaticMarkup(React.createElement(AfricaPayPanel))
  );

  assert.match(
    html,
    /Module en préparation réglementaire — Mode Démonstration uniquement\. Aucune transaction financière réelle n&#x27;est débitée durant la phase pilote à Brazzaville\./
  );
  assert.match(html, /Simulateur de paiement Mobile Money \(FCFA\)/);
  assert.match(html, /MTN MoMo/);
  assert.match(html, /Airtel Money/);
  assert.match(html, /Abonnement AFRINEXIA Pro/);
  assert.match(html, /Achat AFRI BUSINESS/);
  assert.match(html, /SPECIMEN \/ DÉMO/);
  assert.match(html, /<svg/);
  assert.match(html, /Journal des reçus de test/);
});

test('6. Rendu AFRI MANAGEMENT : masquage PIN par défaut et affichage conditionnel Fondateur', () => {
  // 1) État verrouillé par défaut : aucun nom du Fondateur, ni Délégations, ni Finances visibles
  const lockedHtml = withMockLocalStorage({ aa_founder_pin_v1: 'pinv1:configured' }, () =>
    renderToStaticMarkup(
      React.createElement(AfricaManagementPanel, {
        userCategory: 'Particulier',
        statusOverrides: {},
        onChangeModuleStatus: () => {},
        reports: [],
        onResolveReport: () => {},
      })
    )
  );

  assert.match(lockedHtml, /Administration AFRINEXIA/);
  assert.match(lockedHtml, /Espace Fondateur — Accès Verrouillé/);
  assert.match(lockedHtml, /Déverrouiller/);
  assert.match(lockedHtml, /Déploiement progressif des 12 modules officiels/);
  assert.match(lockedHtml, /Signalements &amp; Modération/);
  assert.match(lockedHtml, /Catégories d’utilisateurs &amp; Droits d’accès/);

  // Confidentialité stricte avant déverrouillage PIN
  assert.doesNotMatch(lockedHtml, /Ndolom Amine/);
  assert.doesNotMatch(lockedHtml, /Délégations &amp; Sécurité/);
  assert.doesNotMatch(lockedHtml, /Décisions &amp; Finances/);

  // Ordre officiel Article 5 : 04 AFRI BUSINESS avant 05 AFRI PAY avant 08 AFRI MAP avant 10 AFRI COMMUNITY avant 11 AFRI CONNECT
  const idxBiz = lockedHtml.indexOf('AFRI BUSINESS');
  const idxPay = lockedHtml.indexOf('AFRI PAY');
  const idxMap = lockedHtml.indexOf('AFRI MAP');
  const idxComm = lockedHtml.indexOf('AFRI COMMUNITY');
  const idxConn = lockedHtml.indexOf('AFRI CONNECT');
  assert.ok(idxBiz > 0 && idxBiz < idxPay && idxPay < idxMap && idxMap < idxComm && idxComm < idxConn);

  // 2) État déverrouillé après saisie du code PIN : espace complet + bouton Verrouiller l'espace
  const unlockedHtml = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaManagementPanel, {
        userCategory: 'Particulier',
        statusOverrides: {},
        onChangeModuleStatus: () => {},
        reports: [],
        onResolveReport: () => {},
        initialUnlocked: true,
      })
    )
  );

  assert.match(unlockedHtml, /Tableau de Contrôle Officiel du Fondateur/);
  assert.match(unlockedHtml, /Ndolom Amine/);
  assert.match(unlockedHtml, /Sécurité &amp; Code d’accès Fondateur/);
  assert.match(unlockedHtml, /Enregistrer le nouveau code/);
  assert.match(unlockedHtml, /L&#x27;intelligence propose, l&#x27;administration organise, le fondateur décide\./);
  assert.match(unlockedHtml, /Verrouiller l&#x27;espace/);
  assert.match(unlockedHtml, /3\. Administration &amp; Délégations/);
  assert.match(unlockedHtml, /Décisions &amp; Finances \(Accès Fondateur uniquement\)/);
  assert.match(unlockedHtml, /Suivi Financier &amp; Partenariats/);
  assert.match(unlockedHtml, /Registre des Décisions/);
});

test('7. Rendu AFRI COMMUNITY : numérotation Module 10, passerelles Business/Voice et bouton Signaler', () => {
  const html = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(ModuleContainer, {
        moduleId: 'africa-community',
        userCategory: 'Particulier',
        userName: 'Visiteur Brazzaville',
        ecoMode: false,
        isOffline: false,
        statusOverrides: {},
        onChangeModuleStatus: () => {},
        reports: [],
        onAddReport: () => {},
        onResolveReport: () => {},
        onBack: () => {},
        onOpenModule: () => {},
      })
    )
  );

  assert.match(html, /Module 10<\/span>[\s\S]*?Communauté &amp; Échanges<\/span>/);
  assert.match(html, /Disponible/);
  assert.doesNotMatch(html, /Statut du module/);
  assert.match(html, /10\. AFRI COMMUNITY/);
  assert.doesNotMatch(html, /Module 05/);
  assert.doesNotMatch(html, /05\. AFRI COMMUNITY/);

  assert.match(html, /Nadine B\./);
  assert.match(html, /Voir sur AFRI BUSINESS/);
  assert.match(html, /Grâce L\./);
  assert.match(html, /Écouter la prononciation \(AFRI VOICE\)/);
  assert.match(html, /Signaler/);

  const panelHtml = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaCommunityPanel, {
        userName: 'Visiteur Brazzaville',
        userCategory: 'Particulier',
        onReport: () => {},
        onOpenModule: () => {},
      })
    )
  );
  assert.match(panelHtml, /Voir sur AFRI BUSINESS/);
  assert.match(panelHtml, /Écouter la prononciation \(AFRI VOICE\)/);
});

test('8. Rendu HomeHub : ordre officiel Article 5 (01..12) sur accueil Super-App & catalogue détaillé, et modal À propos / Feuille de route', () => {
  const htmlPublic = renderToStaticMarkup(
    React.createElement(HomeHub, {
      userCategory: 'Particulier',
      isAdminAuthenticated: false,
      onChangeCategory: () => {},
      userName: 'Visiteur Brazzaville',
      onChangeUserName: () => {},
      ecoMode: false,
      onToggleEcoMode: () => {},
      statusOverrides: {},
      onOpenModule: () => {},
      showHero: true,
    })
  );
  assert.match(htmlPublic, /data-testid="admin-only-badge"/);
  assert.match(htmlPublic, /AFRI MANAGEMENT/);
  assert.doesNotMatch(htmlPublic, /Réservé Admin/);

  // Ordre strict 01..12 sur la grille compacte des médaillons
  const compactGrid = htmlPublic.slice(htmlPublic.indexOf('data-testid="modules-grid"'));
  const namesOrder = [
    'AFRI IA',
    'AFRI VOICE',
    'AFRI CALL',
    'AFRI BUSINESS',
    'AFRI PAY',
    'AFRI CULTURE',
    'AFRI NEWS',
    'AFRI MAP',
    'AFRI LEARN',
    'AFRI COMMUNITY',
    'AFRI CONNECT',
    'AFRI MANAGEMENT',
  ];
  let lastCompactIdx = -1;
  for (const name of namesOrder) {
    const idx = compactGrid.indexOf(`>${name}<`, lastCompactIdx + 1);
    assert.ok(idx > lastCompactIdx, `Médaillon ${name} manquant ou mal ordonné sur l'accueil Super-App`);
    lastCompactIdx = idx;
  }

  // Catalogue détaillé (showHero: false) : numéros, noms, statuts en ordre Article 5
  const htmlStandard = renderToStaticMarkup(
    React.createElement(HomeHub, {
      userCategory: 'Administrateur',
      isAdminAuthenticated: true,
      onChangeCategory: () => {},
      userName: 'Admin AFRINEXIA',
      onChangeUserName: () => {},
      ecoMode: false,
      onToggleEcoMode: () => {},
      statusOverrides: {},
      onOpenModule: () => {},
      showHero: false,
    })
  );

  assert.match(htmlStandard, /Les 12 modules officiels/i);

  const gridStart = htmlStandard.indexOf('data-testid="modules-grid"');
  assert.ok(gridStart > 0);
  const gridHtml = htmlStandard.slice(gridStart);

  const expectedSequence = [
    { num: '01', name: 'AFRI IA', status: 'Disponible' },
    { num: '02', name: 'AFRI VOICE', status: 'Disponible' },
    { num: '03', name: 'AFRI CALL', status: 'Disponible' },
    { num: '04', name: 'AFRI BUSINESS', status: 'Disponible' },
    { num: '05', name: 'AFRI PAY', status: 'En préparation' },
    { num: '06', name: 'AFRI CULTURE', status: 'Disponible' },
    { num: '07', name: 'AFRI NEWS', status: 'Disponible' },
    { num: '08', name: 'AFRI MAP', status: 'En préparation' },
    { num: '09', name: 'AFRI LEARN', status: 'En préparation' },
    { num: '10', name: 'AFRI COMMUNITY', status: 'Disponible' },
    { num: '11', name: 'AFRI CONNECT', status: 'En test' },
    { num: '12', name: 'AFRI MANAGEMENT', status: 'Disponible' },
  ];

  let prevIdx = -1;
  for (const item of expectedSequence) {
    const numIdx = gridHtml.indexOf(`>${item.num}<`, prevIdx + 1);
    const nameIdx = gridHtml.indexOf(`>${item.name}<`, numIdx);
    const statusIdx = gridHtml.indexOf(`>${item.status}<`, nameIdx);
    assert.ok(numIdx > prevIdx, `Numéro ${item.num} manquant ou mal ordonné`);
    assert.ok(nameIdx > numIdx, `Module ${item.name} introuvable après ${item.num}`);
    assert.ok(statusIdx > nameIdx, `Statut ${item.status} introuvable pour ${item.name}`);
    prevIdx = statusIdx;
  }

  // Modal À propos / Feuille de route : 4 étapes, fondateur, marché pilote et Mode Eco-Data
  const htmlModalStd = renderToStaticMarkup(
    React.createElement(AboutRoadmapModal, {
      open: true,
      ecoMode: false,
      onToggleEcoMode: () => {},
      onClose: () => {},
      onOpenUpcomingStage: () => {},
    })
  );
  assert.match(htmlModalStd, /Feuille de route &amp; Vision/);
  assert.match(htmlModalStd, /Déploiement progressif depuis Brazzaville/);
  assert.match(htmlModalStd, /12 services interconnectés/);
  assert.match(htmlModalStd, /data-testid="official-roadmap-section"/);
  assert.match(htmlModalStd, /4 étapes fixes/);
  assert.match(htmlModalStd, /Ndolom Amine/);
  assert.match(htmlModalStd, /Marché pilote : Brazzaville/);
  assert.match(htmlModalStd, /Mode standard actif/i);
  assert.match(htmlModalStd, /Mode Eco-Data : OFF/);

  const htmlModalEco = renderToStaticMarkup(
    React.createElement(AboutRoadmapModal, {
      open: true,
      ecoMode: true,
      onToggleEcoMode: () => {},
      onClose: () => {},
      onOpenUpcomingStage: () => {},
    })
  );
  assert.match(htmlModalEco, /Mode Eco-Data actif/i);
  assert.match(htmlModalEco, /Mode Eco-Data : ON/);
});

test('9. Rendu AFRI CONNECT : Module 11, fiches Association Congo Digital Solidaire et Clarisse Makaya, bouton Inviter à collaborer', () => {
  const html = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(ModuleContainer, {
        moduleId: 'africa-connect',
        userCategory: 'Particulier',
        userName: 'Visiteur Brazzaville',
        ecoMode: false,
        isOffline: false,
        statusOverrides: {},
        onChangeModuleStatus: () => {},
        reports: [],
        onAddReport: () => {},
        onResolveReport: () => {},
        onBack: () => {},
        onOpenModule: () => {},
      })
    )
  );

  assert.match(html, /Module 11<\/span>[\s\S]*?Réseau &amp; Partenariats<\/span>/);
  assert.match(html, /En test/);
  assert.doesNotMatch(html, /Statut du module/);
  assert.match(html, /11\. AFRI CONNECT/);
  assert.doesNotMatch(html, /Module 04/);
  assert.doesNotMatch(html, /04\. AFRI CONNECT/);

  // Ordre : Jean-Baptiste Okombi puis Association Congo Digital Solidaire puis Clarisse Makaya
  const idxOkombi = html.indexOf('Jean-Baptiste Okombi');
  const idxCongoDigital = html.indexOf('Association Congo Digital Solidaire');
  const idxClarisse = html.indexOf('Clarisse Makaya');
  assert.ok(idxOkombi > 0 && idxOkombi < idxCongoDigital && idxCongoDigital < idxClarisse);

  assert.match(html, /Association · Jeunesse &amp; Numérique/);
  assert.match(html, /Pointe-Noire · Lumumba/);
  assert.match(html, /Entrepreneur · Diaspora &amp; Investissement/);
  assert.match(html, /Diaspora Bridge Congo/);
  assert.match(html, /Paris \/ Brazzaville/);
  assert.match(html, /Exemple Démo/);
  assert.match(html, /Inviter à collaborer/);
});

test('10. Rendu AFRI BUSINESS : Module 04 · Commerce & Entreprises, masquage image en Mode Eco-Data et bouton AFRI PAY Proforma', () => {
  const htmlHeader = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(ModuleContainer, {
        moduleId: 'africa-business',
        userCategory: 'Particulier',
        userName: 'Visiteur Brazzaville',
        ecoMode: false,
        isOffline: false,
        statusOverrides: {},
        onChangeModuleStatus: () => {},
        reports: [],
        onAddReport: () => {},
        onResolveReport: () => {},
        onBack: () => {},
        onOpenModule: () => {},
      })
    )
  );

  assert.match(htmlHeader, /Module 04<\/span>[\s\S]*?Commerce &amp; Entreprises<\/span>/);
  assert.match(htmlHeader, /Disponible/);
  assert.doesNotMatch(htmlHeader, /Statut du module/);
  assert.match(htmlHeader, /04\. AFRI BUSINESS/);
  assert.doesNotMatch(htmlHeader, /Module 06/);
  assert.doesNotMatch(htmlHeader, /06\. AFRI BUSINESS/);
  assert.match(
    htmlHeader,
    /Entrepreneure utilisant AFRI BUSINESS dans sa boutique à Brazzaville/
  );

  const htmlEco = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaBusinessPanel, {
        ecoMode: true,
        isOffline: false,
      })
    )
  );

  assert.doesNotMatch(
    htmlEco,
    /Entrepreneure utilisant AFRI BUSINESS dans sa boutique à Brazzaville/
  );
  assert.doesNotMatch(htmlEco, /<img /);
  assert.match(htmlEco, /Mode Eco-Data · Illustration masquée/);

  const htmlProforma = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaBusinessPanel, {
        ecoMode: false,
        isOffline: false,
        initialTab: 'proforma',
      })
    )
  );

  const idxCopy = htmlProforma.indexOf('Copier le devis');
  const idxShare = htmlProforma.indexOf('Partager');
  const idxAfriPay = htmlProforma.indexOf(
    'Encaisser via AFRI PAY (Module 05 — En préparation)'
  );
  assert.ok(idxCopy > 0 && idxShare > idxCopy && idxAfriPay > idxShare);

  const htmlAssistant = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaBusinessPanel, {
        ecoMode: false,
        isOffline: false,
        initialTab: 'assistant',
        initialAssistResult: [
          'AFRINEXIA - Module 04. AFRI BUSINESS',
          'Votre partenaire de confiance pour vos besoins à Moungali, Brazzaville.',
          '',
          'Offre disponible : Kit solaire 50W',
          '- Panneau solaire 50W avec batterie intégrée',
          '- Matériel neuf prêt à poser',
          '- Disponibilité : 2 unités en stock',
          '- Tarif officiel : 45 000 FCFA',
          '- Zone de retrait / Livraison : Moungali, Brazzaville',
          '',
          'Contactez-nous dès maintenant par message ou par appel pour passer votre commande, réserver ou demander un devis proforma officiel.',
          '',
          "AFRINEXIA, l'innovation au cœur de votre activité.",
        ].join('\n'),
      })
    )
  );

  assert.match(htmlAssistant, /Quantité/);
  assert.match(
    htmlAssistant,
    /Générez en un clic des textes professionnels prêts pour WhatsApp, Facebook ou vos partenaires à Brazzaville\./
  );
  assert.match(htmlAssistant, /Texte généré par AFRI IA \(Français professionnel\)/);
  assert.doesNotMatch(htmlAssistant, /sans astérisques/i);
  assert.match(htmlAssistant, /AFRINEXIA - Module 04\. AFRI BUSINESS/);
  assert.match(htmlAssistant, /Offre disponible : Kit solaire 50W/);
  assert.match(htmlAssistant, /AFRINEXIA, l&#x27;innovation au cœur de votre activité\.|AFRINEXIA, l'innovation au cœur de votre activité\./);
  const idxBtnCopy = htmlAssistant.indexOf('>Copier<');
  const idxBtnShare = htmlAssistant.indexOf('>Partager<');
  const idxBtnProforma = htmlAssistant.indexOf('>Créer le devis proforma<');
  assert.ok(idxBtnCopy > 0 && idxBtnShare > idxBtnCopy && idxBtnProforma > idxBtnShare);

  // Onglet 2 : bouton Effacer le projet à côté de Ajouter une ligne + icône Supprimer active
  const idxAddLine = htmlProforma.indexOf('Ajouter une ligne');
  const idxResetProject = htmlProforma.indexOf('Effacer le projet');
  assert.ok(idxAddLine > 0 && idxResetProject > idxAddLine);
  assert.match(htmlProforma, /aria-label="Supprimer ligne 1"/);
  assert.doesNotMatch(htmlProforma, /disabled=""[^>]*aria-label="Supprimer ligne 1"/);

  // Onglet 1 : bouton Supprimer l'offre sur fiche utilisateur, pas de Rejeter / Retirer pour Particulier, bouton Effacer sur demandes envoyées
  const customOffer = JSON.stringify([
    {
      id: 'biz-local-test-1',
      name: 'Couture Test Poto-Poto',
      category: 'Artisanat & Mode',
      district: 'Poto-Poto',
      city: 'Brazzaville',
      description: 'Tenues sur mesure.',
      priceLabel: 'Ensemble',
      priceFcfa: 15000,
      verified: false,
      isUserAdded: true,
    },
  ]);

  const htmlUserDir = withMockLocalStorage(
    { aa_business_listings_v1: customOffer },
    () =>
      renderToStaticMarkup(
        React.createElement(AfricaBusinessPanel, {
          ecoMode: false,
          isOffline: false,
          userCategory: 'Particulier',
          initialQuotesSent: [
            {
              id: 'q-test-1',
              target: 'Couture Test Poto-Poto',
              district: 'Poto-Poto',
              need: '2 ensembles',
              time: '11:00',
            },
          ],
        })
      )
  );
  assert.match(htmlUserDir, /Ajouté par utilisateur/);
  assert.match(htmlUserDir, /Supprimer l&#x27;offre|Supprimer l'offre/);
  assert.doesNotMatch(htmlUserDir, /Rejeter \/ Retirer/);
  assert.match(htmlUserDir, /Demandes de devis envoyées \(1\)/);
  assert.match(htmlUserDir, />Effacer</);

  // Onglet 1 en profil Administrateur : bouton Rejeter / Retirer et Journal de modération au format exact
  const modLogJson = JSON.stringify([
    {
      id: 'bmod-test-1',
      businessId: 'biz-1',
      businessName: 'Atelier Mbongui Textiles & Pagne',
      district: 'Poto-Poto',
      action: 'rejet_admin',
      actor: 'Visiteur Brazzaville (Administrateur)',
      timestamp: '2026-12-17 16:31',
    },
  ]);
  const htmlAdminDir = withMockLocalStorage(
    {
      aa_business_listings_v1: customOffer,
      aa_business_moderation_log_v1: modLogJson,
    },
    () =>
      renderToStaticMarkup(
        React.createElement(AfricaBusinessPanel, {
          ecoMode: false,
          isOffline: false,
          userCategory: 'Administrateur',
          userName: 'Visiteur Brazzaville',
        })
      )
  );
  assert.match(htmlAdminDir, /Rejeter \/ Retirer/);
  assert.match(htmlAdminDir, /Supprimer l&#x27;offre|Supprimer l'offre/);
  assert.match(
    htmlAdminDir,
    /2026-12-17 16:31<\/span> · <strong>Atelier Mbongui Textiles &amp; Pagne<\/strong> \(Poto-Poto\) retiré par Administrateur\./
  );
  assert.doesNotMatch(htmlAdminDir, /Visiteur Brazzaville/);
  assert.doesNotMatch(htmlAdminDir, /Ndolom Amine/i);
  assert.doesNotMatch(htmlUserDir, /Ndolom Amine/i);
});

test('13. Rendu Corbeille de modération (Module 04) et Rouvrir / Reprendre sur signalement Classé (Module 12)', () => {
  const trashedJson = JSON.stringify([
    {
      listing: {
        id: 'biz-2',
        name: 'Épicerie Centrale Moungali',
        category: 'Alimentation & Gros',
        district: 'Moungali',
        city: 'Brazzaville',
        description: 'Produits vivriers.',
        priceLabel: 'Sac 25kg',
        priceFcfa: 22000,
        verified: false,
      },
      removedAt: '2026-12-17 16:40',
      removedBy: 'Administrateur',
    },
  ]);
  const restoreLogJson = JSON.stringify([
    {
      id: 'bmod-rest-1',
      businessId: 'biz-1',
      businessName: 'Atelier Mbongui Textiles & Pagne',
      district: 'Poto-Poto',
      action: 'restauration_admin',
      actor: 'Administrateur',
      timestamp: '2026-12-17 16:45',
    },
  ]);

  const htmlAdminTrash = withMockLocalStorage(
    {
      aa_business_moderation_trash_v1: trashedJson,
      aa_business_moderation_log_v1: restoreLogJson,
    },
    () =>
      renderToStaticMarkup(
        React.createElement(AfricaBusinessPanel, {
          ecoMode: false,
          isOffline: false,
          userCategory: 'Administrateur',
        })
      )
  );

  const idxTrash = htmlAdminTrash.indexOf('Éléments retirés ou masqués');
  const idxLog = htmlAdminTrash.indexOf('Journal de modération Administrateur');
  assert.ok(idxTrash > 0 && idxLog > idxTrash, 'La corbeille doit apparaître juste au-dessus du journal');
  assert.match(htmlAdminTrash, /Épicerie Centrale Moungali/);
  assert.match(htmlAdminTrash, /Restaurer \/ Reprendre/);
  assert.match(htmlAdminTrash, /Supprimer définitivement/);
  assert.match(
    htmlAdminTrash,
    /2026-12-17 16:45<\/span> · <strong>Atelier Mbongui Textiles &amp; Pagne<\/strong> \(Poto-Poto\) restauré par Administrateur\./
  );

  // Masqué strictement pour TOUS les 9 profils publics (Particulier, Étudiant, Commerçant, Entrepreneur, PME, Grande entreprise, Association, Établissement éducatif, Partenaire)
  const publicProfiles = USER_CATEGORIES.filter((cat) => cat !== 'Administrateur');
  assert.equal(publicProfiles.length, 9);
  for (const publicProfile of publicProfiles) {
    const htmlPublic = withMockLocalStorage(
      {
        aa_business_moderation_trash_v1: trashedJson,
        aa_business_moderation_log_v1: restoreLogJson,
      },
      () =>
        renderToStaticMarkup(
          React.createElement(AfricaBusinessPanel, {
            ecoMode: false,
            isOffline: false,
            userCategory: publicProfile,
          })
        )
    );
    assert.doesNotMatch(htmlPublic, /Éléments retirés ou masqués/, `Masqué pour ${publicProfile}`);
    assert.doesNotMatch(htmlPublic, /Restaurer \/ Reprendre/, `Masqué pour ${publicProfile}`);
    assert.doesNotMatch(htmlPublic, /Supprimer définitivement/, `Masqué pour ${publicProfile}`);
    assert.doesNotMatch(htmlPublic, /Journal de modération Administrateur/, `Masqué pour ${publicProfile}`);
    assert.doesNotMatch(htmlPublic, /Rejeter \/ Retirer/, `Masqué pour ${publicProfile}`);
  }

  // Module 12 : bouton Rouvrir / Reprendre sur un signalement Classé (vue verrouillée Admin et vue déverrouillée Fondateur)
  const classedReports = [
    {
      id: 'rep-classed-1',
      module: 'AFRI NEWS',
      targetTitle: 'Info à revérifier',
      reason: 'Source à confirmer',
      createdAt: '17/12/2026',
      status: 'Classé',
    },
  ];
  const htmlMgmtAdminLocked = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaManagementPanel, {
        userCategory: 'Administrateur',
        statusOverrides: {},
        onChangeModuleStatus: () => {},
        reports: classedReports,
        onResolveReport: () => {},
      })
    )
  );
  assert.match(htmlMgmtAdminLocked, /Rouvrir \/ Reprendre/);

  const htmlMgmtFounderUnlocked = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaManagementPanel, {
        userCategory: 'Particulier',
        statusOverrides: {},
        onChangeModuleStatus: () => {},
        reports: classedReports,
        onResolveReport: () => {},
        initialUnlocked: true,
      })
    )
  );
  assert.match(htmlMgmtFounderUnlocked, /data-testid="standard-moderation-actions"/);
  assert.match(htmlMgmtFounderUnlocked, /Approuver/);
  assert.match(htmlMgmtFounderUnlocked, /Réviser plus tard/);

  for (const publicProfile of publicProfiles) {
    const htmlMgmtPublicLocked = withMockLocalStorage({}, () =>
      renderToStaticMarkup(
        React.createElement(AfricaManagementPanel, {
          userCategory: publicProfile,
          statusOverrides: {},
          onChangeModuleStatus: () => {},
          reports: classedReports,
          onResolveReport: () => {},
        })
      )
    );
    assert.doesNotMatch(htmlMgmtPublicLocked, /Rouvrir \/ Reprendre/, `Masqué pour ${publicProfile}`);
    assert.doesNotMatch(htmlMgmtPublicLocked, /Valider examen/, `Masqué pour ${publicProfile}`);
  }
});

test('14. Rendu AFRI VOICE : compteur dynamique Fiches linguistiques (9 vérifiées en mode public, 65 en mode Admin), Fiche n°11 Tchad (+235) et sélecteurs complets', () => {
  const html = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaVoiceView, {
        ecoMode: false,
        isOffline: false,
      })
    )
  );

  // Mode public standard : seules les 9 fiches vérifiées s'affichent et aucun interrupteur de filtre n'est visible
  assert.match(html, /Fiches affichées : 9 sur 9/);
  assert.doesNotMatch(html, /Vérifiées : ON/);
  assert.doesNotMatch(html, /À affiner : ON/);
  assert.doesNotMatch(html, /Réinitialiser \(Toutes \/ Tout afficher\)/);
  assert.match(html, /✓ Vérifié par locuteur natif/);
  assert.match(html, /✎ Améliorer/);

  // Vérifie qu'aucune fiche « À affiner » n'apparaît dans la liste du catalogue côté public
  const catalogListStart = html.indexOf('Fiches affichées : 9 sur 9');
  const lexiconCardStart = html.indexOf('data-testid="lexicon-reliability-badge"');
  assert.ok(catalogListStart > 0 && lexiconCardStart > catalogListStart);
  const catalogListHtml = html.slice(catalogListStart, lexiconCardStart);
  assert.doesNotMatch(catalogListHtml, /⚙ Base IA · À affiner/);

  // Mode Administrateur : toutes les 65 fiches (vérifiées + à affiner) et les filtres sont visibles
  const htmlAdmin = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaVoiceView, {
        ecoMode: false,
        isOffline: false,
        userCategory: 'Administrateur',
        isAdminAuthenticated: true,
      })
    )
  );
  assert.match(htmlAdmin, /Fiches affichées : 65 sur 65/);
  assert.match(htmlAdmin, /Vérifiées : ON/);
  assert.match(htmlAdmin, /À affiner : ON/);
  assert.match(htmlAdmin, /Réinitialiser \(Toutes \/ Tout afficher\)/);
  assert.match(htmlAdmin, /⚙ Base IA · À affiner/);

  const ficheSectionStart = html.indexOf('data-testid="fiche-pays-zones"');
  const catalogSectionStart = html.indexOf('Catalogue central des langues');
  assert.ok(ficheSectionStart > 0 && catalogSectionStart > ficheSectionStart);
  const ficheHtml = html.slice(ficheSectionStart, catalogSectionStart);
  const zoneImproveMatches = ficheHtml.match(/✎ Améliorer/g) || [];
  assert.equal(zoneImproveMatches.length, 5);

  assert.match(html, /n°11 — Tchad \(\+235\)/);
  assert.match(html, /Arabe tchadien/);
  assert.match(html, /Sara \(Ngambay\)/);
  assert.match(html, /Tshiluba/);
  assert.match(html, /Kinyarwanda/);
  assert.match(html, /Amharique/);
  assert.match(html, /IsiZulu/);
  assert.match(html, /Afrikaans/);
  assert.match(html, /Amazigh/);
  assert.match(html, /Comorien/);
  assert.match(html, /Malgache/);
  assert.match(html, /Sango/);
  assert.match(html, /Peul/);
  assert.match(html, /Dioula/);
  assert.match(html, /Éwé/);
  assert.match(html, /Igbo/);
  assert.match(html, /Créole seychellois/);
  assert.match(html, /Tigré/);
  assert.match(html, /Chibarwe/);
});

test('15. Rendu Module 12 : pré-filtrage AFRI IA, consensus, badges diagnostic et bouton avis détaillé depuis afrinexia_lang_suggestions', () => {
  const sampleSuggestions = JSON.stringify([
    {
      id: 'lsug-spam-url',
      langId: 'wol',
      langName: 'Wolof',
      phraseKey: 'salutation',
      phraseContext: 'Salutation',
      currentExpression: 'Nanga def ?',
      currentPhonetic: 'Nan-ga déf ?',
      suggestedExpression: 'https://promo-spam.com',
      suggestedPhonetic: '',
      speakerCity: 'Dakar',
      status: 'pending',
      createdAt: '2026-12-18 11:10',
    },
    {
      id: 'lsug-ui-1',
      langId: 'wol',
      langName: 'Wolof',
      phraseKey: 'salutation',
      phraseContext: 'Salutation',
      currentExpression: 'Nanga def ?',
      currentPhonetic: 'Nan-ga déf ?',
      suggestedExpression: 'Salaam aleekum, nanga def ?',
      suggestedPhonetic: 'Sa-lam a-lé-koum, nan-ga déf ?',
      speakerCity: 'Dakar',
      status: 'pending',
      createdAt: '2026-12-18 11:15',
    },
    {
      id: 'lsug-ui-2',
      langId: 'wol',
      langName: 'Wolof',
      phraseKey: 'salutation',
      phraseContext: 'Salutation',
      currentExpression: 'Nanga def ?',
      currentPhonetic: 'Nan-ga déf ?',
      suggestedExpression: 'salaam aleekum, nanga def',
      suggestedPhonetic: 'Sa-lam a-lé-koum, nan-ga déf ?',
      speakerCity: 'Thiès',
      status: 'pending',
      createdAt: '2026-12-18 11:16',
    },
    {
      id: 'lsug-ui-3',
      langId: 'wol',
      langName: 'Wolof',
      phraseKey: 'salutation',
      phraseContext: 'Salutation',
      currentExpression: 'Nanga def ?',
      currentPhonetic: 'Nan-ga déf ?',
      suggestedExpression: 'Salaam aleekum, nanga def ?',
      suggestedPhonetic: 'Sa-lam a-lé-koum, nan-ga déf ?',
      speakerCity: 'Saint-Louis',
      status: 'pending',
      createdAt: '2026-12-18 11:17',
    },
    {
      id: 'lsug-mix-kituba',
      langId: 'mkw',
      langName: 'Kituba (Munukutuba)',
      phraseKey: 'salutation',
      phraseContext: 'Salutation',
      currentExpression: 'Mbote, inki mutindu ?',
      currentPhonetic: 'Mbo-té, in-ki mou-tin-dou ?',
      suggestedExpression: 'Mbote, sango nini ?',
      suggestedPhonetic: 'Mbo-té, san-go ni-ni ?',
      speakerCity: 'Pointe-Noire',
      status: 'pending',
      createdAt: '2026-12-18 11:18',
    },
  ]);

  const htmlAdmin = withMockLocalStorage(
    { afrinexia_lang_suggestions: sampleSuggestions },
    () =>
      renderToStaticMarkup(
        React.createElement(AfricaManagementPanel, {
          userCategory: 'Administrateur',
          statusOverrides: {},
          onChangeModuleStatus: () => {},
          reports: [],
          onResolveReport: () => {},
        })
      )
  );
  assert.match(htmlAdmin, /Gouvernance Linguistique · AFRI VOICE/);
  assert.match(htmlAdmin, /Suggestions \(2\)/);
  assert.match(htmlAdmin, /Masquées \(0\)/);
  assert.match(htmlAdmin, /Pré-filtrage AFRI IA : 1 proposition\(s\) bloquée\(s\)/);
  assert.doesNotMatch(htmlAdmin, /promo-spam\.com/);
  assert.match(htmlAdmin, /★ Confirmé par 3 utilisateurs/);
  assert.match(htmlAdmin, /🟢 Cohérent \(Recommandé\)/);
  assert.match(htmlAdmin, /🔴 Alerte mélange \/ Incohérent/);
  assert.match(htmlAdmin, /Demander l&#x27;avis détaillé d&#x27;AFRI IA/);
  assert.match(htmlAdmin, /Wolof/);
  assert.match(htmlAdmin, /Dakar · Thiès · Saint-Louis/);
  assert.match(htmlAdmin, /Salaam aleekum, nanga def \?/);
  assert.match(htmlAdmin, /data-testid="standard-moderation-actions"/);
  assert.match(htmlAdmin, /✓/);
  assert.match(htmlAdmin, /Approuver/);
  assert.match(htmlAdmin, /⏸/);
  assert.match(htmlAdmin, /Réviser plus tard/);
  assert.match(htmlAdmin, /✕/);
  assert.match(htmlAdmin, /Refuser/);

  const htmlPublic = withMockLocalStorage(
    { afrinexia_lang_suggestions: sampleSuggestions },
    () =>
      renderToStaticMarkup(
        React.createElement(AfricaManagementPanel, {
          userCategory: 'Particulier',
          statusOverrides: {},
          onChangeModuleStatus: () => {},
          reports: [],
          onResolveReport: () => {},
        })
      )
  );
  assert.match(htmlPublic, /data-testid="linguistic-governance-restricted"/);
  assert.match(htmlPublic, /Accès restreint/);
  assert.doesNotMatch(htmlPublic, /Suggestions \(/);
  assert.doesNotMatch(htmlPublic, /Masquées \(/);
  assert.doesNotMatch(htmlPublic, /data-testid="suggestion-approve-btn"/);
  assert.doesNotMatch(htmlPublic, /data-testid="suggestion-review-btn"/);
  assert.doesNotMatch(htmlPublic, /data-testid="suggestion-refuse-btn"/);
  assert.doesNotMatch(htmlPublic, /Réviser plus tard/);
  assert.doesNotMatch(htmlPublic, /Salaam aleekum/);
  assert.doesNotMatch(htmlPublic, /promo-spam\.com/);

  // Même si userCategory vaut 'Administrateur', sans isAdminAuthenticated=true l'accès reste verrouillé
  const htmlUnauthAdmin = withMockLocalStorage(
    { afrinexia_lang_suggestions: sampleSuggestions },
    () =>
      renderToStaticMarkup(
        React.createElement(AfricaManagementPanel, {
          userCategory: 'Administrateur',
          isAdminAuthenticated: false,
          statusOverrides: {},
          onChangeModuleStatus: () => {},
          reports: [],
          onResolveReport: () => {},
        })
      )
  );
  assert.match(htmlUnauthAdmin, /data-testid="linguistic-governance-restricted"/);
  assert.match(htmlUnauthAdmin, /Accès restreint/);
  assert.doesNotMatch(htmlUnauthAdmin, /data-testid="suggestion-approve-btn"/);
  assert.doesNotMatch(htmlUnauthAdmin, /data-testid="suggestion-review-btn"/);
  assert.doesNotMatch(htmlUnauthAdmin, /data-testid="suggestion-refuse-btn"/);
  assert.doesNotMatch(htmlUnauthAdmin, /Réviser plus tard/);
  assert.doesNotMatch(htmlUnauthAdmin, /Salaam aleekum/);
});

test('16. Rendu Catalogue central AFRI VOICE : filtres interrupteurs (ON/OFF), contrôles admin Arranger/Masquer et Module 12 Langues masquées', () => {
  // 1) Profil public (Particulier) : interrupteurs présents, mais zéro bouton Arranger ni Retirer / Masquer
  const htmlPublic = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaVoiceView, {
        ecoMode: false,
        isOffline: false,
        userCategory: 'Particulier',
      })
    )
  );

  assert.doesNotMatch(htmlPublic, /Vérifiées : ON/);
  assert.doesNotMatch(htmlPublic, /À affiner : ON/);
  assert.doesNotMatch(htmlPublic, /Réinitialiser \(Toutes \/ Tout afficher\)/);
  assert.doesNotMatch(htmlPublic, /Gestion Admin/);
  assert.doesNotMatch(htmlPublic, />Arranger</);
  assert.doesNotMatch(htmlPublic, /Retirer \/ Masquer/);
  assert.doesNotMatch(htmlPublic, /Vérifiées : /);

  // 2) Profil Administrateur : boutons Arranger et Retirer / Masquer présents
  const htmlAdmin = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaVoiceView, {
        ecoMode: false,
        isOffline: false,
        userCategory: 'Administrateur',
      })
    )
  );

  assert.match(htmlAdmin, /Gestion Admin/);
  assert.match(htmlAdmin, /Arranger/);
  assert.match(htmlAdmin, /Retirer \/ Masquer/);

  // 2b) Même avec userCategory='Administrateur', si isAdminAuthenticated=false : zéro bloc GESTION ADMIN et bouton communautaire Améliorer visible
  const htmlUnauthVoice = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaVoiceView, {
        ecoMode: false,
        isOffline: false,
        userCategory: 'Administrateur',
        isAdminAuthenticated: false,
      })
    )
  );
  assert.doesNotMatch(htmlUnauthVoice, /Gestion Admin/);
  assert.doesNotMatch(htmlUnauthVoice, />Arranger</);
  assert.doesNotMatch(htmlUnauthVoice, /Retirer \/ Masquer/);
  assert.match(htmlUnauthVoice, /✎ Améliorer/);

  // 3) Lorsqu'une langue est masquée dans afrinexia_hidden_languages_v1 :
  // Elle est retirée du catalogue public AFRI VOICE (compteur 64)
  // Et elle apparaît dans Module 12 sous l'onglet « Langues masquées / En révision (1) »
  const hiddenStorage = { afrinexia_hidden_languages_v1: JSON.stringify(['wol']) };

  const htmlVoiceWithHidden = withMockLocalStorage(hiddenStorage, () =>
    renderToStaticMarkup(
      React.createElement(AfricaVoiceView, {
        ecoMode: false,
        isOffline: false,
        userCategory: 'Administrateur',
      })
    )
  );
  // En mode Administrateur avec les filtres par défaut (65 sur 65, et 64 sur 64 avec 1 langue masquée)
  assert.match(htmlAdmin, /Fiches affichées : 65 sur 65/);
  assert.match(htmlAdmin, /Vérifiées : ON/);
  assert.match(htmlAdmin, /À affiner : ON/);
  assert.match(htmlAdmin, /Réinitialiser \(Toutes \/ Tout afficher\)/);
  assert.match(htmlVoiceWithHidden, /Fiches affichées : 64 sur 64/);
  // En mode Public standard, seules les 9 fiches vérifiées sont affichées (excluant les brouillons IA)
  assert.match(htmlPublic, /Fiches affichées : 9 sur 9/);

  const htmlMgmtWithHidden = withMockLocalStorage(hiddenStorage, () =>
    renderToStaticMarkup(
      React.createElement(AfricaManagementPanel, {
        userCategory: 'Administrateur',
        statusOverrides: {},
        onChangeModuleStatus: () => {},
        reports: [],
        onResolveReport: () => {},
        initialLinguisticTab: 'hidden',
      })
    )
  );
  assert.match(htmlMgmtWithHidden, /Gouvernance Linguistique · AFRI VOICE/);
  assert.match(htmlMgmtWithHidden, /Masquées \(1\)/);
  assert.match(htmlMgmtWithHidden, /Wolof/);
  assert.match(htmlMgmtWithHidden, /Réactiver dans AFRI VOICE/);
  assert.match(htmlMgmtWithHidden, />Éditer</);
});

test('17. Sécurisation du Logo officiel : médaillon actif par défaut pour tous et gestion galerie réservée à l’Administrateur authentifié', () => {
  const escapedAsset = OFFICIAL_LOGO_ASSET.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // 1) HomeHub public sans customLogo : affiche immédiatement le médaillon officiel par défaut
  const htmlHomePublic = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(HomeHub, {
        userCategory: 'Particulier',
        onChangeCategory: () => {},
        userName: 'Nouveau visiteur',
        onChangeUserName: () => {},
        ecoMode: false,
        onToggleEcoMode: () => {},
        statusOverrides: {},
        onOpenModule: () => {},
        showHero: true,
        customLogo: null,
      })
    )
  );
  assert.match(htmlHomePublic, new RegExp(escapedAsset));

  const baseProfileProps = {
    userName: 'Visiteur AFRINEXIA',
    onChangeUserName: () => {},
    onChangeCategory: () => {},
    preferredLang: 'Français',
    onChangePreferredLang: () => {},
    ecoMode: false,
    onToggleEcoMode: () => {},
    onOpenModule: () => {},
    onLogout: () => {},
    customLogo: null,
    onUpdateLogo: () => {},
  };

  // 2) Visiteur public dans Profil : section et bouton d'import totalement masqués
  const htmlProfilePublic = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(ProfileView, {
        ...baseProfileProps,
        userCategory: 'Particulier',
        isAdminAuthenticated: false,
      })
    )
  );
  assert.doesNotMatch(htmlProfilePublic, /admin-official-logo-section/);
  assert.doesNotMatch(htmlProfilePublic, /Logo officiel d&#x27;AFRINEXIA/);
  assert.doesNotMatch(htmlProfilePublic, /Choisir le logo officiel depuis la galerie/);
  assert.doesNotMatch(htmlProfilePublic, /gallery-logo-input/);

  // 3) Catégorie Administrateur non authentifiée : section toujours masquée
  const htmlProfileUnauthAdmin = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(ProfileView, {
        ...baseProfileProps,
        userCategory: 'Administrateur',
        isAdminAuthenticated: false,
      })
    )
  );
  assert.doesNotMatch(htmlProfileUnauthAdmin, /admin-official-logo-section/);
  assert.doesNotMatch(htmlProfileUnauthAdmin, /Choisir le logo officiel depuis la galerie/);

  // 4) Administrateur authentifié : section et bouton visibles avec aperçu du logo officiel
  const htmlProfileAuthAdmin = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(ProfileView, {
        ...baseProfileProps,
        userCategory: 'Administrateur',
        isAdminAuthenticated: true,
      })
    )
  );
  assert.match(htmlProfileAuthAdmin, /data-testid="admin-official-logo-section"/);
  assert.match(htmlProfileAuthAdmin, /Choisir le logo officiel depuis la galerie/);
  assert.match(htmlProfileAuthAdmin, new RegExp(escapedAsset));
});

test('18. Protection anti-popup mot de passe Android : aucun formulaire <form> et attributs anti-autofill sur les champs de code secret', () => {
  // 1) Fenêtre de déverrouillage AdminUnlockModal
  const htmlModal = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AdminUnlockModal, {
        open: true,
        onClose: () => {},
        onSuccess: () => {},
      })
    )
  );

  assert.match(htmlModal, /data-testid="admin-unlock-modal"/);
  assert.doesNotMatch(htmlModal, /<form/i);
  assert.match(htmlModal, /autoComplete="off"/);
  assert.match(htmlModal, /data-lpignore="true"/);
  assert.match(htmlModal, /data-form-type="other"/);

  // 2) Encart Sécurité & Code d’accès Fondateur dans AFRI MANAGEMENT
  const htmlManagement = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaManagementPanel, {
        userCategory: 'Administrateur',
        isAdminAuthenticated: true,
        statusOverrides: {},
        onChangeModuleStatus: () => {},
        reports: [],
        onResolveReport: () => {},
        initialUnlocked: true,
      })
    )
  );

  assert.match(htmlManagement, /data-testid="founder-security-code-card"/);
  // Doit être un conteneur <div> et non un <form>
  assert.match(htmlManagement, /<div[^>]*data-testid="founder-security-code-card"/);
  assert.doesNotMatch(htmlManagement, /<form[^>]*data-testid="founder-security-code-card"/);
  assert.match(htmlManagement, /autoComplete="off"/);
  assert.match(htmlManagement, /data-lpignore="true"/);
  assert.match(htmlManagement, /data-form-type="other"/);
});


test('18. Protection anti-popup mot de passe Android : aucun formulaire <form> et attributs anti-autofill sur les champs de code secret', () => {
  // 1) Fenêtre de déverrouillage AdminUnlockModal
  const htmlModal = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AdminUnlockModal, {
        open: true,
        onClose: () => {},
        onSuccess: () => {},
      })
    )
  );

  assert.match(htmlModal, /data-testid="admin-unlock-modal"/);
  assert.doesNotMatch(htmlModal, /<form/i);
  assert.match(htmlModal, /autoComplete="off"/);
  assert.match(htmlModal, /data-lpignore="true"/);
  assert.match(htmlModal, /data-form-type="other"/);

  // 2) Encart Sécurité & Code d’accès Fondateur dans AFRI MANAGEMENT
  const htmlManagement = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaManagementPanel, {
        userCategory: 'Administrateur',
        isAdminAuthenticated: true,
        statusOverrides: {},
        onChangeModuleStatus: () => {},
        reports: [],
        onResolveReport: () => {},
        initialUnlocked: true,
      })
    )
  );

  assert.match(htmlManagement, /data-testid="founder-security-code-card"/);
  // Doit être un conteneur <div> et non un <form>
  assert.match(htmlManagement, /<div[^>]*data-testid="founder-security-code-card"/);
  assert.doesNotMatch(htmlManagement, /<form[^>]*data-testid="founder-security-code-card"/);
  assert.match(htmlManagement, /autoComplete="off"/);
  assert.match(htmlManagement, /data-lpignore="true"/);
  assert.match(htmlManagement, /data-form-type="other"/);
});

test('19. Module 12 : structure unifiée à 3 boutons séparés empilés sur 04 BUSINESS, 11 CONNECT, 06 CULTURE, 07 NEWS et 10 COMMUNITY', () => {
  const htmlSection2 = withMockLocalStorage(
    {
      aa_connect_info_verified_ids_v1: JSON.stringify(['con-1']),
      aa_culture_info_verified_ids_v1: JSON.stringify(['cul-1']),
      aa_news_info_verified_ids_v1: JSON.stringify(['news-congo-1']),
      aa_community_info_verified_ids_v1: JSON.stringify(['post-1']),
    },
    () =>
      renderToStaticMarkup(
        React.createElement(AfricaManagementPanel, {
          userCategory: 'Administrateur',
          isAdminAuthenticated: true,
          statusOverrides: {},
          onChangeModuleStatus: () => {},
          reports: [],
          onResolveReport: () => {},
          initialUnlocked: true,
          initialSection: 'modules',
        })
      )
  );

  // Aucune occurrence de l'ancien bouton fusionné « Approuver (Vérifié) »
  assert.doesNotMatch(htmlSection2, /Approuver \(Vérifié\)/);

  // Toutes les 5 sections de modération / supervision sont présentes
  assert.match(htmlSection2, /data-testid="moderation-section-business"/);
  assert.match(htmlSection2, /data-testid="moderation-section-connect"/);
  assert.match(htmlSection2, /data-testid="moderation-section-culture"/);
  assert.match(htmlSection2, /data-testid="moderation-section-news"/);
  assert.match(htmlSection2, /data-testid="moderation-section-community"/);

  // Les 3 boutons distincts empilés en pleine largeur mobile sont rendus
  assert.match(htmlSection2, /flex flex-col gap-2 w-full/);
  assert.match(htmlSection2, /✓ Vérifier \(Infos claires\)/);
  assert.match(htmlSection2, /✅ Approuver &amp; Publier/);
  assert.match(htmlSection2, /🗑 Masquer \/ Supprimer/);
  assert.match(htmlSection2, /Informations vérifiées/);

  // Le badge « Informations vérifiées » s'affiche aussi côté public dans 11 AFRI CONNECT et 10 AFRI COMMUNITY
  const htmlConnectPublic = withMockLocalStorage(
    { aa_connect_info_verified_ids_v1: JSON.stringify(['con-1']) },
    () => renderToStaticMarkup(React.createElement(AfricaConnectPanel))
  );
  assert.match(htmlConnectPublic, /Informations vérifiées/);

  const htmlCommunityPublic = withMockLocalStorage(
    { aa_community_info_verified_ids_v1: JSON.stringify(['post-1']) },
    () =>
      renderToStaticMarkup(
        React.createElement(AfricaCommunityPanel, {
          userName: 'Visiteur',
          userCategory: 'Particulier',
          onReport: () => {},
        })
      )
  );
  assert.match(htmlCommunityPublic, /Informations vérifiées/);
});

test('20. Module 12 : Grille tarifaire officielle AFRINEXIA (FCFA) interactive et persistante', () => {
  const customFinance = {
    verifiedRevenueFcfa: 0,
    trackedCommissionsFcfa: 0,
    tariffs: [
      {
        id: 'tarif-citoyen',
        label: 'Niveau 1 — Accès Citoyen (AFRI NEWS, CULTURE, COMMUNITY)',
        amountFcfa: 0,
        period: 'Gratuit',
        status: 'Actif',
      },
      {
        id: 'tarif-pro',
        label: 'Niveau 2 — AFRINEXIA Pro (Productivité & Traduction commerciale)',
        amountFcfa: 4500,
        period: 'Annuel',
        status: 'Validé par Fondateur',
      },
      {
        id: 'tarif-entreprise',
        label: 'Niveau 3 — Référencement Entreprise Vérifiée (BUSINESS / MAP)',
        amountFcfa: 15000,
        period: 'Annuel',
        status: 'En attente Fondateur',
      },
    ],
    operations: [],
  };

  const htmlFinance = withMockLocalStorage(
    { aa_founder_finance_v1: JSON.stringify(customFinance) },
    () =>
      renderToStaticMarkup(
        React.createElement(AfricaManagementPanel, {
          userCategory: 'Administrateur',
          isAdminAuthenticated: true,
          statusOverrides: {},
          onChangeModuleStatus: () => {},
          reports: [],
          onResolveReport: () => {},
          initialUnlocked: true,
          initialSection: 'finance',
        })
      )
  );

  assert.match(htmlFinance, /data-testid="official-tariff-grid"/);
  assert.match(htmlFinance, /data-testid="tariff-card-tarif-citoyen"/);
  assert.match(htmlFinance, /data-testid="tariff-card-tarif-pro"/);
  assert.match(htmlFinance, /data-testid="tariff-card-tarif-entreprise"/);
  assert.match(htmlFinance, /Modifier le tarif \(FCFA\)/);
  assert.match(htmlFinance, /⏸ Suspendre \/ Mettre en attente/);
  assert.match(htmlFinance, /✓ Valider &amp; Activer/);
  assert.match(htmlFinance, /4[\s\u202f\u00a0]500\s*FCFA\s*·\s*Annuel/);
});

test('21. Module 12 : Validation des opérations sensibles (FCFA) sans encadrés redondants et avec actions interactives complètes', () => {
  const mixedFinance = {
    verifiedRevenueFcfa: 15000,
    trackedCommissionsFcfa: 750,
    tariffs: [],
    operations: [
      {
        id: 'op-pending',
        title: 'Opération en attente test',
        channel: 'MTN MoMo',
        amountFcfa: 25000,
        reference: 'ATTENTE-01',
        verificationState: 'non_verifiee',
        verificationNote: 'En attente.',
        founderDecision: 'en_attente',
        createdAt: 'Décembre 2026',
      },
      {
        id: 'op-blocked',
        title: 'Opération bloquée test',
        channel: 'Partenaire / Banque',
        amountFcfa: 75000,
        reference: 'BORDEREAU-02',
        verificationState: 'rejetee',
        verificationNote: 'Rejetée.',
        founderDecision: 'bloquee',
        createdAt: 'Décembre 2026',
      },
      {
        id: 'op-confirmed',
        title: 'Opération confirmée test',
        channel: 'Airtel Money',
        amountFcfa: 15000,
        reference: 'AIRTEL-OK-03',
        verificationState: 'preuve_verifiee',
        verificationNote: 'Confirmée.',
        founderDecision: 'confirmee',
        createdAt: 'Décembre 2026',
      },
    ],
  };

  const htmlOps = withMockLocalStorage(
    { aa_founder_finance_v1: JSON.stringify(mixedFinance) },
    () =>
      renderToStaticMarkup(
        React.createElement(AfricaManagementPanel, {
          userCategory: 'Administrateur',
          isAdminAuthenticated: true,
          statusOverrides: {},
          onChangeModuleStatus: () => {},
          reports: [],
          onResolveReport: () => {},
          initialUnlocked: true,
          initialSection: 'finance',
        })
      )
  );

  assert.match(htmlOps, /data-testid="sensitive-operations-section"/);
  // Aucun encadré statique redondant en bas de carte
  assert.doesNotMatch(htmlOps, /Bloquée \/ Rejetée par Fondateur/);
  assert.doesNotMatch(htmlOps, /Confirmation bloquée \(non vérifiée\)/);
  assert.doesNotMatch(htmlOps, /En attente décision/);

  // 1) Bloquée : pastille rose en haut + bouton pleine largeur Débloquer / Réexaminer
  assert.match(htmlOps, /Bloquée \/ Rejetée/);
  assert.match(htmlOps, /🔓 Débloquer \/ Réexaminer/);

  // 2) En attente : champ saisie référence + 2 boutons empilés pleine largeur
  assert.match(htmlOps, /data-testid="sensitive-op-input-op-pending"/);
  assert.match(htmlOps, /✓ Vérifier preuve &amp; Confirmer/);
  assert.match(htmlOps, /✕ Bloquer \/ Rejeter/);

  // 3) Confirmée : badge vert en haut + bouton discret Annuler la confirmation en bas
  assert.match(htmlOps, /Confirmée par Fondateur/);
  assert.match(htmlOps, /↺ Annuler la confirmation/);
});

test('22. Module 12 : Pilote Brazzaville — pastilles Budget prévisionnel (Pilote) et boutons Ajuster persistants', () => {
  const customPilot = {
    grantsFcfa: 3100000,
    grantsNote: 'Dotation pilote révisée Ndolom Amine.',
    deploymentBudgetFcfa: 2250000,
    deploymentNote: 'Déploiement 9 arrondissements et Google Play.',
  };

  const htmlFinance = withMockLocalStorage(
    { aa_founder_pilot_budget_v1: JSON.stringify(customPilot) },
    () =>
      renderToStaticMarkup(
        React.createElement(AfricaManagementPanel, {
          userCategory: 'Administrateur',
          isAdminAuthenticated: true,
          statusOverrides: {},
          onChangeModuleStatus: () => {},
          reports: [],
          onResolveReport: () => {},
          initialUnlocked: true,
          initialSection: 'finance',
        })
      )
  );

  assert.match(htmlFinance, /data-testid="pilot-finance-section"/);
  assert.match(htmlFinance, /data-testid="pilot-badge-grants"/);
  assert.match(htmlFinance, /data-testid="pilot-badge-deployment"/);
  assert.match(htmlFinance, /Budget prévisionnel \(Pilote\)/);
  assert.match(htmlFinance, /data-testid="pilot-adjust-btn-grants"/);
  assert.match(htmlFinance, /data-testid="pilot-adjust-btn-deployment"/);
  assert.match(htmlFinance, /✎ Ajuster/);
  assert.match(htmlFinance, /3[\s\u202f\u00a0]100[\s\u202f\u00a0]000\s*FCFA/);
  assert.match(htmlFinance, /Dotation pilote révisée Ndolom Amine\./);
  assert.match(htmlFinance, /2[\s\u202f\u00a0]250[\s\u202f\u00a0]000\s*FCFA/);
  assert.match(htmlFinance, /Déploiement 9 arrondissements et Google Play\./);
});

test('23. Feuille de route 4 étapes, Tableau de bord Admin à 0, modal Étape 3/4, En-tête & Paramètres', () => {
  // 1) AboutRoadmapModal : 4 étapes fixes visibles avec statuts Actif, En cours, Prochainement, Vision
  const htmlRoadmap = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AboutRoadmapModal, {
        open: true,
        ecoMode: false,
        onToggleEcoMode: () => {},
        onClose: () => {},
        onOpenUpcomingStage: () => {},
      })
    )
  );
  assert.match(htmlRoadmap, /data-testid="official-roadmap-section"/);
  assert.match(htmlRoadmap, /Étape 1 — Lancement Pilote &amp; Écosystème Local/);
  assert.match(htmlRoadmap, /Étape 2 — Activation Complète des 12 Modules/);
  assert.match(htmlRoadmap, /Étape 3 — Paiements Mobile Money &amp; Couverture Nationale/);
  assert.match(htmlRoadmap, /Étape 4 — Expansion Régionale &amp; Internationale/);
  assert.match(htmlRoadmap, />Actif</);
  assert.match(htmlRoadmap, />En cours</);
  assert.match(htmlRoadmap, />Prochainement</);
  assert.match(htmlRoadmap, />Vision</);

  // 2) Tableau de bord Administrateur : masqué avant PIN, initialisé à 0 et cliquable après PIN
  const htmlLocked = withMockLocalStorage({ aa_founder_pin_v1: 'pinv1:configured' }, () =>
    renderToStaticMarkup(
      React.createElement(AfricaManagementPanel, {
        userCategory: 'Administrateur',
        isAdminAuthenticated: false,
        statusOverrides: {},
        onChangeModuleStatus: () => {},
        reports: [],
        onResolveReport: () => {},
      })
    )
  );
  assert.doesNotMatch(htmlLocked, /data-testid="dashboard-card-ecosystem"/);
  assert.doesNotMatch(htmlLocked, /data-testid="dashboard-card-decisions"/);
  assert.doesNotMatch(htmlLocked, /data-testid="dashboard-card-finance"/);

  const htmlUnlockedFresh = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaManagementPanel, {
        userCategory: 'Administrateur',
        isAdminAuthenticated: true,
        statusOverrides: {},
        onChangeModuleStatus: () => {},
        reports: [],
        onResolveReport: () => {},
        initialUnlocked: true,
      })
    )
  );
  assert.match(htmlUnlockedFresh, /data-testid="dashboard-card-ecosystem"/);
  assert.match(htmlUnlockedFresh, /data-testid="dashboard-card-decisions"/);
  assert.match(htmlUnlockedFresh, /data-testid="dashboard-card-finance"/);
  assert.match(htmlUnlockedFresh, /8 \/ 12 configurés/);
  assert.match(htmlUnlockedFresh, /0 offres Business · 0 profils Connect/);
  assert.match(htmlUnlockedFresh, /0 à valider/);
  assert.match(htmlUnlockedFresh, /0 non vérifiée\(s\)/);
  assert.match(htmlUnlockedFresh, /0 reçu\(s\) FCFA/);

  const htmlUnlockedWithActivatedConnect = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaManagementPanel, {
        userCategory: 'Administrateur',
        isAdminAuthenticated: true,
        statusOverrides: { 'africa-connect': 'disponible' },
        onChangeModuleStatus: () => {},
        reports: [],
        onResolveReport: () => {},
        initialUnlocked: true,
      })
    )
  );
  assert.match(htmlUnlockedWithActivatedConnect, /9 \/ 12 configurés/);

  // 3) Proforma AFRI BUSINESS bouton actif + UpcomingFeatureModal message exact
  const htmlProforma = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaBusinessPanel, {
        ecoMode: false,
        isOffline: false,
        initialTab: 'proforma',
      })
    )
  );
  assert.doesNotMatch(htmlProforma, /disabled=""[^>]*data-testid="proforma-afri-pay-btn"/);
  assert.match(htmlProforma, /data-testid="proforma-afri-pay-btn"/);

  const htmlModalStep3 = renderToStaticMarkup(
    React.createElement(UpcomingFeatureModal, {
      open: true,
      step: 3,
      featureTitle: 'AFRI PAY',
      onClose: () => {},
    })
  );
  assert.match(
    htmlModalStep3,
    /Fonctionnalité en cours de déploiement \(Étape 3\)\. Bientôt disponible sur AFRINEXIA\./
  );

  // 4) En-tête officiel avec devise + Paramètres avec mention officielle uniquement + Politique & Support
  const htmlTopBar = renderToStaticMarkup(
    React.createElement(TopBar, {
      activeTab: 'accueil',
      activeModule: null,
      onSelectTab: () => {},
      onOpenModule: () => {},
    })
  );
  assert.match(htmlTopBar, /AFRINEXIA/);
  assert.match(
    htmlTopBar,
    /L(?:&#x27;|['’])intelligence qui relie l(?:&#x27;|['’])Afrique et le monde — Ensemble vers la réussite/
  );

  const htmlProfile = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(ProfileView, {
        userName: 'Visiteur',
        onChangeUserName: () => {},
        userCategory: 'Particulier',
        onChangeCategory: () => {},
        preferredLang: 'Français',
        onChangePreferredLang: () => {},
        ecoMode: false,
        onToggleEcoMode: () => {},
        onOpenModule: () => {},
        onLogout: () => {},
        customLogo: null,
        onUpdateLogo: () => {},
      })
    )
  );
  assert.match(htmlProfile, /data-testid="profile-identity-settings-card"/);
  assert.match(htmlProfile, /AFRINEXIA — Brazzaville, République du Congo/);
  assert.match(htmlProfile, /Politique de confidentialité/);
  assert.match(htmlProfile, /Contact support/);
});

test('21. Rendu Module 07 AFRI CULTURE : recherche au-dessus des filtres, artistes/albums, lecteur audio/vidéo, Éco-Data et formulaire 2 onglets', () => {
  const htmlContainer = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(ModuleContainer, {
        moduleId: 'africa-culture',
        userCategory: 'Particulier',
        userName: 'Visiteur',
        ecoMode: false,
        isOffline: false,
        statusOverrides: {},
        onChangeModuleStatus: () => {},
        reports: [],
        onAddReport: () => {},
        onResolveReport: () => {},
        onBack: () => {},
        onOpenModule: () => {},
      })
    )
  );

  // En-tête officiel, devise et bouton Retour aux 12 modules conservés
  assert.match(htmlContainer, /Retour aux 12 modules/);
  assert.match(htmlContainer, /06\. AFRI CULTURE/);

  // Barre de recherche + bouton vert Rechercher situés AVANT les filtres
  const searchIdx = htmlContainer.indexOf('data-testid="culture-search-input"');
  const submitBtnIdx = htmlContainer.indexOf('data-testid="culture-search-submit-btn"');
  const filterIdx = htmlContainer.indexOf('data-testid="culture-filter-Tous"');
  assert.equal(searchIdx > 0 && submitBtnIdx > searchIdx && filterIdx > submitBtnIdx, true);
  assert.match(htmlContainer, /Rechercher/);

  // Fiches Artistes & Albums, lecteur audio, clip vidéo et option Éco-Data
  assert.match(htmlContainer, /Orchestre Congo Éternel/);
  assert.match(htmlContainer, /Rumba congolaise/);
  assert.match(htmlContainer, /Maître Djibril Kanté/);
  assert.match(htmlContainer, /Liste des titres/);
  assert.match(htmlContainer, /data-testid="culture-audio-player"/);
  assert.match(htmlContainer, /data-testid="culture-audio-play-pause"/);
  assert.match(htmlContainer, /Clip Vidéo/);
  assert.match(htmlContainer, /data-testid="culture-ecodata-audio-toggle"/);

  // Formulaire à 2 onglets et destination Décisions Fondateur
  assert.match(htmlContainer, /Ajouter un patrimoine \/ proverbe/);
  assert.match(htmlContainer, /Publier une musique ou un album/);
  assert.match(htmlContainer, /Envoyer dans « Décisions Fondateur »/);

  // En mode Éco-Data actif, la bascule est verte (audio prioritaire) et les aperçus vidéo/images lourdes sont masqués
  const htmlEco = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaCulturePanel, {
        ecoMode: true,
        isOffline: false,
      })
    )
  );
  assert.match(htmlEco, /Éco-Data : Audio prioritaire/);
  assert.match(htmlEco, /data-testid="culture-ecodata-banner"/);
  assert.match(htmlEco, /data-testid="culture-audio-player"/);
  assert.doesNotMatch(htmlEco, /data-testid="culture-open-active-video-btn"/);
  assert.doesNotMatch(htmlEco, /data-testid="culture-video-track-/);
  assert.doesNotMatch(htmlEco, /<img /);
});

test('22. Modales Politique de confidentialité et Contact Support : max-h-[85vh], overflow-y-auto, bouton Fermer fixe en haut à droite et lien mailto', () => {
  const htmlPrivacy = renderToStaticMarkup(
    React.createElement(PrivacyPolicyModal, { onClose: () => {} })
  );
  assert.match(htmlPrivacy, /data-testid="privacy-policy-dialog-panel"/);
  assert.match(htmlPrivacy, /max-h-\[85vh\]/);
  assert.match(htmlPrivacy, /overflow-y-auto/);
  assert.match(htmlPrivacy, /sticky top-0/);
  assert.match(htmlPrivacy, /data-testid="privacy-modal-close-top"/);
  assert.match(htmlPrivacy, /Politique de confidentialité/);

  const htmlSupport = renderToStaticMarkup(
    React.createElement(SupportContactModal, {
      supportCopied: false,
      onCopy: () => {},
      onClose: () => {},
    })
  );
  assert.match(htmlSupport, /data-testid="support-contact-dialog-panel"/);
  assert.match(htmlSupport, /max-h-\[85vh\]/);
  assert.match(htmlSupport, /overflow-y-auto/);
  assert.match(htmlSupport, /sticky top-0/);
  assert.match(htmlSupport, /data-testid="support-modal-close-top"/);
  assert.match(htmlSupport, /href="mailto:support@afrinexia\.africa"/);
  assert.match(htmlSupport, /data-testid="support-mailto-link"/);
  assert.match(htmlSupport, /break-all/);
});

test('23. Activation des modules réservée à 12 AFRI MANAGEMENT (isAdminVerified === true) : sécurité Visiteur AFRINEXIA, sélecteur, bouton En test et synchro accueil', () => {
  // 1) Page d'accueil publique pour "Visiteur AFRINEXIA" : jamais de catégorie "Administrateur" ni aucun contrôle de statut / activation
  const htmlHomeVisitor = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(HomeHub, {
        userCategory: 'Administrateur',
        isAdminVerified: false,
        isAdminAuthenticated: false,
        onChangeCategory: () => {},
        userName: 'Visiteur AFRINEXIA',
        onChangeUserName: () => {},
        ecoMode: false,
        onToggleEcoMode: () => {},
        statusOverrides: {},
        onOpenModule: () => {},
        showHero: true,
      })
    )
  );
  assert.doesNotMatch(htmlHomeVisitor, /<option value="Administrateur">/);
  assert.doesNotMatch(htmlHomeVisitor, /Activer Disponible/);
  assert.doesNotMatch(htmlHomeVisitor, /module-status-select-/);
  assert.doesNotMatch(htmlHomeVisitor, /En préparation<\/option>/);

  // 2) Profil pour "Visiteur AFRINEXIA" non vérifié : jamais d'option "Administrateur"
  const htmlProfileVisitor = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(ProfileView, {
        userName: 'Visiteur AFRINEXIA',
        onChangeUserName: () => {},
        userCategory: 'Particulier',
        isAdminVerified: false,
        isAdminAuthenticated: false,
        onChangeCategory: () => {},
        preferredLang: 'Français',
        onChangePreferredLang: () => {},
        ecoMode: false,
        onToggleEcoMode: () => {},
        onOpenModule: () => {},
        onLogout: () => {},
        customLogo: null,
        onUpdateLogo: () => {},
      })
    )
  );
  assert.doesNotMatch(htmlProfileVisitor, /<option value="Administrateur">/);

  // 3) Dans 12. AFRI MANAGEMENT avec isAdminVerified === false : aucun sélecteur ni bouton "Activer Disponible"
  const htmlMgmtUnverified = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaManagementPanel, {
        userCategory: 'Particulier',
        isAdminVerified: false,
        isAdminAuthenticated: false,
        statusOverrides: {},
        onChangeModuleStatus: () => {},
        reports: [],
        onResolveReport: () => {},
        initialSection: 'modules',
      })
    )
  );
  assert.doesNotMatch(htmlMgmtUnverified, /module-status-select-/);
  assert.doesNotMatch(htmlMgmtUnverified, /Activer Disponible/);

  // 4) Dans 12. AFRI MANAGEMENT avec isAdminVerified === true : sélecteur 3 états et bouton "Activer Disponible" uniquement pour les modules "En test"
  const htmlMgmtVerified = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaManagementPanel, {
        userCategory: 'Administrateur',
        isAdminVerified: true,
        isAdminAuthenticated: true,
        adminAuthorName: 'Administrateur AFRINEXIA',
        statusOverrides: {},
        onChangeModuleStatus: () => {},
        reports: [],
        onResolveReport: () => {},
        initialUnlocked: true,
        initialSection: 'modules',
      })
    )
  );
  assert.match(htmlMgmtVerified, /data-testid="module-status-select-africa-connect"/);
  assert.match(htmlMgmtVerified, /<option value="en-preparation"[^>]*>En préparation<\/option>/);
  assert.match(htmlMgmtVerified, /<option value="en-test"[^>]*selected[^>]*>En test<\/option>/);
  assert.match(htmlMgmtVerified, /<option value="disponible"[^>]*>Disponible<\/option>/);
  assert.match(htmlMgmtVerified, /data-testid="quick-activate-disponible-africa-connect"/);
  assert.match(htmlMgmtVerified, /Activer Disponible/);
  // Les modules déjà "Disponible" (africa-ai) ou "En préparation" (africa-pay) ne doivent pas afficher "Activer Disponible"
  assert.doesNotMatch(htmlMgmtVerified, /data-testid="quick-activate-disponible-africa-ai"/);
  assert.doesNotMatch(htmlMgmtVerified, /data-testid="quick-activate-disponible-africa-pay"/);

  // 5) Synchronisation immédiate sur l'accueil Super-App (aria-label) et sur le catalogue détaillé (badge)
  const htmlHomeSynced = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(HomeHub, {
        userCategory: 'Particulier',
        isAdminVerified: false,
        onChangeCategory: () => {},
        userName: 'Visiteur AFRINEXIA',
        onChangeUserName: () => {},
        ecoMode: false,
        onToggleEcoMode: () => {},
        statusOverrides: { 'africa-connect': 'disponible' },
        onOpenModule: () => {},
        showHero: true,
      })
    )
  );
  assert.match(htmlHomeSynced, /aria-label="11 AFRI CONNECT — Disponible"/);

  const htmlCatalogSynced = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(HomeHub, {
        userCategory: 'Particulier',
        isAdminVerified: false,
        onChangeCategory: () => {},
        userName: 'Visiteur AFRINEXIA',
        onChangeUserName: () => {},
        ecoMode: false,
        onToggleEcoMode: () => {},
        statusOverrides: { 'africa-connect': 'disponible' },
        onOpenModule: () => {},
        showHero: false,
      })
    )
  );
  assert.match(
    htmlCatalogSynced,
    /data-testid="module-status-badge-africa-connect"[^>]*>.*?Disponible/
  );
});

test('23. Rendu AFRI CALL 3 onglets : Contacts & Appel Direct, Historique et Clavier Téléphone (+242)', () => {
  const htmlTab1 = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaCallPanel, {
        onReport: () => {},
        initialTab: 'contacts',
      })
    )
  );

  // Carte identifiant permanent & confidentialité
  assert.match(htmlTab1, /data-testid="afri-call-identity-card"/);
  assert.match(htmlTab1, /data-testid="my-afri-call-id"[^>]*>AFRI-[A-Z0-9]{6}</);
  assert.match(htmlTab1, /data-testid="copy-my-id-btn"[^>]*>.*?Copier mon ID/);
  assert.match(htmlTab1, /data-testid="regenerate-id-btn"[^>]*>.*?Régénérer mon ID/);
  assert.match(htmlTab1, /data-testid="contacts-only-toggle"/);
  assert.match(htmlTab1, /Autoriser uniquement mes contacts à m&#x27;appeler/);

  // 3 onglets officiels
  assert.match(htmlTab1, /data-testid="afri-call-tab-contacts"/);
  assert.match(htmlTab1, /data-testid="afri-call-tab-history"/);
  assert.match(htmlTab1, /data-testid="afri-call-tab-keypad"/);

  // Onglet 1 : appel direct, répertoire 1 clic, chat & notes vocales
  assert.match(htmlTab1, /data-testid="afri-call-chat-panel"/);
  assert.match(htmlTab1, /Messagerie instantanée/);
  assert.match(htmlTab1, /placeholder="Écrire un message\.\.\."/);
  assert.match(htmlTab1, /Appels WebRTC P2P en direct/);
  assert.match(htmlTab1, /data-testid="dial-audio-btn"/);
  assert.match(htmlTab1, /data-testid="dial-video-btn"/);
  assert.match(htmlTab1, /data-testid="open-add-contact-btn"/);
  assert.match(htmlTab1, /Notes vocales rapides/);
  assert.match(htmlTab1, /Synchronisé · Serveur AFRI CALL/);
  assert.doesNotMatch(htmlTab1, /IndexedDB locale/);
  assert.match(htmlTab1, /data-testid="recipient-search"/);
  assert.match(htmlTab1, /data-testid="vn-recipient-search"/);
  assert.match(htmlTab1, /Canal général/);
  assert.match(htmlTab1, /Salon public/);
  assert.match(htmlTab1, /placeholder="Nom ou ID AFRI\.\.\."/);
  assert.match(htmlTab1, />\d+ en ligne</);
  assert.doesNotMatch(htmlTab1, /• \d+ en ligne/);
  assert.doesNotMatch(htmlTab1, /Canal général \(Tous les utilisateurs\)/);
  assert.ok(htmlTab1.indexOf('data-testid="recipient-search"') < htmlTab1.indexOf('data-testid="recipient-select"'));
  assert.ok(htmlTab1.indexOf('data-testid="vn-recipient-search"') < htmlTab1.indexOf('data-testid="vn-recipient-select"'));
  assert.doesNotMatch(htmlTab1, /data-testid="clear-chat-btn"/); // Canal général masqué pour non-admin
  const htmlTab1Admin = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaCallPanel, {
        onReport: () => {},
        initialTab: 'contacts',
        isAdminAuthenticated: true,
      })
    )
  );
  assert.match(htmlTab1Admin, /data-testid="clear-chat-btn"/);
  assert.doesNotMatch(htmlTab1, /Messagerie opérationnelle/i);
  assert.doesNotMatch(htmlTab1, /Chiffrement de bout en bout/i);

  // Onglet 2 : Historique (Émis, Reçu, Manqué, durée, Rappeler)
  const htmlTab2 = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaCallPanel, {
        onReport: () => {},
        initialTab: 'history',
      })
    )
  );
  assert.match(htmlTab2, /data-testid="afri-call-history-panel"/);
  assert.match(htmlTab2, /Historique des appels récents/);
  assert.match(htmlTab2, /Émis/);
  assert.match(htmlTab2, /Reçu/);
  assert.match(htmlTab2, /Manqué/);
  assert.match(htmlTab2, /Rappeler/);

  // Onglet 3 : Clavier Téléphone (+242) pleine largeur + boutons Audio/Vidéo AFRI CALL actifs
  const htmlTab3 = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaCallPanel, {
        onReport: () => {},
        initialTab: 'keypad',
      })
    )
  );
  assert.match(htmlTab3, /data-testid="afri-call-keypad-panel"/);
  assert.match(htmlTab3, />Clavier Téléphone</);
  assert.doesNotMatch(htmlTab3, /Clavier Téléphone \(\+242\)/);
  assert.match(htmlTab3, /data-testid="keypad-country-select"/);
  assert.match(htmlTab3, /data-testid="keypad-number-card"/);
  assert.match(htmlTab3, /data-testid="keypad-number-display"/);
  assert.match(htmlTab3, /\+242/);
  assert.match(htmlTab3, /data-testid="keypad-number-display"[^>]*text-xl[^>]*whitespace-nowrap/);
  assert.match(htmlTab3, />Congo \(Brazzaville\)</);
  assert.doesNotMatch(htmlTab3, /\+242 — Congo \(Brazzaville\)/);
  assert.match(htmlTab3, />République démocratique du Congo</);
  assert.match(htmlTab3, />Sahara occidental \(RASD\)</);
  assert.match(htmlTab3, />France</);
  assert.match(htmlTab3, />États-Unis \/ Canada</);
  assert.doesNotMatch(htmlTab3, /<option[^>]*>\+\d+/);
  assert.doesNotMatch(htmlTab3, /data-testid="keypad-number-display"[^>]*truncate/);
  assert.doesNotMatch(htmlTab3, /data-testid="keypad-number-display"[^>]*break-all/);
  assert.match(htmlTab3, /data-testid="keypad-audio-call-btn"/);
  assert.match(htmlTab3, /Appel Audio AFRI CALL/);
  assert.match(htmlTab3, /data-testid="keypad-video-call-btn"/);
  assert.match(htmlTab3, /Appel Vidéo AFRI CALL/);
  assert.doesNotMatch(htmlTab3, /gsm-call-disabled-btn/);
  assert.doesNotMatch(htmlTab3, /Bientôt disponible/);
});

test('24. Correctifs ciblés AFRI CALL : zéro <form>, zéro window.confirm, statut WebSocket visible et message sans destinataire vocal', () => {
  const source = fs.readFileSync(
    new URL('../src/components/modules/AfricaCallView.tsx', import.meta.url),
    'utf8'
  );
  assert.doesNotMatch(source, /window\.confirm/);
  const chatSource = fs.readFileSync(
    new URL('../src/components/modules/AfriCallChatPanel.tsx', import.meta.url),
    'utf8'
  );
  assert.doesNotMatch(chatSource, /window\.confirm/);
  assert.match(chatSource, /\/api\/messages\//);

  const htmlDefault = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaCallPanel, {
        onReport: () => {},
      })
    )
  );

  // Aucun <form> dans AFRI CALL (compatibilité Android sans popup autofill)
  assert.doesNotMatch(htmlDefault, /<form/i);
  assert.match(htmlDefault, /data-testid="voice-notes-panel"/);
  assert.match(htmlDefault, /select-all/);

  // Statut WebSocket indisponible visible et bouton Reconnecter accessible
  assert.match(htmlDefault, /data-testid="ws-unavailable-notice"/);
  assert.match(htmlDefault, /data-testid="ws-retry-connect-btn"/);
  assert.match(htmlDefault, /data-testid="dial-audio-btn"/);
  assert.match(htmlDefault, /data-testid="dial-video-btn"/);

  // Bouton Nettoyer l'historique présent dans l'onglet Historique
  const htmlHistory = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(AfricaCallPanel, {
        onReport: () => {},
        initialTab: 'history',
      })
    )
  );
  assert.match(htmlHistory, /data-testid="clear-history-btn"/);

  // Tous les contacts bloqués -> message explicite dans Notes vocales rapides
  const allBlockedIds = SEED_CONTACTS.map((c) => c.id);
  const htmlAllBlocked = withMockLocalStorage(
    { [CALL_BLOCKED_IDS_KEY]: JSON.stringify(allBlockedIds) },
    () =>
      renderToStaticMarkup(
        React.createElement(AfricaCallPanel, {
          onReport: () => {},
        })
      )
  );
  assert.match(htmlAllBlocked, /data-testid="no-voice-recipient-notice"/);
  assert.match(htmlAllBlocked, /Aucun destinataire disponible pour une note vocale/);
});

test('25. Rendu HomeHub catalogue détaillé : mise en page mobile adaptée (barre de recherche w-full et boutons filtres en grid-cols-4)', () => {
  const html = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(HomeHub, {
        userCategory: 'Particulier',
        onChangeCategory: () => {},
        userName: 'Visiteur AFRINEXIA',
        onChangeUserName: () => {},
        ecoMode: false,
        onToggleEcoMode: () => {},
        statusOverrides: {},
        onOpenModule: () => {},
        showHero: false,
        customLogo: null,
      })
    )
  );

  // Recherche sur sa propre ligne w-full
  assert.match(html, /placeholder="Rechercher un module\.\.\."[^>]*class="[^"]*w-full/);
  // Groupe des 4 filtres en grille mobile grid-cols-4 gap-2 w-full
  assert.match(html, /role="group"[^>]*class="[^"]*grid grid-cols-4 gap-2 w-full/);
  assert.match(html, /data-testid="home-filter-tous"/);
  assert.match(html, /data-testid="home-filter-disponible"/);
  assert.match(html, /data-testid="home-filter-en-test"/);
  assert.match(html, /data-testid="home-filter-en-preparation"/);
});

test('26. Confort visuel (fond blanc doux / mode noir) : bannière dorée neutre et bouton Soleil/Lune dans TopBar', () => {
  const htmlHero = withMockLocalStorage({}, () =>
    renderToStaticMarkup(
      React.createElement(HomeHub, {
        userCategory: 'Particulier',
        onChangeCategory: () => {},
        userName: 'Visiteur AFRINEXIA',
        onChangeUserName: () => {},
        ecoMode: false,
        onToggleEcoMode: () => {},
        statusOverrides: {},
        onOpenModule: () => {},
        showHero: true,
        customLogo: null,
      })
    )
  );

  // Hero card: pure white in light mode, charcoal black in dark mode, gold border
  assert.match(htmlHero, /data-testid="home-superapp-hero"[^>]*bg-white/);
  assert.match(htmlHero, /data-testid="home-superapp-hero"[^>]*dark:bg-\[#12181B\]/);
  assert.match(htmlHero, /data-testid="home-superapp-hero"[^>]*border-\[#D4AF37\]/);
  assert.doesNotMatch(htmlHero, /bg-gradient-to-br from-\[#0E4826\]/);
  // Title & motto dual-theme contrast
  assert.match(htmlHero, /text-\[#1B4D3E\]/);
  assert.match(htmlHero, /dark:text-\[#F4C430\]/);
  assert.match(htmlHero, /text-\[#374151\]/);
  assert.match(htmlHero, /dark:text-\[#D1D5DB\]/);
  // Placeholder & status dots preserved
  assert.match(htmlHero, /placeholder="Rechercher\.\.\."/);
  assert.match(htmlHero, /data-testid="module-status-dot-africa-call"[^>]*data-status="disponible"/);
  assert.match(htmlHero, /data-testid="module-status-dot-africa-ai"[^>]*data-status="en-test"/);
  assert.match(htmlHero, /data-testid="admin-only-badge"/);

  // TopBar toggle light -> dark label
  const htmlTopLight = renderToStaticMarkup(
    React.createElement(TopBar, {
      activeTab: 'accueil',
      activeModule: null,
      onSelectTab: () => {},
      onOpenModule: () => {},
      themeMode: 'light',
      onToggleTheme: () => {},
    })
  );
  assert.match(htmlTopLight, /data-testid="theme-toggle-btn"/);
  assert.match(htmlTopLight, /aria-pressed="false"/);
  assert.match(htmlTopLight, /aria-label="Activer le mode sombre"/);

  // TopBar toggle dark -> light label
  const htmlTopDark = renderToStaticMarkup(
    React.createElement(TopBar, {
      activeTab: 'accueil',
      activeModule: null,
      onSelectTab: () => {},
      onOpenModule: () => {},
      themeMode: 'dark',
      onToggleTheme: () => {},
    })
  );
  assert.match(htmlTopDark, /data-testid="theme-toggle-btn"/);
  assert.match(htmlTopDark, /aria-pressed="true"/);
  assert.match(htmlTopDark, /aria-label="Activer le mode clair"/);
});

test('27. Harmonisation visuelle Blanc doux / Noir profond dans tous les 12 modules, Voix et Profil : aucun grand bloc vert foncé massif', () => {
  const forbiddenDarkGreenBlocks = /bg-gradient-to-br from-\[#0B5D3B\]|bg-\[#091f16\]/;

  const panels = [
    [
      'ModuleContainer (01 AFRI IA)',
      () =>
        renderToStaticMarkup(
          React.createElement(ModuleContainer, {
            moduleId: 'africa-ai',
            userCategory: 'Particulier',
            userName: 'Visiteur Brazzaville',
            ecoMode: false,
            isOffline: false,
            statusOverrides: {},
            onChangeModuleStatus: () => {},
            reports: [],
            onAddReport: () => {},
            onResolveReport: () => {},
            onBack: () => {},
            onOpenModule: () => {},
          })
        ),
    ],
    [
      '01 AFRI IA',
      () =>
        renderToStaticMarkup(
          React.createElement(AfricaAiView, {
            userCategory: 'Particulier',
            isAdminAuthenticated: false,
            userName: 'Visiteur Brazzaville',
            ecoMode: false,
            isOffline: false,
            onOpenModule: () => {},
          })
        ),
    ],
    [
      '02 AFRI VOICE',
      () =>
        renderToStaticMarkup(
          React.createElement(AfricaVoiceView, {
            onOpenModule: () => {},
          })
        ),
    ],
    [
      '03 AFRI CALL',
      () =>
        renderToStaticMarkup(
          React.createElement(AfricaCallPanel, {
            onReport: () => {},
          })
        ),
    ],
    [
      '04 AFRI BUSINESS',
      () =>
        renderToStaticMarkup(
          React.createElement(AfricaBusinessPanel, {
            ecoMode: false,
            isOffline: false,
          })
        ),
    ],
    ['05 AFRI PAY', () => renderToStaticMarkup(React.createElement(AfricaPayPanel))],
    [
      '06 AFRI CULTURE',
      () =>
        renderToStaticMarkup(
          React.createElement(AfricaCulturePanel, {
            ecoMode: false,
            isOffline: false,
          })
        ),
    ],
    [
      '07 AFRI NEWS',
      () =>
        renderToStaticMarkup(
          React.createElement(AfricaNewsPanel, {
            ecoMode: false,
            isOffline: false,
          })
        ),
    ],
    ['08 AFRI MAP', () => renderToStaticMarkup(React.createElement(AfricaMapPanel))],
    [
      '09 AFRI LEARN',
      () =>
        renderToStaticMarkup(
          React.createElement(AfricaLearnPanel, {
            ecoMode: false,
          })
        ),
    ],
    [
      '10 AFRI COMMUNITY',
      () =>
        renderToStaticMarkup(
          React.createElement(AfricaCommunityPanel, {
            userName: 'Visiteur Brazzaville',
            userCategory: 'Particulier',
            onReport: () => {},
            onOpenModule: () => {},
          })
        ),
    ],
    ['11 AFRI CONNECT', () => renderToStaticMarkup(React.createElement(AfricaConnectPanel))],
    [
      '12 AFRI MANAGEMENT (verrouillé)',
      () =>
        renderToStaticMarkup(
          React.createElement(AfricaManagementPanel, {
            userCategory: 'Particulier',
            statusOverrides: {},
            onChangeModuleStatus: () => {},
            reports: [],
            onResolveReport: () => {},
          })
        ),
    ],
    [
      '12 AFRI MANAGEMENT (déverrouillé)',
      () =>
        renderToStaticMarkup(
          React.createElement(AfricaManagementPanel, {
            userCategory: 'Particulier',
            statusOverrides: {},
            onChangeModuleStatus: () => {},
            reports: [],
            onResolveReport: () => {},
            initialUnlocked: true,
          })
        ),
    ],
    [
      'Profil',
      () =>
        renderToStaticMarkup(
          React.createElement(ProfileView, {
            userName: 'Visiteur AFRINEXIA',
            onChangeUserName: () => {},
            userCategory: 'Particulier',
            isAdminVerified: false,
            isAdminAuthenticated: false,
            onChangeCategory: () => {},
            preferredLang: 'Français',
            onChangePreferredLang: () => {},
            ecoMode: false,
            onToggleEcoMode: () => {},
            onOpenModule: () => {},
            onLogout: () => {},
            customLogo: null,
            onUpdateLogo: () => {},
          })
        ),
    ],
  ];

  withMockLocalStorage({}, () => {
    for (const [label, renderFn] of panels) {
      const html = renderFn();
      assert.doesNotMatch(html, forbiddenDarkGreenBlocks, `${label} ne doit plus contenir de grand bloc vert foncé massif`);
      assert.match(html, /bg-white/, `${label} doit utiliser un fond blanc pur en mode clair`);
      assert.match(html, /dark:bg-\[#12181B\]/, `${label} doit supporter le fond noir charbon en mode sombre`);
      assert.match(html, /border-\[#D4AF37\]|border-\[#E2E8F0\]/, `${label} doit utiliser les bordures or ou gris doux`);
      assert.match(html, /text-\[#1B4D3E\]|dark:text-\[#F4C430\]/, `${label} doit conserver des titres vert émeraude / doré lisibles`);
    }
  });
});

