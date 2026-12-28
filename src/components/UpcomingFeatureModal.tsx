import { Clock, X } from 'lucide-react';

interface UpcomingFeatureModalProps {
  open: boolean;
  step?: 3 | 4;
  featureTitle?: string;
  onClose: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

export function UpcomingFeatureModal({
  open,
  step = 3,
  featureTitle,
  onClose,
  secondaryActionLabel,
  onSecondaryAction,
}: UpcomingFeatureModalProps) {
  if (!open) return null;

  const message =
    step === 4
      ? 'Fonctionnalité en cours de déploiement (Étape 4). Bientôt disponible sur AFRINEXIA.'
      : 'Fonctionnalité en cours de déploiement (Étape 3). Bientôt disponible sur AFRINEXIA.';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upcoming-feature-title"
      data-testid="upcoming-feature-modal"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/50 rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FFFBEB] border border-[#F59E0B] text-[#B45309] flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="inline-block px-2 py-0.5 rounded bg-[#FFFBEB] border border-[#FCD34D] text-[#B45309] text-[10px] font-extrabold uppercase tracking-wide">
                {step === 4 ? 'Étape 4 · Vision' : 'Étape 3 · Prochainement'}
              </span>
              <h3
                id="upcoming-feature-title"
                className="font-display text-base font-extrabold text-[#111827] mt-1 break-normal hyphens-none"
              >
                {featureTitle || 'Déploiement progressif AFRINEXIA'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre d’information"
            className="p-1.5 rounded-lg text-[#4B5563] hover:text-[#111827] hover:bg-[#F1F5F9] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-xs sm:text-sm font-medium text-[#111827] bg-[#F8FAFC] border border-[#DCE6E0] rounded-xl p-3.5 leading-relaxed break-normal hyphens-none">
          {message}
        </p>

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:flex-1 px-4 py-2.5 min-h-[42px] bg-[#14532d] hover:bg-[#0f3d22] text-white text-xs sm:text-sm font-bold rounded-xl cursor-pointer transition-colors"
          >
            Compris
          </button>
          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="w-full sm:flex-1 px-4 py-2.5 min-h-[42px] bg-[#F8FAFC] hover:bg-[#EBF7F0] text-[#0B5D3B] border border-[#0B5D3B] text-xs sm:text-sm font-bold rounded-xl cursor-pointer transition-colors"
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
