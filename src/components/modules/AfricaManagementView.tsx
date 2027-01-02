import { useState, useEffect } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Banknote,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Download,
  FileText,
  History,
  KeyRound,
  Languages,
  Lock,
  MessageSquare,
  Newspaper,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  X,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  SEED_BUSINESSES,
  SEED_CONNECT_PROFILES,
  SEED_CULTURE,
  SEED_NEWS,
  SEED_POSTS,
  type ModerationReport,
} from '../../data/seedData';
import {
  addBusinessToModerationTrash,
  canAccessAdminModerationTools,
  getBusinessOriginBadge,
  loadCustomBusinessListings,
} from '../../utils/businessHelpers';
import {
  CENTRAL_LANGUAGE_CATALOG,
  USER_CATEGORIES,
  formatFcfa,
  formatModuleStatusLabel,
  getCategoryCapabilities,
  type ModuleId,
  type ModuleStatus,
  type UserCategory,
} from '../../utils/ecosystem';
import {
  AFRINEXIA_OFFICIAL_V23,
  AFRI_IA_EXECUTIVE_REPORTS,
  ARTICLE_5_OFFICIAL_MODULES,
  FOUNDER_AUTHORITY_BADGE,
  FOUNDER_GOVERNANCE_MOTTO,
  LOCKED_FOUNDER_RIGHTS,
  MODULE_PERFORMANCE_METRICS,
  MODULE_STATUS_OPTIONS,
  PILOT_FINANCE_OVERVIEW,
  TARIFF_PERIOD_OPTIONS,
  addOperationalAdminAccount,
  addRealFounderDecisionProposal,
  addRealValidatedFounderDecision,
  appendAuditLog,
  applyVerifiedModuleStatusChange,
  approveBusinessListing,
  approveCommunityPost,
  approveConnectProfile,
  approveCultureItem,
  approveNewsArticle,
  attemptDeleteAdminAccount,
  blockSensitiveOperation,
  canQuickActivateModule,
  cancelConfirmedSensitiveOperation,
  computeContinuityStage,
  countConfiguredActiveModules,
  createGovernanceBackupSnapshot,
  decideRealFounderProposal,
  deleteBusinessListing,
  deleteCommunityPost,
  deleteConnectProfile,
  deleteCultureItem,
  deleteNewsArticle,
  generateAuditReportText,
  ensureDefaultAdminSecretCode,
  hasFounderPinConfigured,
  isTariffActiveOrValidated,
  loadAuditLog,
  loadBackupMeta,
  loadBusinessModerationState,
  loadCommunityModerationState,
  loadConnectModerationState,
  loadCultureModerationState,
  loadDelegationState,
  loadFinanceState,
  loadNewsModerationState,
  loadPilotBudgetState,
  loadRealFounderDecisions,
  normalizeTariffPeriod,
  requiresModuleActivationConfirmation,
  setDeputyDelegationActive,
  setSimulatedInactivityDays,
  setupFounderPin,
  toggleOfficialTariffStatus,
  toggleOperationalAdminStatus,
  unblockSensitiveOperation,
  toggleModuleActiveStatus,
  updateAdminSecretCode,
  updateOfficialTariffDetails,
  updatePilotBudgetCard,
  verifyBusinessInfoListing,
  verifyCommunityInfoPost,
  verifyConnectInfoProfile,
  verifyCultureInfoItem,
  verifyFounderPin,
  verifyNewsInfoArticle,
  verifyProofAndConfirmSensitiveOperation,
  DEFAULT_ADMIN_SECRET_CODE,
  FOUNDER_KEY_V2,
  type AuditLogEntry,
  type BackupSnapshotMeta,
  type DelegationAndContinuityState,
  type FounderDecisionItem,
  type FounderFinanceState,
  type OfficialTariffEntry,
  type PilotBudgetCardKey,
  type PilotBudgetState,
  type TariffPeriodOption,
} from '../../utils/managementHelpers';
import { callAfricaAiAgent } from '../../utils/africaAiClient';
import {
  loadRealDemoReceipts,
  updateDemoReceiptApprovalStatus,
} from '../../utils/payHelpers';
import { getSafeLocalStorage } from '../../utils/sessionPrefs';
import {
  approveLanguageSuggestionGroup,
  getEffectiveLanguageVerificationStatus,
  getEffectiveOfflineSamplePhrases,
  getPhraseKeyByIndex,
  ignoreLanguageSuggestionGroup,
  loadHiddenLanguageIds,
  loadPendingLanguageSuggestions,
  markLanguageSuggestionInReviewGroup,
  restoreLanguageToCatalog,
  saveAdminLanguageEdit,
  type AdminLanguageEditPayload,
  type LanguageSuggestionItem,
  type LanguageVerificationStatus,
  type PhraseUsageKey,
} from '../../utils/voiceCommunityHelpers';
import {
  buildLocalFallbackSuggestionReview,
  formatTwoSimpleFrenchSentences,
  groupAndFilterPendingSuggestions,
  type GroupedLanguageSuggestion,
} from '../../utils/voiceSuggestionReview';
import { VOICE_USAGES_LABELS } from '../../utils/voiceZonesData';

type FounderSectionTab =
  | 'dashboard'
  | 'modules'
  | 'delegations'
  | 'finance'
  | 'audit';

interface StandardModerationButtonsProps {
  onApprove?: () => void;
  onReviewLater?: () => void;
  onRefuse?: () => void;
  showApprove?: boolean;
  showReviewLater?: boolean;
  showRefuse?: boolean;
  approveTestId?: string;
  reviewTestId?: string;
  refuseTestId?: string;
}

function StandardModerationButtons({
  onApprove,
  onReviewLater,
  onRefuse,
  showApprove = true,
  showReviewLater = true,
  showRefuse = true,
  approveTestId,
  reviewTestId,
  refuseTestId,
}: StandardModerationButtonsProps) {
  return (
    <div
      data-testid="standard-moderation-actions"
      className="flex flex-col gap-2 w-full lg:w-48 shrink-0"
    >
      {showApprove && onApprove && (
        <button
          type="button"
          data-testid={approveTestId}
          onClick={onApprove}
          className="w-full px-3.5 py-2.5 min-h-[40px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs sm:text-sm font-bold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <span aria-hidden="true">✓</span>
          <span>Approuver</span>
        </button>
      )}
      {showReviewLater && onReviewLater && (
        <button
          type="button"
          data-testid={reviewTestId}
          onClick={onReviewLater}
          className="w-full px-3.5 py-2.5 min-h-[40px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#B45309] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 text-xs sm:text-sm font-bold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <span aria-hidden="true">⏸</span>
          <span>Réviser plus tard</span>
        </button>
      )}
      {showRefuse && onRefuse && (
        <button
          type="button"
          data-testid={refuseTestId}
          onClick={onRefuse}
          className="w-full px-3.5 py-2.5 min-h-[40px] bg-[#FEF2F2] dark:bg-[#2A1215] hover:bg-[#FEE2E2] dark:hover:bg-[#3B171B] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] text-xs sm:text-sm font-bold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <span aria-hidden="true">✕</span>
          <span>Refuser</span>
        </button>
      )}
    </div>
  );
}

interface ThreeStepModerationButtonsProps {
  onVerifyInfo: () => void;
  onApprovePublish: () => void;
  onHideDelete: () => void;
  isInfoVerified: boolean;
  isVerified: boolean;
  verifyTestId?: string;
  approveTestId?: string;
  deleteTestId?: string;
}

function ThreeStepModerationButtons({
  onVerifyInfo,
  onApprovePublish,
  onHideDelete,
  isInfoVerified,
  isVerified,
  verifyTestId,
  approveTestId,
  deleteTestId,
}: ThreeStepModerationButtonsProps) {
  return (
    <div
      data-testid="three-step-moderation-actions"
      className="flex flex-col gap-2 w-full sm:w-56 shrink-0"
    >
      <button
        type="button"
        data-testid={verifyTestId}
        disabled={isInfoVerified || isVerified}
        onClick={onVerifyInfo}
        className="w-full px-3 py-2 min-h-[38px] bg-[#F59E0B] hover:bg-[#D97706] disabled:opacity-65 disabled:cursor-default text-[#111827] border border-amber-600/80 dark:border-amber-500/60 font-bold rounded-xl cursor-pointer inline-flex items-center justify-center gap-1.5 text-center transition-colors break-normal hyphens-none"
      >
        <span>✓ Vérifier (Infos claires)</span>
      </button>
      <button
        type="button"
        data-testid={approveTestId}
        disabled={isVerified}
        onClick={onApprovePublish}
        className="w-full px-3 py-2 min-h-[38px] bg-[#1B4D3E] hover:bg-[#14532d] disabled:opacity-65 disabled:cursor-default text-white border border-[#1B4D3E] font-bold rounded-xl cursor-pointer inline-flex items-center justify-center gap-1.5 text-center transition-colors break-normal hyphens-none"
      >
        <span>✅ Approuver &amp; Publier</span>
      </button>
      <button
        type="button"
        data-testid={deleteTestId}
        onClick={onHideDelete}
        className="w-full px-3 py-2 min-h-[38px] bg-[#FEF2F2] dark:bg-[#2A1215] hover:bg-[#FEE2E2] dark:hover:bg-[#3B171B] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] font-bold rounded-xl cursor-pointer inline-flex items-center justify-center gap-1.5 text-center transition-colors break-normal hyphens-none"
      >
        <span>🗑 Masquer / Supprimer</span>
      </button>
    </div>
  );
}

interface PilotFinanceCardsGridProps {
  verifiedRevenueFcfa: number;
  pilotBudget: PilotBudgetState;
  editingKey: PilotBudgetCardKey | null;
  amountDraft: string;
  noteDraft: string;
  editError: string | null;
  onOpenEditor: (key: PilotBudgetCardKey) => void;
  onChangeAmount: (value: string) => void;
  onChangeNote: (value: string) => void;
  onSave: (key: PilotBudgetCardKey) => void;
  onCancel: () => void;
  idPrefix: string;
}

function PilotFinanceCardsGrid({
  verifiedRevenueFcfa,
  pilotBudget,
  editingKey,
  amountDraft,
  noteDraft,
  editError,
  onOpenEditor,
  onChangeAmount,
  onChangeNote,
  onSave,
  onCancel,
  idPrefix,
}: PilotFinanceCardsGridProps) {
  const renderEditableBudgetCard = (
    cardKey: PilotBudgetCardKey,
    title: string,
    amountFcfa: number,
    noteText: string,
    accentTone: 'emerald' | 'amber'
  ) => {
    const isEditing = editingKey === cardKey;
    return (
      <div
        data-testid={`pilot-card-${cardKey}`}
        className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 space-y-2 flex flex-col justify-between"
      >
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span
              data-testid={`pilot-badge-${cardKey}`}
              className="inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 text-[#92400E] dark:text-[#F4C430] break-normal hyphens-none"
            >
              Budget prévisionnel (Pilote)
            </span>
            <button
              type="button"
              data-testid={`pilot-adjust-btn-${cardKey}`}
              aria-expanded={isEditing}
              onClick={() => onOpenEditor(cardKey)}
              className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#1B4D3E] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer transition-colors shrink-0 break-normal hyphens-none"
            >
              ✎ Ajuster
            </button>
          </div>
          <p
            className={`text-[11px] font-semibold break-normal hyphens-none ${
              accentTone === 'amber'
                ? 'text-[#B45309] dark:text-[#F4C430]'
                : 'text-[#4B5563] dark:text-[#9CA3AF]'
            }`}
          >
            {title}
          </p>
          <p
            data-testid={`pilot-amount-${cardKey}`}
            className={`font-mono-num text-base font-extrabold ${
              accentTone === 'amber'
                ? 'text-[#B45309] dark:text-[#F4C430]'
                : 'text-[#111827] dark:text-[#F3F4F6]'
            }`}
          >
            {formatFcfa(amountFcfa)}
          </p>
          <p
            data-testid={`pilot-note-${cardKey}`}
            className={`text-[11px] break-normal hyphens-none ${
              accentTone === 'amber'
                ? 'text-[#B45309] dark:text-[#F4C430]'
                : 'text-[#4B5563] dark:text-[#9CA3AF]'
            }`}
          >
            {noteText}
          </p>
        </div>

        {isEditing && (
          <div
            data-testid={`pilot-editor-${cardKey}`}
            className="mt-2 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-2"
          >
            <div className="space-y-1">
              <label
                htmlFor={`${idPrefix}-amount-${cardKey}`}
                className="block text-[11px] font-bold text-[#111827] dark:text-[#F3F4F6]"
              >
                Montant prévisionnel (FCFA)
              </label>
              <input
                id={`${idPrefix}-amount-${cardKey}`}
                data-testid={`pilot-amount-input-${cardKey}`}
                type="number"
                min={0}
                step={1000}
                inputMode="numeric"
                value={amountDraft}
                onChange={(e) => onChangeAmount(e.target.value)}
                className="w-full px-2.5 py-1.5 min-h-[38px] bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs font-mono-num text-[#111827] dark:text-[#F3F4F6]"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor={`${idPrefix}-note-${cardKey}`}
                className="block text-[11px] font-bold text-[#111827] dark:text-[#F3F4F6]"
              >
                Texte descriptif
              </label>
              <textarea
                id={`${idPrefix}-note-${cardKey}`}
                data-testid={`pilot-note-input-${cardKey}`}
                rows={2}
                value={noteDraft}
                onChange={(e) => onChangeNote(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
              />
            </div>
            {editError && (
              <p role="alert" className="text-[11px] font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                {editError}
              </p>
            )}
            <div className="flex flex-col sm:flex-row gap-1.5">
              <button
                type="button"
                data-testid={`pilot-save-btn-${cardKey}`}
                onClick={() => onSave(cardKey)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1 px-3 py-1.5 min-h-[36px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] font-bold rounded-lg cursor-pointer transition-colors"
              >
                <Save className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Enregistrer</span>
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="w-full sm:w-auto inline-flex items-center justify-center px-3 py-1.5 min-h-[36px] bg-white dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 text-[#4B5563] dark:text-[#D1D5DB] font-semibold rounded-lg cursor-pointer hover:bg-gray-50 dark:hover:bg-[#1E292F] transition-colors"
              >
                Annuler
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
      <div
        data-testid="pilot-card-revenues"
        className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 space-y-1.5"
      >
        <p className="text-[11px] font-semibold text-[#4B5563] dark:text-[#9CA3AF] break-normal hyphens-none">
          {PILOT_FINANCE_OVERVIEW.revenuesLabel}
        </p>
        <p className="font-mono-num text-base font-extrabold text-[#111827] dark:text-[#F3F4F6]">
          {formatFcfa(PILOT_FINANCE_OVERVIEW.revenuesFcfa + verifiedRevenueFcfa)}
        </p>
        <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] break-normal hyphens-none">
          {PILOT_FINANCE_OVERVIEW.revenuesNote}
        </p>
      </div>

      {renderEditableBudgetCard(
        'grants',
        PILOT_FINANCE_OVERVIEW.grantsLabel,
        pilotBudget.grantsFcfa,
        pilotBudget.grantsNote,
        'emerald'
      )}

      {renderEditableBudgetCard(
        'deployment',
        PILOT_FINANCE_OVERVIEW.deploymentBudgetLabel,
        pilotBudget.deploymentBudgetFcfa,
        pilotBudget.deploymentNote,
        'amber'
      )}
    </div>
  );
}

interface AfricaManagementPanelProps {
  userCategory: UserCategory;
  isAdminVerified?: boolean;
  isAdminAuthenticated?: boolean;
  onAdminAuthChange?: (authenticated: boolean) => void;
  adminAuthorName?: string;
  statusOverrides: Partial<Record<ModuleId, ModuleStatus>>;
  onChangeModuleStatus: (id: ModuleId, status: ModuleStatus) => void;
  reports: ModerationReport[];
  onResolveReport: (id: string, nextStatus: ModerationReport['status']) => void;
  initialUnlocked?: boolean;
  initialLinguisticTab?: 'suggestions' | 'hidden';
  initialSection?: FounderSectionTab;
}

export function AfricaManagementPanel({
  userCategory,
  isAdminVerified,
  isAdminAuthenticated,
  onAdminAuthChange,
  adminAuthorName,
  statusOverrides,
  onChangeModuleStatus,
  reports,
  onResolveReport,
  initialUnlocked = false,
  initialLinguisticTab = 'suggestions',
  initialSection = 'dashboard',
}: AfricaManagementPanelProps) {
  const storage = getSafeLocalStorage();

  // --- Accès Fondateur protégé par code secret alphanumérique (localStorage) ---
  const [founderUnlocked, setFounderUnlocked] = useState(
    initialUnlocked || Boolean(isAdminVerified ?? (isAdminAuthenticated && userCategory === 'Administrateur'))
  );

  useEffect(() => {
    if (isAdminVerified ?? (isAdminAuthenticated && userCategory === 'Administrateur')) {
      setFounderUnlocked(true);
    }
  }, [isAdminVerified, isAdminAuthenticated, userCategory]);

  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinFeedback, setPinFeedback] = useState<string | null>(null);

  const [newPinInput, setNewPinInput] = useState('');
  const [newPinConfirm, setNewPinConfirm] = useState('');
  const [showNewCodeFields, setShowNewCodeFields] = useState(false);

  // --- Navigation des 5 sections officielles ---
  const [activeSection, setActiveSection] = useState<FounderSectionTab>(initialSection);
  const [activeDashboardDetail, setActiveDashboardDetail] = useState<
    'ecosystem' | 'decisions' | 'finance' | null
  >(null);

  // --- État gouvernance Fondateur (données réelles initialisées à 0) ---
  const [decisions, setDecisions] = useState<FounderDecisionItem[]>(() =>
    loadRealFounderDecisions(storage)
  );
  const [showNewProposal, setShowNewProposal] = useState(false);
  const [proposalTitle, setProposalTitle] = useState('');
  const [proposalCategory, setProposalCategory] =
    useState<FounderDecisionItem['category']>('Stratégie');
  const [proposalBy, setProposalBy] =
    useState<FounderDecisionItem['proposedBy']>('AFRI IA');
  const [proposalImpact, setProposalImpact] = useState('');
  const [proposalSummary, setProposalSummary] = useState('');

  const [delegationState, setDelegationState] = useState<DelegationAndContinuityState>(() =>
    loadDelegationState(storage)
  );
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState('');
  const [delegationNotice, setDelegationNotice] = useState<string | null>(null);

  const [financeState, setFinanceState] = useState<FounderFinanceState>(() =>
    loadFinanceState(storage)
  );
  const [pilotBudget, setPilotBudget] = useState<PilotBudgetState>(() =>
    loadPilotBudgetState(storage)
  );
  const [editingPilotCard, setEditingPilotCard] = useState<PilotBudgetCardKey | null>(null);
  const [pilotAmountDraft, setPilotAmountDraft] = useState<string>('');
  const [pilotNoteDraft, setPilotNoteDraft] = useState<string>('');
  const [pilotEditError, setPilotEditError] = useState<string | null>(null);
  const [proofInputs, setProofInputs] = useState<Record<string, string>>({});
  const [opErrors, setOpErrors] = useState<Record<string, string | null>>({});
  const [editingTariffId, setEditingTariffId] = useState<string | null>(null);
  const [tariffAmountDraft, setTariffAmountDraft] = useState<string>('');
  const [tariffPeriodDraft, setTariffPeriodDraft] = useState<TariffPeriodOption>('Mensuel');
  const [tariffEditError, setTariffEditError] = useState<string | null>(null);
  const [financeNotice, setFinanceNotice] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>(() => loadAuditLog(storage));
  const [auditFilter, setAuditFilter] = useState<'Tous' | AuditLogEntry['category']>('Tous');
  const [backupMeta, setBackupMeta] = useState<BackupSnapshotMeta | null>(() =>
    loadBackupMeta(storage)
  );
  const [auditNotice, setAuditNotice] = useState<string | null>(null);

  const [reportFilter, setReportFilter] = useState<
    'Tous' | 'AFRI COMMUNITY' | 'AFRI NEWS' | 'AFRI CALL'
  >('Tous');
  const [, setSyncTick] = useState(0);
  const [validationFeedback, setValidationFeedback] = useState<string | null>(null);
  const [pendingLangSuggestions, setPendingLangSuggestions] = useState<LanguageSuggestionItem[]>(
    () => loadPendingLanguageSuggestions(storage)
  );
  const [langSuggestionNotice, setLangSuggestionNotice] = useState<string | null>(null);
  const [aiReviewByGroup, setAiReviewByGroup] = useState<
    Record<string, { text: string; source: 'gemini' | 'local' }>
  >({});
  const [aiReviewLoadingKey, setAiReviewLoadingKey] = useState<string | null>(null);

  // --- Gestion du panneau unifié Gouvernance Linguistique · AFRI VOICE ---
  const [linguisticTab, setLinguisticTab] = useState<'suggestions' | 'hidden'>(
    initialLinguisticTab
  );
  const [hiddenLanguageIds, setHiddenLanguageIds] = useState<string[]>(() =>
    loadHiddenLanguageIds(storage)
  );
  const [hiddenNotice, setHiddenNotice] = useState<string | null>(null);
  const [arrangingHiddenId, setArrangingHiddenId] = useState<string | null>(null);
  const [arrangingHiddenStatus, setArrangingHiddenStatus] =
    useState<LanguageVerificationStatus>('verified');
  const [arrangingHiddenPhrases, setArrangingHiddenPhrases] = useState<
    Array<{ key: PhraseUsageKey; context: string; local: string; phonetic: string }>
  >([]);

  // --- Onglets et saisie rapide Décisions & Finances ---
  const [decisionsFinanceTab, setDecisionsFinanceTab] = useState<'finances' | 'decisions'>(
    'finances'
  );
  const [quickDecisionText, setQuickDecisionText] = useState('');
  const [highlightedTarget, setHighlightedTarget] = useState<
    'modules' | 'decisions' | 'signalements' | null
  >(null);

  const navigateFromStatCard = (target: 'modules' | 'decisions' | 'signalements') => {
    setHighlightedTarget(target);
    if (target === 'modules') {
      setActiveSection('modules');
    } else if (target === 'decisions') {
      setActiveSection('dashboard');
      setDecisionsFinanceTab('decisions');
    } else {
      setActiveSection('dashboard');
      setReportFilter('Tous');
    }

    const anchorId =
      target === 'modules'
        ? 'founder-modules-control'
        : target === 'decisions'
        ? 'founder-decisions-registry'
        : 'founder-moderation-queue';

    setTimeout(() => {
      const el = document.getElementById(anchorId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);

    setTimeout(() => {
      setHighlightedTarget((prev) => (prev === target ? null : prev));
    }, 1800);
  };

  const [pendingModuleActivation, setPendingModuleActivation] = useState<{
    modId: ModuleId;
    modName: string;
    modOrder: number;
    currentStatus: ModuleStatus;
    nextStatus: ModuleStatus;
  } | null>(null);

  useEffect(() => {
    if (!pendingModuleActivation) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingModuleActivation(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingModuleActivation]);

  const isAdminAuthResolved =
    isAdminAuthenticated !== undefined
      ? isAdminAuthenticated
      : canAccessAdminModerationTools(userCategory);
  const isLegacyAdmin = canAccessAdminModerationTools(userCategory) && isAdminAuthResolved;
  const isModuleActivationAuthorized =
    isAdminVerified !== undefined
      ? isAdminVerified
      : Boolean(founderUnlocked || isLegacyAdmin);
  const resolvedAdminAuthor =
    adminAuthorName?.trim() &&
    adminAuthorName.trim().toLowerCase() !== 'visiteur afrinexia'
      ? adminAuthorName.trim()
      : userCategory === 'Administrateur'
      ? 'Administrateur'
      : 'Fondateur';
  const canAccessLinguisticGovernance = founderUnlocked || isLegacyAdmin;

  const refreshAudit = () => {
    setAuditLog(loadAuditLog(getSafeLocalStorage()));
  };

  useEffect(() => {
    ensureDefaultAdminSecretCode(getSafeLocalStorage());
  }, []);

  /* -------------------- Handlers Code d'accès Fondateur -------------------- */

  const handleSetupOrVerifyPin = (e?: React.FormEvent | React.MouseEvent | React.KeyboardEvent) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    setPinError(null);
    const s = getSafeLocalStorage();
    ensureDefaultAdminSecretCode(s);
    const pinConfigured = hasFounderPinConfigured(s);
    const cleanPin = pinInput.trim();
    const cleanConfirm = confirmPinInput.trim();

    if (!pinConfigured) {
      if (!cleanPin) {
        setPinError('Le code d’accès ne peut pas être vide.');
        return;
      }
      if (cleanPin !== cleanConfirm) {
        setPinError('La confirmation du code secret ne correspond pas.');
        return;
      }
      const res = setupFounderPin(s, cleanPin);
      if (!res.ok) {
        setPinError(res.error || 'Impossible d’enregistrer le code.');
        return;
      }
      setFounderUnlocked(true);
      onAdminAuthChange?.(true);
      setPinInput('');
      setConfirmPinInput('');
      refreshAudit();
      setPinFeedback('Code secret Fondateur enregistré et espace déverrouillé.');
    } else {
      if (verifyFounderPin(s, cleanPin)) {
        appendAuditLog(s, {
          actor: 'Fondateur',
          category: 'AUTH',
          action: 'Connexion FONDATEUR — AUTORITÉ PRINCIPALE',
          details: 'Authentification réussie sur AFRI MANAGEMENT.',
        });
        setDelegationState(setSimulatedInactivityDays(s, 0));
        refreshAudit();
        setFounderUnlocked(true);
        onAdminAuthChange?.(true);
        setPinInput('');
        setPinFeedback('Espace Fondateur déverrouillé.');
      } else {
        appendAuditLog(s, {
          actor: 'Contrôle d’accès',
          category: 'SÉCURITÉ',
          action: 'Tentative code d’accès incorrect bloquée',
          details: 'Accès Fondateur refusé après saisie d’un code erroné.',
        });
        refreshAudit();
        setPinError('Code d’accès Fondateur incorrect. Veuillez réessayer.');
      }
    }
  };

  const handleChangePin = (e?: React.FormEvent | React.MouseEvent | React.KeyboardEvent) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    setPinError(null);
    setPinFeedback(null);
    const res = updateAdminSecretCode(
      getSafeLocalStorage(),
      newPinInput.trim(),
      newPinConfirm.trim()
    );
    if (!res.ok) {
      setPinError(res.error || 'Impossible de modifier le code d’accès.');
      return;
    }
    setNewPinInput('');
    setNewPinConfirm('');
    setShowNewCodeFields(false);
    refreshAudit();
    setPinFeedback('Code d’accès Administrateur mis à jour avec succès');
  };

  const handleLockFounder = () => {
    appendAuditLog(getSafeLocalStorage(), {
      actor: 'Fondateur',
      category: 'AUTH',
      action: 'Verrouillage manuel du Tableau de Contrôle',
      details: 'Session Fondateur fermée proprement.',
    });
    refreshAudit();
    setFounderUnlocked(false);
    onAdminAuthChange?.(false);
    setPinFeedback('Tableau de Contrôle du Fondateur verrouillé.');
  };

  /* -------------------- Handlers Décisions & Modules -------------------- */

  const handleResolveDecision = (
    id: string,
    status: 'approuvee' | 'refusee' | 'reportee'
  ) => {
    setDecisions(decideRealFounderProposal(getSafeLocalStorage(), id, status));
    refreshAudit();
    setSyncTick((n) => n + 1);
  };

  const handleCreateProposal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposalTitle.trim() || !proposalSummary.trim()) return;
    setDecisions(
      addRealFounderDecisionProposal(getSafeLocalStorage(), {
        title: proposalTitle,
        category: proposalCategory,
        proposedBy: proposalBy,
        summary: proposalSummary,
        impactFcfa: proposalImpact,
      })
    );
    setProposalTitle('');
    setProposalImpact('');
    setProposalSummary('');
    setShowNewProposal(false);
    refreshAudit();
  };

  const handleResolveDemoReceipt = (
    receiptId: string,
    nextStatus: 'approuve' | 'refuse'
  ) => {
    const s = getSafeLocalStorage();
    updateDemoReceiptApprovalStatus(s, receiptId, nextStatus);
    appendAuditLog(s, {
      actor: 'Fondateur',
      category: 'FINANCES',
      action:
        nextStatus === 'approuve'
          ? 'Reçu FCFA approuvé par le Fondateur'
          : 'Reçu FCFA refusé par le Fondateur',
      details: `Reçu ${receiptId}`,
    });
    refreshAudit();
    setSyncTick((n) => n + 1);
    setFinanceNotice({
      type: 'ok',
      text:
        nextStatus === 'approuve'
          ? 'Reçu FCFA approuvé par le Fondateur.'
          : 'Reçu FCFA refusé par le Fondateur.',
    });
  };

  const commitModuleStatusChange = (
    modId: ModuleId,
    modName: string,
    currentStatus: ModuleStatus,
    nextStatus: ModuleStatus,
    confirmed: boolean
  ) => {
    const res = applyVerifiedModuleStatusChange(getSafeLocalStorage(), {
      isAdminVerified: isModuleActivationAuthorized,
      moduleId: modId,
      moduleName: modName,
      currentStatus,
      nextStatus,
      confirmed,
      author: resolvedAdminAuthor,
      overrides: statusOverrides,
    });
    if (!res.ok) {
      if (res.error) {
        setValidationFeedback(res.error);
      }
      return;
    }
    onChangeModuleStatus(modId, nextStatus);
    refreshAudit();
    setPendingModuleActivation(null);
    setValidationFeedback(
      `Module « ${modName} » passé à « ${formatModuleStatusLabel(nextStatus)} » et enregistré dans le journal d’audit (${res.auditEntry?.actor || resolvedAdminAuthor} · ${res.auditEntry?.timestamp || ''}).`
    );
  };

  const requestModuleStatusChange = (
    modId: ModuleId,
    modName: string,
    modOrder: number,
    currentStatus: ModuleStatus,
    nextStatus: ModuleStatus
  ) => {
    if (!isModuleActivationAuthorized) return;
    if (currentStatus === nextStatus) return;
    if (requiresModuleActivationConfirmation(currentStatus, nextStatus)) {
      setPendingModuleActivation({
        modId,
        modName,
        modOrder,
        currentStatus,
        nextStatus,
      });
      return;
    }
    commitModuleStatusChange(modId, modName, currentStatus, nextStatus, true);
  };

  /* -------------------- Handlers Validation Business / Connect -------------------- */

  const currentStorage = getSafeLocalStorage();
  const customBusinesses = loadCustomBusinessListings(currentStorage);
  const bizModState = loadBusinessModerationState(currentStorage);
  const realBusinesses = customBusinesses.filter(
    (b) => !bizModState.deletedIds.includes(b.id)
  );
  const managedBusinesses = [...customBusinesses, ...SEED_BUSINESSES].filter(
    (b) => !bizModState.deletedIds.includes(b.id)
  );

  const connectModState = loadConnectModerationState(currentStorage);
  const realConnectProfiles = connectModState.customProfiles.filter(
    (p) => !connectModState.deletedIds.includes(p.id)
  );
  const managedConnectProfiles = [
    ...connectModState.customProfiles,
    ...SEED_CONNECT_PROFILES,
  ].filter((p) => !connectModState.deletedIds.includes(p.id));

  const cultureModState = loadCultureModerationState(currentStorage);
  const managedCultureItems = [
    ...cultureModState.customItems,
    ...SEED_CULTURE,
  ].filter((c) => !cultureModState.deletedIds.includes(c.id));

  const newsModState = loadNewsModerationState(currentStorage);
  const managedNewsArticles = SEED_NEWS.filter(
    (n) => !newsModState.deletedIds.includes(n.id)
  );

  const communityModState = loadCommunityModerationState(currentStorage);
  const managedCommunityPosts = [
    ...communityModState.customPosts,
    ...SEED_POSTS,
  ].filter((p) => !communityModState.deletedIds.includes(p.id));

  const handleVerifyBusinessInfo = (id: string, name: string) => {
    const s = getSafeLocalStorage();
    verifyBusinessInfoListing(s, id);
    appendAuditLog(s, {
      actor: 'Fondateur',
      category: 'MODULES',
      action: 'Informations vérifiées (04 · AFRI BUSINESS)',
      details: name,
    });
    refreshAudit();
    setSyncTick((n) => n + 1);
    setValidationFeedback(
      `Fiche « ${name} » marquée avec le badge « Informations vérifiées » (en attente de publication définitive).`
    );
  };

  const handleApproveBusiness = (id: string, name: string) => {
    const s = getSafeLocalStorage();
    approveBusinessListing(s, id);
    appendAuditLog(s, {
      actor: 'Fondateur',
      category: 'MODULES',
      action: 'Offre AFRI BUSINESS approuvée & publiée',
      details: name,
    });
    refreshAudit();
    setSyncTick((n) => n + 1);
    setValidationFeedback(`Offre « ${name} » approuvée et publiée officiellement dans 04 · AFRI BUSINESS.`);
  };

  const handleDeleteBusiness = (id: string, name: string) => {
    const s = getSafeLocalStorage();
    const targetBiz = managedBusinesses.find((b) => b.id === id);
    if (targetBiz) {
      addBusinessToModerationTrash(s, targetBiz);
    }
    deleteBusinessListing(s, id);
    appendAuditLog(s, {
      actor: 'Fondateur',
      category: 'MODULES',
      action: 'Offre AFRI BUSINESS masquée / supprimée',
      details: name,
    });
    refreshAudit();
    setSyncTick((n) => n + 1);
    setValidationFeedback(`Offre « ${name} » masquée / supprimée de 04 · AFRI BUSINESS.`);
  };

  const handleVerifyConnectInfo = (id: string, name: string) => {
    const s = getSafeLocalStorage();
    verifyConnectInfoProfile(s, id);
    appendAuditLog(s, {
      actor: 'Fondateur',
      category: 'MODULES',
      action: 'Informations vérifiées (11 · AFRI CONNECT)',
      details: name,
    });
    refreshAudit();
    setSyncTick((n) => n + 1);
    setValidationFeedback(
      `Profil « ${name} » marqué « Informations vérifiées » (identité, organisation et localisation vérifiées).`
    );
  };

  const handleApproveConnect = (id: string, name: string) => {
    const s = getSafeLocalStorage();
    approveConnectProfile(s, id);
    appendAuditLog(s, {
      actor: 'Fondateur',
      category: 'MODULES',
      action: 'Profil AFRI CONNECT approuvé & publié',
      details: name,
    });
    refreshAudit();
    setSyncTick((n) => n + 1);
    setValidationFeedback(`Profil « ${name} » approuvé et publié officiellement dans 11 · AFRI CONNECT.`);
  };

  const handleDeleteConnect = (id: string, name: string) => {
    const s = getSafeLocalStorage();
    deleteConnectProfile(s, id);
    appendAuditLog(s, {
      actor: 'Fondateur',
      category: 'MODULES',
      action: 'Fiche AFRI CONNECT masquée / supprimée',
      details: name,
    });
    refreshAudit();
    setSyncTick((n) => n + 1);
    setValidationFeedback(`Fiche « ${name} » masquée / supprimée de 11 · AFRI CONNECT.`);
  };

  const handleVerifyCultureInfo = (id: string, title: string) => {
    const s = getSafeLocalStorage();
    verifyCultureInfoItem(s, id);
    appendAuditLog(s, {
      actor: 'Fondateur',
      category: 'MODULES',
      action: 'Informations vérifiées (06 · AFRI CULTURE)',
      details: title,
    });
    refreshAudit();
    setSyncTick((n) => n + 1);
    setValidationFeedback(
      `Fiche culturelle « ${title} » marquée « Informations vérifiées » (origine et droits vérifiés).`
    );
  };

  const handleApproveCulture = (id: string, title: string) => {
    const s = getSafeLocalStorage();
    approveCultureItem(s, id);
    appendAuditLog(s, {
      actor: 'Fondateur',
      category: 'MODULES',
      action: 'Contenu AFRI CULTURE approuvé & publié',
      details: title,
    });
    refreshAudit();
    setSyncTick((n) => n + 1);
    setValidationFeedback(`Contenu « ${title} » approuvé et publié officiellement dans 06 · AFRI CULTURE.`);
  };

  const handleDeleteCulture = (id: string, title: string) => {
    const s = getSafeLocalStorage();
    deleteCultureItem(s, id);
    appendAuditLog(s, {
      actor: 'Fondateur',
      category: 'MODULES',
      action: 'Contenu AFRI CULTURE masqué / supprimé',
      details: title,
    });
    refreshAudit();
    setSyncTick((n) => n + 1);
    setValidationFeedback(`Contenu « ${title} » masqué / supprimé de 06 · AFRI CULTURE.`);
  };

  const handleVerifyNewsInfo = (id: string, title: string) => {
    const s = getSafeLocalStorage();
    verifyNewsInfoArticle(s, id);
    appendAuditLog(s, {
      actor: 'Fondateur',
      category: 'MODULES',
      action: 'Informations vérifiées (07 · AFRI NEWS)',
      details: title,
    });
    refreshAudit();
    setSyncTick((n) => n + 1);
    setValidationFeedback(
      `Article « ${title} » marqué « Informations vérifiées » (source et localisation vérifiées).`
    );
  };

  const handleApproveNews = (id: string, title: string) => {
    const s = getSafeLocalStorage();
    approveNewsArticle(s, id);
    appendAuditLog(s, {
      actor: 'Fondateur',
      category: 'MODULES',
      action: 'Article AFRI NEWS approuvé & publié',
      details: title,
    });
    refreshAudit();
    setSyncTick((n) => n + 1);
    setValidationFeedback(`Article « ${title} » approuvé et publié officiellement dans 07 · AFRI NEWS.`);
  };

  const handleDeleteNews = (id: string, title: string) => {
    const s = getSafeLocalStorage();
    deleteNewsArticle(s, id);
    appendAuditLog(s, {
      actor: 'Fondateur',
      category: 'MODULES',
      action: 'Article AFRI NEWS masqué / supprimé',
      details: title,
    });
    refreshAudit();
    setSyncTick((n) => n + 1);
    setValidationFeedback(`Article « ${title} » masqué / supprimé de 07 · AFRI NEWS.`);
  };

  const handleVerifyCommunityInfo = (id: string, label: string) => {
    const s = getSafeLocalStorage();
    verifyCommunityInfoPost(s, id);
    appendAuditLog(s, {
      actor: 'Fondateur',
      category: 'MODULES',
      action: 'Informations vérifiées (10 · AFRI COMMUNITY)',
      details: label,
    });
    refreshAudit();
    setSyncTick((n) => n + 1);
    setValidationFeedback(
      `Publication de « ${label} » marquée « Informations vérifiées » (identité et groupe vérifiés).`
    );
  };

  const handleApproveCommunity = (id: string, label: string) => {
    const s = getSafeLocalStorage();
    approveCommunityPost(s, id);
    appendAuditLog(s, {
      actor: 'Fondateur',
      category: 'MODULES',
      action: 'Publication AFRI COMMUNITY approuvée & publiée',
      details: label,
    });
    refreshAudit();
    setSyncTick((n) => n + 1);
    setValidationFeedback(`Publication de « ${label} » approuvée et publiée officiellement dans 10 · AFRI COMMUNITY.`);
  };

  const handleDeleteCommunity = (id: string, label: string) => {
    const s = getSafeLocalStorage();
    deleteCommunityPost(s, id);
    appendAuditLog(s, {
      actor: 'Fondateur',
      category: 'MODULES',
      action: 'Publication AFRI COMMUNITY masquée / supprimée',
      details: label,
    });
    refreshAudit();
    setSyncTick((n) => n + 1);
    setValidationFeedback(`Publication de « ${label} » masquée / supprimée de 10 · AFRI COMMUNITY.`);
  };

  /* -------------------- Handlers Suggestions Linguistiques (AFRI VOICE) -------------------- */

  const filteredSuggestions = groupAndFilterPendingSuggestions(pendingLangSuggestions);

  const handleApproveLangSuggestionGroup = (group: GroupedLanguageSuggestion) => {
    if (!canAccessLinguisticGovernance) return;
    const s = getSafeLocalStorage();
    const res = approveLanguageSuggestionGroup(s, group.suggestionIds);
    if (res.ok) {
      setPendingLangSuggestions(loadPendingLanguageSuggestions(s));
      refreshAudit();
      const item = group.representative;
      setLangSuggestionNotice(
        `Suggestion approuvée et publiée pour « ${item.langName} » (${item.phraseContext}${
          group.consensusCount >= 2 ? ` · ${group.consensusCount} confirmations` : ''
        }) : phrase mise à jour dans AFRI VOICE (Fiche Pays + Lexique hors-ligne) et badge passé en ✓ Vérifié par locuteur natif.`
      );
    }
  };

  const handleReviewLaterLangSuggestionGroup = (group: GroupedLanguageSuggestion) => {
    if (!canAccessLinguisticGovernance) return;
    const s = getSafeLocalStorage();
    markLanguageSuggestionInReviewGroup(s, group.suggestionIds);
    setPendingLangSuggestions(loadPendingLanguageSuggestions(s));
    refreshAudit();
    const item = group.representative;
    setLangSuggestionNotice(
      `Suggestion conservée « En révision » pour « ${item.langName} » (${item.phraseContext}) afin d'être examinée plus tard.`
    );
  };

  const handleRejectLangSuggestionGroup = (group: GroupedLanguageSuggestion) => {
    if (!canAccessLinguisticGovernance) return;
    const s = getSafeLocalStorage();
    ignoreLanguageSuggestionGroup(s, group.suggestionIds);
    setPendingLangSuggestions(loadPendingLanguageSuggestions(s));
    refreshAudit();
    const item = group.representative;
    setLangSuggestionNotice(
      `Suggestion refusée et archivée pour « ${item.langName} » (${item.phraseContext}).`
    );
  };

  const handleRequestAiSuggestionReview = async (group: GroupedLanguageSuggestion) => {
    if (!canAccessLinguisticGovernance) return;
    const { representative, consensusCount, cities, diagnostic, groupKey } = group;
    setAiReviewLoadingKey(groupKey);
    const promptInput = [
      `Langue cible : ${representative.langName} (ID: ${representative.langId})`,
      `Contexte : ${representative.phraseContext}`,
      `Phrase actuelle : ${representative.currentExpression}`,
      `Proposition du locuteur : ${representative.suggestedExpression}`,
      `Ville(s) mentionnée(s) : ${cities.join(', ') || representative.speakerCity}`,
      `Confirmations utilisateurs : ${consensusCount}`,
      `Pré-diagnostic automatique : ${diagnostic.badgeLabel} — ${diagnostic.reason}`,
      'Explique en exactement 2 phrases simples en français pourquoi cette proposition est meilleure ou moins bonne que la phrase actuelle.',
    ].join('\n');

    try {
      const data = await callAfricaAiAgent<{ result?: string }>({
        task: 'lang_suggestion_review',
        input: promptInput,
        ecoMode: true,
      });
      const formatted = formatTwoSimpleFrenchSentences(data.result || '');
      if (formatted) {
        setAiReviewByGroup((prev) => ({
          ...prev,
          [groupKey]: { text: formatted, source: 'gemini' },
        }));
      } else {
        setAiReviewByGroup((prev) => ({
          ...prev,
          [groupKey]: {
            text: buildLocalFallbackSuggestionReview(group),
            source: 'local',
          },
        }));
      }
    } catch {
      setAiReviewByGroup((prev) => ({
        ...prev,
        [groupKey]: {
          text: buildLocalFallbackSuggestionReview(group),
          source: 'local',
        },
      }));
    } finally {
      setAiReviewLoadingKey((current) => (current === groupKey ? null : current));
    }
  };

  /* -------------------- Handlers Langues Masquées / En Révision -------------------- */

  const handleRestoreHiddenLanguage = (langId: string, langName: string) => {
    if (!canAccessLinguisticGovernance) return;
    const s = getSafeLocalStorage();
    const next = restoreLanguageToCatalog(s, langId, langName);
    setHiddenLanguageIds(next);
    if (arrangingHiddenId === langId) {
      setArrangingHiddenId(null);
    }
    refreshAudit();
    setHiddenNotice(
      `Fiche « ${langName} » réactivée immédiatement dans le catalogue public d’AFRI VOICE.`
    );
  };

  const handleOpenHiddenArranger = (lang: (typeof CENTRAL_LANGUAGE_CATALOG)[number]) => {
    if (!canAccessLinguisticGovernance) return;
    if (arrangingHiddenId === lang.id) {
      setArrangingHiddenId(null);
      return;
    }
    const s = getSafeLocalStorage();
    const currentPhrases = getEffectiveOfflineSamplePhrases(lang.id, s);
    const currentStatus = getEffectiveLanguageVerificationStatus(lang.id, s);
    setArrangingHiddenStatus(currentStatus);
    setArrangingHiddenPhrases(
      currentPhrases.map((p, idx) => ({
        key: getPhraseKeyByIndex(idx),
        context: p.context || VOICE_USAGES_LABELS[getPhraseKeyByIndex(idx)] || `Phrase ${idx + 1}`,
        local: p.local,
        phonetic: p.phonetic,
      }))
    );
    setArrangingHiddenId(lang.id);
    setHiddenNotice(null);
  };

  const handleSaveHiddenArrangement = (lang: (typeof CENTRAL_LANGUAGE_CATALOG)[number]) => {
    if (!canAccessLinguisticGovernance) return;
    const s = getSafeLocalStorage();
    const payload: AdminLanguageEditPayload = {
      langId: lang.id,
      langName: lang.canonicalName,
      status: arrangingHiddenStatus,
      phrases: arrangingHiddenPhrases,
    };
    saveAdminLanguageEdit(s, payload);
    setArrangingHiddenId(null);
    refreshAudit();
    setHiddenNotice(
      `Fiche « ${lang.canonicalName} » mise à jour avec succès (5 phrases, prononciation et statut enregistrés).`
    );
  };

  const renderRestrictedLinguisticGovernanceNotice = () => (
    <section
      data-testid="linguistic-governance-restricted"
      className="bg-[#F8FAFC] dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors"
    >
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h4 className="font-display text-sm sm:text-base font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#B45309] dark:text-[#F4C430] shrink-0" aria-hidden="true" />
            <span>Gouvernance Linguistique · AFRI VOICE</span>
          </h4>
          <span className="px-2 py-0.5 rounded-lg bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 text-[#92400E] dark:text-[#F4C430] text-[11px] font-bold">
            Accès restreint
          </span>
        </div>
        <p className="text-xs text-[#374151] dark:text-[#D1D5DB] leading-relaxed">
          Accès restreint : les onglets de validation (Suggestions et Masquées) ainsi que les
          boutons d’approbation et de rejet sont réservés exclusivement au profil Administrateur
          authentifié.
        </p>
      </div>
      <button
        type="button"
        onClick={() => {
          const el = document.getElementById('founder-pin-login');
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setTimeout(() => el.focus(), 200);
          }
        }}
        className="shrink-0 px-3.5 py-2 min-h-[40px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
      >
        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Authentification Admin</span>
      </button>
    </section>
  );

  const renderLinguisticGovernancePanel = () => {
    const hiddenEntries = CENTRAL_LANGUAGE_CATALOG.filter((l) =>
      hiddenLanguageIds.includes(l.id)
    );
    const isSuggestionsTab = linguisticTab === 'suggestions';

    return (
      <section
        data-testid="linguistic-governance-panel"
        className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs transition-colors"
      >
        {/* En-tête unifié du panneau */}
        <div className="px-4 py-3.5 border-b border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#F8FAFC] dark:bg-[#0A0F12]">
          <div className="min-w-0">
            <h4 className="font-display text-sm sm:text-base font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-2">
              <Languages className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430] shrink-0" aria-hidden="true" />
              <span>Gouvernance Linguistique · AFRI VOICE</span>
            </h4>
            <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] mt-0.5">
              Centralisez la validation communautaire et la révision des langues masquées avant leur mise en ligne.
            </p>
          </div>
          {isSuggestionsTab && filteredSuggestions.blockedCount > 0 && (
            <span
              data-testid="blocked-suggestions-badge"
              className="px-2.5 py-1 rounded-lg bg-[#FEF2F2] dark:bg-[#2A1215] border border-[#FECACA] dark:border-[#7F1D1D] text-[#B91C1C] dark:text-[#FCA5A5] text-[11px] font-semibold self-start sm:self-center shrink-0"
            >
              Pré-filtrage AFRI IA : {filteredSuggestions.blockedCount} proposition(s) bloquée(s)
            </span>
          )}
        </div>

        {/* Barre des 2 onglets */}
        <div
          role="tablist"
          data-linguistic-tabs="true"
          aria-label="Onglets Gouvernance Linguistique AFRI VOICE"
          className="px-3 sm:px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#12181B] flex flex-wrap gap-2 overflow-x-auto"
        >
          <button
            type="button"
            role="tab"
            id="tab-ling-suggestions"
            aria-selected={isSuggestionsTab}
            aria-controls="panel-ling-suggestions"
            aria-label={`Suggestions reçues (${filteredSuggestions.groups.length})`}
            onClick={() => setLinguisticTab('suggestions')}
            className={`shrink-0 grow sm:grow-0 inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-bold leading-snug text-center whitespace-normal border transition-colors cursor-pointer ${
              isSuggestionsTab
                ? 'bg-[#1B4D3E] text-white border-[#1B4D3E] shadow-2xs'
                : 'bg-[#F8FAFC] dark:bg-[#182126] text-[#374151] dark:text-[#D1D5DB] border-slate-200/80 dark:border-slate-800 hover:text-[#111827] dark:hover:text-[#F3F4F6] hover:bg-[#EBF7F0] dark:hover:bg-[#142920]'
            }`}
          >
            <Languages className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Suggestions ({filteredSuggestions.groups.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            id="tab-ling-hidden"
            aria-selected={!isSuggestionsTab}
            aria-controls="panel-ling-hidden"
            aria-label={`Langues masquées / En révision (${hiddenEntries.length})`}
            onClick={() => setLinguisticTab('hidden')}
            className={`shrink-0 grow sm:grow-0 inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-bold leading-snug text-center whitespace-normal border transition-colors cursor-pointer ${
              !isSuggestionsTab
                ? 'bg-[#1B4D3E] text-white border-[#1B4D3E] shadow-2xs'
                : 'bg-[#F8FAFC] dark:bg-[#182126] text-[#374151] dark:text-[#D1D5DB] border-slate-200/80 dark:border-slate-800 hover:text-[#111827] dark:hover:text-[#F3F4F6] hover:bg-[#EBF7F0] dark:hover:bg-[#142920]'
            }`}
          >
            <EyeOff
              className={`w-3.5 h-3.5 shrink-0 ${!isSuggestionsTab ? 'text-[#F4C430]' : 'text-[#B91C1C] dark:text-[#FCA5A5]'}`}
              aria-hidden="true"
            />
            <span>Masquées ({hiddenEntries.length})</span>
          </button>
        </div>

        {/* Onglet 1 : Suggestions reçues */}
        {isSuggestionsTab && (
          <div
            role="tabpanel"
            id="panel-ling-suggestions"
            aria-labelledby="tab-ling-suggestions"
            data-testid="lang-suggestions-queue"
          >
            {langSuggestionNotice && (
              <div
                role="status"
                className="mx-4 mt-3 bg-[#EBF7F0] dark:bg-[#142920] border border-[#1B4D3E]/30 dark:border-[#34D399]/30 text-[#1B4D3E] dark:text-[#34D399] rounded-xl px-3.5 py-2 text-xs font-semibold flex items-center justify-between gap-2"
              >
                <span>{langSuggestionNotice}</span>
                <button
                  type="button"
                  onClick={() => setLangSuggestionNotice(null)}
                  className="underline cursor-pointer shrink-0"
                >
                  OK
                </button>
              </div>
            )}

            {filteredSuggestions.groups.length === 0 ? (
              <p className="px-4 py-5 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                {filteredSuggestions.blockedCount > 0
                  ? 'Aucune suggestion valide en attente (les saisies vides, URL, caractères aléatoires ou propos inappropriés ont été filtrés automatiquement par AFRI IA).'
                  : 'Aucune suggestion linguistique en attente. Les propositions envoyées depuis AFRI VOICE (✎ Améliorer) apparaîtront ici.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                {(() => {
                  const suggestionById = new Map(pendingLangSuggestions.map((s) => [s.id, s]));
                  return filteredSuggestions.groups.map((group) => {
                  const item = group.representative;
                  const groupItems = group.suggestionIds
                    .map((id) => suggestionById.get(id))
                    .filter((s): s is LanguageSuggestionItem => Boolean(s));
                  const { diagnostic, consensusCount, cities, groupKey } = group;
                  const aiReview = aiReviewByGroup[groupKey];
                  const isReviewLoading = aiReviewLoadingKey === groupKey;
                  const diagnosticStyle =
                    diagnostic.level === 'coherent'
                      ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border-[#1B4D3E]/30 dark:border-[#34D399]/30'
                      : diagnostic.level === 'regional_variant'
                      ? 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border-amber-300/80 dark:border-amber-700/60'
                      : 'bg-[#FEF2F2] dark:bg-[#2A1215] text-[#B91C1C] dark:text-[#FCA5A5] border-[#FECACA] dark:border-[#7F1D1D]';

                  return (
                    <div
                      key={groupKey}
                      data-testid="lang-suggestion-row"
                      className="p-4 flex flex-col lg:flex-row lg:items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-[#111827] dark:text-[#F3F4F6] text-sm">{item.langName}</strong>
                          <span className="px-2 py-0.5 rounded bg-[#F8FAFC] dark:bg-[#0A0F12] text-[#1B4D3E] dark:text-[#34D399] border border-slate-200/80 dark:border-slate-800 text-[10px] font-bold">
                            {item.phraseContext}
                          </span>
                          <span
                            data-testid="ai-diagnostic-badge"
                            className={`px-2 py-0.5 rounded border text-[10px] font-bold ${diagnosticStyle}`}
                          >
                            {diagnostic.badgeLabel}
                          </span>
                          {consensusCount >= 2 && (
                            <span
                              data-testid="consensus-badge"
                              className="px-2 py-0.5 rounded bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 text-[#92400E] dark:text-[#F4C430] text-[10px] font-bold"
                            >
                              ★ Confirmé par {consensusCount} utilisateurs
                            </span>
                          )}
                          {groupItems.some((s) => s.status === 'in_review') && (
                            <span
                              data-testid="suggestion-in-review-badge"
                              className="px-2 py-0.5 rounded bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 text-[#B45309] dark:text-[#F4C430] text-[10px] font-bold"
                            >
                              En révision
                            </span>
                          )}
                          <span className="text-[11px] font-semibold text-[#B45309] dark:text-[#F4C430]">
                            Ville : {cities.join(' · ') || item.speakerCity}
                          </span>
                          <span className="text-[10px] text-[#4B5563] dark:text-[#9CA3AF]">{item.createdAt}</span>
                        </div>

                        <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">{diagnostic.reason}</p>

                        <p className="text-[#4B5563] dark:text-[#9CA3AF] break-words">
                          <strong className="text-[#111827] dark:text-[#F3F4F6]">Phrase actuelle :</strong>{' '}
                          {item.currentExpression}
                        </p>
                        <p className="text-[#111827] dark:text-[#F3F4F6] font-semibold break-words">
                          <strong>Suggestion utilisateur :</strong> {item.suggestedExpression}
                        </p>
                        {item.suggestedPhonetic && (
                          <p className="text-[#4B5563] dark:text-[#9CA3AF] italic break-words">
                            Prononciation proposée : {item.suggestedPhonetic}
                          </p>
                        )}

                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => handleRequestAiSuggestionReview(group)}
                            disabled={isReviewLoading}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-60"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                            <span>
                              {isReviewLoading
                                ? 'Analyse AFRI IA en cours...'
                                : "Demander l'avis détaillé d'AFRI IA"}
                            </span>
                          </button>
                        </div>

                        {aiReview && (
                          <div
                            data-testid="ai-suggestion-review"
                            className="mt-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 px-3 py-2 text-[11px] text-[#374151] dark:text-[#D1D5DB] leading-relaxed"
                          >
                            <span className="font-bold text-[#1B4D3E] dark:text-[#F4C430] block mb-0.5">
                              Avis AFRI IA ({aiReview.source === 'gemini' ? 'Analyse IA' : 'Analyse linguistique locale'}) :
                            </span>
                            <span>{aiReview.text}</span>
                          </div>
                        )}
                      </div>

                      <StandardModerationButtons
                        onApprove={() => handleApproveLangSuggestionGroup(group)}
                        onReviewLater={() => handleReviewLaterLangSuggestionGroup(group)}
                        onRefuse={() => handleRejectLangSuggestionGroup(group)}
                        showReviewLater={
                          groupItems.length === 0 || !groupItems.every((s) => s.status === 'in_review')
                        }
                        approveTestId="suggestion-approve-btn"
                        reviewTestId="suggestion-review-btn"
                        refuseTestId="suggestion-refuse-btn"
                      />
                    </div>
                  );
                  });
                })()}
              </div>
            )}
          </div>
        )}

        {/* Onglet 2 : Langues masquées / En révision */}
        {!isSuggestionsTab && (
          <div
            role="tabpanel"
            id="panel-ling-hidden"
            aria-labelledby="tab-ling-hidden"
            data-testid="hidden-languages-section"
          >
            {hiddenNotice && (
              <div
                role="status"
                className="mx-4 mt-3 bg-[#EBF7F0] dark:bg-[#142920] border border-[#1B4D3E]/30 dark:border-[#34D399]/30 text-[#1B4D3E] dark:text-[#34D399] rounded-xl px-3.5 py-2 text-xs font-semibold flex items-center justify-between gap-2"
              >
                <span>{hiddenNotice}</span>
                <button
                  type="button"
                  onClick={() => setHiddenNotice(null)}
                  className="underline cursor-pointer shrink-0"
                >
                  OK
                </button>
              </div>
            )}

            {hiddenEntries.length === 0 ? (
              <p className="px-4 py-5 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                Aucune langue masquée. Toutes les 65 fiches du catalogue officiel sont actuellement publiées dans AFRI VOICE.
              </p>
            ) : (
              <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                {hiddenEntries.map((lang) => {
                  const s = getSafeLocalStorage();
                  const status = getEffectiveLanguageVerificationStatus(lang.id, s);
                  const isVerified = status === 'verified';
                  const isEditing = arrangingHiddenId === lang.id;

                  return (
                    <div key={lang.id} className="p-4 space-y-3 text-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <strong className="text-[#111827] dark:text-[#F3F4F6] text-sm">{lang.canonicalName}</strong>
                            <span className="text-[#4B5563] dark:text-[#9CA3AF] text-xs">({lang.nativeName})</span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                isVerified
                                  ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border-[#1B4D3E]/30 dark:border-[#34D399]/30'
                                  : 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border-amber-300/80 dark:border-amber-700/60'
                              }`}
                            >
                              {isVerified ? '✓ Vérifié par locuteur natif' : '⚙ Base IA · À affiner'}
                            </span>
                          </div>
                          <p className="text-[#4B5563] dark:text-[#9CA3AF] mt-0.5">
                            {lang.region} · Alias : {lang.aliases.join(', ')}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenHiddenArranger(lang)}
                            className="px-3.5 py-2 min-h-[38px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 font-bold rounded-lg cursor-pointer transition-colors inline-flex items-center gap-1.5"
                          >
                            <Sliders className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                            <span>{isEditing ? 'Fermer' : 'Éditer'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRestoreHiddenLanguage(lang.id, lang.canonicalName)}
                            className="px-3.5 py-2 min-h-[38px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] font-bold rounded-lg cursor-pointer transition-colors"
                          >
                            Réactiver dans AFRI VOICE
                          </button>
                        </div>
                      </div>

                      {isEditing && (
                        <div
                          data-testid="hidden-language-editor"
                          className="p-3.5 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2">
                            <strong className="text-xs font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                              Éditer la fiche masquée — {lang.canonicalName}
                            </strong>
                            <button
                              type="button"
                              onClick={() => setArrangingHiddenId(null)}
                              className="text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F3F4F6] p-1 cursor-pointer"
                              aria-label="Fermer l'éditeur"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-[#111827] dark:text-[#F3F4F6] block">
                              Statut de validation :
                            </label>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => setArrangingHiddenStatus('verified')}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                                  arrangingHiddenStatus === 'verified'
                                    ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                                    : 'bg-white dark:bg-[#182126] text-[#4B5563] dark:text-[#D1D5DB] border-slate-200/80 dark:border-slate-800'
                                }`}
                              >
                                ✓ Vérifié par locuteur natif
                              </button>
                              <button
                                type="button"
                                onClick={() => setArrangingHiddenStatus('ai_draft')}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                                  arrangingHiddenStatus === 'ai_draft'
                                    ? 'bg-[#F59E0B] text-[#111827] border-amber-600/80 dark:border-amber-500/60'
                                    : 'bg-white dark:bg-[#182126] text-[#4B5563] dark:text-[#D1D5DB] border-slate-200/80 dark:border-slate-800'
                                }`}
                              >
                                ⚙ Base IA · À affiner
                              </button>
                            </div>
                          </div>

                          <div className="space-y-2.5">
                            <span className="text-[11px] font-bold text-[#111827] dark:text-[#F3F4F6] block">
                              5 phrases essentielles et prononciation :
                            </span>
                            {arrangingHiddenPhrases.map((phrase, pIdx) => (
                              <div
                                key={phrase.key}
                                className="p-2.5 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-xl space-y-1.5 text-xs"
                              >
                                <span className="font-bold text-[#111827] dark:text-[#F3F4F6] text-[11px] block">
                                  {pIdx + 1}. {phrase.context}
                                </span>
                                <div>
                                  <label className="text-[10px] text-[#4B5563] dark:text-[#9CA3AF] block">
                                    Expression locale :
                                  </label>
                                  <input
                                    type="text"
                                    value={phrase.local}
                                    onChange={(e) => {
                                      const next = [...arrangingHiddenPhrases];
                                      next[pIdx] = { ...next[pIdx], local: e.target.value };
                                      setArrangingHiddenPhrases(next);
                                    }}
                                    className="w-full px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-[#4B5563] dark:text-[#9CA3AF] block">
                                    Prononciation phonétique :
                                  </label>
                                  <input
                                    type="text"
                                    value={phrase.phonetic}
                                    onChange={(e) => {
                                      const next = [...arrangingHiddenPhrases];
                                      next[pIdx] = { ...next[pIdx], phonetic: e.target.value };
                                      setArrangingHiddenPhrases(next);
                                    }}
                                    className="w-full px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
                                  />
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setArrangingHiddenId(null)}
                              className="px-3 py-1.5 bg-white dark:bg-[#182126] text-[#4B5563] dark:text-[#D1D5DB] border border-slate-200/80 dark:border-slate-800 rounded-lg font-bold text-xs cursor-pointer"
                            >
                              Annuler
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveHiddenArrangement(lang)}
                              className="px-3 py-1.5 bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-lg font-bold text-xs cursor-pointer transition-colors inline-flex items-center gap-1.5"
                            >
                              <Save className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Enregistrer les corrections</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    );
  };

  /* -------------------- Handlers Délégations & Continuité -------------------- */

  const handleToggleDeputy = () => {
    const next = setDeputyDelegationActive(
      getSafeLocalStorage(),
      !delegationState.deputyDelegationActive
    );
    setDelegationState(next);
    refreshAudit();
    setDelegationNotice(
      next.deputyDelegationActive
        ? 'Délégation de l’Administratrice Adjointe (Épouse) activée — droits suprêmes toujours verrouillés.'
        : 'Délégation de l’Administratrice Adjointe (Épouse) révoquée avec effet immédiat.'
    );
  };

  const handleAttemptDeleteAccount = (id: string) => {
    const res = attemptDeleteAdminAccount(getSafeLocalStorage(), id);
    setDelegationState(res.state);
    refreshAudit();
    setDelegationNotice(
      res.error || 'Action appliquée et enregistrée dans le journal d’audit.'
    );
  };

  const handleAddOperationalAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminName.trim()) return;
    const next = addOperationalAdminAccount(
      getSafeLocalStorage(),
      newAdminName,
      newAdminRole
    );
    setDelegationState(next);
    setNewAdminName('');
    setNewAdminRole('');
    refreshAudit();
    setDelegationNotice('Nouvel administrateur opérationnel ajouté (droits suprêmes verrouillés).');
  };

  const handleToggleOpAdmin = (id: string) => {
    setDelegationState(toggleOperationalAdminStatus(getSafeLocalStorage(), id));
    refreshAudit();
  };

  const handleSimulateContinuity = (days: number) => {
    const next = setSimulatedInactivityDays(getSafeLocalStorage(), days);
    setDelegationState(next);
    refreshAudit();
  };

  /* -------------------- Handlers Finances (FCFA) -------------------- */

  const handleVerifyAndConfirmOperation = (opId: string, fallbackRef?: string) => {
    const rawInput =
      proofInputs[opId] !== undefined ? proofInputs[opId] : fallbackRef || '';
    const res = verifyProofAndConfirmSensitiveOperation(
      getSafeLocalStorage(),
      opId,
      rawInput
    );
    setFinanceState(res.state);
    refreshAudit();
    if (!res.ok) {
      const errMsg = res.error || 'Veuillez saisir une référence opérateur valide.';
      setOpErrors((prev) => ({ ...prev, [opId]: errMsg }));
      setFinanceNotice({ type: 'error', text: errMsg });
    } else {
      setOpErrors((prev) => ({ ...prev, [opId]: null }));
      setProofInputs((prev) => {
        const next = { ...prev };
        delete next[opId];
        return next;
      });
      setFinanceNotice({
        type: 'ok',
        text: 'Preuve vérifiée et opération confirmée : recettes et commissions (5 %) actualisées.',
      });
    }
  };

  const handleBlockOperation = (opId: string) => {
    const next = blockSensitiveOperation(getSafeLocalStorage(), opId);
    setFinanceState(next);
    setOpErrors((prev) => ({ ...prev, [opId]: null }));
    refreshAudit();
    setFinanceNotice({
      type: 'ok',
      text: 'Opération bloquée / rejetée par le Fondateur.',
    });
  };

  const handleUnblockOperation = (opId: string) => {
    const next = unblockSensitiveOperation(getSafeLocalStorage(), opId);
    setFinanceState(next);
    setOpErrors((prev) => ({ ...prev, [opId]: null }));
    refreshAudit();
    setFinanceNotice({
      type: 'ok',
      text: 'Opération débloquée et remise en attente de preuve opérateur.',
    });
  };

  const handleCancelConfirmedOperation = (opId: string) => {
    const res = cancelConfirmedSensitiveOperation(getSafeLocalStorage(), opId);
    setFinanceState(res.state);
    refreshAudit();
    if (!res.ok) {
      setFinanceNotice({
        type: 'error',
        text: res.error || 'Impossible d’annuler cette confirmation.',
      });
    } else {
      setOpErrors((prev) => ({ ...prev, [opId]: null }));
      setProofInputs((prev) => {
        const next = { ...prev };
        delete next[opId];
        return next;
      });
      setFinanceNotice({
        type: 'ok',
        text: 'Confirmation annulée : recettes et commissions recalculées, opération remise en attente.',
      });
    }
  };

  const handleToggleTariffStatus = (tariffId: string) => {
    const current = financeState.tariffs.find((t) => t.id === tariffId);
    const wasActive = current ? isTariffActiveOrValidated(current.status) : false;
    const next = toggleOfficialTariffStatus(getSafeLocalStorage(), tariffId);
    setFinanceState(next);
    refreshAudit();
    setFinanceNotice({
      type: 'ok',
      text: wasActive
        ? 'Tarif suspendu et mis en attente par le Fondateur.'
        : 'Tarif officiel validé et activé par le Fondateur.',
    });
  };

  const handleOpenTariffEditor = (tariff: OfficialTariffEntry) => {
    if (editingTariffId === tariff.id) {
      setEditingTariffId(null);
      setTariffEditError(null);
      return;
    }
    setEditingTariffId(tariff.id);
    setTariffAmountDraft(String(tariff.amountFcfa));
    setTariffPeriodDraft(normalizeTariffPeriod(tariff.period));
    setTariffEditError(null);
  };

  const handleSaveTariffDetails = (tariffId: string) => {
    const res = updateOfficialTariffDetails(
      getSafeLocalStorage(),
      tariffId,
      tariffAmountDraft,
      tariffPeriodDraft
    );
    if (!res.ok) {
      setTariffEditError(res.error ?? 'Montant FCFA invalide.');
      return;
    }
    setFinanceState(res.state);
    setEditingTariffId(null);
    setTariffEditError(null);
    refreshAudit();
    const updated = res.state.tariffs.find((t) => t.id === tariffId);
    setFinanceNotice({
      type: 'ok',
      text: updated
        ? `Tarif enregistré : ${formatFcfa(updated.amountFcfa)} · ${updated.period}.`
        : 'Tarif mis à jour par le Fondateur.',
    });
  };

  const handleOpenPilotEditor = (cardKey: PilotBudgetCardKey) => {
    if (editingPilotCard === cardKey) {
      setEditingPilotCard(null);
      setPilotEditError(null);
      return;
    }
    setEditingPilotCard(cardKey);
    setPilotAmountDraft(
      String(cardKey === 'grants' ? pilotBudget.grantsFcfa : pilotBudget.deploymentBudgetFcfa)
    );
    setPilotNoteDraft(cardKey === 'grants' ? pilotBudget.grantsNote : pilotBudget.deploymentNote);
    setPilotEditError(null);
  };

  const handleSavePilotCard = (cardKey: PilotBudgetCardKey) => {
    const res = updatePilotBudgetCard(
      getSafeLocalStorage(),
      cardKey,
      pilotAmountDraft,
      pilotNoteDraft
    );
    if (!res.ok) {
      setPilotEditError(res.error ?? 'Saisie invalide.');
      return;
    }
    setPilotBudget(res.state);
    setEditingPilotCard(null);
    setPilotEditError(null);
    refreshAudit();
    const updatedAmount =
      cardKey === 'grants' ? res.state.grantsFcfa : res.state.deploymentBudgetFcfa;
    setFinanceNotice({
      type: 'ok',
      text: `Prévision budgétaire mise à jour : ${formatFcfa(updatedAmount)}.`,
    });
  };

  /* -------------------- Handlers Sauvegardes & Anti-Suppression -------------------- */

  const handleCreateBackup = (downloadFile: boolean) => {
    const { json, meta } = createGovernanceBackupSnapshot(
      getSafeLocalStorage(),
      statusOverrides,
      reports
    );
    setBackupMeta(meta);
    refreshAudit();
    setAuditNotice(
      `Sauvegarde horodatée créée (${meta.totalEntriesSaved} éléments · ${meta.checksumLabel}).`
    );

    if (downloadFile && typeof window !== 'undefined' && typeof document !== 'undefined') {
      try {
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `afrinexia-gouvernance-v23-${Date.now()}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } catch {
        // ignore download restriction in sandboxed environments
      }
    }
  };

  /* -------------------- Calculs d'indicateurs -------------------- */

  const handleQuickAddValidatedDecision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickDecisionText.trim() || !founderUnlocked) return;
    setDecisions(addRealValidatedFounderDecision(getSafeLocalStorage(), quickDecisionText));
    setQuickDecisionText('');
    refreshAudit();
  };

  const realConfiguredModulesCount = countConfiguredActiveModules(statusOverrides);
  const pendingDecisionsCount = decisions.filter(
    (d) => d.status === 'en_attente' || d.status === 'reportee'
  ).length;
  const approvedDecisionsCount = decisions.filter((d) => d.status === 'approuvee').length;
  const realReports = reports.filter((r) => !r.isSeedDemo);
  const pendingReportsCount = realReports.filter(
    (r) => r.status === 'En attente' || r.status === 'En révision'
  ).length;
  const realOps = financeState.operations.filter((o) => !o.isSeedDemo);
  const unverifiedOps = realOps.filter(
    (o) => o.verificationState === 'non_verifiee' && o.founderDecision === 'en_attente'
  );
  const unverifiedAmountFcfa = unverifiedOps.reduce((sum, o) => sum + o.amountFcfa, 0);
  const realDemoReceipts = loadRealDemoReceipts(currentStorage);
  const payDemoReceiptsCount = realDemoReceipts.length;
  const continuityInfo = computeContinuityStage(
    delegationState.lastFounderActivityIso,
    delegationState.simulatedInactiveDays
  );

  const filteredReports =
    reportFilter === 'Tous'
      ? realReports
      : realReports.filter((r) => r.module === reportFilter);

  const filteredAudit =
    auditFilter === 'Tous'
      ? auditLog
      : auditLog.filter((a) => a.category === auditFilter);

  return (
    <div className="space-y-6 w-full min-w-0 max-w-full overflow-x-hidden break-normal hyphens-none">
      {/* En-tête : titre générique avant déverrouillage, gouvernance officielle après PIN */}
      {founderUnlocked ? (
        <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 w-full max-w-full antialiased shadow-xs transition-colors">
          <div className="w-full max-w-full space-y-2.5 text-left">
            <div className="w-full min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded bg-[#CEAD50] border border-[#D8B858] text-[#000000] text-[10px] sm:text-[10.5px] font-bold uppercase tracking-normal sm:tracking-wider leading-snug max-w-full shadow-xs">
                <Crown className="w-3.5 h-3.5 shrink-0 text-[#000000]" aria-hidden="true" />
                <span className="min-w-0 break-normal hyphens-none">Ndolom Amine — Fondateur · Autorité Principale</span>
              </span>
            </div>
            <div className="w-full max-w-none text-xs leading-relaxed space-y-1.5 antialiased">
              <p className="w-full font-bold text-sm sm:text-base text-[#1B4D3E] dark:text-[#F4C430] leading-snug">
                Gouvernance &amp; Transparence — Tableau de Contrôle Officiel du Fondateur
              </p>
              <p className="w-full font-semibold italic text-[#B45309] dark:text-[#F4C430]">
                « {FOUNDER_GOVERNANCE_MOTTO} »
              </p>
              <p className="w-full text-[#374151] dark:text-[#D1D5DB] font-normal leading-relaxed antialiased">
                Supervision des 12 modules, décisions stratégiques, délégations, autorité FCFA et journal d’audit.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full pt-0.5">
            <button
              type="button"
              onClick={handleLockFounder}
              className="px-4 py-2 min-h-[40px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] font-bold text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Verrouiller l'espace</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex items-start gap-3 shadow-xs transition-colors">
          <div className="w-10 h-10 rounded-xl bg-[#EBF7F0] dark:bg-[#142920] border border-slate-200/80 dark:border-slate-800 text-[#1B4D3E] dark:text-[#F4C430] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="text-xs text-[#111827] dark:text-[#F3F4F6] leading-relaxed space-y-1">
            <h3 className="font-display text-sm sm:text-base font-bold text-[#1B4D3E] dark:text-[#F4C430]">
              Administration AFRINEXIA
            </h3>
            <p className="text-[#374151] dark:text-[#D1D5DB]">
              Supervision générale de l’écosystème · Statut des 12 modules, file de signalements et catégories d’utilisateurs.
            </p>
          </div>
        </div>
      )}

      {pinFeedback && (
        <div
          role="status"
          className="bg-[#EBF7F0] dark:bg-[#142920] border border-[#1B4D3E]/30 dark:border-[#34D399]/30 text-[#1B4D3E] dark:text-[#34D399] rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2"
        >
          <span>{pinFeedback}</span>
          <button
            type="button"
            onClick={() => setPinFeedback(null)}
            className="underline cursor-pointer"
          >
            OK
          </button>
        </div>
      )}

      {/* Encadré de déverrouillage / configuration code d'accès Fondateur */}
      {!founderUnlocked && (
        <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs transition-colors">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#B45309] dark:text-[#F4C430]" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
              {hasFounderPinConfigured(storage)
                ? 'Espace Fondateur — Accès Verrouillé'
                : 'Définir votre code secret Fondateur'}
            </h3>
          </div>
          <p className="text-xs text-[#374151] dark:text-[#D1D5DB]">
            {hasFounderPinConfigured(storage)
              ? 'Saisissez votre code d’accès Fondateur pour ouvrir l’espace privé de gouvernance.'
              : 'Aucun code d’accès Fondateur n’est encore enregistré sur cet appareil. Saisissez votre propre code secret (lettres, chiffres ou mot de passe) pour initialiser votre espace sécurisé.'}
          </p>
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="w-full sm:w-60">
              <label
                htmlFor="founder-pin-login"
                className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1"
              >
                Code d’accès Fondateur
              </label>
              <input
                id="founder-pin-login"
                type="password"
                autoComplete="off"
                data-lpignore="true"
                data-form-type="other"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSetupOrVerifyPin();
                  }
                }}
                placeholder="Votre code secret..."
                className="w-full px-3 py-2.5 min-h-[42px] bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs sm:text-sm font-mono tracking-wide text-[#111827] dark:text-[#F3F4F6]"
              />
            </div>
            {!hasFounderPinConfigured(storage) && (
              <div className="w-full sm:w-60">
                <label
                  htmlFor="founder-pin-confirm"
                  className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1"
                >
                  Confirmer le code *
                </label>
                <input
                  id="founder-pin-confirm"
                  type="password"
                  autoComplete="off"
                  data-lpignore="true"
                  data-form-type="other"
                  value={confirmPinInput}
                  onChange={(e) => setConfirmPinInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSetupOrVerifyPin();
                    }
                  }}
                  placeholder="Confirmer le code..."
                  className="w-full px-3 py-2.5 min-h-[42px] bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs sm:text-sm font-mono tracking-wide text-[#111827] dark:text-[#F3F4F6]"
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => handleSetupOrVerifyPin()}
              className="px-5 py-2.5 min-h-[42px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs sm:text-sm font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Unlock className="w-4 h-4" aria-hidden="true" />
              <span>{hasFounderPinConfigured(storage) ? 'Déverrouiller' : 'Enregistrer et déverrouiller'}</span>
            </button>
          </div>
          {pinError && (
            <p role="alert" className="text-xs font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
              {pinError}
            </p>
          )}
        </div>
      )}

      {/* Encart permanent en haut de Module 12 : Sécurité & Code d'accès Fondateur */}
      {founderUnlocked && (
        <div
          data-testid="founder-security-code-card"
          className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs transition-colors"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 text-[#B45309] dark:text-[#F4C430] flex items-center justify-center shrink-0">
                <KeyRound className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                  Sécurité &amp; Code d’accès Fondateur
                </h3>
                <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                  Personnalisez à tout moment votre code secret alphanumérique (lettres, chiffres et symboles) pour les prochaines connexions.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowNewCodeFields((v) => !v)}
              className="px-2.5 py-1.5 text-[11px] font-semibold text-[#B45309] dark:text-[#F4C430] bg-[#F8FAFC] dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              {showNewCodeFields ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Masquer</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Afficher</span>
                </>
              )}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="founder-new-secret-code"
                className="block text-[11px] font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1"
              >
                Nouveau code d’accès (lettres et chiffres)
              </label>
              <input
                id="founder-new-secret-code"
                type={showNewCodeFields ? 'text' : 'password'}
                autoComplete="off"
                data-lpignore="true"
                data-form-type="other"
                value={newPinInput}
                onChange={(e) => {
                  setNewPinInput(e.target.value);
                  if (pinError) setPinError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleChangePin();
                  }
                }}
                placeholder="Ex : MonCode2026!"
                className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs sm:text-sm font-mono text-[#111827] dark:text-[#F3F4F6]"
              />
            </div>
            <div>
              <label
                htmlFor="founder-confirm-secret-code"
                className="block text-[11px] font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1"
              >
                Confirmer le nouveau code
              </label>
              <input
                id="founder-confirm-secret-code"
                type={showNewCodeFields ? 'text' : 'password'}
                autoComplete="off"
                data-lpignore="true"
                data-form-type="other"
                value={newPinConfirm}
                onChange={(e) => {
                  setNewPinConfirm(e.target.value);
                  if (pinError) setPinError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleChangePin();
                  }
                }}
                placeholder="Répétez le nouveau code..."
                className="w-full px-3 py-2.5 min-h-[42px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs sm:text-sm font-mono text-[#111827] dark:text-[#F3F4F6]"
              />
            </div>
          </div>
          {pinError && (
            <p role="alert" className="text-xs font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
              {pinError}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => handleChangePin()}
              data-testid="save-new-admin-code-btn"
              className="px-4 py-2.5 min-h-[42px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-bold rounded-xl inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>Enregistrer le nouveau code</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== TABLEAU DE CONTRÔLE OFFICIEL DU FONDATEUR ==================== */}
      {founderUnlocked ? (
        <div className="space-y-5">
          {/* Bandeau Souverain */}
          <div className="bg-white dark:bg-[#12181B] text-[#111827] dark:text-[#F3F4F6] rounded-2xl p-3.5 sm:p-5 border border-slate-200/80 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs antialiased transition-colors">
            <div className="space-y-1 min-w-0">
              <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded bg-[#d97706] text-white text-[9px] min-[390px]:text-[9.5px] sm:text-[10px] font-extrabold uppercase tracking-normal sm:tracking-wider whitespace-nowrap max-w-full">
                <Crown className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{FOUNDER_AUTHORITY_BADGE}</span>
              </span>
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#1B4D3E] dark:text-[#F4C430]">
                Ndolom Amine — Tableau de Contrôle Officiel AFRINEXIA
              </h3>
              <p className="text-xs text-[#B45309] dark:text-[#F4C430] font-semibold italic">
                « {FOUNDER_GOVERNANCE_MOTTO} »
              </p>
            </div>

            <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-center w-full md:w-auto md:shrink-0">
              <button
                type="button"
                onClick={() => navigateFromStatCard('modules')}
                title="Voir et piloter les 12 modules"
                aria-pressed={activeSection === 'modules'}
                className={`rounded-xl px-1.5 min-[390px]:px-2 sm:px-3 py-2 min-w-0 w-full flex flex-col items-center justify-center text-center cursor-pointer transition-all active:scale-[0.97] active:bg-[#EBF7F0] dark:active:bg-[#142920] hover:border-slate-300 dark:hover:border-slate-700 hover:bg-[#EBF7F0] dark:hover:bg-[#142920] focus-visible:outline-2 focus-visible:outline-[#1B4D3E] border ${
                  activeSection === 'modules'
                    ? 'bg-[#EBF7F0] dark:bg-[#142920] border-emerald-700/60 dark:border-emerald-500/60 ring-1 ring-emerald-600/20'
                    : 'bg-[#F8FAFC] dark:bg-[#0A0F12] border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <span className="block w-full text-center text-[9.5px] min-[390px]:text-[10px] sm:text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF] leading-tight whitespace-nowrap">
                  Modules
                </span>
                <span className="block w-full text-center font-mono-num font-extrabold text-[10px] min-[390px]:text-[11px] sm:text-base text-[#B45309] dark:text-[#F4C430] leading-tight mt-0.5 whitespace-nowrap">
                  {realConfiguredModulesCount} / 12
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigateFromStatCard('decisions')}
                title="Ouvrir l’onglet Registre des Décisions"
                aria-pressed={activeSection === 'dashboard' && decisionsFinanceTab === 'decisions'}
                className={`rounded-xl px-1.5 min-[390px]:px-2 sm:px-3 py-2 min-w-0 w-full flex flex-col items-center justify-center text-center cursor-pointer transition-all active:scale-[0.97] active:bg-[#EBF7F0] dark:active:bg-[#142920] hover:border-slate-300 dark:hover:border-slate-700 hover:bg-[#EBF7F0] dark:hover:bg-[#142920] focus-visible:outline-2 focus-visible:outline-[#1B4D3E] border ${
                  activeSection === 'dashboard' && decisionsFinanceTab === 'decisions'
                    ? 'bg-[#EBF7F0] dark:bg-[#142920] border-emerald-700/60 dark:border-emerald-500/60 ring-1 ring-emerald-600/20'
                    : 'bg-[#F8FAFC] dark:bg-[#0A0F12] border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <span className="block w-full text-center text-[9.5px] min-[390px]:text-[10px] sm:text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF] leading-tight whitespace-nowrap">
                  Décisions
                </span>
                <span className="block w-full text-center font-mono-num font-extrabold text-[10px] min-[390px]:text-[11px] sm:text-base text-[#B45309] dark:text-[#F4C430] leading-tight mt-0.5 whitespace-nowrap">
                  {pendingDecisionsCount} en attente
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigateFromStatCard('signalements')}
                title="Afficher la file des signalements à traiter"
                aria-pressed={highlightedTarget === 'signalements'}
                className={`rounded-xl px-1.5 min-[390px]:px-2 sm:px-3 py-2 min-w-0 w-full flex flex-col items-center justify-center text-center cursor-pointer transition-all active:scale-[0.97] active:bg-[#EBF7F0] dark:active:bg-[#142920] hover:border-slate-300 dark:hover:border-slate-700 hover:bg-[#EBF7F0] dark:hover:bg-[#142920] focus-visible:outline-2 focus-visible:outline-[#1B4D3E] border ${
                  highlightedTarget === 'signalements'
                    ? 'bg-[#EBF7F0] dark:bg-[#142920] border-emerald-700/60 dark:border-emerald-500/60 ring-1 ring-emerald-600/20'
                    : 'bg-[#F8FAFC] dark:bg-[#0A0F12] border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <span className="block w-full text-center text-[8.5px] min-[390px]:text-[9.5px] sm:text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF] tracking-tight sm:tracking-normal leading-tight whitespace-nowrap">
                  Signalements
                </span>
                <span className="block w-full text-center font-mono-num font-extrabold text-[10px] min-[390px]:text-[11px] sm:text-base text-[#B45309] dark:text-[#F4C430] leading-tight mt-0.5 whitespace-nowrap">
                  {pendingReportsCount} actifs
                </span>
              </button>
            </div>
          </div>

          {/* 5 Sections Officielles de Pilotage */}
          <nav
            aria-label="Sections du Tableau de Contrôle du Fondateur"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-2 transition-colors"
          >
            {(
              [
                {
                  id: 'dashboard',
                  label: '1. Tableau de bord & Décisions',
                  icon: Activity,
                },
                {
                  id: 'modules',
                  label: '2. Supervision des 12 modules',
                  icon: Sliders,
                },
                {
                  id: 'delegations',
                  label: '3. Administration & Délégations',
                  icon: Users,
                },
                {
                  id: 'finance',
                  label: '4. Autorité Financière (FCFA)',
                  icon: Banknote,
                },
                {
                  id: 'audit',
                  label: '5. Journal d’Audit & Sécurité',
                  icon: History,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSection(tab.id)}
                  aria-pressed={isActive}
                  className={`px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer text-center transition-colors border ${
                    isActive
                      ? 'bg-[#1B4D3E] text-white border-[#1B4D3E] shadow-xs'
                      : 'bg-[#F8FAFC] dark:bg-[#182126] text-[#111827] dark:text-[#F3F4F6] border-slate-200/80 dark:border-slate-800 hover:bg-[#EBF7F0] dark:hover:bg-[#142920]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* ==================== SECTION 1 : TABLEAU DE BORD & DÉCISIONS À APPROUVER ==================== */}
          {activeSection === 'dashboard' && (
            <div className="space-y-5">
              {/* Vue d'ensemble des activités (Cartes cliquables, compteurs réels initialisés à 0) */}
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <button
                  type="button"
                  data-testid="dashboard-card-ecosystem"
                  aria-expanded={activeDashboardDetail === 'ecosystem'}
                  onClick={() =>
                    setActiveDashboardDetail((cur) => (cur === 'ecosystem' ? null : 'ecosystem'))
                  }
                  className={`text-left bg-white dark:bg-[#12181B] border rounded-2xl p-4 space-y-1 cursor-pointer transition-all hover:shadow-xs ${
                    activeDashboardDetail === 'ecosystem'
                      ? 'border-emerald-700/70 dark:border-emerald-500/70 ring-1 ring-emerald-600/30'
                      : 'border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  <p className="text-[11px] font-semibold text-[#4B5563] dark:text-[#9CA3AF]">
                    Écosystème Brazzaville
                  </p>
                  <p
                    data-testid="dashboard-stat-ecosystem"
                    className="font-display text-lg font-extrabold text-[#111827] dark:text-[#F3F4F6]"
                  >
                    {realConfiguredModulesCount} / 12 configurés
                  </p>
                  <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                    {realBusinesses.length} offres Business · {realConnectProfiles.length} profils Connect
                  </p>
                  <span className="block pt-1 text-[10px] font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                    {activeDashboardDetail === 'ecosystem'
                      ? '▲ Masquer le détail'
                      : '▼ Gérer les 12 modules, Business & Connect'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="dashboard-card-decisions"
                  aria-expanded={activeDashboardDetail === 'decisions'}
                  onClick={() =>
                    setActiveDashboardDetail((cur) => (cur === 'decisions' ? null : 'decisions'))
                  }
                  className={`text-left bg-white dark:bg-[#12181B] border rounded-2xl p-4 space-y-1 cursor-pointer transition-all hover:shadow-xs ${
                    activeDashboardDetail === 'decisions'
                      ? 'border-emerald-700/70 dark:border-emerald-500/70 ring-1 ring-emerald-600/30'
                      : 'border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  <p className="text-[11px] font-semibold text-[#4B5563] dark:text-[#9CA3AF]">
                    Décisions Fondateur
                  </p>
                  <p
                    data-testid="dashboard-stat-decisions"
                    className="font-display text-lg font-extrabold text-[#B45309] dark:text-[#F4C430]"
                  >
                    {pendingDecisionsCount} à valider
                  </p>
                  <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                    {approvedDecisionsCount} approuvée(s) souverainement
                  </p>
                  <span className="block pt-1 text-[10px] font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                    {activeDashboardDetail === 'decisions'
                      ? '▲ Masquer le détail'
                      : '▼ Ouvrir les décisions en attente'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="dashboard-card-finance"
                  aria-expanded={activeDashboardDetail === 'finance'}
                  onClick={() =>
                    setActiveDashboardDetail((cur) => (cur === 'finance' ? null : 'finance'))
                  }
                  className={`text-left bg-white dark:bg-[#12181B] border rounded-2xl p-4 space-y-1 cursor-pointer transition-all hover:shadow-xs ${
                    activeDashboardDetail === 'finance'
                      ? 'border-emerald-700/70 dark:border-emerald-500/70 ring-1 ring-emerald-600/30'
                      : 'border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  <p className="text-[11px] font-semibold text-[#4B5563] dark:text-[#9CA3AF]">
                    Sécurité &amp; Finances (FCFA)
                  </p>
                  <p
                    data-testid="dashboard-stat-finance"
                    className="font-display text-lg font-extrabold text-[#B91C1C] dark:text-[#FCA5A5]"
                  >
                    {unverifiedOps.length} non vérifiée(s)
                  </p>
                  <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                    {payDemoReceiptsCount} reçu(s) FCFA · Protection PIN active
                  </p>
                  <span className="block pt-1 text-[10px] font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                    {activeDashboardDetail === 'finance'
                      ? '▲ Masquer le détail'
                      : '▼ Ouvrir les reçus & opérations FCFA'}
                  </span>
                </button>

                <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-1 transition-colors">
                  <p className="text-[11px] font-semibold text-[#4B5563] dark:text-[#9CA3AF]">
                    Continuité &amp; Délégation
                  </p>
                  <p className="font-display text-lg font-extrabold text-[#111827] dark:text-[#F3F4F6]">
                    {delegationState.deputyDelegationActive ? 'Épouse active' : 'Épouse révoquée'}
                  </p>
                  <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                    Compteur : {continuityInfo.effectiveDays}j (seuils 60j / 90j)
                  </p>
                </div>
              </section>

              {/* Panneau interactif ouvert au clic sur l'une des 3 cartes du tableau de bord */}
              {activeDashboardDetail === 'ecosystem' && (
                <section
                  data-testid="dashboard-detail-ecosystem"
                  className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2.5">
                    <h4 className="font-display text-sm sm:text-base font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                      Écosystème Brazzaville — 12 Modules ({realConfiguredModulesCount}/12), Business ({realBusinesses.length}) &amp; Connect ({realConnectProfiles.length})
                    </h4>
                    <button
                      type="button"
                      onClick={() => setActiveDashboardDetail(null)}
                      aria-label="Fermer le détail Écosystème Brazzaville"
                      className="p-1.5 rounded-lg text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-[#F3F4F6] hover:bg-[#F1F5F9] dark:hover:bg-[#182126] cursor-pointer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  {validationFeedback && (
                    <div
                      role="status"
                      className="bg-[#EBF7F0] dark:bg-[#142920] border border-[#1B4D3E]/30 dark:border-[#34D399]/30 text-[#1B4D3E] dark:text-[#34D399] rounded-xl px-3.5 py-2 text-xs font-semibold"
                    >
                      {validationFeedback}
                    </div>
                  )}

                  {/* Liste interactive des 12 modules avec interrupteur Actif / En cours */}
                  <div
                    data-testid="ecosystem-12-modules-list"
                    className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs sm:text-sm font-bold text-[#111827] dark:text-[#F3F4F6] inline-flex items-center gap-1.5">
                          <Sliders className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                          <span>Règles d’accès public des 12 modules</span>
                        </p>
                        <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] mt-0.5">
                          Basculer un module sur « Actif » ouvre immédiatement son accès public et met à jour le compteur sur 12.
                        </p>
                      </div>
                      <span
                        data-testid="ecosystem-detail-configured-count"
                        className="px-2.5 py-1 rounded-lg bg-[#1B4D3E] text-white border border-[#1B4D3E] text-xs font-extrabold whitespace-nowrap"
                      >
                        {realConfiguredModulesCount} / 12 configurés
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {ARTICLE_5_OFFICIAL_MODULES.map((mod) => {
                        const currentStatus = statusOverrides[mod.id] ?? mod.defaultStatus;
                        const isActive = currentStatus === 'disponible';
                        return (
                          <div
                            key={mod.id}
                            data-testid={`ecosystem-module-row-${mod.id}`}
                            className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border text-xs transition-colors ${
                              isActive
                                ? 'bg-white dark:bg-[#12181B] border-emerald-700/40 dark:border-emerald-500/40'
                                : 'bg-[#FFFBEB]/60 dark:bg-[#1E190E] border-amber-300/80 dark:border-amber-700/60'
                            }`}
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-mono-num text-[11px] font-bold text-[#4B5563] dark:text-[#9CA3AF] shrink-0">
                                  {String(mod.order).padStart(2, '0')}
                                </span>
                                <span className="font-bold text-[#111827] dark:text-[#F3F4F6] truncate">
                                  {mod.name}
                                </span>
                              </div>
                              <p
                                className={`text-[10px] font-semibold truncate ${
                                  isActive
                                    ? 'text-[#1B4D3E] dark:text-[#34D399]'
                                    : 'text-[#92400E] dark:text-[#F4C430]'
                                }`}
                              >
                                {isActive
                                  ? 'Accès public ouvert · Disponible'
                                  : currentStatus === 'en-preparation'
                                  ? 'En cours · En préparation'
                                  : 'En cours · Pilote / En test'}
                              </p>
                            </div>

                            {isModuleActivationAuthorized ? (
                              <button
                                type="button"
                                role="switch"
                                aria-checked={isActive}
                                aria-label={`${mod.name} : basculer vers ${isActive ? 'En cours' : 'Actif'}`}
                                data-testid={`ecosystem-module-switch-${mod.id}`}
                                onClick={() => {
                                  const nextStatus = toggleModuleActiveStatus(mod, currentStatus);
                                  requestModuleStatusChange(
                                    mod.id,
                                    mod.name,
                                    mod.order,
                                    currentStatus,
                                    nextStatus
                                  );
                                }}
                                className={`shrink-0 inline-flex items-center gap-2 px-2.5 py-1.5 min-h-[36px] rounded-xl border font-bold text-[11px] cursor-pointer transition-colors ${
                                  isActive
                                    ? 'bg-[#1B4D3E] hover:bg-[#14532d] text-white border-[#1B4D3E]'
                                    : 'bg-white dark:bg-[#182126] hover:bg-[#FEF3C7] dark:hover:bg-[#2A2212] text-[#92400E] dark:text-[#F4C430] border-amber-300/80 dark:border-amber-700/60'
                                }`}
                              >
                                <span
                                  className={`w-7 h-4 rounded-full p-0.5 inline-flex items-center transition-colors ${
                                    isActive ? 'bg-[#F4C430] justify-end' : 'bg-[#D1D5DB] dark:bg-[#334155] justify-start'
                                  }`}
                                  aria-hidden="true"
                                >
                                  <span className="w-3 h-3 rounded-full bg-white shadow-xs" />
                                </span>
                                <span>{isActive ? 'Actif' : 'En cours'}</span>
                              </button>
                            ) : (
                              <span className="text-[11px] font-bold text-[#4B5563] dark:text-[#9CA3AF]">
                                {formatModuleStatusLabel(currentStatus)}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                        <span>Offres Business enregistrées ({realBusinesses.length})</span>
                      </p>
                      {realBusinesses.length === 0 ? (
                        <p className="p-3 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                          Aucune offre Business réelle enregistrée pour le moment.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {realBusinesses.map((biz) => {
                            const isVerified =
                              Boolean(biz.verified) || bizModState.approvedIds.includes(biz.id);
                            return (
                              <div
                                key={biz.id}
                                className="p-3 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl space-y-2 text-xs"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="font-bold text-[#111827] dark:text-[#F3F4F6]">{biz.name}</p>
                                    <p className="text-[#4B5563] dark:text-[#9CA3AF]">
                                      {biz.district}, {biz.city} · {formatFcfa(biz.priceFcfa)}
                                    </p>
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                      isVerified
                                        ? 'bg-[#1B4D3E] text-white border border-[#1B4D3E]'
                                        : 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60'
                                    }`}
                                  >
                                    {isVerified ? 'Approuvée · Vérifié' : 'En attente'}
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    data-testid={`dash-biz-approve-${biz.id}`}
                                    disabled={isVerified}
                                    onClick={() => handleApproveBusiness(biz.id, biz.name)}
                                    className="flex-1 px-3 py-1.5 min-h-[36px] bg-[#1B4D3E] hover:bg-[#14532d] disabled:opacity-55 text-white border border-[#1B4D3E] font-bold rounded-lg cursor-pointer transition-colors"
                                  >
                                    ✓ Approuver
                                  </button>
                                  <button
                                    type="button"
                                    data-testid={`dash-biz-refuse-${biz.id}`}
                                    onClick={() => handleDeleteBusiness(biz.id, biz.name)}
                                    className="flex-1 px-3 py-1.5 min-h-[36px] bg-[#FEF2F2] dark:bg-[#2A1215] hover:bg-[#FEE2E2] dark:hover:bg-[#3B181C] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] font-bold rounded-lg cursor-pointer transition-colors"
                                  >
                                    ✕ Refuser
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                        <span>Profils Connect enregistrés ({realConnectProfiles.length})</span>
                      </p>
                      {realConnectProfiles.length === 0 ? (
                        <p className="p-3 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                          Aucun profil Connect réel enregistré pour le moment.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {realConnectProfiles.map((prof) => {
                            const isVerified =
                              Boolean(prof.verified) || connectModState.approvedIds.includes(prof.id);
                            return (
                              <div
                                key={prof.id}
                                className="p-3 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl space-y-2 text-xs"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="font-bold text-[#111827] dark:text-[#F3F4F6]">{prof.name}</p>
                                    <p className="text-[#4B5563] dark:text-[#9CA3AF]">
                                      {prof.organization} · {prof.location}
                                    </p>
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                      isVerified
                                        ? 'bg-[#1B4D3E] text-white border border-[#1B4D3E]'
                                        : 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60'
                                    }`}
                                  >
                                    {isVerified ? 'Approuvé · Vérifié' : 'En attente'}
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    data-testid={`dash-connect-approve-${prof.id}`}
                                    disabled={isVerified}
                                    onClick={() => handleApproveConnect(prof.id, prof.name)}
                                    className="flex-1 px-3 py-1.5 min-h-[36px] bg-[#1B4D3E] hover:bg-[#14532d] disabled:opacity-55 text-white border border-[#1B4D3E] font-bold rounded-lg cursor-pointer transition-colors"
                                  >
                                    ✓ Approuver
                                  </button>
                                  <button
                                    type="button"
                                    data-testid={`dash-connect-refuse-${prof.id}`}
                                    onClick={() => handleDeleteConnect(prof.id, prof.name)}
                                    className="flex-1 px-3 py-1.5 min-h-[36px] bg-[#FEF2F2] dark:bg-[#2A1215] hover:bg-[#FEE2E2] dark:hover:bg-[#3B181C] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] font-bold rounded-lg cursor-pointer transition-colors"
                                  >
                                    ✕ Refuser
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              )}

              {activeDashboardDetail === 'decisions' && (
                <section
                  data-testid="dashboard-detail-decisions"
                  className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2.5">
                    <h4 className="font-display text-sm sm:text-base font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                      Décisions Fondateur — File détaillée ({decisions.length})
                    </h4>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowNewProposal(true)}
                        className="px-3 py-1.5 bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-bold rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Nouvelle décision</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveDashboardDetail(null)}
                        aria-label="Fermer le détail Décisions Fondateur"
                        className="p-1.5 rounded-lg text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#182126] cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {decisions.length === 0 ? (
                    <p className="p-3 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                      Aucune décision en attente enregistrée pour le moment.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {decisions.map((dec) => (
                        <div
                          key={dec.id}
                          className="p-3 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded bg-white dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 text-[#1B4D3E] dark:text-[#F4C430] text-[10px] font-bold">
                                {dec.category}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  dec.status === 'approuvee'
                                    ? 'bg-[#1B4D3E] text-white border border-[#1B4D3E]'
                                    : dec.status === 'refusee'
                                    ? 'bg-[#FEF2F2] dark:bg-[#2A1215] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D]'
                                    : 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60'
                                }`}
                              >
                                {dec.status === 'approuvee'
                                  ? 'Approuvée'
                                  : dec.status === 'refusee'
                                  ? 'Refusée'
                                  : 'En attente'}
                              </span>
                            </div>
                            <p className="font-bold text-[#111827] dark:text-[#F3F4F6]">{dec.title}</p>
                            <p className="text-[#4B5563] dark:text-[#9CA3AF]">{dec.summary}</p>
                          </div>
                          <div className="flex gap-2 shrink-0">
                            <button
                              type="button"
                              data-testid={`dash-decision-approve-${dec.id}`}
                              disabled={dec.status === 'approuvee'}
                              onClick={() => handleResolveDecision(dec.id, 'approuvee')}
                              className="px-3 py-1.5 min-h-[36px] bg-[#1B4D3E] hover:bg-[#14532d] disabled:opacity-55 text-white border border-[#1B4D3E] font-bold rounded-lg cursor-pointer transition-colors"
                            >
                              ✓ Approuver
                            </button>
                            <button
                              type="button"
                              data-testid={`dash-decision-refuse-${dec.id}`}
                              disabled={dec.status === 'refusee'}
                              onClick={() => handleResolveDecision(dec.id, 'refusee')}
                              className="px-3 py-1.5 min-h-[36px] bg-[#FEF2F2] dark:bg-[#2A1215] hover:bg-[#FEE2E2] dark:hover:bg-[#3B181C] disabled:opacity-55 text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] font-bold rounded-lg cursor-pointer transition-colors"
                            >
                              ✕ Refuser
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {activeDashboardDetail === 'finance' && (
                <section
                  data-testid="dashboard-detail-finance"
                  className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2.5">
                    <h4 className="font-display text-sm sm:text-base font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                      Sécurité &amp; Finances (FCFA) — Reçus ({realDemoReceipts.length}) &amp; Opérations ({realOps.length})
                    </h4>
                    <button
                      type="button"
                      onClick={() => setActiveDashboardDetail(null)}
                      aria-label="Fermer le détail Sécurité & Finances"
                      className="p-1.5 rounded-lg text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#182126] cursor-pointer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  {financeNotice && (
                    <div
                      role="status"
                      className={`rounded-xl px-3.5 py-2 text-xs font-semibold border ${
                        financeNotice.type === 'error'
                          ? 'bg-[#FEF2F2] dark:bg-[#2A1215] border-[#FECACA] dark:border-[#7F1D1D] text-[#B91C1C] dark:text-[#FCA5A5]'
                          : 'bg-[#EBF7F0] dark:bg-[#142920] border-[#A7DFC0] dark:border-[#1B4D3E] text-[#1B4D3E] dark:text-[#34D399]'
                      }`}
                    >
                      {financeNotice.text}
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <p className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6]">
                      Reçus FCFA enregistrés ({realDemoReceipts.length})
                    </p>
                    {realDemoReceipts.length === 0 ? (
                      <p className="p-3 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                        Aucun reçu FCFA enregistré pour le moment.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {realDemoReceipts.map((rec) => {
                          const rStatus = rec.approvalStatus ?? 'en_attente';
                          return (
                            <div
                              key={rec.id}
                              className="p-3 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                            >
                              <div className="space-y-0.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono-num font-bold text-[#111827] dark:text-[#F3F4F6]">
                                    {rec.reference}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                      rStatus === 'approuve'
                                        ? 'bg-[#1B4D3E] text-white border border-[#1B4D3E]'
                                        : rStatus === 'refuse'
                                        ? 'bg-[#FEF2F2] dark:bg-[#2A1215] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D]'
                                        : 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60'
                                    }`}
                                  >
                                    {rStatus === 'approuve'
                                      ? 'Approuvé'
                                      : rStatus === 'refuse'
                                      ? 'Refusé'
                                      : 'En attente'}
                                  </span>
                                </div>
                                <p className="font-bold text-[#111827] dark:text-[#F3F4F6]">
                                  {rec.motive} · {formatFcfa(rec.amountFcfa)}
                                </p>
                                <p className="text-[#4B5563] dark:text-[#9CA3AF]">
                                  {rec.operator} · {rec.dateLabel}
                                </p>
                              </div>
                              <div className="flex gap-2 shrink-0">
                                <button
                                  type="button"
                                  data-testid={`dash-receipt-approve-${rec.id}`}
                                  disabled={rStatus === 'approuve'}
                                  onClick={() => handleResolveDemoReceipt(rec.id, 'approuve')}
                                  className="px-3 py-1.5 min-h-[36px] bg-[#1B4D3E] hover:bg-[#14532d] disabled:opacity-55 text-white border border-[#1B4D3E] font-bold rounded-lg cursor-pointer transition-colors"
                                >
                                  ✓ Approuver
                                </button>
                                <button
                                  type="button"
                                  data-testid={`dash-receipt-refuse-${rec.id}`}
                                  disabled={rStatus === 'refuse'}
                                  onClick={() => handleResolveDemoReceipt(rec.id, 'refuse')}
                                  className="px-3 py-1.5 min-h-[36px] bg-[#FEF2F2] dark:bg-[#2A1215] hover:bg-[#FEE2E2] dark:hover:bg-[#3B181C] disabled:opacity-55 text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] font-bold rounded-lg cursor-pointer transition-colors"
                                >
                                  ✕ Refuser
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {realOps.length > 0 && (
                    <div className="space-y-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                      <p className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6]">
                        Opérations sensibles FCFA ({realOps.length})
                      </p>
                      <div className="space-y-2">
                        {realOps.map((op) => (
                          <div
                            key={op.id}
                            className="p-3 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                          >
                            <div>
                              <p className="font-bold text-[#111827] dark:text-[#F3F4F6]">
                                {op.title} · {formatFcfa(op.amountFcfa)}
                              </p>
                              <p className="text-[#4B5563] dark:text-[#9CA3AF]">
                                {op.channel} · Réf {op.reference} ·{' '}
                                {op.founderDecision === 'confirmee'
                                  ? 'Approuvée'
                                  : op.founderDecision === 'bloquee'
                                  ? 'Refusée'
                                  : 'En attente'}
                              </p>
                            </div>
                            <div className="flex gap-2 shrink-0">
                              <button
                                type="button"
                                data-testid={`dash-op-approve-${op.id}`}
                                disabled={op.founderDecision === 'confirmee'}
                                onClick={() =>
                                  handleVerifyAndConfirmOperation(op.id, op.reference)
                                }
                                className="px-3 py-1.5 min-h-[36px] bg-[#1B4D3E] hover:bg-[#14532d] disabled:opacity-55 text-white border border-[#1B4D3E] font-bold rounded-lg cursor-pointer transition-colors"
                              >
                                ✓ Approuver
                              </button>
                              <button
                                type="button"
                                data-testid={`dash-op-refuse-${op.id}`}
                                disabled={op.founderDecision === 'bloquee'}
                                onClick={() => handleBlockOperation(op.id)}
                                className="px-3 py-1.5 min-h-[36px] bg-[#FEF2F2] dark:bg-[#2A1215] hover:bg-[#FEE2E2] dark:hover:bg-[#3B181C] disabled:opacity-55 text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] font-bold rounded-lg cursor-pointer transition-colors"
                              >
                                ✕ Refuser
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* Alertes de sécurité & Rapports AFRI IA */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <section className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs transition-colors">
                  <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#B45309] dark:text-[#F4C430]" aria-hidden="true" />
                    <span>Alertes de sécurité &amp; surveillance</span>
                  </h4>
                  <div className="space-y-2 text-xs">
                    <div className="p-3 rounded-xl bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1B4D3E] text-[#111827] dark:text-[#F3F4F6]">
                      <strong>Bouclier Anti-Suppression actif :</strong> Le compte Fondateur (Ndolom Amine) est verrouillé contre toute suppression ou rétrogradation.
                    </div>
                    {unverifiedOps.length > 0 && (
                      <div className="p-3 rounded-xl bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 text-[#92400E] dark:text-[#F4C430]">
                        <strong>Vigilance financière :</strong> {unverifiedOps.length} opération(s) ({formatFcfa(unverifiedAmountFcfa)}) en attente de preuve vérifiée. Confirmation bloquée par sécurité.
                      </div>
                    )}
                    {pendingReportsCount > 0 && (
                      <div className="p-3 rounded-xl bg-[#FEF2F2] dark:bg-[#2A1215] border border-[#FECACA] dark:border-[#7F1D1D] text-[#9B2C2C] dark:text-[#FCA5A5]">
                        <strong>Modération active :</strong> {pendingReportsCount} signalement(s) en attente d’examen dans la file.
                      </div>
                    )}
                    <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 text-[#111827] dark:text-[#F3F4F6]">
                      <strong>Continuité (60j / 90j) :</strong> {continuityInfo.label}.
                    </div>
                  </div>
                </section>

                <section className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                      <span>Rapports synthétiques d’AFRI IA</span>
                    </h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border border-[#A7DFC0] dark:border-[#1B4D3E]">
                      L’intelligence propose
                    </span>
                  </div>
                  <div className="space-y-2.5 text-xs">
                    {AFRI_IA_EXECUTIVE_REPORTS.map((rep) => (
                      <div
                        key={rep.id}
                        className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-[#111827] dark:text-[#F3F4F6]">{rep.title}</strong>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              rep.priority === 'Haute'
                                ? 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60'
                                : 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border border-[#A7DFC0] dark:border-[#1B4D3E]'
                            }`}
                          >
                            {rep.priority}
                          </span>
                        </div>
                        <p className="text-[#374151] dark:text-[#D1D5DB] leading-relaxed">{rep.summary}</p>
                        <p className="text-[#1B4D3E] dark:text-[#F4C430] font-semibold">
                          Recommandation : {rep.recommendation}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* File de décisions stratégiques / tarifaires soumises à validation exclusive du fondateur */}
              <section className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs transition-colors">
                <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0A0F12] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                      Décisions stratégiques &amp; tarifaires à approuver (Autorité exclusive du Fondateur)
                    </h4>
                    <p className="text-[11px] text-[#92400E] dark:text-[#F4C430]">
                      L’administration organise les dossiers, seul le Fondateur approuve ou refuse.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowNewProposal((v) => !v)}
                    className="px-3 py-1.5 bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-bold rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Nouvelle proposition</span>
                  </button>
                </div>

                {showNewProposal && (
                  <form
                    onSubmit={handleCreateProposal}
                    className="p-4 bg-[#F8FAFC] dark:bg-[#0A0F12] border-b border-slate-200/80 dark:border-slate-800 space-y-3 text-xs"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={proposalTitle}
                        onChange={(e) => setProposalTitle(e.target.value)}
                        placeholder="Objet de la décision *"
                        required
                        className="px-3 py-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-[#111827] dark:text-[#F3F4F6]"
                      />
                      <select
                        value={proposalCategory}
                        onChange={(e) =>
                          setProposalCategory(e.target.value as FounderDecisionItem['category'])
                        }
                        className="px-3 py-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-[#111827] dark:text-[#F3F4F6]"
                      >
                        <option value="Tarification">Tarification</option>
                        <option value="Stratégie">Stratégie</option>
                        <option value="Modules">Modules</option>
                        <option value="Partenariat">Partenariat</option>
                        <option value="Contenu">Contenu</option>
                      </select>
                      <select
                        value={proposalBy}
                        onChange={(e) =>
                          setProposalBy(e.target.value as FounderDecisionItem['proposedBy'])
                        }
                        className="px-3 py-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-[#111827] dark:text-[#F3F4F6]"
                      >
                        <option value="AFRI IA">Proposé par AFRI IA</option>
                        <option value="Administration">Préparé par Administration</option>
                        <option value="Fondateur">Initiative Fondateur</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={proposalImpact}
                        onChange={(e) => setProposalImpact(e.target.value)}
                        placeholder="Impact tarifaire FCFA (optionnel)"
                        className="px-3 py-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-[#111827] dark:text-[#F3F4F6]"
                      />
                      <input
                        type="text"
                        value={proposalSummary}
                        onChange={(e) => setProposalSummary(e.target.value)}
                        placeholder="Résumé et justification *"
                        required
                        className="px-3 py-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-[#111827] dark:text-[#F3F4F6]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] font-bold rounded-lg cursor-pointer transition-colors"
                    >
                      Ajouter à la file de décision
                    </button>
                  </form>
                )}

                <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {decisions.length === 0 ? (
                    <p className="p-5 text-xs text-[#4B5563] dark:text-[#9CA3AF] text-center">
                      Aucune décision en attente enregistrée pour le moment. Utilisez « Nouvelle proposition » pour soumettre un dossier.
                    </p>
                  ) : (
                    decisions.map((dec) => (
                    <div
                      key={dec.id}
                      className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border border-[#A7DFC0] dark:border-[#1B4D3E] text-[10px] font-bold">
                            {dec.category}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#F8FAFC] dark:bg-[#182126] text-[#4B5563] dark:text-[#D1D5DB] border border-slate-200/80 dark:border-slate-800 text-[10px] font-semibold">
                            Source : {dec.proposedBy}
                          </span>
                          {dec.impactFcfa && (
                            <span className="px-2 py-0.5 rounded bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 text-[#92400E] dark:text-[#F4C430] text-[10px] font-bold">
                              {dec.impactFcfa}
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-sm text-[#111827] dark:text-[#F3F4F6]">{dec.title}</p>
                        <p className="text-[#374151] dark:text-[#D1D5DB] leading-relaxed">{dec.summary}</p>
                        {dec.decidedAt && (
                          <p className="text-[11px] text-[#1B4D3E] dark:text-[#F4C430] font-semibold">
                            Acté le {dec.decidedAt} par {dec.decidedBy}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col gap-2 w-full lg:w-48 shrink-0">
                        <span
                          className={`px-2.5 py-1 rounded-lg font-bold text-[11px] text-center ${
                            dec.status === 'approuvee'
                              ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border border-[#1B4D3E]/30 dark:border-[#34D399]/30'
                              : dec.status === 'refusee'
                              ? 'bg-[#FEF2F2] dark:bg-[#2A1215] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D]'
                              : 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60'
                          }`}
                        >
                          {dec.status === 'approuvee'
                            ? 'Approuvée Fondateur'
                            : dec.status === 'refusee'
                            ? 'Refusée'
                            : dec.status === 'reportee'
                            ? 'En révision'
                            : 'En attente de décision'}
                        </span>

                        <StandardModerationButtons
                          onApprove={() => handleResolveDecision(dec.id, 'approuvee')}
                          onReviewLater={() => handleResolveDecision(dec.id, 'reportee')}
                          onRefuse={() => handleResolveDecision(dec.id, 'refusee')}
                          showApprove={dec.status !== 'approuvee'}
                          showReviewLater={dec.status !== 'reportee'}
                          showRefuse={dec.status !== 'refusee'}
                          approveTestId={`decision-approve-${dec.id}`}
                          reviewTestId={`decision-review-${dec.id}`}
                          refuseTestId={`decision-refuse-${dec.id}`}
                        />
                      </div>
                    </div>
                  ))
                  )}
                </div>
              </section>

              {/* Espace Décisions & Finances (Accès Fondateur uniquement — 2 onglets simples) */}
              <section
                id="founder-decisions-registry"
                className={`scroll-mt-20 bg-white dark:bg-[#12181B] border rounded-2xl overflow-hidden transition-all shadow-xs ${
                  highlightedTarget === 'decisions'
                    ? 'border-emerald-700/70 dark:border-emerald-500/70 ring-1 ring-emerald-600/30'
                    : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0A0F12] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                      Décisions &amp; Finances (Accès Fondateur uniquement)
                    </h4>
                    <p className="text-[11px] text-[#92400E] dark:text-[#F4C430]">
                      Suivi Financier &amp; Partenariats et Registre des Décisions validées par Ndolom Amine.
                    </p>
                  </div>
                  <div className="flex items-stretch sm:items-center gap-1.5 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => setDecisionsFinanceTab('finances')}
                      aria-pressed={decisionsFinanceTab === 'finances'}
                      className={`flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs leading-tight font-bold text-center cursor-pointer transition-colors ${
                        decisionsFinanceTab === 'finances'
                          ? 'bg-[#1B4D3E] text-white border border-[#1B4D3E]'
                          : 'bg-white dark:bg-[#182126] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800'
                      }`}
                    >
                      Suivi Financier &amp; Partenariats
                    </button>
                    <button
                      type="button"
                      onClick={() => setDecisionsFinanceTab('decisions')}
                      aria-pressed={decisionsFinanceTab === 'decisions'}
                      className={`flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs leading-tight font-bold text-center cursor-pointer transition-colors ${
                        decisionsFinanceTab === 'decisions'
                          ? 'bg-[#1B4D3E] text-white border border-[#1B4D3E]'
                          : 'bg-white dark:bg-[#182126] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800'
                      }`}
                    >
                      Registre des Décisions
                    </button>
                  </div>
                </div>

                {decisionsFinanceTab === 'finances' ? (
                  <div className="p-4">
                    <PilotFinanceCardsGrid
                      verifiedRevenueFcfa={financeState.verifiedRevenueFcfa}
                      pilotBudget={pilotBudget}
                      editingKey={editingPilotCard}
                      amountDraft={pilotAmountDraft}
                      noteDraft={pilotNoteDraft}
                      editError={pilotEditError}
                      onOpenEditor={handleOpenPilotEditor}
                      onChangeAmount={(v) => {
                        setPilotAmountDraft(v);
                        if (pilotEditError) setPilotEditError(null);
                      }}
                      onChangeNote={(v) => {
                        setPilotNoteDraft(v);
                        if (pilotEditError) setPilotEditError(null);
                      }}
                      onSave={handleSavePilotCard}
                      onCancel={() => {
                        setEditingPilotCard(null);
                        setPilotEditError(null);
                      }}
                      idPrefix="dash-pilot"
                    />
                  </div>
                ) : (
                  <div className="p-4 space-y-3 text-xs">
                    <form
                      onSubmit={handleQuickAddValidatedDecision}
                      className="flex flex-col sm:flex-row gap-2"
                    >
                      <input
                        type="text"
                        value={quickDecisionText}
                        onChange={(e) => setQuickDecisionText(e.target.value)}
                        placeholder="Ajouter une décision officielle validée par le Fondateur..."
                        aria-label="Nouvelle décision officielle du Fondateur"
                        className="flex-1 w-full min-w-0 pl-3 pr-3.5 py-2 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs text-[#111827] dark:text-[#F3F4F6] placeholder:text-[10.5px] sm:placeholder:text-xs"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] font-bold rounded-xl cursor-pointer shrink-0 transition-colors"
                      >
                        Valider au Registre
                      </button>
                    </form>

                    <div className="divide-y divide-slate-200/80 dark:divide-slate-800 border border-slate-200/80 dark:border-slate-800 rounded-xl bg-[#F8FAFC] dark:bg-[#0A0F12]">
                      {decisions.filter((d) => d.status === 'approuvee').length === 0 ? (
                        <p className="px-3.5 py-4 text-xs text-[#4B5563] dark:text-[#9CA3AF] text-center">
                          Aucune décision officielle enregistrée dans le registre pour le moment.
                        </p>
                      ) : (
                        decisions
                          .filter((d) => d.status === 'approuvee')
                          .map((dec) => (
                            <div
                              key={dec.id}
                              className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                            >
                              <div>
                                <strong className="text-[#111827] dark:text-[#F3F4F6]">{dec.title}</strong>
                                <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">{dec.summary}</p>
                              </div>
                              <span className="text-[11px] font-semibold text-[#1B4D3E] dark:text-[#F4C430] shrink-0">
                                {dec.decidedAt || 'Validée Fondateur'}
                              </span>
                            </div>
                          ))
                      )}
                    </div>
                  </div>
                )}
              </section>

              {/* File de modération active (10 COMMUNITY, 07 NEWS, 03 CALL) */}
              <section
                id="founder-moderation-queue"
                className={`scroll-mt-20 bg-white dark:bg-[#12181B] border rounded-2xl overflow-hidden transition-all shadow-xs ${
                  highlightedTarget === 'signalements'
                    ? 'border-emerald-700/70 dark:border-emerald-500/70 ring-1 ring-emerald-600/30'
                    : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC] dark:bg-[#0A0F12]">
                  <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                    <span>
                      File de modération (10 · AFRI COMMUNITY, 07 · AFRI NEWS, 03 · AFRI CALL)
                    </span>
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {(['Tous', 'AFRI COMMUNITY', 'AFRI NEWS', 'AFRI CALL'] as const).map((src) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => setReportFilter(src)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                          reportFilter === src
                            ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                            : 'bg-white dark:bg-[#182126] text-[#4B5563] dark:text-[#D1D5DB] border-slate-200/80 dark:border-slate-800'
                        }`}
                      >
                        {src}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredReports.length === 0 ? (
                  <p className="p-5 text-xs text-[#4B5563] dark:text-[#9CA3AF] text-center">
                    Aucun signalement enregistré pour ce filtre.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                    {filteredReports.map((rep) => (
                      <div
                        key={rep.id}
                        className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                            <span className="text-[#1B4D3E] dark:text-[#F4C430] font-bold">{rep.module}</span> ·{' '}
                            {rep.targetTitle}
                          </p>
                          <p className="text-[#4B5563] dark:text-[#9CA3AF] mt-0.5">
                            {rep.reason} · {rep.createdAt}
                          </p>
                        </div>
                        <div className="flex flex-col gap-2 w-full lg:w-48 shrink-0">
                          <span
                            className={`px-2.5 py-1 rounded-lg font-bold text-[11px] text-center ${
                              rep.status === 'Examiné'
                                ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border border-[#A7DFC0] dark:border-[#1B4D3E]'
                                : rep.status === 'Classé'
                                ? 'bg-[#FEF2F2] dark:bg-[#2A1215] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D]'
                                : 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60'
                            }`}
                          >
                            {rep.status}
                          </span>
                          <StandardModerationButtons
                            onApprove={() => onResolveReport(rep.id, 'Examiné')}
                            onReviewLater={() => onResolveReport(rep.id, 'En révision')}
                            onRefuse={() => onResolveReport(rep.id, 'Classé')}
                            showApprove={rep.status !== 'Examiné'}
                            showReviewLater={rep.status !== 'En révision'}
                            showRefuse={rep.status !== 'Classé'}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ==================== SECTION 2 : SUPERVISION DES 12 MODULES ==================== */}
          {activeSection === 'modules' && (
            <div className="space-y-5">
              <section
                id="founder-modules-control"
                className={`scroll-mt-20 bg-white dark:bg-[#12181B] border rounded-2xl overflow-hidden transition-all shadow-xs ${
                  highlightedTarget === 'modules'
                    ? 'border-emerald-700/70 dark:border-emerald-500/70 ring-1 ring-emerald-600/30'
                    : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC] dark:bg-[#0A0F12]">
                  <div>
                    <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                      Supervision &amp; performances des 12 modules officiels
                    </h4>
                    <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                      Contrôle individuel : Disponible, En test ou Suspendu / En préparation.
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                    {realConfiguredModulesCount} / 12 configurés
                  </span>
                </div>

                    <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                      {ARTICLE_5_OFFICIAL_MODULES.map((mod) => {
                        const current = statusOverrides[mod.id] ?? mod.defaultStatus;
                        const perf = MODULE_PERFORMANCE_METRICS[mod.id];
                        const isQuickActivatable = canQuickActivateModule(
                          current,
                          isModuleActivationAuthorized
                        );
                        const statusPillClass =
                          current === 'disponible'
                            ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border-[#A7DFC0] dark:border-[#1B4D3E]'
                            : current === 'en-test'
                            ? 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border-amber-300/80 dark:border-amber-700/60'
                            : 'bg-[#F8FAFC] dark:bg-[#182126] text-[#4B5563] dark:text-[#D1D5DB] border-slate-200/80 dark:border-slate-800';

                        return (
                          <div
                            key={mod.id}
                            data-testid={`pilotage-module-row-${mod.id}`}
                            className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono-num text-[#4B5563] dark:text-[#9CA3AF]">
                                  {String(mod.order).padStart(2, '0')}
                                </span>
                                <strong className="text-[#111827] dark:text-[#F3F4F6] text-sm">{mod.name}</strong>
                                <span
                                  data-testid={`pilotage-module-badge-${mod.id}`}
                                  className={`px-2 py-0.5 rounded border text-[10px] font-bold ${statusPillClass}`}
                                >
                                  {formatModuleStatusLabel(current)}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border border-[#A7DFC0] dark:border-[#1B4D3E] text-[10px] font-bold">
                                  Score {perf.readinessPct}%
                                </span>
                                <span className="px-2 py-0.5 rounded bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60 text-[10px] font-semibold">
                                  {perf.androidGalaxyAScore}
                                </span>
                              </div>
                              <p className="text-[#4B5563] dark:text-[#9CA3AF]">
                                {mod.tagline} · {perf.note}
                              </p>
                            </div>

                            {isModuleActivationAuthorized ? (
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <select
                                  data-testid={`module-status-select-${mod.id}`}
                                  aria-label={`Statut du module ${mod.name}`}
                                  value={current}
                                  onChange={(e) =>
                                    requestModuleStatusChange(
                                      mod.id,
                                      mod.name,
                                      mod.order,
                                      current,
                                      e.target.value as ModuleStatus
                                    )
                                  }
                                  className="px-3 py-2 min-h-[38px] bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs font-bold text-[#111827] dark:text-[#F3F4F6] cursor-pointer"
                                >
                                  {MODULE_STATUS_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>

                                {isQuickActivatable && (
                                  <button
                                    type="button"
                                    data-testid={`quick-activate-disponible-${mod.id}`}
                                    onClick={() =>
                                      requestModuleStatusChange(
                                        mod.id,
                                        mod.name,
                                        mod.order,
                                        current,
                                        'disponible'
                                      )
                                    }
                                    className="px-3.5 py-2 min-h-[38px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors whitespace-nowrap"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5 text-[#F4C430]" aria-hidden="true" />
                                    <span>Activer Disponible</span>
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs font-bold text-[#4B5563] dark:text-[#9CA3AF] shrink-0">
                                {formatModuleStatusLabel(current)}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>

              {validationFeedback && (
                <div
                  role="status"
                  className="bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1B4D3E] text-[#1B4D3E] dark:text-[#34D399] rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2"
                >
                  <span>{validationFeedback}</span>
                  <button
                    type="button"
                    onClick={() => setValidationFeedback(null)}
                    className="underline cursor-pointer"
                  >
                    OK
                  </button>
                </div>
              )}

              {/* Validation & Modération des contenus et fiches (04 BUSINESS, 11 CONNECT, 06 CULTURE, 07 NEWS, 10 COMMUNITY) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <section
                  data-testid="moderation-section-business"
                  className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs transition-colors"
                >
                  <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 bg-[#F8FAFC] dark:bg-[#0A0F12]">
                    <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                      <span>04 · AFRI BUSINESS ({managedBusinesses.length})</span>
                    </h4>
                  </div>
                  <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                    {managedBusinesses.map((biz) => {
                      const badge = getBusinessOriginBadge(biz, bizModState.approvedIds);
                      const isVerified = badge === 'Vérifié';
                      const isInfoVerified = bizModState.infoVerifiedIds.includes(biz.id);
                      return (
                        <div
                          key={biz.id}
                          className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${
                                  isVerified
                                    ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                                    : badge === 'Ajouté par utilisateur'
                                    ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border-[#A7DFC0] dark:border-[#1B4D3E]'
                                    : 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border-amber-300/80 dark:border-amber-700/60'
                                }`}
                              >
                                {badge}
                              </span>
                              {isInfoVerified && !isVerified && (
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60">
                                  Informations vérifiées
                                </span>
                              )}
                            </div>
                            <strong className="text-[#111827] dark:text-[#F3F4F6] block break-normal hyphens-none">
                              {biz.name}
                            </strong>
                            <p className="text-[#4B5563] dark:text-[#9CA3AF] mt-0.5 break-normal hyphens-none">
                              {biz.district}, {biz.city}
                            </p>
                          </div>
                          <ThreeStepModerationButtons
                            isInfoVerified={isInfoVerified}
                            isVerified={isVerified}
                            onVerifyInfo={() => handleVerifyBusinessInfo(biz.id, biz.name)}
                            onApprovePublish={() => handleApproveBusiness(biz.id, biz.name)}
                            onHideDelete={() => handleDeleteBusiness(biz.id, biz.name)}
                            verifyTestId={`biz-verify-${biz.id}`}
                            approveTestId={`biz-approve-${biz.id}`}
                            deleteTestId={`biz-delete-${biz.id}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section
                  data-testid="moderation-section-connect"
                  className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs transition-colors"
                >
                  <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 bg-[#F8FAFC] dark:bg-[#0A0F12]">
                    <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-2">
                      <Users className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                      <span>11 · AFRI CONNECT ({managedConnectProfiles.length})</span>
                    </h4>
                  </div>
                  <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                    {managedConnectProfiles.map((prof) => {
                      const isVerified =
                        Boolean(prof.verified) ||
                        connectModState.approvedIds.includes(prof.id);
                      const isInfoVerified = connectModState.infoVerifiedIds.includes(prof.id);
                      const badge = isVerified
                        ? 'Vérifié'
                        : prof.isUserAdded
                        ? 'Ajouté par utilisateur'
                        : 'Exemple Démo';
                      return (
                        <div
                          key={prof.id}
                          className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${
                                  isVerified
                                    ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                                    : prof.isUserAdded
                                    ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border-[#A7DFC0] dark:border-[#1B4D3E]'
                                    : 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border-amber-300/80 dark:border-amber-700/60'
                                }`}
                              >
                                {badge}
                              </span>
                              {isInfoVerified && !isVerified && (
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60">
                                  Informations vérifiées
                                </span>
                              )}
                            </div>
                            <strong className="text-[#111827] dark:text-[#F3F4F6] block break-normal hyphens-none">
                              {prof.name}
                            </strong>
                            <p className="text-[#4B5563] dark:text-[#9CA3AF] mt-0.5 break-normal hyphens-none">
                              {prof.organization} · {prof.location}
                            </p>
                          </div>
                          <ThreeStepModerationButtons
                            isInfoVerified={isInfoVerified}
                            isVerified={isVerified}
                            onVerifyInfo={() => handleVerifyConnectInfo(prof.id, prof.name)}
                            onApprovePublish={() => handleApproveConnect(prof.id, prof.name)}
                            onHideDelete={() => handleDeleteConnect(prof.id, prof.name)}
                            verifyTestId={`connect-verify-${prof.id}`}
                            approveTestId={`connect-approve-${prof.id}`}
                            deleteTestId={`connect-delete-${prof.id}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section
                  data-testid="moderation-section-culture"
                  className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs transition-colors"
                >
                  <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 bg-[#F8FAFC] dark:bg-[#0A0F12]">
                    <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                      <span>06 · AFRI CULTURE ({managedCultureItems.length})</span>
                    </h4>
                  </div>
                  <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                    {managedCultureItems.map((item) => {
                      const isVerified = cultureModState.approvedIds.includes(item.id);
                      const isInfoVerified = cultureModState.infoVerifiedIds.includes(item.id);
                      return (
                        <div
                          key={item.id}
                          className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${
                                  isVerified
                                    ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                                    : 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border-[#A7DFC0] dark:border-[#1B4D3E]'
                                }`}
                              >
                                {isVerified ? 'Vérifié' : item.category}
                              </span>
                              {isInfoVerified && !isVerified && (
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60">
                                  Informations vérifiées
                                </span>
                              )}
                            </div>
                            <strong className="text-[#111827] dark:text-[#F3F4F6] block break-normal hyphens-none">
                              {item.title}
                            </strong>
                            <p className="text-[#4B5563] dark:text-[#9CA3AF] mt-0.5 break-normal hyphens-none">
                              {item.origin} · {item.rightsNote}
                            </p>
                          </div>
                          <ThreeStepModerationButtons
                            isInfoVerified={isInfoVerified}
                            isVerified={isVerified}
                            onVerifyInfo={() => handleVerifyCultureInfo(item.id, item.title)}
                            onApprovePublish={() => handleApproveCulture(item.id, item.title)}
                            onHideDelete={() => handleDeleteCulture(item.id, item.title)}
                            verifyTestId={`culture-verify-${item.id}`}
                            approveTestId={`culture-approve-${item.id}`}
                            deleteTestId={`culture-delete-${item.id}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section
                  data-testid="moderation-section-news"
                  className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs transition-colors"
                >
                  <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 bg-[#F8FAFC] dark:bg-[#0A0F12]">
                    <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-2">
                      <Newspaper className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                      <span>07 · AFRI NEWS ({managedNewsArticles.length})</span>
                    </h4>
                  </div>
                  <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                    {managedNewsArticles.map((article) => {
                      const isVerified = newsModState.approvedIds.includes(article.id);
                      const isInfoVerified = newsModState.infoVerifiedIds.includes(article.id);
                      return (
                        <div
                          key={article.id}
                          className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${
                                  isVerified
                                    ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                                    : 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border-amber-300/80 dark:border-amber-700/60'
                                }`}
                              >
                                {isVerified ? 'Vérifié' : article.category}
                              </span>
                              {isInfoVerified && !isVerified && (
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60">
                                  Informations vérifiées
                                </span>
                              )}
                            </div>
                            <strong className="text-[#111827] dark:text-[#F3F4F6] block break-normal hyphens-none">
                              {article.title}
                            </strong>
                            <p className="text-[#4B5563] dark:text-[#9CA3AF] mt-0.5 break-normal hyphens-none">
                              {article.source} · {article.publishedAt}
                            </p>
                          </div>
                          <ThreeStepModerationButtons
                            isInfoVerified={isInfoVerified}
                            isVerified={isVerified}
                            onVerifyInfo={() => handleVerifyNewsInfo(article.id, article.title)}
                            onApprovePublish={() => handleApproveNews(article.id, article.title)}
                            onHideDelete={() => handleDeleteNews(article.id, article.title)}
                            verifyTestId={`news-verify-${article.id}`}
                            approveTestId={`news-approve-${article.id}`}
                            deleteTestId={`news-delete-${article.id}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section
                  data-testid="moderation-section-community"
                  className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden lg:col-span-2 shadow-xs transition-colors"
                >
                  <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 bg-[#F8FAFC] dark:bg-[#0A0F12]">
                    <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                      <span>10 · AFRI COMMUNITY ({managedCommunityPosts.length})</span>
                    </h4>
                  </div>
                  <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                    {managedCommunityPosts.map((post) => {
                      const isVerified = communityModState.approvedIds.includes(post.id);
                      const isInfoVerified = communityModState.infoVerifiedIds.includes(post.id);
                      return (
                        <div
                          key={post.id}
                          className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${
                                  isVerified
                                    ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                                    : 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border-[#A7DFC0] dark:border-[#1B4D3E]'
                                }`}
                              >
                                {isVerified ? 'Vérifié' : post.authorCategory}
                              </span>
                              {isInfoVerified && !isVerified && (
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60">
                                  Informations vérifiées
                                </span>
                              )}
                            </div>
                            <strong className="text-[#111827] dark:text-[#F3F4F6] block break-normal hyphens-none">
                              {post.author} — {post.group}
                            </strong>
                            <p className="text-[#4B5563] dark:text-[#9CA3AF] mt-0.5 break-normal hyphens-none">
                              {post.content.slice(0, 120)}
                              {post.content.length > 120 ? '...' : ''}
                            </p>
                          </div>
                          <ThreeStepModerationButtons
                            isInfoVerified={isInfoVerified}
                            isVerified={isVerified}
                            onVerifyInfo={() => handleVerifyCommunityInfo(post.id, post.author)}
                            onApprovePublish={() => handleApproveCommunity(post.id, post.author)}
                            onHideDelete={() => handleDeleteCommunity(post.id, post.author)}
                            verifyTestId={`community-verify-${post.id}`}
                            approveTestId={`community-approve-${post.id}`}
                            deleteTestId={`community-delete-${post.id}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              {renderLinguisticGovernancePanel()}
            </div>
          )}

          {/* ==================== SECTION 3 : ADMINISTRATION & DÉLÉGATIONS ==================== */}
          {activeSection === 'delegations' && (
            <div className="space-y-5">
              {delegationNotice && (
                <div
                  role="status"
                  className="bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 text-[#92400E] dark:text-[#F4C430] rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2"
                >
                  <span>{delegationNotice}</span>
                  <button
                    type="button"
                    onClick={() => setDelegationNotice(null)}
                    className="underline cursor-pointer"
                  >
                    OK
                  </button>
                </div>
              )}

              {/* Carte dédiée Administratrice Adjointe (Épouse) + Verrouillage droits suprêmes */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <section className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs shadow-xs transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                      <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                        Administratrice Adjointe (Épouse)
                      </h4>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold ${
                        delegationState.deputyDelegationActive
                          ? 'bg-[#1B4D3E] text-white border border-[#1B4D3E]'
                          : 'bg-[#FEF2F2] dark:bg-[#2A1215] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D]'
                      }`}
                    >
                      {delegationState.deputyDelegationActive
                        ? 'Délégation active'
                        : 'Délégation révoquée'}
                    </span>
                  </div>

                  <p className="text-[#374151] dark:text-[#D1D5DB] leading-relaxed">
                    Délégation opérationnelle accordée à l’épouse pour la modération, le pré-examen Business/Connect et la coordination administrative. Cette délégation est révocable en un clic par le Fondateur.
                  </p>
                  <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                    Dernière mise à jour : <strong className="text-[#111827] dark:text-[#F3F4F6]">{delegationState.deputyLastUpdatedAt}</strong>
                  </p>

                  <button
                    type="button"
                    onClick={handleToggleDeputy}
                    className={`w-full sm:w-auto px-4 py-2.5 min-h-[40px] rounded-xl font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                      delegationState.deputyDelegationActive
                        ? 'bg-[#FEF2F2] dark:bg-[#2A1215] hover:bg-[#FEE2E2] dark:hover:bg-[#3B181C] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D]'
                        : 'bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E]'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {delegationState.deputyDelegationActive
                        ? 'Révoquer la délégation'
                        : 'Réactiver la délégation'}
                    </span>
                  </button>
                </section>

                <section className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs transition-colors">
                  <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#B45309] dark:text-[#F4C430]" aria-hidden="true" />
                    <span>Verrouillage des droits suprêmes du Fondateur</span>
                  </h4>
                  <p className="text-[#374151] dark:text-[#D1D5DB]">
                    Même lorsque la délégation de l’Administratrice Adjointe ou d’un administrateur est active, les prérogatives suivantes restent exclusivement verrouillées pour Ndolom Amine :
                  </p>
                  <ul className="space-y-1.5 text-[#111827] dark:text-[#F3F4F6]">
                    {LOCKED_FOUNDER_RIGHTS.map((rule) => (
                      <li key={rule} className="flex items-start gap-2">
                        <Lock className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              {/* Gestion des comptes administrateurs */}
              <section className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs transition-colors">
                <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0A0F12] flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                    Comptes administrateurs &amp; gouvernance
                  </h4>
                  <span className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                    Protection anti-suppression sur le compte Fondateur
                  </span>
                </div>

                <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {delegationState.accounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-sm text-[#111827] dark:text-[#F3F4F6]">{acc.name}</strong>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                              acc.isFounderProtected
                                ? 'bg-[#1B4D3E] text-white border border-[#1B4D3E]'
                                : acc.active
                                ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border border-[#A7DFC0] dark:border-[#1B4D3E]'
                                : 'bg-[#FEF2F2] dark:bg-[#2A1215] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D]'
                            }`}
                          >
                            {acc.roleTitle}
                          </span>
                          {acc.isFounderProtected && (
                            <span className="px-2 py-0.5 rounded bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 text-[#92400E] dark:text-[#F4C430] text-[10px] font-bold">
                              Anti-suppression actif
                            </span>
                          )}
                        </div>
                        <p className="text-[#4B5563] dark:text-[#9CA3AF]">{acc.scopes.join(' · ')}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {acc.isFounderProtected ? (
                          <button
                            type="button"
                            onClick={() => handleAttemptDeleteAccount(acc.id)}
                            className="px-3 py-1.5 bg-[#F8FAFC] dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 text-[#4B5563] dark:text-[#D1D5DB] rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Compte verrouillé</span>
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleOpAdmin(acc.id)}
                              className="px-3 py-1.5 bg-[#F8FAFC] dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 text-[#111827] dark:text-[#F3F4F6] rounded-lg font-bold cursor-pointer"
                            >
                              {acc.active ? 'Suspendre' : 'Activer'}
                            </button>
                            {!acc.isDeputySpouse && (
                              <button
                                type="button"
                                onClick={() => handleAttemptDeleteAccount(acc.id)}
                                className="px-3 py-1.5 bg-[#FEF2F2] dark:bg-[#2A1215] border border-[#FECACA] dark:border-[#7F1D1D] text-[#B91C1C] dark:text-[#FCA5A5] rounded-lg font-bold cursor-pointer"
                              >
                                Retirer
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleAddOperationalAdmin}
                  className="p-4 bg-[#F8FAFC] dark:bg-[#0A0F12] border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row gap-2.5 text-xs"
                >
                  <input
                    type="text"
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    placeholder="Nom du nouvel administrateur opérationnel *"
                    required
                    className="flex-1 px-3 py-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-[#111827] dark:text-[#F3F4F6]"
                  />
                  <input
                    type="text"
                    value={newAdminRole}
                    onChange={(e) => setNewAdminRole(e.target.value)}
                    placeholder="Mission (ex. Modérateur Pointe-Noire)"
                    className="flex-1 px-3 py-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-[#111827] dark:text-[#F3F4F6]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] font-bold rounded-lg cursor-pointer shrink-0 transition-colors"
                  >
                    Ajouter administrateur
                  </button>
                </form>
              </section>

              {/* Mécanisme de continuité / succession (Alerte 60j / Examen 90j : Épouse, Fils, Fille) */}
              <section className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-4 text-xs shadow-xs transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                      <span>
                        Mécanisme de continuité &amp; succession familiale (Alerte 60j / Examen 90j)
                      </span>
                    </h4>
                    <p className="text-[#374151] dark:text-[#D1D5DB] mt-0.5">
                      Garantit la pérennité d’AFRINEXIA en cas d’absence prolongée du Fondateur : Épouse (alerte 60j), puis examen collégial Épouse, Fils et Fille (90j).
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-xl font-extrabold text-[11px] shrink-0 ${
                      continuityInfo.stage === 'examen_90j'
                        ? 'bg-[#FEF2F2] dark:bg-[#2A1215] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D]'
                        : continuityInfo.stage === 'alerte_60j'
                        ? 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60'
                        : 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border border-[#A7DFC0] dark:border-[#1B4D3E]'
                    }`}
                  >
                    {continuityInfo.label}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 space-y-2">
                  <p className="text-[#111827] dark:text-[#F3F4F6]">{continuityInfo.description}</p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleSimulateContinuity(0)}
                      className="px-3 py-1.5 bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-lg font-bold cursor-pointer transition-colors"
                    >
                      Confirmer présence Fondateur (0j)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimulateContinuity(60)}
                      className="px-3 py-1.5 bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60 rounded-lg font-bold cursor-pointer"
                    >
                      Simuler Alerte 60j
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSimulateContinuity(90)}
                      className="px-3 py-1.5 bg-[#FEF2F2] dark:bg-[#2A1215] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] rounded-lg font-bold cursor-pointer"
                    >
                      Simuler Examen 90j
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {delegationState.beneficiaries.map((ben) => (
                    <div
                      key={ben.relation}
                      className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-[#111827] dark:text-[#F3F4F6]">{ben.displayName}</strong>
                        <span className="px-2 py-0.5 rounded bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60 text-[10px] font-bold">
                          Palier {ben.triggerDays}j
                        </span>
                      </div>
                      <p className="text-[#4B5563] dark:text-[#9CA3AF] leading-relaxed">{ben.roleInContinuity}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* ==================== SECTION 4 : AUTORITÉ FINANCIÈRE (FCFA) ==================== */}
          {activeSection === 'finance' && (
            <div className="space-y-5">
              {/* Bannière de règle stricte anti-fausse confirmation */}
              <div className="bg-[#FFFBEB] dark:bg-[#1E190E] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex items-start gap-3 text-xs text-[#92400E] dark:text-[#F4C430]">
                <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-bold text-sm">
                    Règle d’Autorité Financière (FCFA) — Zéro confirmation sur transaction non vérifiée
                  </p>
                  <p className="mt-0.5 leading-relaxed text-[#78350F] dark:text-[#FDE68A]">
                    Aucune opération non vérifiée ne peut être marquée comme confirmée. Les reçus générés dans 05 · AFRI PAY restent strictement marqués « SPECIMEN / DÉMO » ({payDemoReceiptsCount} localement) et ne sont jamais comptabilisés en recettes réelles.
                  </p>
                </div>
              </div>

              {financeNotice && (
                <div
                  role="status"
                  className={`rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2 border ${
                    financeNotice.type === 'error'
                      ? 'bg-[#FEF2F2] dark:bg-[#2A1215] border-[#FECACA] dark:border-[#7F1D1D] text-[#B91C1C] dark:text-[#FCA5A5]'
                      : 'bg-[#EBF7F0] dark:bg-[#142920] border-[#A7DFC0] dark:border-[#1B4D3E] text-[#1B4D3E] dark:text-[#34D399]'
                  }`}
                >
                  <span>{financeNotice.text}</span>
                  <button
                    type="button"
                    onClick={() => setFinanceNotice(null)}
                    className="underline cursor-pointer"
                  >
                    OK
                  </button>
                </div>
              )}

              {/* KPI Recettes & Commissions */}
              <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-1 shadow-xs transition-colors">
                  <p className="text-[11px] font-semibold text-[#4B5563] dark:text-[#9CA3AF]">
                    Recettes vérifiées &amp; confirmées
                  </p>
                  <p className="font-mono-num text-xl font-extrabold text-[#1B4D3E] dark:text-[#F4C430]">
                    {formatFcfa(financeState.verifiedRevenueFcfa)}
                  </p>
                  <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                    Uniquement après preuve opérateur vérifiée
                  </p>
                </div>
                <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-1 shadow-xs transition-colors">
                  <p className="text-[11px] font-semibold text-[#4B5563] dark:text-[#9CA3AF]">
                    Commissions suivies (5 %)
                  </p>
                  <p className="font-mono-num text-xl font-extrabold text-[#111827] dark:text-[#F3F4F6]">
                    {formatFcfa(financeState.trackedCommissionsFcfa)}
                  </p>
                  <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                    Calculées sur opérations confirmées
                  </p>
                </div>
                <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-1 shadow-xs transition-colors">
                  <p className="text-[11px] font-semibold text-[#4B5563] dark:text-[#9CA3AF]">
                    Montants non vérifiés (verrouillés)
                  </p>
                  <p className="font-mono-num text-xl font-extrabold text-[#B45309] dark:text-[#F4C430]">
                    {formatFcfa(unverifiedAmountFcfa)}
                  </p>
                  <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                    {unverifiedOps.length} opération(s) bloquée(s) en attente de preuve
                  </p>
                </div>
              </section>

              {/* Suivi Financier & Partenariats (Pilote Brazzaville) */}
              <section
                data-testid="pilot-finance-section"
                className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 text-xs shadow-xs transition-colors"
              >
                <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] break-normal hyphens-none">
                  {PILOT_FINANCE_OVERVIEW.pilotLabel}
                </h4>
                <PilotFinanceCardsGrid
                  verifiedRevenueFcfa={financeState.verifiedRevenueFcfa}
                  pilotBudget={pilotBudget}
                  editingKey={editingPilotCard}
                  amountDraft={pilotAmountDraft}
                  noteDraft={pilotNoteDraft}
                  editError={pilotEditError}
                  onOpenEditor={handleOpenPilotEditor}
                  onChangeAmount={(v) => {
                    setPilotAmountDraft(v);
                    if (pilotEditError) setPilotEditError(null);
                  }}
                  onChangeNote={(v) => {
                    setPilotNoteDraft(v);
                    if (pilotEditError) setPilotEditError(null);
                  }}
                  onSave={handleSavePilotCard}
                  onCancel={() => {
                    setEditingPilotCard(null);
                    setPilotEditError(null);
                  }}
                  idPrefix="fin-pilot"
                />
              </section>

              {/* Tarifs officiels FCFA */}
              <section
                data-testid="official-tariff-grid"
                className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs transition-colors"
              >
                <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0A0F12] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] break-normal hyphens-none">
                      Grille tarifaire officielle AFRINEXIA (FCFA)
                    </h4>
                    <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                      Ajustement libre des montants, de la périodicité et activation réversible par le Fondateur.
                    </p>
                  </div>
                </div>
                <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {financeState.tariffs.map((t) => {
                    const isValidated = isTariffActiveOrValidated(t.status);
                    const isEditing = editingTariffId === t.id;
                    return (
                      <div
                        key={t.id}
                        data-testid={`tariff-card-${t.id}`}
                        className="p-4 space-y-3 text-xs"
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-bold text-sm text-[#111827] dark:text-[#F3F4F6] break-normal hyphens-none">
                                {t.label}
                              </p>
                              <span
                                data-testid={`tariff-status-badge-${t.id}`}
                                className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold shrink-0 ${
                                  isValidated
                                    ? 'bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1B4D3E] text-[#1B4D3E] dark:text-[#34D399]'
                                    : 'bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 text-[#92400E] dark:text-[#F4C430]'
                                }`}
                              >
                                {t.status}
                              </span>
                            </div>
                            <p
                              data-testid={`tariff-amount-period-${t.id}`}
                              className="font-mono-num text-xs font-semibold text-[#374151] dark:text-[#D1D5DB]"
                            >
                              {formatFcfa(t.amountFcfa)} · {t.period}
                            </p>
                          </div>

                          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto shrink-0">
                            <button
                              type="button"
                              data-testid={`tariff-edit-btn-${t.id}`}
                              aria-expanded={isEditing}
                              onClick={() => handleOpenTariffEditor(t)}
                              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] bg-white dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#1B4D3E] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 rounded-xl font-bold text-xs cursor-pointer transition-colors break-normal hyphens-none"
                            >
                              <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Modifier le tarif (FCFA)</span>
                            </button>

                            <button
                              type="button"
                              data-testid={`tariff-toggle-btn-${t.id}`}
                              onClick={() => handleToggleTariffStatus(t.id)}
                              className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl font-bold text-xs cursor-pointer transition-colors break-normal hyphens-none ${
                                isValidated
                                  ? 'bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] border border-amber-600/80 dark:border-amber-500/60'
                                  : 'bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E]'
                              }`}
                            >
                              <span>
                                {isValidated
                                  ? '⏸ Suspendre / Mettre en attente'
                                  : '✓ Valider & Activer'}
                              </span>
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div
                            data-testid={`tariff-editor-${t.id}`}
                            className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 space-y-3"
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <label
                                  htmlFor={`tariff-amount-input-${t.id}`}
                                  className="block text-[11px] font-bold text-[#111827] dark:text-[#F3F4F6]"
                                >
                                  Montant (FCFA)
                                </label>
                                <input
                                  id={`tariff-amount-input-${t.id}`}
                                  type="number"
                                  min={0}
                                  step={50}
                                  inputMode="numeric"
                                  value={tariffAmountDraft}
                                  onChange={(e) => {
                                    setTariffAmountDraft(e.target.value);
                                    if (tariffEditError) setTariffEditError(null);
                                  }}
                                  placeholder="Ex. 2500"
                                  className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs font-mono-num text-[#111827] dark:text-[#F3F4F6]"
                                />
                              </div>

                              <div className="space-y-1">
                                <label
                                  htmlFor={`tariff-period-select-${t.id}`}
                                  className="block text-[11px] font-bold text-[#111827] dark:text-[#F3F4F6]"
                                >
                                  Périodicité
                                </label>
                                <select
                                  id={`tariff-period-select-${t.id}`}
                                  value={tariffPeriodDraft}
                                  onChange={(e) =>
                                    setTariffPeriodDraft(e.target.value as TariffPeriodOption)
                                  }
                                  className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs font-semibold text-[#111827] dark:text-[#F3F4F6] cursor-pointer"
                                >
                                  {TARIFF_PERIOD_OPTIONS.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            {tariffEditError && (
                              <p role="alert" className="text-[11px] font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                                {tariffEditError}
                              </p>
                            )}

                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                              <button
                                type="button"
                                data-testid={`tariff-save-btn-${t.id}`}
                                onClick={() => handleSaveTariffDetails(t.id)}
                                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] font-bold rounded-lg cursor-pointer transition-colors"
                              >
                                <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Enregistrer</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTariffId(null);
                                  setTariffEditError(null);
                                }}
                                className="w-full sm:w-auto inline-flex items-center justify-center px-3 py-2 min-h-[40px] bg-white dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 text-[#4B5563] dark:text-[#D1D5DB] font-semibold rounded-lg cursor-pointer hover:bg-[#F8FAFC] dark:hover:bg-[#142920] transition-colors"
                              >
                                Annuler
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Opérations sensibles */}
              <section
                data-testid="sensitive-operations-section"
                className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs transition-colors"
              >
                <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0A0F12]">
                  <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] break-normal hyphens-none">
                    Validation des opérations sensibles (FCFA)
                  </h4>
                </div>
                <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {realOps.length === 0 ? (
                    <p className="p-5 text-xs text-[#4B5563] dark:text-[#9CA3AF] text-center">
                      Aucune opération financière sensible réelle enregistrée pour le moment.
                    </p>
                  ) : (
                    realOps.map((op) => {
                    const isProofReady = op.verificationState === 'preuve_verifiee';
                    const isConfirmed = op.founderDecision === 'confirmee';
                    const isBlocked =
                      op.founderDecision === 'bloquee' || op.verificationState === 'rejetee';
                    const inputValue =
                      proofInputs[op.id] !== undefined
                        ? proofInputs[op.id]
                        : isProofReady
                        ? op.reference
                        : '';
                    const cardError = opErrors[op.id];

                    return (
                      <div
                        key={op.id}
                        data-testid={`sensitive-op-card-${op.id}`}
                        className="p-4 space-y-3 text-xs"
                      >
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-2">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              {isConfirmed ? (
                                <span
                                  data-testid={`sensitive-op-badge-${op.id}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1B4D3E] text-[#1B4D3E] dark:text-[#34D399]"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>Confirmée par Fondateur</span>
                                </span>
                              ) : isBlocked ? (
                                <span
                                  data-testid={`sensitive-op-badge-${op.id}`}
                                  className="px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold bg-[#FEF2F2] dark:bg-[#2A1215] border border-[#FECACA] dark:border-[#7F1D1D] text-[#B91C1C] dark:text-[#FCA5A5]"
                                >
                                  Bloquée / Rejetée
                                </span>
                              ) : (
                                <span
                                  data-testid={`sensitive-op-badge-${op.id}`}
                                  className={`px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold ${
                                    isProofReady
                                      ? 'bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1B4D3E] text-[#1B4D3E] dark:text-[#34D399]'
                                      : 'bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 text-[#92400E] dark:text-[#F4C430]'
                                  }`}
                                >
                                  {isProofReady ? 'Preuve vérifiée' : 'En attente de preuve'}
                                </span>
                              )}
                              <span className="font-mono-num text-[#4B5563] dark:text-[#9CA3AF]">
                                {op.channel} · Réf {op.reference}
                              </span>
                            </div>
                            <p className="font-bold text-sm text-[#111827] dark:text-[#F3F4F6] break-normal hyphens-none">
                              {op.title}
                            </p>
                            <p className="text-[#4B5563] dark:text-[#9CA3AF] break-normal hyphens-none">
                              {op.verificationNote}
                            </p>
                          </div>

                          <div className="text-left md:text-right shrink-0">
                            <p className="font-mono-num text-base font-extrabold text-[#111827] dark:text-[#F3F4F6]">
                              {formatFcfa(op.amountFcfa)}
                            </p>
                          </div>
                        </div>

                        {isBlocked ? (
                          <div className="pt-1">
                            <button
                              type="button"
                              data-testid={`sensitive-op-unblock-${op.id}`}
                              onClick={() => handleUnblockOperation(op.id)}
                              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-white dark:bg-[#182126] hover:bg-[#FFFBEB] dark:hover:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 font-bold text-xs rounded-xl cursor-pointer transition-colors break-normal hyphens-none"
                            >
                              <span>🔓 Débloquer / Réexaminer</span>
                            </button>
                          </div>
                        ) : isConfirmed ? (
                          <div className="pt-1">
                            <button
                              type="button"
                              data-testid={`sensitive-op-cancel-${op.id}`}
                              onClick={() => handleCancelConfirmedOperation(op.id)}
                              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] bg-white dark:bg-[#182126] hover:bg-[#F8FAFC] dark:hover:bg-[#142920] text-[#4B5563] dark:text-[#D1D5DB] border border-slate-200/80 dark:border-slate-800 font-semibold text-xs rounded-xl cursor-pointer transition-colors break-normal hyphens-none"
                            >
                              <span>↺ Annuler la confirmation</span>
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2.5 pt-1">
                            <div className="space-y-1">
                              <label
                                htmlFor={`sensitive-op-ref-${op.id}`}
                                className="block text-[11px] font-bold text-[#111827] dark:text-[#F3F4F6]"
                              >
                                Référence opérateur vérifiée
                              </label>
                              <input
                                id={`sensitive-op-ref-${op.id}`}
                                data-testid={`sensitive-op-input-${op.id}`}
                                type="text"
                                value={inputValue}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setProofInputs((prev) => ({
                                    ...prev,
                                    [op.id]: val,
                                  }));
                                  if (cardError) {
                                    setOpErrors((prev) => ({ ...prev, [op.id]: null }));
                                  }
                                }}
                                placeholder="Ex. MTN-BZV-998877"
                                className="w-full px-3 py-2.5 min-h-[42px] bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs font-mono-num text-[#111827] dark:text-[#F3F4F6]"
                              />
                              {cardError && (
                                <p role="alert" className="text-[11px] font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                                  {cardError}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-col gap-2 w-full">
                              <button
                                type="button"
                                data-testid={`sensitive-op-confirm-${op.id}`}
                                onClick={() =>
                                  handleVerifyAndConfirmOperation(
                                    op.id,
                                    isProofReady ? op.reference : undefined
                                  )
                                }
                                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] font-bold text-xs rounded-xl cursor-pointer transition-colors break-normal hyphens-none"
                              >
                                <span>✓ Vérifier preuve &amp; Confirmer</span>
                              </button>
                              <button
                                type="button"
                                data-testid={`sensitive-op-block-${op.id}`}
                                onClick={() => handleBlockOperation(op.id)}
                                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-[#FEF2F2] dark:bg-[#2A1215] hover:bg-[#FEE2E2] dark:hover:bg-[#3B181C] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] font-bold text-xs rounded-xl cursor-pointer transition-colors break-normal hyphens-none"
                              >
                                <span>✕ Bloquer / Rejeter</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                  )}
                </div>
              </section>
            </div>
          )}

          {/* ==================== SECTION 5 : JOURNAL D'AUDIT & SÉCURITÉ ==================== */}
          {activeSection === 'audit' && (
            <div className="space-y-5">
              {auditNotice && (
                <div
                  role="status"
                  className="bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1B4D3E] text-[#1B4D3E] dark:text-[#34D399] rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2"
                >
                  <span>{auditNotice}</span>
                  <button
                    type="button"
                    onClick={() => setAuditNotice(null)}
                    className="underline cursor-pointer"
                  >
                    OK
                  </button>
                </div>
              )}

              {/* Protection anti-suppression du compte fondateur + Sauvegardes */}
              <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs transition-colors">
                <div>
                  <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                    Rapport complet du Journal d’Audit &amp; Sécurité
                  </h4>
                  <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                    Copiez l’intégralité de la chronologie des actions pour vos archives ou transferts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const reportText = generateAuditReportText(auditLog);
                    try {
                      await navigator.clipboard.writeText(reportText);
                      setAuditNotice('Rapport d’audit copié avec succès dans le presse-papier !');
                    } catch {
                      setAuditNotice('Impossible d’accéder au presse-papier sur ce navigateur.');
                    }
                  }}
                  className="px-4 py-2 bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] font-bold text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copier le rapport d’audit</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <section className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs shadow-xs transition-colors">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                    <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                      Protection anti-suppression du compte Fondateur
                    </h4>
                  </div>
                  <p className="text-[#374151] dark:text-[#D1D5DB] leading-relaxed">
                    Le compte <strong className="text-[#111827] dark:text-[#F3F4F6]">Ndolom Amine ({FOUNDER_AUTHORITY_BADGE})</strong> possède un verrou structurel permanent. Toute tentative de suppression, d’écrasement par un administrateur délégué ou de rétrogradation est automatiquement rejetée et tracée ici.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const res = attemptDeleteAdminAccount(
                        getSafeLocalStorage(),
                        'founder-ndolom-amine'
                      );
                      refreshAudit();
                      setAuditNotice(res.error || 'Protection vérifiée.');
                    }}
                    className="px-4 py-2 bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 text-[#92400E] dark:text-[#F4C430] font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Vérifier le bouclier anti-suppression</span>
                  </button>
                </section>

                <section className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-3 text-xs shadow-xs transition-colors">
                  <div className="flex items-center gap-2">
                    <Save className="w-5 h-5 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                    <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                      Sauvegardes de gouvernance &amp; intégrité
                    </h4>
                  </div>
                  <p className="text-[#374151] dark:text-[#D1D5DB]">
                    {backupMeta
                      ? `Dernière sauvegarde : ${backupMeta.lastBackupAt} · ${backupMeta.totalEntriesSaved} enregistrements · ${backupMeta.checksumLabel}`
                      : 'Aucune sauvegarde locale générée durant cette session.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleCreateBackup(false)}
                      className="px-3.5 py-2 bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sauvegarder en local</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCreateBackup(true)}
                      className="px-3.5 py-2 bg-[#F8FAFC] dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 text-[#111827] dark:text-[#F3F4F6] font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Exporter sauvegarde JSON</span>
                    </button>
                  </div>
                </section>
              </div>

              {/* Journal d'audit horodaté et protégé */}
              <section className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs transition-colors">
                <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0A0F12] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                      Journal d’Audit horodaté &amp; protégé ({auditLog.length})
                    </h4>
                    <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                      Historique en lecture seule (aucune suppression autorisée).
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        'Tous',
                        'AUTH',
                        'DÉCISIONS',
                        'MODULES',
                        'DÉLÉGATION',
                        'FINANCES',
                        'SÉCURITÉ',
                        'SAUVEGARDE',
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setAuditFilter(cat)}
                        className={`px-2 py-1 rounded text-[10px] font-bold border cursor-pointer transition-colors ${
                          auditFilter === cat
                            ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                            : 'bg-white dark:bg-[#182126] text-[#4B5563] dark:text-[#D1D5DB] border-slate-200/80 dark:border-slate-800'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-slate-200/80 dark:divide-slate-800 max-h-[380px] overflow-y-auto">
                  {filteredAudit.map((entry) => (
                    <div
                      key={entry.id}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono-num text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                            {entry.timestamp}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border border-[#A7DFC0] dark:border-[#1B4D3E] text-[10px] font-bold">
                            {entry.category}
                          </span>
                          <strong className="text-[#111827] dark:text-[#F3F4F6]">{entry.action}</strong>
                        </div>
                        <p className="text-[#4B5563] dark:text-[#9CA3AF]">
                          {entry.actor} — {entry.details}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-[#F8FAFC] dark:bg-[#182126] text-[#4B5563] dark:text-[#D1D5DB] border border-slate-200/80 dark:border-slate-800 text-[10px] font-semibold shrink-0 inline-flex items-center gap-1">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        <span>Protégé</span>
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Fiche Officielle V2.3 */}
              <section className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs transition-colors">
                <div className="bg-[#F8FAFC] dark:bg-[#0A0F12] border-b border-slate-200/80 dark:border-slate-800 text-[#111827] dark:text-[#F3F4F6] px-5 py-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-[#D4AF37] text-[#111827] text-[10px] font-extrabold uppercase">
                      <Award className="w-3 h-3" aria-hidden="true" />
                      <span>Document Officiel {AFRINEXIA_OFFICIAL_V23.version}</span>
                    </span>
                    <h4 className="font-display text-base sm:text-lg font-extrabold text-[#1B4D3E] dark:text-[#F4C430] mt-1">
                      {AFRINEXIA_OFFICIAL_V23.projectTitle}
                    </h4>
                  </div>
                  <span className="text-xs text-[#92400E] dark:text-[#F4C430] font-semibold">
                    {AFRINEXIA_OFFICIAL_V23.issuedDate}
                  </span>
                </div>
                <div className="p-5 space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3">
                      <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] font-semibold">
                        Fondateur &amp; Propriétaire exclusif
                      </p>
                      <p className="font-display text-sm font-bold text-[#111827] dark:text-[#F3F4F6] mt-0.5">
                        {AFRINEXIA_OFFICIAL_V23.founder}
                      </p>
                    </div>
                    <div className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3">
                      <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] font-semibold">
                        Marché pilote officiel
                      </p>
                      <p className="font-display text-sm font-bold text-[#111827] dark:text-[#F3F4F6] mt-0.5">
                        {AFRINEXIA_OFFICIAL_V23.pilotLocation}
                      </p>
                    </div>
                    <div className="bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 rounded-xl p-3">
                      <p className="text-[11px] text-[#92400E] dark:text-[#F4C430] font-semibold">
                        Devise de gouvernance
                      </p>
                      <p className="font-semibold text-[#92400E] dark:text-[#FDE68A] mt-0.5">
                        {AFRINEXIA_OFFICIAL_V23.governanceMotto}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {AFRINEXIA_OFFICIAL_V23.roadmap.map((item) => (
                      <div
                        key={item.step}
                        className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <p className="font-bold text-[#111827] dark:text-[#F3F4F6]">{item.step}</p>
                          <span className="px-2 py-0.5 rounded bg-white dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 text-[10px] font-bold text-[#1B4D3E] dark:text-[#34D399]">
                            {item.statusBadge}
                          </span>
                        </div>
                        <p className="text-[#4B5563] dark:text-[#9CA3AF] leading-relaxed">{item.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Vue publique transparente (lecture ou profil Administrateur standard avant PIN Fondateur) */}
          <section className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs transition-colors">
            <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0A0F12] flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                Déploiement progressif des 12 modules officiels
              </h3>
              <span className="text-[11px] font-semibold text-[#111827] dark:text-[#F3F4F6] inline-flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                <span>Charte AFRINEXIA V2.3</span>
              </span>
            </div>
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {ARTICLE_5_OFFICIAL_MODULES.map((mod) => {
                const current = statusOverrides[mod.id] ?? mod.defaultStatus;
                return (
                  <div
                    key={mod.id}
                    className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-mono-num text-[#4B5563] dark:text-[#9CA3AF] mr-2">
                        {String(mod.order).padStart(2, '0')}
                      </span>
                      <strong className="text-[#111827] dark:text-[#F3F4F6]">{mod.name}</strong>
                      <span className="text-[#4B5563] dark:text-[#9CA3AF] ml-2">— {mod.tagline}</span>
                    </div>

                    {isLegacyAdmin && isModuleActivationAuthorized ? (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <select
                          aria-label={`Statut du module ${mod.name}`}
                          value={current}
                          onChange={(e) =>
                            requestModuleStatusChange(
                              mod.id,
                              mod.name,
                              mod.order,
                              current,
                              e.target.value as ModuleStatus
                            )
                          }
                          className="px-3 py-1.5 bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]"
                        >
                          {MODULE_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        {canQuickActivateModule(current, isModuleActivationAuthorized) && (
                          <button
                            type="button"
                            onClick={() =>
                              requestModuleStatusChange(
                                mod.id,
                                mod.name,
                                mod.order,
                                current,
                                'disponible'
                              )
                            }
                            className="px-3 py-1.5 bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-lg text-xs font-bold cursor-pointer transition-colors"
                          >
                            Activer Disponible
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="font-semibold text-[#1B4D3E] dark:text-[#F4C430]">
                        {formatModuleStatusLabel(current)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs transition-colors">
            <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0A0F12] flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                Signalements &amp; Modération ({realReports.length})
              </h3>
              <span className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">News · Community · Call</span>
            </div>
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {realReports.map((rep) => (
                <div
                  key={rep.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                      {rep.module} · {rep.targetTitle}
                    </p>
                    <p className="text-[#4B5563] dark:text-[#9CA3AF] mt-0.5">
                      {rep.reason} · {rep.createdAt}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-semibold text-[#1B4D3E] dark:text-[#F4C430]">{rep.status}</span>
                    {isLegacyAdmin && rep.status === 'En attente' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onResolveReport(rep.id, 'Examiné')}
                          className="px-2.5 py-1.5 bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-lg font-semibold cursor-pointer transition-colors"
                        >
                          Valider examen
                        </button>
                        <button
                          type="button"
                          onClick={() => onResolveReport(rep.id, 'Classé')}
                          className="px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-[#182126] text-[#4B5563] dark:text-[#D1D5DB] border border-slate-200/80 dark:border-slate-800 rounded-lg font-semibold cursor-pointer"
                        >
                          Classer
                        </button>
                      </>
                    )}
                    {isLegacyAdmin && rep.status === 'Classé' && (
                      <button
                        type="button"
                        onClick={() => onResolveReport(rep.id, 'En attente')}
                        className="px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#92400E] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>Rouvrir / Reprendre</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {canAccessLinguisticGovernance
            ? renderLinguisticGovernancePanel()
            : renderRestrictedLinguisticGovernanceNotice()}

          {/* Vue publique/admin avant déverrouillage : uniquement statut des 12 modules, signalements et catégories d'utilisateurs */}

          <section className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs transition-colors">
            <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0A0F12]">
              <h3 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                Catégories d’utilisateurs &amp; Droits d’accès
              </h3>
            </div>
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {USER_CATEGORIES.map((cat) => {
                const cap = getCategoryCapabilities(cat);
                return (
                  <div
                    key={cat}
                    className="px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <strong className="text-[#111827] dark:text-[#F3F4F6]">{cat}</strong>
                      <p className="text-[#4B5563] dark:text-[#9CA3AF] mt-0.5">{cap.summary}</p>
                    </div>
                    <span className="text-[11px] font-medium text-[#1B4D3E] dark:text-[#F4C430] shrink-0">
                      {cap.canModerateEcosystem
                        ? 'Administration complète'
                        : cap.canPublishCatalog
                        ? 'Publication commerciale/réseau'
                        : 'Usage standard'}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {pendingModuleActivation && isModuleActivationAuthorized && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="module-activation-confirm-title"
          data-testid="module-activation-confirm-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPendingModuleActivation(null);
            }
          }}
        >
          <div
            data-modal-panel="true"
            className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-md max-h-[85vh] overflow-y-auto p-5 space-y-4 transition-colors"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#EBF7F0] dark:bg-[#142920] border border-slate-200/80 dark:border-slate-800 text-[#1B4D3E] dark:text-[#F4C430] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h4
                    id="module-activation-confirm-title"
                    className="font-display text-base font-extrabold text-[#1B4D3E] dark:text-[#F4C430]"
                  >
                    Confirmer l’activation « Disponible »
                  </h4>
                  <p className="text-[11px] font-semibold text-[#1B4D3E] dark:text-[#34D399]">
                    Module {String(pendingModuleActivation.modOrder).padStart(2, '0')} ·{' '}
                    {pendingModuleActivation.modName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingModuleActivation(null)}
                aria-label="Fermer la fenêtre de confirmation"
                className="p-1.5 rounded-lg text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#182126] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs text-[#111827] dark:text-[#F3F4F6]">
              <div className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 space-y-1">
                <p>
                  Statut actuel :{' '}
                  <strong className="text-[#B45309] dark:text-[#F4C430]">
                    {formatModuleStatusLabel(pendingModuleActivation.currentStatus)}
                  </strong>{' '}
                  → Nouveau statut :{' '}
                  <strong className="text-[#1B4D3E] dark:text-[#34D399]">Disponible</strong>
                </p>
                <p className="text-[#4B5563] dark:text-[#9CA3AF]">
                  Auteur enregistré dans l’audit :{' '}
                  <strong className="text-[#111827] dark:text-[#F3F4F6]">{resolvedAdminAuthor}</strong>
                </p>
              </div>
              <p className="text-[#374151] dark:text-[#D1D5DB] leading-relaxed">
                Cette action synchronisera immédiatement le badge « Disponible » sur l’accueil
                public et dans les filtres (Tous / Dispo / Test / Prép.), avec horodatage dans le
                journal d’audit.
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
              <button
                type="button"
                data-testid="cancel-module-activation-btn"
                onClick={() => setPendingModuleActivation(null)}
                className="px-4 py-2.5 min-h-[42px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#F1F5F9] dark:hover:bg-[#142920] text-[#374151] dark:text-[#D1D5DB] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs font-bold cursor-pointer transition-colors"
              >
                Annuler
              </button>
              <button
                type="button"
                data-testid="confirm-module-activation-btn"
                onClick={() =>
                  commitModuleStatusChange(
                    pendingModuleActivation.modId,
                    pendingModuleActivation.modName,
                    pendingModuleActivation.currentStatus,
                    pendingModuleActivation.nextStatus,
                    true
                  )
                }
                className="px-4 py-2.5 min-h-[42px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <CheckCircle2 className="w-4 h-4 text-[#F4C430]" aria-hidden="true" />
                <span>Confirmer l’activation</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
