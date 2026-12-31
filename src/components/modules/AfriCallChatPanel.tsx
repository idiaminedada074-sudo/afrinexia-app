/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquare, Send, Search, Users, ShieldCheck, Check, Trash2 } from 'lucide-react';
import type { OnlineCallPeer } from '../../utils/callWebrtc';
import type { CallContact } from '../../data/seedData';
import { isGenericVisitorName } from '../../utils/callHelpers';
import { getAdminSessionToken } from '../../utils/adminSession';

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
  isAdminAuthenticated?: boolean;
}

export function AfriCallChatPanel({
  myPeerId,
  myName,
  onlinePeers,
  contacts,
  wsRef,
  isAdminAuthenticated = false,
}: AfriCallChatPanelProps) {
  const [recipientId, setRecipientId] = useState<string>('general');
  const [recipientSearch, setRecipientSearch] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [draftMessage, setDraftMessage] = useState<string>('');
  const [notice, setNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [confirmClearChat, setConfirmClearChat] = useState<boolean>(false);
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const activeWsRef = useRef<WebSocket | null>(null);
  const wsHandlerRef = useRef<((event: MessageEvent) => void) | null>(null);

  // Liste combinée des destinataires possibles (Canal général + Contacts + Pairs en ligne), sans comptes incomplets "Visiteur AFRINEXIA"
  const availableRecipients = useMemo(() => {
    return [
      {
        id: 'general',
        name: 'Canal général (Tous les utilisateurs)',
        searchText: 'canal general tous utilisateurs',
        type: 'channel',
        online: true,
      },
      ...contacts
        .filter((c) => !isGenericVisitorName(c.name))
        .map((c) => {
          const rid = c.afriCallId || c.id;
          return {
            id: rid,
            name: `${c.name} (${rid})`,
            searchText: `${c.name} ${rid}`.toLowerCase(),
            type: 'contact',
            online: onlinePeers.some((p) => p.peerId === c.afriCallId),
          };
        }),
      ...onlinePeers
        .filter(
          (p) =>
            p.peerId !== myPeerId &&
            !isGenericVisitorName(p.displayName) &&
            !contacts.some((c) => c.afriCallId === p.peerId)
        )
        .map((p) => ({
          id: p.peerId,
          name: `${p.displayName} [${p.peerId}] (${p.city})`,
          searchText: `${p.displayName} ${p.peerId} ${p.city || ''}`.toLowerCase(),
          type: 'peer',
          online: true,
        })),
    ];
  }, [contacts, onlinePeers, myPeerId]);

  const filteredRecipients = useMemo(() => {
    const q = recipientSearch.trim().toLowerCase();
    if (!q) return availableRecipients;
    return availableRecipients.filter(
      (r) => r.searchText.includes(q) || r.id.toLowerCase().includes(q)
    );
  }, [availableRecipients, recipientSearch]);

  const effectiveRecipientId =
    filteredRecipients.some((r) => r.id === recipientId)
      ? recipientId
      : filteredRecipients[0]?.id || '';

  useEffect(() => {
    if (effectiveRecipientId && effectiveRecipientId !== recipientId) {
      setRecipientId(effectiveRecipientId);
      setConfirmClearChat(false);
    }
  }, [effectiveRecipientId, recipientId]);

  const currentRecipientLabel =
    availableRecipients.find((r) => r.id === (effectiveRecipientId || recipientId))?.name ||
    recipientId;

  const canClearCurrentChat =
    Boolean(effectiveRecipientId) &&
    (effectiveRecipientId !== 'general' || isAdminAuthenticated);

  // Charger l'historique des messages depuis PostgreSQL / API
  const fetchMessages = useCallback(async () => {
    const activeTarget = effectiveRecipientId || recipientId;
    if (!activeTarget) return;
    setIsLoading(true);
    try {
      const qs = new URLSearchParams({ recipientId: activeTarget });
      if (myPeerId) qs.set('userId', myPeerId);
      const res = await fetch(`/api/call/messages?${qs.toString()}`);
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
  }, [effectiveRecipientId, recipientId, myPeerId]);

  useEffect(() => {
    void fetchMessages();
  }, [fetchMessages]);

  // Écouter les messages WebSocket entrants et suppressions/effacements en temps réel
  // Garde le listener synchronisé même si le WebSocket se connecte ou se reconnecte après le montage
  wsHandlerRef.current = (event: MessageEvent) => {
    try {
      const parsed = JSON.parse(String(event.data)) as Record<string, unknown>;
      const activeTarget = effectiveRecipientId || recipientId;

      if (parsed.type === 'chat:message') {
        const senderId = String(parsed.senderId || '');
        const senderName = String(parsed.senderName || 'Utilisateur');
        const recId = String(parsed.recipientId || 'general');
        const text = String(parsed.text || '');
        const createdAt = String(parsed.createdAt || new Date().toISOString());
        const incomingId =
          typeof parsed.id === 'number' || (typeof parsed.id === 'string' && parsed.id.trim())
            ? (parsed.id as string | number)
            : `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

        if (
          activeTarget === 'general'
            ? recId === 'general'
            : (recId === activeTarget && senderId === myPeerId) ||
              (senderId === activeTarget && recId === myPeerId)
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
            id: incomingId,
            senderId,
            senderName,
            recipientId: recId,
            text,
            timeLabel,
          };

          setMessages((prev) => {
            if (
              prev.some(
                (m) =>
                  String(m.id) === String(incomingId) ||
                  (m.text === text && m.senderId === senderId && Math.abs(Date.now() - new Date(createdAt).getTime()) < 5000)
              )
            ) {
              return prev;
            }
            return [...prev, newMsg];
          });
        }
        return;
      }

      if (parsed.type === 'chat:delete') {
        const deletedId = String(parsed.messageId ?? '');
        if (deletedId) {
          setMessages((prev) => prev.filter((m) => String(m.id) !== deletedId));
        }
        return;
      }

      if (parsed.type === 'chat:clear') {
        const clearedRecipient = String(parsed.recipientId || '');
        const clearedBy = String(parsed.clearedBy || '');
        const matchesActive =
          clearedRecipient === 'general'
            ? activeTarget === 'general'
            : (clearedRecipient === activeTarget && clearedBy === myPeerId) ||
              (clearedBy === activeTarget && clearedRecipient === myPeerId);
        if (matchesActive) {
          setMessages([]);
          setNotice(
            clearedRecipient === 'general'
              ? 'Le Canal général a été vidé par l’administration.'
              : 'La discussion a été effacée.'
          );
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const listener = (event: MessageEvent) => {
      wsHandlerRef.current?.(event);
    };

    const syncAttachment = () => {
      const current = wsRef.current;
      if (current === activeWsRef.current) return;
      if (activeWsRef.current) {
        activeWsRef.current.removeEventListener('message', listener);
      }
      activeWsRef.current = current;
      if (current) {
        current.addEventListener('message', listener);
      }
    };

    syncAttachment();
    const timer = window.setInterval(syncAttachment, 1000);
    return () => {
      window.clearInterval(timer);
      if (activeWsRef.current) {
        activeWsRef.current.removeEventListener('message', listener);
        activeWsRef.current = null;
      }
    };
  }, [wsRef]);

  // Scroll automatique vers le bas lors de nouveaux messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const buildAuthHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (myPeerId) headers['x-afri-user-id'] = myPeerId;
    const token = getAdminSessionToken();
    if (token) headers['x-admin-token'] = token;
    return headers;
  };

  const handleSendMessage = async () => {
    const trimmed = draftMessage.trim();
    if (!trimmed) {
      setNotice('Veuillez saisir un message avant d’envoyer.');
      return;
    }

    if (!effectiveRecipientId) {
      setNotice('Aucun destinataire sélectionné : ajustez votre recherche.');
      return;
    }

    const resolvedSenderName =
      myName && myName.trim().toLowerCase() !== 'visiteur afrinexia'
        ? myName.trim()
        : myPeerId || 'Utilisateur';

    const payload = {
      senderId: myPeerId || 'AFRI-USER',
      senderName: resolvedSenderName,
      recipientId: effectiveRecipientId,
      text: trimmed,
    };

    let persistedId: number | string = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    let persistedCreatedAt = new Date().toISOString();

    // Persister via API PostgreSQL pour obtenir l'ID exact
    try {
      const res = await fetch('/api/call/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          message?: { id?: number | string; createdAt?: string };
        };
        if (data.ok && data.message?.id !== undefined) {
          persistedId = data.message.id;
        }
        if (data.message?.createdAt) {
          persistedCreatedAt = data.message.createdAt;
        }
      }
    } catch {
      // Stockage local / mémoire actif
    }

    let timeLabel = 'À l’instant';
    try {
      timeLabel = new Intl.DateTimeFormat('fr-FR', {
        timeZone: 'Africa/Brazzaville',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(persistedCreatedAt));
    } catch {
      // fallback
    }

    setMessages((prev) => {
      if (prev.some((m) => String(m.id) === String(persistedId))) return prev;
      return [
        ...prev,
        {
          id: persistedId,
          senderId: payload.senderId,
          senderName: payload.senderName,
          recipientId: payload.recipientId,
          text: payload.text,
          timeLabel,
        },
      ];
    });

    // Diffuser via WebSocket temps réel avec l'ID persistant
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(
          JSON.stringify({
            type: 'chat:message',
            id: persistedId,
            ...payload,
          })
        );
      } catch {
        // Ignorer si échec WS
      }
    }

    setDraftMessage('');
    setNotice(null);
  };

  const handleDeleteMessage = async (msgId: string | number) => {
    const idStr = String(msgId);
    if (deletingMsgId === idStr) return;

    // Retrait optimiste immédiat (sans boîte de dialogue navigateur bloquée sur mobile)
    const previousMessages = messages;
    setMessages((prev) => prev.filter((m) => String(m.id) !== idStr));

    // Si ID purement temporaire côté client, suppression locale terminée
    if (!/^\d+$/.test(idStr)) {
      setNotice('Message supprimé.');
      return;
    }

    setDeletingMsgId(idStr);
    try {
      const qs = new URLSearchParams();
      if (myPeerId) qs.set('userId', myPeerId);
      const res = await fetch(`/api/messages/${encodeURIComponent(idStr)}?${qs.toString()}`, {
        method: 'DELETE',
        headers: buildAuthHeaders(),
      });
      if (res.ok) {
        setNotice('Message supprimé.');
      } else {
        setMessages(previousMessages);
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setNotice(err.error || 'Impossible de supprimer ce message.');
      }
    } catch {
      setMessages(previousMessages);
      setNotice('Erreur réseau lors de la suppression du message.');
    } finally {
      setDeletingMsgId(null);
    }
  };

  const handleClearConversation = async () => {
    const target = effectiveRecipientId || recipientId;
    if (!target) return;
    setConfirmClearChat(false);
    const previousMessages = messages;
    setMessages([]);
    try {
      const qs = new URLSearchParams({ recipientId: target });
      if (myPeerId) qs.set('userId', myPeerId);
      const res = await fetch(`/api/messages?${qs.toString()}`, {
        method: 'DELETE',
        headers: buildAuthHeaders(),
      });
      if (res.ok) {
        setNotice(
          target === 'general'
            ? 'Canal général vidé.'
            : 'Historique de la discussion effacé.'
        );
      } else {
        setMessages(previousMessages);
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setNotice(err.error || 'Action refusée pour effacer cette discussion.');
      }
    } catch {
      setMessages(previousMessages);
      setNotice('Erreur réseau lors de l’effacement de la discussion.');
    }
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
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EBF7F0] border border-[#0B5D3B]/30 text-[#14532d] text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sécurisé · Base PostgreSQL</span>
          </span>
          {canClearCurrentChat && !confirmClearChat && (
            <button
              type="button"
              data-testid="clear-chat-btn"
              onClick={() => setConfirmClearChat(true)}
              className="px-3 py-1.5 min-h-[36px] rounded-lg bg-white hover:bg-[#FEF2F2] text-[#4B5563] hover:text-[#B91C1C] border border-[#DCE6E0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {effectiveRecipientId === 'general' ? 'Vider le canal' : 'Effacer la discussion'}
              </span>
            </button>
          )}
          {canClearCurrentChat && confirmClearChat && (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                data-testid="confirm-clear-chat-btn"
                onClick={() => void handleClearConversation()}
                className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-bold cursor-pointer touch-manipulation"
              >
                Confirmer
              </button>
              <button
                type="button"
                data-testid="cancel-clear-chat-btn"
                onClick={() => setConfirmClearChat(false)}
                className="px-3 py-1.5 min-h-[36px] rounded-lg bg-white text-[#4B5563] border border-[#DCE6E0] text-xs font-semibold cursor-pointer touch-manipulation"
              >
                Annuler
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Recherche rapide puis sélection du destinataire */}
      <div className="space-y-2.5 bg-[#F8FAFC] p-3 rounded-xl border border-[#DCE6E0]">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label htmlFor="recipient-search" className="block text-xs font-bold text-[#14532d]">
              Recherche rapide (nom ou ID AFRI-XXXXXX)
            </label>
            <span className="text-[11px] font-semibold text-[#14532d]">
              {filteredRecipients.length} / {availableRecipients.length}
            </span>
          </div>
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-[#4B5563] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="recipient-search"
              data-testid="recipient-search"
              type="text"
              autoComplete="off"
              value={recipientSearch}
              onChange={(e) => setRecipientSearch(e.target.value)}
              placeholder="Filtrer par nom ou AFRI-XXXXXX..."
              className="w-full pl-8 pr-16 py-2 min-h-[38px] text-xs bg-white border border-[#0B5D3B]/30 rounded-lg text-[#111827] placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            {recipientSearch && (
              <button
                type="button"
                onClick={() => setRecipientSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#14532d] hover:underline px-1 cursor-pointer"
              >
                Effacer
              </button>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="recipient-select" className="block text-xs font-bold text-[#14532d] mb-1">
            Destinataire ou Canal
          </label>
          <select
            id="recipient-select"
            data-testid="recipient-select"
            disabled={filteredRecipients.length === 0}
            value={effectiveRecipientId}
            onChange={(e) => {
              setRecipientId(e.target.value);
              setConfirmClearChat(false);
            }}
            className="w-full px-3 py-2 min-h-[40px] text-xs font-semibold bg-white border border-[#0B5D3B]/30 rounded-lg text-[#111827] focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
          >
            {filteredRecipients.length === 0 ? (
              <option value="">Aucun résultat pour « {recipientSearch} »</option>
            ) : (
              filteredRecipients.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} {r.online ? '🟢' : '⚪'}
                </option>
              ))
            )}
          </select>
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
            const normalizedMyId = (myPeerId || '').trim().toUpperCase();
            const isMe =
              Boolean(normalizedMyId && m.senderId.trim().toUpperCase() === normalizedMyId) ||
              (!isGenericVisitorName(myName) &&
                Boolean(myName.trim()) &&
                m.senderName.trim() === myName.trim());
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
                    {(isMe || (isAdminAuthenticated && effectiveRecipientId === 'general')) && (
                      <button
                        type="button"
                        data-testid={`delete-msg-btn-${m.id}`}
                        disabled={deletingMsgId === String(m.id)}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeleteMessage(m.id);
                        }}
                        aria-label="Supprimer ce message"
                        title="Supprimer ce message"
                        className={`ml-1 p-1.5 min-w-[30px] min-h-[30px] inline-flex items-center justify-center rounded-lg cursor-pointer touch-manipulation transition-colors disabled:opacity-50 ${
                          isMe
                            ? 'text-emerald-100 hover:text-amber-200 hover:bg-white/10 active:bg-white/20'
                            : 'text-[#4B5563] hover:text-[#B91C1C] hover:bg-red-50 active:bg-red-100'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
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
