import { getUnifiedOfflineSamplePhrases } from './voiceZonesData';

export type ModuleId =
  | 'africa-ai'
  | 'africa-voice'
  | 'africa-call'
  | 'africa-business'
  | 'africa-pay'
  | 'africa-culture'
  | 'africa-news'
  | 'africa-map'
  | 'africa-learn'
  | 'africa-community'
  | 'africa-connect'
  | 'africa-management';

export type ModuleStatus = 'disponible' | 'en-test' | 'en-preparation';

export type UserCategory =
  | 'Particulier'
  | 'Étudiant'
  | 'Commerçant'
  | 'Entrepreneur'
  | 'PME'
  | 'Grande entreprise'
  | 'Association'
  | 'Établissement éducatif'
  | 'Partenaire'
  | 'Administrateur';

export interface OfficialModule {
  id: ModuleId;
  order: number;
  name: string;
  tagline: string;
  description: string;
  defaultStatus: ModuleStatus;
  category: string;
  highlights: string[];
  transparencyNote: string;
  moderation: boolean;
}

export const AFRINEXIA_V24_SPEC = {
  version: '2.4',
  pilot: 'Brazzaville',
  currency: 'FCFA',
  summary: {
    available: 7,
    testing: 1,
    coming_soon: 3,
    locked_admin: 1,
  },
  modules: [
    { id: '01', name: 'AFRI IA', status: 'available', moderation: false },
    { id: '02', name: 'AFRI VOICE', status: 'available', moderation: false },
    { id: '03', name: 'AFRI CALL', status: 'available', moderation: false },
    { id: '04', name: 'AFRI BUSINESS', status: 'available', moderation: false },
    { id: '05', name: 'AFRI PAY', status: 'coming_soon', moderation: false },
    { id: '06', name: 'AFRI CULTURE', status: 'available', moderation: true },
    { id: '07', name: 'AFRI NEWS', status: 'available', moderation: true },
    { id: '08', name: 'AFRI MAP', status: 'coming_soon', moderation: false },
    { id: '09', name: 'AFRI LEARN', status: 'coming_soon', moderation: false },
    { id: '10', name: 'AFRI COMMUNITY', status: 'available', moderation: true },
    { id: '11', name: 'AFRI CONNECT', status: 'testing', moderation: false },
    { id: '12', name: 'AFRI MANAGEMENT', status: 'locked', moderation: true },
  ],
} as const;

export const PUBLIC_USER_CATEGORIES: UserCategory[] = [
  'Particulier',
  'Étudiant',
  'Commerçant',
  'Entrepreneur',
  'PME',
  'Grande entreprise',
  'Association',
  'Établissement éducatif',
  'Partenaire',
];

export const USER_CATEGORIES: UserCategory[] = [
  ...PUBLIC_USER_CATEGORIES,
  'Administrateur',
];

export const OFFICIAL_MODULES: OfficialModule[] = [
  {
    id: 'africa-ai',
    order: 1,
    name: 'AFRI IA',
    tagline: 'Intelligence artificielle et assistant intelligent',
    description:
      'Assistant conversationnel multilingue pour rédaction, traduction, résumé, analyse et orientation vers les services du quotidien.',
    defaultStatus: 'disponible',
    category: 'Intelligence & Voix',
    highlights: [
      'Questions-réponses, rédaction, correction et synthèse',
      'Adaptation au profil utilisateur et au Mode Eco-Data',
      'Distinction explicite entre faits vérifiés et incertitudes',
    ],
    transparencyNote:
      'Service actif propulsé par le serveur sécurisé. Vérifiez toujours les informations critiques ou réglementaires.',
    moderation: false,
  },
  {
    id: 'africa-voice',
    order: 2,
    name: 'AFRI VOICE',
    tagline: 'Langues, traduction, transcription et voix',
    description:
      'Catalogue central de langues sans doublons, traduction écrite et vocale, prononciation et lexique hors-ligne.',
    defaultStatus: 'disponible',
    category: 'Traduction & Synthèse vocale',
    highlights: [
      'Catalogue linguistique vérifié (Français, Lingala, Kituba, Anglais, Swahili, Wolof)',
      'Synthèse vocale et transcription audio en direct',
      'Dictionnaire de phrases essentielles accessible hors-ligne',
    ],
    transparencyNote:
      'Lexique local accessible hors connexion. La traduction avancée et la voix IA utilisent une connexion optimisée.',
    moderation: false,
  },
  {
    id: 'africa-call',
    order: 3,
    name: 'AFRI CALL',
    tagline: 'Appels audio et vidéo',
    description:
      'Communication audio et vidéo adaptée aux connexions faibles, avec gestion de confidentialité et zéro publicité en appel.',
    defaultStatus: 'disponible',
    category: 'Appels & Relais',
    highlights: [
      'Mode Audio Léger (Éco-Data) conçu pour les réseaux mobiles limités',
      'Notes vocales rapides et historique des appels sauvegardés localement',
      'Connexion sécurisée sans publicité, blocage et signalement intégrés',
    ],
    transparencyNote:
      'Mode pilote léger actif : appels audio éco-data et vidéo simulés sans publicité, notes vocales micro et historique sauvegardé localement.',
    moderation: false,
  },
  {
    id: 'africa-business',
    order: 4,
    name: 'AFRI BUSINESS',
    tagline: 'Commerce, entreprises et opportunités',
    description:
      'Annuaire commercial de Brazzaville et d’Afrique, catalogues produits en FCFA, demandes de devis et rédaction assistée par IA.',
    defaultStatus: 'disponible',
    category: 'Entreprise & Emploi',
    highlights: [
      'Fiches marchands, tarifs transparents et demandes de devis',
      'Aide IA pour rédiger et traduire vos offres commerciales',
      'Visibilité locale (Brazzaville, Pointe-Noire) et internationale',
    ],
    transparencyNote:
      'Service actif : annuaire des 9 arrondissements de Brazzaville, générateur de devis proforma en FCFA et assistant commercial AFRI IA.',
    moderation: false,
  },
  {
    id: 'africa-pay',
    order: 5,
    name: 'AFRI PAY',
    tagline: 'Paiements et services financiers numériques',
    description:
      'Préparation des paiements Mobile Money, reçus vérifiables et suivi des transactions dans le respect des réglementations.',
    defaultStatus: 'en-preparation',
    category: 'Paiements & Mobile Money',
    highlights: [
      'Simulation transparente Mobile Money (MTN MoMo, Airtel Money) et banques',
      'Historique détaillé, reçus et contrôle anti-fraude',
      'Aucun service payant activé sans paiement confirmé',
    ],
    transparencyNote:
      'En préparation : les paiements réels restent désactivés jusqu’à validation des partenaires agréés et autorisations CEMAC/BEAC.',
    moderation: false,
  },
  {
    id: 'africa-culture',
    order: 6,
    name: 'AFRI CULTURE',
    tagline: 'Cultures, traditions et patrimoine',
    description:
      'Patrimoine oral, proverbes en langues locales, musiques, gastronomie, artisanat et contributions communautaires vérifiées.',
    defaultStatus: 'disponible',
    category: 'Savoir & Patrimoine',
    highlights: [
      'Proverbes bilingues, patrimoine du Congo et d’Afrique',
      'Découverte des arts, festivals, cuisine et littérature',
      'Contributions soumises au respect des droits d’utilisation',
    ],
    transparencyNote:
      'Archives culturelles disponibles y compris en lecture allégée Eco-Data.',
    moderation: true,
  },
  {
    id: 'africa-news',
    order: 7,
    name: 'AFRI NEWS',
    tagline: 'Actualités et informations',
    description:
      'Information organisée avec sources et dates visibles, distinction faits/opinions, résumé IA et signalement des infos douteuses.',
    defaultStatus: 'disponible',
    category: 'Actualités & Médias',
    highlights: [
      'Sources, dates et niveau de vérification clairement affichés',
      'Résumés et lecture simplifiée générés à la demande',
      'Signalement citoyen des informations douteuses',
    ],
    transparencyNote:
      'Flux éditorial structuré avec séparation explicite entre faits vérifiés, opinions et rumeurs non confirmées.',
    moderation: true,
  },
  {
    id: 'africa-map',
    order: 8,
    name: 'AFRI MAP',
    tagline: 'Cartes, localisation et services géographiques',
    description:
      'Repérage des arrondissements de Brazzaville, services de proximité, favoris et itinéraires avec autorisation explicite.',
    defaultStatus: 'en-preparation',
    category: 'Cartographie & Guides',
    highlights: [
      'Exploration des quartiers de Brazzaville et grandes villes',
      'Localisation GPS uniquement sur autorisation explicite',
      'Enregistrement des lieux favoris et recherche par service',
    ],
    transparencyNote:
      'En préparation pour le pilote de Brazzaville : repérage des arrondissements et itinéraires avec autorisation explicite.',
    moderation: false,
  },
  {
    id: 'africa-learn',
    order: 9,
    name: 'AFRI LEARN',
    tagline: 'Éducation, formation et apprentissage',
    description:
      'Cours pratiques, compétences numériques, entrepreneuriat, quiz interactifs avec suivi de progression et tuteur IA.',
    defaultStatus: 'en-preparation',
    category: 'Formation & Éducation',
    highlights: [
      'Parcours en langues, numérique, commerce et examens',
      'Quiz d’évaluation avec correction immédiate et score suivi',
      'Explications pédagogiques personnalisées par AFRI IA',
    ],
    transparencyNote:
      'En préparation : cours pratiques et tuteur IA prévus lors du déploiement suivant.',
    moderation: false,
  },
  {
    id: 'africa-community',
    order: 10,
    name: 'AFRI COMMUNITY',
    tagline: 'Communauté, publications et échanges',
    description:
      'Groupes locaux par ville, métier ou langue, entraide constructive, événements et modération active.',
    defaultStatus: 'disponible',
    category: 'Communauté & Échanges',
    highlights: [
      'Groupes thématiques (Brazzaville, Commerce, Étudiants, Tech)',
      'Publications, réactions et commentaires constructifs',
      'Signalement et charte communautaire de protection',
    ],
    transparencyNote:
      'Espaces de discussion modérés avec protection de la vie privée et signalement intégré.',
    moderation: true,
  },
  {
    id: 'africa-connect',
    order: 11,
    name: 'AFRI CONNECT',
    tagline: 'Connexions, réseaux et opportunités',
    description:
      'Mise en relation entre professionnels, artisans, associations, diaspora et partenaires économiques.',
    defaultStatus: 'en-test',
    category: 'Réseau & Partenariats',
    highlights: [
      'Réseaux professionnels, commerciaux et diaspora',
      'Filtrage par secteur, pays ou type d’organisation',
      'Invitations de collaboration et recommandations',
    ],
    transparencyNote:
      'Réseau en phase pilote pour relier les acteurs locaux de Brazzaville et la diaspora.',
    moderation: false,
  },
  {
    id: 'africa-management',
    order: 12,
    name: 'AFRI MANAGEMENT',
    tagline: 'Administration, gouvernance et gestion de l’écosystème',
    description:
      'Pilotage modulaire, matrice des droits par catégorie d’utilisateur, file de modération et transparence des services.',
    defaultStatus: 'disponible',
    category: 'Administration & Pilotage',
    highlights: [
      'Activation progressive des 12 modules et visibilité transparente',
      'Traitement des signalements issus des actualités et de la communauté',
      'Gouvernance des droits selon la catégorie d’utilisateur',
    ],
    transparencyNote:
      'Centre de contrôle transparent accessible en lecture à tous et en édition pour les profils Administrateur.',
    moderation: true,
  },
];

export interface LanguageEntry {
  id: string;
  canonicalName: string;
  nativeName: string;
  aliases: string[];
  region: string;
  offlineReady: boolean;
  samplePhrases: {
    fr: string;
    local: string;
    phonetic: string;
    context: string;
  }[];
}

// Catalogue central de langues sans doublons (65 langues officielles et commerciales, fiches uniques)
// Source unique partagée avec Fiche Pays & Zones (voiceZonesData.ts) pour éviter toute divergence.
export const CENTRAL_LANGUAGE_CATALOG: LanguageEntry[] = [
  {
    id: 'fra',
    canonicalName: 'Français',
    nativeName: 'Français',
    aliases: ['French'],
    region: 'Langue officielle · Afrique francophone & Monde',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('fra'),
  },
  {
    id: 'lin',
    canonicalName: 'Lingala',
    nativeName: 'Lingála',
    aliases: ['Ngala'],
    region: 'République du Congo · RDC',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('lin'),
  },
  {
    id: 'lin-bz',
    canonicalName: 'Lingala de Brazzaville',
    nativeName: 'Lingála ya Brazza',
    aliases: ['Lingala urbain'],
    region: 'Brazzaville, République du Congo',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('lin-bz'),
  },
  {
    id: 'mkw',
    canonicalName: 'Kituba (Munukutuba)',
    nativeName: 'Kituba',
    aliases: ['Munukutuba', 'Kikongo ya leta'],
    region: 'Brazzaville Sud · Pointe-Noire · Niari · Bouenza',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('mkw'),
  },
  {
    id: 'kik',
    canonicalName: 'Kikongo',
    nativeName: 'Kikongo',
    aliases: ['Kikongo traditionnel'],
    region: 'Pool · Bouenza · Lekoumou · Niari',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('kik'),
  },
  {
    id: 'swh',
    canonicalName: 'Swahili',
    nativeName: 'Kiswahili',
    aliases: ['Kiswahili'],
    region: 'Afrique de l’Est et Centrale',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('swh'),
  },
  {
    id: 'eng',
    canonicalName: 'Anglais',
    nativeName: 'English',
    aliases: ['English'],
    region: 'International · Afrique anglophone',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('eng'),
  },
  {
    id: 'por',
    canonicalName: 'Portugais',
    nativeName: 'Português',
    aliases: ['Portuguese'],
    region: 'Angola · Mozambique · International',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('por'),
  },
  {
    id: 'esp',
    canonicalName: 'Espagnol',
    nativeName: 'Español',
    aliases: ['Spanish'],
    region: 'International',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('esp'),
  },
  {
    id: 'arb',
    canonicalName: 'Arabe',
    nativeName: 'العربية',
    aliases: ['Arabic'],
    region: 'Afrique du Nord · International',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('arb'),
  },
  {
    id: 'wol',
    canonicalName: 'Wolof',
    nativeName: 'Wolof',
    aliases: ['Ouolof'],
    region: 'Sénégal · Gambie · Mauritanie',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('wol'),
  },
  {
    id: 'bam',
    canonicalName: 'Bambara',
    nativeName: 'Bamanankan',
    aliases: ['Bamana'],
    region: 'Mali · Afrique de l’Ouest',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('bam'),
  },
  {
    id: 'yor',
    canonicalName: 'Yoruba',
    nativeName: 'Èdè Yorùbá',
    aliases: ['Yoruba'],
    region: 'Nigeria · Bénin',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('yor'),
  },
  {
    id: 'hau',
    canonicalName: 'Hausa',
    nativeName: 'Harshen Hausa',
    aliases: ['Haoussa'],
    region: 'Nigeria · Niger · Afrique de l’Ouest',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('hau'),
  },
  {
    id: 'sag',
    canonicalName: 'Sango',
    nativeName: 'Sängö',
    aliases: ['Sangho'],
    region: 'République Centrafricaine',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('sag'),
  },
  {
    id: 'lua',
    canonicalName: 'Tshiluba',
    nativeName: 'Cilubà',
    aliases: ['Luba-Kasai'],
    region: 'République Démocratique du Congo (Langue nationale officielle)',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('lua'),
  },
  {
    id: 'kin',
    canonicalName: 'Kinyarwanda',
    nativeName: 'Ikinyarwanda',
    aliases: ['Rwanda'],
    region: 'Rwanda',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('kin'),
  },
  {
    id: 'run',
    canonicalName: 'Kirundi',
    nativeName: 'Ikirundi',
    aliases: ['Rundi'],
    region: 'Burundi',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('run'),
  },
  {
    id: 'amh',
    canonicalName: 'Amharique',
    nativeName: 'አማርኛ - Amarəñña',
    aliases: ['Amharic'],
    region: 'Éthiopie',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('amh'),
  },
  {
    id: 'orm',
    canonicalName: 'Oromo',
    nativeName: 'Afaan Oromoo',
    aliases: ['Oromiffa'],
    region: 'Éthiopie',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('orm'),
  },
  {
    id: 'tir',
    canonicalName: 'Tigrigna',
    nativeName: 'ትግርኛ - Təgrəñña',
    aliases: ['Tigrinya'],
    region: 'Érythrée · Éthiopie',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('tir'),
  },
  {
    id: 'som',
    canonicalName: 'Somali',
    nativeName: 'Af-Soomaali',
    aliases: ['Somalien'],
    region: 'Somalie · Djibouti · Éthiopie',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('som'),
  },
  {
    id: 'aar',
    canonicalName: 'Afar',
    nativeName: 'Qafar af',
    aliases: ['Danakil'],
    region: 'Djibouti · Érythrée · Éthiopie',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('aar'),
  },
  {
    id: 'mlg',
    canonicalName: 'Malgache',
    nativeName: 'Malagasy',
    aliases: ['Malagasy'],
    region: 'Madagascar',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('mlg'),
  },
  {
    id: 'zdj',
    canonicalName: 'Comorien',
    nativeName: 'Shikomori',
    aliases: ['Shimasiwa'],
    region: 'Comores',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('zdj'),
  },
  {
    id: 'nya',
    canonicalName: 'Chichewa',
    nativeName: 'Chinyanja',
    aliases: ['Nyanja'],
    region: 'Malawi · Zimbabwe · Zambie',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('nya'),
  },
  {
    id: 'sna',
    canonicalName: 'Shona',
    nativeName: 'ChiShona',
    aliases: ['Shona'],
    region: 'Zimbabwe',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('sna'),
  },
  {
    id: 'nde',
    canonicalName: 'Ndébélé',
    nativeName: 'IsiNdebele',
    aliases: ['Ndebele'],
    region: 'Zimbabwe · Afrique du Sud',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('nde'),
  },
  {
    id: 'sot',
    canonicalName: 'Sesotho',
    nativeName: 'Sesotho',
    aliases: ['Sotho du Sud'],
    region: 'Lesotho · Afrique du Sud · Zimbabwe',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('sot'),
  },
  {
    id: 'tsn',
    canonicalName: 'Setswana',
    nativeName: 'Setswana',
    aliases: ['Tswana'],
    region: 'Botswana · Afrique du Sud',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('tsn'),
  },
  {
    id: 'ssw',
    canonicalName: 'Siswati',
    nativeName: 'SiSwati',
    aliases: ['Swazi'],
    region: 'Eswatini · Afrique du Sud',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('ssw'),
  },
  {
    id: 'zul',
    canonicalName: 'IsiZulu',
    nativeName: 'isiZulu',
    aliases: ['Zoulou'],
    region: 'Afrique du Sud',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('zul'),
  },
  {
    id: 'xho',
    canonicalName: 'IsiXhosa',
    nativeName: 'isiXhosa',
    aliases: ['Xhosa'],
    region: 'Afrique du Sud',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('xho'),
  },
  {
    id: 'nso',
    canonicalName: 'Sepedi',
    nativeName: 'Sesotho sa Leboa',
    aliases: ['Sotho du Nord'],
    region: 'Afrique du Sud',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('nso'),
  },
  {
    id: 'tso',
    canonicalName: 'Xitsonga',
    nativeName: 'Xitsonga',
    aliases: ['Tsonga'],
    region: 'Afrique du Sud · Mozambique',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('tso'),
  },
  {
    id: 'ven',
    canonicalName: 'Tshivenda',
    nativeName: 'Tshivenḓa',
    aliases: ['Venda'],
    region: 'Afrique du Sud',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('ven'),
  },
  {
    id: 'afr',
    canonicalName: 'Afrikaans',
    nativeName: 'Afrikaans',
    aliases: ['Afrikaans'],
    region: 'Afrique du Sud · Namibie',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('afr'),
  },
  {
    id: 'zgh',
    canonicalName: 'Amazigh',
    nativeName: 'ⵜⴰⵎⴰⵣⵉⵖⵜ - Tamazight',
    aliases: ['Berbère'],
    region: 'Maroc · Algérie',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('zgh'),
  },
  {
    id: 'shu',
    canonicalName: 'Arabe tchadien',
    nativeName: 'العربية التشادية — Arabiya tchadeya',
    aliases: ['Arabe choa', 'Arabe véhiculaire du Tchad'],
    region: 'Tchad (+235) · Cameroun (Extrême-Nord)',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('shu'),
  },
  {
    id: 'sba',
    canonicalName: 'Sara (Ngambay)',
    nativeName: 'Sara / Ngambay',
    aliases: ['Ngambay', 'Sar'],
    region: 'Tchad (+235) · République Centrafricaine (Nord)',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('sba'),
  },
  {
    id: 'ful',
    canonicalName: 'Peul',
    nativeName: 'Fulfulde / Pulaar',
    aliases: ['Fula', 'Peulh', 'Fulfulde', 'Pulaar'],
    region: 'Mali · Burkina Faso · Guinée · Sénégal · Mauritanie · Niger · Cameroun',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('ful'),
  },
  {
    id: 'mos',
    canonicalName: 'Mooré',
    nativeName: 'Mòoré',
    aliases: ['Mossi'],
    region: 'Burkina Faso (Langue officielle)',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('mos'),
  },
  {
    id: 'dyu',
    canonicalName: 'Dioula',
    nativeName: 'Jula',
    aliases: ['Dyula'],
    region: 'Burkina Faso (Langue officielle) · Côte d’Ivoire',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('dyu'),
  },
  {
    id: 'bib',
    canonicalName: 'Bissa',
    nativeName: 'Bisa',
    aliases: ['Bisan'],
    region: 'Burkina Faso (Langue officielle) · Ghana',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('bib'),
  },
  {
    id: 'snk',
    canonicalName: 'Soninké',
    nativeName: 'Sooninkanxanne',
    aliases: ['Sarakolé'],
    region: 'Mali (Langue officielle) · Mauritanie · Sénégal',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('snk'),
  },
  {
    id: 'taq',
    canonicalName: 'Tamasheq',
    nativeName: 'ⵜⴰⵎⴰⵌⴰⵆ - Tamajaq',
    aliases: ['Touareg'],
    region: 'Mali (Langue officielle) · Niger',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('taq'),
  },
  {
    id: 'ses',
    canonicalName: 'Songhaï',
    nativeName: 'Koyraboro Senni / Zarma',
    aliases: ['Djerma', 'Sonraï'],
    region: 'Mali (Langue officielle) · Niger',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('ses'),
  },
  {
    id: 'mey',
    canonicalName: 'Hassaniya',
    nativeName: 'حسانية - Hassāniyya',
    aliases: ['Arabe hassaniya'],
    region: 'Mauritanie · Mali (Langue officielle)',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('mey'),
  },
  {
    id: 'ewe',
    canonicalName: 'Éwé',
    nativeName: 'Eʋegbe',
    aliases: ['Ewe'],
    region: 'Togo (Langue nationale officielle) · Ghana',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('ewe'),
  },
  {
    id: 'kbp',
    canonicalName: 'Kabiyè',
    nativeName: 'Kabɩyɛ',
    aliases: ['Kabiye'],
    region: 'Togo (Langue nationale officielle)',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('kbp'),
  },
  {
    id: 'aka',
    canonicalName: 'Akan',
    nativeName: 'Twi / Fanti',
    aliases: ['Twi', 'Fante'],
    region: 'Ghana · Côte d’Ivoire',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('aka'),
  },
  {
    id: 'ibo',
    canonicalName: 'Igbo',
    nativeName: 'Asụsụ Igbo',
    aliases: ['Ibo'],
    region: 'Nigeria · Guinée Équatoriale',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('ibo'),
  },
  {
    id: 'pov',
    canonicalName: 'Créole de Guinée-Bissau',
    nativeName: 'Kriol',
    aliases: ['Crioulo guinéen'],
    region: 'Guinée-Bissau',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('pov'),
  },
  {
    id: 'kea',
    canonicalName: 'Créole cap-verdien',
    nativeName: 'Kabuverdianu',
    aliases: ['Crioulo'],
    region: 'Cap-Vert',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('kea'),
  },
  {
    id: 'cri',
    canonicalName: 'Forro',
    nativeName: 'Forro / Santomense',
    aliases: ['Créole de São Tomé'],
    region: 'São Tomé-et-Príncipe',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('cri'),
  },
  {
    id: 'crs',
    canonicalName: 'Créole seychellois',
    nativeName: 'Seselwa',
    aliases: ['Seychellois'],
    region: 'Seychelles (Langue officielle)',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('crs'),
  },
  {
    id: 'mfe',
    canonicalName: 'Créole mauricien',
    nativeName: 'Kreol Morisyen',
    aliases: ['Morisyen'],
    region: 'Maurice',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('mfe'),
  },
  {
    id: 'tig',
    canonicalName: 'Tigré',
    nativeName: 'ትግረ - Tigre',
    aliases: ['Tigrayit'],
    region: 'Érythrée (Langue de travail officielle) · Soudan',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('tig'),
  },
  {
    id: 'sid',
    canonicalName: 'Sidama',
    nativeName: 'Sidaamu Afoo',
    aliases: ['Sidamo'],
    region: 'Éthiopie (Langue régionale officielle)',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('sid'),
  },
  {
    id: 'wal',
    canonicalName: 'Wolaytta',
    nativeName: 'Wolayttattuwa',
    aliases: ['Wolayta'],
    region: 'Éthiopie (Langue régionale officielle)',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('wal'),
  },
  {
    id: 'toi',
    canonicalName: 'Tonga',
    nativeName: 'ChiTonga',
    aliases: ['Chitonga'],
    region: 'Zimbabwe (Langue officielle) · Zambie',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('toi'),
  },
  {
    id: 'kck',
    canonicalName: 'Kalanga',
    nativeName: 'TjiKalanga',
    aliases: ['Ikalanga'],
    region: 'Zimbabwe (Langue officielle) · Botswana',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('kck'),
  },
  {
    id: 'nmq',
    canonicalName: 'Nambya',
    nativeName: 'ChiNambya',
    aliases: ['Nanzwa'],
    region: 'Zimbabwe (Langue officielle)',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('nmq'),
  },
  {
    id: 'ndc',
    canonicalName: 'Ndau',
    nativeName: 'ChiNdau',
    aliases: ['Chindau'],
    region: 'Zimbabwe (Langue officielle) · Mozambique',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('ndc'),
  },
  {
    id: 'seh',
    canonicalName: 'Chibarwe',
    nativeName: 'Chisena',
    aliases: ['Sena'],
    region: 'Zimbabwe (Langue officielle) · Mozambique',
    offlineReady: true,
    samplePhrases: getUnifiedOfflineSamplePhrases('seh'),
  },
];

export function formatModuleStatusLabel(status: ModuleStatus): string {
  switch (status) {
    case 'disponible':
      return 'Disponible';
    case 'en-test':
      return 'En test';
    case 'en-preparation':
      return 'En préparation';
  }
}

export function filterModules(
  modules: OfficialModule[],
  overrides: Partial<Record<ModuleId, ModuleStatus>>,
  searchQuery: string,
  statusFilter: 'tous' | ModuleStatus
): OfficialModule[] {
  const q = searchQuery.trim().toLowerCase();
  return modules.filter((mod) => {
    const effectiveStatus = overrides[mod.id] ?? mod.defaultStatus;
    if (statusFilter !== 'tous' && effectiveStatus !== statusFilter) {
      return false;
    }
    if (!q) return true;
    return (
      mod.name.toLowerCase().includes(q) ||
      mod.tagline.toLowerCase().includes(q) ||
      mod.description.toLowerCase().includes(q) ||
      mod.category.toLowerCase().includes(q)
    );
  });
}

function normalizeCatalogQueryToken(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function searchLanguageCatalog(
  catalog: LanguageEntry[],
  query: string
): LanguageEntry[] {
  const q = normalizeCatalogQueryToken(query);
  if (!q) return catalog;
  return catalog.filter(
    (entry) =>
      normalizeCatalogQueryToken(entry.canonicalName).includes(q) ||
      normalizeCatalogQueryToken(entry.nativeName).includes(q) ||
      normalizeCatalogQueryToken(entry.region).includes(q) ||
      entry.aliases.some((alias) => normalizeCatalogQueryToken(alias).includes(q))
  );
}

export function deduplicateLanguages(entries: LanguageEntry[]): LanguageEntry[] {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    const key = entry.canonicalName.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function formatFcfa(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(Math.round(amount))} FCFA`;
}

export function calculateQuizScore(
  answers: Record<string, number>,
  correctIndices: Record<string, number>
): { correct: number; total: number; percentage: number } {
  const keys = Object.keys(correctIndices);
  const total = keys.length;
  if (total === 0) return { correct: 0, total: 0, percentage: 0 };
  let correct = 0;
  for (const key of keys) {
    if (answers[key] === correctIndices[key]) {
      correct += 1;
    }
  }
  return {
    correct,
    total,
    percentage: Math.round((correct / total) * 100),
  };
}

export function getCategoryCapabilities(category: UserCategory): {
  summary: string;
  highlightedModules: ModuleId[];
  canPublishCatalog: boolean;
  canModerateEcosystem: boolean;
} {
  switch (category) {
    case 'Commerçant':
    case 'Entrepreneur':
    case 'PME':
    case 'Grande entreprise':
      return {
        summary:
          'Accès prioritaire aux fiches marchands, demandes de devis, rédaction commerciale IA et suivi des paiements.',
        highlightedModules: ['africa-business', 'africa-ai', 'africa-pay', 'africa-connect'],
        canPublishCatalog: true,
        canModerateEcosystem: false,
      };
    case 'Étudiant':
      return {
        summary:
          'Accès privilégié aux cours, révisions assistées par IA, dictionnaires multilingues et recherche documentaire.',
        highlightedModules: ['africa-learn', 'africa-ai', 'africa-voice', 'africa-culture'],
        canPublishCatalog: false,
        canModerateEcosystem: false,
      };
    case 'Établissement éducatif':
      return {
        summary:
          'Accès aux parcours pédagogiques, création de quiz, dictionnaires multilingues et tuteur IA.',
        highlightedModules: ['africa-learn', 'africa-voice', 'africa-ai', 'africa-culture'],
        canPublishCatalog: false,
        canModerateEcosystem: false,
      };
    case 'Association':
    case 'Partenaire':
      return {
        summary:
          'Mise en relation réseau, animation de groupes communautaires, événements et diffusion culturelle.',
        highlightedModules: ['africa-connect', 'africa-community', 'africa-culture', 'africa-map'],
        canPublishCatalog: true,
        canModerateEcosystem: false,
      };
    case 'Administrateur':
      return {
        summary:
          'Gouvernance complète de la plateforme : activation des 12 modules, modération des signalements et audit.',
        highlightedModules: ['africa-management', 'africa-news', 'africa-community', 'africa-ai'],
        canPublishCatalog: true,
        canModerateEcosystem: true,
      };
    case 'Particulier':
    default:
      return {
        summary:
          'Accès simple aux services essentiels du quotidien : IA, langues, actualités vérifiées, cartes et apprentissage.',
        highlightedModules: ['africa-ai', 'africa-voice', 'africa-news', 'africa-learn'],
        canPublishCatalog: false,
        canModerateEcosystem: false,
      };
  }
}
