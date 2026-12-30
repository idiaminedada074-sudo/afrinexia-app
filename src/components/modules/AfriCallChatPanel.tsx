/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Search, Users, ShieldCheck, Check } from 'lucide-react';
import type { OnlineCallPeer } from '../../utils/callWebrtc';
import type { CallContact } from '../../data/seedData';

interface ChatMessageItem {
  id: string | number;
  senderId: string;
  senderName: string;
  recipientId: string;
  text: string;
  timeLabel: string;
}

interface AfriCallChatPanelProps {
  myPeerId: string;
  myName: string;
  onlinePeers: OnlineCallPeer[];
  contacts: CallContact[];
  wsRef: React.MutableRefObject<WebSocket | null>;
}

export function AfriCallChatPanel({
  myPeerId,
  myName,
  onlinePeers,
  contacts,
  wsRef,
}: AfriCallChatPanelProps) {
  const [recipientId, setRecipientId] = useState<string>('general');
  const [recipientSearch, setRecipientSearch] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [draftMessage, setDraftMessage] = useState<string>('');
  const [notice, setNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Liste combinée des destinataires possibles (Canal général + Contacts + Pairs en ligne)
  const availableRecipients = [
    { id: 'general', name: 'Canal général (Tous les utilisateurs)', type: 'channel', online: true },
    ...contacts.map((c) => {
      const cleanName =
        c.name && c.name.trim().toLowerCase() !== 'visiteur afrinexia'
          ? c.name
          : c.afriCallId || c.id;
      return {
        id: c.afriCallId || c.id,
        name: `${cleanName} (${c.afriCallId || c.id})`,
        type: 'contact',
        online: onlinePeers.some((p) => p.peerId === c.afriCallId),
      };
    }),
    ...onlinePeers
      .filter((p) => p.peerId !== myPeerId && !contacts.some((c) => c.afriCallId === p.peerId))
      .map((p) => {
        const cleanName =
          p.displayName && p.displayName.trim().toLowerCase() !== 'visiteur afrinexia'
            ? p.displayName
            : p.peerId;
        return {
          id: p.peerId,
          name: `${cleanName} [${p.peerId}] (${p.city})`,
          type: 'peer',
          online: true,
        };
      }),
  ];

  const filteredRecipients = availableRecipients.filter((r) =>
    r.name.toLowerCase().includes(recipientSearch.toLowerCase()) ||
    r.id.toLowerCase().includes(recipientSearch.toLowerCase())
  );

  const currentRecipientLabel =
    availableRecipients.find((r) => r.id === recipientId)?.name || recipientId;

  // Charger l'historique des messages depuis PostgreSQL / API
  const fetchMessages = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/call/messages?recipientId=${encodeURIComponent(recipientId)}`);
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          messages?: Array<{
            id: string | number;
            senderId: string;
            senderName: string;
            recipientId: string;
            text: string;
            createdAt: string;
          }>;
        };
        if (data.ok && Array.isArray(data.messages)) {
          const formatted = data.messages.map((m) => {
            let timeLabel = 'Aujourd’hui';
            try {
              timeLabel = new Intl.DateTimeFormat('fr-FR', {
                timeZone: 'Africa/Brazzaville',
                hour: '2-digit',
                minute: '2-digit',
              }).format(new Date(m.createdAt));
            } catch {
              // fallback
            }
            return {
              id: m.id,
              senderId: m.senderId,
              senderName: m.senderName,
              recipientId: m.recipientId,
              text: m.text,
              timeLabel,
            };
          });
          setMessages(formatted);
        }
      }
    } catch {
      // Repli local
    } finally {
      setIsLoading(false);
    }
  }, [recipientId]);

  useEffect(() => {
    void fetchMessages();
  }, [fetchMessages]);

  // Écouter les messages WebSocket entrants en temps réel
  useEffect(() => {
    const ws = wsRef.current;
    if (!ws) return;

    const handleMessageEvent = (event: MessageEvent) => {
      try {
        const parsed = JSON.parse(String(event.data)) as Record<string, unknown>;
        if (parsed.type === 'chat:message') {
          const senderId = String(parsed.senderId || '');
          const senderName = String(parsed.senderName || 'Utilisateur');
          const recId = String(parsed.recipientId || 'general');
          const text = String(parsed.text || '');
          const createdAt = String(parsed.createdAt || new Date().toISOString());

          // Filtrer selon la conversation active (général ou direct)
          if (
            recipientId === 'general'
              ? recId === 'general'
              : recId === recipientId || senderId === recipientId || senderId === myPeerId
          ) {
            let timeLabel = 'À l’instant';
            try {
              timeLabel = new Intl.DateTimeFormat('fr-FR', {
                timeZone: 'Africa/Brazzaville',
                hour: '2-digit',
                minute: '2-digit',
              }).format(new Date(createdAt));
            } catch {
              // fallback
            }

            const newMsg: ChatMessageItem = {
              id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              senderId,
              senderName,
              recipientId: recId,
              text,
              timeLabel,
            };

            setMessages((prev) => {
              if (prev.some((m) => m.text === text && m.senderId === senderId && Math.abs(Date.now() - new Date(createdAt).getTime()) < 5000)) {
                return prev;
              }
              return [...prev, newMsg];
            });
          }
        }
      } catch {
        // ignore
      }
    };

    ws.addEventListener('message', handleMessageEvent);
    return () => {
      ws.removeEventListener('message', handleMessageEvent);
    };
  }, [recipientId, myPeerId, wsRef]);

  // Scroll automatique vers le bas lors de nouveaux messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSendMessage = async () => {
    const trimmed = draftMessage.trim();
    if (!trimmed) {
      setNotice('Veuillez saisir un message avant d’envoyer.');
      return;
    }

    const resolvedSenderName =
      myName && myName.trim().toLowerCase() !== 'visiteur afrinexia'
        ? myName.trim()
        : myPeerId || 'Utilisateur';

    const payload = {
      senderId: myPeerId || 'AFRI-USER',
      senderName: resolvedSenderName,
      recipientId,
      text: trimmed,
    };

    // Envoyer via WebSocket temps réel si connecté
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(
          JSON.stringify({
            type: 'chat:message',
            ...payload,
          })
        );
      } catch {
        // Ignorer si échec WS, la requête HTTP prendra le relais
      }
    }

    // Persister via API PostgreSQL
    try {
      await fetch('/api/call/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      // Stockage local / mémoire actif
    }

    setDraftMessage('');
    setNotice(null);
  };

  return (
    <section
      aria-labelledby="afri-call-chat-heading"
      data-testid="afri-call-chat-panel"
      className="bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl p-4 space-y-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-[#14532d] shrink-0" aria-hidden="true" />
          <h3
            id="afri-call-chat-heading"
            className="font-display text-base font-bold text-[#111827]"
          >
            Messagerie instantanée AFRI CALL
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EBF7F0] border border-[#0B5D3B]/30 text-[#14532d] text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sécurisé · Base PostgreSQL</span>
          </span>
        </div>
      </div>

      {/* Sélection et recherche du destinataire */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F8FAFC] p-3 rounded-xl border border-[#DCE6E0]">
        <div>
          <label htmlFor="recipient-select" className="block text-xs font-bold text-[#14532d] mb-1">
            Destinataire ou Canal
          </label>
          <select
            id="recipient-select"
            data-testid="recipient-select"
            value={recipientId}
            onChange={(e) => setRecipientId(e.target.value)}
            className="w-full px-3 py-2 text-xs font-semibold bg-white border border-[#0B5D3B]/30 rounded-lg text-[#111827] focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            {availableRecipients.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} {r.online ? '🟢' : '⚪'}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="recipient-search" className="block text-xs font-bold text-[#14532d] mb-1">
            Filtrer les contacts / ID
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#4B5563] absolute left-2.5 top-2.5" aria-hidden="true" />
            <input
              id="recipient-search"
              type="text"
              value={recipientSearch}
              onChange={(e) => setRecipientSearch(e.target.value)}
              placeholder="Nom ou AFRI-XXXXXX..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-[#0B5D3B]/30 rounded-lg text-[#111827] focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
        </div>
      </div>

      {/* Zone d'affichage des messages en temps réel */}
      <div
        data-testid="afri-call-chat-messages"
        aria-label="Zone d’affichage des messages"
        className="bg-[#F8FAFC] border border-[#DCE6E0] rounded-xl p-3 min-h-[220px] max-h-80 overflow-y-auto space-y-3 flex flex-col"
      >
        {isLoading && messages.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-xs text-[#4B5563]">Chargement des messages...</p>
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-10 my-auto">
            <Users className="w-8 h-8 text-[#14532d]/40 mx-auto mb-2" aria-hidden="true" />
            <p className="text-xs font-semibold text-[#111827]">Aucun message dans cette conversation</p>
            <p className="text-[11px] text-[#4B5563] max-w-sm mx-auto mt-1">
              Envoyez un message texte pour lancer la discussion instantanée avec {currentRecipientLabel}.
            </p>
          </div>
        ) : (
          messages.map((m) => {
            const isMe = m.senderId === myPeerId || m.senderName === myName;
            const matchContact = contacts.find(
              (c) => c.afriCallId === m.senderId || c.id === m.senderId
            );
            const matchPeer = onlinePeers.find((p) => p.peerId === m.senderId);
            const resolvedSenderName = isMe
              ? (myName && myName.trim().toLowerCase() !== 'visiteur afrinexia' ? myName : 'Moi')
              : (m.senderName && m.senderName.trim().toLowerCase() !== 'visiteur afrinexia')
              ? m.senderName
              : matchContact?.name && matchContact.name.trim().toLowerCase() !== 'visiteur afrinexia'
              ? matchContact.name
              : matchPeer?.displayName && matchPeer.displayName.trim().toLowerCase() !== 'visiteur afrinexia'
              ? matchPeer.displayName
              : m.senderId || 'Utilisateur';

            return (
              <div
                key={m.id}
                data-testid={`chat-bubble-${m.id}`}
                className={`flex flex-col max-w-[80%] ${
                  isMe ? 'self-end items-end' : 'self-start items-start'
                }`}
              >
                {!isMe && (
                  <span className="text-[10px] font-bold text-[#14532d] mb-0.5 px-1">
                    {resolvedSenderName} ({m.senderId})
                  </span>
                )}
                <div
                  className={`px-3.5 py-2.5 rounded-2xl shadow-sm space-y-1 ${
                    isMe
                      ? 'bg-[#14532d] text-white rounded-tr-none'
                      : 'bg-white border border-[#DCE6E0] text-[#111827] rounded-tl-none'
                  }`}
                >
                  <p className="text-xs break-words leading-relaxed">{m.text}</p>
                  <div
                    className={`flex items-center gap-1.5 text-[10px] font-mono-num ${
                      isMe ? 'text-emerald-200 justify-end' : 'text-[#4B5563] justify-start'
                    }`}
                  >
                    <span>{m.timeLabel}</span>
                    {isMe && <Check className="w-3 h-3 text-amber-300" aria-hidden="true" />}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Champ de saisie et bouton d'envoi */}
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
            if (notice) setNotice(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void handleSendMessage();
            }
          }}
          placeholder="Écrire un message..."
          autoComplete="off"
          enterKeyHint="send"
          maxLength={2000}
          className="flex-1 w-full px-3.5 py-3 min-h-[48px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-base sm:text-sm text-[#111827] placeholder:text-[#6B7280]"
        />

        <button
          type="button"
          data-testid="afri-call-chat-send-btn"
          onClick={() => void handleSendMessage()}
          className="px-5 py-3 min-h-[48px] bg-[#14532d] hover:bg-[#0f3d22] text-white border border-[#14532d] text-sm sm:text-xs font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 transition-colors shadow-sm"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          <span>Envoyer</span>
        </button>
      </div>

      {notice && (
        <p
          role="status"
          data-testid="afri-call-chat-notice"
          className="text-[11px] font-semibold text-[#14532d] bg-[#EBF7F0] border border-[#0B5D3B]/30 rounded-lg px-3 py-2"
        >
          {notice}
        </p>
      )}
    </section>
  );
}
