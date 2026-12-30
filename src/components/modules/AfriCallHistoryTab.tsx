import {
  Clock,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { CallHistoryItem, CallSessionMode } from '../../utils/callHelpers';

interface AfriCallHistoryTabProps {
  callHistory: CallHistoryItem[];
  confirmClearHistory: boolean;
  onRequestClearHistory: (confirming: boolean) => void;
  onConfirmClearHistory: () => void;
  onCallbackPeer: (peerId: string, label: string, mode: CallSessionMode) => void;
}

export function AfriCallHistoryTab({
  callHistory,
  confirmClearHistory,
  onRequestClearHistory,
  onConfirmClearHistory,
  onCallbackPeer,
}: AfriCallHistoryTabProps) {
  return (
    <section
      aria-labelledby="afri-call-history-heading"
      data-testid="afri-call-history-panel"
      className="bg-white border border-[#DCE6E0] rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#E5EDE8] pb-3">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#14532d]" aria-hidden="true" />
          <h3
            id="afri-call-history-heading"
            className="font-display text-base font-bold text-[#111827]"
          >
            Historique des appels récents
          </h3>
          <span className="px-2 py-0.5 rounded-full bg-[#EBF7F0] text-[#14532d] text-[11px] font-bold">
            {callHistory.length}
          </span>
        </div>

        {callHistory.length > 0 && (
          <div className="flex items-center gap-2">
            {!confirmClearHistory ? (
              <button
                type="button"
                data-testid="clear-history-btn"
                onClick={() => onRequestClearHistory(true)}
                className="px-3 py-1.5 min-h-[36px] bg-white hover:bg-red-50 text-red-700 border border-red-200 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Nettoyer l'historique</span>
              </button>
            ) : (
              <div
                role="alert"
                data-testid="clear-history-confirm-box"
                className="flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-lg p-1"
              >
                <button
                  type="button"
                  data-testid="confirm-clear-history-btn"
                  onClick={onConfirmClearHistory}
                  className="px-2.5 py-1 bg-red-700 text-white rounded-md text-[11px] font-bold cursor-pointer"
                >
                  Confirmer
                </button>
                <button
                  type="button"
                  data-testid="cancel-clear-history-btn"
                  onClick={() => onRequestClearHistory(false)}
                  className="px-2.5 py-1 bg-white text-[#374151] border border-gray-300 rounded-md text-[11px] font-semibold cursor-pointer"
                >
                  Annuler
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {callHistory.length === 0 ? (
        <div className="bg-[#F8FAFC] border border-dashed border-[#CBD5E1] rounded-xl p-6 text-center space-y-1">
          <p className="text-sm font-bold text-[#111827]">Aucun appel enregistré</p>
          <p className="text-xs text-[#4B5563]">
            Vos appels émis, reçus et manqués apparaîtront ici avec leur durée exacte.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {callHistory.map((item) => {
            const direction = item.direction || 'outgoing';
            const isMissed = direction === 'missed';
            const isIncoming = direction === 'incoming';
            const directionLabel = isMissed ? 'Manqué' : isIncoming ? 'Reçu' : 'Émis';
            const directionBadgeClass = isMissed
              ? 'bg-red-50 text-red-700 border-red-200'
              : isIncoming
              ? 'bg-[#EBF7F0] text-[#14532d] border-[#0B5D3B]/30'
              : 'bg-slate-100 text-[#334155] border-slate-200';

            const canCallback =
              Boolean(item.remotePeerId) && item.remotePeerId !== 'AFRI-TEST-LOCAL';

            return (
              <div
                key={item.id}
                data-testid={`history-item-${item.id}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F8FAFC] border border-[#DCE6E0] rounded-xl p-3.5"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold ${directionBadgeClass}`}
                    >
                      {isMissed ? (
                        <PhoneMissed className="w-3 h-3" aria-hidden="true" />
                      ) : isIncoming ? (
                        <PhoneIncoming className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <PhoneOutgoing className="w-3 h-3" aria-hidden="true" />
                      )}
                      <span>{directionLabel}</span>
                    </span>

                    <span className="font-bold text-sm text-[#111827] truncate">
                      {item.contactName}
                    </span>

                    <span className="px-2 py-0.5 rounded bg-white border border-[#DCE6E0] text-[10px] font-extrabold text-[#4B5563]">
                      {item.callType}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4B5563]">
                    <span>{item.timeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num font-bold text-[#14532d]">
                      Durée : {item.durationLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.mode}</span>
                  </div>

                  <p className="text-[11px] text-[#4B5563] inline-flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-[#14532d] shrink-0" aria-hidden="true" />
                    <span>{item.securityNote}</span>
                  </p>
                </div>

                {canCallback && item.remotePeerId && (
                  <button
                    type="button"
                    data-testid={`history-callback-btn-${item.id}`}
                    onClick={() =>
                      onCallbackPeer(item.remotePeerId!, item.contactName, item.mode)
                    }
                    className="px-3.5 py-2 min-h-[40px] bg-[#14532d] hover:bg-[#0f3d22] text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
                  >
                    <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Rappeler</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
