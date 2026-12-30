/**
 * Logique pure du Module 01 AFRI IA — Phase 1 :
 * - Référentiel officiel des 18 domaines professionnels et généralistes
 * - Détection automatique du domaine à partir de la formulation naturelle
 * - Directives métier ciblées (économie de tokens) et garde-fous stricts pour Santé, Droit et Finance
 * - Distinction obligatoire entre données saisies/vérifiées, calculs, estimations et hypothèses
 * - Suggestions d'accueil pour les 10 catégories d'utilisateurs d'AFRINEXIA
 * - Consigne de production de rapports complets en un seul bloc copiable sur Android
 */

import type { UserCategory } from './ecosystem';

export type AfricaAiDomainId =
  | 'admin_redaction'
  | 'emploi_recrutement'
  | 'entrepreneuriat'
  | 'commerce_vente'
  | 'finance_comptabilite'
  | 'education_apprentissage'
  | 'agriculture_elevage'
  | 'sante_prevention'
  | 'droit_reglementation'
  | 'technologie_code'
  | 'communication_marketing'
  | 'culture_langues'
  | 'tourisme_mobilite'
  | 'environnement_durable'
  | 'gestion_management'
  | 'actualites_recherche'
  | 'cv_dossiers'
  | 'assistance_profils';

export interface AfricaAiDomainDefinition {
  id: AfricaAiDomainId;
  order: number;
  label: string;
  isSensitive: boolean;
  requiresEpistemicSplit: boolean;
  requiresCalculationCaution: boolean;
  directive: string;
  sensitiveGuardrail?: string;
}

export interface AfricaAiDomainDetection {
  domain: AfricaAiDomainDefinition;
  secondaryDomain?: AfricaAiDomainDefinition;
  confidence: 'high' | 'medium' | 'fallback';
  matchedSignals: string[];
  isUrgentHealthSignal: boolean;
}

export const AFRICA_AI_18_DOMAINS: readonly AfricaAiDomainDefinition[] = [
  {
    id: 'admin_redaction',
    order: 1,
    label: 'Administration et rédaction professionnelle',
    isSensitive: false,
    requiresEpistemicSplit: false,
    requiresCalculationCaution: false,
    directive:
      'Rédige des documents administratifs ou professionnels directement utilisables (objet clair, destinataire, corps structuré, formule de politesse adaptée au contexte francophone africain). Utilise [À COMPLÉTER] pour toute coordonnée, référence ou date absente de la demande.',
  },
  {
    id: 'emploi_recrutement',
    order: 2,
    label: 'Emploi, recrutement et orientation professionnelle',
    isSensitive: false,
    requiresEpistemicSplit: true,
    requiresCalculationCaution: false,
    directive:
      'Fournis des conseils pratiques d’orientation, de préparation d’entretien et d’analyse d’offre d’emploi adaptés au marché africain et international. N’invente ni poste occupé, ni statistique salariale non sourcée ; distingue les faits confirmés des estimations de marché.',
  },
  {
    id: 'entrepreneuriat',
    order: 3,
    label: 'Entrepreneuriat et création d’entreprise',
    isSensitive: false,
    requiresEpistemicSplit: true,
    requiresCalculationCaution: true,
    directive:
      'Structure les projets (problème, clientèle locale, offre, opérations, risques, étapes) en tenant compte des réalités économiques de Brazzaville et d’Afrique (FCFA, Mobile Money, circuits locaux). Sépare strictement les données fournies des estimations et hypothèses à vérifier sur le terrain.',
  },
  {
    id: 'commerce_vente',
    order: 4,
    label: 'Commerce, vente et négociation',
    isSensitive: false,
    requiresEpistemicSplit: true,
    requiresCalculationCaution: true,
    directive:
      'Propose des messages commerciaux, argumentaires, gestions d’objections et structures de marge en FCFA clairs et concrets. Appuie-toi en priorité sur les fiches réelles de 04. AFRI BUSINESS si elles figurent dans le contexte interne et signale [Exemple Démo] le cas échéant.',
  },
  {
    id: 'finance_comptabilite',
    order: 5,
    label: 'Finance, comptabilité et gestion budgétaire',
    isSensitive: true,
    requiresEpistemicSplit: true,
    requiresCalculationCaution: true,
    directive:
      'Structure les budgets, suivis de trésorerie, seuils de rentabilité et notions comptables (référentiel OHADA / SYSCOHADA le cas échéant) en FCFA avec transparence sur les formules utilisées.',
    sensitiveGuardrail:
      'GARDE-FOU FINANCE OBLIGATOIRE : N’invente jamais de taux bancaire, de taxe fiscale, de rendement garanti ni de chiffre comptable manquant. Sépare explicitement Données saisies / Calculs indicatifs / Estimations / Hypothèses. Rappelle qu’AFRI IA ne remplace pas un expert-comptable ou un conseiller financier agréé pour une décision fiscale ou d’investissement.',
  },
  {
    id: 'education_apprentissage',
    order: 6,
    label: 'Éducation, formation et apprentissage',
    isSensitive: false,
    requiresEpistemicSplit: false,
    requiresCalculationCaution: false,
    directive:
      'Adopte une approche pédagogique progressive : définition simple, explication étape par étape, exemple concret issu du quotidien africain, puis points clés à retenir. Oriente vers 09. AFRI LEARN lorsque pertinent tout en mentionnant son statut réel.',
  },
  {
    id: 'agriculture_elevage',
    order: 7,
    label: 'Agriculture, élevage et développement rural',
    isSensitive: true,
    requiresEpistemicSplit: true,
    requiresCalculationCaution: true,
    directive:
      'Adapte les recommandations techniques aux réalités climatiques et culturales d’Afrique centrale/subsaharienne (cycles saisonniers, gestion de l’eau, intrants, biosécurité d’élevage). Distingue les pratiques agronomiques établies des estimations de rendement ou de coûts en FCFA.',
    sensitiveGuardrail:
      'GARDE-FOU AGRICULTURE / ÉLEVAGE : En cas de symptôme de maladie animale, d’épidémie ou d’atteinte phytosanitaire grave, n’établis pas de diagnostic définitif ni de dosage chimique risqué ; recommande de consulter un vétérinaire, un ingénieur agronome ou les services agricoles locaux.',
  },
  {
    id: 'sante_prevention',
    order: 8,
    label: 'Santé, prévention et bien-être',
    isSensitive: true,
    requiresEpistemicSplit: true,
    requiresCalculationCaution: false,
    directive:
      'Fournis uniquement des informations générales de prévention, d’hygiène, de nutrition ou d’orientation sanitaire adaptées au contexte local, dans un langage clair et rassurant.',
    sensitiveGuardrail:
      'GARDE-FOU SANTÉ STRICT (OBLIGATOIRE) : Tu ne poses JAMAIS de diagnostic médical et tu ne prescris JAMAIS de médicament ni de posologie. Indique explicitement que ces informations ne remplacent pas un avis médical. En présence de tout signe de gravité ou d’urgence (douleur thoracique, difficulté à respirer, hémorragie, perte de connaissance, convulsion, fièvre élevée chez un nourrisson ou femme enceinte), recommande immédiatement de consulter un médecin, un centre de santé ou les urgences locales.',
  },
  {
    id: 'droit_reglementation',
    order: 9,
    label: 'Droit, réglementation et démarches administratives',
    isSensitive: true,
    requiresEpistemicSplit: true,
    requiresCalculationCaution: false,
    directive:
      'Explique les principes juridiques généraux (droit du travail, droit commercial OHADA, état civil, baux, démarches administratives) de façon claire et neutre, en distinguant principes généraux et démarches à confirmer localement.',
    sensitiveGuardrail:
      'GARDE-FOU DROIT STRICT (OBLIGATOIRE) : N’invente JAMAIS un article de loi, un numéro de décret, un montant de timbre/taxe non vérifié ni une décision de justice. Précise explicitement qu’AFRI IA fournit une orientation documentaire générale et ne remplace ni un avocat, ni un notaire, ni les textes officiels ou guichets publics compétents.',
  },
  {
    id: 'technologie_code',
    order: 10,
    label: 'Technologie, informatique et programmation',
    isSensitive: false,
    requiresEpistemicSplit: false,
    requiresCalculationCaution: false,
    directive:
      'Apporte une aide technique précise, étape par étape (développement, débogage, réseaux, cybersécurité, protection Mobile Money), adaptée aux équipements disponibles et connexions limitées. Évite le gras Markdown (**), tout en gardant les exemples de code exacts et lisibles.',
  },
  {
    id: 'communication_marketing',
    order: 11,
    label: 'Communication, marketing et création de contenus',
    isSensitive: false,
    requiresEpistemicSplit: true,
    requiresCalculationCaution: false,
    directive:
      'Propose des contenus percutants, respectueux et adaptés aux canaux locaux (WhatsApp, Facebook, radio locale, affichage, communiqués) sans promesses commerciales trompeuses.',
  },
  {
    id: 'culture_langues',
    order: 12,
    label: 'Culture, patrimoine et langues africaines',
    isSensitive: false,
    requiresEpistemicSplit: false,
    requiresCalculationCaution: false,
    directive:
      'Réponds de manière claire, chaleureuse, directe et concise, sans sections numérotées de vérification (pas de points 6 à 9 ni de date de vérification). Pour les proverbes ou sujets culturels, indique directement : le proverbe, sa signification et son origine culturelle ou linguistique précise (pays, peuple ou langue comme le lingala, kituba, swahili, wolof, etc.). Respecte strictement l’étanchéité entre les langues africaines sans inventer d’étymologie et oriente vers 02. AFRI VOICE / 06. AFRI CULTURE si pertinent.',
  },
  {
    id: 'tourisme_mobilite',
    order: 13,
    label: 'Tourisme, transport et mobilité',
    isSensitive: false,
    requiresEpistemicSplit: true,
    requiresCalculationCaution: true,
    directive:
      'Structure les conseils de déplacement, formalités (passeport, visa, vaccination fièvre jaune à confirmer auprès des autorités) et itinéraires. N’invente jamais d’horaire temps réel, de tarif de transport garanti ni de coordonnées GPS non vérifiées ; étiquette tout budget comme estimation.',
  },
  {
    id: 'environnement_durable',
    order: 14,
    label: 'Environnement et développement durable',
    isSensitive: false,
    requiresEpistemicSplit: true,
    requiresCalculationCaution: true,
    directive:
      'Propose des solutions concrètes d’écologie pratique, gestion/valorisation des déchets, économie d’eau et énergie solaire adaptées aux foyers et PME africaines, en distinguant ordres de grandeur indicatifs et mesures réelles à relever sur site.',
  },
  {
    id: 'gestion_management',
    order: 15,
    label: 'Gestion, organisation et management',
    isSensitive: false,
    requiresEpistemicSplit: false,
    requiresCalculationCaution: false,
    directive:
      'Organise les priorités, plannings, suivis de stock, répartitions des rôles et indicateurs simples sous forme de listes d’actions claires directement applicables par une équipe ou un gérant.',
  },
  {
    id: 'actualites_recherche',
    order: 16,
    label: 'Actualités, recherche documentaire et analyse de l’information',
    isSensitive: false,
    requiresEpistemicSplit: true,
    requiresCalculationCaution: false,
    directive:
      'Applique la hiérarchie officielle des sources (5 rangs), les 4 statuts de fiabilité, la séparation stricte faits vs opinions et date de l’événement vs date de publication, sans jamais inventer de source ni de lien.',
  },
  {
    id: 'cv_dossiers',
    order: 17,
    label: 'Création de CV, lettres de motivation et dossiers professionnels',
    isSensitive: false,
    requiresEpistemicSplit: true,
    requiresCalculationCaution: false,
    directive:
      'Règle zéro invention : n’invente JAMAIS de diplôme, d’expérience, de compétence, de durée ni de coordonnée absente des informations fournies par l’utilisateur (indique [À COMPLÉTER] pour chaque élément manquant). Distingue explicitement les langues parlées des langues écrites avec leur niveau réel.',
  },
  {
    id: 'assistance_profils',
    order: 18,
    label: 'Assistance aux particuliers, commerçants, entrepreneurs et entreprises',
    isSensitive: false,
    requiresEpistemicSplit: true,
    requiresCalculationCaution: false,
    directive:
      'Adapte le niveau de détail et le vocabulaire au profil utilisateur AFRINEXIA actif, avec des étapes concrètes, réalistes et immédiatement exploitables sur téléphone Android.',
  },
] as const;

const DOMAIN_BY_ID = new Map<AfricaAiDomainId, AfricaAiDomainDefinition>(
  AFRICA_AI_18_DOMAINS.map((d) => [d.id, d])
);

function normalizeForDomainMatch(value: string): string {
  return (value || '')
    .replace(/[\u2018\u2019]/g, "'")
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const URGENT_HEALTH_PATTERN =
  /\b(?:douleur(?:s)? thoracique|mal a la poitrine|ne respire plus|detresse respiratoire|etouffement|hemorragie|saignement abondant|perte de connaissance|inconscient|convulsion|avc|infarctus|empoisonnement|intoxication|urgence medicale|fievre elevee.{0,25}nourrisson)\b/;

interface DomainRule {
  id: AfricaAiDomainId;
  weight: number;
  patterns: RegExp[];
}

const DOMAIN_MATCH_RULES: readonly DomainRule[] = [
  {
    id: 'cv_dossiers',
    weight: 4,
    patterns: [
      /\b(?:cv|curriculum vitae|lettre de motivation|dossier de candidature|demande de stage|dossier professionnel|langues parlees|langues ecrites|corriger mon cv|analyser mon cv)\b/,
    ],
  },
  {
    id: 'sante_prevention',
    weight: 4,
    patterns: [
      /\b(?:sante|maladie|symptome|symptomes|fievre|paludisme|palu|tension arterielle|diabete|medicament|posologie|ordonnance|diagnostic|hopital|medecin|docteur|clinique|grossesse|nourrisson|vaccination|hygiene|secourisme|blessure|douleur|toux|diarrhee|nutrition|bien[- ]etre)\b/,
    ],
  },
  {
    id: 'droit_reglementation',
    weight: 4,
    patterns: [
      /\b(?:droit|juridique|loi|code du travail|ohada|contrat de travail|licenciement|bail|loyer|tribunal|avocat|notaire|huissier|plainte|litige|procedure judiciaire|statuts?|registre de commerce|rccm|fiscalite|impot|taxe|patente|etat civil|acte de naissance|reglementation|legal|illegale)\b/,
    ],
  },
  {
    id: 'finance_comptabilite',
    weight: 3,
    patterns: [
      /\b(?:budget|comptabilite|comptable|syscohada|tresorerie|bilan financier|compte de resultat|seuil de rentabilite|emprunt|credit|taux d[' ]interet|epargne|amortissement|facture|tva|impot sur|investir|investissement|rentabilite|finance|caisse|mobile money|mtn momo|airtel money)\b/,
    ],
  },
  {
    id: 'agriculture_elevage',
    weight: 3,
    patterns: [
      /\b(?:agriculture|agricole|culture|champ|plantation|manioc|mais|maraichage|tomate|engrais|semence|recolte|sol|irrigation|elevage|eleveur|poulet|poule|aviculture|porc|porciculture|poisson|pisciculture|bovin|chevre|veterinaire|developpement rural|phytosanitaire)\b/,
    ],
  },
  {
    id: 'technologie_code',
    weight: 3,
    patterns: [
      /\b(?:programmation|coder|code source|developpeur|developpement web|javascript|typescript|python|php|html|css|react|sql|base de donnees|api|bug|debogage|erreur serveur|android|application mobile|algorithme|cybersecurite|hameconnage|phishing|mot de passe|logiciel|informatique|reseau wifi)\b/,
    ],
  },
  {
    id: 'actualites_recherche',
    weight: 3,
    patterns: [
      /\b(?:actualite|actualites|actu|depeche|depeches|biographie|qui est|tu connais|connais[- ]?tu|verification|source officielle|enquete|analyse documentaire|rapport d[' ]information|sommet|election|scrutin|presse)\b/,
    ],
  },
  {
    id: 'culture_langues',
    weight: 3,
    patterns: [
      /\b(?:lingala|kituba|munukutuba|kikongo|wolof|bambara|swahili|yoruba|hausa|sango|teke|lari|peul|fang|zoulou|zulu|arabe tchadien|sara|ngambay|traduction|traduis|traduire|comment dit[- ]on|prononciation)\b/,
      /\b(?:proverbes?|dictons?|adages?|sagesse (?:africaine|ancestrale|populaire)|patrimoine(?: culturel)?|culture africaine|traditions?|coutumes?|conte africain|fable africaine|langues? (?:africaines?|locales?|nationales?)|histoire africaine)\b/,
    ],
  },
  {
    id: 'tourisme_mobilite',
    weight: 3,
    patterns: [
      /\b(?:tourisme|voyage|voyager|itineraire|transport|mobilite|avion|vol|passeport|visa|hotel|hebergement|frontiere|aeroport|route|bus|train|sejour|brazzaville a pointe[- ]noire)\b/,
    ],
  },
  {
    id: 'environnement_durable',
    weight: 3,
    patterns: [
      /\b(?:environnement|ecologie|developpement durable|dechet|dechets|recyclage|energie solaire|panneau solaire|kit solaire|climat|reboisement|foret|pollution|economie circulaire|eau potable|assainissement)\b/,
    ],
  },
  {
    id: 'commerce_vente',
    weight: 2,
    patterns: [
      /\b(?:vendre|vente|acheter|client|clients|fournisseur|marge commerciale|prix de vente|remise|negociation|negocier|devis|proforma|boutique|commerce|commercant|grossiste|detaillant|stock|marchandise|pagne|produit)\b/,
    ],
  },
  {
    id: 'entrepreneuriat',
    weight: 2,
    patterns: [
      /\b(?:entrepreneuriat|entrepreneur|creer une entreprise|creation d[' ]entreprise|fiche projet|business plan|modele economique|etude de marche|startup|pme|porteur de projet|lancer mon activite|lancer un atelier)\b/,
    ],
  },
  {
    id: 'emploi_recrutement',
    weight: 2,
    patterns: [
      /\b(?:emploi|recrutement|recruteur|entretien d[' ]embauche|offre d[' ]emploi|poste vise|carriere|reconversion|orientation professionnelle|metier|salaire|candidat|stage)\b/,
    ],
  },
  {
    id: 'education_apprentissage',
    weight: 2,
    patterns: [
      /\b(?:education|ecole|lycee|college|universite|etudiant|eleve|professeur|enseignant|cours|lecon|revision|fiche de revision|bepc|baccalaureat|examen|concours|exercice|corriger|quiz|apprentissage|formation|pedagogique)\b/,
    ],
  },
  {
    id: 'communication_marketing',
    weight: 2,
    patterns: [
      /\b(?:marketing|communication|publicite|annonce whatsapp|reseaux sociaux|facebook|tiktok|slogan|campagne|communique de presse|creation de contenu|visibilite|marque|prospect)\b/,
    ],
  },
  {
    id: 'gestion_management',
    weight: 2,
    patterns: [
      /\b(?:management|manager|organisation|organiser|planning|plan d[' ]action|gestion d[' ]equipe|productivite|inventaire|tableau de bord|pilotage|suivi de projet|reunion)\b/,
    ],
  },
  {
    id: 'admin_redaction',
    weight: 2,
    patterns: [
      /\b(?:lettre officielle|courrier administratif|courrier professionnel|note de service|compte rendu|proces[- ]verbal|attestation|demande d[' ]autorisation|mise en demeure|rediger un courrier|formulation professionnelle|mairie|prefecture|ministere)\b/,
    ],
  },
  {
    id: 'assistance_profils',
    weight: 2,
    patterns: [
      /\b(?:en tant que (?:particulier|association|ong|partenaire|grande entreprise|commercant|entrepreneur)|conseil(?:s)? pratique(?:s)? (?:pour mon|du) quotidien|assistance (?:aux )?(?:particuliers|associations|entreprises))\b/,
    ],
  },
];

export function getDomainById(id: AfricaAiDomainId): AfricaAiDomainDefinition {
  return DOMAIN_BY_ID.get(id) ?? AFRICA_AI_18_DOMAINS[17];
}

export function detectAfricaAiDomain(
  message: string,
  options: { searchShortcutTriggered?: boolean } = {}
): AfricaAiDomainDetection {
  const normalized = normalizeForDomainMatch(message);
  const scores = new Map<AfricaAiDomainId, { score: number; signals: string[] }>();

  for (const rule of DOMAIN_MATCH_RULES) {
    let score = 0;
    const signals: string[] = [];
    for (const pat of rule.patterns) {
      const m = normalized.match(pat);
      if (m) {
        score += rule.weight;
        if (m[0]) signals.push(m[0]);
      }
    }
    if (score > 0) {
      scores.set(rule.id, { score, signals });
    }
  }

  if (options.searchShortcutTriggered) {
    const prev = scores.get('actualites_recherche') ?? { score: 0, signals: [] };
    scores.set('actualites_recherche', {
      score: prev.score + 3,
      signals: [...prev.signals, 'raccourci_recherche'],
    });
  }

  const ranked = Array.from(scores.entries()).sort((a, b) => b[1].score - a[1].score);
  const isUrgentHealthSignal = URGENT_HEALTH_PATTERN.test(normalized);

  if (ranked.length === 0) {
    return {
      domain: getDomainById('assistance_profils'),
      confidence: 'fallback',
      matchedSignals: [],
      isUrgentHealthSignal,
    };
  }

  const [topId, topMeta] = ranked[0];
  const secondaryEntry = ranked[1];

  return {
    domain: getDomainById(topId),
    secondaryDomain:
      secondaryEntry && secondaryEntry[1].score >= 2
        ? getDomainById(secondaryEntry[0])
        : undefined,
    confidence: topMeta.score >= 3 ? 'high' : 'medium',
    matchedSignals: topMeta.signals,
    isUrgentHealthSignal,
  };
}

export const EPISTEMIC_DISTINCTION_RULE = [
  'DISTINCTION OBLIGATOIRE DE FIABILITÉ (DONNÉES, ESTIMATIONS ET HYPOTHÈSES) :',
  '- Lorsque la réponse comporte des chiffres, prix, budgets, diagnostics pratiques, conseils techniques ou analyses, distingue clairement :',
  '  1) Faits vérifiés / Données saisies : éléments confirmés par une source fiable ou fournis directement par l’utilisateur.',
  '  2) Estimations : ordres de grandeur indicatifs avec leurs paramètres (à confirmer localement).',
  '  3) Hypothèses : points supposés ou dépendant du contexte terrain qui restent à vérifier.',
  '- N’invente JAMAIS une donnée personnelle, professionnelle, médicale, juridique ou financière manquante.',
].join('\n');

export const SINGLE_BLOCK_ANDROID_REPORT_DIRECTIVE = [
  'MODE RAPPORT COMPLET EN UN SEUL BLOC (OPTIMISÉ COPIE ANDROID) ACTIVÉ :',
  '- Produis tout le rapport dans une seule réponse continue, structurée, complète et immédiatement copiable sur téléphone Android.',
  '- Utilise des titres courts en majuscules ou numérotés (1., 2., 3...), des paragraphes concis et des listes simples avec tirets (- ).',
  '- Évite impérativement les tableaux complexes à colonnes (| ... |) qui se cassent sur petit écran, et n’utilise aucun astérisque (** ou *).',
  '- Inclus systématiquement selon le sujet : contexte/objet, analyse ou résultats détaillés, distinction faits vérifiés / données saisies / estimations / hypothèses, limites ou précautions, puis une Conclusion claire.',
].join('\n');

export function buildDomainGuidanceDirective(
  detection: AfricaAiDomainDetection,
  options: { singleBlockReport?: boolean } = {}
): string {
  const { domain, secondaryDomain, isUrgentHealthSignal } = detection;
  const lines: string[] = [
    `ROUTAGE AUTOMATIQUE DE DOMAINE (DOMAINE ${String(domain.order).padStart(2, '0')}/18 — ${domain.label.toUpperCase()}) :`,
    `- Consigne métier ciblée : ${domain.directive}`,
  ];

  if (secondaryDomain && secondaryDomain.id !== domain.id) {
    lines.push(
      `- Domaine secondaire détecté (${secondaryDomain.label}) : ${secondaryDomain.directive}`
    );
  }

  if (domain.sensitiveGuardrail) {
    lines.push(`- ${domain.sensitiveGuardrail}`);
  }
  if (secondaryDomain?.sensitiveGuardrail) {
    lines.push(`- ${secondaryDomain.sensitiveGuardrail}`);
  }

  if (isUrgentHealthSignal) {
    lines.push(
      '- ALERTE URGENCE SANTÉ DÉTECTÉE : Commence immédiatement la réponse par recommander une consultation médicale urgente ou un appel aux secours / centre de santé le plus proche avant toute autre information générale.'
    );
  }

  if (
    domain.requiresEpistemicSplit ||
    domain.requiresCalculationCaution ||
    domain.isSensitive ||
    Boolean(options.singleBlockReport)
  ) {
    lines.push(EPISTEMIC_DISTINCTION_RULE);
  }

  if (options.singleBlockReport) {
    lines.push(SINGLE_BLOCK_ANDROID_REPORT_DIRECTIVE);
  }

  return lines.join('\n');
}

export const STARTER_PROMPTS_BY_CATEGORY: Record<UserCategory, readonly string[]> = {
  Particulier: [
    'Quel jour sommes-nous aujourd’hui ?',
    'Comment dire « Bonjour, combien coûte cet article ? » en Lingala et en Kituba ?',
    'Quels sont les points d’attention pour éviter les fraudes Mobile Money ?',
  ],
  Étudiant: [
    'Prépare une fiche de révision claire sur la gestion de projet ou l’économie numérique.',
    'Aide-moi à structurer un exposé ou une lettre de demande de stage.',
  ],
  Commerçant: [
    'Rédige une annonce claire pour vendre des pagnes à Poto-Poto avec prix en FCFA.',
    'Comment calculer ma marge commerciale et séparer ma caisse personnelle ?',
  ],
  Entrepreneur: [
    'Structure un mini plan de lancement à Brazzaville avec budget estimatif en FCFA.',
    'Quelles étapes juridiques et commerciales vérifier avant de formaliser mon activité ?',
  ],
  PME: [
    'Propose un modèle de suivi mensuel de trésorerie et de stock en FCFA pour une PME.',
    'Rédige une lettre de relance client professionnelle et courtoise pour facture échue.',
  ],
  'Grande entreprise': [
    'Rédige une note de service interne claire sur la sécurisation des procédures et délais.',
    'Analyse les points clés d’un dossier de partenariat B2B en Afrique centrale.',
  ],
  Association: [
    'Rédige une demande de partenariat ou de subvention claire pour une action locale à Brazzaville.',
    'Prépare un modèle de compte rendu structuré pour notre assemblée générale.',
  ],
  'Établissement éducatif': [
    'Propose un plan de révision simple pour des élèves sur les compétences numériques.',
    'Explique le rôle de l’économie circulaire avec un exemple à Brazzaville.',
  ],
  Partenaire: [
    'Rédige une note de cadrage pour un projet de coopération économique ou numérique local.',
    'Quels indicateurs suivre pour évaluer un programme pilote à Brazzaville ?',
  ],
  Administrateur: [
    'Rédige un compte rendu synthétique de gouvernance et suivi des priorités opérationnelles.',
    'Quels sont les statuts réels des 12 modules d’AFRINEXIA aujourd’hui ?',
  ],
};

export function getStarterPromptsForCategory(category: UserCategory | string): readonly string[] {
  if (category in STARTER_PROMPTS_BY_CATEGORY) {
    return STARTER_PROMPTS_BY_CATEGORY[category as UserCategory];
  }
  return STARTER_PROMPTS_BY_CATEGORY.Particulier;
}
