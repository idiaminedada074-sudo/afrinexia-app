import { useEffect } from 'react';
import { X, Zap, Clock, ArrowRight, LayoutGrid } from 'lucide-react';
import { AFRINEXIA_OFFICIAL_V23 } from '../utils/managementHelpers';

interface AboutRoadmapModalProps {
  open: boolean;
  ecoMode: boolean;
  onToggleEcoMode: () => void;
  onClose: () => void;
  onOpenUpcomingStage: (step: 3 | 4, featureTitle: string) => void;
  onOpenModulesList?: () => void;
  onOpenProfile?: () => void;
}

export function AboutRoadmapModal({
  open,
  ecoMode,
  onToggleEcoMode,
  onClose,
  onOpenUpcomingStage,
  onOpenModulesList,
  onOpenProfile,
}: AboutRoadmapModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-roadmap-modal-title"
      data-testid="about-roadmap-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#F8FAFC] dark:bg-[#0A0F12] border-t sm:border border-slate-200/80 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl w-full max-w-3xl max-h-[88vh] overflow-y-auto shadow-2xl">
        {/* Sticky header */}
        <div className="sticky top-0 z-10 bg-white dark:bg-[#12181B] border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="about-roadmap-modal-title"
              className="font-sans text-base sm:text-lg font-bold text-[#14532d] dark:text-[#F4C430] leading-snug truncate"
            >
              Feuille de route &amp; Vision
            </h2>
            <p className="text-xs text-[#4B5563] dark:text-[#D1D5DB] leading-none mt-0.5 truncate">
              Marché pilote : Brazzaville, République du Congo
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="about-roadmap-close-btn"
            aria-label="Fermer Feuille de route et Vision"
            className="w-10 h-10 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#12181B] hover:bg-[#EBF7F0] dark:hover:bg-[#1B2A24] text-[#111827] dark:text-[#F3F4F6] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {/* Déploiement progressif depuis Brazzaville & Mode Eco-Data */}
          <section
            aria-label="Déploiement progressif et Mode Eco-Data"
            className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-3"
          >
            <div className="space-y-1 border-b border-slate-200/80 dark:border-slate-800 pb-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-sans text-sm sm:text-base font-bold text-[#111827] dark:text-[#F3F4F6] leading-snug">
                  Déploiement progressif depuis Brazzaville
                </h3>
                <span className="text-xs font-semibold text-[#0B5D3B] dark:text-[#6EE7B7]">
                  12 services interconnectés
                </span>
              </div>
              <p className="text-xs text-[#4B5563] dark:text-[#D1D5DB] leading-relaxed">
                Pilotage officiel de l’écosystème numérique en République du Congo, reliant intelligence artificielle, langues locales, commerce et services du quotidien.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-[#111827] dark:text-[#F3F4F6]">
                  {ecoMode ? 'Mode Eco-Data actif' : 'Mode standard actif'}
                </h4>
                <p className="text-xs text-[#4B5563] dark:text-[#D1D5DB] mt-0.5 leading-relaxed">
                  {ecoMode
                    ? 'Images décoratives masquées pour économiser vos données mobiles.'
                    : 'Activez le mode Eco-Data pour alléger l’affichage sur connexion faible.'}
                </p>
              </div>
              <button
                type="button"
                id="eco-toggle-modal"
                onClick={onToggleEcoMode}
                aria-pressed={ecoMode}
                className={`px-4 py-2 min-h-[44px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 border transition-colors cursor-pointer whitespace-nowrap shrink-0 w-full sm:w-auto ${
                  ecoMode
                    ? 'bg-[#14532d] text-white border-[#14532d]'
                    : 'bg-[#F8FAFC] dark:bg-[#1B2429] text-[#111827] dark:text-[#F3F4F6] border-slate-200/80 dark:border-slate-800 hover:bg-[#EBF7F0] dark:hover:bg-[#1B2A24]'
                }`}
              >
                <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Mode Eco-Data : {ecoMode ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            {(onOpenModulesList || onOpenProfile) && (
              <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                {onOpenModulesList && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenModulesList();
                    }}
                    className="flex-1 min-h-[42px] px-3.5 py-2 bg-[#EBF7F0] dark:bg-[#132A20] hover:bg-[#D8EFE2] dark:hover:bg-[#1B3A2C] text-[#14532d] dark:text-[#6EE7B7] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <LayoutGrid className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Voir la liste détaillée des 12 modules</span>
                  </button>
                )}
                {onOpenProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProfile();
                    }}
                    className="flex-1 min-h-[42px] px-3.5 py-2 bg-white dark:bg-[#1B2429] hover:bg-[#F1F5F9] dark:hover:bg-[#243036] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <span>Gérer mon profil</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Feuille de route en 4 étapes */}
          <section
            data-testid="official-roadmap-section"
            aria-labelledby="roadmap-heading"
            className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2.5">
              <div>
                <h3
                  id="roadmap-heading"
                  className="font-sans text-base sm:text-lg font-bold text-[#111827] dark:text-[#F3F4F6] leading-snug"
                >
                  Feuille de route officielle AFRINEXIA
                </h3>
                <p className="text-xs text-[#4B5563] dark:text-[#D1D5DB] mt-0.5 leading-relaxed">
                  Évolution structurée en 4 étapes, du pilote de Brazzaville au déploiement régional et diaspora.
                </p>
              </div>
              <span className="text-xs font-semibold text-[#0B5D3B] dark:text-[#6EE7B7] whitespace-nowrap">
                4 étapes fixes
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {AFRINEXIA_OFFICIAL_V23.roadmap.map((stage) => {
                const isUpcoming = stage.stageNumber === 3 || stage.stageNumber === 4;
                const statusColor =
                  stage.statusBadge === 'Actif'
                    ? 'text-[#14532d] dark:text-[#6EE7B7]'
                    : stage.statusBadge === 'En cours'
                      ? 'text-[#065F46] dark:text-[#34D399]'
                      : stage.statusBadge === 'Prochainement'
                        ? 'text-[#B45309] dark:text-[#FBBF24]'
                        : 'text-[#1E3A8A] dark:text-[#93C5FD]';

                const inner = (
                  <>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span className="tabular-nums text-[#0B5D3B] dark:text-[#F4C430]">
                          0{stage.stageNumber}
                        </span>
                        <span
                          data-testid={`roadmap-badge-${stage.stageNumber}`}
                          className={statusColor}
                        >
                          {stage.statusBadge}
                        </span>
                      </div>
                      <h4 className="font-sans text-sm sm:text-base font-bold text-[#111827] dark:text-[#F3F4F6] leading-snug">
                        {stage.step}
                      </h4>
                      <p className="text-xs text-[#4B5563] dark:text-[#D1D5DB] leading-relaxed">
                        {stage.detail}
                      </p>
                    </div>
                    {isUpcoming && (
                      <span className="mt-3 pt-2 border-t border-slate-200/80 dark:border-slate-800 text-xs font-semibold text-[#B45309] dark:text-[#FBBF24] inline-flex items-center gap-1">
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
                      onClick={() => onOpenUpcomingStage(stage.stageNumber === 4 ? 4 : 3, stage.step)}
                      className="text-left bg-[#FAFDFB] dark:bg-[#172024] hover:bg-[#FFFBEB]/60 dark:hover:bg-[#231C0E] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 flex flex-col justify-between transition-colors cursor-pointer"
                    >
                      {inner}
                    </button>
                  );
                }

                return (
                  <div
                    key={stage.stageNumber}
                    data-testid={`roadmap-stage-${stage.stageNumber}`}
                    className="bg-[#FAFDFB] dark:bg-[#172024] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 flex flex-col justify-between"
                  >
                    {inner}
                  </div>
                );
              })}
            </div>
          </section>

          {/* À propos d'AFRINEXIA */}
          <section
            aria-labelledby="about-afrinexia-heading"
            data-testid="about-afrinexia-card"
            className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-2.5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2">
              <h3
                id="about-afrinexia-heading"
                className="font-sans text-base sm:text-lg font-bold text-[#14532d] dark:text-[#F4C430] leading-snug"
              >
                À propos d’AFRINEXIA
              </h3>
              <span className="text-xs font-medium text-[#4B5563] dark:text-[#D1D5DB]">
                Pilote Brazzaville · 12 modules
              </span>
            </div>
            <div className="space-y-2 text-sm text-[#4B5563] dark:text-[#D1D5DB] leading-relaxed">
              <p>
                <strong className="text-[#111827] dark:text-[#F3F4F6]">AFRINEXIA</strong> réunit l’intelligence artificielle, les langues locales, la communication, le commerce, la culture, l’information vérifiée, la cartographie, la formation et la gouvernance autour de sa devise : <em>L’intelligence qui relie l’Afrique et le monde — Ensemble vers la réussite</em>.
              </p>
              <p>
                Son fondateur et propriétaire est <strong className="text-[#111827] dark:text-[#F3F4F6]">Ndolom Amine (Amine DaDa)</strong>.
              </p>
              <p>
                Basée à <strong className="text-[#111827] dark:text-[#F3F4F6]">Brazzaville, en République du Congo</strong>, la plateforme connecte les talents, les entreprises et les citoyens dans une interface claire et économe en données.
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
