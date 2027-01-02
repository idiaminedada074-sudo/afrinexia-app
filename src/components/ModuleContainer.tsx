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
      ? 'bg-[#10B981]'
      : effectiveStatus === 'en-test'
      ? 'bg-[#F59E0B]'
      : 'bg-[#9CA3AF]';
  const statusTextClass =
    effectiveStatus === 'disponible'
      ? 'text-[#047857] dark:text-[#6EE7B7]'
      : effectiveStatus === 'en-test'
      ? 'text-[#B45309] dark:text-[#FBBF24]'
      : 'text-[#4B5563] dark:text-[#9CA3AF]';

  return (
    <div className="space-y-4 w-full max-w-full overflow-x-hidden p-0.5">
      <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-6 space-y-3.5 shadow-xs antialiased max-w-full transition-colors">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800">
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 sm:px-4 py-2 min-h-[40px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#1F2D27] text-[#1B4D3E] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs font-semibold leading-none inline-flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Retour aux 12 modules</span>
          </button>

          <div className="flex items-center gap-2 bg-[#F8FAFC] dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 rounded-xl px-2.5 py-1 shadow-xs shrink-0">
            <OfficialLogoSymbol customLogo={customLogo} size={24} className="border-[#D4AF37]/70" />
            <span className="font-bold text-[#1B4D3E] dark:text-[#F4C430] text-xs leading-none hidden sm:inline">AFRINEXIA</span>
          </div>
        </div>

        <div className="flex items-center gap-3.5 min-w-0 pr-1">
          <ModuleMedallion id={mod.id} size={56} className="shadow-md shrink-0" />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 leading-none">
              <span className="text-xs font-semibold leading-none text-[#B45309] dark:text-[#F4C430]">
                Module {String(displayOrder).padStart(2, '0')}
              </span>
              <span className="text-[#D4AF37] text-xs leading-none" aria-hidden="true">·</span>
              <span className="text-xs font-semibold leading-none text-[#4B5563] dark:text-[#D1D5DB]">
                {displayCategory}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold leading-none shrink-0 ${statusTextClass}`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${statusDotClass}`}
                  aria-hidden="true"
                />
                <span>{formatModuleStatusLabel(effectiveStatus)}</span>
              </span>
            </div>
            <h1 className="font-sans text-2xl sm:text-3xl font-bold text-[#1B4D3E] dark:text-[#F4C430] tracking-tight leading-tight break-normal hyphens-none">
              {String(displayOrder).padStart(2, '0')}. {mod.name}
            </h1>
          </div>
        </div>

        <p className="text-sm font-normal text-[#374151] dark:text-[#D1D5DB] pt-2 border-t border-slate-200/80 dark:border-slate-800 leading-relaxed">
          {mod.tagline}
        </p>
      </div>

      <div>
        {renderContent()}
      </div>
    </div>
  );
}
