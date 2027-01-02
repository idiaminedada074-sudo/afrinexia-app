import { useState, useEffect, useRef } from 'react';
import {
  Send,
  Trash2,
  Info,
  ArrowRight,
  Copy,
  Check,
  Mic,
  Square,
  Loader2,
  X,
  Globe,
  ExternalLink,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import type { ModuleId, UserCategory } from '../../utils/ecosystem';
import type { NewsArticle } from '../../data/seedData';
import {
  callAfricaAiAgent,
  fetchSafeJson,
  formatNetworkErrorFrench,
  parseSafeJsonResponse,
} from '../../utils/africaAiClient';
import { cleanAiPlainTextResponse } from '../../utils/africaAiHelpers';
import { getStarterPromptsForCategory } from '../../utils/africaAiDomains';
import {
  collectAfricaAiInternalContext,
  collectAfricaAiModuleStatuses,
  createResetAfricaAiMessages,
  getAfricaAiChatStorageKey,
  NEWS_CACHE_STORAGE_KEY,
  NEWS_TIME_STORAGE_KEY,
  resolveInitialAfricaAiMessages,
  sanitizeChatHistoryForApi,
  type AfricaAiChatMessageRecord,
} from '../../utils/africaAiContext';
import {
  AFRICA_NEWS_TIMEZONE,
  cleanRssDescription,
  formatRssSummaryForDisplay,
  sortNewsArticlesNewestFirst,
} from '../../utils/newsHelpers';
import { requestMicrophonePermission } from '../../utils/permissions';
import { getSafeLocalStorage } from '../../utils/sessionPrefs';

export type ChatMessage = AfricaAiChatMessageRecord;

interface AfricaAiViewProps {
  userCategory: UserCategory;
  isAdminAuthenticated?: boolean;
  userName: string;
  ecoMode: boolean;
  isOffline: boolean;
  onOpenModule: (id: ModuleId) => void;
}

const QUICK_ACTIONS = [
  { label: 'Rédiger un CV', type: 'cv' },
  { label: 'Fiche projet', type: 'projet' },
  { label: 'Traduire', type: 'traduire' },
  { label: 'Recherche', type: 'recherche' },
];

export function AfricaAiView({
  userCategory,
  isAdminAuthenticated = false,
  userName,
  ecoMode,
  isOffline,
  onOpenModule,
}: AfricaAiViewProps) {
  const canSeeAdminModule = isAdminAuthenticated && userCategory === 'Administrateur';
  const chatStorageKey = getAfricaAiChatStorageKey(userName, userCategory);

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    resolveInitialAfricaAiMessages(
      getSafeLocalStorage(),
      userName,
      userCategory,
      canSeeAdminModule
    ).messages
  );

  const [input, setInput] = useState('');
  const [redactionLang, setRedactionLang] = useState('Français');
  const [loading, setLoading] = useState(false);
  const [rechercheEnCours, setRechercheEnCours] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [searchShortcutActive, setSearchShortcutActive] = useState(false);
  const [singleBlockReport, setSingleBlockReport] = useState(false);
  const [isPrivateSession, setIsPrivateSession] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const activeStorageKeyRef = useRef<string>(chatStorageKey);

  useEffect(() => {
    if (activeStorageKeyRef.current !== chatStorageKey) {
      activeStorageKeyRef.current = chatStorageKey;
      setMessages(
        resolveInitialAfricaAiMessages(
          getSafeLocalStorage(),
          userName,
          userCategory,
          canSeeAdminModule
        ).messages
      );
      setErrorMsg(null);
    }
  }, [chatStorageKey, userName, userCategory, canSeeAdminModule]);

  useEffect(() => {
    if (isPrivateSession) return;
    try {
      localStorage.setItem(chatStorageKey, JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore storage errors
    }
  }, [messages, chatStorageKey, isPrivateSession]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: ecoMode ? 'auto' : 'smooth' });
  }, [messages, loading, ecoMode]);

  useEffect(() => {
    if (isOffline) return;
    const storage = getSafeLocalStorage();
    if (!storage) return;
    let cacheFresh = false;
    try {
      const cached = storage.getItem(NEWS_CACHE_STORAGE_KEY);
      const cachedTime = Number(storage.getItem(NEWS_TIME_STORAGE_KEY) || '0');
      cacheFresh = Boolean(cached) && cachedTime > 0 && Date.now() - cachedTime < 15 * 60 * 1000;
    } catch {
      cacheFresh = false;
    }
    if (cacheFresh) return;

    let cancelled = false;
    let tz = AFRICA_NEWS_TIMEZONE;
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || AFRICA_NEWS_TIMEZONE;
    } catch {
      tz = AFRICA_NEWS_TIMEZONE;
    }

    fetchSafeJson<{ articles?: NewsArticle[] }>(`/api/news/rss?tz=${encodeURIComponent(tz)}`)
      .then((data) => {
        if (cancelled || !Array.isArray(data.articles) || data.articles.length === 0) return;
        const normalized = sortNewsArticlesNewestFirst(
          data.articles.map((article) => {
            const cleanedContent = cleanRssDescription(article.content || '');
            const cleanedSummary = formatRssSummaryForDisplay(
              article.summary || cleanedContent,
              220
            );
            return {
              ...article,
              title: cleanRssDescription(article.title) || article.title,
              summary: cleanedSummary,
              content: cleanedContent || cleanedSummary,
            };
          }),
          new Date(),
          tz
        );
        try {
          storage.setItem(NEWS_CACHE_STORAGE_KEY, JSON.stringify(normalized));
          storage.setItem(NEWS_TIME_STORAGE_KEY, String(Date.now()));
        } catch {
          // ignore storage quota errors
        }
      })
      .catch(() => {
        // Silencieux en arrière-plan : repli automatique sur SEED_NEWS
      });

    return () => {
      cancelled = true;
    };
  }, [isOffline]);

  const handleCopyText = async (text: string, id: string) => {
    let copied = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, text.length);
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 2000);
    } else {
      setErrorMsg('Copie automatique bloquée par ce navigateur : maintenez le texte pour le sélectionner.');
    }
  };

  const sendMessage = async (textToSend?: string) => {
    if (rechercheEnCours || loading) return;
    const content = (textToSend ?? input).trim();
    if (!content) return;

    const shortcutUsed = Boolean(searchShortcutActive);
    if (!textToSend) {
      setSearchShortcutActive(false);
    }

    setRechercheEnCours(true);
    setErrorMsg(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: content,
      timestamp: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
    };

    const previousHistory = sanitizeChatHistoryForApi(messages, 12);
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textToSend) setInput('');

    if (isOffline) {
      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: 'Vous êtes actuellement hors-ligne. Votre question a été conservée dans l’historique local.',
          timestamp: 'Hors-ligne',
        },
      ]);
      setRechercheEnCours(false);
      return;
    }

    setLoading(true);
    const modelMsgId = `m-${Date.now()}`;
    const initialModelMsg: ChatMessage = {
      id: modelMsgId,
      role: 'model',
      text: '',
      timestamp: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, initialModelMsg]);

    try {
      const storage = getSafeLocalStorage();
      const internalContext = collectAfricaAiInternalContext(storage);
      const moduleStatuses = collectAfricaAiModuleStatuses(storage);
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: content,
          history: previousHistory,
          userCategory,
          ecoMode,
          searchShortcutTriggered: shortcutUsed,
          singleBlockReport,
          isPrivateSession,
          redactionLang,
          internalContext,
          moduleStatuses,
          clientDate: new Date().toLocaleDateString('fr-FR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }),
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        const parsedErr = parseSafeJsonResponse(
          errText,
          response.headers.get('content-type'),
          response.status,
          false
        );
        throw new Error(parsedErr.errorMessage || 'Réponse indisponible.');
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('Flux de lecture indisponible.');

      const decoder = new TextDecoder();
      let buffer = '';
      let accumulatedText = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.replace('data:', '').trim();
          if (payload === '[DONE]') break;
          let parsed: {
            text?: string;
            sources?: Array<{ uri: string; title?: string }>;
            error?: string;
            meta?: {
              detectedDomain?: { label?: string };
              singleBlockReport?: boolean;
            };
          } | null = null;
          try {
            parsed = JSON.parse(payload);
          } catch {
            // ignore partial parse errors
          }
          if (parsed) {
            if (parsed.text) {
              accumulatedText += parsed.text;
              setMessages((prev) =>
                prev.map((msg) => (msg.id === modelMsgId ? { ...msg, text: accumulatedText } : msg))
              );
            }
            if (parsed.sources && Array.isArray(parsed.sources)) {
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === modelMsgId ? { ...msg, sources: parsed.sources } : msg
                )
              );
            }
            if (parsed.meta?.detectedDomain?.label || parsed.meta?.singleBlockReport) {
              const domainLabel = parsed.meta?.detectedDomain?.label;
              const isSingleBlock = Boolean(parsed.meta?.singleBlockReport);
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === modelMsgId
                    ? { ...msg, domainLabel, singleBlock: isSingleBlock }
                    : msg
                )
              );
            }
            if (parsed.error) {
              throw new Error(parsed.error);
            }
          }
        }
      }

      if (!accumulatedText) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === modelMsgId
              ? { ...msg, text: 'Je n’ai pas pu formuler de réponse pour le moment.' }
              : msg
          )
        );
      }
    } catch (err) {
      const errStr = err instanceof Error ? err.message : String(err);
      if ((errStr.includes('429') || errStr.includes('RESOURCE_EXHAUSTED')) && !errStr.includes('Settings > Secrets')) {
        setErrorMsg(
          'Quota API Gemini atteint (429). Patientez quelques instants avant de relancer, ou configurez une clé API avec facturation dans Settings > Secrets.'
        );
      } else {
        setErrorMsg(formatNetworkErrorFrench(err));
      }
      setMessages((prev) => prev.filter((msg) => msg.id !== modelMsgId || msg.text.trim()));
    } finally {
      setLoading(false);
      setTimeout(() => {
        setRechercheEnCours(false);
      }, 400);
    }
  };

  const cancelRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.onstop = null;
      try {
        if (mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore
      }
    }
    if (activeStreamRef.current) {
      activeStreamRef.current.getTracks().forEach((t) => t.stop());
      activeStreamRef.current = null;
    }
    audioChunksRef.current = [];
    setRecording(false);
    setTranscribing(false);
  };

  const toggleRecording = async () => {
    setErrorMsg(null);
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    const perm = await requestMicrophonePermission(true);
    if (!perm.ok || !perm.stream) {
      setErrorMsg(perm.errorMessage || 'Permission microphone refusée ou matériel indisponible.');
      return;
    }

    try {
      const stream = perm.stream;
      activeStreamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        activeStreamRef.current = null;
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const result = String(reader.result || '');
          const base64 = result.split(',')[1] || '';
          if (!base64) return;
          setTranscribing(true);
          try {
            const data = await callAfricaAiAgent<{ transcript?: string }>({
              task: 'voice_transcribe',
              audioBase64: base64,
              mimeType: blob.type || 'audio/webm',
              languageHint: 'Français / Lingala',
            });
            if (data.transcript) {
              setInput(data.transcript);
              void sendMessage(data.transcript);
            }
          } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Erreur de transcription.');
          } finally {
            setTranscribing(false);
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setErrorMsg('Permission microphone refusée ou matériel indisponible.');
    }
  };

  const resetChat = () => {
    setMessages(
      createResetAfricaAiMessages(getSafeLocalStorage(), userName, userCategory)
    );
    setErrorMsg(null);
  };

  const preparerActionRapide = (typeAction: string) => {
    setSearchShortcutActive(typeAction === 'recherche');
    const selectLangue = document.getElementById('ai-langue-redaction') as HTMLSelectElement | null;
    const langue = selectLangue ? selectLangue.value : redactionLang || 'Français';
    let textePreRempli = '';

    switch (typeAction) {
      case 'cv': {
        const estLingala = langue.toLowerCase().includes('lingala');

        if (estLingala) {
          textePreRempli =
            `Koma CV ya mosala kaka na Lingála (kozanga kosangisa minɔkɔ mosusu to kopesa maloba na parenthèse), na entête ya polele na likolo (Motó ya likambo, Nkombo, Mosala olingi, Mboka/Ekólo, Téléfone mpe E-mail) mpe bongisa biteni ya CV na kolanda mosala olingi (ndakisa : permis/kotambwisa motuka soki etali mosala, to makoki mosusu ya sipesiale) :\n` +
            `- Nkombo mobimba : \n` +
            `- Mosala olingi : \n` +
            `- Boyebi ya mosala (Expérience) : \n` +
            `- Makoki : \n` +
            `- Kelasi mpe engumba : \n` +
            `- Minɔkɔ elobami (Langues parlées) : \n` +
            `- Minɔkɔ ekomami (Langues écrites) : `;
        } else {
          textePreRempli =
            `Rédige un CV professionnel uniquement en ${langue} (avec un en-tête clair en haut : titre, nom, poste visé, ville/pays, téléphone et e-mail) en adaptant les rubriques ou mentions spécifiques au métier visé (par exemple le permis et sa catégorie uniquement si pertinent pour le poste ou indiqué) :\n` +
            `- Nom complet : \n` +
            `- Poste visé : \n` +
            `- Expérience professionnelle : \n` +
            `- Compétences : \n` +
            `- Diplôme et ville : \n` +
            `- Langues parlées : \n` +
            `- Langues écrites : `;
        }
        break;
      }

      case 'projet':
        textePreRempli =
          `Rédige une fiche projet structurée uniquement en ${langue} (résumé, problème, solution, cible, modèle économique, budget et étapes) sur le thème suivant : `;
        break;

      case 'traduire':
        textePreRempli =
          `Traduis fidèlement ce texte en ${langue} : `;
        break;

      case 'recherche':
        textePreRempli =
          `Recherche des informations vérifiées uniquement en ${langue} sur : `;
        break;
    }

    setInput(textePreRempli);
    setTimeout(() => {
      const zoneSaisie = document.getElementById('ai-prompt-input') as HTMLTextAreaElement | null;
      if (zoneSaisie) {
        zoneSaisie.focus();
        zoneSaisie.setSelectionRange(textePreRempli.length, textePreRempli.length);
      }
    }, 50);
  };

  const quickPrompts = getStarterPromptsForCategory(userCategory);

  return (
    <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs transition-colors">
      {/* Notice de transparence */}
      <div className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-[#374151] dark:text-[#D1D5DB] leading-relaxed">
          <Info className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430] shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            <strong className="text-[#1B4D3E] dark:text-[#F4C430]">Transparence AFRI IA :</strong> l’assistant distingue les faits vérifiés des
            informations non confirmées. Profil actif :{' '}
            <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">{userCategory}</span>
            {ecoMode ? ' · Mode Eco-Data' : ''}.
          </p>
        </div>
        <button
          type="button"
          onClick={resetChat}
          className="px-3 py-1.5 min-h-[36px] text-xs font-semibold text-[#4B5563] dark:text-[#D1D5DB] hover:text-[#111827] dark:hover:text-white bg-white dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 rounded-lg inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Effacer</span>
        </button>
      </div>

      {/* 4 Boutons de raccourcis rapides */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {QUICK_ACTIONS.map((action) => (
          <button
            key={action.label}
            type="button"
            onClick={() => preparerActionRapide(action.type)}
            className="px-3 py-2 bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs font-semibold text-[#1B4D3E] dark:text-[#F4C430] transition-colors cursor-pointer text-center truncate"
          >
            {action.label}
          </button>
        ))}
      </div>

      {/* Suggestions par profil */}
      <div className="flex flex-wrap gap-2">
        {quickPrompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => sendMessage(prompt)}
            className="text-left text-xs font-medium px-3 py-2 bg-white dark:bg-[#182126] hover:bg-[#F1F5F9] dark:hover:bg-[#1F2A30] border border-slate-200/80 dark:border-slate-800 rounded-xl text-[#374151] dark:text-[#D1D5DB] transition-colors cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Zone de discussion */}
      <div
        data-testid="ai-chat-log"
        className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 min-h-[320px] max-h-[460px] overflow-y-auto space-y-3"
      >
        {messages.map((msg) => {
          const isModel = msg.role === 'model';
          const displayText = isModel ? cleanAiPlainTextResponse(msg.text) : msg.text;
          if (isModel && !displayText.trim()) return null;
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isModel ? 'items-start' : 'items-end'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap relative group ${
                  isModel
                    ? 'bg-white dark:bg-[#182126] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 rounded-bl-sm shadow-xs'
                    : 'bg-[#EBF7F0] dark:bg-[#142920] text-[#111827] dark:text-[#F3F4F6] border border-emerald-700/20 dark:border-emerald-700/40 rounded-br-sm shadow-xs'
                }`}
              >
                {displayText}
                {isModel && msg.sources && msg.sources.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800 text-xs">
                    <p className="font-semibold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-1.5 mb-1.5">
                      <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Sources vérifiées en ligne :</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {msg.sources.map((s, idx) => (
                        <a
                          key={idx}
                          href={s.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F8FAFC] dark:bg-[#0A0F12] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] border border-slate-200/80 dark:border-slate-800 rounded-lg text-[11px] font-medium text-[#111827] dark:text-[#F3F4F6] transition-colors truncate max-w-[260px]"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{s.title || s.uri}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
                {isModel && displayText && (
                  <div className="mt-2 pt-2 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    {msg.domainLabel ? (
                      <span className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] font-medium leading-snug break-words">
                        {msg.domainLabel}
                        {msg.singleBlock ? ' · Rapport 1 bloc' : ''}
                      </span>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopyText(displayText, msg.id)}
                      className="px-2.5 py-1 min-h-[30px] bg-[#F8FAFC] dark:bg-[#0A0F12] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#1B4D3E] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0"
                      title={msg.singleBlock ? 'Copier le rapport complet' : 'Copier le texte'}
                    >
                      {copiedId === msg.id ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Copié</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>{msg.singleBlock ? 'Copier le rapport' : 'Copier'}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
              <span className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF] mt-1 px-1 font-mono-num">
                {isModel ? 'AFRI IA' : userName || 'Vous'} · {msg.timestamp}
              </span>
            </div>
          );
        })}

        {/* Indicateur de réflexion discret avec animation */}
        {loading && (
          <div className="flex items-start">
            <div className="bg-white dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 rounded-2xl rounded-bl-sm px-4 py-3 text-xs text-[#111827] dark:text-[#F3F4F6] inline-flex items-center gap-2 shadow-2xs">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
              <span className="font-medium">AFRI IA réfléchit...</span>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="bg-[#FFFBEB] dark:bg-[#231E12] border border-slate-200/80 dark:border-slate-800 text-[#B45309] dark:text-[#FDE68A] rounded-xl px-4 py-3 text-xs font-medium"
        >
          {errorMsg}
        </div>
      )}

      {/* Sélecteur de langue, Rapport 1 bloc Android et Session privée — AFRI IA */}
      <div className="w-full max-w-full box-border px-0.5 mb-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
        <div>
          <label
            htmlFor="ai-langue-redaction"
            className="block w-full box-border text-xs sm:text-sm font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1"
          >
            Langue de rédaction :
          </label>
          <select
            id="ai-langue-redaction"
            value={redactionLang}
            onChange={(e) => setRedactionLang(e.target.value)}
            className="block w-full max-w-full box-border px-3 py-2.5 min-h-[42px] rounded-xl border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 bg-white dark:bg-[#0A0F12] text-[#111827] dark:text-[#F3F4F6] text-sm leading-snug"
          >
            <option value="Français">Français (par défaut)</option>
            <option value="Anglais">Anglais (English)</option>
            <option value="Lingala">Lingala</option>
            <option value="Kituba">Kituba (Munukutuba)</option>
            <option value="Portugais">Portugais (Português)</option>
            <option value="Espagnol">Espagnol (Español)</option>
            <option value="Arabe">Arabe (العربية)</option>
            <option value="Chinois (Mandarin)">Chinois (Mandarin)</option>
            <option value="Russe">Russe (Русский)</option>
          </select>
        </div>

        <div>
          <button
            type="button"
            data-testid="single-block-report-toggle"
            aria-pressed={singleBlockReport}
            onClick={() => setSingleBlockReport((prev) => !prev)}
            className={`w-full min-h-[42px] px-2.5 sm:px-3 py-2 rounded-xl border text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer box-border ${
              singleBlockReport
                ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                : 'bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#111827] dark:text-[#F3F4F6] border-slate-200/80 dark:border-slate-800'
            }`}
          >
            <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            <span className="whitespace-nowrap">
              {singleBlockReport
                ? 'Rapport complet activé'
                : 'Rapport complet (1 bloc)'}
            </span>
          </button>
        </div>

        <div>
          <button
            type="button"
            data-testid="private-session-toggle"
            aria-pressed={isPrivateSession}
            onClick={() => {
              const next = !isPrivateSession;
              setIsPrivateSession(next);
              if (next) {
                // Clear local persistence for private session safety
                try {
                  const storage = getSafeLocalStorage();
                  storage?.removeItem?.(chatStorageKey);
                } catch {
                  // ignore
                }
              }
            }}
            className={`w-full min-h-[42px] px-2.5 sm:px-3 py-2 rounded-xl border text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer box-border ${
              isPrivateSession
                ? 'bg-[#1B4D3E] text-[#F4C430] border-[#1B4D3E]'
                : 'bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#111827] dark:text-[#F3F4F6] border-slate-200/80 dark:border-slate-800'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#D4AF37]" aria-hidden="true" />
            <span className="whitespace-nowrap">
              {isPrivateSession
                ? 'Session privée active'
                : 'Session privée'}
            </span>
          </button>
        </div>
      </div>

      {isPrivateSession && (
        <div
          role="status"
          className="bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1F4A37] text-[#1B4D3E] dark:text-[#6EE7B7] rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center gap-2"
        >
          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Sécurité active :</strong> Vos échanges en session privée ne sont ni enregistrés dans l’historique persistant (localStorage) ni partagés dans le cache serveur.
          </span>
        </div>
      )}

      {/* Conteneur mobile d'envoi d'aide avec saisie robuste Android */}
      <div className="flex flex-col gap-2.5 max-w-full w-full box-border">
        <label htmlFor="ai-prompt-input" className="sr-only">
          Votre question pour AFRI IA
        </label>
        <textarea
          id="ai-prompt-input"
          rows={3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void sendMessage();
            }
          }}
          placeholder="Posez votre question à AFRI IA..."
          className="w-full min-h-[84px] max-h-[160px] px-3.5 py-3 bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-sm text-[#111827] dark:text-[#F3F4F6] resize-none whitespace-pre-wrap break-words box-border"
        />

        <div className="flex flex-row items-center justify-end gap-2 w-full max-w-full box-border">
          {recording && (
            <button
              type="button"
              onClick={cancelRecording}
              className="mr-auto px-3 py-2 min-h-[44px] bg-[#FEF2F2] dark:bg-[#2C1414] hover:bg-[#FEE2E2] dark:hover:bg-[#3B1919] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D] text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors box-border"
              title="Interrompre la dictée"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Annuler</span>
            </button>
          )}

          {transcribing && (
            <div className="mr-auto text-xs font-semibold text-[#1B4D3E] dark:text-[#6EE7B7] animate-pulse inline-flex items-center gap-1.5 truncate">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>Transcription audio...</span>
            </div>
          )}

          <button
            type="button"
            onClick={toggleRecording}
            disabled={transcribing}
            aria-label="Dicter la question au micro"
            className={`px-3.5 py-2.5 min-h-[44px] border rounded-xl inline-flex items-center justify-center cursor-pointer transition-colors shrink-0 box-border ${
              recording
                ? 'bg-[#D97706] text-white border-[#D97706] animate-pulse'
                : 'bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#1B4D3E] dark:text-[#F4C430] border-slate-200/80 dark:border-slate-800'
            }`}
            title={recording ? 'Arrêter la dictée' : 'Dicter au micro'}
          >
            {recording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => void sendMessage()}
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 min-h-[44px] bg-[#1B4D3E] hover:bg-[#14532d] disabled:opacity-50 text-white border border-[#1B4D3E] font-semibold text-xs sm:text-sm rounded-xl inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 box-border"
          >
            <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Envoyer</span>
          </button>
        </div>
      </div>

      {/* Orientation rapide vers d'autres modules */}
      <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
        <span>Passerelles directes :</span>
        <button
          type="button"
          onClick={() => onOpenModule('africa-voice')}
          className="inline-flex items-center gap-1 font-semibold text-[#1B4D3E] dark:text-[#F4C430] hover:underline cursor-pointer"
        >
          <span>AFRI VOICE</span>
          <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onOpenModule('africa-business')}
          className="inline-flex items-center gap-1 font-semibold text-[#1B4D3E] dark:text-[#F4C430] hover:underline cursor-pointer"
        >
          <span>AFRI BUSINESS</span>
          <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onOpenModule('africa-learn')}
          className="inline-flex items-center gap-1 font-semibold text-[#1B4D3E] dark:text-[#F4C430] hover:underline cursor-pointer"
        >
          <span>AFRI LEARN</span>
          <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
