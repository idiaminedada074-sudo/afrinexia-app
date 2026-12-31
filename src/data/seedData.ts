export interface BusinessProduct {
  name: string;
  priceFcfa: number;
}

export interface BusinessListing {
  id: string;
  name: string;
  category: string;
  district: string;
  city: string;
  description: string;
  priceLabel: string;
  priceFcfa: number;
  verified: boolean;
  isUserAdded?: boolean;
  phone?: string;
  products?: BusinessProduct[];
}

export type CallContactGroup = 'Équipe pilote' | 'Support AFRINEXIA' | 'Contact utilisateur';

export interface CallContact {
  id: string;
  name: string;
  role: string;
  city: string;
  qualityHint: string;
  blocked: boolean;
  group?: CallContactGroup;
  phone?: string;
  afriCallId?: string;
  isUserAdded?: boolean;
}

export interface PayTransaction {
  id: string;
  reference: string;
  label: string;
  channel: 'MTN MoMo' | 'Airtel Money' | 'Carte Bancaire';
  amountFcfa: number;
  status: 'Confirmé (Test)' | 'En attente de partenaire';
  date: string;
}

export interface CultureTrack {
  id: string;
  title: string;
  durationSec: number;
  durationLabel: string;
  audioUrl?: string;
  videoUrl?: string;
  rhythmSeed?: 'rumba' | 'kora' | 'percussion' | 'afrobeats';
}

export interface CultureItem {
  id: string;
  title: string;
  category: 'Proverbe' | 'Musique & Danse' | 'Gastronomie' | 'Patrimoine & Histoire';
  origin: string;
  localExpression?: string;
  content: string;
  rightsNote: string;
  artistName?: string;
  albumTitle?: string;
  genre?: string;
  coverImage?: string;
  tracks?: CultureTrack[];
  audioUrl?: string;
  videoUrl?: string;
  isAiGenerated?: boolean;
  submittedAt?: string;
  submittedBy?: string;
}

export interface NewsArticle {
  id: string;
  title: string;
  category: string;
  source: string;
  publishedAt: string;
  publishedIso?: string;
  publishedTimestamp?: number;
  verification: string;
  summary: string;
  content: string;
  link?: string;
  reported?: boolean;
  isTodaySupplement?: boolean;
}

export interface MapPlace {
  id: string;
  name: string;
  district: 'Poto-Poto' | 'Bacongo' | 'Moungali' | 'Ouenzé' | 'Talangaï' | 'Centre-Ville' | 'Makélékélé' | 'Djiri';
  type: 'Marché' | 'Santé' | 'Éducation' | 'Transport' | 'Service Financier';
  address: string;
  hours: string;
  xPercent: number;
  yPercent: number;
}

export interface LearnCourse {
  id: string;
  title: string;
  track: 'Langues' | 'Numérique' | 'Entrepreneuriat' | 'Examens';
  level: string;
  duration: string;
  lessonSummary: string;
  keyTakeaways: string[];
  quiz: {
    id: string;
    question: string;
    options: string[];
    correctIndex: number;
  }[];
}

export interface CommunityPost {
  id: string;
  author: string;
  authorCategory: string;
  group: string;
  createdAt: string;
  content: string;
  likes: number;
  comments: { id: string; author: string; text: string }[];
  reported?: boolean;
}

export interface ConnectProfile {
  id: string;
  name: string;
  organization: string;
  sector: string;
  location: string;
  type: 'Entrepreneur' | 'PME' | 'Association' | 'Diaspora' | 'Établissement';
  offer: string;
  connected: boolean;
  verified?: boolean;
  isUserAdded?: boolean;
}

export interface ModerationReport {
  id: string;
  module: 'AFRI NEWS' | 'AFRI COMMUNITY' | 'AFRI CALL';
  targetTitle: string;
  reason: string;
  createdAt: string;
  status: 'En attente' | 'En révision' | 'Examiné' | 'Classé';
  isSeedDemo?: boolean;
}

export const HERO_IMAGE_PATH = '/src/assets/images/hero_brazzaville_ecosystem_1796055052862.jpg';
export const CULTURE_IMAGE_PATH = '/src/assets/images/culture_congo_heritage_1796055053467.jpg';
export const CULTURE_RUMBA_COVER_PATH = '/src/assets/images/culture_rumba_cover_1797886638715.jpg';
export const CULTURE_KORA_COVER_PATH = '/src/assets/images/culture_kora_cover_1797886639988.jpg';
export const CULTURE_PERCUSSION_COVER_PATH = '/src/assets/images/culture_percussion_cover_1797886639001.jpg';
export const BUSINESS_IMAGE_PATH = '/src/assets/images/business_market_commerce_1796055054331.jpg';

export const SEED_BUSINESSES: BusinessListing[] = [
  {
    id: 'biz-juice-poto',
    name: 'Jus de fruits frais Poto-Poto',
    category: 'Alimentation & Gros',
    district: 'Poto-Poto',
    city: 'Brazzaville',
    description: 'Boisson à base de fruits frais naturels, prête à la consommation et conditionnée. (10 unités disponibles).',
    priceLabel: 'Unité',
    priceFcfa: 5000,
    verified: true,
    phone: '+242 06 910 23 44',
    products: [
      { name: 'Jus de fruits frais conditionné (Lot de 10 unités)', priceFcfa: 50000 },
    ],
  },
  {
    id: 'biz-1',
    name: 'Atelier Mbongui Textiles & Pagne',
    category: 'Artisanat & Mode',
    district: 'Poto-Poto',
    city: 'Brazzaville',
    description: 'Confection de tenues en pagne wax et raphia traditionnel, commandes sur mesure pour particuliers et cérémonies.',
    priceLabel: 'À partir de',
    priceFcfa: 18500,
    verified: true,
    phone: '+242 06 614 22 10',
    products: [
      { name: 'Tenue pagne wax sur mesure', priceFcfa: 18500 },
      { name: 'Ensemble raphia cérémonie', priceFcfa: 35000 },
    ],
  },
  {
    id: 'biz-2',
    name: 'Kiosque Solaire Likouala',
    category: 'Énergie & Équipement',
    district: 'Moungali',
    city: 'Brazzaville',
    description: 'Kits solaires domestiques, lampes rechargeables et maintenance pour commerces de quartier.',
    priceLabel: 'Kit complet',
    priceFcfa: 45000,
    verified: true,
    phone: '+242 05 532 48 90',
    products: [
      { name: 'Kit solaire 50W + 3 lampes LED', priceFcfa: 45000 },
      { name: 'Batterie solaire 12V 40Ah', priceFcfa: 28000 },
    ],
  },
  {
    id: 'biz-3',
    name: 'Coopérative Agro-Pool',
    category: 'Alimentation & Gros',
    district: 'Bacongo',
    city: 'Brazzaville',
    description: 'Approvisionnement direct en manioc, safou, arachides et huile de palme artisanale auprès des producteurs du Pool.',
    priceLabel: 'Sac 25 kg',
    priceFcfa: 12000,
    verified: true,
    phone: '+242 06 689 15 40',
    products: [
      { name: 'Sac de foufou / manioc 25 kg', priceFcfa: 12000 },
      { name: 'Bidon huile de palme artisanale 20 L', priceFcfa: 19500 },
    ],
  },
  {
    id: 'biz-4',
    name: 'Clinique Informatique Ouenzé',
    category: 'Services Numériques',
    district: 'Ouenzé',
    city: 'Brazzaville',
    description: 'Réparation Android et ordinateurs, installation logiciels bureautiques et accompagnement digital des PME.',
    priceLabel: 'Diagnostic',
    priceFcfa: 5000,
    verified: true,
    phone: '+242 06 841 09 75',
    products: [
      { name: 'Diagnostic PC / smartphone Android', priceFcfa: 5000 },
      { name: 'Pack bureautique & sécurité PME', priceFcfa: 15000 },
    ],
  },
  {
    id: 'biz-5',
    name: 'Menuiserie Bois du Fleuve',
    category: 'Artisanat & Bâtiment',
    district: 'Talangaï',
    city: 'Brazzaville',
    description: 'Fabrication de meubles en bois local, portes, fenêtres et aménagements de boutiques sur devis.',
    priceLabel: 'Porte massif',
    priceFcfa: 65000,
    verified: true,
    phone: '+242 05 718 33 04',
    products: [
      { name: 'Porte bois massif verni', priceFcfa: 65000 },
      { name: 'Table salle à manger 4 places', priceFcfa: 95000 },
    ],
  },
  {
    id: 'biz-6',
    name: 'Ferme Avicole Mfilou Avenir',
    category: 'Élevage & Alimentation',
    district: 'Mfilou',
    city: 'Brazzaville',
    description: 'Vente directe d’œufs frais de ferme et poulets de chair pour ménages, restaurants et cérémonies.',
    priceLabel: 'Alvéole 30 œufs',
    priceFcfa: 3200,
    verified: true,
    phone: '+242 06 903 77 12',
    products: [
      { name: 'Alvéole de 30 œufs frais', priceFcfa: 3200 },
      { name: 'Poulet de chair prêt à cuire', priceFcfa: 4500 },
    ],
  },
  {
    id: 'biz-7',
    name: 'Maraîchage & Vivres Madibou',
    category: 'Agriculture & Détail',
    district: 'Madibou',
    city: 'Brazzaville',
    description: 'Produits maraîchers frais récoltés chaque matin : légumes locaux, oseille, gombo et bananes plantains.',
    priceLabel: 'Panier du jour',
    priceFcfa: 6500,
    verified: false,
    phone: '+242 06 544 19 88',
    products: [
      { name: 'Panier légumes frais assortis', priceFcfa: 6500 },
      { name: 'Régime de banane plantain', priceFcfa: 4500 },
    ],
  },
  {
    id: 'biz-8',
    name: 'Garage Mécanique & Froid Djiri',
    category: 'Mécanique & Climatisation',
    district: 'Djiri',
    city: 'Brazzaville',
    description: 'Entretien automobile, révision complète et installation/nettoyage de climatiseurs pour habitations et bureaux.',
    priceLabel: 'Entretien clim',
    priceFcfa: 15000,
    verified: true,
    phone: '+242 05 620 41 60',
    products: [
      { name: 'Nettoyage & recharge climatiseur split', priceFcfa: 15000 },
      { name: 'Vidange moteur + filtres', priceFcfa: 22000 },
    ],
  },
  {
    id: 'biz-9',
    name: 'Imprimerie & Sérigraphie Makélékélé',
    category: 'Impression & Communication',
    district: 'Makélékélé',
    city: 'Brazzaville',
    description: 'Cartes de visite, carnets de reçus, banderoles publicitaires et flocage de t-shirts pour entreprises et associations.',
    priceLabel: '100 cartes',
    priceFcfa: 8000,
    verified: true,
    phone: '+242 06 772 56 30',
    products: [
      { name: 'Lot de 100 cartes de visite couleur', priceFcfa: 8000 },
      { name: 'T-shirt coton sérigraphié (unité)', priceFcfa: 3500 },
    ],
  },
];

export const SEED_CONTACTS: CallContact[] = [
  {
    id: 'cnt-support',
    name: 'Support AFRINEXIA',
    role: 'Assistance Citoyens & Commerçants',
    city: 'Brazzaville · Centre-Ville',
    qualityHint: 'Audio Éco-Data prioritaire · Réponse pilote',
    blocked: false,
    group: 'Support AFRINEXIA',
    phone: '+242 06 800 12 00',
    afriCallId: 'AFRI-SUP001',
  },
  {
    id: 'cnt-pilot',
    name: 'Équipe Pilote Brazzaville',
    role: 'Coordination Technique & Terrain',
    city: 'Brazzaville · Poto-Poto',
    qualityHint: 'Mode Éco-Data recommandé (3G/4G)',
    blocked: false,
    group: 'Équipe pilote',
    phone: '+242 05 510 24 00',
    afriCallId: 'AFRI-PLT002',
  },
  {
    id: 'cnt-1',
    name: 'Chancelle Moukoko',
    role: 'Commerçante · Poto-Poto',
    city: 'Brazzaville',
    qualityHint: 'Audio léger recommandé (3G)',
    blocked: false,
    group: 'Équipe pilote',
    phone: '+242 06 614 22 10',
    afriCallId: 'AFRI-BZV103',
  },
  {
    id: 'cnt-2',
    name: 'Dr. Serge Malonga',
    role: 'Formateur Numérique',
    city: 'Pointe-Noire',
    qualityHint: 'Audio & Vidéo HD disponibles',
    blocked: false,
    group: 'Équipe pilote',
    phone: '+242 05 532 48 90',
    afriCallId: 'AFRI-PNR104',
  },
  {
    id: 'cnt-3',
    name: 'Association Jeunesse Congo',
    role: 'Coordination Éducative',
    city: 'Brazzaville',
    qualityHint: 'Appel de groupe (max 6 en pilote)',
    blocked: false,
    group: 'Équipe pilote',
    afriCallId: 'AFRI-EDU105',
  },
];

export const SEED_TRANSACTIONS: PayTransaction[] = [
  {
    id: 'tx-1',
    reference: 'AA-PAY-2026-0841',
    label: 'Simulation abonnement Formation Numérique',
    channel: 'MTN MoMo',
    amountFcfa: 2500,
    status: 'En attente de partenaire',
    date: '30/11/2026 · 09:15',
  },
  {
    id: 'tx-2',
    reference: 'AA-PAY-2026-0792',
    label: 'Simulation acompte devis Atelier Mbongui',
    channel: 'Airtel Money',
    amountFcfa: 18500,
    status: 'Confirmé (Test)',
    date: '28/11/2026 · 16:40',
  },
];

export const SEED_CULTURE: CultureItem[] = [
  {
    id: 'cul-1',
    title: 'Proverbe Lingala sur l’entraide',
    category: 'Proverbe',
    origin: 'Bassin du Congo',
    localExpression: 'Mosapi moko ekoki kobuka mbila te.',
    content: '« Un seul doigt ne peut pas casser une noix de palme. » Ce proverbe rappelle l’importance de la solidarité et du travail collectif — au cœur de la devise « Ensemble vers la réussite ».',
    rightsNote: 'Patrimoine oral traditionnel · Domaine public culturel',
  },
  {
    id: 'cul-2',
    title: 'Mémoires des Deux Rives — Rumba Congolaise',
    category: 'Musique & Danse',
    origin: 'République du Congo · Brazzaville & Kinshasa',
    artistName: 'Orchestre Congo Éternel',
    albumTitle: 'Mémoires des Deux Rives',
    genre: 'Rumba congolaise',
    coverImage: CULTURE_RUMBA_COVER_PATH,
    localExpression: 'Nzela ya mboka ezali nzela ya bondeko.',
    content: 'Inscrite au patrimoine culturel immatériel de l’humanité par l’UNESCO, la rumba congolaise unit guitares mélodiques mi-solo, chœurs harmonisés et mémoire urbaine des deux rives du fleuve Congo.',
    rightsNote: 'Archive musicale sous licence ouverte AFRI CULTURE (UNESCO · Bassin du Congo)',
    tracks: [
      {
        id: 'trk-rumba-1',
        title: 'Nuit sur le Fleuve Congo (Guitare Mi-Solo)',
        durationSec: 12,
        durationLabel: '0:12',
        rhythmSeed: 'rumba',
      },
      {
        id: 'trk-rumba-2',
        title: 'Sérénade de Poto-Poto',
        durationSec: 12,
        durationLabel: '0:12',
        rhythmSeed: 'rumba',
      },
      {
        id: 'trk-rumba-3',
        title: 'Bondeko na Bacongo',
        durationSec: 12,
        durationLabel: '0:12',
        rhythmSeed: 'afrobeats',
      },
    ],
  },
  {
    id: 'cul-5',
    title: 'Échos du Fleuve Niger — Kora & Balafon',
    category: 'Musique & Danse',
    origin: 'Mali & Sénégal · Afrique de l’Ouest',
    artistName: 'Maître Djibril Kanté',
    albumTitle: 'Échos du Fleuve Niger',
    genre: 'Mandingue & Kora acoustique',
    coverImage: CULTURE_KORA_COVER_PATH,
    localExpression: 'Kuma ka nyi ni hakili ye.',
    content: 'Les 21 cordes de la kora accompagnent les récits des griots mandingues, célébrant l’hospitalité, l’histoire des royaumes sahéliens et la transmission orale entre générations.',
    rightsNote: 'Enregistrement patrimonial libre · Afrique de l’Ouest',
    tracks: [
      {
        id: 'trk-kora-1',
        title: 'Prélude des Griots à la Kora',
        durationSec: 12,
        durationLabel: '0:12',
        rhythmSeed: 'kora',
      },
      {
        id: 'trk-kora-2',
        title: 'Balafon du Matin',
        durationSec: 12,
        durationLabel: '0:12',
        rhythmSeed: 'kora',
      },
    ],
  },
  {
    id: 'cul-6',
    title: 'Tambours de Brazza — Danses & Percussions Ngoma',
    category: 'Musique & Danse',
    origin: 'République du Congo · Poto-Poto & Pool',
    artistName: 'Troupe Ngoma de Poto-Poto',
    albumTitle: 'Tambours de Brazza',
    genre: 'Percussions traditionnelles & Ngoma',
    coverImage: CULTURE_PERCUSSION_COVER_PATH,
    content: 'Polyrythmies de tambours ngoma, sanza et chants de réjouissance accompagnant les grandes cérémonies communautaires et festivals culturels du Congo.',
    rightsNote: 'Collection vivante AFRI CULTURE · Droits communautaires respectés',
    tracks: [
      {
        id: 'trk-ngoma-1',
        title: 'Appel du Tambour Ngoma',
        durationSec: 12,
        durationLabel: '0:12',
        rhythmSeed: 'percussion',
      },
      {
        id: 'trk-ngoma-2',
        title: 'Danse des Récoltes du Pool',
        durationSec: 12,
        durationLabel: '0:12',
        rhythmSeed: 'percussion',
      },
    ],
  },
  {
    id: 'cul-3',
    title: 'Saka-Saka (Pondu) & Poulet Moambé',
    category: 'Gastronomie',
    origin: 'République du Congo',
    content: 'Préparé à base de feuilles de manioc pilées mijotées longuement, le saka-saka accompagne poissons fumés, bananes plantains et plats à la sauce moambé lors des repas familiaux.',
    rightsNote: 'Contribution culinaire ouverte',
  },
  {
    id: 'cul-4',
    title: 'Proverbe Kituba sur la patience et l’apprentissage',
    category: 'Proverbe',
    origin: 'Sud Congo · Kongo',
    localExpression: 'Malembe malembe ke kumisa muntu na ndambu ya nzila.',
    content: '« Pas à pas, on finit par atteindre le bout du chemin. » Une invitation à la persévérance dans les études, le commerce et la construction de projets durables.',
    rightsNote: 'Patrimoine oral · Contribution vérifiée',
  },
  {
    id: 'cul-7',
    title: 'Royaumes du Kongo, de Loango et de Tio (Téké)',
    category: 'Patrimoine & Histoire',
    origin: 'République du Congo & Afrique centrale',
    content: 'Dès le XIVe siècle, les royaumes du Kongo, de Loango sur la côte atlantique et du royaume Tio autour du Pool Malebo ont structuré le commerce du cuivre, du raphia et la diplomatie d’Afrique centrale.',
    rightsNote: 'Notice historique vérifiée · Archives AFRI CULTURE',
  },
  {
    id: 'cul-8',
    title: 'Origine et signification des prénoms : Nadifa & Anadif',
    category: 'Patrimoine & Histoire',
    origin: 'Sahara & Sahel · Tchad, Niger, Mali (influence arabe)',
    localExpression: 'نَظِيفَة (naẓīfa) · النَّظِيف / Annadif (an-naẓīf)',
    content:
      '• Nadifa (Féminin) : d’origine arabe, issu de la racine trilatérale « ن-ظ-ف » (n-ẓ-f, souvent transcrite N-D-F ou nadhifa en français selon les prononciations régionales), ce prénom signifie « propre », « pure », « nette » ou « soignée ». Il valorise la clarté d’esprit, l’hygiène morale et la vertu. ' +
      '• Anadif / Annadif (Masculin / Mixte) : fréquemment rencontré dans les espaces sahariens et sahéliens (notamment au Tchad, au Niger ou au Mali), souvent avec l’article défini arabe (an-naẓīf, « le pur »), il partage la même racine liée à la propreté, à la limpidité et à la droiture. Note de vérification : son usage comme toponyme (nom de lieu ou de puits) reste à confirmer par une source géographique officielle. ' +
      '• Ancrage culturel et usage contemporain : dans les sociétés sahariennes, sahéliennes et d’inspiration arabo-musulmane, Nadifa et Anadif traduisent un attachement aux valeurs de pureté, d’ordre, d’intégrité morale, de simplicité et d’honneur familial.',
    rightsNote: 'Rubrique : Culture, patrimoine et langues africaines · AFRI CULTURE',
  },
];

export const SEED_NEWS: NewsArticle[] = [
  {
    id: 'news-congo-1',
    title: 'Brazzaville : Dynamisme des activités économiques et nouvelles plateformes numériques',
    category: 'Congo',
    source: 'Vox Congo',
    publishedAt: '2 décembre 2026',
    verification: 'Source médiatique externe (RSS)',
    summary: 'Les initiatives locales de transition numérique renforcent la visibilité des commerçants et des services à Brazzaville.',
    content: 'Les acteurs économiques locaux adoptent des solutions connectées pour dynamiser les échanges et simplifier l’accès aux services du quotidien.',
    link: 'https://www.vox.cg',
  },
  {
    id: 'news-afrique-1',
    title: 'Développement des infrastructures et partenariats économiques en Afrique centrale',
    category: 'Afrique',
    source: 'RFI Afrique',
    publishedAt: '2 décembre 2026',
    verification: 'Source médiatique externe (RSS)',
    summary: 'Point sur les nouveaux projets de connectivité régionale et d’intégration économique sur le continent.',
    content: 'Les investissements dans les corridors logistiques et le numérique stimulent la croissance et les échanges interafricains.',
    link: 'https://www.rfi.fr/afrique',
  },
  {
    id: 'news-monde-1',
    title: 'Innovations technologiques mondiales et coopération internationale',
    category: 'Monde',
    source: 'RFI Monde',
    publishedAt: '2 décembre 2026',
    verification: 'Source médiatique externe (RSS)',
    summary: 'Les grandes tendances mondiales en matière de transition énergétique et d’intelligence artificielle au service du développement.',
    content: 'Les sommets internationaux soulignent l’importance d’un accès équitable aux avancées technologiques pour toutes les régions.',
    link: 'https://www.rfi.fr/monde',
  },
  {
    id: 'news-eco-1',
    title: 'Banque Africaine de Développement : Soutien aux PME et aux investissements verts',
    category: 'Économie',
    source: 'BAD (AfDB)',
    publishedAt: '2 décembre 2026',
    verification: 'Source médiatique externe (RSS)',
    summary: 'Nouvelles lignes de financement dédiées aux entrepreneurs et au développement durable en Afrique.',
    content: 'La BAD renforce ses programmes d’accompagnement pour stimuler l’entrepreneuriat des jeunes et la résilience économique.',
    link: 'https://www.afdb.org',
  },
];

export const SEED_MAP_PLACES: MapPlace[] = [
  {
    id: 'map-1',
    name: 'Marché Total de Bacongo',
    district: 'Bacongo',
    type: 'Marché',
    address: 'Avenue de l’OUA, Bacongo, Brazzaville',
    hours: '06h30 – 18h30',
    xPercent: 28,
    yPercent: 72,
  },
  {
    id: 'map-2',
    name: 'Marché Poto-Poto & Pôle Artisanal',
    district: 'Poto-Poto',
    type: 'Marché',
    address: 'Avenue de la Paix, Poto-Poto, Brazzaville',
    hours: '07h00 – 19h00',
    xPercent: 52,
    yPercent: 54,
  },
  {
    id: 'map-3',
    name: 'CHU de Brazzaville',
    district: 'Centre-Ville',
    type: 'Santé',
    address: 'Boulevard Maréchal Lyautey, Brazzaville',
    hours: '24h / 24',
    xPercent: 45,
    yPercent: 64,
  },
  {
    id: 'map-4',
    name: 'Université Marien Ngouabi (Campus)',
    district: 'Moungali',
    type: 'Éducation',
    address: 'Avenue des Premiers Jeux Africains',
    hours: '07h30 – 18h00',
    xPercent: 56,
    yPercent: 44,
  },
  {
    id: 'map-5',
    name: 'Gare Routière & Pôle Ouenzé',
    district: 'Ouenzé',
    type: 'Transport',
    address: 'Avenue des Trois Martyrs, Ouenzé',
    hours: '05h30 – 20h00',
    xPercent: 66,
    yPercent: 34,
  },
  {
    id: 'map-6',
    name: 'Agence Mobile Money & Services Talangaï',
    district: 'Talangaï',
    type: 'Service Financier',
    address: 'Avenue Marien Ngouabi, Talangaï',
    hours: '08h00 – 17h30',
    xPercent: 74,
    yPercent: 22,
  },
];

export const SEED_COURSES: LearnCourse[] = [
  {
    id: 'crs-1',
    title: 'Lingala du quotidien et du commerce',
    track: 'Langues',
    level: 'Débutant',
    duration: '15 min',
    lessonSummary:
      'Maîtrisez les salutations respectueuses, la négociation simple au marché et les formules de remerciement utilisées à Brazzaville.',
    keyTakeaways: [
      '« Mbote » sert de salutation universelle à toute heure.',
      '« Oyo ezali boni ? » permet de demander le prix d’un article.',
      '« Matondi mingi » exprime une gratitude sincère.',
    ],
    quiz: [
      {
        id: 'q1',
        question: 'Comment demande-t-on le prix d’un produit en Lingala ?',
        options: ['Mbote na yo', 'Oyo ezali boni ?', 'Sango nini ?'],
        correctIndex: 1,
      },
      {
        id: 'q2',
        question: 'Que signifie « Matondi mingi » ?',
        options: ['À demain', 'Merci beaucoup', 'Où est le marché ?'],
        correctIndex: 1,
      },
    ],
  },
  {
    id: 'crs-2',
    title: 'Gestion simple de boutique & marge commerciale',
    track: 'Entrepreneuriat',
    level: 'Intermédiaire',
    duration: '20 min',
    lessonSummary:
      'Apprenez à séparer votre caisse personnelle de celle du commerce, calculer votre prix de revient en FCFA et fidéliser vos clients.',
    keyTakeaways: [
      'Toujours inclure le transport et l’emballage dans le coût d’achat.',
      'Tenir un cahier quotidien des entrées et sorties en FCFA.',
      'Proposer des devis clairs augmente la confiance des acheteurs.',
    ],
    quiz: [
      {
        id: 'q1',
        question: 'Un article acheté 10 000 FCFA avec 1 500 FCFA de transport coûte réellement :',
        options: ['10 000 FCFA', '11 500 FCFA', '8 500 FCFA'],
        correctIndex: 1,
      },
      {
        id: 'q2',
        question: 'Quelle pratique évite de confondre bénéfice et fonds de roulement ?',
        options: [
          'Séparer la caisse du commerce des dépenses familiales',
          'Ne jamais noter les petites ventes',
          'Vendre sans fixer de prix',
        ],
        correctIndex: 0,
      },
    ],
  },
  {
    id: 'crs-3',
    title: 'Sécurité numérique sur téléphone Android',
    track: 'Numérique',
    level: 'Essentiel',
    duration: '12 min',
    lessonSummary:
      'Protégez vos comptes Mobile Money, évitez les faux messages de gains et gérez efficacement votre consommation de données.',
    keyTakeaways: [
      'Ne jamais communiquer son code secret Mobile Money par téléphone ou SMS.',
      'Vérifier la source officielle avant de cliquer sur un lien inconnu.',
      'Activer le Mode Eco-Data lors des connexions faibles.',
    ],
    quiz: [
      {
        id: 'q1',
        question: 'Un inconnu vous appelle pour « débloquer » votre Mobile Money en demandant votre code d’accès secret. Que faire ?',
        options: [
          'Donner le code temporairement',
          'Refuser immédiatement et raccrocher',
          'Envoyer une photo de sa pièce d’identité',
        ],
        correctIndex: 1,
      },
    ],
  },
];

export const SEED_POSTS: CommunityPost[] = [
  {
    id: 'post-1',
    author: 'Nadine B.',
    authorCategory: 'Commerçant',
    group: 'Commerçants de Brazzaville',
    createdAt: 'Il y a 2 h',
    content:
      'Bonjour à tous ! Nous venons de publier notre nouveau lot de pagnes tissés à Poto-Poto. Astuce : utilisez le Mode Eco-Data si votre connexion 3G ralentit en fin de journée.',
    likes: 14,
    comments: [
      {
        id: 'c-1',
        author: 'Patrick K.',
        text: 'Très utile, merci pour le partage !',
      },
    ],
  },
  {
    id: 'post-2',
    author: 'Merveille N.',
    authorCategory: 'Particulier',
    group: 'Entraide Étudiants & Langues',
    createdAt: 'Hier',
    content:
      'Quelqu’un connaît-il des expressions courantes en Kituba pour accueillir des clients venus de Pointe-Noire ?',
    likes: 9,
    comments: [
      {
        id: 'c-2',
        author: 'Grâce L.',
        text: '« Mbote na beno, beno kwisa mbote » signifie « Bonjour à vous, soyez les bienvenus ».',
      },
    ],
  },
];

export const SEED_CONNECT_PROFILES: ConnectProfile[] = [
  {
    id: 'con-1',
    name: 'Jean-Baptiste Okombi',
    organization: 'Brazza Logistique Express',
    sector: 'Transport & Livraison urbaine',
    location: 'Brazzaville · Centre-Ville',
    type: 'PME',
    offer: 'Livraison le jour même entre arrondissements pour e-commerçants.',
    connected: false,
  },
  {
    id: 'con-4',
    name: 'Association Congo Digital Solidaire',
    organization: 'Association Congo Digital Solidaire',
    sector: 'Jeunesse & Numérique',
    location: 'Pointe-Noire · Lumumba',
    type: 'Association',
    offer: "Accompagnement des jeunes et artisans à l'inclusion numérique et aux outils d'IA.",
    connected: false,
  },
  {
    id: 'con-5',
    name: 'Clarisse Makaya',
    organization: 'Diaspora Bridge Congo',
    sector: 'Diaspora & Investissement',
    location: 'Paris / Brazzaville',
    type: 'Entrepreneur',
    offer: 'Mise en relation commerciale, mentorat et co-investissement entre la diaspora et les porteurs de projets locaux.',
    connected: false,
  },
  {
    id: 'con-2',
    name: 'Clarisse Ndinga',
    organization: 'Réseau Femmes & Numérique Congo',
    sector: 'Formation & Entrepreneuriat',
    location: 'Brazzaville & Diaspora (Paris)',
    type: 'Association',
    offer: 'Mentorat mensuel pour jeunes entrepreneures du secteur artisanal.',
    connected: true,
  },
  {
    id: 'con-3',
    name: 'Hubert Mabiala',
    organization: 'AgriTech Kouilou',
    sector: 'Agriculture & Transformation',
    location: 'Pointe-Noire',
    type: 'Entrepreneur',
    offer: 'Recherche partenaires distributeurs à Brazzaville pour jus naturels.',
    connected: false,
  },
];

export const SEED_REPORTS: ModerationReport[] = [
  {
    id: 'rep-1',
    module: 'AFRI NEWS',
    targetTitle: 'Rumeur sur une nouvelle taxe immédiate sur les transferts',
    reason: 'Information non sourcée signalée par un utilisateur.',
    createdAt: '26/11/2026',
    status: 'En attente',
    isSeedDemo: true,
  },
];
