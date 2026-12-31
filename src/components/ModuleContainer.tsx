import { ArrowLeft } from 'lucide-react';
import {
  OFFICIAL_MODULES,
  formatModuleStatusLabel,
  type ModuleId,
  type ModuleStatus,
  type UserCategory,
} from '../utils/ecosystem';
import type { ModerationReport } from '../data/seedData';
import { ModuleIcon } from './ModuleIcon';
import { ModuleMedallion } from './ModuleMedallion';
import { OfficialLogoSymbol } from './OfficialLogo';
import { AfricaAiView } from './modules/AfricaAiView';
import { AfricaVoiceView } from './modules/AfricaVoiceView';
import {
  AfricaCallPanel,
  AfricaBusinessPanel,
  AfricaPayPanel,
} from './modules/EconomyModulesView';
import {
  AfricaCulturePanel,
  AfricaNewsPanel,
  AfricaMapPanel,
  AfricaLearnPanel,
} from './modules/KnowledgeModulesView';
import {
  AfricaCommunityPanel,
  AfricaConnectPanel,
  AfricaManagementPanel,
} from './modules/SocialManagementView';

interface ModuleContainerProps {
  moduleId: ModuleId;
  userCategory: UserCategory;
  isAdminVerified?: boolean;
  isAdminAuthenticated?: boolean;
  onAdminAuthChange?: (authenticated: boolean) => void;
  userName: string;
  ecoMode: boolean;
  isOffline: boolean;
  statusOverrides: Partial<Record<ModuleId, ModuleStatus>>;
  onChangeModuleStatus: (id: ModuleId, status: ModuleStatus) => void;
  reports: ModerationReport[];
  onAddReport: (
    module: ModerationReport['module'],
    targetTitle: string,
    reason: string
  ) => void;
  onResolveReport: (id: string, nextStatus: ModerationReport['status']) => void;
  onBack: () => void;
  onOpenModule: (id: ModuleId) => void;
  customLogo?: string | null;
}

export function ModuleContainer({
  moduleId,
  userCategory,
  isAdminVerified,
  isAdminAuthenticated,
  onAdminAuthChange,
  userName,
  ecoMode,
  isOffline,
  statusOverrides,
  onChangeModuleStatus,
  reports,
  onAddReport,
  onResolveReport,
  onBack,
  onOpenModule,
  customLogo,
}: ModuleContainerProps) {
  const mod = OFFICIAL_MODULES.find((m) => m.id === moduleId) ?? OFFICIAL_MODULES[0];
  const effectiveStatus = statusOverrides[mod.id] ?? mod.defaultStatus;
  const displayOrder = mod.order;
  const displayCategory =
    mod.id === 'africa-business' ? 'Commerce & Entreprises' : mod.category;

  const renderContent = () => {
    switch (moduleId) {
      case 'africa-ai':
        return (
          <AfricaAiView
            userCategory={userCategory}
            isAdminAuthenticated={isAdminAuthenticated}
            userName={userName}
            ecoMode={ecoMode}
            isOffline={isOffline}
            onOpenModule={onOpenModule}
          />
        );
      case 'africa-voice':
        return (
          <AfricaVoiceView
            ecoMode={ecoMode}
            isOffline={isOffline}
            userCategory={userCategory}
            isAdminAuthenticated={isAdminAuthenticated}
          />
        );
      case 'africa-call':
        return (
          <AfricaCallPanel
            onReport={onAddReport}
            ecoMode={ecoMode}
            userName={userName}
            isAdminAuthenticated={Boolean(isAdminAuthenticated || isAdminVerified)}
          />
        );
      case 'africa-business':
        return (
          <AfricaBusinessPanel
            ecoMode={ecoMode}
            isOffline={isOffline}
            userCategory={userCategory}
            userName={userName}
          />
        );
      case 'africa-pay':
        return <AfricaPayPanel />;
      case 'africa-culture':
        return <AfricaCulturePanel ecoMode={ecoMode} isOffline={isOffline} />;
      case 'africa-news':
        return (
          <AfricaNewsPanel
            ecoMode={ecoMode}
            isOffline={isOffline}
            onReport={onAddReport}
          />
        );
      case 'africa-map':
        return <AfricaMapPanel />;
      case 'africa-learn':
        return <AfricaLearnPanel ecoMode={ecoMode} isOffline={isOffline} />;
      case 'africa-community':
        return (
          <AfricaCommunityPanel
            userName={userName}
            userCategory={userCategory}
            onReport={onAddReport}
            onOpenModule={onOpenModule}
          />
        );
      case 'africa-connect':
        return <AfricaConnectPanel />;
      case 'africa-management':
        return (
          <AfricaManagementPanel
            userCategory={userCategory}
            isAdminVerified={isAdminVerified}
            isAdminAuthenticated={isAdminAuthenticated}
            onAdminAuthChange={onAdminAuthChange}
            adminAuthorName={userName}
            statusOverrides={statusOverrides}
            onChangeModuleStatus={onChangeModuleStatus}
            reports={reports}
            onResolveReport={onResolveReport}
          />
        );
    }
  };

  const statusDotClass =
    effectiveStatus === 'disponible'
      ? 'bg-emerald-400'
      : effectiveStatus === 'en-test'
      ? 'bg-[#f59e0b]'
      : 'bg-gray-300';
  const statusTextClass =
    effectiveStatus === 'disponible'
      ? 'text-emerald-300'
      : effectiveStatus === 'en-test'
      ? 'text-[#fcd34d]'
      : 'text-gray-200';

  return (
    <div className="space-y-4 w-full max-w-full overflow-x-hidden p-0.5">
      <div className="bg-[#14532d] border-2 border-[#d97706] rounded-2xl p-4 sm:p-6 space-y-3.5 shadow-sm antialiased max-w-full">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#d97706]/40">
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 sm:px-4 py-2 min-h-[40px] bg-[#0f3d22] hover:bg-[#1a6638] text-white border border-[#d97706] rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {(isAdminVerified ?? (isAdminAuthenticated && userCategory === 'Administrateur'))
                ? 'Retour aux 12 modules'
                : 'Retour aux 11 modules'}
            </span>
          </button>

          <div className="flex items-center gap-2 bg-white/10 border border-[#d97706]/60 rounded-xl px-2.5 py-1 shadow-2xs shrink-0">
            <OfficialLogoSymbol customLogo={customLogo} size={24} className="border-[#d97706]/70" />
            <span className="font-extrabold text-white text-[11px] hidden sm:inline">AFRINEXIA</span>
          </div>
        </div>

        <div className="flex items-center gap-3.5 min-w-0 pr-1">
          <ModuleMedallion id={mod.id} size={56} className="shadow-md shrink-0" />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug">
              <span className="text-[11px] sm:text-xs font-extrabold text-[#fcd34d] uppercase tracking-wide">
                Module {String(displayOrder).padStart(2, '0')}
              </span>
              <span className="text-[#f59e0b]/80 text-[11px] sm:text-xs" aria-hidden="true">·</span>
              <span className="text-[11px] sm:text-xs font-semibold text-gray-100">
                {displayCategory}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold shrink-0 ${statusTextClass}`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${statusDotClass}`}
                  aria-hidden="true"
                />
                <span>{formatModuleStatusLabel(effectiveStatus)}</span>
              </span>
            </div>
            <h2 className="font-display text-[17px] sm:text-2xl font-extrabold text-white leading-tight tracking-tight sm:tracking-normal break-normal hyphens-none">
              {String(displayOrder).padStart(2, '0')}. {mod.name}
            </h2>
          </div>
        </div>

        <p className="text-xs sm:text-sm font-medium text-gray-100 pt-2 border-t border-[#d97706]/40 leading-relaxed">
          {mod.tagline}
        </p>
      </div>

      <div>
        {renderContent()}
      </div>
    </div>
  );
}
