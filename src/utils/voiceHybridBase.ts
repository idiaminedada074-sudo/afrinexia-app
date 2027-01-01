/**
 * Base hybride pilote AFRI VOICE (Module 02) — Niveau 1 (exact), Niveau 2 (proche) & Niveau 3 (référence IA).
 *
 * Priorité pilote AFRINEXIA :
 * - Lingala de Brazzaville (`lin-bz`)
 * - Kituba / Munukutuba (`mkw` — Pointe-Noire / Sud Congo)
 *
 * Règles strictes :
 * - Zéro astérisque (** ou *), zéro mot « brouillon ».
 * - Orthographe authentique ("Mbote" sans accent sur le e ; "Boyei malamu" / "Kwiza mbote" pour Bienvenue).
 * - Alignement mot pour mot entre `translation` et `pronunciation` (phonétique 100 % francophone).
 * - Transparence totale : aucune prétention d'audio humain déjà enregistré tant que `audioUrl` n'est pas fourni.
 */

import type { VoiceTranslationRegister } from './voiceTranslateHelpers';

export type HybridCategoryId =
  | 'salutations'
  | 'marche'
  | 'negociation'
  | 'transport'
  | 'mobile_money'
  | 'sante'
  | 'famille'
  | 'administration';

export interface HybridLexiconEntry {
  id: string;
  langCode: 'lin-bz' | 'mkw';
  langLabel: string;
  category: HybridCategoryId;
  sourceFr: string;
  sourceAliases: string[];
  register: VoiceTranslationRegister;
  translation: string;
  pronunciation: string;
  culturalNote: string;
  region: string;
  /** Audio humain natif (facultatif dans cette première brique pilote). */
  audioUrl?: string;
}

export const HYBRID_CATEGORY_LABELS: Record<HybridCategoryId, string> = {
  salutations: 'Salutations',
  marche: 'Marché',
  negociation: 'Négociation',
  transport: 'Transport',
  mobile_money: 'Mobile Money',
  sante: 'Santé',
  famille: 'Famille',
  administration: 'Administration',
};

export const HYBRID_CATEGORY_ORDER: HybridCategoryId[] = [
  'salutations',
  'marche',
  'negociation',
  'transport',
  'mobile_money',
  'sante',
  'famille',
  'administration',
];

export const HYBRID_PILOT_ENTRIES: readonly HybridLexiconEntry[] = [
  // =========================================================================
  // LINGALA DE BRAZZAVILLE (lin-bz) — COURANT & FORMEL
  // =========================================================================
  {
    id: 'lin-sal-01-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'salutations',
    sourceFr: 'Bonjour',
    sourceAliases: ['salut', 'bonjour à toi', 'bonsoir'],
    register: 'Courant',
    translation: 'Mbote',
    pronunciation: 'Mbo-té',
    culturalNote:
      'Salutation universelle à Brazzaville à tout moment de la journée. Ne s’utilise pas pour dire « Bienvenue ».',
    region: 'Brazzaville',
  },
  {
    id: 'lin-sal-01-f',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'salutations',
    sourceFr: 'Bonjour',
    sourceAliases: ['bonjour monsieur', 'bonjour madame', 'bonjour à vous'],
    register: 'Formel',
    translation: 'Mbote na bino',
    pronunciation: 'Mbo-té na bi-no',
    culturalNote:
      'Formule polie et respectueuse adressée à un aîné, à une autorité ou à un groupe à Brazzaville.',
    region: 'Brazzaville',
  },
  {
    id: 'lin-sal-02-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'salutations',
    sourceFr: 'Bonjour, comment ça va ?',
    sourceAliases: ['comment ça va', 'comment vas-tu', 'ça va', 'quelles nouvelles', 'mbote sango nini'],
    register: 'Courant',
    translation: 'Mbote, sango nini ?',
    pronunciation: 'Mbo-té, san-go ni-ni ?',
    culturalNote:
      'Tournure très courante à Brazzaville. À Kinshasa, on entend aussi fréquemment « Sango nini ? » ou « Oza malamu ? ».',
    region: 'Brazzaville',
  },
  {
    id: 'lin-sal-02-f',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'salutations',
    sourceFr: 'Bonjour, comment allez-vous ?',
    sourceAliases: ['comment allez-vous', 'comment allez vous', 'bonjour comment allez-vous et comment se porte toute la famille'],
    register: 'Formel',
    translation: 'Mbote na bino, bozali malamu ?',
    pronunciation: 'Mbo-té na bi-no, bo-za-li ma-la-mou ?',
    culturalNote:
      'Salutation respectueuse utilisant « bino / bozali » pour s’adresser poliment à une personne âgée ou à plusieurs personnes.',
    region: 'Brazzaville',
  },
  {
    id: 'lin-sal-03-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'salutations',
    sourceFr: 'Je vais bien, merci',
    sourceAliases: ['ça va bien merci', 'je vais bien', 'tout va bien merci', 'malamu merci'],
    register: 'Courant',
    translation: 'Nazali malamu, merci mingi',
    pronunciation: 'Na-za-li ma-la-mou, mér-ci min-gui',
    culturalNote:
      'À Brazzaville, l’emprunt naturel « merci mingi » est très fréquent à l’oral ; la forme classique est « matondo mingi ».',
    region: 'Brazzaville',
  },
  {
    id: 'lin-sal-04-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'salutations',
    sourceFr: 'Bienvenue',
    sourceAliases: ['sois le bienvenu', 'soyez les bienvenus', 'bienvenue chez nous'],
    register: 'Courant',
    translation: 'Boyei malamu',
    pronunciation: 'Bo-yé-i ma-la-mou',
    culturalNote:
      'Expression exacte pour « Bienvenue » en lingala. On ne traduit jamais « Bienvenue » par « Mbote ».',
    region: 'Brazzaville',
  },
  {
    id: 'lin-sal-05-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'salutations',
    sourceFr: 'Bonjour, bienvenue à Brazzaville',
    sourceAliases: ['bienvenue à brazzaville', 'bonjour bienvenue a brazzaville'],
    register: 'Courant',
    translation: 'Mbote, boyei malamu na Brazzaville',
    pronunciation: 'Mbo-té, bo-yé-i ma-la-mou na Bra-za-vil',
    culturalNote:
      'Formule d’accueil naturelle à Brazzaville combinant salutation (« Mbote ») et souhait de bienvenue (« boyei malamu »).',
    region: 'Brazzaville',
  },
  {
    id: 'lin-sal-06-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'salutations',
    sourceFr: 'Merci beaucoup',
    sourceAliases: ['merci', 'grand merci'],
    register: 'Courant',
    translation: 'Matondo mingi',
    pronunciation: 'Ma-ton-do min-gui',
    culturalNote:
      'Formule soignée et comprise partout à Brazzaville ; à l’oral quotidien, « merci mingi » est également très utilisé.',
    region: 'Brazzaville',
  },
  {
    id: 'lin-sal-07-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'salutations',
    sourceFr: 'Au revoir, à bientôt',
    sourceAliases: ['au revoir', 'à bientôt', 'a plus tard', 'salut à bientôt'],
    register: 'Courant',
    translation: 'Tikala malamu, tokokutana',
    pronunciation: 'Ti-ka-la ma-la-mou, to-ko-kou-ta-na',
    culturalNote:
      'Se dit à la personne qui reste sur place (« Tikala malamu » = reste bien).',
    region: 'Brazzaville',
  },
  {
    id: 'lin-mar-01-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'marche',
    sourceFr: 'Combien coûte cet article ?',
    sourceAliases: ['c’est combien', 'combien ça coûte', 'quel est le prix', 'combien coûte ça'],
    register: 'Courant',
    translation: 'Eloko oyo ezali ntalo boni ?',
    pronunciation: 'É-lo-ko o-yo é-za-li nta-lo bo-ni ?',
    culturalNote:
      'Phrase de base utilisée tous les jours dans les marchés de Brazzaville (Total, Poto-Poto, Ouenzé).',
    region: 'Brazzaville',
  },
  {
    id: 'lin-mar-02-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'marche',
    sourceFr: 'Je voudrais acheter du pain',
    sourceAliases: ['je veux acheter du pain', 'donne-moi du pain'],
    register: 'Courant',
    translation: 'Nalingi kosomba limpa',
    pronunciation: 'Na-lin-gui ko-som-ba lim-pa',
    culturalNote:
      'Demande directe courante en boutique ou au marché. Pour demander le prix d’abord, ajouter « ntalo boni ? ».',
    region: 'Brazzaville',
  },
  {
    id: 'lin-mar-03-f',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'marche',
    sourceFr: 'Avez-vous ce produit disponible ?',
    sourceAliases: ['est-ce disponible', 'avez-vous encore cela', 'vous avez ce produit'],
    register: 'Formel',
    translation: 'Bozali na eloko oyo ?',
    pronunciation: 'Bo-za-li na é-lo-ko o-yo ?',
    culturalNote:
      'Question polie pour vérifier le stock auprès d’un commerçant ou d’un fournisseur.',
    region: 'Brazzaville',
  },
  {
    id: 'lin-neg-01-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'negociation',
    sourceFr: 'Quel est votre dernier prix ?',
    sourceAliases: ['dernier prix', 'c’est votre dernier prix', 'ton dernier prix'],
    register: 'Courant',
    translation: 'Ntalo ya suka ezali boni ?',
    pronunciation: 'Nta-lo ya sou-ka é-za-li bo-ni ?',
    culturalNote:
      'Expression idiomatique directe pour négocier sereinement au marché à Brazzaville.',
    region: 'Brazzaville',
  },
  {
    id: 'lin-neg-02-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'negociation',
    sourceFr: 'Pouvez-vous faire un bon prix d’ami ?',
    sourceAliases: ['fais un prix d’ami', 'diminue un peu le prix', 'faites une réduction', 'bonjour, combien coûte cet article ? pouvez-vous faire un bon prix d’ami ?'],
    register: 'Courant',
    translation: 'Okoki kokitisa mwa moke ntalo ?',
    pronunciation: 'O-ko-ki ko-ki-ti-sa mwa mo-ké nta-lo ?',
    culturalNote:
      'Formule aimable pour demander une remise sans froisser le vendeur.',
    region: 'Brazzaville',
  },
  {
    id: 'lin-neg-03-f',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'negociation',
    sourceFr: 'C’est un peu cher, pouvez-vous baisser le prix ?',
    sourceAliases: ['c’est trop cher', 'c’est cher'],
    register: 'Formel',
    translation: 'Ezali mwa ntalo, bokoki kokitisa ?',
    pronunciation: 'É-za-li mwa nta-lo, bo-ko-ki ko-ki-ti-sa ?',
    culturalNote:
      'Tournure polie et professionnelle pour discuter d’un tarif en commerce structuré.',
    region: 'Brazzaville',
  },
  {
    id: 'lin-tra-01-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'transport',
    sourceFr: 'Je vais au marché Total',
    sourceAliases: ['je cherche le marché total', 'dépose-moi au marché total'],
    register: 'Courant',
    translation: 'Nazali kokende na zando Total',
    pronunciation: 'Na-za-li ko-kén-dé na zan-do To-tal',
    culturalNote:
      'Repère central très connu à Bacongo (Brazzaville). Remplacer « Total » par le nom du quartier souhaité.',
    region: 'Brazzaville',
  },
  {
    id: 'lin-tra-02-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'transport',
    sourceFr: 'Où est la station de bus ?',
    sourceAliases: ['où prendre le bus', 'je cherche l’arrêt de bus', 's’il vous plaît, je cherche la direction du marché central et des transports'],
    register: 'Courant',
    translation: 'Esika ya kozwa bus ezali wapi ?',
    pronunciation: 'É-si-ka ya ko-zwa bous é-za-li wa-pi ?',
    culturalNote:
      'Pratique pour demander un arrêt de transport en commun à Brazzaville.',
    region: 'Brazzaville',
  },
  {
    id: 'lin-tra-03-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'transport',
    sourceFr: 'Arrêtez-vous ici s’il vous plaît',
    sourceAliases: ['arrête ici', 'je descends ici', 'stop ici'],
    register: 'Courant',
    translation: 'Telema awa, na bosembo',
    pronunciation: 'Té-lé-ma a-wa, na bo-sém-bo',
    culturalNote:
      'Formule claire pour demander au chauffeur de s’arrêter. À l’oral urbain, on entend aussi « Telema awa, s’il vous plaît ».',
    region: 'Brazzaville',
  },
  {
    id: 'lin-pay-01-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'mobile_money',
    sourceFr: 'Je vais payer par Mobile Money',
    sourceAliases: ['je paie par mobile money', 'je paye en mobile money', 'je souhaite commander ces produits et régler directement par mobile money en fcfa'],
    register: 'Courant',
    translation: 'Nakofuta na Mobile Money',
    pronunciation: 'Na-ko-fou-ta na Mo-ba-il Mo-ni',
    culturalNote:
      'Expression très utilisée à Brazzaville pour régler par MTN MoMo ou Airtel Money en FCFA.',
    region: 'Brazzaville',
  },
  {
    id: 'lin-pay-02-f',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'mobile_money',
    sourceFr: 'Quel est votre numéro pour le paiement ?',
    sourceAliases: ['donne-moi ton numéro momo', 'quel numéro pour envoyer l’argent'],
    register: 'Formel',
    translation: 'Numero na bino ya kofuta ezali nini ?',
    pronunciation: 'Nou-mé-ro na bi-no ya ko-fou-ta é-za-li ni-ni ?',
    culturalNote:
      'Permet de demander proprement le numéro MTN MoMo ou Airtel Money du vendeur avant tout envoi.',
    region: 'Brazzaville',
  },
  {
    id: 'lin-san-01-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'sante',
    sourceFr: 'J’ai besoin d’un médecin',
    sourceAliases: ['où est l’hôpital', 'je ne me sens pas bien', 'je suis malade'],
    register: 'Courant',
    translation: 'Nazali na mposa ya monganga',
    pronunciation: 'Na-za-li na mpo-sa ya mon-gan-ga',
    culturalNote:
      '« Monganga » désigne le médecin ou le soignant. Expression essentielle en cas d’urgence santé.',
    region: 'Brazzaville',
  },
  {
    id: 'lin-fam-01-c',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'famille',
    sourceFr: 'Comment va la famille ?',
    sourceAliases: ['la famille va bien', 'comment vont tes parents'],
    register: 'Courant',
    translation: 'Libota ezali malamu ?',
    pronunciation: 'Li-bo-ta é-za-li ma-la-mou ?',
    culturalNote:
      'Demander des nouvelles de la famille est une marque d’attention importante dans les salutations.',
    region: 'Brazzaville',
  },
  {
    id: 'lin-adm-01-f',
    langCode: 'lin-bz',
    langLabel: 'Lingala de Brazzaville',
    category: 'administration',
    sourceFr: 'Pouvez-vous m’aider s’il vous plaît ?',
    sourceAliases: ['aidez-moi', 'j’ai besoin d’aide', 'pouvez-vous m’orienter'],
    register: 'Formel',
    translation: 'Bokoki kosalisa ngai ?',
    pronunciation: 'Bo-ko-ki ko-sa-li-sa ngan-i ?',
    culturalNote:
      'Formule polie adaptée à un bureau, un guichet administratif ou une demande à une personne que l’on ne connaît pas.',
    region: 'Brazzaville',
  },

  // =========================================================================
  // KITUBA / MUNUKUTUBA (mkw) — POINTE-NOIRE / SUD CONGO — COURANT & FORMEL
  // =========================================================================
  {
    id: 'mkw-sal-01-c',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'salutations',
    sourceFr: 'Bonjour',
    sourceAliases: ['salut', 'bonsoir'],
    register: 'Courant',
    translation: 'Mbote',
    pronunciation: 'Mbo-té',
    culturalNote:
      'Salutation courante à Pointe-Noire, Dolisie, Nkayi et Brazzaville Sud. Ne signifie jamais « Bienvenue ».',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-sal-01-f',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'salutations',
    sourceFr: 'Bonjour',
    sourceAliases: ['bonjour à vous', 'bonjour monsieur', 'bonjour madame'],
    register: 'Formel',
    translation: 'Mbote na beno',
    pronunciation: 'Mbo-té na bé-no',
    culturalNote:
      'Formule respectueuse adressée à un aîné ou à plusieurs personnes en Kituba / Munukutuba.',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-sal-02-c',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'salutations',
    sourceFr: 'Bonjour, comment ça va ?',
    sourceAliases: ['comment ça va', 'comment vas-tu', 'ça va', 'inki mutindu'],
    register: 'Courant',
    translation: 'Mbote, inki mutindu ?',
    pronunciation: 'Mbo-té, in-ki mou-tin-dou ?',
    culturalNote:
      'Salutation quotidienne très répandue à Pointe-Noire et dans le Niari / Bouenza.',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-sal-02-f',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'salutations',
    sourceFr: 'Bonjour, comment allez-vous ?',
    sourceAliases: ['comment allez-vous', 'comment allez vous'],
    register: 'Formel',
    translation: 'Mbote na beno, beno kele mbote ?',
    pronunciation: 'Mbo-té na bé-no, bé-no ké-lé mbo-té ?',
    culturalNote:
      'Tournure polie utilisant « beno » (vous) adaptée aux aînés et aux cadres professionnels.',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-sal-03-c',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'salutations',
    sourceFr: 'Je vais bien, merci',
    sourceAliases: ['ça va bien merci', 'je vais bien', 'tout va bien merci'],
    register: 'Courant',
    translation: 'Mono kele mbote, matondo',
    pronunciation: 'Mo-no ké-lé mbo-té, ma-ton-do',
    culturalNote:
      'Réponse polie standard en Kituba (Munukutuba) comprise dans tout le Sud Congo.',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-sal-04-c',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'salutations',
    sourceFr: 'Bienvenue',
    sourceAliases: ['sois le bienvenu', 'soyez les bienvenus', 'bienvenue chez nous'],
    register: 'Courant',
    translation: 'Kwiza mbote',
    pronunciation: 'Koui-za mbo-té',
    culturalNote:
      'Expression authentique pour souhaiter la bienvenue en Kituba. On ne traduit jamais « Bienvenue » par « Mbote » seul.',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-sal-05-c',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'salutations',
    sourceFr: 'Bonjour, bienvenue à Brazzaville',
    sourceAliases: ['bienvenue à brazzaville', 'bonjour bienvenue a brazzaville'],
    register: 'Courant',
    translation: 'Mbote, kwiza mbote na Brazzaville',
    pronunciation: 'Mbo-té, koui-za mbo-té na Bra-za-vil',
    culturalNote:
      'Associe la salutation (« Mbote ») et l’accueil (« kwiza mbote »).',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-sal-06-c',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'salutations',
    sourceFr: 'Merci beaucoup',
    sourceAliases: ['merci', 'grand merci'],
    register: 'Courant',
    translation: 'Matondo mingi',
    pronunciation: 'Ma-ton-do min-gui',
    culturalNote:
      'Formule de remerciement claire et naturelle à Pointe-Noire, Dolisie et Brazzaville Sud.',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-sal-07-c',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'salutations',
    sourceFr: 'Au revoir, à bientôt',
    sourceAliases: ['au revoir', 'à bientôt', 'a plus tard'],
    register: 'Courant',
    translation: 'Bikala mbote, beto ta monana',
    pronunciation: 'Bi-ka-la mbo-té, bé-to ta mo-na-na',
    culturalNote:
      'Signifie « Reste bien, nous allons nous revoir ».',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-mar-01-c',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'marche',
    sourceFr: 'Combien coûte cet article ?',
    sourceAliases: ['c’est combien', 'combien ça coûte', 'quel est le prix'],
    register: 'Courant',
    translation: 'Kima yayi kele ntalu ikwa ?',
    pronunciation: 'Ki-ma ya-yi ké-lé nta-lou i-kwa ?',
    culturalNote:
      'Demande de prix classique sur les marchés de Pointe-Noire (Grand Marché, Tié-Tié) et du Niari.',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-mar-02-c',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'marche',
    sourceFr: 'Je voudrais acheter du pain',
    sourceAliases: ['je veux acheter du pain', 'donne-moi du pain'],
    register: 'Courant',
    translation: 'Mono ke zola sumba dimpa',
    pronunciation: 'Mo-no ké zo-la soum-ba dim-pa',
    culturalNote:
      'Expression pratique de tous les jours en boutique ou boulangerie.',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-neg-01-c',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'negociation',
    sourceFr: 'Quel est votre dernier prix ?',
    sourceAliases: ['dernier prix', 'c’est votre dernier prix', 'ton dernier prix'],
    register: 'Courant',
    translation: 'Ntalu ya nsuka kele ikwa ?',
    pronunciation: 'Nta-lou ya nsou-ka ké-lé i-kwa ?',
    culturalNote:
      'Tournure usuelle pour conclure une négociation au marché.',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-neg-02-c',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'negociation',
    sourceFr: 'Pouvez-vous faire un bon prix d’ami ?',
    sourceAliases: ['fais un prix d’ami', 'diminue un peu le prix', 'faites une réduction'],
    register: 'Courant',
    translation: 'Nge lenda kulumusa ntalu fyoti ?',
    pronunciation: 'Ngué lén-da kou-lou-mou-sa nta-lou fyo-ti ?',
    culturalNote:
      'Formule courtoise pour négocier une petite baisse de prix.',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-tra-01-c',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'transport',
    sourceFr: 'Où est la station de bus ?',
    sourceAliases: ['où prendre le bus', 'je cherche l’arrêt de bus'],
    register: 'Courant',
    translation: 'Esika ya bus kele wapi ?',
    pronunciation: 'É-si-ka ya bous ké-lé wa-pi ?',
    culturalNote:
      'Compris à Pointe-Noire, Dolisie et sur l’axe Sud Congo.',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-tra-02-c',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'transport',
    sourceFr: 'Arrêtez-vous ici s’il vous plaît',
    sourceAliases: ['arrête ici', 'je descends ici', 'stop ici'],
    register: 'Courant',
    translation: 'Telama awa, mbote',
    pronunciation: 'Té-la-ma a-wa, mbo-té',
    culturalNote:
      'Pour demander au chauffeur de s’arrêter à l’endroit souhaité.',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-pay-01-c',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'mobile_money',
    sourceFr: 'Je vais payer par Mobile Money',
    sourceAliases: ['je paie par mobile money', 'je paye en mobile money'],
    register: 'Courant',
    translation: 'Mono ke futa na Mobile Money',
    pronunciation: 'Mo-no ké fou-ta na Mo-ba-il Mo-ni',
    culturalNote:
      'Annonce simple pour régler en FCFA via MTN MoMo ou Airtel Money.',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-san-01-c',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'sante',
    sourceFr: 'J’ai besoin d’un médecin',
    sourceAliases: ['où est l’hôpital', 'je suis malade', 'je ne me sens pas bien'],
    register: 'Courant',
    translation: 'Mono kele na mfunu ya munganga',
    pronunciation: 'Mo-no ké-lé na mfou-nou ya moun-gan-ga',
    culturalNote:
      'Phrase utile en pharmacie, au centre de santé ou en cas d’urgence.',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-fam-01-c',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'famille',
    sourceFr: 'Comment va la famille ?',
    sourceAliases: ['la famille va bien', 'comment vont tes parents'],
    register: 'Courant',
    translation: 'Dibuta kele mbote ?',
    pronunciation: 'Di-bou-ta ké-lé mbo-té ?',
    culturalNote:
      'Demander des nouvelles de la famille renforce la convivialité.',
    region: 'Pointe-Noire / Sud Congo',
  },
  {
    id: 'mkw-adm-01-f',
    langCode: 'mkw',
    langLabel: 'Kituba (Munukutuba)',
    category: 'administration',
    sourceFr: 'Pouvez-vous m’aider s’il vous plaît ?',
    sourceAliases: ['aidez-moi', 'j’ai besoin d’aide', 'pouvez-vous m’orienter'],
    register: 'Formel',
    translation: 'Beno lenda sadisa mono ?',
    pronunciation: 'Bé-no lén-da sa-di-sa mo-no ?',
    culturalNote:
      'Formule respectueuse pour un guichet, un bureau ou un échange formel.',
    region: 'Pointe-Noire / Sud Congo',
  },
];

function normalizeMatchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[.,!?;:«»"()[\]{}…]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOPWORDS = new Set([
  'le',
  'la',
  'les',
  'un',
  'une',
  'des',
  'du',
  'de',
  'd',
  'et',
  'ou',
  'a',
  'au',
  'aux',
  'en',
  'na',
  'ya',
  'est',
  'ce',
  'cet',
  'cette',
  'ces',
  'je',
  'tu',
  'il',
  'on',
  'nous',
  'vous',
  'me',
  'te',
  'se',
  'mon',
  'ma',
  'ton',
  'ta',
  'votre',
  'pour',
  'par',
  'sur',
  'dans',
  'sil',
  'plait',
  'ca',
]);

function extractContentTokens(text: string): string[] {
  const tokens = normalizeMatchText(text)
    .replace(/'/g, ' ')
    .split(' ')
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
  return Array.from(new Set(tokens));
}

export function resolveHybridLangCode(targetLang?: string): 'lin-bz' | 'mkw' | null {
  const norm = normalizeMatchText(targetLang || '');
  if (!norm) return null;
  if (norm === 'lin' || norm === 'lin-bz' || norm.includes('lingala')) {
    return 'lin-bz';
  }
  if (norm === 'mkw' || norm.includes('kituba') || norm.includes('munukutuba')) {
    return 'mkw';
  }
  return null;
}

export function getHybridBaseCounts(): { total: number; lingala: number; kituba: number } {
  let lingala = 0;
  let kituba = 0;
  for (const e of HYBRID_PILOT_ENTRIES) {
    if (e.langCode === 'lin-bz') lingala += 1;
    else if (e.langCode === 'mkw') kituba += 1;
  }
  return { total: HYBRID_PILOT_ENTRIES.length, lingala, kituba };
}

export function getHybridEntriesForLang(
  targetLang?: string,
  category?: HybridCategoryId | 'all'
): HybridLexiconEntry[] {
  const code = resolveHybridLangCode(targetLang);
  if (!code) return [];
  return HYBRID_PILOT_ENTRIES.filter(
    (entry) => entry.langCode === code && (!category || category === 'all' || entry.category === category)
  );
}

export interface HybridLookupResult {
  level: 'exact' | 'close' | 'none';
  entry: HybridLexiconEntry | null;
  score: number;
  registerMatched: boolean;
  references: HybridLexiconEntry[];
}

/**
 * Recherche hybride en 3 niveaux :
 * - Niveau 1 (`exact`) : correspondance exacte avec une fiche pilote vérifiée (instantané, hors ligne).
 * - Niveau 2 (`close`) : expression proche du socle pilote (utile hors ligne ou comme repère).
 * - Niveau 3 (`references`) : fiches pertinentes de la langue cible transmises à AFRI IA comme référence.
 */
export function lookupHybridBase(params: {
  text: string;
  targetLang: string;
  register: VoiceTranslationRegister;
  maxReferences?: number;
}): HybridLookupResult {
  const langCode = resolveHybridLangCode(params.targetLang);
  if (!langCode) {
    return { level: 'none', entry: null, score: 0, registerMatched: false, references: [] };
  }

  const normQuery = normalizeMatchText(params.text);
  if (!normQuery) {
    return { level: 'none', entry: null, score: 0, registerMatched: false, references: [] };
  }

  const langEntries = HYBRID_PILOT_ENTRIES.filter((e) => e.langCode === langCode);
  const queryTokens = extractContentTokens(normQuery);

  // Niveau 1 : correspondance exacte (priorité au registre demandé)
  const exactSameReg = langEntries.find((entry) => {
    if (entry.register !== params.register) return false;
    const candidates = [entry.sourceFr, ...entry.sourceAliases].map(normalizeMatchText);
    return candidates.includes(normQuery);
  });
  if (exactSameReg) {
    return {
      level: 'exact',
      entry: exactSameReg,
      score: 1,
      registerMatched: true,
      references: [exactSameReg],
    };
  }

  const exactAnyReg = langEntries.find((entry) => {
    const candidates = [entry.sourceFr, ...entry.sourceAliases].map(normalizeMatchText);
    return candidates.includes(normQuery);
  });
  if (exactAnyReg) {
    return {
      level: 'exact',
      entry: exactAnyReg,
      score: 0.98,
      registerMatched: false,
      references: [exactAnyReg],
    };
  }

  // Score de proximité pour Niveau 2 (close) & Niveau 3 (references RAG)
  const scored = langEntries.map((entry) => {
    const allPhrases = [entry.sourceFr, ...entry.sourceAliases];
    let bestScore = 0;
    for (const phrase of allPhrases) {
      const pNorm = normalizeMatchText(phrase);
      if (!pNorm) continue;
      const pTokens = extractContentTokens(pNorm);
      if (queryTokens.length === 0 || pTokens.length === 0) continue;
      const setP = new Set(pTokens);
      let shared = 0;
      for (const qt of queryTokens) {
        if (setP.has(qt)) shared += 1;
      }
      if (shared === 0) continue;
      const jaccard = shared / new Set([...queryTokens, ...pTokens]).size;
      const containment = shared / Math.min(queryTokens.length, pTokens.length);
      const combined = jaccard * 0.65 + containment * 0.35;
      if (combined > bestScore) bestScore = combined;
    }
    const registerBoost = entry.register === params.register ? 0.06 : 0;
    return { entry, rawScore: bestScore, totalScore: bestScore + registerBoost };
  });

  scored.sort((a, b) => b.totalScore - a.totalScore);

  const maxRefs = params.maxReferences ?? 5;
  const relevantRefs = scored
    .filter((s) => s.rawScore > 0)
    .slice(0, maxRefs)
    .map((s) => s.entry);

  // Complète avec les salutations/expressions clés du même registre si peu de mots communs
  const references: HybridLexiconEntry[] = [...relevantRefs];
  if (references.length < Math.min(3, maxRefs)) {
    const sameRegFallback = langEntries.filter(
      (e) => e.register === params.register && !references.some((r) => r.id === e.id)
    );
    for (const item of sameRegFallback) {
      if (references.length >= Math.min(4, maxRefs)) break;
      references.push(item);
    }
  }

  const best = scored[0];
  if (best && best.rawScore >= 0.62 && queryTokens.length >= 2) {
    return {
      level: 'close',
      entry: best.entry,
      score: Math.min(0.95, Number(best.rawScore.toFixed(2))),
      registerMatched: best.entry.register === params.register,
      references,
    };
  }

  return {
    level: 'none',
    entry: null,
    score: best ? Number(best.rawScore.toFixed(2)) : 0,
    registerMatched: false,
    references,
  };
}

/**
 * Formate les fiches pilotes pertinentes en bloc de référence compact pour guider AFRI IA
 * côté serveur (approche hybride / RAG lexical sans dépasser le budget de tokens).
 */
export function buildHybridReferenceContext(params: {
  text: string;
  targetLang: string;
  register: VoiceTranslationRegister;
  maxReferences?: number;
}): { contextText: string; referenceCount: number } {
  const result = lookupHybridBase({
    text: params.text,
    targetLang: params.targetLang,
    register: params.register,
    maxReferences: params.maxReferences ?? 5,
  });

  if (result.references.length === 0) {
    return { contextText: '', referenceCount: 0 };
  }

  const lines = result.references.map(
    (entry) =>
      `- [${entry.register}] "${entry.sourceFr}" -> "${entry.translation}" (prononciation : "${entry.pronunciation}")`
  );

  return {
    contextText: lines.join('\n'),
    referenceCount: result.references.length,
  };
}
