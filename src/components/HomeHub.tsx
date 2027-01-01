import { useState } from 'react';
import { Search, ArrowRight, Zap, CheckCircle2, FlaskConical, Clock, Lock } from 'lucide-react';
import {
  OFFICIAL_MODULES,
  PUBLIC_USER_CATEGORIES,
  filterModules,
  formatModuleStatusLabel,
  getCategoryCapabilities,
  type ModuleId,
  type ModuleStatus,
  type UserCategory,
} from '../utils/ecosystem';
import { AFRINEXIA_OFFICIAL_V23, ARTICLE_5_OFFICIAL_MODULES } from '../utils/managementHelpers';
import { ModuleIcon } from './ModuleIcon';
import { ModuleMedallion } from './ModuleMedallion';
import { OfficialLogo } from './OfficialLogo';
import { UpcomingFeatureModal } from './UpcomingFeatureModal';

const ARTICLE_5_ORDER_BY_ID = Object.fromEntries(
  ARTICLE_5_OFFICIAL_MODULES.map((m) => [m.id, m.order])
) as Record<ModuleId, number>;

interface HomeHubProps {
  userCategory: UserCategory;
  isAdminVerified?: boolean;
  isAdminAuthenticated?: boolean;
  onChangeCategory: (category: UserCategory) => void;
  userName: string;
  onChangeUserName: (name: string) => void;
  ecoMode: boolean;
  onToggleEcoMode: () => void;
  statusOverrides: Partial<Record<ModuleId, ModuleStatus>>;
  onOpenModule: (id: ModuleId) => void;
  showHero: boolean;
  customLogo?: string | null;
}

export function HomeHub({
  userCategory,
  isAdminVerified,
  isAdminAuthenticated = false,
  onChangeCategory,
  userName,
  onChangeUserName,
  ecoMode,
  onToggleEcoMode,
  statusOverrides,
  onOpenModule,
  showHero,
  customLogo,
}: HomeHubProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'tous' | ModuleStatus>('tous');
  const [upcomingModal, setUpcomingModal] = useState<{
    step: 3 | 4;
    featureTitle: string;
    allowPayDemo?: boolean;
  } | null>(null);

  const isVisitorUser = (userName || '').trim().toLowerCase() === 'visiteur afrinexia';
  const isVerifiedAdmin =
    !isVisitorUser &&
    Boolean(isAdminVerified ?? (isAdminAuthenticated && userCategory === 'Administrateur'));
  const showAdminModule = isVerifiedAdmin;
  const visibleModules = filterModules(OFFICIAL_MODULES, statusOverrides || {}, searchQuery, statusFilter);
  const sortedModules = [...visibleModules].sort(
    (a, b) => (ARTICLE_5_ORDER_BY_ID[a.id] ?? a.order) - (ARTICLE_5_ORDER_BY_ID[b.id] ?? b.order)
  );
  const capabilities = getCategoryCapabilities(
    isVerifiedAdmin ? userCategory : userCategory === 'Administrateur' ? 'Particulier' : userCategory
  );

  const renderStatusInline = (status: ModuleStatus) => {
    const label = formatModuleStatusLabel(status);
    if (status === 'disponible') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 leading-none">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    }
    if (status === 'en-test') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#fcd34d] leading-none">
          <FlaskConical className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{label}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-white leading-none">
        <Clock className="w-3.5 h-3.5 shrink-0 text-[#fcd34d]" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  };

  return (
    <div className="space-y-8 w-full max-w-full overflow-x-hidden break-normal hyphens-none p-0.5">
      {showHero && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-[#14532d] border-2 border-[#d97706] rounded-2xl p-3.5 sm:p-8 flex flex-col justify-between antialiased shadow-sm w-full max-w-full min-w-0 overflow-hidden">
            <div className="min-w-0">
              <div className="mb-4 min-w-0">
                <OfficialLogo customLogo={customLogo} size={52} theme="dark" asHeading className="flex w-full max-w-full" />
              </div>
              <p className="text-xs font-semibold text-[#fcd34d] leading-none mb-2">
                Marché pilote : Brazzaville, République du Congo
              </p>
              <p className="mt-3 text-sm font-normal text-white/95 leading-relaxed max-w-2xl antialiased">
                Un écosystème numérique modulaire qui réunit intelligence artificielle, langues locales,
                communication, commerce, culture, actualités vérifiées, cartes, formation et gouvernance
                dans une interface claire et économe en données.
              </p>
            </div>

            <div className="mt-6 pt-6 border-t border-[#d97706]/40 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenModule('africa-ai')}
                className="w-full sm:flex-1 px-5 py-3 min-h-[46px] bg-[#0f3d22] hover:bg-[#1a6638] text-white border border-[#d97706] font-bold text-sm rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                <span>Démarrer avec AFRI IA</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onOpenModule('africa-voice')}
                className="w-full sm:flex-1 px-5 py-3 min-h-[46px] bg-white/10 hover:bg-white/20 text-white border border-[#d97706]/60 font-semibold text-sm rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Traduire avec AFRI VOICE</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 p-5 sm:p-7 flex flex-col justify-between gap-5 shadow-sm text-[#111827] min-w-0 w-full max-w-full antialiased">
            <div className="flex flex-col gap-3 min-w-0">
              <h2 className="font-sans text-lg sm:text-xl font-bold text-[#111827] leading-snug break-normal hyphens-none">
                Déploiement progressif depuis Brazzaville
              </h2>

              <p className="text-sm font-normal text-[#4B5563] leading-relaxed break-normal hyphens-none">
                Pilotage officiel de l’écosystème numérique en République du Congo, reliant intelligence artificielle, langues locales, commerce et services du quotidien.
              </p>

              <div className="pt-1">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#EBF7F0] border border-[#0B5D3B]/40 text-[#065F46] text-xs font-semibold leading-none">
                  <span className="w-2 h-2 rounded-full bg-[#14532d] animate-pulse shrink-0" aria-hidden="true" />
                  <span>12 services interconnectés</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#d97706]/30">
              <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#0B5D3B]/40 text-[#111827]">
                <div className="w-8 h-8 rounded-lg bg-[#14532d] text-[#fcd34d] border border-[#d97706]/60 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                  <Zap className="w-4 h-4 fill-current" aria-hidden="true" />
                </div>
                <div className="space-y-1 min-w-0">
                  <span className="text-xs font-semibold text-[#111827] leading-none block">
                    {ecoMode ? 'Mode Eco-Data actif' : 'Mode standard actif'}
                  </span>
                  <span className="text-sm font-normal text-[#4B5563] block leading-relaxed break-normal hyphens-none">
                    {ecoMode
                      ? 'Images décoratives masquées pour économiser vos données'
                      : 'Affichage complet et transitions fluides activés'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {showHero && (
        <section
          data-testid="official-roadmap-section"
          aria-labelledby="roadmap-heading"
          className="bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4 w-full max-w-full"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#DCE6E0] pb-3">
            <div>
              <h2
                id="roadmap-heading"
                className="font-sans text-lg sm:text-xl font-bold text-[#111827] leading-snug break-normal hyphens-none"
              >
                Feuille de route officielle AFRINEXIA
              </h2>
              <p className="text-sm font-normal text-[#4B5563] leading-relaxed mt-0.5 break-normal hyphens-none">
                Évolution structurée en 4 étapes, du pilote de Brazzaville au déploiement régional et diaspora.
              </p>
            </div>
            <span className="text-xs font-semibold leading-none text-[#0B5D3B] bg-[#EBF7F0] border border-[#A7DFC0] px-3 py-1.5 rounded-full self-start sm:self-auto whitespace-nowrap">
              4 étapes fixes
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {AFRINEXIA_OFFICIAL_V23.roadmap.map((stage) => {
              const isUpcoming = stage.stageNumber === 3 || stage.stageNumber === 4;
              const badgeStyle =
                stage.statusBadge === 'Actif'
                  ? 'bg-[#14532d] text-white border-[#14532d]'
                  : stage.statusBadge === 'En cours'
                    ? 'bg-[#EBF7F0] text-[#065F46] border-[#0B5D3B]/40'
                    : stage.statusBadge === 'Prochainement'
                      ? 'bg-[#FFFBEB] text-[#B45309] border-[#F59E0B]'
                      : 'bg-[#F8FAFC] text-[#1E3A8A] border-[#93C5FD]';

              const cardContent = (
                <>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="tabular-nums text-xs font-semibold leading-none text-[#0B5D3B]">
                        0{stage.stageNumber}
                      </span>
                      <span
                        data-testid={`roadmap-badge-${stage.stageNumber}`}
                        className={`px-2.5 py-1 rounded-md border text-xs font-semibold leading-none whitespace-nowrap ${badgeStyle}`}
                      >
                        {stage.statusBadge}
                      </span>
                    </div>
                    <h3 className="font-sans text-lg sm:text-xl font-bold text-[#111827] leading-snug break-normal hyphens-none">
                      {stage.step}
                    </h3>
                    <p className="text-sm font-normal text-[#4B5563] leading-relaxed break-normal hyphens-none">
                      {stage.detail}
                    </p>
                  </div>
                  {isUpcoming && (
                    <span className="mt-3 pt-2 border-t border-[#DCE6E0] text-xs font-semibold leading-none text-[#B45309] inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Consulter la disponibilité</span>
                    </span>
                  )}
                </>
              );

              if (isUpcoming) {
                return (
                  <button
                    key={stage.stageNumber}
                    type="button"
                    data-testid={`roadmap-stage-${stage.stageNumber}`}
                    onClick={() =>
                      setUpcomingModal({
                        step: stage.stageNumber === 4 ? 4 : 3,
                        featureTitle: stage.step,
                      })
                    }
                    className="text-left bg-[#FAFDFB] hover:bg-[#FFFBEB]/60 border-2 border-[#0B5D3B]/35 hover:border-[#d97706] rounded-xl p-4 flex flex-col justify-between transition-colors cursor-pointer"
                  >
                    {cardContent}
                  </button>
                );
              }

              return (
                <div
                  key={stage.stageNumber}
                  data-testid={`roadmap-stage-${stage.stageNumber}`}
                  className="bg-[#FAFDFB] border-2 border-[#0B5D3B]/45 rounded-xl p-4 flex flex-col justify-between"
                >
                  {cardContent}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Services Communs : Profil, Catégorie & Mode Eco-Data */}
      <section
        aria-label="Services communs et préférences"
        className="bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl p-4 sm:p-5 shadow-sm antialiased w-full max-w-full"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="user-name-input" className="text-xs font-semibold text-[#111827]">
                Nom d’utilisateur
              </label>
              <input
                id="user-name-input"
                type="text"
                value={userName}
                onChange={(e) => onChangeUserName(e.target.value)}
                placeholder="Votre nom"
                className="px-3 py-2 min-h-[40px] border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-lg bg-[#F8FAFC] text-sm font-medium text-[#111827] placeholder:text-[#6B7280] w-44 max-w-full"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="user-category" className="text-xs font-semibold text-[#111827]">
                Catégorie de profil
              </label>
              <select
                id="user-category"
                value={isVerifiedAdmin ? userCategory : userCategory === 'Administrateur' ? 'Particulier' : userCategory}
                onChange={(e) => {
                  const val = e.target.value as UserCategory;
                  if (val === 'Administrateur') return;
                  onChangeCategory(val);
                }}
                className="px-3 py-2 min-h-[40px] border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-lg bg-[#F8FAFC] text-sm font-semibold text-[#111827] cursor-pointer max-w-full"
              >
                {isVerifiedAdmin && <option value="Administrateur">Administrateur</option>}
                {PUBLIC_USER_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
            <p className="text-xs text-[#4B5563] max-w-md">{capabilities.summary}</p>
            <button
              type="button"
              id="eco-toggle"
              onClick={onToggleEcoMode}
              aria-pressed={ecoMode}
              className={`px-4 py-2 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                ecoMode
                  ? 'bg-[#14532d] text-white border-[#d97706]'
                  : 'bg-[#F8FAFC] text-[#111827] border-emerald-700 hover:bg-[#EBF7F0]'
              }`}
            >
              <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Mode Eco-Data : {ecoMode ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Grille des Modules Officiels */}
      <section aria-labelledby="modules-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2
              id="modules-heading"
              className="font-sans text-lg sm:text-xl font-bold text-[#111827] leading-snug"
            >
              Les 12 modules officiels
            </h2>
            <p className="text-sm font-normal text-[#4B5563] leading-relaxed mt-1">
              Chaque service affiche clairement son état actuel : disponible, en test ou en préparation.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
            <div className="relative w-full sm:w-52">
              <Search
                className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un module..."
                aria-label="Rechercher parmi les 12 modules"
                className="pl-9 pr-3 py-2 min-h-[40px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-lg text-sm text-[#111827] placeholder:text-[#6B7280] w-full"
              />
            </div>

            <div
              role="group"
              aria-label="Filtrer par disponibilité"
              className="grid grid-cols-4 gap-2 w-full sm:flex sm:items-center sm:gap-1 sm:w-auto p-1 bg-white border-2 border-[#0B5D3B] rounded-lg shadow-2xs"
            >
              {(
                [
                  { id: 'tous', label: 'Tous' },
                  { id: 'disponible', label: 'Dispo' },
                  { id: 'en-test', label: 'Test' },
                  { id: 'en-preparation', label: 'Prép.' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`home-filter-${tab.id}`}
                  aria-pressed={statusFilter === tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  title={tab.id === 'disponible' ? 'Disponibles' : tab.id === 'en-test' ? 'En test' : tab.id === 'en-preparation' ? 'En préparation' : 'Tous'}
                  className={`w-full py-2 sm:py-1.5 px-1 sm:px-3 text-xs font-bold rounded-md transition-colors cursor-pointer text-center flex items-center justify-center ${
                    statusFilter === tab.id
                      ? 'bg-[#14532d] text-white'
                      : 'text-[#374151] hover:text-[#111827] hover:bg-[#F1F5F9]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {(statusFilter !== 'tous' || searchQuery.trim().length > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFFBEB] border border-[#FCD34D] rounded-xl px-3.5 py-2 text-xs text-[#92400E]">
            <span>
              Affichage filtré : <strong className="text-[#111827]">{visibleModules.length}</strong> sur{' '}
              <strong className="text-[#111827]">{OFFICIAL_MODULES.length}</strong> modules
            </span>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('tous');
              }}
              className="px-2.5 py-1 bg-[#14532d] hover:bg-[#0f3d22] text-white font-bold rounded-lg cursor-pointer"
            >
              Afficher les 12 modules
            </button>
          </div>
        )}

        {visibleModules.length === 0 ? (
          <div className="bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl p-8 text-center shadow-sm">
            <p className="text-sm font-medium text-[#111827]">
              Aucun module ne correspond à votre recherche.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('tous');
              }}
              className="mt-3 px-4 py-2 text-xs font-bold text-white bg-[#14532d] hover:bg-[#0f3d22] rounded-lg cursor-pointer"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div
            data-testid="modules-grid"
            className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-5 w-full max-w-full"
          >
            {sortedModules.map((mod) => {
              const status = (statusOverrides && statusOverrides[mod.id]) ?? mod.defaultStatus;
              const isHighlighted = capabilities.highlightedModules.includes(mod.id);
              const displayOrder = ARTICLE_5_ORDER_BY_ID[mod.id] ?? mod.order;

              const isLockedAdminCard = mod.id === 'africa-management' && !showAdminModule;

              return (
                <button
                  key={mod.id}
                  type="button"
                  data-testid={`module-card-${mod.id}`}
                  onClick={() => {
                    if (
                      status === 'en-preparation' &&
                      (mod.id === 'africa-pay' || !isVerifiedAdmin)
                    ) {
                      setUpcomingModal({
                        step: 3,
                        featureTitle:
                          mod.id === 'africa-pay'
                            ? `${String(displayOrder).padStart(2, '0')} · ${mod.name} (Mobile Money)`
                            : `${String(displayOrder).padStart(2, '0')} · ${mod.name}`,
                        allowPayDemo: mod.id === 'africa-pay',
                      });
                      return;
                    }
                    onOpenModule(mod.id);
                  }}
                  className={`group text-left bg-[#14532d] hover:bg-[#1a6638] border-2 rounded-2xl flex flex-col justify-between transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#d97706] shadow-sm hover:shadow-md p-4 sm:p-5 h-full min-h-[168px] sm:min-h-[200px] w-full max-w-full min-w-0 overflow-hidden antialiased break-normal hyphens-none ${
                    isLockedAdminCard
                      ? 'border-[#fcd34d]'
                      : isHighlighted
                        ? 'border-[#fcd34d] ring-1 ring-[#fcd34d]/40'
                        : 'border-[#d97706]'
                  }`}
                >
                  <div className="space-y-3 w-full min-w-0">
                    <div className="flex flex-col items-center text-center w-full">
                      <div className="w-full flex justify-end mb-1">
                        <span
                          data-testid={isLockedAdminCard ? 'admin-only-badge' : undefined}
                          className={`tabular-nums text-xs font-semibold leading-none px-2 py-1 rounded-lg border shrink-0 inline-flex items-center gap-1 whitespace-nowrap ${
                            isLockedAdminCard
                              ? 'text-[#fcd34d] bg-[#0f3d22] border-[#fcd34d]'
                              : 'text-[#fcd34d] bg-[#0f3d22] border-[#d97706]'
                          }`}
                        >
                          {isLockedAdminCard && <span aria-hidden="true">🔒</span>}
                          <span>{String(displayOrder).padStart(2, '0')}</span>
                        </span>
                      </div>
                      <ModuleMedallion id={mod.id} size={96} className="mb-2.5 shadow-md" />
                      <h3 className="font-sans text-lg sm:text-xl font-bold leading-snug text-[#F4C430] tracking-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                        {mod.name}
                      </h3>
                    </div>

                    <div className="w-full min-w-0">
                      <p className="text-sm font-semibold text-[#fcd34d] mt-1 break-normal hyphens-none leading-snug text-center sm:text-left">
                        {mod.tagline}
                      </p>
                      <p className="text-sm font-normal text-[#f9fafb] mt-1.5 leading-relaxed break-normal hyphens-none text-center sm:text-left">
                        {mod.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3.5 sm:mt-4 pt-3 border-t border-[#d97706]/40 flex items-center justify-between gap-2 w-full min-w-0">
                    <div className="min-w-0" data-testid={`module-status-badge-${mod.id}`}>
                      {isLockedAdminCard ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 leading-none">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{formatModuleStatusLabel(status)}</span>
                        </span>
                      ) : (
                        renderStatusInline(status)
                      )}
                    </div>
                    <span className="text-xs font-semibold leading-none group-hover:translate-x-0.5 inline-flex items-center gap-1 transition-transform whitespace-nowrap shrink-0 text-white break-normal hyphens-none">
                      <span>{isLockedAdminCard ? 'Déverrouiller' : 'Ouvrir'}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section
        aria-labelledby="about-afrinexia-heading"
        data-testid="about-afrinexia-card"
        className="bg-white border border-[#DCE6E0] rounded-2xl p-4 sm:p-5 shadow-sm space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EDE8] pb-2.5">
          <h2
            id="about-afrinexia-heading"
            className="font-sans text-lg sm:text-xl font-bold text-[#14532d] leading-snug"
          >
            À propos d’AFRINEXIA
          </h2>
          <span className="px-2.5 py-1 rounded-full bg-[#EBF7F0] border border-[#0B5D3B]/30 text-[#14532d] text-xs font-semibold leading-none">
            Technologie et services numériques
          </span>
        </div>
        <div className="space-y-2 text-sm font-normal text-[#4B5563] leading-relaxed">
          <p>
            <strong>AFRINEXIA</strong> a pour objectif de faciliter l’accès à l’intelligence, aux connaissances et aux services numériques en Afrique et dans le monde, conformément à sa signature officielle : <em>L’intelligence qui relie l’Afrique et le monde — Ensemble vers la réussite</em>. Elle structure cet accompagnement à travers ses douze modules thématiques.
          </p>
          <p>
            Son fondateur et propriétaire est <strong>Ndolom Amine (Amine DaDa)</strong>.
          </p>
          <p>
            Basée à <strong>Brazzaville, en République du Congo</strong>, la plateforme ambitionne de dynamiser le développement technologique et socio-économique du continent en connectant les talents, les entreprises et les citoyens. À travers un écosystème complet allant de l’intelligence artificielle à l’éducation et au commerce, AFRINEXIA ambitionne de devenir un pont numérique de référence pour l’avenir de l’Afrique et ses partenaires mondiaux.
          </p>
        </div>
      </section>

      <UpcomingFeatureModal
        open={Boolean(upcomingModal)}
        step={upcomingModal?.step ?? 3}
        featureTitle={upcomingModal?.featureTitle}
        onClose={() => setUpcomingModal(null)}
        secondaryActionLabel={upcomingModal?.allowPayDemo ? 'Tester le simulateur Démo' : undefined}
        onSecondaryAction={
          upcomingModal?.allowPayDemo
            ? () => {
                setUpcomingModal(null);
                onOpenModule('africa-pay');
              }
            : undefined
        }
      />
    </div>
  );
}
