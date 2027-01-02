/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Globe,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
  Check,
  CheckCheck,
  Trash2,
  Users,
} from 'lucide-react';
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
  readAt?: string | null;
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
  const [recipientMenuOpen, setRecipientMenuOpen] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const pickerContainerRef = useRef<HTMLDivElement | null>(null);
  const activeWsRef = useRef<WebSocket | null>(null);
  const wsHandlerRef = useRef<((event: MessageEvent) => void) | null>(null);
  const markingReadInFlightRef = useRef<Set<string>>(new Set());

  const normalizedMyPeerId = (myPeerId || '').trim().toUpperCase();

  // Compteur dynamique des utilisateurs actuellement en ligne
  const onlineUserCount = useMemo(() => {
    const uniqueOnline = new Set(
      onlinePeers
        .map((p) => (p.peerId || '').trim().toUpperCase())
        .filter(Boolean)
    );
    return uniqueOnline.size;
  }, [onlinePeers]);

  // Canal général épinglé en haut
  const generalChannel = useMemo(
    () => ({
      id: 'general',
      displayTitle: 'Canal général',
      subLabel: 'Salon public',
      searchText: 'canal general salon public tous utilisateurs',
      type: 'channel' as const,
      online: true,
    }),
    []
  );

  // Contacts directs : exclut le compte connecté, les profils génériques incomplets et les doublons ; en ligne en priorité
  const directContacts = useMemo(() => {
    const onlineSet = new Set(
      onlinePeers.map((p) => (p.peerId || '').trim().toUpperCase()).filter(Boolean)
    );
    const seen = new Set<string>();
    const list: Array<{
      id: string;
      displayTitle: string;
      subLabel: string;
      searchText: string;
      type: 'contact' | 'peer';
      online: boolean;
    }> = [];

    for (const c of contacts) {
      if (isGenericVisitorName(c.name)) continue;
      const rid = (c.afriCallId || c.id || '').trim();
      const normId = rid.toUpperCase();
      const normRawId = (c.id || '').trim().toUpperCase();
      const normAfriId = (c.afriCallId || '').trim().toUpperCase();
      if (
        !rid ||
        (normalizedMyPeerId &&
          (normId === normalizedMyPeerId ||
            normRawId === normalizedMyPeerId ||
            normAfriId === normalizedMyPeerId)) ||
        seen.has(normId)
      ) {
        continue;
      }
      seen.add(normId);
      const isOnline = onlineSet.has(normId);
      list.push({
        id: rid,
        displayTitle: c.name.trim(),
        subLabel: rid,
        searchText: `${c.name} ${rid} ${c.city || ''}`.toLowerCase(),
        type: 'contact',
        online: isOnline,
      });
    }

    for (const p of onlinePeers) {
      const pid = (p.peerId || '').trim();
      const normId = pid.toUpperCase();
      if (
        !pid ||
        normId === normalizedMyPeerId ||
        isGenericVisitorName(p.displayName) ||
        seen.has(normId)
      ) {
        continue;
      }
      seen.add(normId);
      list.push({
        id: pid,
        displayTitle: p.displayName.trim(),
        subLabel: p.city ? `${pid} · ${p.city}` : pid,
        searchText: `${p.displayName} ${pid} ${p.city || ''}`.toLowerCase(),
        type: 'peer',
        online: true,
      });
    }

    // Contacts en ligne en priorité, puis ordre alphabétique
    list.sort((a, b) => {
      if (a.online !== b.online) return a.online ? -1 : 1;
      return a.displayTitle.localeCompare(b.displayTitle, 'fr', { sensitivity: 'base' });
    });

    return list;
  }, [contacts, onlinePeers, normalizedMyPeerId]);

  const availableRecipients = useMemo(
    () => [generalChannel, ...directContacts],
    [generalChannel, directContacts]
  );

  const normalizedQuery = recipientSearch.trim().toLowerCase();
  const showGeneralChannel =
    !normalizedQuery ||
    generalChannel.searchText.includes(normalizedQuery) ||
    generalChannel.id.includes(normalizedQuery);

  const filteredDirectContacts = useMemo(() => {
    if (!normalizedQuery) return directContacts;
    return directContacts.filter(
      (r) =>
        r.searchText.includes(normalizedQuery) ||
        r.id.toLowerCase().includes(normalizedQuery)
    );
  }, [directContacts, normalizedQuery]);

  const filteredRecipients = useMemo(
    () => (showGeneralChannel ? [generalChannel, ...filteredDirectContacts] : filteredDirectContacts),
    [showGeneralChannel, generalChannel, filteredDirectContacts]
  );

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

  // Fermer le menu déroulant lors d'un clic extérieur ou de la touche Échap
  useEffect(() => {
    if (!recipientMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        pickerContainerRef.current &&
        !pickerContainerRef.current.contains(event.target as Node)
      ) {
        setRecipientMenuOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setRecipientMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [recipientMenuOpen]);

  const selectedRecipient =
    availableRecipients.find((r) => r.id === (effectiveRecipientId || recipientId)) ||
    generalChannel;

  const currentRecipientLabel =
    selectedRecipient.id === 'general'
      ? 'Canal général'
      : `${selectedRecipient.displayTitle} (${selectedRecipient.id})`;

  const canClearCurrentChat =
    Boolean(effectiveRecipientId) &&
    (effectiveRecipientId !== 'general' || isAdminAuthenticated);

  // Marquer automatiquement comme lus les messages reçus dans la conversation directe active
  const markConversationRead = useCallback(
    async (senderPeerId: string) => {
      const targetSender = (senderPeerId || '').trim();
      const readerId = (myPeerId || '').trim();
      if (!targetSender || !readerId || targetSender.toLowerCase() === 'general') return;
      const key = `${targetSender.toUpperCase()}->${readerId.toUpperCase()}`;
      if (markingReadInFlightRef.current.has(key)) return;
      markingReadInFlightRef.current.add(key);
      try {
        const res = await fetch('/api/call/messages/read', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-afri-user-id': readerId,
          },
          body: JSON.stringify({
            senderId: targetSender,
            recipientId: readerId,
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          readAt?: string;
          messageIds?: Array<number | string>;
        };
        if (data.ok && data.readAt) {
          const readTimestamp = data.readAt;
          const idSet = Array.isArray(data.messageIds)
            ? new Set(data.messageIds.map((id) => String(id)))
            : null;
          setMessages((prev) =>
            prev.map((m) => {
              const isFromSender = m.senderId.trim().toUpperCase() === targetSender.toUpperCase();
              const isForMe = m.recipientId.trim().toUpperCase() === readerId.toUpperCase();
              if (!isFromSender || !isForMe || m.readAt) return m;
              if (idSet && idSet.size > 0 && !idSet.has(String(m.id))) return m;
              return { ...m, readAt: readTimestamp };
            })
          );
        }
      } catch {
        // Ignorer en cas de coupure réseau temporaire
      } finally {
        markingReadInFlightRef.current.delete(key);
      }
    },
    [myPeerId]
  );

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
            readAt?: string | null;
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
              readAt: m.readAt ?? null,
            };
          });
          setMessages(formatted);
          if (
            activeTarget !== 'general' &&
            myPeerId &&
            formatted.some(
              (m) =>
                m.senderId.trim().toUpperCase() === activeTarget.trim().toUpperCase() &&
                m.recipientId.trim().toUpperCase() === myPeerId.trim().toUpperCase() &&
                !m.readAt
            )
          ) {
            void markConversationRead(activeTarget);
          }
        }
      }
    } catch {
      // Repli local
    } finally {
      setIsLoading(false);
    }
  }, [effectiveRecipientId, recipientId, myPeerId, markConversationRead]);

  useEffect(() => {
    void fetchMessages();
  }, [fetchMessages]);

  // Déclencher le marquage lu si des messages non lus sont affichés dans la discussion ouverte
  useEffect(() => {
    const activeTarget = effectiveRecipientId || recipientId;
    if (!activeTarget || activeTarget === 'general' || !myPeerId) return;
    const hasUnreadIncoming = messages.some(
      (m) =>
        m.senderId.trim().toUpperCase() === activeTarget.trim().toUpperCase() &&
        m.recipientId.trim().toUpperCase() === myPeerId.trim().toUpperCase() &&
        !m.readAt
    );
    if (hasUnreadIncoming) {
      void markConversationRead(activeTarget);
    }
  }, [effectiveRecipientId, recipientId, myPeerId, messages, markConversationRead]);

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

        const normActive = activeTarget.trim().toUpperCase();
        const normSender = senderId.trim().toUpperCase();
        const normRec = recId.trim().toUpperCase();
        if (
          activeTarget === 'general'
            ? recId === 'general'
            : (normRec === normActive && normSender === normalizedMyPeerId) ||
              (normSender === normActive && normRec === normalizedMyPeerId)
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
            readAt: typeof parsed.readAt === 'string' ? parsed.readAt : null,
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

          if (
            activeTarget !== 'general' &&
            normSender === normActive &&
            normRec === normalizedMyPeerId
          ) {
            void markConversationRead(senderId);
          }
        }
        return;
      }

      if (parsed.type === 'message_read') {
        const readSender = String(parsed.senderId || '').trim().toUpperCase();
        const readRecipient = String(parsed.recipientId || '').trim().toUpperCase();
        const readAt =
          typeof parsed.readAt === 'string' && parsed.readAt.trim()
            ? parsed.readAt.trim()
            : new Date().toISOString();
        const readIds = Array.isArray(parsed.messageIds)
          ? new Set(parsed.messageIds.map((id) => String(id)))
          : null;
        if (
          readSender &&
          readRecipient &&
          readSender === normalizedMyPeerId &&
          readRecipient === activeTarget.trim().toUpperCase()
        ) {
          setMessages((prev) =>
            prev.map((m) => {
              if (m.senderId.trim().toUpperCase() !== normalizedMyPeerId) return m;
              if (m.readAt) return m;
              if (readIds && readIds.size > 0 && !readIds.has(String(m.id))) return m;
              return { ...m, readAt };
            })
          );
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
      className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-xs min-w-0 overflow-hidden transition-colors"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-5 h-5 text-[#1B4D3E] dark:text-[#F4C430] shrink-0" aria-hidden="true" />
          <h3
            id="afri-call-chat-heading"
            className="font-sans text-lg font-bold text-[#1B4D3E] dark:text-[#F4C430] leading-snug break-words min-w-0"
          >
            Messagerie instantanée AFRI CALL
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          <span className="inline-flex flex-wrap items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1F4A37] text-[#1B4D3E] dark:text-[#6EE7B7] text-xs font-semibold leading-tight max-w-full break-words">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Sécurisé · Base PostgreSQL</span>
          </span>
          {canClearCurrentChat && !confirmClearChat && (
            <button
              type="button"
              data-testid="clear-chat-btn"
              onClick={() => setConfirmClearChat(true)}
              className="px-3 py-1.5 min-h-[36px] rounded-lg bg-white dark:bg-[#182126] hover:bg-[#FEF2F2] dark:hover:bg-[#2C1414] text-[#4B5563] dark:text-[#D1D5DB] hover:text-[#B91C1C] dark:hover:text-[#FCA5A5] border border-slate-200/80 dark:border-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation transition-colors"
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
                className="px-3 py-1.5 min-h-[36px] rounded-lg bg-white dark:bg-[#182126] text-[#4B5563] dark:text-[#D1D5DB] border border-slate-200/80 dark:border-slate-800 text-xs font-semibold cursor-pointer touch-manipulation"
              >
                Annuler
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Recherche rapide puis sélecteur enrichi du destinataire */}
      <div
        ref={pickerContainerRef}
        className="space-y-2.5 bg-[#F8FAFC] dark:bg-[#0A0F12] p-3 rounded-xl border border-slate-200/80 dark:border-slate-800"
      >
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label htmlFor="recipient-search" className="block text-xs font-bold text-[#1B4D3E] dark:text-[#F4C430]">
              Recherche rapide (nom ou ID AFRI-XXXXXX)
            </label>
            <span className="text-[11px] font-semibold text-[#1B4D3E] dark:text-[#6EE7B7] shrink-0 whitespace-nowrap">
              {filteredRecipients.length} / {availableRecipients.length}
            </span>
          </div>
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-[#4B5563] dark:text-[#9CA3AF] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="recipient-search"
              data-testid="recipient-search"
              type="text"
              autoComplete="off"
              value={recipientSearch}
              onFocus={() => setRecipientMenuOpen(true)}
              onChange={(e) => {
                setRecipientSearch(e.target.value);
                setRecipientMenuOpen(true);
              }}
              placeholder="Nom ou ID AFRI..."
              className="w-full pl-8 pr-16 py-2 min-h-[38px] text-xs bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 rounded-lg text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20"
            />
            {recipientSearch && (
              <button
                type="button"
                onClick={() => setRecipientSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#1B4D3E] dark:text-[#F4C430] hover:underline px-1 cursor-pointer"
              >
                Effacer
              </button>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="recipient-select" className="block text-xs font-bold text-[#1B4D3E] dark:text-[#F4C430]">
            Destinataire ou Canal
          </label>
          <button
            id="recipient-select"
            data-testid="recipient-select"
            type="button"
            aria-expanded={recipientMenuOpen}
            aria-haspopup="listbox"
            onClick={() => setRecipientMenuOpen((prev) => !prev)}
            className="w-full px-3 py-2 min-h-[46px] bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-xl flex items-center justify-between gap-2 text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 touch-manipulation transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {selectedRecipient.id === 'general' ? (
                <>
                  <span className="w-7 h-7 rounded-lg bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1F4A37] inline-flex items-center justify-center shrink-0">
                    <Globe className="w-4 h-4 text-[#1B4D3E] dark:text-[#6EE7B7]" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6] whitespace-nowrap">
                        Canal général
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-[#142920] border border-emerald-300 dark:border-[#1F4A37] text-emerald-900 dark:text-[#6EE7B7] text-[10px] font-bold whitespace-nowrap">
                        Salon public
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-[#4B5563] dark:text-[#9CA3AF] leading-tight mt-0.5 inline-flex items-center gap-1 whitespace-nowrap">
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0 bg-emerald-500"
                        aria-hidden="true"
                      />
                      <span>{onlineUserCount} en ligne</span>
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      selectedRecipient.online ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-600'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6] truncate">
                      {selectedRecipient.displayTitle}
                    </p>
                    <p className="text-[10px] font-mono-num text-[#6B7280] dark:text-[#9CA3AF] truncate">
                      {selectedRecipient.subLabel}
                    </p>
                  </div>
                </>
              )}
            </div>
            <span className="shrink-0 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true">
              {recipientMenuOpen ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>

          {recipientMenuOpen && (
            <div
              role="listbox"
              aria-label="Choisir un destinataire ou un salon"
              data-testid="recipient-menu"
              className="w-full max-h-72 overflow-y-auto bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-xl shadow-xs divide-y divide-slate-200/80 dark:divide-slate-800"
            >
              {filteredRecipients.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  Aucun résultat pour « {recipientSearch} »
                </p>
              ) : (
                <>
                  {showGeneralChannel && (
                    <div data-testid="recipient-section-public" className="p-2 space-y-1">
                      <p className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF]">
                        Salons publics
                      </p>
                      <button
                        type="button"
                        role="option"
                        data-testid="recipient-option-general"
                        aria-selected={effectiveRecipientId === 'general'}
                        onClick={() => {
                          setRecipientId('general');
                          setConfirmClearChat(false);
                          setRecipientMenuOpen(false);
                        }}
                        className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-left cursor-pointer touch-manipulation transition-colors ${
                          effectiveRecipientId === 'general'
                            ? 'bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1F4A37]'
                            : 'hover:bg-[#F8FAFC] dark:hover:bg-[#182126] border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
                          <span className="w-8 h-8 rounded-lg bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1F4A37] inline-flex items-center justify-center shrink-0">
                            <Globe className="w-4 h-4 text-[#1B4D3E] dark:text-[#6EE7B7]" aria-hidden="true" />
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <span className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6] truncate">
                                Canal général
                              </span>
                              <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-[#142920] border border-emerald-300 dark:border-[#1F4A37] text-emerald-900 dark:text-[#6EE7B7] text-[10px] font-bold whitespace-nowrap shrink-0">
                                Salon public
                              </span>
                            </div>
                            <p className="text-[11px] font-medium text-[#4B5563] dark:text-[#9CA3AF] leading-tight mt-0.5 inline-flex items-center gap-1 whitespace-nowrap">
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0 bg-emerald-500"
                                aria-hidden="true"
                              />
                              <span>{onlineUserCount} en ligne</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center shrink-0 ml-auto">
                          <span
                            className={`w-4 h-4 rounded-full border inline-flex items-center justify-center shrink-0 ${
                              effectiveRecipientId === 'general'
                                ? 'border-[#1B4D3E] dark:border-emerald-400'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                            aria-hidden="true"
                          >
                            {effectiveRecipientId === 'general' && (
                              <span className="w-2 h-2 rounded-full bg-[#1B4D3E] dark:bg-emerald-400" />
                            )}
                          </span>
                        </div>
                      </button>
                    </div>
                  )}

                  {filteredDirectContacts.length > 0 && (
                    <div data-testid="recipient-section-direct" className="p-2 space-y-1">
                      <p className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF]">
                        Contacts directs
                      </p>
                      {filteredDirectContacts.map((r) => {
                        const isSelected = effectiveRecipientId === r.id;
                        return (
                          <button
                            key={r.id}
                            type="button"
                            role="option"
                            data-testid={`recipient-option-${r.id}`}
                            aria-selected={isSelected}
                            onClick={() => {
                              setRecipientId(r.id);
                              setConfirmClearChat(false);
                              setRecipientMenuOpen(false);
                            }}
                            className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-left cursor-pointer touch-manipulation transition-colors ${
                              isSelected
                                ? 'bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1F4A37]'
                                : 'hover:bg-[#F8FAFC] dark:hover:bg-[#182126] border border-transparent'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6] truncate">
                                {r.displayTitle}
                              </p>
                              <p className="text-[10px] font-mono-num text-[#6B7280] dark:text-[#9CA3AF] truncate">
                                {r.subLabel}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 whitespace-nowrap">
                              <span
                                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                  r.online ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-600'
                                }`}
                                title={r.online ? 'En ligne' : 'Hors ligne'}
                                aria-label={r.online ? 'En ligne' : 'Hors ligne'}
                              />
                              <span
                                className={`w-4 h-4 rounded-full border inline-flex items-center justify-center shrink-0 ${
                                  isSelected ? 'border-[#1B4D3E] dark:border-emerald-400' : 'border-slate-300 dark:border-slate-600'
                                }`}
                                aria-hidden="true"
                              >
                                {isSelected && (
                                  <span className="w-2 h-2 rounded-full bg-[#1B4D3E] dark:bg-emerald-400" />
                                )}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Zone d'affichage des messages en temps réel */}
      <div
        data-testid="afri-call-chat-messages"
        aria-label="Zone d’affichage des messages"
        className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 min-h-[220px] max-h-80 overflow-y-auto space-y-3 flex flex-col"
      >
        {isLoading && messages.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">Chargement des messages...</p>
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-10 my-auto">
            <Users className="w-8 h-8 text-[#1B4D3E]/40 dark:text-[#F4C430]/40 mx-auto mb-2" aria-hidden="true" />
            <p className="text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">Aucun message dans cette conversation</p>
            <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] max-w-sm mx-auto mt-1">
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
                  <span className="text-[10px] font-bold text-[#1B4D3E] dark:text-[#F4C430] mb-0.5 px-1">
                    {resolvedSenderName} ({m.senderId})
                  </span>
                )}
                <div
                  className={`px-3.5 py-2.5 rounded-2xl shadow-xs space-y-1 ${
                    isMe
                      ? 'bg-[#1B4D3E] text-white border border-[#1B4D3E] rounded-tr-none'
                      : 'bg-white dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 text-[#111827] dark:text-[#F3F4F6] rounded-tl-none'
                  }`}
                >
                  <p className="text-xs break-words leading-relaxed">{m.text}</p>
                  <div
                    className={`flex items-center gap-1.5 text-[10px] font-mono-num ${
                      isMe ? 'text-emerald-200 justify-end' : 'text-[#4B5563] dark:text-[#9CA3AF] justify-start'
                    }`}
                  >
                    <span>{m.timeLabel}</span>
                    {isMe &&
                      (effectiveRecipientId !== 'general' && Boolean(m.readAt) ? (
                        <span
                          data-testid={`msg-read-receipt-${m.id}`}
                          title="Lu"
                          aria-label="Lu"
                          className="inline-flex items-center shrink-0"
                        >
                          <CheckCheck
                            className="w-3.5 h-3.5 text-amber-300 drop-shadow-[0_0_4px_rgba(252,211,77,0.75)]"
                            aria-hidden="true"
                          />
                        </span>
                      ) : (
                        <span
                          data-testid={`msg-sent-receipt-${m.id}`}
                          title="Envoyé"
                          aria-label="Envoyé"
                          className="inline-flex items-center shrink-0"
                        >
                          <Check className="w-3 h-3 text-emerald-200" aria-hidden="true" />
                        </span>
                      ))}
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
                            : 'text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#B91C1C] dark:hover:text-[#FCA5A5] hover:bg-red-50 dark:hover:bg-[#2C1414]'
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
          className="flex-1 w-full px-3.5 py-3 min-h-[48px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-base sm:text-sm text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#6B7280]"
        />

        <button
          type="button"
          data-testid="afri-call-chat-send-btn"
          onClick={() => void handleSendMessage()}
          className="px-5 py-3 min-h-[48px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-sm sm:text-xs font-bold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 transition-colors shadow-xs"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          <span>Envoyer</span>
        </button>
      </div>

      {notice && (
        <p
          role="status"
          data-testid="afri-call-chat-notice"
          className="text-[11px] font-semibold text-[#1B4D3E] dark:text-[#6EE7B7] bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1F4A37] rounded-lg px-3 py-2"
        >
          {notice}
        </p>
      )}
    </section>
  );
}
