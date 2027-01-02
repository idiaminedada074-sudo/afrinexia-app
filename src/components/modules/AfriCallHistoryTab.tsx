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
      className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs transition-colors"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200/80 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
          <h3
            id="afri-call-history-heading"
            className="font-display text-base font-bold text-[#1B4D3E] dark:text-[#F4C430]"
          >
            Historique des appels récents
          </h3>
          <span className="px-2 py-0.5 rounded-full bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#6EE7B7] text-[11px] font-bold">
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
                className="px-3 py-1.5 min-h-[36px] bg-white dark:bg-[#182126] hover:bg-[#FEF2F2] dark:hover:bg-[#2C1414] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Effacer l'historique</span>
              </button>
            ) : (
              <div
                role="alert"
                data-testid="clear-history-confirm-box"
                className="flex items-center gap-1.5 bg-[#FEF2F2] dark:bg-[#2C1414] border border-[#FECACA] dark:border-[#7F1D1D] rounded-lg p-1"
              >
                <button
                  type="button"
                  data-testid="confirm-clear-history-btn"
                  onClick={onConfirmClearHistory}
                  className="px-2.5 py-1 bg-[#B91C1C] text-white rounded-md text-[11px] font-bold cursor-pointer"
                >
                  Confirmer
                </button>
                <button
                  type="button"
                  data-testid="cancel-clear-history-btn"
                  onClick={() => onRequestClearHistory(false)}
                  className="px-2.5 py-1 bg-white dark:bg-[#182126] text-[#374151] dark:text-[#D1D5DB] border border-slate-200/80 dark:border-slate-800 rounded-md text-[11px] font-semibold cursor-pointer"
                >
                  Annuler
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {callHistory.length === 0 ? (
        <div className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-dashed border-slate-200/80 dark:border-slate-800 rounded-xl p-6 text-center space-y-1">
          <p className="text-sm font-bold text-[#111827] dark:text-[#F3F4F6]">Aucun appel enregistré</p>
          <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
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
              ? 'bg-[#FEF2F2] dark:bg-[#2C1414] text-[#B91C1C] dark:text-[#FCA5A5] border-[#FECACA] dark:border-[#7F1D1D]'
              : isIncoming
              ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#6EE7B7] border-[#A7DFC0] dark:border-[#1F4A37]'
              : 'bg-slate-100 dark:bg-[#182126] text-[#334155] dark:text-[#D1D5DB] border-slate-200/80 dark:border-slate-800';

            const canCallback =
              Boolean(item.remotePeerId) && item.remotePeerId !== 'AFRI-TEST-LOCAL';

            return (
              <div
                key={item.id}
                data-testid={`history-item-${item.id}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5"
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

                    <span className="font-bold text-sm text-[#111827] dark:text-[#F3F4F6] truncate">
                      {item.contactName}
                    </span>

                    <span className="px-2 py-0.5 rounded bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 text-[10px] font-extrabold text-[#4B5563] dark:text-[#9CA3AF]">
                      {item.callType}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                    <span>{item.timeLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num font-bold text-[#1B4D3E] dark:text-[#6EE7B7]">
                      Durée : {item.durationLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.mode}</span>
                  </div>

                  <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] inline-flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-[#1B4D3E] dark:text-[#6EE7B7] shrink-0" aria-hidden="true" />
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
                    className="px-3.5 py-2 min-h-[40px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-xs"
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
