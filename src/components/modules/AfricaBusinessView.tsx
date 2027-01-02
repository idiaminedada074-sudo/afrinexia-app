import { useState, useEffect } from 'react';
import {
  Building2,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Share2,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react';
import {
  BUSINESS_IMAGE_PATH,
  SEED_BUSINESSES,
  type BusinessListing,
} from '../../data/seedData';
import { UpcomingFeatureModal } from '../UpcomingFeatureModal';
import { callAfricaAiAgent } from '../../utils/africaAiClient';
import {
  addBusinessToModerationTrash,
  appendBusinessModerationLog,
  BRAZZAVILLE_ARRONDISSEMENTS,
  buildBusinessAssistantPrompt,
  buildProformaDraftFromAssistant,
  calculateProformaTotals,
  canAccessAdminModerationTools,
  createBlankProformaDraft,
  filterBusinessListings,
  formatBusinessAssistantOutput,
  formatProformaShareText,
  getBusinessOriginBadge,
  loadBusinessModerationLog,
  loadBusinessModerationTrash,
  loadCustomBusinessListings,
  loadSentQuotes,
  removeBusinessFromModerationTrash,
  removeSentQuoteById,
  sanitizeBusinessOutput,
  sanitizeModerationDistrict,
  saveCustomBusinessListings,
  saveSentQuotes,
  type BusinessAssistantSubtype,
  type BusinessModerationLogEntry,
  type ProformaLineItem,
  type SentQuoteRequest,
  type TrashedBusinessListing,
} from '../../utils/businessHelpers';
import { formatFcfa, type UserCategory } from '../../utils/ecosystem';
import {
  appendAuditLog,
  deleteBusinessListing,
  loadBusinessModerationState,
  restoreBusinessListing,
} from '../../utils/managementHelpers';
import { getSafeLocalStorage } from '../../utils/sessionPrefs';

type BusinessTab = 'annuaire' | 'proforma' | 'assistant';

interface AfricaBusinessPanelProps {
  ecoMode: boolean;
  isOffline: boolean;
  userCategory?: UserCategory;
  userName?: string;
  initialTab?: BusinessTab;
  initialAssistResult?: string;
  initialQuotesSent?: SentQuoteRequest[];
}

const BUSINESS_CATEGORIES = [
  'Artisanat & Mode',
  'Alimentation & Gros',
  'Énergie & Équipement',
  'Services Numériques',
  'Artisanat & Bâtiment',
  'Élevage & Alimentation',
  'Agriculture & Détail',
  'Mécanique & Climatisation',
  'Impression & Communication',
  'Commerce & Détail',
];

function createEmptyProformaItem(defaultPrice = 0): ProformaLineItem {
  return {
    id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    designation: '',
    quantity: 1,
    unitPriceFcfa: defaultPrice,
  };
}

export function AfricaBusinessPanel({
  ecoMode,
  isOffline,
  userCategory = 'Particulier',
  userName = 'Visiteur Brazzaville',
  initialTab = 'annuaire',
  initialAssistResult = '',
  initialQuotesSent,
}: AfricaBusinessPanelProps) {
  const [activeTab, setActiveTab] = useState<BusinessTab>(initialTab);
  const isAdmin = canAccessAdminModerationTools(userCategory);

  // --- Onglet 1 : Annuaire & Catalogue (FCFA) ---
  const [customListings, setCustomListings] = useState<BusinessListing[]>(() =>
    loadCustomBusinessListings(getSafeLocalStorage())
  );
  const [approvedIds] = useState<string[]>(
    () => loadBusinessModerationState(getSafeLocalStorage()).approvedIds
  );
  const [infoVerifiedIds] = useState<string[]>(
    () => loadBusinessModerationState(getSafeLocalStorage()).infoVerifiedIds
  );
  const [deletedIds, setDeletedIds] = useState<string[]>(
    () => loadBusinessModerationState(getSafeLocalStorage()).deletedIds
  );
  const [moderationLog, setModerationLog] = useState<BusinessModerationLogEntry[]>(() =>
    loadBusinessModerationLog(getSafeLocalStorage())
  );
  const [trashedListings, setTrashedListings] = useState<TrashedBusinessListing[]>(() =>
    loadBusinessModerationTrash(getSafeLocalStorage())
  );
  const [confirmDeleteOfferId, setConfirmDeleteOfferId] = useState<string | null>(null);

  const allListings: BusinessListing[] = [...customListings, ...SEED_BUSINESSES].filter(
    (b) => !deletedIds.includes(b.id)
  );

  const [districtFilter, setDistrictFilter] = useState<string>('Tous');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);

  const [quoteTarget, setQuoteTarget] = useState<BusinessListing | null>(null);
  const [quoteNeed, setQuoteNeed] = useState<string>('');
  const [quotesSent, setQuotesSent] = useState<SentQuoteRequest[]>(
    () => initialQuotesSent ?? loadSentQuotes(getSafeLocalStorage())
  );

  const [showAddOffer, setShowAddOffer] = useState<boolean>(false);
  const [newName, setNewName] = useState('');
  const [newDistrict, setNewDistrict] = useState<string>('Poto-Poto');
  const [newCategory, setNewCategory] = useState<string>(BUSINESS_CATEGORIES[0]);
  const [newProductName, setNewProductName] = useState('');
  const [newPrice, setNewPrice] = useState('10000');
  const [newPhone, setNewPhone] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [aiDraftingOffer, setAiDraftingOffer] = useState(false);
  const [offerFeedback, setOfferFeedback] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    saveCustomBusinessListings(getSafeLocalStorage(), customListings);
  }, [customListings]);

  useEffect(() => {
    if (!initialQuotesSent) {
      saveSentQuotes(getSafeLocalStorage(), quotesSent);
    }
  }, [quotesSent, initialQuotesSent]);

  const filteredBusinesses = filterBusinessListings(allListings, districtFilter, searchQuery);

  // --- Onglet 2 : Générateur de Devis Proforma (FCFA) ---
  const [proformaRef, setProformaRef] = useState<string>(
    () => `PF-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`
  );
  const [validityDays, setValidityDays] = useState<number>(15);
  const [companyName, setCompanyName] = useState<string>('Atelier Mbongui Textiles & Pagne');
  const [companyDistrict, setCompanyDistrict] = useState<string>('Poto-Poto');
  const [companyPhone, setCompanyPhone] = useState<string>('+242 06 614 22 10');
  const [clientName, setClientName] = useState<string>('');
  const [clientContact, setClientContact] = useState<string>('');
  const [discountFcfa, setDiscountFcfa] = useState<number>(0);
  const [proformaNotes, setProformaNotes] = useState<string>(
    'Paiement accepté en espèces, MTN MoMo ou Airtel Money à la livraison à Brazzaville.'
  );
  const [proformaItems, setProformaItems] = useState<ProformaLineItem[]>([
    {
      id: 'line-1',
      designation: 'Tenue pagne wax sur mesure',
      quantity: 2,
      unitPriceFcfa: 18500,
    },
  ]);
  const [proformaCopied, setProformaCopied] = useState(false);
  const [proformaSharedMsg, setProformaSharedMsg] = useState<string | null>(null);
  const [showUpcomingPayModal, setShowUpcomingPayModal] = useState(false);

  const proformaTotals = calculateProformaTotals(proformaItems, discountFcfa);
  const todayLabel = new Date().toLocaleDateString('fr-FR');
  const proformaPreviewText = formatProformaShareText({
    reference: proformaRef,
    dateLabel: todayLabel,
    validityDays,
    companyName,
    companyPhone,
    companyDistrict,
    clientName,
    clientContact,
    notes: proformaNotes,
    items: proformaItems,
    discountFcfa,
  });

  // --- Onglet 3 : Assistant Commercial (AFRI IA) ---
  const [assistOfferTitle, setAssistOfferTitle] = useState<string>('');
  const [assistQuantity, setAssistQuantity] = useState<number>(1);
  const [assistPrice, setAssistPrice] = useState<string>('');
  const [assistDistrict, setAssistDistrict] = useState<string>('Poto-Poto');
  const [assistContext, setAssistContext] = useState<string>('');
  const [assistMode, setAssistMode] = useState<BusinessAssistantSubtype>('whatsapp_ad');
  const [assistGenerating, setAssistGenerating] = useState<boolean>(false);
  const [assistResult, setAssistResult] = useState<string>(initialAssistResult);
  const [assistError, setAssistError] = useState<string | null>(null);
  const [assistCopied, setAssistCopied] = useState<boolean>(false);

  const handleCopyText = async (text: string, onDone: () => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onDone();
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleOpenProformaFromBusiness = (biz: BusinessListing) => {
    setCompanyName(biz.name);
    setCompanyDistrict(biz.district);
    setCompanyPhone(biz.phone || '');
    const sourceItems: ProformaLineItem[] =
      biz.products && biz.products.length > 0
        ? biz.products.map((p, idx) => ({
            id: `prefill-${biz.id}-${idx}`,
            designation: p.name,
            quantity: 1,
            unitPriceFcfa: p.priceFcfa,
          }))
        : [
            {
              id: `prefill-${biz.id}-0`,
              designation: `${biz.category} — ${biz.priceLabel}`,
              quantity: 1,
              unitPriceFcfa: biz.priceFcfa,
            },
          ];
    setProformaItems(sourceItems);
    setProformaRef(`PF-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`);
    setQuoteTarget(null);
    setActiveTab('proforma');
  };

  const handleAddOffer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newDesc.trim()) return;
    const price = Math.max(100, Math.round(Number(newPrice) || 5000));
    const productTitle = newProductName.trim() || 'Prestation / Produit principal';

    const created: BusinessListing = {
      id: `biz-local-${Date.now()}`,
      name: newName.trim(),
      category: newCategory,
      district: newDistrict,
      city: 'Brazzaville',
      description: sanitizeBusinessOutput(newDesc),
      priceLabel: productTitle,
      priceFcfa: price,
      verified: false,
      isUserAdded: true,
      phone: newPhone.trim() || undefined,
      products: [{ name: productTitle, priceFcfa: price }],
    };

    const nextListings = [created, ...customListings];
    setCustomListings(nextListings);
    saveCustomBusinessListings(getSafeLocalStorage(), nextListings);
    setDistrictFilter('Tous');
    setSearchQuery('');
    setNewName('');
    setNewProductName('');
    setNewPhone('');
    setNewDesc('');
    setShowAddOffer(false);
    setOfferFeedback(`Offre « ${created.name} » sauvegardée sur cet appareil (${created.district}).`);
  };

  const handleAiImproveOfferDesc = async () => {
    if (!newDesc.trim() || isOffline) return;
    setAiDraftingOffer(true);
    setOfferFeedback(null);
    try {
      const data = await callAfricaAiAgent<{ result?: string }>({
        task: 'business_draft',
        input: `${newName || 'Entreprise locale'} (${newDistrict}, Brazzaville) — ${
          newProductName || newCategory
        } (${newPrice} FCFA) : ${newDesc}`,
        ecoMode,
      });
      if (data.result) {
        setNewDesc(sanitizeBusinessOutput(data.result));
      }
    } catch (err) {
      setOfferFeedback(err instanceof Error ? err.message : 'Erreur lors de la rédaction AFRI IA.');
    } finally {
      setAiDraftingOffer(false);
    }
  };

  const handleConfirmDeleteUserOffer = (biz: BusinessListing) => {
    const nextListings = customListings.filter((item) => item.id !== biz.id);
    setCustomListings(nextListings);
    saveCustomBusinessListings(getSafeLocalStorage(), nextListings);
    setConfirmDeleteOfferId(null);
    if (quoteTarget?.id === biz.id) {
      setQuoteTarget(null);
    }
    appendAuditLog(getSafeLocalStorage(), {
      actor: 'Utilisateur',
      category: 'MODÉRATION',
      action: 'Offre retirée par son auteur (04. AFRI BUSINESS)',
      details: `${biz.name} (${sanitizeModerationDistrict(biz.district)})`,
    });
    setOfferFeedback(`Offre « ${biz.name} » supprimée de l’annuaire.`);
  };

  const handleAdminRejectListing = (biz: BusinessListing) => {
    const storage = getSafeLocalStorage();
    const nextTrash = addBusinessToModerationTrash(storage, biz);
    setTrashedListings(nextTrash);

    deleteBusinessListing(storage, biz.id);
    setDeletedIds((prev) => Array.from(new Set([...prev, biz.id])));
    setCustomListings((prev) => prev.filter((item) => item.id !== biz.id));
    setConfirmDeleteOfferId((cur) => (cur === biz.id ? null : cur));
    if (quoteTarget?.id === biz.id) {
      setQuoteTarget(null);
    }

    const actorLabel = 'Administrateur';
    const nextModLog = appendBusinessModerationLog(storage, {
      businessId: biz.id,
      businessName: biz.name,
      district: biz.district,
      action: 'rejet_admin',
      actor: actorLabel,
    });
    setModerationLog(nextModLog);

    appendAuditLog(storage, {
      actor: actorLabel,
      category: 'SÉCURITÉ',
      action: 'Établissement rejeté / retiré (04. AFRI BUSINESS)',
      details: `${biz.name} (${sanitizeModerationDistrict(biz.district)})`,
    });

    setOfferFeedback(
      `Établissement « ${biz.name} » retiré de l’annuaire public et placé dans les éléments retirés ou masqués.`
    );
  };

  const handleAdminRestoreListing = (entry: TrashedBusinessListing) => {
    const storage = getSafeLocalStorage();
    const biz = entry.listing;

    restoreBusinessListing(storage, biz);
    setDeletedIds((prev) => prev.filter((id) => id !== biz.id));
    if (biz.isUserAdded || biz.id.startsWith('biz-local-')) {
      setCustomListings((prev) =>
        prev.some((item) => item.id === biz.id)
          ? prev
          : [{ ...biz, isUserAdded: true }, ...prev]
      );
    }

    const nextTrash = removeBusinessFromModerationTrash(storage, biz.id);
    setTrashedListings(nextTrash);

    const nextModLog = appendBusinessModerationLog(storage, {
      businessId: biz.id,
      businessName: biz.name,
      district: biz.district,
      action: 'restauration_admin',
      actor: 'Administrateur',
    });
    setModerationLog(nextModLog);

    appendAuditLog(storage, {
      actor: 'Administrateur',
      category: 'SÉCURITÉ',
      action: 'Établissement restauré / repris (04. AFRI BUSINESS)',
      details: `${biz.name} (${sanitizeModerationDistrict(biz.district)})`,
    });

    setOfferFeedback(
      `Établissement « ${biz.name} » restauré et remis immédiatement en ligne dans l’annuaire public.`
    );
  };

  const handleAdminPermanentDeleteListing = (entry: TrashedBusinessListing) => {
    const storage = getSafeLocalStorage();
    const biz = entry.listing;
    const nextTrash = removeBusinessFromModerationTrash(storage, biz.id);
    setTrashedListings(nextTrash);

    appendAuditLog(storage, {
      actor: 'Administrateur',
      category: 'SÉCURITÉ',
      action: 'Élément supprimé définitivement (04. AFRI BUSINESS)',
      details: `${biz.name} (${sanitizeModerationDistrict(biz.district)})`,
    });

    setOfferFeedback(
      `Élément « ${biz.name} » supprimé définitivement de la corbeille de modération.`
    );
  };

  const handleSendQuoteRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteTarget || !quoteNeed.trim()) return;
    const entry: SentQuoteRequest = {
      id: `q-${Date.now()}`,
      target: quoteTarget.name,
      district: quoteTarget.district,
      need: quoteNeed.trim(),
      time: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
    };
    setQuotesSent((prev) => {
      const next = [entry, ...prev];
      saveSentQuotes(getSafeLocalStorage(), next);
      return next;
    });
    setQuoteNeed('');
    setQuoteTarget(null);
  };

  const handleDeleteSentQuote = (id: string) => {
    setQuotesSent((prev) => {
      const next = removeSentQuoteById(prev, id);
      saveSentQuotes(getSafeLocalStorage(), next);
      return next;
    });
  };

  const handleResetProformaProject = () => {
    const fresh = createBlankProformaDraft(proformaRef);
    setProformaRef(fresh.reference);
    setValidityDays(fresh.validityDays);
    setCompanyName(fresh.companyName);
    setCompanyDistrict(fresh.companyDistrict);
    setCompanyPhone(fresh.companyPhone);
    setClientName(fresh.clientName);
    setClientContact(fresh.clientContact);
    setDiscountFcfa(fresh.discountFcfa);
    setProformaNotes(fresh.notes);
    setProformaItems(fresh.items);
    setProformaCopied(false);
    setProformaSharedMsg(`Projet réinitialisé. Nouvelle référence vierge : ${fresh.reference}.`);
  };

  const handleUpdateProformaItem = (
    id: string,
    field: 'designation' | 'quantity' | 'unitPriceFcfa',
    value: string
  ) => {
    setProformaItems((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        if (field === 'designation') {
          return { ...row, designation: value };
        }
        if (field === 'quantity') {
          return { ...row, quantity: Math.max(1, Math.floor(Number(value) || 1)) };
        }
        return { ...row, unitPriceFcfa: Math.max(0, Math.round(Number(value) || 0)) };
      })
    );
  };

  const handleShareProforma = async () => {
    setProformaSharedMsg(null);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Devis Proforma ${proformaRef} — ${companyName}`,
          text: proformaPreviewText,
        });
        setProformaSharedMsg('Devis proforma partagé avec succès.');
        return;
      } catch {
        // User cancelled or share unsupported in iframe -> fallback to clipboard copy
      }
    }
    await handleCopyText(proformaPreviewText, () => {
      setProformaCopied(true);
      setProformaSharedMsg('Aperçu copié dans le presse-papiers, prêt à coller sur WhatsApp ou par e-mail.');
      setTimeout(() => setProformaCopied(false), 2500);
    });
  };

  const handleGenerateAssistant = async (subtype: BusinessAssistantSubtype) => {
    setAssistMode(subtype);
    setAssistError(null);
    setAssistCopied(false);

    if (isOffline) {
      setAssistError(
        'Connexion Internet requise pour l’Assistant Commercial AFRI IA. Vous pouvez continuer à utiliser l’Annuaire et le Générateur Proforma hors-ligne.'
      );
      return;
    }

    if (!assistOfferTitle.trim()) {
      setAssistError('Indiquez d’abord le produit, service ou sujet commercial à rédiger.');
      return;
    }

    setAssistGenerating(true);
    try {
      const prompt = buildBusinessAssistantPrompt(subtype, {
        offerTitle: assistOfferTitle,
        quantity: assistQuantity,
        priceText: assistPrice,
        district: assistDistrict,
        extraContext: assistContext,
      });

      const data = await callAfricaAiAgent<{ result?: string }>({
        task: 'business_draft',
        businessSubtype: subtype,
        input: prompt,
        ecoMode,
      });

      const cleanText = formatBusinessAssistantOutput(data.result || '', {
        offerTitle: assistOfferTitle,
        quantity: assistQuantity,
        priceText: assistPrice,
        district: assistDistrict,
      });
      if (!cleanText) {
        throw new Error('Réponse vide reçue d’AFRI IA. Veuillez réessayer.');
      }
      setAssistResult(cleanText);
    } catch (err) {
      setAssistError(
        err instanceof Error ? err.message : 'Erreur lors de la génération avec AFRI IA.'
      );
    } finally {
      setAssistGenerating(false);
    }
  };

  const handleCreateProformaFromAssistant = () => {
    const draft = buildProformaDraftFromAssistant({
      offerTitle: assistOfferTitle,
      quantity: assistQuantity,
      priceText: assistPrice,
      district: assistDistrict,
    });
    setCompanyDistrict(draft.district);
    setProformaItems([
      {
        id: `assist-${Date.now()}`,
        designation: draft.designation,
        quantity: draft.quantity,
        unitPriceFcfa: draft.unitPriceFcfa,
      },
    ]);
    setProformaRef(`PF-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`);
    setProformaCopied(false);
    setProformaSharedMsg(null);
    setActiveTab('proforma');
  };

  const handleShareAssistantResult = async () => {
    if (!assistResult) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Rédaction AFRI BUSINESS',
          text: assistResult,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopyText(assistResult, () => {
      setAssistCopied(true);
      setTimeout(() => setAssistCopied(false), 2500);
    });
  };

  return (
    <div className="space-y-5 w-full min-w-0">
      {/* Bannière AFRI BUSINESS (image d'illustration masquée automatiquement en Mode Eco-Data) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-0 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden items-stretch shadow-xs antialiased transition-colors">
        {!ecoMode && !imgError && (
          <div className="md:col-span-5 min-h-[160px] relative bg-[#F8FAFC] dark:bg-[#0A0F12]">
            <img
              src={BUSINESS_IMAGE_PATH}
              alt="Entrepreneure utilisant AFRI BUSINESS dans sa boutique à Brazzaville"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover absolute inset-0"
            />
          </div>
        )}
        <div
          className={`${
            !ecoMode && !imgError ? 'md:col-span-7' : 'md:col-span-12'
          } p-5 flex flex-col justify-center`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#F4C430]">
              <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Marché de Brazzaville · 9 Arrondissements · FCFA</span>
            </span>
            {ecoMode && (
              <span className="px-2 py-0.5 rounded-md bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 text-[#92400E] dark:text-[#F4C430] text-[10px] font-extrabold">
                Mode Eco-Data · Illustration masquée
              </span>
            )}
          </div>
          <h3 className="font-display text-lg font-extrabold text-[#1B4D3E] dark:text-[#F4C430] mt-1.5">
            Développez votre activité commerciale à Brazzaville
          </h3>
          <p className="text-xs sm:text-sm text-[#374151] dark:text-[#D1D5DB] mt-1.5 leading-relaxed">
            Explorez les commerces et artisans des 9 arrondissements, générez des devis proforma
            nets en FCFA prêts à partager et rédigez vos messages professionnels avec AFRI IA.
          </p>
        </div>
      </div>

      {/* Navigation 3 onglets clairs */}
      <nav
        aria-label="Sections d'AFRI BUSINESS"
        className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-2 shadow-xs transition-colors"
      >
        <button
          type="button"
          onClick={() => setActiveTab('annuaire')}
          aria-pressed={activeTab === 'annuaire'}
          className={`px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'annuaire'
              ? 'bg-[#1B4D3E] text-white border border-[#1B4D3E] shadow-xs'
              : 'bg-[#F8FAFC] dark:bg-[#182126] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 hover:bg-[#EBF7F0] dark:hover:bg-[#142920]'
          }`}
        >
          <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>1. Annuaire & Catalogue (FCFA)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('proforma')}
          aria-pressed={activeTab === 'proforma'}
          className={`px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'proforma'
              ? 'bg-[#1B4D3E] text-white border border-[#1B4D3E] shadow-xs'
              : 'bg-[#F8FAFC] dark:bg-[#182126] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 hover:bg-[#EBF7F0] dark:hover:bg-[#142920]'
          }`}
        >
          <Calculator className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>2. Devis Proforma (FCFA)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('assistant')}
          aria-pressed={activeTab === 'assistant'}
          className={`px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'assistant'
              ? 'bg-[#1B4D3E] text-white border border-[#1B4D3E] shadow-xs'
              : 'bg-[#F8FAFC] dark:bg-[#182126] text-[#B45309] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 hover:bg-[#EBF7F0] dark:hover:bg-[#142920]'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>3. Assistant Commercial</span>
        </button>
      </nav>

      {/* ==================== ONGLET 1 : ANNUAIRE & CATALOGUE ==================== */}
      {activeTab === 'annuaire' && (
        <div className="space-y-5">
          {/* Barre recherche + bouton ajout offre */}
          <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-3.5 shadow-xs transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <div className="relative flex-1 min-w-0">
                  <Search
                    className="w-4 h-4 text-[#4B5563] dark:text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
                          document.activeElement.blur();
                        }
                        const resultsEl = document.getElementById('business-results-section');
                        if (resultsEl) {
                          resultsEl.scrollIntoView({ behavior: 'smooth' });
                        }
                      }
                    }}
                    placeholder="Rechercher..."
                    aria-label="Rechercher dans l'annuaire AFRI BUSINESS"
                    className="w-full pl-9 pr-3 py-2.5 min-h-[42px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs sm:text-sm text-[#111827] dark:text-[#F3F4F6] placeholder:text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const cleanQ = searchQuery.trim();
                    if (!cleanQ) {
                      setOfferFeedback('Veuillez saisir un terme ou nom d’entreprise à rechercher.');
                      const inputEl = document.querySelector('input[aria-label="Rechercher dans l’annuaire AFRI BUSINESS"]') as HTMLInputElement;
                      if (inputEl) inputEl.focus();
                      return;
                    }
                    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
                      document.activeElement.blur();
                    }
                    const resultsEl = document.getElementById('business-results-section');
                    if (resultsEl) {
                      resultsEl.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                  className="px-3.5 py-2.5 min-h-[42px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] font-bold text-xs rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-xs transition-colors"
                  aria-label="Rechercher"
                  title="Rechercher"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Rechercher</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowAddOffer((v) => !v)}
                className="px-4 py-2.5 min-h-[42px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] font-bold text-xs sm:text-sm rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-2xs transition-colors"
              >
                {showAddOffer ? (
                  <>
                    <X className="w-4 h-4" aria-hidden="true" />
                    <span>Fermer le formulaire</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Ajouter une offre locale</span>
                  </>
                )}
              </button>
            </div>

            {/* Filtre par les 9 arrondissements de Brazzaville */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                <span className="font-semibold text-[#111827] dark:text-[#F3F4F6] inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                  <span>Arrondissements de Brazzaville :</span>
                </span>
                <span className="font-mono-num font-semibold">
                  {filteredBusinesses.length} résultat(s)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {['Tous', ...BRAZZAVILLE_ARRONDISSEMENTS].map((arr) => (
                  <button
                    key={arr}
                    type="button"
                    onClick={() => setDistrictFilter(arr)}
                    className={`px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                      districtFilter === arr
                        ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                        : 'bg-[#F8FAFC] dark:bg-[#182126] text-[#111827] dark:text-[#F3F4F6] border-slate-200/80 dark:border-slate-800 hover:bg-[#EBF7F0] dark:hover:bg-[#142920]'
                    }`}
                  >
                    {arr}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {offerFeedback && (
            <div
              role="status"
              className="bg-[#EBF7F0] dark:bg-[#142920] border border-[#1B4D3E]/40 dark:border-[#1B4D3E] text-[#1B4D3E] dark:text-[#F3F4F6] rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2"
            >
              <span>{offerFeedback}</span>
              <button
                type="button"
                onClick={() => setOfferFeedback(null)}
                className="text-xs underline cursor-pointer"
              >
                OK
              </button>
            </div>
          )}

          {/* Formulaire d'ajout d'une nouvelle offre locale */}
          {showAddOffer && (
            <form
              onSubmit={handleAddOffer}
              className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs transition-colors"
            >
              <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-2">
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Ajouter une nouvelle offre locale (Brazzaville)</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nom de l'entreprise ou artisan *"
                  required
                  className="px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                />
                <select
                  value={newDistrict}
                  onChange={(e) => setNewDistrict(e.target.value)}
                  aria-label="Arrondissement à Brazzaville"
                  className="px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]"
                >
                  {BRAZZAVILLE_ARRONDISSEMENTS.map((arr) => (
                    <option key={arr} value={arr}>
                      {arr}
                    </option>
                  ))}
                </select>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  aria-label="Secteur d'activité"
                  className="px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                >
                  {BUSINESS_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={newProductName}
                  onChange={(e) => setNewProductName(e.target.value)}
                  placeholder="Produit / service principal (ex. Robe wax)"
                  className="px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                />
                <input
                  type="number"
                  min={100}
                  step={100}
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="Tarif (FCFA)"
                  className="px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs font-mono-num text-[#111827] dark:text-[#F3F4F6]"
                />
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="Contact rapide (ex. +242 06 ...)"
                  className="px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                />
              </div>

              <textarea
                rows={2}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Description des produits, services et disponibilités à Brazzaville *"
                required
                className="w-full px-3 py-2 bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
              />

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[40px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-bold rounded-lg cursor-pointer"
                >
                  Publier dans l’annuaire
                </button>
                <button
                  type="button"
                  disabled={aiDraftingOffer || !newDesc.trim() || isOffline}
                  onClick={handleAiImproveOfferDesc}
                  className="px-4 py-2 min-h-[40px] bg-[#F8FAFC] dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 text-[#111827] dark:text-[#F3F4F6] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#B45309] dark:text-[#F4C430]" aria-hidden="true" />
                  <span>{aiDraftingOffer ? 'Rédaction...' : 'Améliorer avec AFRI IA'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Note de transparence sur les fiches Exemple Démo */}
          <div className="bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 rounded-xl px-4 py-2.5 text-xs text-[#92400E] dark:text-[#F4C430] leading-relaxed">
            Les fiches marquées <strong>Exemple Démo</strong> illustrent le fonctionnement du catalogue en attendant l’enregistrement des commerçants partenaires.
          </div>

          {/* Liste des entreprises et artisans */}
          <div id="business-results-section">
          {filteredBusinesses.length === 0 ? (
            <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 text-center space-y-2 shadow-xs">
              <p className="text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                Aucune offre trouvée pour cette sélection
              </p>
              <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                Essayez un autre arrondissement ou réinitialisez la recherche.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDistrictFilter('Tous');
                  setSearchQuery('');
                }}
                className="mt-1 px-4 py-2 bg-[#F8FAFC] dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 text-[#111827] dark:text-[#F3F4F6] text-xs font-bold rounded-lg cursor-pointer"
              >
                Afficher tout Brazzaville
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredBusinesses.map((biz) => {
                const originBadge = getBusinessOriginBadge(biz, approvedIds);
                const isVerified = originBadge === 'Vérifié';
                const isInfoVerified = infoVerifiedIds.includes(biz.id);
                const isUser = originBadge === 'Ajouté par utilisateur';
                return (
                <article
                  key={biz.id}
                  className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-3 shadow-xs transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                              isVerified
                                ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                                : isUser
                                ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border-[#1B4D3E]/30 dark:border-[#34D399]/30'
                                : 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border-amber-300/80 dark:border-amber-700/60'
                            }`}
                          >
                            {originBadge}
                          </span>
                          {isInfoVerified && !isVerified && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60">
                              Informations vérifiées
                            </span>
                          )}
                        </div>
                        <h4 className="font-display text-sm sm:text-base font-bold text-[#1B4D3E] dark:text-[#F4C430] break-words">
                          {biz.name}
                        </h4>
                        <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] mt-0.5">
                          {biz.category} ·{' '}
                          <strong className="text-[#111827] dark:text-[#F3F4F6]">{biz.district}</strong>, {biz.city}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 text-[11px] font-bold font-mono-num text-[#92400E] dark:text-[#F4C430] shrink-0">
                        {formatFcfa(biz.priceFcfa)}
                      </span>
                    </div>

                    <p className="text-xs text-[#374151] dark:text-[#D1D5DB] leading-relaxed">{biz.description}</p>

                    {/* Catalogue produits/services en FCFA */}
                    {biz.products && biz.products.length > 0 && (
                      <div className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-2.5 space-y-1">
                        <p className="text-[11px] font-bold text-[#1B4D3E] dark:text-[#F4C430] uppercase tracking-wider">
                          Catalogue & Tarifs :
                        </p>
                        {biz.products.map((prod, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-2 text-xs text-[#374151] dark:text-[#D1D5DB]"
                          >
                            <span className="truncate">{prod.name}</span>
                            <span className="font-mono-num font-bold text-[#111827] dark:text-[#F3F4F6] shrink-0">
                              {formatFcfa(prod.priceFcfa)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Contact rapide + Demander un devis */}
                  <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {biz.phone ? (
                          <>
                            <a
                              href={`tel:${biz.phone.replace(/\s+/g, '')}`}
                              className="px-2.5 py-1.5 min-h-[36px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <Phone className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                              <span>{biz.phone}</span>
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyText(biz.phone || '', () => {
                                  setCopiedPhoneId(biz.id);
                                  setTimeout(() => setCopiedPhoneId(null), 2000);
                                })
                              }
                              aria-label={`Copier le numéro de ${biz.name}`}
                              className="p-2 min-h-[36px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] border border-slate-200/80 dark:border-slate-800 rounded-lg text-[#4B5563] dark:text-[#9CA3AF] cursor-pointer"
                            >
                              {copiedPhoneId === biz.id ? (
                                <Check className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </>
                        ) : (
                          <span className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">{biz.priceLabel}</span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setQuoteTarget(biz)}
                        className="px-3.5 py-2 min-h-[38px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Demander un devis</span>
                      </button>
                    </div>

                    {(isUser || isAdmin) && (
                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        {isUser && (
                          confirmDeleteOfferId === biz.id ? (
                            <div className="flex flex-wrap items-center gap-1.5 bg-[#FEF2F2] dark:bg-[#2A1215] border border-[#FECACA] dark:border-[#7F1D1D] rounded-lg px-2.5 py-1">
                              <span className="text-[11px] font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                                Confirmer la suppression ?
                              </span>
                              <button
                                type="button"
                                onClick={() => handleConfirmDeleteUserOffer(biz)}
                                className="px-2 py-1 bg-[#C53030] hover:bg-[#9B2C2C] text-white text-[11px] font-bold rounded cursor-pointer"
                              >
                                Confirmer
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteOfferId(null)}
                                className="px-2 py-1 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 text-[#4B5563] dark:text-[#D1D5DB] text-[11px] font-semibold rounded cursor-pointer"
                              >
                                Annuler
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOfferId(biz.id)}
                              className="px-2.5 py-1 min-h-[32px] bg-[#FEF2F2] dark:bg-[#2A1215] hover:bg-[#FEE2E2] dark:hover:bg-[#3A181C] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>Supprimer l'offre</span>
                            </button>
                          )
                        )}

                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleAdminRejectListing(biz)}
                            className="px-2.5 py-1 min-h-[32px] bg-[#FFFBEB] dark:bg-[#1E190E] hover:bg-[#FEF3C7] dark:hover:bg-[#2A2210] text-[#9A3412] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                            <span>Rejeter / Retirer</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
                );
              })}
            </div>
          )}
          </div>

          {/* Formulaire rapide Demande de devis (avec passerelle vers Proforma) */}
          {quoteTarget && (
            <form
              onSubmit={handleSendQuoteRequest}
              className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                  Demande de devis : {quoteTarget.name} ({quoteTarget.district})
                </p>
                <button
                  type="button"
                  onClick={() => setQuoteTarget(null)}
                  className="text-xs font-semibold text-[#4B5563] dark:text-[#9CA3AF] cursor-pointer"
                >
                  Fermer
                </button>
              </div>
              <textarea
                rows={2}
                value={quoteNeed}
                onChange={(e) => setQuoteNeed(e.target.value)}
                placeholder="Précisez les articles, quantités et délais souhaités à Brazzaville..."
                required
                className="w-full px-3 py-2 bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs text-[#111827] dark:text-[#F3F4F6]"
              />
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[40px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-bold rounded-lg cursor-pointer"
                >
                  Envoyer la demande
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenProformaFromBusiness(quoteTarget)}
                  className="px-4 py-2 min-h-[40px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] border border-slate-200/80 dark:border-slate-800 text-[#1B4D3E] dark:text-[#F4C430] text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Préparer un Devis Proforma (FCFA)</span>
                </button>
              </div>
            </form>
          )}

          {quotesSent.length > 0 && (
            <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <p className="text-xs font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                Demandes de devis envoyées ({quotesSent.length})
              </p>
              <div className="space-y-2">
                {quotesSent.map((q) => (
                  <div
                    key={q.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-lg px-3 py-2"
                  >
                    <p className="text-xs text-[#374151] dark:text-[#D1D5DB] min-w-0 flex-1">
                      <CheckCircle2 className="w-3.5 h-3.5 inline mr-1.5 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                      <strong className="text-[#111827] dark:text-[#F3F4F6]">
                        {q.target} ({q.district}, {q.time}) :
                      </strong>{' '}
                      {q.need}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleDeleteSentQuote(q.id)}
                      aria-label={`Effacer la demande pour ${q.target}`}
                      className="px-2.5 py-1 min-h-[30px] bg-[#FEF2F2] dark:bg-[#2A1215] hover:bg-[#FEE2E2] dark:hover:bg-[#3A181C] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] rounded-md text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      <span>Effacer</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isAdmin && trashedListings.length > 0 && (
            <section
              aria-label="Éléments retirés ou masqués"
              className="bg-[#FFFBEB] dark:bg-[#1E190E] border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#92400E] dark:text-[#F4C430] inline-flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Éléments retirés ou masqués ({trashedListings.length})</span>
                </p>
                <span className="text-[11px] text-[#92400E] dark:text-[#D1D5DB]">
                  Corbeille de modération · Profil Administrateur uniquement
                </span>
              </div>
              <div className="space-y-2">
                {trashedListings.map((entry) => (
                  <div
                    key={entry.listing.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-lg px-3 py-2.5"
                  >
                    <div className="min-w-0 text-xs">
                      <p className="font-bold text-[#111827] dark:text-[#F3F4F6] truncate">
                        {entry.listing.name}
                      </p>
                      <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                        {entry.listing.category} · {sanitizeModerationDistrict(entry.listing.district)} ·{' '}
                        <span className="font-mono-num">Retiré le {entry.removedAt}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleAdminRestoreListing(entry)}
                        aria-label={`Restaurer / Reprendre ${entry.listing.name}`}
                        className="px-3 py-1.5 min-h-[32px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>Restaurer / Reprendre</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdminPermanentDeleteListing(entry)}
                        aria-label={`Supprimer définitivement ${entry.listing.name}`}
                        className="px-2.5 py-1.5 min-h-[32px] bg-[#FEF2F2] dark:bg-[#2A1215] hover:bg-[#FEE2E2] dark:hover:bg-[#3A181C] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                        <span>Supprimer définitivement</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {isAdmin && moderationLog.length > 0 && (
            <div className="bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 rounded-xl p-4 space-y-2">
              <p className="text-xs font-bold text-[#92400E] dark:text-[#F4C430] inline-flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Journal de modération Administrateur ({moderationLog.length})</span>
              </p>
              <div className="space-y-1">
                {moderationLog.slice(0, 10).map((entry) => (
                  <p key={entry.id} className="text-[11px] text-[#92400E] dark:text-[#D1D5DB]">
                    <span className="font-mono-num">{entry.timestamp}</span> ·{' '}
                    <strong>{entry.businessName.trim()}</strong> ({sanitizeModerationDistrict(entry.district)}){' '}
                    {entry.action === 'restauration_admin' ? 'restauré' : 'retiré'} par Administrateur.
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== ONGLET 2 : GÉNÉRATEUR DE DEVIS PROFORMA ==================== */}
      {activeTab === 'proforma' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Formulaire de saisie */}
          <div className="lg:col-span-7 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs transition-colors">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-800">
              <h3 className="font-display text-base font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                Générateur de Devis Proforma (FCFA)
              </h3>
              <span className="text-xs font-mono-num font-semibold text-[#B45309] dark:text-[#F4C430]">
                Réf. {proformaRef}
              </span>
            </div>

            {/* Entreprise & Client */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="pf-company" className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Nom de votre entreprise
                </label>
                <input
                  id="pf-company"
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Ex. Atelier Mbongui"
                  className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs sm:text-sm text-[#111827] dark:text-[#F3F4F6]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="pf-client" className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Nom du client / Destinataire
                </label>
                <input
                  id="pf-client"
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Ex. Établissement Moukoko"
                  className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs sm:text-sm text-[#111827] dark:text-[#F3F4F6]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="pf-district" className="block text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
                  Arrondissement (Brazzaville)
                </label>
                <select
                  id="pf-district"
                  value={companyDistrict}
                  onChange={(e) => setCompanyDistrict(e.target.value)}
                  className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                >
                  {BRAZZAVILLE_ARRONDISSEMENTS.map((arr) => (
                    <option key={arr} value={arr}>
                      {arr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="pf-phone" className="block text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
                  Téléphone entreprise
                </label>
                <input
                  id="pf-phone"
                  type="tel"
                  value={companyPhone}
                  onChange={(e) => setCompanyPhone(e.target.value)}
                  placeholder="+242 06 ..."
                  className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                />
              </div>
            </div>

            {/* Articles / Prestations */}
            <div className="space-y-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6]">
                  Articles / Prestations (FCFA)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setProformaItems((prev) => [...prev, createEmptyProformaItem()])}
                    className="px-3 py-1.5 min-h-[34px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                    <span>Ajouter une ligne</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetProformaProject}
                    className="px-3 py-1.5 min-h-[34px] bg-[#FEF2F2] dark:bg-[#2A1215] hover:bg-[#FEE2E2] dark:hover:bg-[#3A181C] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Effacer le projet</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {proformaItems.length === 0 ? (
                  <div className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-4 text-center text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                    Aucune ligne d'article. Cliquez sur « Ajouter une ligne » pour saisir un produit ou service.
                  </div>
                ) : (
                  proformaItems.map((item, idx) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-12 gap-2 items-center bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-2.5"
                    >
                      <input
                        type="text"
                        value={item.designation}
                        onChange={(e) =>
                          handleUpdateProformaItem(item.id, 'designation', e.target.value)
                        }
                        placeholder={`Article ou prestation ${idx + 1}`}
                        aria-label={`Désignation ligne ${idx + 1}`}
                        className="col-span-12 sm:col-span-6 px-2.5 py-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                      />
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) =>
                          handleUpdateProformaItem(item.id, 'quantity', e.target.value)
                        }
                        aria-label={`Quantité ligne ${idx + 1}`}
                        className="col-span-4 sm:col-span-2 px-2.5 py-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs font-mono-num text-center text-[#111827] dark:text-[#F3F4F6]"
                      />
                      <input
                        type="number"
                        min={0}
                        step={100}
                        value={item.unitPriceFcfa}
                        onChange={(e) =>
                          handleUpdateProformaItem(item.id, 'unitPriceFcfa', e.target.value)
                        }
                        aria-label={`Prix unitaire FCFA ligne ${idx + 1}`}
                        className="col-span-6 sm:col-span-3 px-2.5 py-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs font-mono-num text-[#111827] dark:text-[#F3F4F6]"
                      />
                      <button
                        type="button"
                        title="Supprimer"
                        onClick={() =>
                          setProformaItems((prev) => prev.filter((row) => row.id !== item.id))
                        }
                        aria-label={`Supprimer ligne ${idx + 1}`}
                        className="col-span-2 sm:col-span-1 p-2 min-h-[36px] text-[#B91C1C] dark:text-[#FCA5A5] hover:bg-[#FEE2E2] dark:hover:bg-[#3A181C] rounded-lg inline-flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Remise, validité & conditions */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800">
              <div className="space-y-1">
                <label htmlFor="pf-discount" className="block text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
                  Remise (FCFA)
                </label>
                <input
                  id="pf-discount"
                  type="number"
                  min={0}
                  step={500}
                  value={discountFcfa}
                  onChange={(e) => setDiscountFcfa(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs font-mono-num text-[#111827] dark:text-[#F3F4F6]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="pf-validity" className="block text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
                  Validité (jours)
                </label>
                <input
                  id="pf-validity"
                  type="number"
                  min={1}
                  value={validityDays}
                  onChange={(e) => setValidityDays(Math.max(1, Number(e.target.value) || 15))}
                  className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs font-mono-num text-[#111827] dark:text-[#F3F4F6]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="pf-client-contact" className="block text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
                  Contact client (optionnel)
                </label>
                <input
                  id="pf-client-contact"
                  type="text"
                  value={clientContact}
                  onChange={(e) => setClientContact(e.target.value)}
                  placeholder="Tél. ou quartier"
                  className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="pf-notes" className="block text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
                Conditions & modalités
              </label>
              <textarea
                id="pf-notes"
                rows={2}
                value={proformaNotes}
                onChange={(e) => setProformaNotes(e.target.value)}
                className="w-full px-3 py-2 bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
              />
            </div>
          </div>

          {/* Aperçu Devis Proforma prêt à copier ou partager */}
          <div className="lg:col-span-5 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs transition-colors">
            <div className="bg-[#F8FAFC] dark:bg-[#0A0F12] text-[#111827] dark:text-[#F3F4F6] px-4 py-3.5 flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#F4C430]">
                  Aperçu Devis Proforma
                </p>
                <p className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">{proformaRef}</p>
              </div>
              <span className="text-xs text-[#4B5563] dark:text-[#9CA3AF] font-mono-num">{todayLabel}</span>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 pb-3 border-b border-slate-200/80 dark:border-slate-800">
                <div>
                  <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] font-semibold">Émetteur</p>
                  <p className="font-bold text-[#111827] dark:text-[#F3F4F6]">
                    {companyName.trim() || 'Entreprise Brazzaville'}
                  </p>
                  <p className="text-[#4B5563] dark:text-[#9CA3AF]">
                    {companyDistrict}, Brazzaville
                    {companyPhone ? ` · ${companyPhone}` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] font-semibold">Client</p>
                  <p className="font-bold text-[#111827] dark:text-[#F3F4F6]">{clientName.trim() || 'Client'}</p>
                  {clientContact && <p className="text-[#4B5563] dark:text-[#9CA3AF]">{clientContact}</p>}
                </div>
              </div>

              <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                {proformaTotals.lineTotals.map((row) => (
                  <div key={row.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#111827] dark:text-[#F3F4F6] truncate">
                        {row.designation.trim() || 'Article sans libellé'}
                      </p>
                      <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] font-mono-num">
                        {row.quantity} × {formatFcfa(row.unitPriceFcfa)}
                      </p>
                    </div>
                    <span className="font-mono-num font-bold text-[#111827] dark:text-[#F3F4F6] shrink-0">
                      {formatFcfa(row.lineTotalFcfa)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 space-y-1">
                {proformaTotals.discountFcfa > 0 && (
                  <>
                    <div className="flex justify-between text-[#4B5563] dark:text-[#9CA3AF]">
                      <span>Sous-total</span>
                      <span className="font-mono-num">{formatFcfa(proformaTotals.subtotalFcfa)}</span>
                    </div>
                    <div className="flex justify-between text-[#B45309] dark:text-[#F4C430]">
                      <span>Remise</span>
                      <span className="font-mono-num">- {formatFcfa(proformaTotals.discountFcfa)}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between items-center pt-1">
                  <span className="font-bold text-[#111827] dark:text-[#F3F4F6] uppercase text-xs">Total Net</span>
                  <span
                    data-testid="proforma-net-total"
                    className="font-display text-base font-extrabold font-mono-num text-[#1B4D3E] dark:text-[#F4C430]"
                  >
                    {formatFcfa(proformaTotals.netTotalFcfa)}
                  </span>
                </div>
              </div>

              {proformaNotes.trim() && (
                <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] leading-relaxed">{proformaNotes}</p>
              )}

              <div className="space-y-2 pt-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(proformaPreviewText, () => {
                        setProformaCopied(true);
                        setTimeout(() => setProformaCopied(false), 2500);
                      })
                    }
                    className="flex-1 px-3 py-2.5 min-h-[42px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] font-bold text-xs rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {proformaCopied ? (
                      <>
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>Copié !</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" aria-hidden="true" />
                        <span>Copier le devis</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleShareProforma()}
                    className="flex-1 px-3 py-2.5 min-h-[42px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 font-bold text-xs rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                    <span>Partager</span>
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="proforma-afri-pay-btn"
                  onClick={() => setShowUpcomingPayModal(true)}
                  className="w-full px-3 py-2.5 min-h-[42px] bg-[#FFFBEB] dark:bg-[#1E190E] hover:bg-[#FEF3C7] dark:hover:bg-[#2A2210] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60 font-bold text-xs rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Wallet className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Encaisser via AFRI PAY (Module 05 — En préparation)</span>
                </button>
              </div>

              {proformaSharedMsg && (
                <p className="text-[11px] font-semibold text-[#1B4D3E] dark:text-[#F4C430] text-center">
                  {proformaSharedMsg}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== ONGLET 3 : ASSISTANT COMMERCIAL AFRI IA ==================== */}
      {activeTab === 'assistant' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs transition-colors">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#B45309] dark:text-[#F4C430]" aria-hidden="true" />
                  <span>Assistant Commercial (propulsé par AFRI IA)</span>
                </h3>
                <p className="text-xs text-[#374151] dark:text-[#D1D5DB] mt-0.5">
                  Générez en un clic des textes professionnels prêts pour WhatsApp, Facebook ou vos partenaires à Brazzaville.
                </p>
              </div>
              {isOffline && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B45309] dark:text-[#F4C430]">
                  <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hors-ligne</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label htmlFor="assist-offer" className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Produit, service ou article *
                </label>
                <input
                  id="assist-offer"
                  type="text"
                  value={assistOfferTitle}
                  onChange={(e) => setAssistOfferTitle(e.target.value)}
                  placeholder="Ex. Kit solaire 50W, Pagne wax"
                  className="w-full px-3 py-2 min-h-[42px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs sm:text-sm text-[#111827] dark:text-[#F3F4F6]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="assist-quantity" className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Quantité
                </label>
                <input
                  id="assist-quantity"
                  type="number"
                  min={1}
                  value={assistQuantity}
                  onChange={(e) =>
                    setAssistQuantity(Math.max(1, Math.floor(Number(e.target.value) || 1)))
                  }
                  className="w-full px-3 py-2 min-h-[42px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs sm:text-sm font-mono-num text-[#111827] dark:text-[#F3F4F6]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="assist-price" className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Prix unitaire (FCFA)
                </label>
                <input
                  id="assist-price"
                  type="text"
                  value={assistPrice}
                  onChange={(e) => setAssistPrice(e.target.value)}
                  placeholder="Ex. 45 000 FCFA"
                  className="w-full px-3 py-2 min-h-[42px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs sm:text-sm text-[#111827] dark:text-[#F3F4F6]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="assist-district" className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  Arrondissement / Zone
                </label>
                <select
                  id="assist-district"
                  value={assistDistrict}
                  onChange={(e) => setAssistDistrict(e.target.value)}
                  className="w-full px-3 py-2 min-h-[42px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs sm:text-sm font-medium text-[#111827] dark:text-[#F3F4F6]"
                >
                  <option value="Tout Brazzaville">Tout Brazzaville</option>
                  {BRAZZAVILLE_ARRONDISSEMENTS.map((arr) => (
                    <option key={arr} value={arr}>
                      {arr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="assist-context" className="block text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]">
                Précisions complémentaires (optionnel)
              </label>
              <textarea
                id="assist-context"
                rows={2}
                value={assistContext}
                onChange={(e) => setAssistContext(e.target.value)}
                placeholder="Ex. Livraison rapide possible, remise à partir de 5 unités, paiement MTN MoMo..."
                className="w-full px-3 py-2 bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs text-[#111827] dark:text-[#F3F4F6]"
              />
            </div>

            {/* 3 boutons de génération en un clic */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <button
                type="button"
                disabled={assistGenerating}
                onClick={() => void handleGenerateAssistant('whatsapp_ad')}
                className="px-4 py-3 min-h-[46px] bg-[#1B4D3E] hover:bg-[#14532d] disabled:opacity-50 text-white border border-[#1B4D3E] text-xs sm:text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {assistGenerating && assistMode === 'whatsapp_ad'
                    ? 'Rédaction...'
                    : 'Annonce WhatsApp / Facebook'}
                </span>
              </button>

              <button
                type="button"
                disabled={assistGenerating}
                onClick={() => void handleGenerateAssistant('negotiation')}
                className="px-4 py-3 min-h-[46px] bg-[#1B4D3E] hover:bg-[#14532d] disabled:opacity-50 text-white border border-[#1B4D3E] text-xs sm:text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {assistGenerating && assistMode === 'negotiation'
                    ? 'Rédaction...'
                    : 'Message de négociation'}
                </span>
              </button>

              <button
                type="button"
                disabled={assistGenerating}
                onClick={() => void handleGenerateAssistant('partnership')}
                className="px-4 py-3 min-h-[46px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] disabled:opacity-50 text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 text-xs sm:text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Building2 className="w-4 h-4 shrink-0 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                <span>
                  {assistGenerating && assistMode === 'partnership'
                    ? 'Rédaction...'
                    : 'Proposition de partenariat'}
                </span>
              </button>
            </div>

            {assistError && (
              <div
                role="alert"
                className="bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 text-[#92400E] dark:text-[#F4C430] rounded-xl p-3 text-xs font-medium"
              >
                {assistError}
              </div>
            )}
          </div>

          {assistResult && (
            <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-800">
                <span className="text-xs font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                  Texte généré par AFRI IA (Français professionnel)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(assistResult, () => {
                        setAssistCopied(true);
                        setTimeout(() => setAssistCopied(false), 2500);
                      })
                    }
                    className="px-3 py-1.5 min-h-[36px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {assistCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copié !</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copier</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareAssistantResult()}
                    className="px-3 py-1.5 min-h-[36px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                    <span>Partager</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateProformaFromAssistant}
                    className="px-3 py-1.5 min-h-[36px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Créer le devis proforma</span>
                  </button>
                </div>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-[#374151] dark:text-[#D1D5DB] leading-relaxed">
                {assistResult}
              </pre>
            </div>
          )}
        </div>
      )}

      <UpcomingFeatureModal
        open={showUpcomingPayModal}
        step={3}
        featureTitle="Paiement Mobile Money (AFRI PAY)"
        onClose={() => setShowUpcomingPayModal(false)}
      />
    </div>
  );
}
