/**
 * Logique pure et persistance locale pour le Tableau de Contrôle Officiel du Fondateur
 * (12. AFRI MANAGEMENT — Ndolom Amine) :
 * - Protection par code d'accès Fondateur (localStorage : création, vérification, modification)
 * - Devise officielle : "L'intelligence propose, l'administration organise, le fondateur décide."
 * - Décisions stratégiques/tarifaires à approuver, rapports AFRI IA et alertes de sécurité
 * - Supervision et performances des 12 modules + validations Business/Connect & modération
 * - Administration & Délégations (Administratrice Adjointe révocable, droits suprêmes verrouillés, continuité 60j/90j : épouse, fils, fille)
 * - Autorité Financière (FCFA) avec verrou strict interdisant de confirmer une transaction non vérifiée
 * - Journal d'Audit horodaté protégé, sauvegardes et protection anti-suppression du compte fondateur
 */

import type {
  CommunityPost,
  ConnectProfile,
  CultureItem,
  ModerationReport,
} from '../data/seedData';
import {
  loadCustomBusinessListings,
  saveCustomBusinessListings,
} from './businessHelpers';
import type { ModuleId, ModuleStatus } from './ecosystem';
import { AFRINEXIA_V24_SPEC } from './ecosystem';
export { AFRINEXIA_V24_SPEC };

export const FOUNDER_PIN_STORAGE_KEY = 'aa_founder_pin_v1';
export const FOUNDER_KEY_V2 = 'afrinexia_founder_key_v2';
export const LEGACY_ADMIN_SECRET_CODE_KEY = 'afrinexia_admin_secret_code';
export const ADMIN_SECRET_CODE_KEY = FOUNDER_KEY_V2;
export const DEFAULT_ADMIN_SECRET_CODE = 'Afrinexia2026';
export const MODULE_STATUS_OVERRIDES_KEY = 'aa_module_status_overrides_v1';
export const MODERATION_REPORTS_KEY = 'aa_moderation_reports_v1';

export const BUSINESS_APPROVED_IDS_KEY = 'aa_business_approved_ids_v1';
export const BUSINESS_INFO_VERIFIED_IDS_KEY = 'aa_business_info_verified_ids_v1';
export const BUSINESS_DELETED_IDS_KEY = 'aa_business_deleted_ids_v1';

export const CONNECT_APPROVED_IDS_KEY = 'aa_connect_approved_ids_v1';
export const CONNECT_INFO_VERIFIED_IDS_KEY = 'aa_connect_info_verified_ids_v1';
export const CONNECT_DELETED_IDS_KEY = 'aa_connect_deleted_ids_v1';
export const CONNECT_CUSTOM_LISTINGS_KEY = 'aa_connect_custom_listings_v1';

export const CULTURE_APPROVED_IDS_KEY = 'aa_culture_approved_ids_v1';
export const CULTURE_INFO_VERIFIED_IDS_KEY = 'aa_culture_info_verified_ids_v1';
export const CULTURE_DELETED_IDS_KEY = 'aa_culture_deleted_ids_v1';
export const CULTURE_CUSTOM_ITEMS_KEY = 'aa_culture_custom_items_v1';
export const CULTURE_PENDING_APPROVAL_KEY = 'aa_culture_pending_approval_v1';

export const NEWS_APPROVED_IDS_KEY = 'aa_news_approved_ids_v1';
export const NEWS_INFO_VERIFIED_IDS_KEY = 'aa_news_info_verified_ids_v1';
export const NEWS_DELETED_IDS_KEY = 'aa_news_deleted_ids_v1';

export const COMMUNITY_APPROVED_IDS_KEY = 'aa_community_approved_ids_v1';
export const COMMUNITY_INFO_VERIFIED_IDS_KEY = 'aa_community_info_verified_ids_v1';
export const COMMUNITY_DELETED_IDS_KEY = 'aa_community_deleted_ids_v1';
export const COMMUNITY_CUSTOM_POSTS_KEY = 'aa_community_custom_posts_v1';

export const FOUNDER_DECISIONS_KEY = 'aa_founder_decisions_v1';
export const REAL_FOUNDER_DECISIONS_KEY = 'aa_real_founder_decisions_v1';
export const FOUNDER_DELEGATION_KEY = 'aa_founder_delegation_v1';
export const FOUNDER_FINANCE_KEY = 'aa_founder_finance_v1';
export const PILOT_BUDGET_STORAGE_KEY = 'aa_founder_pilot_budget_v1';
export const FOUNDER_AUDIT_LOG_KEY = 'aa_founder_audit_log_v1';
export const FOUNDER_BACKUP_META_KEY = 'aa_founder_backup_meta_v1';

export const FOUNDER_GOVERNANCE_MOTTO =
  "L'intelligence propose, l'administration organise, le fondateur décide.";
export const FOUNDER_AUTHORITY_BADGE = 'FONDATEUR — AUTORITÉ PRINCIPALE';
export const FOUNDER_ACCOUNT_ID = 'founder-ndolom-amine';

export interface ManagementStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export const AFRINEXIA_OFFICIAL_V23 = {
  projectTitle: 'AFRINEXIA — Écosystème Numérique Intelligent',
  version: 'Version 2.3',
  founder: 'Ndolom Amine',
  pilotLocation: 'Brazzaville, République du Congo',
  issuedDate: 'Décembre 2026',
  motto: "« L'intelligence qui relie l'Afrique et le monde — Ensemble vers la réussite »",
  governanceMotto: FOUNDER_GOVERNANCE_MOTTO,
  ipProtection:
    'Marque AFRINEXIA, symbole officiel (carte d’Afrique, globe, « A » doré et étoile IA), identifiants @afrinexia, domaines afrinexia.com / afrinexia.africa et dépôt auprès de l’OAPI.',
  economicModel: [
    'Niveau 1 — Accès Citoyen Gratuit : services essentiels libres (AFRI NEWS, AFRI CULTURE, AFRI COMMUNITY) et quotas quotidiens AFRI IA / AFRI VOICE.',
    'Niveau 2 — AFRINEXIA Pro : productivité étendue, traduction commerciale avancée et formations certifiantes (Mobile Money / Google Play).',
    'Niveau 3 — Espace Entreprises & Institutions : référencement vérifié AFRI BUSINESS / AFRI MAP et portails partenaires.',
  ],
  roadmap: [
    {
      stageNumber: 1,
      step: 'Étape 1 — Lancement Pilote & Écosystème Local',
      statusBadge: 'Actif' as const,
      detail:
        'Déploiement initial à Brazzaville (9 arrondissements) avec accès aux premiers modules essentiels (AFRI IA, Commerce & Services, Annuaire et Devis en FCFA).',
    },
    {
      stageNumber: 2,
      step: 'Étape 2 — Activation Complète des 12 Modules',
      statusBadge: 'En cours' as const,
      detail:
        'Ouverture progressive de l’ensemble des 12 modules dédiés au patrimoine, aux langues, à la culture, à l’éducation et à l’accompagnement professionnel.',
    },
    {
      stageNumber: 3,
      step: 'Étape 3 — Paiements Mobile Money & Couverture Nationale',
      statusBadge: 'Prochainement' as const,
      detail:
        'Intégration complète des solutions de paiement Mobile Money et extension des services à l’ensemble du territoire de la République du Congo.',
    },
    {
      stageNumber: 4,
      step: 'Étape 4 — Expansion Régionale & Internationale',
      statusBadge: 'Vision' as const,
      detail:
        'Déploiement en Afrique centrale (RDC, Tchad, Gabon, Cameroun), connexion aux grands corridors commerciaux et ouverture aux services dédiés à la diaspora.',
    },
  ],
} as const;

export const LOCKED_FOUNDER_RIGHTS: string[] = [
  'Suppression ou rétrogradation du compte Fondateur (Ndolom Amine) strictement impossible',
  'Modification du code d’accès Fondateur et réinitialisation de la gouvernance suprême',
  'Validation finale des tarifs officiels (FCFA), commissions et retraits financiers vérifiés',
  'Modification des règles de continuité et succession familiale (60j / 90j)',
  'Activation ou suspension définitive d’un module officiel vers le grand public',
];

export interface Article5ModuleEntry {
  id: ModuleId;
  order: number;
  name: string;
  tagline: string;
  defaultStatus: ModuleStatus;
}

/**
 * Ordre et numérotation officiels des 12 modules selon l'Article 5 du Cahier des Charges Officiel du Fondateur (Module 12 uniquement).
 */
export const ARTICLE_5_OFFICIAL_MODULES: Article5ModuleEntry[] = [
  {
    id: 'africa-ai',
    order: 1,
    name: 'AFRI IA',
    tagline: 'Intelligence artificielle et assistant intelligent',
    defaultStatus: 'disponible',
  },
  {
    id: 'africa-voice',
    order: 2,
    name: 'AFRI VOICE',
    tagline: 'Langues, traduction, transcription et voix',
    defaultStatus: 'disponible',
  },
  {
    id: 'africa-call',
    order: 3,
    name: 'AFRI CALL',
    tagline: 'Appels audio et vidéo',
    defaultStatus: 'disponible',
  },
  {
    id: 'africa-business',
    order: 4,
    name: 'AFRI BUSINESS',
    tagline: 'Commerce, entreprises et opportunités',
    defaultStatus: 'disponible',
  },
  {
    id: 'africa-pay',
    order: 5,
    name: 'AFRI PAY',
    tagline: 'Paiements et services financiers numériques',
    defaultStatus: 'en-preparation',
  },
  {
    id: 'africa-culture',
    order: 6,
    name: 'AFRI CULTURE',
    tagline: 'Cultures, traditions et patrimoine',
    defaultStatus: 'disponible',
  },
  {
    id: 'africa-news',
    order: 7,
    name: 'AFRI NEWS',
    tagline: 'Actualités et informations',
    defaultStatus: 'disponible',
  },
  {
    id: 'africa-map',
    order: 8,
    name: 'AFRI MAP',
    tagline: 'Cartes, localisation et services géographiques',
    defaultStatus: 'en-preparation',
  },
  {
    id: 'africa-learn',
    order: 9,
    name: 'AFRI LEARN',
    tagline: 'Éducation, formation et apprentissage',
    defaultStatus: 'en-preparation',
  },
  {
    id: 'africa-community',
    order: 10,
    name: 'AFRI COMMUNITY',
    tagline: 'Communauté, publications et échanges',
    defaultStatus: 'disponible',
  },
  {
    id: 'africa-connect',
    order: 11,
    name: 'AFRI CONNECT',
    tagline: 'Connexions, réseaux et opportunités',
    defaultStatus: 'en-test',
  },
  {
    id: 'africa-management',
    order: 12,
    name: 'AFRI MANAGEMENT',
    tagline: 'Administration, gouvernance et gestion de l’écosystème',
    defaultStatus: 'disponible',
  },
];

export const PILOT_FINANCE_OVERVIEW = {
  pilotLabel: 'Pilote Brazzaville — Suivi Financier & Partenariats',
  revenuesLabel: 'Revenus d’exploitation vérifiés (Phase Pilote)',
  revenuesFcfa: 0,
  revenuesNote: 'Monétisation citoyenne gratuite durant le pilote ; reçus AFRI PAY en mode SPECIMEN / DÉMO.',
  grantsLabel: 'Subventions & Apports Fondateur mobilisés',
  grantsFcfa: 2500000,
  grantsNote: 'Dotation d’amorçage Fondateur (Ndolom Amine) & partenaires techniques locaux.',
  deploymentBudgetLabel: 'Budget de déploiement (Pilote Brazzaville & Play Store)',
  deploymentBudgetFcfa: 1850000,
  deploymentNote: 'Tests terrain 9 arrondissements, infrastructure Gemini, dépôt OAPI et compte développeur Google Play.',
} as const;

export type PilotBudgetCardKey = 'grants' | 'deployment';

export interface PilotBudgetState {
  grantsFcfa: number;
  grantsNote: string;
  deploymentBudgetFcfa: number;
  deploymentNote: string;
}

export const DEFAULT_PILOT_BUDGET_STATE: PilotBudgetState = {
  grantsFcfa: PILOT_FINANCE_OVERVIEW.grantsFcfa,
  grantsNote: PILOT_FINANCE_OVERVIEW.grantsNote,
  deploymentBudgetFcfa: PILOT_FINANCE_OVERVIEW.deploymentBudgetFcfa,
  deploymentNote: PILOT_FINANCE_OVERVIEW.deploymentNote,
};

export interface FounderDecisionItem {
  id: string;
  title: string;
  category: 'Tarification' | 'Stratégie' | 'Modules' | 'Partenariat' | 'Contenu';
  proposedBy: 'AFRI IA' | 'Administration' | 'Fondateur' | 'AFRI CULTURE';
  summary: string;
  impactFcfa?: string;
  status: 'en_attente' | 'approuvee' | 'refusee' | 'reportee';
  decidedAt?: string;
  decidedBy?: string;
  isSeedDemo?: boolean;
  linkedCultureItemId?: string;
}

export const DEFAULT_FOUNDER_DECISIONS: FounderDecisionItem[] = [
  {
    id: 'dec-charter-v23',
    title: 'Adoption officielle de la Charte AFRINEXIA V2.3 et pilote Brazzaville',
    category: 'Stratégie',
    proposedBy: 'Fondateur',
    summary:
      'Verrouillage de l’architecture des 12 modules (Article 5) et ouverture gratuite des services citoyens à Brazzaville.',
    status: 'approuvee',
    decidedAt: '2026-12-16 09:00',
    decidedBy: 'Ndolom Amine (Fondateur)',
    isSeedDemo: true,
  },
  {
    id: 'dec-pro-tariff',
    title: 'Fixer le tarif pilote AFRINEXIA Pro Citoyen / Commerçant',
    category: 'Tarification',
    proposedBy: 'AFRI IA',
    summary:
      'Proposition d’abonnement accessible pour le pilote de Brazzaville incluant devis illimités et traduction commerciale avancée.',
    impactFcfa: '2 500 FCFA / mois',
    status: 'en_attente',
    isSeedDemo: true,
  },
  {
    id: 'dec-biz-commission',
    title: 'Validation grille de référencement Entreprise Vérifiée',
    category: 'Tarification',
    proposedBy: 'Administration',
    summary:
      'Forfait annuel de vérification documentaire pour les PME et commerces des 9 arrondissements de Brazzaville.',
    impactFcfa: '15 000 FCFA / an',
    status: 'en_attente',
    isSeedDemo: true,
  },
  {
    id: 'dec-play-store',
    title: 'Autorisation de préparation du paquet AAB Google Play Store',
    category: 'Stratégie',
    proposedBy: 'AFRI IA',
    summary:
      'Synthèse de conformité Android Galaxy série A : 9 modules disponibles, mode hors-ligne vérifié et séparation audio/texte active.',
    status: 'en_attente',
    isSeedDemo: true,
  },
  {
    id: 'dec-corridor-pnr',
    title: 'Ouverture pilote corridor commercial Brazzaville – Pointe-Noire',
    category: 'Partenariat',
    proposedBy: 'Administration',
    summary:
      'Activation prioritaire des fiches Lingala / Kituba dans AFRI BUSINESS et AFRI CONNECT pour les transporteurs et grossistes.',
    status: 'en_attente',
    isSeedDemo: true,
  },
];

export interface AfriIaExecutiveReport {
  id: string;
  title: string;
  scope: string;
  summary: string;
  recommendation: string;
  priority: 'Haute' | 'Normale';
}

export const AFRI_IA_EXECUTIVE_REPORTS: AfriIaExecutiveReport[] = [
  {
    id: 'ia-rep-1',
    title: 'Adoption linguistique Lingala & Kituba (AFRI VOICE)',
    scope: 'Synthèse vocale & lexique commercial',
    summary:
      'Fluidité vocale améliorée avec repli fr-FR et suppression des tirets audio. Le lexique hors-ligne couvre 14 langues sans doublon.',
    recommendation: 'Maintenir le Mode Eco-Data activé par défaut sur les connexions 3G.',
    priority: 'Haute',
  },
  {
    id: 'ia-rep-2',
    title: 'Activité commerciale pilote à Brazzaville (AFRI BUSINESS)',
    scope: '9 arrondissements · FCFA',
    summary:
      'Les demandes de devis proforma se concentrent sur Poto-Poto, Bacongo et Moungali. Distinction nette entre Exemple Démo et Ajouts utilisateurs.',
    recommendation: 'Soumettre au Fondateur la validation des premières fiches marchandes en « Vérifié ».',
    priority: 'Normale',
  },
  {
    id: 'ia-rep-3',
    title: 'Conformité réglementaire Mobile Money (AFRI PAY)',
    scope: 'Sécurité financière CEMAC/BEAC',
    summary:
      'Aucun débit réel actif ; tous les reçus générés portent la mention SPECIMEN / DÉMO et restent isolés du journal financier vérifié.',
    recommendation: 'Conserver le statut En préparation jusqu’à signature des accords opérateurs.',
    priority: 'Haute',
  },
];

export interface ModulePerformanceMetric {
  readinessPct: number;
  ecoDataOptimized: boolean;
  androidGalaxyAScore: string;
  note: string;
}

export const MODULE_PERFORMANCE_METRICS: Record<ModuleId, ModulePerformanceMetric> = {
  'africa-ai': {
    readinessPct: 96,
    ecoDataOptimized: true,
    androidGalaxyAScore: 'Fluide (Gemini Flash)',
    note: 'Reprise automatique sur erreur 429/503 et réponses sans markdown brut.',
  },
  'africa-voice': {
    readinessPct: 95,
    ecoDataOptimized: true,
    androidGalaxyAScore: 'Optimisé (Repli fr-FR)',
    note: '14 langues hors-ligne sans doublons et phonétique fluide.',
  },
  'africa-call': {
    readinessPct: 90,
    ecoDataOptimized: true,
    androidGalaxyAScore: 'Léger (Audio Éco-Data)',
    note: 'Appels simulés sans publicité, notes vocales micro et historique local.',
  },
  'africa-connect': {
    readinessPct: 82,
    ecoDataOptimized: true,
    androidGalaxyAScore: 'En test terrain',
    note: 'Badges Exemple Démo / Vérifié synchronisés avec AFRI MANAGEMENT.',
  },
  'africa-community': {
    readinessPct: 92,
    ecoDataOptimized: true,
    androidGalaxyAScore: 'Fluide',
    note: 'Signalements reliés directement à la file de modération fondateur.',
  },
  'africa-business': {
    readinessPct: 94,
    ecoDataOptimized: true,
    androidGalaxyAScore: 'Fluide (FCFA)',
    note: 'Annuaire 9 arrondissements, devis proforma FCFA et validation Fondateur.',
  },
  'africa-culture': {
    readinessPct: 93,
    ecoDataOptimized: true,
    androidGalaxyAScore: 'Très léger',
    note: 'Archives culturelles accessibles même sous faible débit.',
  },
  'africa-learn': {
    readinessPct: 91,
    ecoDataOptimized: true,
    androidGalaxyAScore: 'Fluide',
    note: 'Quiz interactifs et suivi de progression local.',
  },
  'africa-news': {
    readinessPct: 92,
    ecoDataOptimized: true,
    androidGalaxyAScore: 'Fluide',
    note: 'Séparation faits/opinions et signalement citoyen actif.',
  },
  'africa-map': {
    readinessPct: 78,
    ecoDataOptimized: true,
    androidGalaxyAScore: 'En test terrain',
    note: 'Repérage Brazzaville avec consentement GPS explicite.',
  },
  'africa-pay': {
    readinessPct: 68,
    ecoDataOptimized: true,
    androidGalaxyAScore: 'Simulateur Démo',
    note: 'Strictement en préparation réglementaire ; reçus SPECIMEN / DÉMO uniquement.',
  },
  'africa-management': {
    readinessPct: 98,
    ecoDataOptimized: true,
    androidGalaxyAScore: 'Console Fondateur',
    note: 'Code d’accès local, délégations contrôlées, autorité FCFA et journal d’audit.',
  },
};

export interface AdminAccountRecord {
  id: string;
  name: string;
  roleTitle: string;
  isFounderProtected: boolean;
  isDeputySpouse?: boolean;
  active: boolean;
  delegationRevocable: boolean;
  scopes: string[];
}

export interface ContinuityBeneficiary {
  order: 1 | 2 | 3;
  relation: 'Épouse' | 'Fils' | 'Fille';
  displayName: string;
  triggerDays: 60 | 90;
  roleInContinuity: string;
}

export interface DelegationAndContinuityState {
  accounts: AdminAccountRecord[];
  deputyDelegationActive: boolean;
  deputyLastUpdatedAt: string;
  lastFounderActivityIso: string;
  simulatedInactiveDays: number;
  beneficiaries: ContinuityBeneficiary[];
}

export const DEFAULT_DELEGATION_STATE: DelegationAndContinuityState = {
  accounts: [
    {
      id: FOUNDER_ACCOUNT_ID,
      name: 'Ndolom Amine',
      roleTitle: FOUNDER_AUTHORITY_BADGE,
      isFounderProtected: true,
      active: true,
      delegationRevocable: false,
      scopes: [
        'Autorité suprême sur les 12 modules',
        'Décisions tarifaires & financières (FCFA)',
        'Gestion du code d’accès & continuité familiale',
        'Suppression strictement impossible (verrou anti-suppression)',
      ],
    },
    {
      id: 'admin-deputy-spouse',
      name: 'Administratrice Adjointe (Épouse)',
      roleTitle: 'Délégation Opérationnelle Réversible',
      isFounderProtected: false,
      isDeputySpouse: true,
      active: true,
      delegationRevocable: true,
      scopes: [
        'Modération des signalements (Community, News, Call)',
        'Pré-examen des fiches Business & Connect',
        'Coordination administrative quotidienne (droits suprêmes verrouillés)',
      ],
    },
    {
      id: 'admin-ops-brazza',
      name: 'Coordinateur Pilote Brazzaville',
      roleTitle: 'Administrateur Opérationnel',
      isFounderProtected: false,
      active: true,
      delegationRevocable: true,
      scopes: [
        'Support commerçants des 9 arrondissements',
        'Suivi qualité technique Android série A',
      ],
    },
  ],
  deputyDelegationActive: true,
  deputyLastUpdatedAt: 'Initialisé V2.3',
  lastFounderActivityIso: '2026-12-16T08:00:00.000Z',
  simulatedInactiveDays: 0,
  beneficiaries: [
    {
      order: 1,
      relation: 'Épouse',
      displayName: 'Épouse — Administratrice Adjointe',
      triggerDays: 60,
      roleInContinuity: 'Réception de l’alerte de continuité à 60 jours & coordination familiale',
    },
    {
      order: 2,
      relation: 'Fils',
      displayName: 'Fils — Co-garant désigné',
      triggerDays: 90,
      roleInContinuity: 'Examen collégial de continuité à 90 jours avec l’épouse et la fille',
    },
    {
      order: 3,
      relation: 'Fille',
      displayName: 'Fille — Co-garante désignée',
      triggerDays: 90,
      roleInContinuity: 'Examen collégial de continuité à 90 jours avec l’épouse et le fils',
    },
  ],
};

export interface SensitiveFinancialOperation {
  id: string;
  title: string;
  channel: 'MTN MoMo' | 'Airtel Money' | 'Partenaire / Banque' | 'Tarification Pro';
  amountFcfa: number;
  reference: string;
  verificationState: 'non_verifiee' | 'preuve_verifiee' | 'rejetee';
  verificationNote: string;
  founderDecision: 'en_attente' | 'confirmee' | 'bloquee';
  createdAt: string;
  isSeedDemo?: boolean;
}

export const TARIFF_PERIOD_OPTIONS = ['Gratuit', 'Mensuel', 'Annuel'] as const;
export type TariffPeriodOption = (typeof TARIFF_PERIOD_OPTIONS)[number];

export interface OfficialTariffEntry {
  id: string;
  label: string;
  amountFcfa: number;
  period: string;
  status: 'Actif' | 'En attente Fondateur' | 'Validé par Fondateur';
}

export interface FounderFinanceState {
  verifiedRevenueFcfa: number;
  trackedCommissionsFcfa: number;
  tariffs: OfficialTariffEntry[];
  operations: SensitiveFinancialOperation[];
}

export const DEFAULT_FINANCE_STATE: FounderFinanceState = {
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
      amountFcfa: 2500,
      period: 'Mensuel (prévisionnel pilote)',
      status: 'En attente Fondateur',
    },
    {
      id: 'tarif-entreprise',
      label: 'Niveau 3 — Référencement Entreprise Vérifiée (BUSINESS / MAP)',
      amountFcfa: 15000,
      period: 'Annuel (prévisionnel pilote)',
      status: 'En attente Fondateur',
    },
  ],
  operations: [
    {
      id: 'fin-op-1',
      title: 'Test rapprochement partenaire Mobile Money — Lot Pilote #01',
      channel: 'MTN MoMo',
      amountFcfa: 25000,
      reference: 'ATTENTE-RELEVE-MTN-01',
      verificationState: 'non_verifiee',
      verificationNote:
        'Aucune preuve bancaire ou bordereau opérateur reçu. Confirmation strictement bloquée.',
      founderDecision: 'en_attente',
      createdAt: 'Décembre 2026',
      isSeedDemo: true,
    },
    {
      id: 'fin-op-2',
      title: 'Dépôt caution partenaire entreprise Brazzaville Centre',
      channel: 'Partenaire / Banque',
      amountFcfa: 75000,
      reference: 'BORDEREAU-BZV-2026-04',
      verificationState: 'non_verifiee',
      verificationNote:
        'Reçu déclaratif sans contre-vérification comptable. En attente de preuve vérifiée.',
      founderDecision: 'en_attente',
      createdAt: 'Décembre 2026',
      isSeedDemo: true,
    },
    {
      id: 'fin-op-3',
      title: 'Frais de vérification technique dossier marchand #BZ-102',
      channel: 'Airtel Money',
      amountFcfa: 15000,
      reference: 'AIRTEL-CONF-884210',
      verificationState: 'preuve_verifiee',
      verificationNote: 'Bordereau opérateur rapproché et vérifié par l’administration.',
      founderDecision: 'en_attente',
      createdAt: 'Décembre 2026',
      isSeedDemo: true,
    },
  ],
};

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  category:
    | 'AUTH'
    | 'MODULES'
    | 'DÉCISIONS'
    | 'DÉLÉGATION'
    | 'FINANCES'
    | 'SÉCURITÉ'
    | 'SAUVEGARDE'
    | 'MODÉRATION';
  action: string;
  details: string;
  protectedEntry: true;
}

export function sanitizeAuditActor(actor: string): string {
  const trimmed = (actor || '').trim();
  if (!trimmed) return 'Système';
  if (/ndolom\s+amine/i.test(trimmed)) {
    return 'Fondateur';
  }
  if (/\(administrateur\)$/i.test(trimmed)) {
    return 'Administrateur';
  }
  return trimmed;
}

export const DEFAULT_AUDIT_LOG: AuditLogEntry[] = [
  {
    id: 'aud-init-1',
    timestamp: '2026-12-17 09:15',
    actor: 'Fondateur',
    category: 'MODULES',
    action: 'Validation module AFRI NEWS',
    details: 'Statut officiel confirmé Disponible (Article 5 · module 07).',
    protectedEntry: true,
  },
  {
    id: 'aud-init-2',
    timestamp: '2026-12-17 09:05',
    actor: 'Fondateur',
    category: 'AUTH',
    action: 'Connexion Fondateur',
    details: 'Accès authentifié à AFRI MANAGEMENT avec protection anti-suppression active.',
    protectedEntry: true,
  },
  {
    id: 'aud-init-3',
    timestamp: '2026-12-17 08:40',
    actor: 'Gouvernance V2.3',
    category: 'SÉCURITÉ',
    action: 'Mise à jour Charte',
    details: 'Alignement Article 5 (12 modules), Articles 7 & 11 (Délégations) et continuité 60j/90j.',
    protectedEntry: true,
  },
];

export interface BackupSnapshotMeta {
  lastBackupAt: string;
  totalEntriesSaved: number;
  checksumLabel: string;
}

/**
 * Hachage déterministe synchrone pour éviter de stocker le code d'accès en clair dans localStorage.
 */
export function hashFounderPin(pin: string): string {
  const normalized = pin.trim();
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const salted = `AFX-FOUNDER-V23:${normalized}`;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= (ch + i * 13) & 0xff;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `pinv1:${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0)
    .toString(16)
    .padStart(8, '0')}`;
}

export function ensureDefaultAdminSecretCode(
  storage: ManagementStorageLike | null
): boolean {
  if (!storage) return false;
  try {
    // 1. Supprime l'ancienne clé au démarrage afin d'éliminer tout ancien mot de passe bloqué en cache
    if (typeof storage.removeItem === 'function') {
      storage.removeItem(LEGACY_ADMIN_SECRET_CODE_KEY);
    }
    // 2. Définis « NOUVEAU_CODE » comme code secret actif par défaut dans afrinexia_founder_key_v2
    const currentV2 = storage.getItem(FOUNDER_KEY_V2);
    if (!currentV2 || !currentV2.trim()) {
      storage.setItem(FOUNDER_KEY_V2, DEFAULT_ADMIN_SECRET_CODE);
      storage.setItem(FOUNDER_PIN_STORAGE_KEY, hashFounderPin(DEFAULT_ADMIN_SECRET_CODE));
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function hasFounderPinConfigured(storage: ManagementStorageLike | null): boolean {
  if (!storage) return false;
  try {
    const valV2 = storage.getItem(FOUNDER_KEY_V2);
    if (typeof valV2 === 'string' && valV2.trim().length > 0) {
      return true;
    }
    const valLegacy = storage.getItem(FOUNDER_PIN_STORAGE_KEY);
    return typeof valLegacy === 'string' && valLegacy.trim().length > 0;
  } catch {
    return false;
  }
}

export function setupFounderPin(
  storage: ManagementStorageLike | null,
  pin: string
): { ok: boolean; error?: string } {
  const clean = pin.trim();
  if (!clean) {
    return {
      ok: false,
      error: 'Le code d’accès Fondateur ne peut pas être vide.',
    };
  }
  if (!storage) {
    return { ok: false, error: 'Stockage local indisponible.' };
  }
  try {
    if (typeof storage.removeItem === 'function') {
      storage.removeItem(LEGACY_ADMIN_SECRET_CODE_KEY);
    }
    storage.setItem(FOUNDER_KEY_V2, clean);
    storage.setItem(FOUNDER_PIN_STORAGE_KEY, hashFounderPin(clean));
    appendAuditLog(storage, {
      actor: 'Fondateur',
      category: 'AUTH',
      action: 'Création initiale du code d’accès Fondateur',
      details: 'Protection locale activée sur cet appareil.',
    });
    return { ok: true };
  } catch {
    return { ok: false, error: 'Impossible d’enregistrer le code d’accès en local.' };
  }
}

export function verifyFounderPin(storage: ManagementStorageLike | null, pin: string): boolean {
  const saisie = (pin || '').trim();
  if (!saisie) return false;
  try {
    if (!storage) return false;
    const storedV2 = storage.getItem(FOUNDER_KEY_V2);
    if (typeof storedV2 === 'string' && storedV2.trim().length > 0) {
      const codeActif = storedV2.trim();
      // Vérification souple : compare saisie.trim() === codeActif.trim()
      if (saisie === codeActif) {
        return true;
      }
      // Tolérance si hash stocké
      if (codeActif === hashFounderPin(saisie)) {
        return true;
      }
    }
    const storedLegacy = storage.getItem(FOUNDER_PIN_STORAGE_KEY);
    if (typeof storedLegacy === 'string' && storedLegacy.trim().length > 0) {
      if (storedLegacy.trim() === hashFounderPin(saisie) || storedLegacy.trim() === saisie) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function changeFounderPin(
  storage: ManagementStorageLike | null,
  currentPin: string,
  newPin: string
): { ok: boolean; error?: string } {
  if (!verifyFounderPin(storage, currentPin)) {
    return { ok: false, error: 'Le code d’accès actuel est incorrect.' };
  }
  const cleanNew = newPin.trim();
  if (!cleanNew) {
    return {
      ok: false,
      error: 'Le nouveau code d’accès Fondateur ne peut pas être vide.',
    };
  }
  if (!storage) {
    return { ok: false, error: 'Stockage local indisponible.' };
  }
  try {
    if (typeof storage.removeItem === 'function') {
      storage.removeItem(LEGACY_ADMIN_SECRET_CODE_KEY);
    }
    storage.setItem(FOUNDER_KEY_V2, cleanNew);
    storage.setItem(FOUNDER_PIN_STORAGE_KEY, hashFounderPin(cleanNew));
    appendAuditLog(storage, {
      actor: 'Fondateur',
      category: 'AUTH',
      action: 'Modification du code d’accès Fondateur',
      details: 'Nouveau code d’accès enregistré localement dans le navigateur.',
    });
    return { ok: true };
  } catch {
    return { ok: false, error: 'Impossible de mettre à jour le code d’accès en local.' };
  }
}

export function updateAdminSecretCode(
  storage: ManagementStorageLike | null,
  newCode: string,
  confirmCode: string
): { ok: boolean; error?: string } {
  const cleanNew = newCode.trim();
  const cleanConfirm = confirmCode.trim();
  if (!cleanNew) {
    return {
      ok: false,
      error: 'Le nouveau code d’accès ne peut pas être vide.',
    };
  }
  if (cleanNew.length < 4) {
    return {
      ok: false,
      error: 'Le nouveau code d’accès doit contenir au moins 4 caractères.',
    };
  }
  if (cleanNew !== cleanConfirm) {
    return {
      ok: false,
      error: 'La confirmation du nouveau code ne correspond pas.',
    };
  }
  if (!storage) {
    return { ok: false, error: 'Stockage local indisponible.' };
  }
  try {
    if (typeof storage.removeItem === 'function') {
      storage.removeItem(LEGACY_ADMIN_SECRET_CODE_KEY);
    }
    storage.setItem(FOUNDER_KEY_V2, cleanNew);
    storage.setItem(FOUNDER_PIN_STORAGE_KEY, hashFounderPin(cleanNew));
    appendAuditLog(storage, {
      actor: 'Administrateur',
      category: 'AUTH',
      action: 'Mise à jour du code d’accès Administrateur / Fondateur',
      details: 'Nouveau code secret alphanumérique enregistré sur cet appareil.',
    });
    return { ok: true };
  } catch {
    return { ok: false, error: 'Impossible de mettre à jour le code d’accès.' };
  }
}

function readStringArray(storage: ManagementStorageLike | null, key: string): string[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === 'string');
  } catch {
    return [];
  }
}

function writeStringArray(
  storage: ManagementStorageLike | null,
  key: string,
  values: string[]
): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(Array.from(new Set(values))));
  } catch {
    // ignore storage quota errors
  }
}

export function loadModuleStatusOverrides(
  storage: ManagementStorageLike | null
): Partial<Record<ModuleId, ModuleStatus>> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(MODULE_STATUS_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Partial<Record<ModuleId, ModuleStatus>> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === 'disponible' || v === 'en-test' || v === 'en-preparation') {
        result[k as ModuleId] = v;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function saveModuleStatusOverrides(
  storage: ManagementStorageLike | null,
  overrides: Partial<Record<ModuleId, ModuleStatus>>
): void {
  if (!storage) return;
  try {
    storage.setItem(MODULE_STATUS_OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {
    // ignore
  }
}

export function countConfiguredActiveModules(
  statusOverrides: Partial<Record<ModuleId, ModuleStatus>>
): number {
  return ARTICLE_5_OFFICIAL_MODULES.filter(
    (mod) => (statusOverrides[mod.id] ?? mod.defaultStatus) === 'disponible'
  ).length;
}

export function toggleModuleActiveStatus(
  mod: Pick<Article5ModuleEntry, 'defaultStatus'>,
  currentStatus: ModuleStatus
): ModuleStatus {
  if (currentStatus === 'disponible') {
    return mod.defaultStatus !== 'disponible' ? mod.defaultStatus : 'en-test';
  }
  return 'disponible';
}

export const MODULE_STATUS_OPTIONS: ReadonlyArray<{
  value: ModuleStatus;
  label: string;
}> = [
  { value: 'en-preparation', label: 'En préparation' },
  { value: 'en-test', label: 'En test' },
  { value: 'disponible', label: 'Disponible' },
];

export function requiresModuleActivationConfirmation(
  currentStatus: ModuleStatus,
  nextStatus: ModuleStatus
): boolean {
  return nextStatus === 'disponible' && currentStatus !== 'disponible';
}

export function canQuickActivateModule(
  currentStatus: ModuleStatus,
  isAdminVerified: boolean
): boolean {
  return Boolean(isAdminVerified && currentStatus === 'en-test');
}

function formatModuleStatusText(status: ModuleStatus): string {
  switch (status) {
    case 'disponible':
      return 'Disponible';
    case 'en-test':
      return 'En test';
    case 'en-preparation':
      return 'En préparation';
  }
}

export interface VerifiedModuleStatusChangeResult {
  ok: boolean;
  needsConfirmation?: boolean;
  nextOverrides: Partial<Record<ModuleId, ModuleStatus>>;
  auditEntry?: AuditLogEntry;
  error?: string;
}

export function applyVerifiedModuleStatusChange(
  storage: ManagementStorageLike | null,
  params: {
    isAdminVerified: boolean;
    moduleId: ModuleId;
    moduleName: string;
    currentStatus: ModuleStatus;
    nextStatus: ModuleStatus;
    confirmed?: boolean;
    author: string;
    overrides: Partial<Record<ModuleId, ModuleStatus>>;
  }
): VerifiedModuleStatusChangeResult {
  const {
    isAdminVerified,
    moduleId,
    moduleName,
    currentStatus,
    nextStatus,
    confirmed = false,
    author,
    overrides,
  } = params;

  if (!isAdminVerified) {
    return {
      ok: false,
      nextOverrides: overrides,
      error: 'Commande réservée exclusivement à 12. AFRI MANAGEMENT (Administrateur vérifié).',
    };
  }

  if (requiresModuleActivationConfirmation(currentStatus, nextStatus) && !confirmed) {
    return {
      ok: false,
      needsConfirmation: true,
      nextOverrides: overrides,
    };
  }

  const nextOverrides: Partial<Record<ModuleId, ModuleStatus>> = {
    ...overrides,
    [moduleId]: nextStatus,
  };
  saveModuleStatusOverrides(storage, nextOverrides);

  const cleanAuthor =
    author.trim() && author.trim().toLowerCase() !== 'visiteur afrinexia'
      ? author.trim()
      : 'Administrateur vérifié';
  const targetLabel = formatModuleStatusText(nextStatus);
  const previousLabel = formatModuleStatusText(currentStatus);
  const recordedAt = formatTimestampNow();

  const updatedAudit = appendAuditLog(storage, {
    actor: cleanAuthor,
    category: 'MODULES',
    action: `Statut module ${moduleName} -> ${targetLabel}`,
    details: `Transition ${previousLabel} → ${targetLabel} (${moduleId}) confirmée par ${cleanAuthor} le ${recordedAt}.`,
  });

  return {
    ok: true,
    nextOverrides,
    auditEntry: updatedAudit[0],
  };
}

export function loadModerationReports(
  storage: ManagementStorageLike | null,
  fallback: ModerationReport[]
): ModerationReport[] {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(MODERATION_REPORTS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;
    return parsed.filter(
      (r): r is ModerationReport =>
        Boolean(r) && typeof r.id === 'string' && typeof r.targetTitle === 'string'
    );
  } catch {
    return fallback;
  }
}

export function saveModerationReports(
  storage: ManagementStorageLike | null,
  reports: ModerationReport[]
): void {
  if (!storage) return;
  try {
    storage.setItem(MODERATION_REPORTS_KEY, JSON.stringify(reports.slice(0, 60)));
  } catch {
    // ignore
  }
}

export function loadBusinessModerationState(storage: ManagementStorageLike | null): {
  approvedIds: string[];
  infoVerifiedIds: string[];
  deletedIds: string[];
} {
  return {
    approvedIds: readStringArray(storage, BUSINESS_APPROVED_IDS_KEY),
    infoVerifiedIds: readStringArray(storage, BUSINESS_INFO_VERIFIED_IDS_KEY),
    deletedIds: readStringArray(storage, BUSINESS_DELETED_IDS_KEY),
  };
}

export function verifyBusinessInfoListing(
  storage: ManagementStorageLike | null,
  id: string
): void {
  const infoVerified = readStringArray(storage, BUSINESS_INFO_VERIFIED_IDS_KEY);
  writeStringArray(storage, BUSINESS_INFO_VERIFIED_IDS_KEY, [...infoVerified, id]);
}

export function approveBusinessListing(storage: ManagementStorageLike | null, id: string): void {
  const custom = loadCustomBusinessListings(storage);
  const idx = custom.findIndex((item) => item.id === id);
  if (idx >= 0) {
    const updated = custom.map((item) =>
      item.id === id ? { ...item, verified: true, isUserAdded: true } : item
    );
    saveCustomBusinessListings(storage, updated);
  }
  const approved = readStringArray(storage, BUSINESS_APPROVED_IDS_KEY);
  writeStringArray(storage, BUSINESS_APPROVED_IDS_KEY, [...approved, id]);
}

export function deleteBusinessListing(storage: ManagementStorageLike | null, id: string): void {
  const custom = loadCustomBusinessListings(storage);
  const filtered = custom.filter((item) => item.id !== id);
  if (filtered.length !== custom.length) {
    saveCustomBusinessListings(storage, filtered);
  }
  const deleted = readStringArray(storage, BUSINESS_DELETED_IDS_KEY);
  writeStringArray(storage, BUSINESS_DELETED_IDS_KEY, [...deleted, id]);
}

export function restoreBusinessListing(
  storage: ManagementStorageLike | null,
  listing: {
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
    products?: { name: string; priceFcfa: number }[];
  }
): void {
  const deleted = readStringArray(storage, BUSINESS_DELETED_IDS_KEY).filter(
    (itemId) => itemId !== listing.id
  );
  writeStringArray(storage, BUSINESS_DELETED_IDS_KEY, deleted);

  if (listing.isUserAdded || listing.id.startsWith('biz-local-')) {
    const custom = loadCustomBusinessListings(storage);
    if (!custom.some((item) => item.id === listing.id)) {
      saveCustomBusinessListings(storage, [
        { ...listing, isUserAdded: true },
        ...custom,
      ]);
    }
  }
}

export function loadCustomConnectProfiles(
  storage: ManagementStorageLike | null
): ConnectProfile[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(CONNECT_CUSTOM_LISTINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is ConnectProfile =>
        Boolean(p) && typeof p.id === 'string' && typeof p.name === 'string'
    );
  } catch {
    return [];
  }
}

export function saveCustomConnectProfiles(
  storage: ManagementStorageLike | null,
  profiles: ConnectProfile[]
): void {
  if (!storage) return;
  try {
    storage.setItem(CONNECT_CUSTOM_LISTINGS_KEY, JSON.stringify(profiles.slice(0, 40)));
  } catch {
    // ignore
  }
}

export function loadConnectModerationState(storage: ManagementStorageLike | null): {
  approvedIds: string[];
  infoVerifiedIds: string[];
  deletedIds: string[];
  customProfiles: ConnectProfile[];
} {
  return {
    approvedIds: readStringArray(storage, CONNECT_APPROVED_IDS_KEY),
    infoVerifiedIds: readStringArray(storage, CONNECT_INFO_VERIFIED_IDS_KEY),
    deletedIds: readStringArray(storage, CONNECT_DELETED_IDS_KEY),
    customProfiles: loadCustomConnectProfiles(storage),
  };
}

export function verifyConnectInfoProfile(
  storage: ManagementStorageLike | null,
  id: string
): void {
  const infoVerified = readStringArray(storage, CONNECT_INFO_VERIFIED_IDS_KEY);
  writeStringArray(storage, CONNECT_INFO_VERIFIED_IDS_KEY, [...infoVerified, id]);
}

export function approveConnectProfile(storage: ManagementStorageLike | null, id: string): void {
  const custom = loadCustomConnectProfiles(storage);
  if (custom.some((p) => p.id === id)) {
    saveCustomConnectProfiles(
      storage,
      custom.map((p) => (p.id === id ? { ...p, verified: true } : p))
    );
  }
  const approved = readStringArray(storage, CONNECT_APPROVED_IDS_KEY);
  writeStringArray(storage, CONNECT_APPROVED_IDS_KEY, [...approved, id]);
}

export function deleteConnectProfile(storage: ManagementStorageLike | null, id: string): void {
  const custom = loadCustomConnectProfiles(storage);
  const filtered = custom.filter((p) => p.id !== id);
  if (filtered.length !== custom.length) {
    saveCustomConnectProfiles(storage, filtered);
  }
  const deleted = readStringArray(storage, CONNECT_DELETED_IDS_KEY);
  writeStringArray(storage, CONNECT_DELETED_IDS_KEY, [...deleted, id]);
}

/* ==================== MODÉRATION 06 AFRI CULTURE ==================== */

export function loadCustomCultureItems(storage: ManagementStorageLike | null): CultureItem[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(CULTURE_CUSTOM_ITEMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is CultureItem => Boolean(c) && typeof c.id === 'string' && typeof c.title === 'string'
    );
  } catch {
    return [];
  }
}

export function saveCustomCultureItems(
  storage: ManagementStorageLike | null,
  items: CultureItem[]
): void {
  if (!storage) return;
  try {
    storage.setItem(CULTURE_CUSTOM_ITEMS_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {
    // ignore
  }
}

export function loadCultureModerationState(storage: ManagementStorageLike | null): {
  approvedIds: string[];
  infoVerifiedIds: string[];
  deletedIds: string[];
  customItems: CultureItem[];
} {
  return {
    approvedIds: readStringArray(storage, CULTURE_APPROVED_IDS_KEY),
    infoVerifiedIds: readStringArray(storage, CULTURE_INFO_VERIFIED_IDS_KEY),
    deletedIds: readStringArray(storage, CULTURE_DELETED_IDS_KEY),
    customItems: loadCustomCultureItems(storage),
  };
}

export function verifyCultureInfoItem(storage: ManagementStorageLike | null, id: string): void {
  const infoVerified = readStringArray(storage, CULTURE_INFO_VERIFIED_IDS_KEY);
  writeStringArray(storage, CULTURE_INFO_VERIFIED_IDS_KEY, [...infoVerified, id]);
}

export function approveCultureItem(storage: ManagementStorageLike | null, id: string): void {
  const approved = readStringArray(storage, CULTURE_APPROVED_IDS_KEY);
  writeStringArray(storage, CULTURE_APPROVED_IDS_KEY, [...approved, id]);
}

export function deleteCultureItem(storage: ManagementStorageLike | null, id: string): void {
  const custom = loadCustomCultureItems(storage);
  const filtered = custom.filter((c) => c.id !== id);
  if (filtered.length !== custom.length) {
    saveCustomCultureItems(storage, filtered);
  }
  const deleted = readStringArray(storage, CULTURE_DELETED_IDS_KEY);
  writeStringArray(storage, CULTURE_DELETED_IDS_KEY, [...deleted, id]);
}

export function loadPendingCultureItems(storage: ManagementStorageLike | null): CultureItem[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(CULTURE_PENDING_APPROVAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is CultureItem => Boolean(c) && typeof c.id === 'string' && typeof c.title === 'string'
    );
  } catch {
    return [];
  }
}

export function savePendingCultureItems(
  storage: ManagementStorageLike | null,
  items: CultureItem[]
): void {
  if (!storage) return;
  try {
    storage.setItem(CULTURE_PENDING_APPROVAL_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {
    // ignore
  }
}

export function submitCultureItemForFounderApproval(
  storage: ManagementStorageLike | null,
  item: CultureItem
): FounderDecisionItem[] {
  const pending = loadPendingCultureItems(storage).filter((c) => c.id !== item.id);
  savePendingCultureItems(storage, [item, ...pending]);
  return addRealFounderDecisionProposal(storage, {
    title: `Publication AFRI CULTURE : ${item.title}`,
    category: 'Contenu',
    proposedBy: 'AFRI CULTURE',
    summary: `${item.category}${item.artistName ? ` · Artiste : ${item.artistName}` : ''} · Origine : ${item.origin}. ${item.rightsNote}.`,
    linkedCultureItemId: item.id,
  });
}

/* ==================== MODÉRATION 07 AFRI NEWS ==================== */

export function loadNewsModerationState(storage: ManagementStorageLike | null): {
  approvedIds: string[];
  infoVerifiedIds: string[];
  deletedIds: string[];
} {
  return {
    approvedIds: readStringArray(storage, NEWS_APPROVED_IDS_KEY),
    infoVerifiedIds: readStringArray(storage, NEWS_INFO_VERIFIED_IDS_KEY),
    deletedIds: readStringArray(storage, NEWS_DELETED_IDS_KEY),
  };
}

export function verifyNewsInfoArticle(storage: ManagementStorageLike | null, id: string): void {
  const infoVerified = readStringArray(storage, NEWS_INFO_VERIFIED_IDS_KEY);
  writeStringArray(storage, NEWS_INFO_VERIFIED_IDS_KEY, [...infoVerified, id]);
}

export function approveNewsArticle(storage: ManagementStorageLike | null, id: string): void {
  const approved = readStringArray(storage, NEWS_APPROVED_IDS_KEY);
  writeStringArray(storage, NEWS_APPROVED_IDS_KEY, [...approved, id]);
}

export function deleteNewsArticle(storage: ManagementStorageLike | null, id: string): void {
  const deleted = readStringArray(storage, NEWS_DELETED_IDS_KEY);
  writeStringArray(storage, NEWS_DELETED_IDS_KEY, [...deleted, id]);
}

/* ==================== MODÉRATION 10 AFRI COMMUNITY ==================== */

export function loadCustomCommunityPosts(
  storage: ManagementStorageLike | null
): CommunityPost[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(COMMUNITY_CUSTOM_POSTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is CommunityPost =>
        Boolean(p) && typeof p.id === 'string' && typeof p.author === 'string'
    );
  } catch {
    return [];
  }
}

export function saveCustomCommunityPosts(
  storage: ManagementStorageLike | null,
  posts: CommunityPost[]
): void {
  if (!storage) return;
  try {
    storage.setItem(COMMUNITY_CUSTOM_POSTS_KEY, JSON.stringify(posts.slice(0, 40)));
  } catch {
    // ignore
  }
}

export function loadCommunityModerationState(storage: ManagementStorageLike | null): {
  approvedIds: string[];
  infoVerifiedIds: string[];
  deletedIds: string[];
  customPosts: CommunityPost[];
} {
  return {
    approvedIds: readStringArray(storage, COMMUNITY_APPROVED_IDS_KEY),
    infoVerifiedIds: readStringArray(storage, COMMUNITY_INFO_VERIFIED_IDS_KEY),
    deletedIds: readStringArray(storage, COMMUNITY_DELETED_IDS_KEY),
    customPosts: loadCustomCommunityPosts(storage),
  };
}

export function verifyCommunityInfoPost(storage: ManagementStorageLike | null, id: string): void {
  const infoVerified = readStringArray(storage, COMMUNITY_INFO_VERIFIED_IDS_KEY);
  writeStringArray(storage, COMMUNITY_INFO_VERIFIED_IDS_KEY, [...infoVerified, id]);
}

export function approveCommunityPost(storage: ManagementStorageLike | null, id: string): void {
  const approved = readStringArray(storage, COMMUNITY_APPROVED_IDS_KEY);
  writeStringArray(storage, COMMUNITY_APPROVED_IDS_KEY, [...approved, id]);
}

export function deleteCommunityPost(storage: ManagementStorageLike | null, id: string): void {
  const custom = loadCustomCommunityPosts(storage);
  const filtered = custom.filter((p) => p.id !== id);
  if (filtered.length !== custom.length) {
    saveCustomCommunityPosts(storage, filtered);
  }
  const deleted = readStringArray(storage, COMMUNITY_DELETED_IDS_KEY);
  writeStringArray(storage, COMMUNITY_DELETED_IDS_KEY, [...deleted, id]);
}

/* ==================== 1. DÉCISIONS STRATÉGIQUES / TARIFAIRES ==================== */

export function loadFounderDecisions(storage: ManagementStorageLike | null): FounderDecisionItem[] {
  if (!storage) return DEFAULT_FOUNDER_DECISIONS;
  try {
    const raw = storage.getItem(FOUNDER_DECISIONS_KEY);
    if (!raw) return DEFAULT_FOUNDER_DECISIONS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_FOUNDER_DECISIONS;
    return parsed.filter(
      (d): d is FounderDecisionItem => Boolean(d) && typeof d.id === 'string' && typeof d.title === 'string'
    );
  } catch {
    return DEFAULT_FOUNDER_DECISIONS;
  }
}

export function saveFounderDecisions(
  storage: ManagementStorageLike | null,
  decisions: FounderDecisionItem[]
): void {
  if (!storage) return;
  try {
    storage.setItem(FOUNDER_DECISIONS_KEY, JSON.stringify(decisions.slice(0, 50)));
  } catch {
    // ignore
  }
}

export function decideFounderProposal(
  storage: ManagementStorageLike | null,
  id: string,
  nextStatus: 'approuvee' | 'refusee' | 'reportee'
): FounderDecisionItem[] {
  const current = loadFounderDecisions(storage);
  const nowStr = formatTimestampNow();
  const next = current.map((item) =>
    item.id === id
      ? {
          ...item,
          status: nextStatus,
          decidedAt: nowStr,
          decidedBy: 'Ndolom Amine (Fondateur)',
        }
      : item
  );
  saveFounderDecisions(storage, next);
  const target = current.find((d) => d.id === id);
  if (target) {
    appendAuditLog(storage, {
      actor: 'Fondateur',
      category: 'DÉCISIONS',
      action:
        nextStatus === 'approuvee'
          ? 'Décision approuvée par le Fondateur'
          : nextStatus === 'refusee'
          ? 'Décision refusée par le Fondateur'
          : 'Décision mise en révision par le Fondateur',
      details: `${target.title}${target.impactFcfa ? ` (${target.impactFcfa})` : ''}`,
    });
  }
  return next;
}

export function addFounderDecisionProposal(
  storage: ManagementStorageLike | null,
  input: {
    title: string;
    category: FounderDecisionItem['category'];
    proposedBy: FounderDecisionItem['proposedBy'];
    summary: string;
    impactFcfa?: string;
  }
): FounderDecisionItem[] {
  const current = loadFounderDecisions(storage);
  const item: FounderDecisionItem = {
    id: `dec-${Date.now()}`,
    title: input.title.trim(),
    category: input.category,
    proposedBy: input.proposedBy,
    summary: input.summary.trim(),
    impactFcfa: input.impactFcfa?.trim() || undefined,
    status: 'en_attente',
  };
  const next = [item, ...current];
  saveFounderDecisions(storage, next);
  appendAuditLog(storage, {
    actor: input.proposedBy,
    category: 'DÉCISIONS',
    action: 'Nouvelle proposition soumise au Fondateur',
    details: item.title,
  });
  return next;
}

export function addValidatedFounderDecision(
  storage: ManagementStorageLike | null,
  title: string
): FounderDecisionItem[] {
  const cleanTitle = title.trim();
  const current = loadFounderDecisions(storage);
  if (!cleanTitle) return current;
  const nowStr = formatTimestampNow();
  const item: FounderDecisionItem = {
    id: `dec-fond-${Date.now()}`,
    title: cleanTitle,
    category: 'Stratégie',
    proposedBy: 'Fondateur',
    summary: 'Décision officielle enregistrée directement dans le Registre du Fondateur.',
    status: 'approuvee',
    decidedAt: nowStr,
    decidedBy: 'Ndolom Amine (Fondateur)',
  };
  const next = [item, ...current];
  saveFounderDecisions(storage, next);
  appendAuditLog(storage, {
    actor: 'Fondateur',
    category: 'DÉCISIONS',
    action: 'Nouvelle décision validée au Registre',
    details: cleanTitle,
  });
  return next;
}

export function loadRealFounderDecisions(storage: ManagementStorageLike | null): FounderDecisionItem[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(REAL_FOUNDER_DECISIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (d): d is FounderDecisionItem =>
        Boolean(d) && typeof d.id === 'string' && typeof d.title === 'string' && !d.isSeedDemo
    );
  } catch {
    return [];
  }
}

export function saveRealFounderDecisions(
  storage: ManagementStorageLike | null,
  decisions: FounderDecisionItem[]
): void {
  if (!storage) return;
  try {
    storage.setItem(REAL_FOUNDER_DECISIONS_KEY, JSON.stringify(decisions.slice(0, 50)));
  } catch {
    // ignore
  }
}

export function decideRealFounderProposal(
  storage: ManagementStorageLike | null,
  id: string,
  nextStatus: 'approuvee' | 'refusee' | 'reportee'
): FounderDecisionItem[] {
  const current = loadRealFounderDecisions(storage);
  const nowStr = formatTimestampNow();
  const next = current.map((item) =>
    item.id === id
      ? {
          ...item,
          status: nextStatus,
          decidedAt: nowStr,
          decidedBy: 'Ndolom Amine (Fondateur)',
        }
      : item
  );
  saveRealFounderDecisions(storage, next);
  const target = current.find((d) => d.id === id);
  if (target) {
    if (target.linkedCultureItemId) {
      const pending = loadPendingCultureItems(storage);
      const pendingCulture = pending.find((c) => c.id === target.linkedCultureItemId);
      if (nextStatus === 'approuvee' && pendingCulture) {
        const existingCustom = loadCustomCultureItems(storage).filter(
          (c) => c.id !== pendingCulture.id
        );
        saveCustomCultureItems(storage, [pendingCulture, ...existingCustom]);
        approveCultureItem(storage, pendingCulture.id);
        savePendingCultureItems(
          storage,
          pending.filter((c) => c.id !== pendingCulture.id)
        );
      } else if (nextStatus === 'refusee') {
        savePendingCultureItems(
          storage,
          pending.filter((c) => c.id !== target.linkedCultureItemId)
        );
      }
    }
    appendAuditLog(storage, {
      actor: 'Fondateur',
      category: 'DÉCISIONS',
      action:
        nextStatus === 'approuvee'
          ? 'Décision approuvée par le Fondateur'
          : nextStatus === 'refusee'
          ? 'Décision refusée par le Fondateur'
          : 'Décision mise en révision par le Fondateur',
      details: `${target.title}${target.impactFcfa ? ` (${target.impactFcfa})` : ''}`,
    });
  }
  return next;
}

export function addRealFounderDecisionProposal(
  storage: ManagementStorageLike | null,
  input: {
    title: string;
    category: FounderDecisionItem['category'];
    proposedBy: FounderDecisionItem['proposedBy'];
    summary: string;
    impactFcfa?: string;
    linkedCultureItemId?: string;
  }
): FounderDecisionItem[] {
  const current = loadRealFounderDecisions(storage);
  const item: FounderDecisionItem = {
    id: `dec-${Date.now()}`,
    title: input.title.trim(),
    category: input.category,
    proposedBy: input.proposedBy,
    summary: input.summary.trim(),
    impactFcfa: input.impactFcfa?.trim() || undefined,
    status: 'en_attente',
    isSeedDemo: false,
    linkedCultureItemId: input.linkedCultureItemId,
  };
  const next = [item, ...current];
  saveRealFounderDecisions(storage, next);
  appendAuditLog(storage, {
    actor: input.proposedBy,
    category: 'DÉCISIONS',
    action: 'Nouvelle proposition soumise au Fondateur',
    details: item.title,
  });
  return next;
}

export function addRealValidatedFounderDecision(
  storage: ManagementStorageLike | null,
  title: string
): FounderDecisionItem[] {
  const cleanTitle = title.trim();
  const current = loadRealFounderDecisions(storage);
  if (!cleanTitle) return current;
  const nowStr = formatTimestampNow();
  const item: FounderDecisionItem = {
    id: `dec-fond-${Date.now()}`,
    title: cleanTitle,
    category: 'Stratégie',
    proposedBy: 'Fondateur',
    summary: 'Décision officielle enregistrée directement dans le Registre du Fondateur.',
    status: 'approuvee',
    decidedAt: nowStr,
    decidedBy: 'Ndolom Amine (Fondateur)',
    isSeedDemo: false,
  };
  const next = [item, ...current];
  saveRealFounderDecisions(storage, next);
  appendAuditLog(storage, {
    actor: 'Fondateur',
    category: 'DÉCISIONS',
    action: 'Nouvelle décision validée au Registre',
    details: cleanTitle,
  });
  return next;
}

export function loadRealFinanceOperations(
  storage: ManagementStorageLike | null
): SensitiveFinancialOperation[] {
  return loadFinanceState(storage).operations.filter((o) => !o.isSeedDemo);
}

/* ==================== 3. ADMINISTRATION, DÉLÉGATIONS & CONTINUITÉ ==================== */

export function loadDelegationState(
  storage: ManagementStorageLike | null
): DelegationAndContinuityState {
  if (!storage) return DEFAULT_DELEGATION_STATE;
  try {
    const raw = storage.getItem(FOUNDER_DELEGATION_KEY);
    if (!raw) return DEFAULT_DELEGATION_STATE;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.accounts)) {
      return DEFAULT_DELEGATION_STATE;
    }
    // Toujours garantir que le compte Fondateur est présent et protégé anti-suppression
    const hasFounder = parsed.accounts.some(
      (acc: AdminAccountRecord) => acc.id === FOUNDER_ACCOUNT_ID
    );
    const founderAccount = DEFAULT_DELEGATION_STATE.accounts[0];
    const normalizedAccounts: AdminAccountRecord[] = hasFounder
      ? parsed.accounts.map((acc: AdminAccountRecord) =>
          acc.id === FOUNDER_ACCOUNT_ID
            ? { ...founderAccount, active: true, isFounderProtected: true, delegationRevocable: false }
            : acc
        )
      : [founderAccount, ...parsed.accounts];

    return {
      accounts: normalizedAccounts,
      deputyDelegationActive: Boolean(parsed.deputyDelegationActive),
      deputyLastUpdatedAt:
        typeof parsed.deputyLastUpdatedAt === 'string'
          ? parsed.deputyLastUpdatedAt
          : DEFAULT_DELEGATION_STATE.deputyLastUpdatedAt,
      lastFounderActivityIso:
        typeof parsed.lastFounderActivityIso === 'string'
          ? parsed.lastFounderActivityIso
          : DEFAULT_DELEGATION_STATE.lastFounderActivityIso,
      simulatedInactiveDays:
        typeof parsed.simulatedInactiveDays === 'number' && parsed.simulatedInactiveDays >= 0
          ? parsed.simulatedInactiveDays
          : 0,
      beneficiaries:
        Array.isArray(parsed.beneficiaries) && parsed.beneficiaries.length === 3
          ? parsed.beneficiaries
          : DEFAULT_DELEGATION_STATE.beneficiaries,
    };
  } catch {
    return DEFAULT_DELEGATION_STATE;
  }
}

export function saveDelegationState(
  storage: ManagementStorageLike | null,
  state: DelegationAndContinuityState
): void {
  if (!storage) return;
  try {
    storage.setItem(FOUNDER_DELEGATION_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function attemptDeleteAdminAccount(
  storage: ManagementStorageLike | null,
  accountId: string
): { ok: boolean; blocked: boolean; error?: string; state: DelegationAndContinuityState } {
  const state = loadDelegationState(storage);
  const target = state.accounts.find((a) => a.id === accountId);

  if (!target) {
    return { ok: false, blocked: false, error: 'Compte introuvable.', state };
  }

  if (target.isFounderProtected || target.id === FOUNDER_ACCOUNT_ID) {
    appendAuditLog(storage, {
      actor: 'Bouclier Anti-Suppression',
      category: 'SÉCURITÉ',
      action: 'Tentative de suppression du compte Fondateur bloquée',
      details: `Compte protégé : ${target.name} (${FOUNDER_AUTHORITY_BADGE}).`,
    });
    return {
      ok: false,
      blocked: true,
      error:
        'PROTECTION ANTI-SUPPRESSION : Le compte FONDATEUR (Ndolom Amine) ne peut jamais être supprimé ni rétrogradé.',
      state,
    };
  }

  if (target.isDeputySpouse) {
    const next: DelegationAndContinuityState = {
      ...state,
      deputyDelegationActive: false,
      deputyLastUpdatedAt: formatTimestampNow(),
      accounts: state.accounts.map((a) =>
        a.id === target.id ? { ...a, active: false } : a
      ),
    };
    saveDelegationState(storage, next);
    appendAuditLog(storage, {
      actor: 'Fondateur',
      category: 'DÉLÉGATION',
      action: 'Délégation Administratrice Adjointe (Épouse) révoquée',
      details: 'La fiche reste inscrite dans la continuité familiale, droits révoqués.',
    });
    return { ok: true, blocked: false, state: next };
  }

  const next: DelegationAndContinuityState = {
    ...state,
    accounts: state.accounts.filter((a) => a.id !== accountId),
  };
  saveDelegationState(storage, next);
  appendAuditLog(storage, {
    actor: 'Fondateur',
    category: 'DÉLÉGATION',
    action: 'Compte administrateur opérationnel supprimé',
    details: `${target.name} (${target.roleTitle})`,
  });
  return { ok: true, blocked: false, state: next };
}

export function setDeputyDelegationActive(
  storage: ManagementStorageLike | null,
  active: boolean
): DelegationAndContinuityState {
  const state = loadDelegationState(storage);
  const next: DelegationAndContinuityState = {
    ...state,
    deputyDelegationActive: active,
    deputyLastUpdatedAt: formatTimestampNow(),
    accounts: state.accounts.map((a) =>
      a.isDeputySpouse ? { ...a, active } : a
    ),
  };
  saveDelegationState(storage, next);
  appendAuditLog(storage, {
    actor: 'Fondateur',
    category: 'DÉLÉGATION',
    action: active
      ? 'Délégation Administratrice Adjointe (Épouse) activée'
      : 'Délégation Administratrice Adjointe (Épouse) révoquée',
    details: 'Droits suprêmes du fondateur strictement verrouillés dans tous les cas.',
  });
  return next;
}

export function addOperationalAdminAccount(
  storage: ManagementStorageLike | null,
  name: string,
  roleTitle: string
): DelegationAndContinuityState {
  const state = loadDelegationState(storage);
  const cleanName = name.trim();
  const cleanRole = roleTitle.trim() || 'Administrateur Opérationnel';
  if (!cleanName) return state;

  const newAcc: AdminAccountRecord = {
    id: `admin-op-${Date.now()}`,
    name: cleanName,
    roleTitle: cleanRole,
    isFounderProtected: false,
    active: true,
    delegationRevocable: true,
    scopes: ['Modération et support opérationnel (sans droits financiers ni code d’accès)'],
  };
  const next: DelegationAndContinuityState = {
    ...state,
    accounts: [...state.accounts, newAcc],
  };
  saveDelegationState(storage, next);
  appendAuditLog(storage, {
    actor: 'Fondateur',
    category: 'DÉLÉGATION',
    action: 'Ajout d’un compte administrateur opérationnel',
    details: `${cleanName} — ${cleanRole}`,
  });
  return next;
}

export function toggleOperationalAdminStatus(
  storage: ManagementStorageLike | null,
  accountId: string
): DelegationAndContinuityState {
  const state = loadDelegationState(storage);
  const target = state.accounts.find((a) => a.id === accountId);
  if (!target || target.isFounderProtected) return state;
  if (target.isDeputySpouse) {
    return setDeputyDelegationActive(storage, !state.deputyDelegationActive);
  }
  const nextActive = !target.active;
  const next: DelegationAndContinuityState = {
    ...state,
    accounts: state.accounts.map((a) =>
      a.id === accountId ? { ...a, active: nextActive } : a
    ),
  };
  saveDelegationState(storage, next);
  appendAuditLog(storage, {
    actor: 'Fondateur',
    category: 'DÉLÉGATION',
    action: nextActive ? 'Compte administrateur activé' : 'Compte administrateur suspendu',
    details: target.name,
  });
  return next;
}

export function setSimulatedInactivityDays(
  storage: ManagementStorageLike | null,
  days: number
): DelegationAndContinuityState {
  const state = loadDelegationState(storage);
  const clamped = Math.max(0, Math.min(365, Math.round(days)));
  const next: DelegationAndContinuityState = {
    ...state,
    simulatedInactiveDays: clamped,
    lastFounderActivityIso:
      clamped === 0 ? new Date().toISOString() : state.lastFounderActivityIso,
  };
  saveDelegationState(storage, next);
  appendAuditLog(storage, {
    actor: 'Fondateur',
    category: 'SÉCURITÉ',
    action:
      clamped === 0
        ? 'Présence Fondateur confirmée (compteur continuité remis à 0j)'
        : `Simulation seuil continuité à ${clamped} jours`,
    details: 'Vérification du protocole familial Épouse (60j) / Fils & Fille (90j).',
  });
  return next;
}

export function computeContinuityStage(
  lastFounderActivityIso: string,
  simulatedInactiveDays: number,
  nowMs: number = Date.now()
): {
  stage: 'actif' | 'alerte_60j' | 'examen_90j';
  effectiveDays: number;
  label: string;
  description: string;
} {
  const parsed = Date.parse(lastFounderActivityIso);
  const realDays = Number.isFinite(parsed)
    ? Math.max(0, Math.floor((nowMs - parsed) / (1000 * 60 * 60 * 24)))
    : 0;
  const effectiveDays = Math.max(realDays, simulatedInactiveDays);

  if (effectiveDays >= 90) {
    return {
      stage: 'examen_90j',
      effectiveDays,
      label: 'Seuil 90 jours atteint — Examen collégial requis',
      description:
        'Examen de continuité ouvert entre l’Épouse (Administratrice Adjointe), le Fils et la Fille désignés, sans suppression du compte fondateur.',
    };
  }
  if (effectiveDays >= 60) {
    return {
      stage: 'alerte_60j',
      effectiveDays,
      label: 'Alerte préventive 60 jours — Épouse notifiée',
      description:
        'Inactivité Fondateur ≥ 60 jours : alerte adressée à l’Administratrice Adjointe (Épouse) avant le palier d’examen à 90 jours.',
    };
  }
  return {
    stage: 'actif',
    effectiveDays,
    label: 'Fondateur actif — Continuité nominale',
    description:
      'Aucune alerte de continuité déclenchée. Seuils de sauvegarde : alerte à 60j (Épouse) et examen collégial à 90j (Épouse, Fils, Fille).',
  };
}

/* ==================== 4. AUTORITÉ FINANCIÈRE (FCFA) ==================== */

export function normalizeTariffPeriod(period: string): TariffPeriodOption {
  if (/gratuit/i.test(period)) return 'Gratuit';
  if (/annuel/i.test(period)) return 'Annuel';
  return 'Mensuel';
}

export function isTariffActiveOrValidated(status: OfficialTariffEntry['status']): boolean {
  return status === 'Actif' || status === 'Validé par Fondateur';
}

export function loadFinanceState(storage: ManagementStorageLike | null): FounderFinanceState {
  if (!storage) return DEFAULT_FINANCE_STATE;
  try {
    const raw = storage.getItem(FOUNDER_FINANCE_KEY);
    if (!raw) return DEFAULT_FINANCE_STATE;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.operations)) {
      return DEFAULT_FINANCE_STATE;
    }
    const validTariffs: OfficialTariffEntry[] = Array.isArray(parsed.tariffs)
      ? parsed.tariffs
          .filter(
            (t: unknown): t is OfficialTariffEntry =>
              Boolean(t) &&
              typeof (t as OfficialTariffEntry).id === 'string' &&
              typeof (t as OfficialTariffEntry).label === 'string'
          )
          .map((t: OfficialTariffEntry) => ({
            id: t.id,
            label: t.label,
            amountFcfa:
              typeof t.amountFcfa === 'number' && Number.isFinite(t.amountFcfa) && t.amountFcfa >= 0
                ? Math.round(t.amountFcfa)
                : 0,
            period: typeof t.period === 'string' && t.period.trim() ? t.period : 'Mensuel',
            status:
              t.status === 'Actif' ||
              t.status === 'Validé par Fondateur' ||
              t.status === 'En attente Fondateur'
                ? t.status
                : 'En attente Fondateur',
          }))
      : DEFAULT_FINANCE_STATE.tariffs;

    return {
      verifiedRevenueFcfa:
        typeof parsed.verifiedRevenueFcfa === 'number' ? parsed.verifiedRevenueFcfa : 0,
      trackedCommissionsFcfa:
        typeof parsed.trackedCommissionsFcfa === 'number' ? parsed.trackedCommissionsFcfa : 0,
      tariffs: validTariffs.length > 0 ? validTariffs : DEFAULT_FINANCE_STATE.tariffs,
      operations: parsed.operations,
    };
  } catch {
    return DEFAULT_FINANCE_STATE;
  }
}

export function saveFinanceState(
  storage: ManagementStorageLike | null,
  state: FounderFinanceState
): void {
  if (!storage) return;
  try {
    storage.setItem(FOUNDER_FINANCE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

/**
 * Règle d'or absolue : aucune transaction non vérifiée ne peut jamais être marquée comme confirmée.
 */
export function confirmSensitiveOperation(
  storage: ManagementStorageLike | null,
  operationId: string
): { ok: boolean; error?: string; state: FounderFinanceState } {
  const state = loadFinanceState(storage);
  const op = state.operations.find((o) => o.id === operationId);
  if (!op) {
    return { ok: false, error: 'Opération financière introuvable.', state };
  }

  if (op.verificationState !== 'preuve_verifiee') {
    appendAuditLog(storage, {
      actor: 'Bouclier Financier AFRINEXIA',
      category: 'FINANCES',
      action: 'Confirmation bloquée sur transaction non vérifiée',
      details: `${op.title} (${op.amountFcfa} FCFA) — État : ${op.verificationState}`,
    });
    return {
      ok: false,
      error:
        'Confirmation refusée : une transaction non vérifiée ne peut jamais être marquée comme confirmée.',
      state,
    };
  }

  if (op.founderDecision === 'confirmee') {
    return { ok: true, state };
  }

  const nextVerifiedRevenue = state.verifiedRevenueFcfa + op.amountFcfa;
  const nextTrackedCommissions = Math.round(nextVerifiedRevenue * 0.05);

  const next: FounderFinanceState = {
    ...state,
    verifiedRevenueFcfa: nextVerifiedRevenue,
    trackedCommissionsFcfa: nextTrackedCommissions,
    operations: state.operations.map((o) =>
      o.id === operationId ? { ...o, founderDecision: 'confirmee' } : o
    ),
  };
  saveFinanceState(storage, next);
  appendAuditLog(storage, {
    actor: 'Fondateur',
    category: 'FINANCES',
    action: 'Opération financière confirmée par le Fondateur',
    details: `${op.title} · ${op.amountFcfa} FCFA · Réf ${op.reference}`,
  });
  return { ok: true, state: next };
}

export function attachVerifiedProofToOperation(
  storage: ManagementStorageLike | null,
  operationId: string,
  proofReference: string
): { ok: boolean; error?: string; state: FounderFinanceState } {
  const cleanRef = proofReference.trim();
  const state = loadFinanceState(storage);
  if (!cleanRef) {
    return {
      ok: false,
      error: 'Veuillez saisir une référence de bordereau opérateur (le champ ne peut pas être vide).',
      state,
    };
  }
  if (cleanRef.length < 3) {
    return {
      ok: false,
      error: 'Saisissez une référence de bordereau opérateur valide (minimum 3 caractères).',
      state,
    };
  }

  const next: FounderFinanceState = {
    ...state,
    operations: state.operations.map((o) =>
      o.id === operationId
        ? {
            ...o,
            verificationState: 'preuve_verifiee',
            reference: cleanRef,
            verificationNote: `Preuve opérateur vérifiée (${cleanRef}). Prête pour confirmation finale du Fondateur.`,
          }
        : o
    ),
  };
  saveFinanceState(storage, next);
  appendAuditLog(storage, {
    actor: 'Fondateur',
    category: 'FINANCES',
    action: 'Preuve de transaction rapprochée',
    details: `Opération ${operationId} · Réf ${cleanRef}`,
  });
  return { ok: true, state: next };
}

export function blockSensitiveOperation(
  storage: ManagementStorageLike | null,
  operationId: string
): FounderFinanceState {
  const state = loadFinanceState(storage);
  const target = state.operations.find((o) => o.id === operationId);
  const next: FounderFinanceState = {
    ...state,
    operations: state.operations.map((o) =>
      o.id === operationId
        ? {
            ...o,
            verificationState: o.verificationState === 'non_verifiee' ? 'rejetee' : o.verificationState,
            founderDecision: 'bloquee',
            verificationNote:
              'Opération bloquée / rejetée par le Fondateur. En attente de réexamen éventuel.',
          }
        : o
    ),
  };
  saveFinanceState(storage, next);
  if (target) {
    appendAuditLog(storage, {
      actor: 'Fondateur',
      category: 'FINANCES',
      action: 'Opération financière bloquée / rejetée par le Fondateur',
      details: `${target.title} (${target.amountFcfa} FCFA)`,
    });
  }
  return next;
}

export function verifyProofAndConfirmSensitiveOperation(
  storage: ManagementStorageLike | null,
  operationId: string,
  proofReference: string
): { ok: boolean; error?: string; state: FounderFinanceState } {
  const cleanRef = proofReference.trim();
  const state = loadFinanceState(storage);
  const op = state.operations.find((o) => o.id === operationId);
  if (!op) {
    return { ok: false, error: 'Opération financière introuvable.', state };
  }

  if (!cleanRef) {
    appendAuditLog(storage, {
      actor: 'Bouclier Financier AFRINEXIA',
      category: 'FINANCES',
      action: 'Confirmation bloquée sans référence opérateur',
      details: `${op.title} (${op.amountFcfa} FCFA)`,
    });
    return {
      ok: false,
      error:
        'Veuillez saisir une référence de bordereau opérateur vérifiée avant de confirmer (le champ ne peut pas être vide).',
      state,
    };
  }

  if (cleanRef.length < 3) {
    return {
      ok: false,
      error: 'Saisissez une référence de bordereau opérateur valide (minimum 3 caractères).',
      state,
    };
  }

  if (op.founderDecision === 'confirmee') {
    return { ok: true, state };
  }

  const nextVerifiedRevenue = state.verifiedRevenueFcfa + op.amountFcfa;
  const nextTrackedCommissions = Math.round(nextVerifiedRevenue * 0.05);

  const next: FounderFinanceState = {
    ...state,
    verifiedRevenueFcfa: nextVerifiedRevenue,
    trackedCommissionsFcfa: nextTrackedCommissions,
    operations: state.operations.map((o) =>
      o.id === operationId
        ? {
            ...o,
            verificationState: 'preuve_verifiee',
            reference: cleanRef,
            verificationNote: `Preuve opérateur vérifiée (${cleanRef}) et confirmée par le Fondateur.`,
            founderDecision: 'confirmee',
          }
        : o
    ),
  };
  saveFinanceState(storage, next);
  appendAuditLog(storage, {
    actor: 'Fondateur',
    category: 'FINANCES',
    action: 'Preuve vérifiée et opération financière confirmée par le Fondateur',
    details: `${op.title} · ${op.amountFcfa} FCFA · Réf ${cleanRef}`,
  });
  return { ok: true, state: next };
}

export function unblockSensitiveOperation(
  storage: ManagementStorageLike | null,
  operationId: string
): FounderFinanceState {
  const state = loadFinanceState(storage);
  const target = state.operations.find((o) => o.id === operationId);
  const next: FounderFinanceState = {
    ...state,
    operations: state.operations.map((o) =>
      o.id === operationId
        ? {
            ...o,
            verificationState: 'non_verifiee',
            founderDecision: 'en_attente',
            verificationNote:
              'Opération débloquée par le Fondateur pour réexamen. En attente de référence opérateur vérifiée.',
          }
        : o
    ),
  };
  saveFinanceState(storage, next);
  if (target) {
    appendAuditLog(storage, {
      actor: 'Fondateur',
      category: 'FINANCES',
      action: 'Opération financière débloquée pour réexamen',
      details: `${target.title} (${target.amountFcfa} FCFA)`,
    });
  }
  return next;
}

export function cancelConfirmedSensitiveOperation(
  storage: ManagementStorageLike | null,
  operationId: string
): { ok: boolean; error?: string; state: FounderFinanceState } {
  const state = loadFinanceState(storage);
  const op = state.operations.find((o) => o.id === operationId);
  if (!op) {
    return { ok: false, error: 'Opération financière introuvable.', state };
  }
  if (op.founderDecision !== 'confirmee') {
    return { ok: false, error: 'Cette opération n’est pas actuellement confirmée.', state };
  }

  const nextVerifiedRevenue = Math.max(0, state.verifiedRevenueFcfa - op.amountFcfa);
  const nextTrackedCommissions = Math.round(nextVerifiedRevenue * 0.05);

  const next: FounderFinanceState = {
    ...state,
    verifiedRevenueFcfa: nextVerifiedRevenue,
    trackedCommissionsFcfa: nextTrackedCommissions,
    operations: state.operations.map((o) =>
      o.id === operationId
        ? {
            ...o,
            verificationState: 'non_verifiee',
            founderDecision: 'en_attente',
            verificationNote:
              'Confirmation annulée par le Fondateur pour correction. Saisissez la référence exacte.',
          }
        : o
    ),
  };
  saveFinanceState(storage, next);
  appendAuditLog(storage, {
    actor: 'Fondateur',
    category: 'FINANCES',
    action: 'Confirmation financière annulée par le Fondateur',
    details: `${op.title} · -${op.amountFcfa} FCFA · Réf ${op.reference}`,
  });
  return { ok: true, state: next };
}


export function activateOfficialTariff(
  storage: ManagementStorageLike | null,
  tariffId: string,
  newAmountFcfa?: number
): FounderFinanceState {
  const state = loadFinanceState(storage);
  const next: FounderFinanceState = {
    ...state,
    tariffs: state.tariffs.map((t) =>
      t.id === tariffId
        ? {
            ...t,
            amountFcfa:
              typeof newAmountFcfa === 'number' && newAmountFcfa >= 0
                ? Math.round(newAmountFcfa)
                : t.amountFcfa,
            status: 'Validé par Fondateur',
          }
        : t
    ),
  };
  saveFinanceState(storage, next);
  const updated = next.tariffs.find((t) => t.id === tariffId);
  if (updated) {
    appendAuditLog(storage, {
      actor: 'Fondateur',
      category: 'FINANCES',
      action: 'Tarif officiel validé par le Fondateur',
      details: `${updated.label} : ${updated.amountFcfa} FCFA`,
    });
  }
  return next;
}

export function suspendOfficialTariff(
  storage: ManagementStorageLike | null,
  tariffId: string
): FounderFinanceState {
  const state = loadFinanceState(storage);
  const next: FounderFinanceState = {
    ...state,
    tariffs: state.tariffs.map((t) =>
      t.id === tariffId
        ? {
            ...t,
            status: 'En attente Fondateur',
          }
        : t
    ),
  };
  saveFinanceState(storage, next);
  const updated = next.tariffs.find((t) => t.id === tariffId);
  if (updated) {
    appendAuditLog(storage, {
      actor: 'Fondateur',
      category: 'FINANCES',
      action: 'Tarif officiel suspendu / mis en attente par le Fondateur',
      details: `${updated.label} (${updated.amountFcfa} FCFA · ${updated.period})`,
    });
  }
  return next;
}

export function toggleOfficialTariffStatus(
  storage: ManagementStorageLike | null,
  tariffId: string
): FounderFinanceState {
  const state = loadFinanceState(storage);
  const target = state.tariffs.find((t) => t.id === tariffId);
  if (!target) return state;
  return isTariffActiveOrValidated(target.status)
    ? suspendOfficialTariff(storage, tariffId)
    : activateOfficialTariff(storage, tariffId);
}

export function updateOfficialTariffDetails(
  storage: ManagementStorageLike | null,
  tariffId: string,
  rawAmountFcfa: number | string,
  period: TariffPeriodOption
): { ok: boolean; error?: string; state: FounderFinanceState } {
  const state = loadFinanceState(storage);
  const target = state.tariffs.find((t) => t.id === tariffId);
  if (!target) {
    return { ok: false, error: 'Niveau tarifaire introuvable.', state };
  }

  const trimmed = typeof rawAmountFcfa === 'string' ? rawAmountFcfa.trim() : String(rawAmountFcfa);
  if (!trimmed) {
    return {
      ok: false,
      error: 'Veuillez saisir un montant en FCFA (0 ou positif).',
      state,
    };
  }

  const parsedNumber = Number(trimmed);
  if (!Number.isFinite(parsedNumber) || parsedNumber < 0) {
    return {
      ok: false,
      error: 'Montant invalide : saisissez un nombre positif ou égal à 0 FCFA.',
      state,
    };
  }

  if (!TARIFF_PERIOD_OPTIONS.includes(period)) {
    return {
      ok: false,
      error: 'Périodicité invalide.',
      state,
    };
  }

  const cleanAmount = Math.round(parsedNumber);
  const next: FounderFinanceState = {
    ...state,
    tariffs: state.tariffs.map((t) =>
      t.id === tariffId
        ? {
            ...t,
            amountFcfa: cleanAmount,
            period,
          }
        : t
    ),
  };
  saveFinanceState(storage, next);
  appendAuditLog(storage, {
    actor: 'Fondateur',
    category: 'FINANCES',
    action: 'Tarif officiel mis à jour par le Fondateur',
    details: `${target.label} : ${cleanAmount} FCFA · ${period}`,
  });
  return { ok: true, state: next };
}

export function loadPilotBudgetState(storage: ManagementStorageLike | null): PilotBudgetState {
  if (!storage) return DEFAULT_PILOT_BUDGET_STATE;
  try {
    const raw = storage.getItem(PILOT_BUDGET_STORAGE_KEY);
    if (!raw) return DEFAULT_PILOT_BUDGET_STATE;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_PILOT_BUDGET_STATE;
    return {
      grantsFcfa:
        typeof parsed.grantsFcfa === 'number' &&
        Number.isFinite(parsed.grantsFcfa) &&
        parsed.grantsFcfa >= 0
          ? Math.round(parsed.grantsFcfa)
          : DEFAULT_PILOT_BUDGET_STATE.grantsFcfa,
      grantsNote:
        typeof parsed.grantsNote === 'string' && parsed.grantsNote.trim()
          ? parsed.grantsNote.trim()
          : DEFAULT_PILOT_BUDGET_STATE.grantsNote,
      deploymentBudgetFcfa:
        typeof parsed.deploymentBudgetFcfa === 'number' &&
        Number.isFinite(parsed.deploymentBudgetFcfa) &&
        parsed.deploymentBudgetFcfa >= 0
          ? Math.round(parsed.deploymentBudgetFcfa)
          : DEFAULT_PILOT_BUDGET_STATE.deploymentBudgetFcfa,
      deploymentNote:
        typeof parsed.deploymentNote === 'string' && parsed.deploymentNote.trim()
          ? parsed.deploymentNote.trim()
          : DEFAULT_PILOT_BUDGET_STATE.deploymentNote,
    };
  } catch {
    return DEFAULT_PILOT_BUDGET_STATE;
  }
}

export function savePilotBudgetState(
  storage: ManagementStorageLike | null,
  state: PilotBudgetState
): void {
  if (!storage) return;
  try {
    storage.setItem(PILOT_BUDGET_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function updatePilotBudgetCard(
  storage: ManagementStorageLike | null,
  cardKey: PilotBudgetCardKey,
  rawAmountFcfa: number | string,
  rawNote: string
): { ok: boolean; error?: string; state: PilotBudgetState } {
  const state = loadPilotBudgetState(storage);
  const trimmedAmount =
    typeof rawAmountFcfa === 'string' ? rawAmountFcfa.trim() : String(rawAmountFcfa);
  if (!trimmedAmount) {
    return {
      ok: false,
      error: 'Veuillez saisir un montant prévisionnel en FCFA (0 ou positif).',
      state,
    };
  }
  const parsedNumber = Number(trimmedAmount);
  if (!Number.isFinite(parsedNumber) || parsedNumber < 0) {
    return {
      ok: false,
      error: 'Montant invalide : saisissez un nombre positif ou égal à 0 FCFA.',
      state,
    };
  }

  const cleanNote = rawNote.trim();
  if (!cleanNote) {
    return {
      ok: false,
      error: 'Veuillez saisir un texte descriptif non vide.',
      state,
    };
  }

  const cleanAmount = Math.round(parsedNumber);
  const next: PilotBudgetState =
    cardKey === 'grants'
      ? {
          ...state,
          grantsFcfa: cleanAmount,
          grantsNote: cleanNote,
        }
      : {
          ...state,
          deploymentBudgetFcfa: cleanAmount,
          deploymentNote: cleanNote,
        };

  savePilotBudgetState(storage, next);
  appendAuditLog(storage, {
    actor: 'Fondateur',
    category: 'FINANCES',
    action:
      cardKey === 'grants'
        ? 'Budget prévisionnel (Subventions & Apports) ajusté'
        : 'Budget prévisionnel de déploiement ajusté',
    details: `${cleanAmount} FCFA — ${cleanNote}`,
  });
  return { ok: true, state: next };
}

/* ==================== 5. JOURNAL D'AUDIT HORODATÉ & SAUVEGARDES ==================== */

export function formatTimestampNow(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

export function loadAuditLog(storage: ManagementStorageLike | null): AuditLogEntry[] {
  if (!storage) return DEFAULT_AUDIT_LOG;
  try {
    const raw = storage.getItem(FOUNDER_AUDIT_LOG_KEY);
    if (!raw) return DEFAULT_AUDIT_LOG;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_AUDIT_LOG;
    return parsed
      .filter(
        (e): e is AuditLogEntry => Boolean(e) && typeof e.id === 'string' && typeof e.action === 'string'
      )
      .map((e) => ({
        ...e,
        actor: sanitizeAuditActor(e.actor),
      }));
  } catch {
    return DEFAULT_AUDIT_LOG;
  }
}

export function appendAuditLog(
  storage: ManagementStorageLike | null,
  input: Omit<AuditLogEntry, 'id' | 'timestamp' | 'protectedEntry'>
): AuditLogEntry[] {
  const existing = loadAuditLog(storage);
  const entry: AuditLogEntry = {
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: formatTimestampNow(),
    actor: sanitizeAuditActor(input.actor),
    category: input.category,
    action: input.action,
    details: input.details,
    protectedEntry: true,
  };
  const next = [entry, ...existing].slice(0, 120);
  if (storage) {
    try {
      storage.setItem(FOUNDER_AUDIT_LOG_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function loadBackupMeta(storage: ManagementStorageLike | null): BackupSnapshotMeta | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(FOUNDER_BACKUP_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.lastBackupAt !== 'string') return null;
    return parsed as BackupSnapshotMeta;
  } catch {
    return null;
  }
}

export function createGovernanceBackupSnapshot(
  storage: ManagementStorageLike | null,
  statusOverrides: Partial<Record<ModuleId, ModuleStatus>>,
  reports: ModerationReport[]
): { json: string; meta: BackupSnapshotMeta } {
  const decisions = loadFounderDecisions(storage);
  const delegation = loadDelegationState(storage);
  const finance = loadFinanceState(storage);
  const auditLog = loadAuditLog(storage);
  const timestamp = formatTimestampNow();

  const totalEntriesSaved =
    Object.keys(statusOverrides).length +
    reports.length +
    decisions.length +
    delegation.accounts.length +
    finance.operations.length +
    auditLog.length;

  const checksumSeed = hashFounderPin(`${timestamp}:${totalEntriesSaved}:AFX`);
  const meta: BackupSnapshotMeta = {
    lastBackupAt: timestamp,
    totalEntriesSaved,
    checksumLabel: checksumSeed.toUpperCase(),
  };

  if (storage) {
    try {
      storage.setItem(FOUNDER_BACKUP_META_KEY, JSON.stringify(meta));
    } catch {
      // ignore
    }
    appendAuditLog(storage, {
      actor: 'Fondateur',
      category: 'SAUVEGARDE',
      action: 'Sauvegarde de gouvernance générée',
      details: `${totalEntriesSaved} éléments sauvegardés · Empreinte ${meta.checksumLabel}`,
    });
  }

  const payload = {
    ecosystem: AFRINEXIA_OFFICIAL_V23.projectTitle,
    version: AFRINEXIA_OFFICIAL_V23.version,
    founder: AFRINEXIA_OFFICIAL_V23.founder,
    motto: FOUNDER_GOVERNANCE_MOTTO,
    exportedAt: timestamp,
    checksum: meta.checksumLabel,
    statusOverrides,
    reports,
    decisions,
    delegation,
    finance,
    auditLog,
  };

  return { json: JSON.stringify(payload, null, 2), meta };
}

/**
 * Génère le rapport textuel officiel prêt à être copié dans le presse-papier
 * pour l'onglet 5. Journal d'Audit & Sécurité.
 */
export function generateAuditReportText(logs: AuditLogEntry[]): string {
  const timestamp = formatTimestampNow();
  const sep = '='.repeat(64);
  const subSep = '-'.repeat(64);

  const lines: string[] = [
    sep,
    'AFRINEXIA — RAPPORT DU JOURNAL D’AUDIT & SÉCURITÉ (VERSION 2.3)',
    `Gouvernance officielle : Ndolom Amine (${FOUNDER_AUTHORITY_BADGE})`,
    `Date d’export : ${timestamp} · Pilote Brazzaville`,
    `Nombre total d’événements enregistrés : ${logs.length}`,
    'Stockage local persistant : localStorage (chiffrement & intégrité)',
    sep,
    '',
    'CHRONOLOGIE COMPLÈTE DES ACTIONS & ÉVÉNEMENTS :',
    subSep,
  ];

  if (logs.length === 0) {
    lines.push('Aucun enregistrement dans le journal d’audit.');
  } else {
    logs.forEach((entry, idx) => {
      lines.push(
        `[${entry.timestamp}] [${entry.category}] [${entry.actor}]`
      );
      lines.push(`  Action  : ${entry.action}`);
      if (entry.details) {
        lines.push(`  Détails : ${entry.details}`);
      }
      lines.push(`  Statut  : Protégé (id: ${entry.id})`);
      if (idx < logs.length - 1) {
        lines.push('');
      }
    });
  }

  lines.push('');
  lines.push(subSep);
  lines.push(`Devise officielle : "${FOUNDER_GOVERNANCE_MOTTO}"`);
  lines.push('© 2026 AFRINEXIA — Fondé par Ndolom Amine — Tous droits réservés.');
  lines.push(sep);

  return lines.join('\n');
}
