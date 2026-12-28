/**
 * Logique pure pour le module 06. AFRI BUSINESS :
 * - Liste officielle des 9 arrondissements de Brazzaville
 * - Filtrage de l'annuaire & catalogue FCFA
 * - Calcul et formatage des devis proforma (FCFA)
 * - Construction des requêtes et nettoyage texte brut pour l'Assistant Commercial AFRI IA
 */

import type { BusinessListing } from '../data/seedData';
import { AFRICA_AI_ANTI_HALLUCINATION_RULE, cleanAiPlainTextResponse } from './africaAiHelpers';
import { formatFcfa, getCategoryCapabilities, type UserCategory } from './ecosystem';

export function canAccessAdminModerationTools(userCategory: UserCategory): boolean {
  return userCategory === 'Administrateur' && getCategoryCapabilities(userCategory).canModerateEcosystem;
}

export const BRAZZAVILLE_ARRONDISSEMENTS = [
  'Poto-Poto',
  'Bacongo',
  'Moungali',
  'Ouenzé',
  'Talangaï',
  'Mfilou',
  'Madibou',
  'Djiri',
  'Makélékélé',
] as const;

export type BrazzavilleArrondissement = (typeof BRAZZAVILLE_ARRONDISSEMENTS)[number];

export const BUSINESS_LISTINGS_STORAGE_KEY = 'aa_business_listings_v1';

export interface ProformaLineItem {
  id: string;
  designation: string;
  quantity: number;
  unitPriceFcfa: number;
}

export interface ProformaTotals {
  lineTotals: Array<ProformaLineItem & { lineTotalFcfa: number }>;
  subtotalFcfa: number;
  discountFcfa: number;
  netTotalFcfa: number;
}

export interface ProformaDocumentInput {
  reference: string;
  dateLabel: string;
  validityDays: number;
  companyName: string;
  companyPhone?: string;
  companyDistrict?: string;
  clientName: string;
  clientContact?: string;
  notes?: string;
  items: ProformaLineItem[];
  discountFcfa?: number;
}

export type BusinessAssistantSubtype = 'whatsapp_ad' | 'negotiation' | 'partnership';

function normalizeToken(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterBusinessListings(
  listings: BusinessListing[],
  districtFilter: string,
  query = ''
): BusinessListing[] {
  const normDistrict = normalizeToken(districtFilter || 'tous');
  const terms = normalizeToken(query).split(/\s+/).filter(Boolean);

  return listings.filter((item) => {
    const matchesDistrict =
      !districtFilter ||
      normDistrict === 'tous' ||
      normalizeToken(item.district) === normDistrict;
    if (!matchesDistrict) return false;

    if (!terms.length) return true;

    const haystack = [
      item.name,
      item.category,
      item.district,
      item.description,
      item.priceLabel,
      ...(item.products ?? []).map((p) => p.name),
    ]
      .map((v) => normalizeToken(v || ''))
      .join(' ');

    return terms.every((t) => haystack.includes(t));
  });
}

export function calculateProformaTotals(
  items: ProformaLineItem[],
  discountFcfa = 0
): ProformaTotals {
  const lineTotals = items.map((item) => {
    const safeQty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    const safePrice = Math.max(0, Math.round(Number(item.unitPriceFcfa) || 0));
    return {
      ...item,
      quantity: safeQty,
      unitPriceFcfa: safePrice,
      lineTotalFcfa: safeQty * safePrice,
    };
  });

  const subtotalFcfa = lineTotals.reduce((acc, row) => acc + row.lineTotalFcfa, 0);
  const rawDiscount = Math.max(0, Math.round(Number(discountFcfa) || 0));
  const safeDiscount = Math.min(subtotalFcfa, rawDiscount);
  const netTotalFcfa = Math.max(0, subtotalFcfa - safeDiscount);

  return {
    lineTotals,
    subtotalFcfa,
    discountFcfa: safeDiscount,
    netTotalFcfa,
  };
}

export function formatProformaShareText(doc: ProformaDocumentInput): string {
  const totals = calculateProformaTotals(doc.items, doc.discountFcfa ?? 0);
  const validItems = totals.lineTotals.filter(
    (row) => row.designation.trim() && row.quantity > 0
  );

  const lines: string[] = [
    `DEVIS PROFORMA - ${doc.reference}`,
    `Date : ${doc.dateLabel} (Validite : ${Math.max(1, doc.validityDays || 15)} jours)`,
    `Emetteur : ${doc.companyName.trim() || 'Entreprise Brazzaville'}${
      doc.companyDistrict ? ` (${doc.companyDistrict}, Brazzaville)` : ''
    }${doc.companyPhone ? ` - Tel : ${doc.companyPhone}` : ''}`,
    `Client : ${doc.clientName.trim() || 'Client'}${
      doc.clientContact ? ` (${doc.clientContact})` : ''
    }`,
    '',
    'Articles / Prestations :',
  ];

  if (validItems.length === 0) {
    lines.push('- Aucun article saisi');
  } else {
    validItems.forEach((row, idx) => {
      lines.push(
        `${idx + 1}. ${row.designation.trim()} | Qte : ${row.quantity} x ${formatFcfa(
          row.unitPriceFcfa
        )} = ${formatFcfa(row.lineTotalFcfa)}`
      );
    });
  }

  lines.push('');
  if (totals.discountFcfa > 0) {
    lines.push(`Sous-total : ${formatFcfa(totals.subtotalFcfa)}`);
    lines.push(`Remise : - ${formatFcfa(totals.discountFcfa)}`);
  }
  lines.push(`TOTAL NET A PAYER : ${formatFcfa(totals.netTotalFcfa)}`);

  if (doc.notes && doc.notes.trim()) {
    lines.push('', `Conditions : ${cleanAiPlainTextResponse(doc.notes.trim())}`);
  }

  lines.push('', 'Genere via AFRINEXIA - Module 04. AFRI BUSINESS');

  return cleanAiPlainTextResponse(lines.join('\n'));
}

export const BUSINESS_ASSISTANT_HEADER = 'AFRINEXIA - Module 04. AFRI BUSINESS';
export const BUSINESS_ASSISTANT_SIGNATURE = BUSINESS_ASSISTANT_HEADER;
export const BUSINESS_ASSISTANT_CALL_TO_ACTION =
  'Contactez-nous dès maintenant par message ou par appel pour passer votre commande, réserver ou demander un devis proforma officiel.';
export const BUSINESS_ASSISTANT_CLOSING_SIGNATURE =
  "AFRINEXIA, l'innovation au cœur de votre activité.";

const BANNED_TELESHOPPING_PATTERNS: RegExp[] = [
  /satisfaction\s+garantie\s+[àa]\s+chaque\s+bouch[ée]e[!.]?/gi,
  /r[ée]galez[- ]vous\s+[àa]\s+petit\s+prix[!.]?/gi,
  /voyage\s+culinaire[!.]?/gi,
];

function formatAssistantZones(district?: string): {
  hookZone: string;
  deliveryZone: string;
} {
  const raw = (district ?? '').trim();
  const normalized = normalizeToken(raw);
  if (!raw || normalized === 'tout brazzaville' || normalized === 'brazzaville') {
    return {
      hookZone: 'Brazzaville',
      deliveryZone: 'Tous les arrondissements, Brazzaville',
    };
  }
  const withoutCity = raw.replace(/,?\s*brazzaville$/i, '').trim() || raw;
  const fullZone = `${withoutCity}, Brazzaville`;
  return {
    hookZone: fullZone,
    deliveryZone: fullZone,
  };
}

function formatOfficialPriceLabel(priceText?: string): string {
  const raw = (priceText ?? '').trim();
  if (!raw) return 'Sur demande (FCFA)';
  const withoutCurrency = raw.replace(/\s*f\s*cfa$/i, '').trim();
  if (!withoutCurrency) return 'Sur demande (FCFA)';
  return `${withoutCurrency} FCFA`;
}

export function buildBusinessAssistantPrompt(
  subtype: BusinessAssistantSubtype,
  details: {
    offerTitle: string;
    quantity?: number | string;
    priceText?: string;
    district?: string;
    extraContext?: string;
  }
): string {
  const offer = details.offerTitle.trim() || 'Offre commerciale locale';
  const parsedQty = Math.max(1, Math.floor(Number(details.quantity) || 1));
  const qtyText =
    parsedQty > 1 ? `${parsedQty} unités disponibles` : 'Disponible immédiatement (1 unité)';
  const officialPrice = formatOfficialPriceLabel(details.priceText);
  const { hookZone, deliveryZone } = formatAssistantZones(details.district);
  const extra = details.extraContext?.trim()
    ? `Informations saisies par l'utilisateur : ${details.extraContext.trim()}`
    : '';

  const subtypeFocus =
    subtype === 'whatsapp_ad'
      ? 'Contexte : annonce commerciale directe pour WhatsApp et Facebook.'
      : subtype === 'negotiation'
        ? 'Contexte : réponse structurée et courtoise pour une négociation commerciale (précise les conditions tarifaires ou de volume dans les puces factuelles).'
        : 'Contexte : présentation professionnelle pour un partenariat ou une distribution locale (précise les modalités de collaboration dans les puces factuelles).';

  return [
    subtypeFocus,
    `Produit ou service saisi : ${offer}`,
    `Quantité saisie : ${parsedQty}`,
    `Tarif saisi : ${officialPrice}`,
    `Zone saisie : ${deliveryZone}`,
    extra,
    `Tu DOIS respecter OBLIGATOIREMENT cette structure exacte ligne par ligne (sans écrire les numéros d'étape 1., 2., 3. ni de titres de section) :`,
    BUSINESS_ASSISTANT_HEADER,
    `Votre partenaire de confiance pour vos besoins à ${hookZone}.`,
    `Offre disponible : ${offer}`,
    `- [Caractéristique principale ou composition réelle du produit/service basée uniquement sur la saisie]`,
    `- [Qualité, préparation ou état du produit]`,
    `- [Quantité ou disponibilité exacte : ${qtyText}]`,
    `- Tarif officiel : ${officialPrice}`,
    `- Zone de retrait / Livraison : ${deliveryZone}`,
    BUSINESS_ASSISTANT_CALL_TO_ACTION,
    BUSINESS_ASSISTANT_CLOSING_SIGNATURE,
    `Règles strictes :`,
    `- Liste factuelle de 4 à 5 tirets (- ) uniquement, sans aucune invention.`,
    `- Conserve tous les accents français (é, è, ê, à, ç, ù).`,
    `- Interdis absolument les phrases creuses de téléachat (« satisfaction garantie à chaque bouchée », « régalez-vous à petit prix », « voyage culinaire »).`,
    `- N'utilise aucun astérisque (** ou *) ni aucun symbole Markdown (#, _, \`\`).`,
    AFRICA_AI_ANTI_HALLUCINATION_RULE,
  ]
    .filter(Boolean)
    .join('\n');
}

export function sanitizeBusinessOutput(text: string): string {
  let cleaned = cleanAiPlainTextResponse(text)
    .replace(/^([ \t]*)•[ \t]+/gm, '$1- ')
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
    .replace(/[`_]{1,3}/g, (match) => (match.startsWith('`') ? '' : match.length >= 2 ? '' : match));

  for (const pattern of BANNED_TELESHOPPING_PATTERNS) {
    cleaned = cleaned.replace(pattern, '');
  }

  return cleaned
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export interface BusinessAssistantFormatContext {
  offerTitle?: string;
  quantity?: number | string;
  priceText?: string;
  district?: string;
}

function isStructuralEchoLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  return (
    lower.includes('afrinexia - module 04') ||
    lower.includes('afrinexia - module 06') ||
    lower.startsWith('votre partenaire de confiance') ||
    lower.startsWith('offre disponible :') ||
    lower.startsWith('contactez-nous dès maintenant') ||
    lower.startsWith("afrinexia, l'innovation au cœur") ||
    lower.startsWith('afrinexia, l’innovation au cœur')
  );
}

export function formatBusinessAssistantOutput(
  text: string,
  context?: BusinessAssistantFormatContext
): string {
  const cleaned = sanitizeBusinessOutput(text)
    .replace(/AFRINEXIA\s*[-–—]\s*(?:Module\s*)?06\.?\s*AFRI BUSINESS/gi, BUSINESS_ASSISTANT_HEADER)
    .replace(/\bModule\s*06\.?\s*AFRI BUSINESS\b/gi, 'Module 04. AFRI BUSINESS')
    .trim();

  if (!cleaned) return '';

  const rawLines = cleaned
    .split('\n')
    .map((line) =>
      line
        .trim()
        .replace(/^(?:[1-6]\.\s*)?(?:En-tête|Accroche professionnelle|Titre de l['’]offre|Appel à l['’]action professionnel|Signature)\s*:\s*/i, '')
        .trim()
    )
    .filter(Boolean);

  const { hookZone, deliveryZone } = formatAssistantZones(context?.district);
  const hookLine = context?.district !== undefined
    ? `Votre partenaire de confiance pour vos besoins à ${hookZone}.`
    : rawLines.find((l) => /^votre partenaire de confiance/i.test(l)) ??
      `Votre partenaire de confiance pour vos besoins à ${hookZone}.`;

  const extractedOfferLine = rawLines.find((l) => /^offre disponible\s*:/i.test(l));
  const offerTitle = context?.offerTitle?.trim();
  const titleLine = offerTitle
    ? `Offre disponible : ${offerTitle}`
    : extractedOfferLine ?? `Offre disponible : ${rawLines.find((l) => !isStructuralEchoLine(l) && !l.startsWith('- ')) || 'Offre commerciale locale'}`;

  const bullets: string[] = [];
  for (const line of rawLines) {
    if (/^[-–—•]\s+/.test(line)) {
      const content = line.replace(/^[-–—•]\s+/, '').trim();
      if (content && !isStructuralEchoLine(content)) {
        bullets.push(`- ${content}`);
      }
    }
  }

  // Si l'IA a fourni des lignes factuelles sans tiret entre le titre et le CTA, on les récupère proprement
  if (bullets.length === 0) {
    for (const line of rawLines) {
      if (!isStructuralEchoLine(line) && line !== titleLine) {
        bullets.push(`- ${line}`);
      }
    }
  }

  const parsedQty = Math.max(1, Math.floor(Number(context?.quantity) || 1));
  const hasPriceInput = Boolean(context?.priceText && context.priceText.trim());
  const officialPrice = formatOfficialPriceLabel(context?.priceText);

  const normalizedBullets = bullets.slice(0, 5);

  if (hasPriceInput) {
    const priceIdx = normalizedBullets.findIndex((b) => /^-?\s*tarif officiel\s*:/i.test(b));
    const exactPriceBullet = `- Tarif officiel : ${officialPrice}`;
    if (priceIdx >= 0) {
      normalizedBullets[priceIdx] = exactPriceBullet;
    } else if (normalizedBullets.length < 5) {
      normalizedBullets.push(exactPriceBullet);
    } else {
      normalizedBullets[normalizedBullets.length - 1] = exactPriceBullet;
    }
  }

  if (context?.district !== undefined) {
    const zoneIdx = normalizedBullets.findIndex((b) => /^-?\s*zone de retrait\s*\/?\s*livraison\s*:/i.test(b));
    const exactZoneBullet = `- Zone de retrait / Livraison : ${deliveryZone}`;
    if (zoneIdx >= 0) {
      normalizedBullets[zoneIdx] = exactZoneBullet;
    } else if (normalizedBullets.length < 5) {
      normalizedBullets.push(exactZoneBullet);
    } else {
      normalizedBullets[normalizedBullets.length - 1] = exactZoneBullet;
    }
  }

  // Garantir au moins 4 tirets factuels basés uniquement sur les données saisies si la réponse IA était trop courte
  const fallbackPool = [
    `- Produit ou service : ${offerTitle || titleLine.replace(/^Offre disponible\s*:\s*/i, '')}`,
    `- Disponibilité : ${parsedQty > 1 ? `${parsedQty} unités disponibles` : 'Disponible sur commande ou retrait immédiat'}`,
    `- Tarif officiel : ${officialPrice}`,
    `- Zone de retrait / Livraison : ${deliveryZone}`,
  ];
  for (const fallbackBullet of fallbackPool) {
    if (normalizedBullets.length >= 4) break;
    const prefix = fallbackBullet.split(':')[0].toLowerCase();
    if (!normalizedBullets.some((b) => b.toLowerCase().startsWith(prefix))) {
      normalizedBullets.push(fallbackBullet);
    }
  }

  return [
    BUSINESS_ASSISTANT_HEADER,
    hookLine,
    '',
    titleLine,
    ...normalizedBullets.slice(0, 5),
    '',
    BUSINESS_ASSISTANT_CALL_TO_ACTION,
    '',
    BUSINESS_ASSISTANT_CLOSING_SIGNATURE,
  ].join('\n');
}

export function parseFcfaInputAmount(priceText: string): number {
  const match = (priceText || '').match(/\d[\d\s.,]*/);
  if (!match) return 0;
  const digits = match[0].replace(/[^\d]/g, '');
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function buildProformaDraftFromAssistant(input: {
  offerTitle: string;
  quantity: number | string;
  priceText: string;
  district: string;
}): {
  designation: string;
  quantity: number;
  unitPriceFcfa: number;
  district: BrazzavilleArrondissement;
} {
  const designation = input.offerTitle.trim() || 'Article / Prestation';
  const quantity = Math.max(1, Math.floor(Number(input.quantity) || 1));
  const unitPriceFcfa = parseFcfaInputAmount(input.priceText);
  const isValidDistrict = (BRAZZAVILLE_ARRONDISSEMENTS as readonly string[]).includes(
    input.district
  );
  const district: BrazzavilleArrondissement = isValidDistrict
    ? (input.district as BrazzavilleArrondissement)
    : 'Poto-Poto';

  return {
    designation,
    quantity,
    unitPriceFcfa,
    district,
  };
}

export interface BusinessStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function getBusinessOriginBadge(
  listing: Pick<BusinessListing, 'id' | 'isUserAdded' | 'verified'>,
  approvedIds: string[] = []
): 'Vérifié' | 'Ajouté par utilisateur' | 'Exemple Démo' {
  const isUser = Boolean(listing.isUserAdded || listing.id.startsWith('biz-local-'));
  if ((isUser && listing.verified) || approvedIds.includes(listing.id)) {
    return 'Vérifié';
  }
  if (isUser) {
    return 'Ajouté par utilisateur';
  }
  return 'Exemple Démo';
}

export function loadCustomBusinessListings(
  storage: BusinessStorageLike | null
): BusinessListing[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(BUSINESS_LISTINGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is BusinessListing =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          typeof item.district === 'string' &&
          typeof item.description === 'string'
      )
      .map((item) => ({
        ...item,
        verified: Boolean(item.verified),
        isUserAdded: true,
      }));
  } catch {
    return [];
  }
}

export function saveCustomBusinessListings(
  storage: BusinessStorageLike | null,
  customListings: BusinessListing[]
): void {
  if (!storage) return;
  try {
    const normalized = customListings.slice(0, 40).map((item) => ({
      ...item,
      verified: Boolean(item.verified),
      isUserAdded: true,
    }));
    storage.setItem(BUSINESS_LISTINGS_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage quota errors
  }
}

export const BUSINESS_QUOTES_SENT_STORAGE_KEY = 'aa_business_quotes_sent_v1';
export const BUSINESS_MODERATION_LOG_KEY = 'aa_business_moderation_log_v1';
export const BUSINESS_MODERATION_TRASH_KEY = 'aa_business_moderation_trash_v1';

export interface SentQuoteRequest {
  id: string;
  target: string;
  district: string;
  need: string;
  time: string;
}

export interface BusinessModerationLogEntry {
  id: string;
  businessId: string;
  businessName: string;
  district: string;
  action: 'rejet_admin' | 'restauration_admin';
  actor: string;
  timestamp: string;
}

export interface TrashedBusinessListing {
  listing: BusinessListing;
  removedAt: string;
  removedBy: 'Administrateur';
}

export function loadSentQuotes(storage: BusinessStorageLike | null): SentQuoteRequest[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(BUSINESS_QUOTES_SENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (q): q is SentQuoteRequest =>
        Boolean(q) &&
        typeof q.id === 'string' &&
        typeof q.target === 'string' &&
        typeof q.need === 'string'
    );
  } catch {
    return [];
  }
}

export function saveSentQuotes(
  storage: BusinessStorageLike | null,
  quotes: SentQuoteRequest[]
): void {
  if (!storage) return;
  try {
    storage.setItem(BUSINESS_QUOTES_SENT_STORAGE_KEY, JSON.stringify(quotes.slice(0, 40)));
  } catch {
    // ignore
  }
}

export function removeSentQuoteById(
  quotes: SentQuoteRequest[],
  id: string
): SentQuoteRequest[] {
  return quotes.filter((q) => q.id !== id);
}

export function sanitizeModerationDistrict(district: string): string {
  return (district || '').replace(/[()]/g, '').trim() || 'Brazzaville';
}

export function formatBusinessModerationLine(
  entry: Pick<BusinessModerationLogEntry, 'timestamp' | 'businessName' | 'district'> & {
    action?: BusinessModerationLogEntry['action'];
  }
): string {
  const cleanName = (entry.businessName || '').trim();
  const cleanDistrict = sanitizeModerationDistrict(entry.district);
  const verb = entry.action === 'restauration_admin' ? 'restauré' : 'retiré';
  return `${entry.timestamp} · ${cleanName} (${cleanDistrict}) ${verb} par Administrateur.`;
}

export function loadBusinessModerationLog(
  storage: BusinessStorageLike | null
): BusinessModerationLogEntry[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(BUSINESS_MODERATION_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry): entry is BusinessModerationLogEntry =>
          Boolean(entry) &&
          typeof entry.id === 'string' &&
          typeof entry.businessName === 'string'
      )
      .map((entry) => ({
        ...entry,
        businessName: entry.businessName.trim(),
        district: sanitizeModerationDistrict(entry.district),
        action: entry.action === 'restauration_admin' ? 'restauration_admin' : 'rejet_admin',
        actor: 'Administrateur',
      }));
  } catch {
    return [];
  }
}

export function appendBusinessModerationLog(
  storage: BusinessStorageLike | null,
  input: Omit<BusinessModerationLogEntry, 'id' | 'timestamp' | 'actor'> & { actor?: string }
): BusinessModerationLogEntry[] {
  const existing = loadBusinessModerationLog(storage);
  const now = new Date();
  const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
  const entry: BusinessModerationLogEntry = {
    id: `bmod-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp,
    businessId: input.businessId,
    businessName: input.businessName.trim(),
    district: sanitizeModerationDistrict(input.district),
    action: input.action,
    actor: 'Administrateur',
  };
  const next = [entry, ...existing].slice(0, 60);
  if (storage) {
    try {
      storage.setItem(BUSINESS_MODERATION_LOG_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function loadBusinessModerationTrash(
  storage: BusinessStorageLike | null
): TrashedBusinessListing[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(BUSINESS_MODERATION_TRASH_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is TrashedBusinessListing =>
        Boolean(item) &&
        Boolean(item.listing) &&
        typeof item.listing.id === 'string' &&
        typeof item.listing.name === 'string'
    );
  } catch {
    return [];
  }
}

export function saveBusinessModerationTrash(
  storage: BusinessStorageLike | null,
  items: TrashedBusinessListing[]
): void {
  if (!storage) return;
  try {
    storage.setItem(BUSINESS_MODERATION_TRASH_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {
    // ignore
  }
}

export function addBusinessToModerationTrash(
  storage: BusinessStorageLike | null,
  listing: BusinessListing,
  removedAt?: string
): TrashedBusinessListing[] {
  const existing = loadBusinessModerationTrash(storage).filter(
    (item) => item.listing.id !== listing.id
  );
  const now = new Date();
  const timestamp =
    removedAt ||
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
  const entry: TrashedBusinessListing = {
    listing: { ...listing },
    removedAt: timestamp,
    removedBy: 'Administrateur',
  };
  const next = [entry, ...existing].slice(0, 60);
  saveBusinessModerationTrash(storage, next);
  return next;
}

export function removeBusinessFromModerationTrash(
  storage: BusinessStorageLike | null,
  businessId: string
): TrashedBusinessListing[] {
  const next = loadBusinessModerationTrash(storage).filter(
    (item) => item.listing.id !== businessId
  );
  saveBusinessModerationTrash(storage, next);
  return next;
}

export function generateFreshProformaRef(previousRef?: string): string {
  const year = new Date().getFullYear();
  let suffix = String(Math.floor(1000 + Math.random() * 9000));
  let candidate = `PF-${year}-${suffix}`;
  if (previousRef && candidate === previousRef) {
    suffix = String(((Number(suffix) + 137) % 9000) + 1000);
    candidate = `PF-${year}-${suffix}`;
  }
  return candidate;
}

export function createBlankProformaDraft(previousRef?: string): {
  reference: string;
  validityDays: number;
  companyName: string;
  companyDistrict: BrazzavilleArrondissement;
  companyPhone: string;
  clientName: string;
  clientContact: string;
  discountFcfa: number;
  notes: string;
  items: ProformaLineItem[];
} {
  return {
    reference: generateFreshProformaRef(previousRef),
    validityDays: 15,
    companyName: '',
    companyDistrict: 'Poto-Poto',
    companyPhone: '',
    clientName: '',
    clientContact: '',
    discountFcfa: 0,
    notes: '',
    items: [
      {
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        designation: '',
        quantity: 1,
        unitPriceFcfa: 0,
      },
    ],
  };
}

