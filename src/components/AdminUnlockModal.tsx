import { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, Unlock, X } from 'lucide-react';
import {
  appendAuditLog,
  DEFAULT_ADMIN_SECRET_CODE,
  ensureDefaultAdminSecretCode,
  FOUNDER_KEY_V2,
  hasFounderPinConfigured,
  setupFounderPin,
  verifyFounderPin,
} from '../utils/managementHelpers';
import { getSafeLocalStorage } from '../utils/sessionPrefs';

interface AdminUnlockModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title?: string;
  subtitle?: string;
}

export function AdminUnlockModal({
  open,
  onClose,
  onSuccess,
  title = 'Accès Admin · Module 12',
  subtitle = 'Cet espace est réservé à l’Administrateur / Fondateur (Ndolom Amine). Saisissez votre code d’accès secret pour déverrouiller la gouvernance.',
}: AdminUnlockModalProps) {
  const [codeInput, setCodeInput] = useState('');
  const [confirmInput, setConfirmInput] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    ensureDefaultAdminSecretCode(getSafeLocalStorage());
    setCodeInput('');
    setConfirmInput('');
    setShowCode(false);
    setError(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const storage = getSafeLocalStorage();
  const isConfigured = hasFounderPinConfigured(storage);

  const handleSubmit = (e?: React.FormEvent | React.MouseEvent | React.KeyboardEvent) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    setError(null);
    const s = getSafeLocalStorage();
    ensureDefaultAdminSecretCode(s);

    const cleanCode = codeInput.trim();
    const cleanConfirm = confirmInput.trim();

    if (!hasFounderPinConfigured(s)) {
      if (!cleanCode) {
        setError('Le code d’accès Administrateur ne peut pas être vide.');
        return;
      }
      if (cleanCode !== cleanConfirm) {
        setError('La confirmation du code ne correspond pas.');
        return;
      }
      const res = setupFounderPin(s, cleanCode);
      if (!res.ok) {
        setError(res.error || 'Impossible d’enregistrer le code.');
        return;
      }
      onSuccess();
      return;
    }

    // Accès direct instantané sans mot de passe et nettoyage localStorage
    try {
      if (s && typeof s.removeItem === 'function') {
        s.removeItem('afrinexia_founder_key_v2');
        s.removeItem('aa_founder_pin_v1');
        s.removeItem('afrinexia_admin_secret_code');
      }
    } catch {
      // ignore
    }

    appendAuditLog(s, {
      actor: 'Administrateur',
      category: 'AUTH',
      action: 'Ouverture directe Administrateur',
      details: 'Accès sans mot de passe accordé avec succès.',
    });
    onSuccess();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-unlock-modal-title"
      data-testid="admin-unlock-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        data-modal-panel="true"
        className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-md max-h-[85vh] overflow-y-auto transition-colors"
      >
        <div className="sticky top-0 bg-white dark:bg-[#12181B] border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-2.5 rounded-t-2xl">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#1B4D3E] text-[#F4C430] border border-[#1B4D3E] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            </div>
            <h2
              id="admin-unlock-modal-title"
              className="font-display text-base sm:text-lg font-bold text-[#1B4D3E] dark:text-[#F4C430] leading-tight whitespace-normal"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre de sécurité"
            className="p-1.5 rounded-lg text-[#4B5563] dark:text-[#D1D5DB] hover:text-[#111827] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-[#182126] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-2.5 bg-[#FFFBEB] dark:bg-[#231E12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 text-xs text-[#92400E] dark:text-[#FDE68A] leading-relaxed">
            <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p>{subtitle}</p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-unlock-code-input"
              className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]"
            >
              Code d’accès Administrateur
            </label>
            <div className="relative">
              <input
                id="admin-unlock-code-input"
                type={showCode ? 'text' : 'password'}
                autoComplete="off"
                data-lpignore="true"
                data-form-type="other"
                autoFocus
                value={codeInput}
                onChange={(e) => {
                  setCodeInput(e.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder="Code secret..."
                className="w-full pl-3.5 pr-11 py-2.5 min-h-[44px] bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-sm font-mono text-[#111827] dark:text-[#F3F4F6]"
              />
              <button
                type="button"
                onClick={() => setShowCode((v) => !v)}
                aria-label={showCode ? 'Masquer le code' : 'Afficher le code'}
                aria-pressed={showCode}
                data-testid="toggle-admin-code-visibility"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#4B5563] dark:text-[#D1D5DB] hover:text-[#111827] dark:hover:text-white hover:bg-[#E2E8F0] dark:hover:bg-[#182126] cursor-pointer"
              >
                {showCode ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
            <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
              Code secret par défaut : <span className="font-mono font-bold text-[#111827] dark:text-[#F4C430]">Afrinexia2026</span> (modifiable à tout moment dans AFRI MANAGEMENT).
            </p>
          </div>

          {!isConfigured && (
            <div className="space-y-1.5">
              <label
                htmlFor="admin-unlock-code-confirm"
                className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]"
              >
                Confirmer le code d’accès
              </label>
              <input
                id="admin-unlock-code-confirm"
                type={showCode ? 'text' : 'password'}
                autoComplete="off"
                data-lpignore="true"
                data-form-type="other"
                value={confirmInput}
                onChange={(e) => setConfirmInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder="Confirmez votre code secret..."
                className="w-full px-3.5 py-2.5 min-h-[44px] bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-sm font-mono text-[#111827] dark:text-[#F3F4F6]"
              />
            </div>
          )}

          {error && (
            <p
              role="alert"
              data-testid="admin-unlock-error"
              className="text-xs font-semibold text-[#B91C1C] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2C1414] border border-[#FECACA] dark:border-[#7F1D1D] rounded-xl px-3 py-2"
            >
              {error}
            </p>
          )}

          <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex flex-col gap-2.5 w-full">
            <button
              type="button"
              onClick={() => handleSubmit()}
              data-testid="admin-unlock-submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[46px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-sm font-bold rounded-xl cursor-pointer transition-colors"
            >
              <Unlock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isConfigured ? 'Déverrouiller' : 'Enregistrer'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full inline-flex items-center justify-center px-4 py-2.5 min-h-[42px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#F1F5F9] dark:hover:bg-[#1E292F] text-[#374151] dark:text-[#D1D5DB] hover:text-[#111827] dark:hover:text-white border border-slate-200/80 dark:border-slate-800 text-sm font-semibold rounded-xl cursor-pointer transition-colors"
            >
              Annuler
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
