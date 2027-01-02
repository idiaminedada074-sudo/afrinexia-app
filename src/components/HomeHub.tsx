import { useState } from 'react';
import {
  Search,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  Clock,
  Lock,
  Info,
  User,
} from 'lucide-react';
import {
  OFFICIAL_MODULES,
  filterModules,
  formatModuleStatusLabel,
  getCategoryCapabilities,
  type ModuleId,
  type ModuleStatus,
  type UserCategory,
} from '../utils/ecosystem';
import { ARTICLE_5_OFFICIAL_MODULES } from '../utils/managementHelpers';
import { ModuleMedallion } from './ModuleMedallion';
import { OfficialLogo } from './OfficialLogo';
import { UpcomingFeatureModal } from './UpcomingFeatureModal';
import { AboutRoadmapModal } from './AboutRoadmapModal';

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
  onOpenProfile?: () => void;
  onOpenModulesList?: () => void;
  showHero: boolean;
  customLogo?: string | null;
}

export function HomeHub({
  userCategory,
  isAdminVerified,
  isAdminAuthenticated = false,
  userName,
  ecoMode,
  onToggleEcoMode,
  statusOverrides,
  onOpenModule,
  onOpenProfile,
  onOpenModulesList,
  showHero,
  customLogo,
}: HomeHubProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'tous' | ModuleStatus>('tous');
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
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

  const allSortedModules = [...OFFICIAL_MODULES].sort(
    (a, b) => (ARTICLE_5_ORDER_BY_ID[a.id] ?? a.order) - (ARTICLE_5_ORDER_BY_ID[b.id] ?? b.order)
  );
  const visibleModules = filterModules(OFFICIAL_MODULES, statusOverrides || {}, searchQuery, statusFilter);
  const sortedModules = [...visibleModules].sort(
    (a, b) => (ARTICLE_5_ORDER_BY_ID[a.id] ?? a.order) - (ARTICLE_5_ORDER_BY_ID[b.id] ?? b.order)
  );
  const capabilities = getCategoryCapabilities(
    isVerifiedAdmin ? userCategory : userCategory === 'Administrateur' ? 'Particulier' : userCategory
  );

  const handleModuleClick = (
    mod: (typeof OFFICIAL_MODULES)[number],
    status: ModuleStatus,
    displayOrder: number
  ) => {
    if (status === 'en-preparation' && (mod.id === 'africa-pay' || !isVerifiedAdmin)) {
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
  };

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

  if (showHero) {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const homeModules = normalizedQuery
      ? allSortedModules.filter((mod) => {
          const haystack = `${mod.name} ${mod.tagline} ${mod.description} ${mod.category}`.toLowerCase();
          return haystack.includes(normalizedQuery);
        })
      : allSortedModules;

    const getStatusDotClass = (status: ModuleStatus) => {
      if (status === 'disponible') return 'bg-[#10B981]';
      return 'bg-[#F59E0B]';
    };

    return (
      <div className="space-y-3 sm:space-y-4 w-full max-w-[100vw] overflow-x-hidden break-normal hyphens-none">
        {/* En-tête officiel adouci style Super-App (Blanc pur / Noir charbon, bordure fine neutre) */}
        <section
          data-testid="home-superapp-hero"
          aria-label="En-tête officiel AFRINEXIA"
          className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-2.5 sm:p-5 shadow-xs w-full max-w-full min-w-0 overflow-hidden antialiased transition-colors"
        >
          <OfficialLogo
            customLogo={customLogo}
            size={48}
            theme="light"
            asHeading
            frameless
            className="flex w-full max-w-full"
          />
        </section>

        {/* Barre de recherche rapide & indicateur discret Mode Eco-Data */}
        <section
          aria-label="Recherche rapide et mode Eco-Data"
          className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 w-full max-w-full min-w-0"
        >
          <div className="relative w-full sm:flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-[#6B7280] dark:text-[#9CA3AF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="home-quick-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un module..."
              aria-label="Rechercher un service parmi les 12 modules"
              className="w-full pl-10 pr-4 h-12 min-h-[48px] bg-white dark:bg-[#12181B] border border-[#D1D5DB] dark:border-slate-800 focus:border-[#1B6B3A] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B6B3A]/15 rounded-xl text-sm text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF] shadow-xs transition-colors"
            />
          </div>

          <button
            type="button"
            data-testid="home-eco-indicator"
            aria-pressed={ecoMode}
            onClick={onToggleEcoMode}
            title="Basculer le mode Eco-Data"
            className={`self-end sm:self-auto max-w-full shrink-0 min-h-[38px] sm:min-h-[48px] px-3.5 py-2 rounded-full sm:rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap shadow-xs ${
              ecoMode
                ? 'bg-[#EBF7F0] dark:bg-[#132A20] text-[#14532d] dark:text-[#6EE7B7] border-emerald-700/30 dark:border-emerald-500/40'
                : 'bg-white dark:bg-[#12181B] text-[#4B5563] dark:text-[#D1D5DB] border-slate-200/80 dark:border-slate-800 hover:bg-[#F8FAFC] dark:hover:bg-[#1B2429]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${ecoMode ? 'bg-[#10B981]' : 'bg-slate-400 dark:bg-slate-500'}`}
              aria-hidden="true"
            />
            <span>Mode Eco-Data : {ecoMode ? 'ON' : 'OFF'}</span>
          </button>
        </section>

        {/* Grille compacte des 12 médaillons circulaires */}
        <section
          aria-label="Les 12 modules officiels AFRINEXIA"
          className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl py-3 px-1.5 sm:p-6 shadow-xs w-full max-w-full space-y-2.5 transition-colors"
        >
          {homeModules.length === 0 ? (
            <div className="py-8 text-center space-y-2.5">
              <p className="text-sm text-[#4B5563] dark:text-[#D1D5DB]">
                Aucun service ne correspond à « {searchQuery.trim()} ».
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-4 py-2 min-h-[40px] bg-[#14532d] hover:bg-[#0f3d22] text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Afficher les 12 modules
              </button>
            </div>
          ) : (
            <>
              <div
                data-testid="modules-grid"
                className="grid grid-cols-3 sm:grid-cols-4 gap-x-1 gap-y-4 sm:gap-x-4 sm:gap-y-5 w-full max-w-full"
              >
                {homeModules.map((mod) => {
                  const rawStatus = (statusOverrides && statusOverrides[mod.id]) ?? mod.defaultStatus;
                  const dotStatus: ModuleStatus =
                    statusOverrides && statusOverrides[mod.id]
                      ? statusOverrides[mod.id]!
                      : mod.id === 'africa-call'
                        ? 'disponible'
                        : 'en-test';
                  const displayOrder = ARTICLE_5_ORDER_BY_ID[mod.id] ?? mod.order;
                  const isLockedAdminCard = mod.id === 'africa-management' && !showAdminModule;
                  const statusLabel = formatModuleStatusLabel(dotStatus);
                  const accessibleLabel = isLockedAdminCard
                    ? `${String(displayOrder).padStart(2, '0')} ${mod.name} — En test · Accès administrateur requis`
                    : `${String(displayOrder).padStart(2, '0')} ${mod.name} — ${statusLabel}`;

                  return (
                    <button
                      key={mod.id}
                      type="button"
                      data-testid={`module-card-${mod.id}`}
                      aria-label={accessibleLabel}
                      title={accessibleLabel}
                      onClick={() => handleModuleClick(mod, rawStatus, displayOrder)}
                      className="group flex flex-col items-center justify-start text-center gap-1.5 py-1 px-0.5 sm:py-2.5 sm:px-2 rounded-xl hover:bg-[#EBF7F0]/80 dark:hover:bg-[#1B2A24] active:scale-[0.97] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#d97706] min-w-0 min-h-[96px] sm:min-h-[108px]"
                    >
                      <div className="relative inline-flex items-center justify-center w-[68px] h-[68px] aspect-square shrink-0">
                        <ModuleMedallion
                          id={mod.id}
                          size={68}
                          sizeClassName="w-[68px] h-[68px] aspect-square shrink-0"
                          className={`rounded-full shadow-sm transition-transform duration-150 group-hover:scale-[1.04] ${
                            isLockedAdminCard ? 'border-[#fcd34d]' : ''
                          }`}
                        />
                        <span
                          data-testid={`module-status-dot-${mod.id}`}
                          data-status={dotStatus}
                          aria-hidden="true"
                          className={`absolute top-0 right-0 w-3 h-3 rounded-full ring-2 ring-white dark:ring-[#12181B] shadow-xs ${getStatusDotClass(dotStatus)}`}
                        />
                        {isLockedAdminCard && (
                          <span
                            data-testid="admin-only-badge"
                            aria-hidden="true"
                            className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#0f3d22] border border-[#fcd34d] text-[#fcd34d] flex items-center justify-center shadow-xs"
                          >
                            <Lock className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] sm:text-xs font-bold text-[#14532d] dark:text-[#F4C430] leading-[1.2] tracking-[-0.02em] text-center whitespace-normal [word-break:keep-all] [overflow-wrap:normal] w-full max-w-full">
                        {mod.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Légende discrète des points de statut */}
              <div
                aria-hidden="true"
                className="pt-2 border-t border-[#F1F5F2] dark:border-[#1F2930] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[10px] sm:text-[11px] text-[#4B5563] dark:text-[#D1D5DB]"
              >
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                  <span>Disponible</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
                  <span>En test</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Lock className="w-2.5 h-2.5 text-[#14532d] dark:text-[#F4C430]" />
                  <span>Admin</span>
                </span>
              </div>
            </>
          )}
        </section>

        {/* Accès rapide compact : Feuille de route & Vision & Profil */}
        <section
          aria-label="Feuille de route et profil"
          className="flex items-stretch gap-2.5 sm:gap-3 w-full max-w-full"
        >
          <button
            type="button"
            data-testid="open-about-roadmap-btn"
            onClick={() => setAboutModalOpen(true)}
            className="flex-1 min-h-[46px] px-2.5 sm:px-4 py-2 bg-white dark:bg-[#12181B] hover:bg-[#EBF7F0] dark:hover:bg-[#1B2A24] text-[#14532d] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 sm:gap-2 shadow-xs transition-colors cursor-pointer min-w-0 text-center"
          >
            <Info className="w-4 h-4 shrink-0 text-[#0B5D3B] dark:text-[#F4C430]" aria-hidden="true" />
            <span className="leading-tight whitespace-normal break-words">Feuille de route &amp; Vision</span>
          </button>

          <button
            type="button"
            data-testid="open-profile-btn"
            onClick={() => onOpenProfile?.()}
            className="shrink-0 sm:flex-1 min-h-[46px] px-4 py-2 bg-white dark:bg-[#12181B] hover:bg-[#EBF7F0] dark:hover:bg-[#1B2A24] text-[#14532d] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 sm:gap-2 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <User className="w-4 h-4 shrink-0 text-[#0B5D3B] dark:text-[#F4C430]" aria-hidden="true" />
            <span>Profil</span>
          </button>
        </section>

        <AboutRoadmapModal
          open={aboutModalOpen}
          ecoMode={ecoMode}
          onToggleEcoMode={onToggleEcoMode}
          onClose={() => setAboutModalOpen(false)}
          onOpenUpcomingStage={(step, featureTitle) => {
            setAboutModalOpen(false);
            setUpcomingModal({ step, featureTitle });
          }}
          onOpenModulesList={onOpenModulesList}
          onOpenProfile={onOpenProfile}
        />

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

  /* Vue catalogue détaillé (onglet « modules » depuis le menu principal) */
  return (
    <div className="space-y-6 w-full max-w-full overflow-x-hidden break-normal hyphens-none p-0.5">
      <section aria-labelledby="modules-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2
              id="modules-heading"
              className="font-sans text-lg sm:text-xl font-bold text-[#111827] dark:text-[#F4C430] leading-snug"
            >
              Les 12 modules officiels
            </h2>
            <p className="text-sm font-normal text-[#4B5563] dark:text-[#D1D5DB] leading-relaxed mt-1">
              Chaque service affiche clairement son état actuel : disponible, en test ou en préparation.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
            <div className="relative w-full sm:w-52">
              <Search
                className="w-4 h-4 text-[#6B7280] dark:text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un module..."
                aria-label="Rechercher parmi les 12 modules"
                className="pl-9 pr-3 py-2 min-h-[40px] bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-sm text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF] w-full"
              />
            </div>

            <div
              role="group"
              aria-label="Filtrer par disponibilité"
              className="grid grid-cols-4 gap-2 w-full sm:flex sm:items-center sm:gap-1 sm:w-auto p-1 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-lg shadow-xs"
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
                  title={
                    tab.id === 'disponible'
                      ? 'Disponibles'
                      : tab.id === 'en-test'
                        ? 'En test'
                        : tab.id === 'en-preparation'
                          ? 'En préparation'
                          : 'Tous'
                  }
                  className={`w-full py-2 sm:py-1.5 px-1 sm:px-3 text-xs font-bold rounded-md transition-colors cursor-pointer text-center flex items-center justify-center ${
                    statusFilter === tab.id
                      ? 'bg-[#14532d] text-white'
                      : 'text-[#374151] dark:text-[#D1D5DB] hover:text-[#111827] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#1B2429]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {(statusFilter !== 'tous' || searchQuery.trim().length > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFFBEB] dark:bg-[#231C0E] border border-slate-200/80 dark:border-slate-800 rounded-xl px-3.5 py-2 text-xs text-[#92400E] dark:text-[#FDE68A]">
            <span>
              Affichage filtré : <strong className="text-[#111827] dark:text-white">{visibleModules.length}</strong> sur{' '}
              <strong className="text-[#111827] dark:text-white">{OFFICIAL_MODULES.length}</strong> modules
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
          <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-8 text-center shadow-xs">
            <p className="text-sm font-medium text-[#111827] dark:text-[#F3F4F6]">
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
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5 w-full max-w-full"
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
                  onClick={() => handleModuleClick(mod, status, displayOrder)}
                  className="group text-left bg-white dark:bg-[#12181B] hover:bg-[#F8FAFC] dark:hover:bg-[#182126] border border-slate-200/80 dark:border-slate-800 rounded-2xl flex flex-col justify-between transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B4D3E] shadow-xs hover:shadow-sm p-4 sm:p-5 h-full min-h-[168px] sm:min-h-[200px] w-full max-w-full min-w-0 overflow-hidden antialiased break-normal hyphens-none"
                >
                  <div className="space-y-3 w-full min-w-0">
                    <div className="flex flex-col items-center text-center w-full">
                      <div className="w-full flex justify-end mb-1">
                        <span
                          data-testid={isLockedAdminCard ? 'admin-only-badge' : undefined}
                          className={`tabular-nums text-xs font-semibold leading-none px-2 py-1 rounded-lg border shrink-0 inline-flex items-center gap-1 whitespace-nowrap ${
                            isLockedAdminCard
                              ? 'text-[#B45309] dark:text-[#F4C430] bg-[#FFFBEB] dark:bg-[#182126] border-amber-300/80 dark:border-amber-700/60'
                              : 'text-[#1B4D3E] dark:text-[#F4C430] bg-[#F8FAFC] dark:bg-[#182126] border-slate-200/80 dark:border-slate-800'
                          }`}
                        >
                          {isLockedAdminCard && <Lock className="w-3 h-3" aria-hidden="true" />}
                          <span>{String(displayOrder).padStart(2, '0')}</span>
                        </span>
                      </div>
                      <ModuleMedallion id={mod.id} size={84} className="mb-2.5 shadow-md" />
                      <h3 className="font-sans text-lg sm:text-xl font-bold leading-snug text-[#1B4D3E] dark:text-[#F4C430] tracking-tight">
                        {mod.name}
                      </h3>
                    </div>

                    <div className="w-full min-w-0">
                      <p className="text-sm font-semibold text-[#B45309] dark:text-[#F4C430] mt-1 break-normal hyphens-none leading-snug text-center sm:text-left">
                        {mod.tagline}
                      </p>
                      <p className="text-sm font-normal text-[#374151] dark:text-[#D1D5DB] mt-1.5 leading-relaxed break-normal hyphens-none text-center sm:text-left">
                        {mod.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3.5 sm:mt-4 pt-3 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 w-full min-w-0">
                    <div className="min-w-0" data-testid={`module-status-badge-${mod.id}`}>
                      {isLockedAdminCard ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857] dark:text-[#6EE7B7] leading-none">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{formatModuleStatusLabel(status)}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold leading-none text-[#374151] dark:text-[#D1D5DB]">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              status === 'disponible'
                                ? 'bg-[#10B981]'
                                : status === 'en-test'
                                  ? 'bg-[#F59E0B]'
                                  : 'bg-[#9CA3AF]'
                            }`}
                            aria-hidden="true"
                          />
                          <span>{formatModuleStatusLabel(status)}</span>
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold leading-none group-hover:translate-x-0.5 inline-flex items-center gap-1 transition-transform whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded-lg bg-[#1B4D3E] text-white border border-[#1B4D3E] break-normal hyphens-none">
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
