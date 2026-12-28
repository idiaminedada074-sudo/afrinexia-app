import { useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';

interface ChatMessage {
  id: string;
  text: string;
  timeLabel: string;
}

interface AfriCallChatPanelProps {
  recipientLabel?: string;
}

export function AfriCallChatPanel({ recipientLabel = 'Canal général / AFRI CALL' }: AfriCallChatPanelProps) {
  const [draftMessage, setDraftMessage] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);

  const handleSendMessage = () => {
    const trimmed = draftMessage.trim();
    if (!trimmed) {
      setPreviewNotice('Veuillez saisir un message avant d’envoyer.');
      return;
    }
    const timeLabel = new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Africa/Brazzaville',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date());

    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      text: trimmed,
      timeLabel,
    };

    setMessages((prev) => [...prev, newMsg]);
    setDraftMessage('');
    setPreviewNotice(`Message envoyé à ${recipientLabel}.`);
  };

  return (
    <section
      aria-labelledby="afri-call-chat-heading"
      data-testid="afri-call-chat-panel"
      className="bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl p-4 space-y-3 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#14532d] shrink-0" aria-hidden="true" />
          <h3
            id="afri-call-chat-heading"
            className="font-display text-base font-bold text-[#111827]"
          >
            Messagerie instantanée
          </h3>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-2.5 py-0.5 rounded-md bg-[#FEF3C7] border border-[#F59E0B]/40 text-[#92400E] text-[11px] font-bold">
            Interface en préparation · Étape 1
          </span>
          <span
            className="px-2.5 py-0.5 rounded-md bg-[#EBF7F0] border border-[#0B5D3B]/30 text-[#14532d] text-[11px] font-bold truncate max-w-[240px]"
            title={`Destinataire : ${recipientLabel}`}
          >
            Destinataire : {recipientLabel}
          </span>
        </div>
      </div>

      <p className="text-xs text-[#4B5563]">
        Échangez des messages texte instantanés avec {recipientLabel}. Les bulles de messages envoyés s'affichent ci-dessous.
      </p>

      {/* Zone d'affichage des messages / bulles de messages envoyés juste au-dessus du champ de saisie */}
      <div
        data-testid="afri-call-chat-messages"
        aria-label="Zone d’affichage des messages"
        className="bg-[#F8FAFC] border border-[#DCE6E0] rounded-xl p-3 min-h-[120px] max-h-60 overflow-y-auto space-y-2.5 flex flex-col justify-end"
      >
        {messages.length === 0 ? (
          <div className="text-center py-5">
            <p className="text-xs text-[#4B5563] max-w-md mx-auto leading-relaxed">
              Aucun message envoyé pour le moment. Saisissez votre texte ci-dessous pour l'envoyer.
            </p>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              data-testid={`chat-bubble-${m.id}`}
              className="flex flex-col items-end self-end max-w-[85%] bg-[#14532d] text-white rounded-2xl rounded-tr-none px-3.5 py-2.5 shadow-sm space-y-0.5"
            >
              <p className="text-xs break-words leading-relaxed">{m.text}</p>
              <span className="text-[10px] text-emerald-200 font-mono-num self-end">
                {m.timeLabel} · Envoyé
              </span>
            </div>
          ))
        )}
      </div>

      {/* Champ de saisie adapté Android + bouton Envoyer */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <label htmlFor="afri-call-chat-input" className="sr-only">
          Message écrit AFRI CALL
        </label>
        <input
          id="afri-call-chat-input"
          data-testid="afri-call-chat-input"
          type="text"
          value={draftMessage}
          onChange={(e) => {
            setDraftMessage(e.target.value);
            if (previewNotice) setPreviewNotice(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleSendMessage();
            }
          }}
          placeholder="Écrire un message..."
          autoComplete="off"
          enterKeyHint="send"
          maxLength={2000}
          className="flex-1 w-full px-3.5 py-2.5 min-h-[48px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-base sm:text-sm text-[#111827] placeholder:text-[#6B7280]"
        />

        <button
          type="button"
          data-testid="afri-call-chat-send-btn"
          onClick={handleSendMessage}
          className="px-5 py-2.5 min-h-[48px] bg-[#14532d] hover:bg-[#0f3d22] text-white border border-[#14532d] text-sm sm:text-xs font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 transition-colors shadow-sm"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          <span>Envoyer</span>
        </button>
      </div>

      {previewNotice && (
        <p
          role="status"
          data-testid="afri-call-chat-notice"
          className="text-[11px] font-semibold text-[#14532d] bg-[#EBF7F0] border border-[#0B5D3B]/30 rounded-lg px-3 py-2"
        >
          {previewNotice}
        </p>
      )}
    </section>
  );
}
