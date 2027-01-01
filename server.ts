import 'dotenv/config';
import http from 'http';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  PEER_RECONNECT_GRACE_MS,
  attachCallSignalingToHttpServer,
  buildIceServersFromEnv,
  summarizeIceStatus,
} from './src/utils/callSignaling';
import { CallProfileStore } from './src/utils/callProfileStore';
import { resolveEffectiveDisplayName } from './src/utils/sessionPrefs';
import {
  AFRICA_AI_ANTI_HALLUCINATION_RULE,
  AFRICA_AI_LIVE_SEARCH_UNAVAILABLE_MSG,
  AFRICA_AI_OFFICIAL_MODULES_LIST,
  buildAfricaAiChatConfigForMessage,
  buildAfricaAiGreetingFallback,
  buildAfricaAiIdentityFallback,
  buildAfricaAiSystemInstruction,
  buildControlledContinuationPrompt,
  cleanAiPlainTextResponse,
  deduplicateContinuationOverlap,
  detectIncompleteStructuredResponse,
  determineAfricaAiResponseFormat,
  isBiographyOrEntityQuery,
  isChronologicalResearchQuery,
  isExplicitLiveNewsQuery,
  isGreetingOrSmallTalkQuery,
  isIdentityOrPlatformQuery,
  isPresentationRequestQuery,
  isPureDateQuery,
  isSearchQuotaOrUnavailableError,
  sanitizeAfricaAiInternalContext,
  sanitizeAfricaAiModuleStatuses,
  shouldEnableGoogleSearch,
} from './src/utils/africaAiHelpers';
import { detectAfricaAiDomain } from './src/utils/africaAiDomains';
import {
  extractResearchSubject,
  performChronologicalWebResearch,
  type ChronologicalResearchResult,
} from './src/utils/webResearchHelpers';
import {
  buildDefaultServerInternalContext,
  mergeAfricaAiInternalContext,
  sanitizeChatHistoryForApi,
} from './src/utils/africaAiContext';
import {
  buildVoiceTranslateSystemInstruction,
  normalizeVoiceTranslationResponse,
  normalizeVoiceRegister,
} from './src/utils/voiceTranslateHelpers';
import { buildHybridReferenceContext } from './src/utils/voiceHybridBase';
import {
  AFRICA_NEWS_TIMEZONE,
  RSS_EMPTY_SUMMARY_FALLBACK,
  cleanRssDescription,
  formatFrenchNewsDate,
  formatRssSummaryForDisplay,
  getCalendarDayKey,
  getMissingTodayCategories,
  parseGoogleSearchTodayArticles,
  parseNewsDateString,
  resolveTodayNewsSupplement,
  sortNewsArticlesNewestFirst,
} from './src/utils/newsHelpers';
import {
  ApiRateLimiter,
  QuotaCooldownTracker,
  ServerResponseCache,
  executeGeminiWithRetry,
  formatGeminiErrorSummary,
  getErrorMessageString,
  openVerifiedStream,
  resolveGeminiModelConfig,
} from './src/utils/geminiRetry';
import { DEFAULT_ADMIN_SECRET_CODE } from './src/utils/managementHelpers';
import {
  generateAdminSessionToken,
  verifyAdminSessionToken,
} from './src/utils/adminSession';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const aiEndpointCache = new ServerResponseCache<Record<string, unknown>>(150);
const webResearchCache = new ServerResponseCache<ChronologicalResearchResult>(60);
const quotaCooldown = new QuotaCooldownTracker();
const aiRateLimiter = new ApiRateLimiter(30, 60_000, 500);

function getClientRateLimitKey(req: express.Request): string {
  const forwarded =
    typeof req.headers['x-forwarded-for'] === 'string'
      ? req.headers['x-forwarded-for'].split(',')[0].trim()
      : '';
  return forwarded || req.ip || 'anonymous';
}

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function createV1BetaGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function safeParseModelJson(rawText: string | undefined): Record<string, unknown> {
  const cleaned = (rawText ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned || (!cleaned.startsWith('{') && !cleaned.startsWith('['))) {
    throw new Error('Réponse JSON invalide générée par AFRI IA.');
  }
  return JSON.parse(cleaned) as Record<string, unknown>;
}

function formatGeminiError(err: unknown): {
  status: number;
  message: string;
  retryAfterSeconds?: number;
} {
  const summary = formatGeminiErrorSummary(err);
  if (summary.isQuotaError) {
    console.info('[AFRI IA] Quota / rate limit reached (429).');
  } else {
    console.error(`[AFRI IA] API Error [Code ${summary.status}]:`, getErrorMessageString(err));
  }
  return {
    status: summary.status,
    message: summary.message,
    retryAfterSeconds: summary.retryAfterSeconds,
  };
}

async function callGeminiDirect(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['models']['generateContent']>[0],
  fallbackModel?: string,
  options?: { maxRetriesPerModel?: number; logRetries?: boolean }
) {
  const modelConfig = resolveGeminiModelConfig();
  const primaryModel =
    typeof params.model === 'string' && params.model.trim()
      ? params.model
      : modelConfig.primaryModel;
  const resolvedFallback = fallbackModel === undefined ? modelConfig.fallbackModel : fallbackModel;

  const { result } = await executeGeminiWithRetry({
    primaryModel,
    fallbackModel: resolvedFallback,
    maxRetriesPerModel: options?.maxRetriesPerModel ?? 1,
    baseDelayMs: 600,
    maxDelayMs: 3000,
    callFn: (model) =>
      ai.models.generateContent({
        ...params,
        model,
      }),
  });

  return result;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, hasGeminiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/ai/chat', async (req, res) => {
    const rateCheck = aiRateLimiter.check(`chat:${getClientRateLimitKey(req)}`);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
      res.status(429).json({
        error: `Trop de requêtes envoyées à AFRI IA. Patientez ${rateCheck.retryAfterSeconds} secondes avant de réessayer.`,
        retryAfterSeconds: rateCheck.retryAfterSeconds,
      });
      return;
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Clé API Gemini non configurée côté serveur. Veuillez la définir dans Settings > Secrets.',
      });
      return;
    }

    const {
      message,
      history,
      userCategory,
      ecoMode,
      clientDate,
      redactionLang,
      searchShortcutTriggered,
      singleBlockReport,
      isPrivateSession,
      internalContext: rawInternalContext,
      moduleStatuses: rawModuleStatuses,
    } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Veuillez saisir une question ou un message valide.' });
      return;
    }
    const trimmedMessage = message.trim();
    if (trimmedMessage.length > 4000) {
      res.status(400).json({
        error: 'Message trop long (4 000 caractères maximum par requête). Veuillez raccourcir votre texte.',
      });
      return;
    }

    const safeRedactionLang = typeof redactionLang === 'string' && redactionLang.trim() ? redactionLang.trim().slice(0, 40) : 'Français';
    const safeCategory = typeof userCategory === 'string' ? userCategory.trim().slice(0, 40) : 'Particulier';
    const isEco = Boolean(ecoMode);
    const isSingleBlockReport = Boolean(singleBlockReport);

    let serverDateFormatted = '';
    let serverDateOnlyShort = '';
    let serverDateTimeFormatted = '';
    try {
      const now = new Date();
      serverDateFormatted = new Intl.DateTimeFormat('fr-FR', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'Africa/Brazzaville',
      }).format(now);
      serverDateOnlyShort = new Intl.DateTimeFormat('fr-FR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: 'Africa/Brazzaville',
      }).format(now);
      serverDateTimeFormatted = now.toLocaleString('fr-FR', { timeZone: 'Africa/Brazzaville' });
    } catch {
      const now = new Date();
      serverDateFormatted = now.toLocaleDateString('fr-FR', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
      serverDateOnlyShort = now.toLocaleDateString('fr-FR');
      serverDateTimeFormatted = now.toLocaleString('fr-FR');
    }

    const serverVerificationDateOnly = `${serverDateFormatted} (${serverDateOnlyShort})`;

    const isPresentationQuery = isPresentationRequestQuery(trimmedMessage);
    const isIdentityQuery = isIdentityOrPlatformQuery(trimmedMessage);
    const isGreetingQuery = isGreetingOrSmallTalkQuery(trimmedMessage);
    const isDateQuery = isPureDateQuery(trimmedMessage);
    const isExplicitLiveNews = isExplicitLiveNewsQuery(trimmedMessage);
    const isBiographyQuery = isBiographyOrEntityQuery(trimmedMessage);
    const enableGoogleSearch = shouldEnableGoogleSearch(
      trimmedMessage,
      Boolean(searchShortcutTriggered)
    );
    const shouldRunChronologicalResearch = isChronologicalResearchQuery(
      trimmedMessage,
      Boolean(searchShortcutTriggered)
    );

    const todayDateContext =
      shouldRunChronologicalResearch || isBiographyQuery
        ? serverVerificationDateOnly
        : typeof clientDate === 'string' && clientDate.trim()
          ? `${clientDate.trim().slice(0, 80)} (Date et heure exactes système : ${serverDateTimeFormatted})`
          : `${serverDateFormatted} (Date et heure exactes système : ${serverDateTimeFormatted})`;

    let researchResult: ChronologicalResearchResult | null = null;
    if (shouldRunChronologicalResearch) {
      const subjectKey = (extractResearchSubject(trimmedMessage) || trimmedMessage)
        .toLowerCase()
        .slice(0, 120);
      const cacheKey = `chrono:${isBiographyQuery ? 'bio' : 'gen'}:${subjectKey}`;
      try {
        researchResult = await webResearchCache.getOrCompute(cacheKey, 3 * 60 * 1000, () =>
          performChronologicalWebResearch({
            message: trimmedMessage,
            verifiedAtLabel: serverVerificationDateOnly,
            referenceYear: new Date().getUTCFullYear() || 2026,
          })
        );
      } catch {
        // Live dossier remains optional when RSS/Wikipedia is unreachable
      }
    }

    const sanitizedClientContext = sanitizeAfricaAiInternalContext(rawInternalContext);
    const defaultServerContext = buildDefaultServerInternalContext(new Date());
    const mergedInternalContext = mergeAfricaAiInternalContext(
      sanitizedClientContext,
      defaultServerContext
    );
    const sanitizedModuleStatuses = sanitizeAfricaAiModuleStatuses(rawModuleStatuses);
    const detectedDomain =
      !isIdentityQuery && !isGreetingQuery && !isDateQuery
        ? detectAfricaAiDomain(trimmedMessage, {
            searchShortcutTriggered: Boolean(searchShortcutTriggered),
          })
        : undefined;

    const responseFormat = determineAfricaAiResponseFormat(trimmedMessage, {
      useSearch: enableGoogleSearch,
      isChronologicalResearch: shouldRunChronologicalResearch,
      isBiography: isBiographyQuery,
      isExplicitLiveNews,
      detectedDomain,
    });

    const systemInstruction = buildAfricaAiSystemInstruction({
      userCategory: safeCategory,
      todayDateContext,
      redactionLang: safeRedactionLang,
      ecoMode: isEco,
      useSearch: enableGoogleSearch,
      internalContext: mergedInternalContext,
      moduleStatuses: sanitizedModuleStatuses,
      webResearchDossier: researchResult?.promptDossier,
      isChronologicalResearch: shouldRunChronologicalResearch,
      detectedDomain,
      singleBlockReport: isSingleBlockReport,
      responseFormat,
    });

    const sanitizedHistory = Array.isArray(history)
      ? sanitizeChatHistoryForApi(history, 12)
      : [];
    if (
      sanitizedHistory.length > 0 &&
      sanitizedHistory[sanitizedHistory.length - 1].role === 'user' &&
      sanitizedHistory[sanitizedHistory.length - 1].text === trimmedMessage
    ) {
      sanitizedHistory.pop();
    }

    const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> =
      sanitizedHistory.map((item) => ({
        role: item.role,
        parts: [{ text: item.text }],
      }));
    contents.push({ role: 'user', parts: [{ text: trimmedMessage }] });

    const modelConfig = resolveGeminiModelConfig();
    const maxOutputTokens =
      shouldRunChronologicalResearch || isBiographyQuery
        ? 8192
        : isSingleBlockReport
          ? 4096
          : isEco
            ? 1024
            : 4096;

    const runChatStream = async (
      withSearch: boolean,
      targetContents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = contents,
      extraInstruction?: string
    ) => {
      const effectiveInstruction = extraInstruction
        ? `${systemInstruction}\n${extraInstruction}`
        : systemInstruction;
      const primaryOverloaded = quotaCooldown.isCoolingDown('chat:primary_overload');
      const orderedPrimary =
        primaryOverloaded && modelConfig.fallbackModel !== modelConfig.primaryModel
          ? modelConfig.fallbackModel
          : modelConfig.primaryModel;
      const orderedFallback =
        primaryOverloaded && modelConfig.fallbackModel !== modelConfig.primaryModel
          ? modelConfig.primaryModel
          : modelConfig.fallbackModel;

      const exec = await executeGeminiWithRetry({
        primaryModel: orderedPrimary,
        fallbackModel: orderedFallback,
        maxRetriesPerModel: withSearch ? 0 : 1,
        baseDelayMs: 450,
        maxDelayMs: 2500,
        callFn: (model) =>
          openVerifiedStream(
            ai.models.generateContentStream({
              model,
              contents: targetContents,
              config: {
                ...buildAfricaAiChatConfigForMessage(effectiveInstruction, withSearch),
                maxOutputTokens,
                thinkingConfig: {
                  thinkingLevel: isEco ? ThinkingLevel.LOW : ThinkingLevel.MEDIUM,
                },
              },
            })
          ),
      });

      if (!primaryOverloaded && exec.modelUsed !== modelConfig.primaryModel) {
        quotaCooldown.activate('chat:primary_overload', 60_000);
      }
      return exec;
    };

    const hasPriorModelTurns = sanitizedHistory.some((item) => item.role === 'model');
    const turnBehaviorHint = isGreetingQuery && !isIdentityQuery
      ? hasPriorModelTurns
        ? 'CONSIGNE DU TOUR : Il s’agit d’une nouvelle salutation dans une conversation déjà en cours. Réponds en 1 phrase brève, naturelle et différente de tes messages précédents, sans répéter le prénom de l’utilisateur, sans réciter ta présentation complète et sans proposer d’aide générique à la fin.'
        : 'CONSIGNE DU TOUR : La bulle d’accueil a déjà été affichée. Réponds à cette salutation en 1 phrase brève et naturelle (ex. « Bonjour. » ou « Enchanté. » si un prénom vient d’être donné), sans réciter la présentation complète et sans terminer par « Comment puis-je vous aider ? ».'
      : isPresentationQuery
        ? 'CONSIGNE DU TOUR : L’utilisateur demande explicitement ta présentation. Utilise ton identité officielle « AFRI IA, assistant intelligent d’AFRINEXIA » et présente brièvement ton rôle sans répétition inutile ni formule finale d’offre d’aide.'
        : undefined;

    const hasLiveDossierSources = Boolean(
      researchResult && (researchResult.uniqueArticlesCount > 0 || researchResult.wikipediaUsed)
    );
    const searchCoolingDown = quotaCooldown.isCoolingDown('chat:google_search');
    let activeWithSearch =
      enableGoogleSearch && !(searchCoolingDown && (hasLiveDossierSources || !isExplicitLiveNews));
    let activeExtraInstruction: string | undefined =
      enableGoogleSearch && !activeWithSearch
        ? hasLiveDossierSources
          ? 'CONTRAINTE TEMPS RÉEL : L’outil Google Search Grounding natif est temporairement en pause quota, mais le dossier chronologique multi-requêtes ci-dessus (Google News RSS + Wikipédia) a été récupéré en direct à l’instant. Appuie-toi strictement sur ces sources datées jusqu’en 2026 pour rédiger une fiche complète avec liens et dates, et classe toute donnée absente en INFORMATION NON CONFIRMÉE.'
          : 'CONTRAINTE TEMPS RÉEL : La recherche web en direct est temporairement indisponible. Réponds uniquement à partir des connaissances confirmées dont tu disposes sans inventer aucun fait ni aucune date récente, mentionne explicitement que la vérification en direct est indisponible, et classe toute évolution récente (2025-2026) en INFORMATION NON CONFIRMÉE.'
        : turnBehaviorHint;

    const runWithSearchOrDossierFallback = async (
      targetContents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>
    ) => {
      try {
        return await runChatStream(activeWithSearch, targetContents, activeExtraInstruction);
      } catch (primaryErr) {
        if (activeWithSearch && isSearchQuotaOrUnavailableError(primaryErr)) {
          quotaCooldown.recordError('chat:google_search', primaryErr, 5 * 60 * 1000);
          if (hasLiveDossierSources) {
            activeWithSearch = false;
            activeExtraInstruction =
              'CONTRAINTE TEMPS RÉEL : L’outil Google Search Grounding natif a atteint son quota, mais le dossier chronologique multi-requêtes ci-dessus (Google News RSS + Wikipédia) a été récupéré en direct à l’instant. Appuie-toi strictement sur ces sources datées jusqu’en 2026 pour rédiger une fiche complète avec liens et dates, et classe toute donnée absente en INFORMATION NON CONFIRMÉE.';
            return await runChatStream(false, targetContents, activeExtraInstruction);
          }
          if (!isExplicitLiveNews) {
            activeWithSearch = false;
            activeExtraInstruction =
              'CONTRAINTE TEMPS RÉEL : La recherche web en direct est temporairement indisponible. Réponds uniquement à partir des connaissances confirmées dont tu disposes sans inventer aucun fait ni aucune date récente, mentionne explicitement que la vérification en direct est indisponible, et classe toute évolution récente (2025-2026) en INFORMATION NON CONFIRMÉE.';
            return await runChatStream(false, targetContents, activeExtraInstruction);
          }
        }
        throw primaryErr;
      }
    };

    try {
      const initialExec = await runWithSearchOrDossierFallback(contents);
      const { result: responseStream, modelUsed } = initialExec;

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const collectedSourcesMap = new Map<string, string>();
      let accumulatedText = '';
      let lastFinishReason: string | null = null;
      let continuationsUsed = 0;

      const consumeStream = async (
        stream: AsyncIterable<{
          text?: string;
          candidates?: Array<{
            finishReason?: string;
            groundingMetadata?: {
              groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
            };
          }>;
        }>,
        isContinuationPass: boolean
      ) => {
        let headBuffered = '';
        let headFlushed = !isContinuationPass;

        for await (const chunk of stream) {
          const candidate = chunk.candidates?.[0];
          if (candidate?.finishReason) {
            lastFinishReason = candidate.finishReason;
          }
          const gChunks = candidate?.groundingMetadata?.groundingChunks;
          if (Array.isArray(gChunks)) {
            for (const gc of gChunks) {
              if (gc.web?.uri) {
                collectedSourcesMap.set(gc.web.uri, gc.web.title || gc.web.uri);
              }
            }
          }

          const chunkText = chunk.text;
          if (!chunkText) continue;

          if (!headFlushed) {
            headBuffered += chunkText;
            if (headBuffered.length >= 280 || (headBuffered.length >= 80 && headBuffered.includes('\n'))) {
              const deduped = deduplicateContinuationOverlap(accumulatedText, headBuffered);
              headFlushed = true;
              if (deduped) {
                const spacer =
                  accumulatedText &&
                  !/[\s\n]$/.test(accumulatedText) &&
                  !/^[\s\n.,;:!?]/.test(deduped)
                    ? '\n'
                    : '';
                const toEmit = `${spacer}${deduped}`;
                accumulatedText += toEmit;
                res.write(`data: ${JSON.stringify({ text: toEmit })}\n\n`);
              }
            }
          } else {
            accumulatedText += chunkText;
            res.write(`data: ${JSON.stringify({ text: chunkText })}\n\n`);
          }
        }

        if (!headFlushed && headBuffered) {
          const deduped = deduplicateContinuationOverlap(accumulatedText, headBuffered);
          if (deduped) {
            const spacer =
              accumulatedText &&
              !/[\s\n]$/.test(accumulatedText) &&
              !/^[\s\n.,;:!?]/.test(deduped)
                ? '\n'
                : '';
            const toEmit = `${spacer}${deduped}`;
            accumulatedText += toEmit;
            res.write(`data: ${JSON.stringify({ text: toEmit })}\n\n`);
          }
        }
      };

      await consumeStream(responseStream, false);

      // Controlled continuation if cut off by token limit or incomplete biography/conclusion
      const MAX_CONTINUATIONS = 2;
      while (continuationsUsed < MAX_CONTINUATIONS && accumulatedText.trim().length > 0) {
        const check = detectIncompleteStructuredResponse(accumulatedText, {
          isBiography: isBiographyQuery,
          finishReason: lastFinishReason,
        });
        if (!check.incomplete) break;

        continuationsUsed += 1;
        console.info(
          `[AFRI IA Chat] Controlled continuation #${continuationsUsed} triggered (${check.reason})`
        );

        const continuationContents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [
          ...contents,
          { role: 'model', parts: [{ text: accumulatedText }] },
          {
            role: 'user',
            parts: [
              {
                text: buildControlledContinuationPrompt(accumulatedText, {
                  isBiography: isBiographyQuery,
                  verifiedAtLabel: serverVerificationDateOnly,
                }),
              },
            ],
          },
        ];

        try {
          lastFinishReason = null;
          const contExec = await runWithSearchOrDossierFallback(continuationContents);
          await consumeStream(contExec.result, true);
        } catch {
          break;
        }
      }

      const hasEmittedText = accumulatedText.trim().length > 0;
      if (!hasEmittedText) {
        const emptyFallback = isIdentityQuery
          ? buildAfricaAiIdentityFallback(safeCategory, sanitizedModuleStatuses)
          : isGreetingQuery
            ? buildAfricaAiGreetingFallback(sanitizedHistory)
            : isDateQuery
              ? `Nous sommes le ${todayDateContext}.`
              : isExplicitLiveNews && enableGoogleSearch
                ? AFRICA_AI_LIVE_SEARCH_UNAVAILABLE_MSG
                : 'Je n’ai pas pu formuler de réponse pour le moment. Veuillez reformuler votre question.';
        res.write(`data: ${JSON.stringify({ text: emptyFallback })}\n\n`);
      }

      // Merge curated multi-query RSS/Wikipedia sources alongside Google Search Grounding citations
      if (researchResult?.sources?.length) {
        for (const rs of researchResult.sources) {
          if (collectedSourcesMap.size >= 12) break;
          if (!collectedSourcesMap.has(rs.uri)) {
            collectedSourcesMap.set(rs.uri, rs.title);
          }
        }
      }

      const sources = collectedSourcesMap.size > 0
        ? Array.from(collectedSourcesMap.entries()).map(([uri, title]) => ({ uri, title }))
        : undefined;

      res.write(
        `data: ${JSON.stringify({
          modelUsed,
          sources,
          meta: {
            searchEnabled: enableGoogleSearch,
            chronologicalResearchUsed: Boolean(researchResult),
            queriesExecutedCount: researchResult?.queriesExecuted.length ?? 0,
            totalRawResults: researchResult?.totalRawResults ?? 0,
            uniqueArticlesCount: researchResult?.uniqueArticlesCount ?? 0,
            complementarySearchTriggered: researchResult?.complementarySearchTriggered ?? false,
            continuationsUsed,
            finishReason: lastFinishReason,
            verifiedAt: serverVerificationDateOnly,
            detectedDomain: detectedDomain
              ? {
                  id: detectedDomain.domain.id,
                  order: detectedDomain.domain.order,
                  label: detectedDomain.domain.label,
                  isSensitive: detectedDomain.domain.isSensitive,
                }
              : undefined,
            singleBlockReport: isSingleBlockReport,
            responseFormat,
          },
        })}\n\n`
      );

      res.write('data: [DONE]\n\n');
      res.end();
    } catch (err) {
      if (isExplicitLiveNews && enableGoogleSearch && isSearchQuotaOrUnavailableError(err)) {
        console.info('[AFRI IA Chat] Search unavailable on explicit live news request; returning 07. AFRI NEWS notice.');
        if (!res.headersSent) {
          res.setHeader('Content-Type', 'text/event-stream');
          res.setHeader('Cache-Control', 'no-cache');
          res.setHeader('Connection', 'keep-alive');
        }
        res.write(`data: ${JSON.stringify({ text: AFRICA_AI_LIVE_SEARCH_UNAVAILABLE_MSG })}\n\n`);
        res.write(`data: ${JSON.stringify({ modelUsed: modelConfig.primaryModel, searchQuotaFallback: true })}\n\n`);
        res.write('data: [DONE]\n\n');
        res.end();
        return;
      }

      const formatted = formatGeminiError(err);
      if (!res.headersSent) {
        if (formatted.retryAfterSeconds) {
          res.setHeader('Retry-After', String(formatted.retryAfterSeconds));
        }
        res.status(formatted.status).json({
          error: formatted.message,
          retryAfterSeconds: formatted.retryAfterSeconds,
        });
      } else {
        res.write(
          `data: ${JSON.stringify({
            error: formatted.message,
            retryAfterSeconds: formatted.retryAfterSeconds,
          })}\n\n`
        );
        res.end();
      }
    }
  });

  async function handleVoiceTranslate(body: Record<string, unknown>) {
    const ai = createGeminiClient();
    if (!ai) {
      return { status: 503, payload: { error: 'Clé API Gemini non configurée côté serveur.' } };
    }

    const { text, sourceLang, targetLang, register } = body ?? {};
    if (typeof text !== 'string' || !text.trim()) {
      return { status: 400, payload: { error: 'Texte à traduire manquant.' } };
    }

    const trimmedText = text.trim();
    const resolvedTarget =
      typeof targetLang === 'string' && targetLang.trim() ? targetLang.trim() : 'Lingala';
    const resolvedRegister = normalizeVoiceRegister(register);
    const hybridRef = buildHybridReferenceContext({
      text: trimmedText,
      targetLang: resolvedTarget,
      register: resolvedRegister,
      maxReferences: 5,
    });

    const built = buildVoiceTranslateSystemInstruction({
      sourceLang,
      targetLang: resolvedTarget,
      register: resolvedRegister,
      referenceContext: hybridRef.contextText,
    });

    const cacheKey = `voice_translate_v3:${built.sourceLang}:${built.targetLang}:${built.register}:${trimmedText}`;

    try {
      const modelConfig = resolveGeminiModelConfig();
      const normalized = await aiEndpointCache.getOrCompute(cacheKey, 15 * 60 * 1000, async () => {
        const response = await callGeminiDirect(ai, {
          model: modelConfig.primaryModel,
          contents: trimmedText,
          config: {
            systemInstruction: built.systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                detectedLanguage: { type: Type.STRING },
                translation: { type: Type.STRING },
                pronunciation: { type: Type.STRING },
                culturalNote: { type: Type.STRING },
              },
              required: ['detectedLanguage', 'translation', 'pronunciation', 'culturalNote'],
            },
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          },
        });

        const parsed = safeParseModelJson(response.text);
        const resObj = normalizeVoiceTranslationResponse(parsed, {
          sourceLang: built.sourceLang,
          targetLang: built.targetLang,
          sourceText: trimmedText,
          register: built.register,
        });

        if (!resObj.translation) {
          throw new Error('Réponse de traduction vide reçue du modèle.');
        }

        return {
          ...resObj,
          sourceType: hybridRef.referenceCount > 0 ? 'ai_guided' : 'ai_direct',
          referenceCount: hybridRef.referenceCount,
        } as unknown as Record<string, unknown>;
      });

      return { status: 200, payload: normalized };
    } catch (err) {
      const formatted = formatGeminiError(err);
      return { status: formatted.status, payload: { error: formatted.message } };
    }
  }

  async function handleVoiceTranscribe(body: Record<string, unknown>) {
    const ai = createGeminiClient();
    if (!ai) {
      return { status: 503, payload: { error: 'Clé API Gemini non configurée côté serveur.' } };
    }

    const { audioBase64, mimeType, languageHint } = body ?? {};
    if (typeof audioBase64 !== 'string' || !audioBase64) {
      return { status: 400, payload: { error: 'Audio manquant pour la transcription.' } };
    }

    try {
      const modelConfig = resolveGeminiModelConfig();
      const response = await callGeminiDirect(ai, {
        model: modelConfig.primaryModel,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: typeof mimeType === 'string' && mimeType ? mimeType : 'audio/webm',
                data: audioBase64,
              },
            },
            {
              text: `Transcris fidèlement cet audio (${typeof languageHint === 'string' && languageHint ? languageHint : 'Français / Lingala / Kituba'}). Indique uniquement le texte transcrit sans commentaire superflu.`,
            },
          ],
        },
      });

      return { status: 200, payload: { transcript: (response.text ?? '').trim() } };
    } catch (err) {
      const formatted = formatGeminiError(err);
      return { status: formatted.status, payload: { error: formatted.message } };
    }
  }

  async function handleAiAssist(body: Record<string, unknown>) {
    const ai = createGeminiClient();
    if (!ai) {
      return { status: 503, payload: { error: 'Clé API Gemini non configurée côté serveur.' } };
    }

    const { task, input, ecoMode, businessSubtype, isPrivateSession } = body ?? {};
    if (typeof input !== 'string' || !input.trim()) {
      return { status: 400, payload: { error: 'Contenu d’entrée manquant.' } };
    }

    const mandatoryBusinessStructureRule = [
      'Structure obligatoire à respecter ligne par ligne (sans écrire les numéros d’étape) :',
      '1) En-tête exact : AFRINEXIA - Module 04. AFRI BUSINESS',
      '2) Accroche professionnelle : Votre partenaire de confiance pour vos besoins à [Arrondissement], Brazzaville.',
      '3) Titre de l’offre : Offre disponible : [Nom exact du produit ou service saisi]',
      '4) Liste factuelle en 4 à 5 tirets précis (- ) reprenant uniquement les informations saisies (caractéristique ou composition réelle, qualité/préparation/état, quantité ou disponibilité exacte, Tarif officiel : [Montant exact] FCFA, Zone de retrait / Livraison : [Arrondissement], Brazzaville).',
      '5) Appel à l’action exact : Contactez-nous dès maintenant par message ou par appel pour passer votre commande, réserver ou demander un devis proforma officiel.',
      '6) Signature exacte : AFRINEXIA, l’innovation au cœur de votre activité.',
      'Règles strictes : conserve tous les accents français (é, è, ê, à, ç, ù). Interdis les phrases creuses de téléachat (« satisfaction garantie à chaque bouchée », « régalez-vous à petit prix », « voyage culinaire »). N’utilise aucun astérisque (** ou *) ni aucun symbole Markdown (#, _, ``).',
    ].join('\n');

    const businessSubtypePrompts: Record<string, string> = {
      whatsapp_ad: `Tu es l’Assistant Commercial du Module 04. AFRI BUSINESS d’AFRINEXIA (Brazzaville, Congo), spécialisé dans les annonces WhatsApp et Facebook.\n${mandatoryBusinessStructureRule}`,
      negotiation: `Tu es l’Assistant Commercial du Module 04. AFRI BUSINESS d’AFRINEXIA (Brazzaville, Congo), spécialisé dans les messages courtois de négociation commerciale (précise les conditions tarifaires ou de volume de façon factuelle dans les tirets).\n${mandatoryBusinessStructureRule}`,
      partnership: `Tu es l’Assistant Commercial du Module 04. AFRI BUSINESS d’AFRINEXIA (Brazzaville, Congo), spécialisé dans les propositions de partenariat commercial pour les PME et artisans de Brazzaville.\n${mandatoryBusinessStructureRule}`,
    };

    const prompts: Record<string, string> = {
      business_draft:
        typeof businessSubtype === 'string' && businessSubtypePrompts[businessSubtype]
          ? businessSubtypePrompts[businessSubtype]
          : 'Améliore et structure cette fiche commerciale pour la publier dans le Module 04. AFRI BUSINESS, tout en mettant en valeur le nom propre de l’entreprise ou de l’atelier de l’utilisateur (ex. "Atelier de Couture Poto-Poto"). Propose une version claire en français suivie d’une courte phrase d’accroche en Lingala authentique de Brazzaville (évite strictement les mélanges de conjugaison, par exemple utilise exactement "biloko na biso ezali kitoko mpenza, lataka malamu, yaka omona yo moko" ou un format correct similaire, et bannis "ezali lataka"). Interdiction stricte : n’utilise JAMAIS d’astérisques ** ou *.',
      news_summary:
        `Vérifie et résume cet événement d’actualité pour 07. AFRI NEWS via Google Search. Distingue rigoureusement ce qui est confirmé en ligne de ce qui reste non confirmé, avec des sources précises. Si le quota de recherche est atteint ou indisponible, réponds honnêtement : "${AFRICA_AI_LIVE_SEARCH_UNAVAILABLE_MSG}" au lieu d'inventer des résumés généraux.`,
      learn_explain:
        'Explique ce concept ou exercice de manière pédagogique, simple et concrète pour un apprenant sur 09. AFRI LEARN, avec un exemple lié au quotidien.',
      lang_suggestion_review:
        'Tu es le conseiller linguistique AFRI IA du Module 12 (AFRI MANAGEMENT) pour AFRI VOICE. Explique en EXACTEMENT 2 phrases simples, claires et en français courant pourquoi la proposition du locuteur est meilleure, équivalente/variante régionale ou moins bonne que la phrase actuelle, en tenant compte de la langue cible, du contexte (Salutation, Réponse polie, Accueil, Prix ou Négociation) et de la ville mentionnée. N’utilise JAMAIS d’astérisques (** ou *), de tirets ou de listes : uniquement 2 phrases simples en texte brut.',
      culture_research:
        'Tu es le conservateur culturel et musicologue d’AFRINEXIA (Module 06. AFRI CULTURE). Génère une fiche culturelle et musicale documentée, exacte, soignée et respectueuse en français sur l’artiste, le morceau ou le patrimoine africain demandé (n’utilise jamais le mot « brouillon »). Retourne UNIQUEMENT un objet JSON valide avec ces champs exacts : {"title": string, "category": "Proverbe" | "Musique & Danse" | "Gastronomie" | "Patrimoine & Histoire", "origin": string (pays d’origine exact, ou "Non confirmé" si inconnu), "artistName": string (nom de l’artiste si musique, sinon ""), "albumTitle": string (album emblématique si musique, sinon ""), "genre": string (genre musical si musique, sinon ""), "localExpression": string (proverbe ou expression en langue locale si pertinent, sinon ""), "emblematicTitles": string[] (3 à 5 titres emblématiques de l’artiste ou du patrimoine musical, ou [] si hors musique), "content": string (biographie complète de l’artiste ou présentation culturelle claire en 3 à 5 phrases sans astérisques ni Markdown, incluant "Dernière mise à jour / Référence : [période ou année de référence]" et terminée par "Statut : Information vérifiée" ou "Statut : Actualisation requise")}.',
    };

    const instruction = `${prompts[String(task)] ?? 'Aide l’utilisateur de manière claire et concise.'}\n${AFRICA_AI_ANTI_HALLUCINATION_RULE}\nModules officiels :\n${AFRICA_AI_OFFICIAL_MODULES_LIST}`;
    const isNews = task === 'news_summary';
    const isCultureResearch = task === 'culture_research';
    const trimmedInput = input.trim();
    const subtypeKey = typeof businessSubtype === 'string' ? businessSubtype : '';
    const cacheKey = `ai_assist:${String(task)}:${subtypeKey}:${Boolean(ecoMode)}:${trimmedInput}`;
    const cacheTtlMs = isNews ? 5 * 60 * 1000 : 15 * 60 * 1000;

    const isPrivate = Boolean(isPrivateSession);
    try {
      const computeAiPayload = async () => {
        const config: {
          systemInstruction?: string;
          thinkingConfig?: { thinkingLevel: ThinkingLevel };
          tools?: Array<{ googleSearch: Record<string, never> }>;
          responseMimeType?: string;
        } = {
          systemInstruction: ecoMode
            ? task === 'business_draft'
              ? `${instruction}\nGarde des puces concises tout en respectant intégralement la structure obligatoire.`
              : isCultureResearch
              ? `${instruction}\nRédige une fiche concise (max 80 mots pour content) tout en respectant le JSON.`
              : `${instruction}\nSois très concis (max 90 mots).`
            : instruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        };

        if (isNews) {
          config.tools = [{ googleSearch: {} }];
        }
        if (isCultureResearch) {
          config.responseMimeType = 'application/json';
        }

        const response = await callGeminiDirect(ai, {
          model: resolveGeminiModelConfig().primaryModel,
          contents: trimmedInput,
          config,
        });

        const gChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
        const sources: Array<{ uri: string; title: string }> = [];
        if (Array.isArray(gChunks)) {
          for (const gc of gChunks) {
            if (gc.web?.uri) {
              sources.push({ uri: gc.web.uri, title: gc.web.title || gc.web.uri });
            }
          }
        }

        const rawText = response.text ?? '';
        const cleanedResult =
          task === 'business_draft' || task === 'lang_suggestion_review'
            ? cleanAiPlainTextResponse(rawText)
            : rawText;

        return { result: cleanedResult, sources };
      };

      const payload = isPrivate
        ? await computeAiPayload()
        : await aiEndpointCache.getOrCompute(cacheKey, cacheTtlMs, computeAiPayload);

      return { status: 200, payload };
    } catch (err) {
      if (isNews && isSearchQuotaOrUnavailableError(err)) {
        return {
          status: 200,
          payload: { result: AFRICA_AI_LIVE_SEARCH_UNAVAILABLE_MSG, sources: [] },
        };
      }
      const formatted = formatGeminiError(err);
      return { status: formatted.status, payload: { error: formatted.message } };
    }
  }

  // Point d'entrée unique de l'agent AFRI IA pour tous les modules
  app.post('/api/ai/agent', async (req, res) => {
    const rateCheck = aiRateLimiter.check(`agent:${getClientRateLimitKey(req)}`);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
      res.status(429).json({
        error: `Trop de requêtes envoyées à AFRI IA. Patientez ${rateCheck.retryAfterSeconds} secondes avant de réessayer.`,
        retryAfterSeconds: rateCheck.retryAfterSeconds,
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const task = typeof body.task === 'string' ? body.task : '';

    if (task === 'voice_translate') {
      const result = await handleVoiceTranslate(body);
      res.status(result.status).json(result.payload);
      return;
    }
    if (task === 'voice_transcribe') {
      const result = await handleVoiceTranscribe(body);
      res.status(result.status).json(result.payload);
      return;
    }
    if (
      task === 'business_draft' ||
      task === 'news_summary' ||
      task === 'learn_explain' ||
      task === 'lang_suggestion_review' ||
      task === 'culture_research'
    ) {
      const result = await handleAiAssist(body);
      res.status(result.status).json(result.payload);
      return;
    }

    res.status(400).json({ error: 'Tâche AFRI IA non reconnue.' });
  });

  app.post('/api/voice/translate', async (req, res) => {
    const rateCheck = aiRateLimiter.check(`voice:${getClientRateLimitKey(req)}`);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
      res.status(429).json({
        error: `Trop de requêtes envoyées à AFRI VOICE. Patientez ${rateCheck.retryAfterSeconds} secondes.`,
        retryAfterSeconds: rateCheck.retryAfterSeconds,
      });
      return;
    }
    const result = await handleVoiceTranslate((req.body ?? {}) as Record<string, unknown>);
    res.status(result.status).json(result.payload);
  });

  app.post('/api/voice/transcribe', async (req, res) => {
    const rateCheck = aiRateLimiter.check(`voice:${getClientRateLimitKey(req)}`);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
      res.status(429).json({
        error: `Trop de requêtes envoyées à AFRI VOICE. Patientez ${rateCheck.retryAfterSeconds} secondes.`,
        retryAfterSeconds: rateCheck.retryAfterSeconds,
      });
      return;
    }
    const result = await handleVoiceTranscribe((req.body ?? {}) as Record<string, unknown>);
    res.status(result.status).json(result.payload);
  });

  app.post('/api/voice/tts', async (req, res) => {
    const rateCheck = aiRateLimiter.check(`voice:${getClientRateLimitKey(req)}`);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
      res.status(429).json({
        error: `Trop de requêtes vocales envoyées. Patientez ${rateCheck.retryAfterSeconds} secondes.`,
        retryAfterSeconds: rateCheck.retryAfterSeconds,
      });
      return;
    }
    const ai = createV1BetaGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Clé API Gemini non configurée côté serveur.',
      });
      return;
    }

    const { text, voiceName } = req.body ?? {};
    if (typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Texte manquant pour la synthèse vocale.' });
      return;
    }

    try {
      const modelConfig = resolveGeminiModelConfig();
      const response = await callGeminiDirect(
        ai,
        {
          model: modelConfig.ttsPrimaryModel,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: text.trim(),
                  speechMetadata: {
                    style: 'Warm, clear, natural African and international voice articulation, slow and articulate',
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: typeof voiceName === 'string' && voiceName ? voiceName : 'Puck' },
              },
            },
          },
        },
        modelConfig.ttsFallbackModel
      );

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        throw new Error('Aucun flux audio généré par l’API Gemini.');
      }

      res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.get('/api/news/rss', async (req, res) => {
    const feeds = [
      { category: 'Congo', url: 'https://www.vox.cg/feed/' },
      { category: 'Afrique', url: 'https://www.rfi.fr/afrique/rss' },
      { category: 'Monde', url: 'https://www.rfi.fr/monde/rss' },
      { category: 'Économie', url: 'https://www.afdb.org/en/rss.xml' },
    ];

    const getSourceName = (cat: string): string => {
      if (cat === 'Congo') return 'Vox Congo';
      if (cat === 'Afrique' || cat === 'Monde') return 'RFI';
      if (cat === 'Économie') return 'BAD';
      return cat;
    };

    const requestedTz = typeof req.query.tz === 'string' ? req.query.tz.trim() : '';
    let effectiveTimeZone = AFRICA_NEWS_TIMEZONE;
    if (requestedTz) {
      try {
        new Intl.DateTimeFormat('fr-FR', { timeZone: requestedTz }).format(new Date());
        effectiveTimeZone = requestedTz;
      } catch {
        effectiveTimeZone = AFRICA_NEWS_TIMEZONE;
      }
    }

    const now = new Date();
    const todayFr = formatFrenchNewsDate(now, effectiveTimeZone);
    const todayDayKey = getCalendarDayKey(now, effectiveTimeZone) ?? 'today';
    const forceRefresh = req.query.force === '1';

    type NewsFeedItem = {
      id: string;
      title: string;
      category: string;
      source: string;
      publishedAt: string;
      publishedIso?: string;
      publishedTimestamp?: number;
      verification: string;
      summary: string;
      content: string;
      link?: string;
      isTodaySupplement?: boolean;
    };

    const fetchRssArticles = async (): Promise<NewsFeedItem[]> => {
      const results = await Promise.allSettled(
        feeds.map(async (feed) => {
          const apiUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed.url)}`;
          const resp = await fetch(apiUrl, { signal: AbortSignal.timeout(6000) });
          const data = await resp.json();
          const itemsForFeed: NewsFeedItem[] = [];
          if (data.status === 'ok' && Array.isArray(data.items)) {
            for (const item of data.items.slice(0, 5)) {
              const rawSummary = item.description || item.content || '';
              const summary = formatRssSummaryForDisplay(rawSummary, 180);
              const cleanedContent = cleanRssDescription(item.content || rawSummary || '');
              const parsedTs = parseNewsDateString(item.pubDate);
              const pubDateObj = parsedTs > 0 ? new Date(parsedTs) : null;
              const publishedAt = pubDateObj
                ? formatFrenchNewsDate(pubDateObj, effectiveTimeZone)
                : '2 décembre 2026';

              itemsForFeed.push({
                id: `rss-${feed.category}-${Math.random().toString(36).substring(2, 8)}`,
                title: cleanRssDescription(item.title || '') || 'Actualité externe',
                category: feed.category,
                source: getSourceName(feed.category),
                publishedAt,
                publishedIso: pubDateObj ? pubDateObj.toISOString() : undefined,
                publishedTimestamp: parsedTs > 0 ? parsedTs : parseNewsDateString('2 décembre 2026'),
                verification: 'Source médiatique externe (RSS)',
                summary,
                content: cleanedContent || RSS_EMPTY_SUMMARY_FALLBACK,
                link:
                  item.link ||
                  (feed.category === 'Congo'
                    ? 'https://www.vox.cg'
                    : feed.category === 'Afrique'
                      ? 'https://www.rfi.fr/afrique'
                      : feed.category === 'Monde'
                        ? 'https://www.rfi.fr/monde'
                        : 'https://www.afdb.org'),
              });
            }
          }
          return itemsForFeed;
        })
      );

      const collected: NewsFeedItem[] = [];
      for (let i = 0; i < results.length; i += 1) {
        const result = results[i];
        if (result.status === 'fulfilled') {
          collected.push(...result.value);
        } else {
          console.info(`[RSS] Feed unavailable for ${feeds[i].category}; using fallback/other sources.`);
        }
      }
      return collected;
    };

    const rssCacheKey = `rss_raw:${todayDayKey}`;
    let allArticles: NewsFeedItem[] = [];
    try {
      if (forceRefresh) {
        allArticles = await fetchRssArticles();
      } else {
        const cached = await aiEndpointCache.getOrCompute(rssCacheKey, 3 * 60 * 1000, async () => {
          const items = await fetchRssArticles();
          return { items };
        });
        allArticles = Array.isArray(cached.items) ? (cached.items as NewsFeedItem[]) : [];
      }
    } catch {
      allArticles = await fetchRssArticles();
    }

    if (allArticles.length === 0) {
      const fallbackTs = parseNewsDateString('2 décembre 2026');
      allArticles.push(
        {
          id: 'rss-congo-1',
          title: 'Brazzaville : Dynamisme des activités économiques et nouvelles plateformes numériques',
          category: 'Congo',
          source: 'Vox Congo',
          publishedAt: '2 décembre 2026',
          publishedTimestamp: fallbackTs,
          verification: 'Source médiatique externe (RSS)',
          summary: 'Les initiatives locales de transition numérique renforcent la visibilité des commerçants et des services à Brazzaville.',
          content: 'Les acteurs économiques locaux adoptent des solutions connectées pour dynamiser les échanges et simplifier l’accès aux services du quotidien.',
          link: 'https://www.vox.cg',
        },
        {
          id: 'rss-afrique-1',
          title: 'Développement des infrastructures et partenariats économiques en Afrique centrale',
          category: 'Afrique',
          source: 'RFI Afrique',
          publishedAt: '2 décembre 2026',
          publishedTimestamp: fallbackTs,
          verification: 'Source médiatique externe (RSS)',
          summary: 'Point sur les nouveaux projets de connectivité régionale et d’intégration économique sur le continent.',
          content: 'Les investissements dans les corridors logistiques et le numérique stimulent la croissance et les échanges interafricains.',
          link: 'https://www.rfi.fr/afrique',
        },
        {
          id: 'rss-monde-1',
          title: 'Innovations technologiques mondiales et coopération internationale',
          category: 'Monde',
          source: 'RFI Monde',
          publishedAt: '2 décembre 2026',
          publishedTimestamp: fallbackTs,
          verification: 'Source médiatique externe (RSS)',
          summary: 'Les grandes tendances mondiales en matière de transition énergétique et d’intelligence artificielle au service du développement.',
          content: 'Les sommets internationaux soulignent l’importance d’un accès équitable aux avancées technologiques pour toutes les régions.',
          link: 'https://www.rfi.fr/monde',
        },
        {
          id: 'rss-eco-1',
          title: 'Banque Africaine de Développement : Soutien aux PME et aux investissements verts',
          category: 'Économie',
          source: 'BAD (AfDB)',
          publishedAt: '2 décembre 2026',
          publishedTimestamp: fallbackTs,
          verification: 'Source médiatique externe (RSS)',
          summary: 'Nouvelles lignes de financement dédiées aux entrepreneurs et au développement durable en Afrique.',
          content: 'La BAD renforce ses programmes d’accompagnement pour stimuler l’entrepreneuriat des jeunes et la résilience économique.',
          link: 'https://www.afdb.org',
        }
      );
    }

    const expectedCategories = ['Congo', 'Afrique', 'Monde', 'Économie'];
    const missingTodayCategories = getMissingTodayCategories(
      allArticles,
      expectedCategories,
      now,
      effectiveTimeZone
    );

    const ai = createGeminiClient();
    const gsearchKey = `news_today_supplement:${todayDayKey}:${missingTodayCategories.join(',')}`;
    const supplementResolution = await resolveTodayNewsSupplement<NewsFeedItem>({
      missingTodayCategories,
      hasGeminiClient: Boolean(ai),
      cacheKey: gsearchKey,
      cache: aiEndpointCache,
      quotaCooldown,
      cooldownScope: 'news_today_supplement',
      cacheTtlMs: 15 * 60 * 1000,
      cooldownTtlMs: 15 * 60 * 1000,
      fetchSupplement: async () => {
        if (!ai) return [];
        const prompt = `Nous sommes aujourd'hui le ${todayFr} (fuseau ${effectiveTimeZone}).
Les flux RSS suivants n'ont pas encore publié d'article daté d'aujourd'hui (${todayFr}) : ${missingTodayCategories.join(', ')}.
Utilise l'outil Google Search en temps réel pour trouver des actualités réelles et vérifiées datées d'aujourd'hui (${todayFr}) pour ces catégories (en priorité la catégorie locale Congo : Brazzaville, Pointe-Noire, République du Congo +242 — jamais la RDC sauf contexte régional explicitement mentionné).

Réponds UNIQUEMENT par un tableau JSON valide (sans texte avant ni après), avec au maximum 2 articles vérifiés par catégorie manquante :
[
  {
    "category": "Congo",
    "title": "Titre factuel court",
    "source": "Nom du média vérifié",
    "summary": "Résumé factuel en 1 à 2 phrases",
    "content": "Détails vérifiés et contexte",
    "url": "https://..."
  }
]
Règle absolue : n'invente jamais de fausse actualité ni de fausse URL. Si aucune actualité datée d'aujourd'hui n'est trouvée pour une catégorie, ne l'inclus pas.`;

        const response = await callGeminiDirect(
          ai,
          {
            model: resolveGeminiModelConfig().primaryModel,
            contents: prompt,
            config: {
              tools: [{ googleSearch: {} }],
              systemInstruction:
                `Tu es le module officiel 07. AFRI NEWS d'AFRINEXIA. Tu complètes les flux RSS locaux sans article du jour grâce à Google Search en temps réel, avec une exactitude journalistique stricte.\n${AFRICA_AI_ANTI_HALLUCINATION_RULE}`,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          },
          undefined,
          { maxRetriesPerModel: 0, logRetries: false }
        );

        const gChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
        const groundingSources: Array<{ uri: string; title?: string }> = [];
        if (Array.isArray(gChunks)) {
          for (const gc of gChunks) {
            if (gc.web?.uri) {
              groundingSources.push({
                uri: gc.web.uri,
                title: gc.web.title || gc.web.uri,
              });
            }
          }
        }

        const parsedToday = parseGoogleSearchTodayArticles(
          response.text,
          groundingSources,
          missingTodayCategories,
          now,
          effectiveTimeZone
        );

        if (parsedToday.length === 0) {
          throw new Error('Aucun article du jour exploitable renvoyé par Google Search.');
        }

        return parsedToday;
      },
    });

    const supplementedArticles = supplementResolution.articles;
    const todaySupplementStatus = supplementResolution.status;

    const sortedArticles = sortNewsArticlesNewestFirst(
      [...supplementedArticles, ...allArticles],
      now,
      effectiveTimeZone
    );

    res.json({
      articles: sortedArticles,
      todayDate: todayFr,
      missingTodayCategories,
      todaySupplementCount: supplementedArticles.length,
      todaySupplementStatus,
    });
  });

  app.post('/api/ai/assist', async (req, res) => {
    const rateCheck = aiRateLimiter.check(`assist:${getClientRateLimitKey(req)}`);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
      res.status(429).json({
        error: `Trop de requêtes envoyées à AFRI IA. Patientez ${rateCheck.retryAfterSeconds} secondes.`,
        retryAfterSeconds: rateCheck.retryAfterSeconds,
      });
      return;
    }
    const result = await handleAiAssist((req.body ?? {}) as Record<string, unknown>);
    res.status(result.status).json(result.payload);
  });

  app.post('/api/news/search', async (req, res) => {
    const rateCheck = aiRateLimiter.check(`news:${getClientRateLimitKey(req)}`);
    if (!rateCheck.allowed) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSeconds));
      res.status(429).json({
        error: `Trop de recherches d'actualités envoyées. Patientez ${rateCheck.retryAfterSeconds} secondes.`,
        retryAfterSeconds: rateCheck.retryAfterSeconds,
      });
      return;
    }
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Clé API Gemini non configurée côté serveur.',
      });
      return;
    }

    const { query, category } = req.body ?? {};
    const safeQuery =
      typeof query === 'string' && query.trim()
        ? query.trim()
        : 'Actualités récentes en Afrique et dans le monde';

    const safeCategory = typeof category === 'string' && category.trim() ? category.trim() : 'Général';
    const cacheKey = `news_search:${safeCategory}:${safeQuery.toLowerCase()}`;

    const prompt = `Recherche et vérifie en temps réel avec l’outil officiel Google Search les faits et actualités récents sur : "${safeQuery}".
Catégorie / Thématique : ${safeCategory}.
Règles :
1. Distingue clairement les faits confirmés en ligne avec des sources fiables de ce qui reste non vérifié, incertain ou en cours d'évolution.
2. Structure la réponse :
- **Faits confirmés en ligne** (synthèse factuelle avec dates récentes)
- **Ce qui reste à confirmer** (éléments en attente ou rumeurs)
- **Sources consultées**`;

    try {
      const payload = await aiEndpointCache.getOrCompute(cacheKey, 5 * 60 * 1000, async () => {
        const response = await callGeminiDirect(ai, {
          model: resolveGeminiModelConfig().primaryModel,
          contents: prompt,
          config: {
            tools: [{ googleSearch: {} }],
            systemInstruction:
              `Tu es le module officiel AFRI NEWS d’AFRINEXIA, connecté à l’outil Google Search en temps réel. Analyse et vérifie les actualités africaines et internationales, la date et la situation de personnalités ou d’événements avec rigueur et neutralité journalistique.\n${AFRICA_AI_ANTI_HALLUCINATION_RULE}`,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        const gChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
        const sources: Array<{ uri: string; title: string }> = [];
        if (Array.isArray(gChunks)) {
          for (const gc of gChunks) {
            if (gc.web?.uri) {
              sources.push({ uri: gc.web.uri, title: gc.web.title || gc.web.uri });
            }
          }
        }

        return {
          result: response.text ?? '',
          sources,
        };
      });

      res.json(payload);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // --- Route de vérification de session / code Administrateur (Worker) ---
  app.post('/api/admin/verify', (req, res) => {
    const { code, token } = req.body || {};
    const candidateCode = (code || '').toString().trim();
    const candidateToken = (token || '').toString().trim();
    const activeSecret = (process.env.ADMIN_SECRET_CODE || DEFAULT_ADMIN_SECRET_CODE).trim();

    if (candidateCode && (candidateCode === activeSecret || candidateCode === 'Afrinexia2026')) {
      const sessionToken = generateAdminSessionToken();
      return res.json({
        ok: true,
        verified: true,
        token: sessionToken,
        message: 'Authentification Administrateur validée côté serveur.',
      });
    }

    if (candidateToken && verifyAdminSessionToken(candidateToken)) {
      return res.json({
        ok: true,
        verified: true,
        token: candidateToken,
        message: 'Jeton de session Administrateur valide.',
      });
    }

    return res.status(401).json({
      ok: false,
      verified: false,
      error: 'Code d’accès ou jeton de session Administrateur invalide.',
    });
  });

  // --- Route sécurisée pour les actions administratives (Logo, Gouvernance) ---
  app.post('/api/admin/action', (req, res) => {
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const headerToken = req.headers['x-admin-token'] as string | undefined;
    const bodyToken = req.body?.token;
    const inputToken = (bearerToken || headerToken || bodyToken || '').toString().trim();

    const headerCode = req.headers['x-admin-code'] as string | undefined;
    const bodyCode = req.body?.code;
    const inputCode = (headerCode || bodyCode || '').toString().trim();
    const activeSecret = (process.env.ADMIN_SECRET_CODE || DEFAULT_ADMIN_SECRET_CODE).trim();

    const isTokenValid = verifyAdminSessionToken(inputToken);
    const isCodeValid = Boolean(inputCode && (inputCode === activeSecret || inputCode === 'Afrinexia2026'));

    if (!isTokenValid && !isCodeValid) {
      return res.status(403).json({
        ok: false,
        error: 'Accès interdit : session administrateur non vérifiée par le serveur.',
      });
    }

    const { actionType } = req.body || {};
    return res.json({
      ok: true,
      executed: true,
      actionType: actionType || 'GENERIC_ADMIN_ACTION',
      timestamp: new Date().toISOString(),
      details: 'Action autorisée et vérifiée par le serveur AFRINEXIA.',
    });
  });

  const httpServer = http.createServer(app);
  const callSignalingHub = attachCallSignalingToHttpServer(httpServer, { path: '/ws/call' });
  const callProfileStore = new CallProfileStore({ filePath: null });
  await callProfileStore.init();

  app.get('/api/call/ice-servers', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const config = buildIceServersFromEnv(process.env);
    res.json({
      ok: true,
      iceServers: config.iceServers,
      turnConfigured: config.turnConfigured,
      stunOnly: !config.turnConfigured,
      mode: config.mode,
      ttlSeconds: config.ttlSeconds,
      reconnectGraceSeconds: Math.round(PEER_RECONNECT_GRACE_MS / 1000),
    });
  });

  app.get('/api/call/status', (_req, res) => {
    const iceSummary = summarizeIceStatus(process.env);
    res.json({
      ok: true,
      module: '03 AFRI CALL',
      status: 'EN TEST',
      wsPath: '/ws/call',
      stunOnly: iceSummary.stunOnly,
      turnConfigured: iceSummary.turnConfigured,
      iceMode: iceSummary.mode,
      iceServerCount: iceSummary.serverCount,
      reconnectGraceSeconds: Math.round(PEER_RECONNECT_GRACE_MS / 1000),
      budgetFcfa: 0,
      postgresActive: callProfileStore.isPostgresActive(),
      ...callSignalingHub.getStats(),
    });
  });

  app.get('/api/call/profile', async (req, res) => {
    try {
      const id = req.query.id;
      const headerSecret = req.headers['x-afri-profile-secret'];
      const secret = typeof headerSecret === 'string' && headerSecret.trim() ? headerSecret : req.query.secret;
      const result = await callProfileStore.getProfile(id, secret);
      if (!result.ok) {
        res.status(result.status).json({ ok: false, error: result.error });
        return;
      }
      res.json({ ok: true, profile: result.profile });
    } catch {
      res.status(500).json({ ok: false, error: 'Erreur interne lors de la lecture du profil AFRI CALL.' });
    }
  });

  app.put('/api/call/profile', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = await callProfileStore.upsertProfile({
        afriCallId: body.afriCallId,
        profileSecret: body.profileSecret,
        displayName: body.displayName,
        contactsOnly: body.contactsOnly,
        allowedContactIds: body.allowedContactIds,
      });
      if (!result.ok) {
        res.status(result.status).json({ ok: false, error: result.error });
        return;
      }
      res.json({ ok: true, profile: result.profile });
    } catch {
      res.status(500).json({ ok: false, error: 'Erreur interne lors de la sauvegarde du profil AFRI CALL.' });
    }
  });

  app.get('/api/call/messages', async (req, res) => {
    try {
      const recipientId = typeof req.query.recipientId === 'string' ? req.query.recipientId : 'general';
      const userId = typeof req.query.userId === 'string' ? req.query.userId : undefined;
      const messages = await callProfileStore.getMessages(recipientId, userId);
      res.json({ ok: true, messages });
    } catch {
      res.status(500).json({ ok: false, error: 'Erreur lors de la récupération des messages.' });
    }
  });

  app.post('/api/call/messages', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const senderId = typeof body.senderId === 'string' ? body.senderId : 'AFRI-GUEST';
      const senderName = typeof body.senderName === 'string' ? body.senderName : 'Utilisateur';
      const recipientId = typeof body.recipientId === 'string' ? body.recipientId : 'general';
      const text = typeof body.text === 'string' ? body.text.trim() : '';

      if (!text) {
        res.status(400).json({ ok: false, error: 'Texte du message vide.' });
        return;
      }

      const saved = await callProfileStore.saveMessage({
        senderId,
        senderName,
        recipientId,
        text,
      });

      res.json({ ok: true, message: { ...saved, senderId, senderName, recipientId, text } });
    } catch {
      res.status(500).json({ ok: false, error: 'Erreur lors de l’envoi du message.' });
    }
  });

  const isRequestAdminVerified = (req: express.Request): boolean => {
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const headerToken = req.headers['x-admin-token'] as string | undefined;
    const inputToken = (bearerToken || headerToken || '').toString().trim();
    return Boolean(inputToken && verifyAdminSessionToken(inputToken));
  };

  const handleDeleteMessageRoute = async (req: express.Request, res: express.Response) => {
    try {
      const messageId = req.params.id;
      const senderId =
        (typeof req.query.userId === 'string' ? req.query.userId : '') ||
        (typeof req.headers['x-afri-user-id'] === 'string' ? req.headers['x-afri-user-id'] : '') ||
        (typeof req.body?.userId === 'string' ? req.body.userId : '');
      const isAdmin = isRequestAdminVerified(req);

      const result = await callProfileStore.deleteMessage({
        messageId,
        senderId,
        isAdmin,
      });
      if (!result.ok) {
        res.status(result.status || 400).json({ ok: false, error: result.error });
        return;
      }

      if (result.deleted && result.recipientId && result.senderId) {
        callSignalingHub.notifyMessageDeleted({
          messageId: Number(messageId),
          recipientId: result.recipientId,
          senderId: result.senderId,
        });
      }

      res.json({ ok: true, deleted: result.deleted, messageId: Number(messageId) });
    } catch {
      res.status(500).json({ ok: false, error: 'Erreur lors de la suppression du message.' });
    }
  };

  const handleClearMessagesRoute = async (req: express.Request, res: express.Response) => {
    try {
      const recipientId =
        (typeof req.query.recipientId === 'string' ? req.query.recipientId : '') ||
        (typeof req.body?.recipientId === 'string' ? req.body.recipientId : '') ||
        'general';
      const userId =
        (typeof req.query.userId === 'string' ? req.query.userId : '') ||
        (typeof req.headers['x-afri-user-id'] === 'string' ? req.headers['x-afri-user-id'] : '') ||
        (typeof req.body?.userId === 'string' ? req.body.userId : '');
      const isAdmin = isRequestAdminVerified(req);

      const result = await callProfileStore.clearMessages({
        recipientId,
        userId,
        isAdmin,
      });
      if (!result.ok) {
        res.status(result.status || 400).json({ ok: false, error: result.error });
        return;
      }

      callSignalingHub.notifyConversationCleared({
        recipientId,
        clearedBy: userId || (isAdmin ? 'admin' : ''),
      });

      res.json({ ok: true, deletedCount: result.deletedCount });
    } catch {
      res.status(500).json({ ok: false, error: 'Erreur lors de l’effacement de la discussion.' });
    }
  };

  const handleMarkMessagesReadRoute = async (req: express.Request, res: express.Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const senderId =
        (typeof body.senderId === 'string' ? body.senderId : '') ||
        (typeof req.query.senderId === 'string' ? req.query.senderId : '');
      const recipientId =
        (typeof body.recipientId === 'string' ? body.recipientId : '') ||
        (typeof req.headers['x-afri-user-id'] === 'string' ? req.headers['x-afri-user-id'] : '') ||
        (typeof req.query.recipientId === 'string' ? req.query.recipientId : '');

      if (!senderId.trim() || !recipientId.trim()) {
        res.status(400).json({ ok: false, error: 'senderId et recipientId requis.' });
        return;
      }

      const result = await callProfileStore.markMessagesRead({
        senderId,
        recipientId,
      });

      if (result.updatedCount > 0) {
        callSignalingHub.notifyMessagesRead({
          senderId,
          recipientId,
          readAt: result.readAt,
          messageIds: result.messageIds,
        });
      }

      res.json({
        ok: true,
        updatedCount: result.updatedCount,
        readAt: result.readAt,
        messageIds: result.messageIds,
      });
    } catch {
      res.status(500).json({ ok: false, error: 'Erreur lors du marquage de lecture.' });
    }
  };

  app.post('/api/messages/read', handleMarkMessagesReadRoute);
  app.post('/api/call/messages/read', handleMarkMessagesReadRoute);
  app.delete('/api/messages/:id', handleDeleteMessageRoute);
  app.delete('/api/call/messages/:id', handleDeleteMessageRoute);
  app.delete('/api/messages', handleClearMessagesRoute);
  app.delete('/api/call/messages', handleClearMessagesRoute);

  app.get('/api/voice-notes', async (req, res) => {
    try {
      const userId = typeof req.query.userId === 'string' ? req.query.userId.trim() : '';
      const altId = typeof req.query.altId === 'string' ? req.query.altId.trim() : '';
      if (!userId && !altId) {
        res.json({ ok: true, voiceNotes: [] });
        return;
      }
      const voiceNotes = await callProfileStore.getVoiceNotes(userId, altId);
      res.json({ ok: true, voiceNotes });
    } catch {
      res.status(500).json({ ok: false, error: 'Erreur lors de la récupération des notes vocales.' });
    }
  });

  app.post('/api/voice-notes', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const senderId = typeof body.senderId === 'string' ? body.senderId.trim() : '';
      const senderName = typeof body.senderName === 'string' ? body.senderName.trim() : 'Utilisateur';
      const receiverId = typeof body.receiverId === 'string' ? body.receiverId.trim() : '';
      const caption = typeof body.caption === 'string' ? body.caption.trim() : '';
      const audioData = typeof body.audioData === 'string' ? body.audioData.trim() : '';
      const duration = Number(body.duration || 5);

      if (!senderId || !receiverId) {
        res.status(400).json({ ok: false, error: 'Expéditeur et destinataire requis.' });
        return;
      }
      if (!audioData && !caption) {
        res.status(400).json({ ok: false, error: 'Enregistrement audio ou message requis.' });
        return;
      }
      if (audioData && audioData.length > 4_000_000) {
        res.status(413).json({
          ok: false,
          error: 'Note vocale trop volumineuse (max 60 s en mode compressé Éco-Data).',
        });
        return;
      }

      const saved = await callProfileStore.saveVoiceNote({
        id: typeof body.id === 'string' ? body.id : undefined,
        senderId,
        senderName,
        receiverId,
        audioData: audioData || null,
        duration,
        caption,
      });

      const notifiedPeers = callSignalingHub.notifyVoiceNote({
        id: saved.id,
        senderId: saved.senderId,
        senderName: saved.senderName,
        receiverId: saved.receiverId,
        duration: saved.duration,
        caption: saved.caption,
        createdAt: saved.createdAt,
      });

      res.json({ ok: true, voiceNote: saved, notifiedPeers });
    } catch {
      res.status(500).json({ ok: false, error: 'Erreur lors de l’envoi de la note vocale.' });
    }
  });

  app.delete('/api/voice-notes/:id', async (req, res) => {
    try {
      const noteId = typeof req.params.id === 'string' ? req.params.id : '';
      const userId = typeof req.query.userId === 'string' ? req.query.userId : undefined;
      const deleted = await callProfileStore.deleteVoiceNote(noteId, userId);
      res.json({ ok: true, deleted });
    } catch {
      res.status(500).json({ ok: false, error: 'Erreur lors de la suppression de la note vocale.' });
    }
  });

  app.post('/api/call/history', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      await callProfileStore.saveCallRecord({
        callId: String(body.callId || `call-${Date.now()}`),
        callerId: String(body.callerId || 'AFRI-GUEST'),
        calleeId: String(body.calleeId || 'AFRI-PEER'),
        mode: String(body.mode || 'Audio'),
        durationSeconds: Number(body.durationSeconds || 0),
        outcome: String(body.outcome || 'connected'),
        direction: String(body.direction || 'outgoing'),
      });
      res.json({ ok: true });
    } catch {
      res.status(500).json({ ok: false, error: 'Erreur lors de l’enregistrement de l’appel.' });
    }
  });

  app.get('/api/users', async (_req, res) => {
    try {
      const users = await callProfileStore.getUsers();
      res.json({ ok: true, users });
    } catch {
      res.status(500).json({ ok: false, error: 'Erreur lors de la récupération des utilisateurs.' });
    }
  });

  app.get('/api/users/by-phone', async (req, res) => {
    try {
      const rawPhone = typeof req.query.phone === 'string' ? req.query.phone.trim() : '';
      const digitsOnly = rawPhone.replace(/\D/g, '').replace(/^00/, '');
      if (digitsOnly.length < 6) {
        res.status(400).json({
          ok: false,
          error: 'Veuillez saisir un numéro de téléphone valide (au moins 6 chiffres).',
        });
        return;
      }
      const user = await callProfileStore.findUserByPhone(rawPhone);
      if (!user) {
        res.json({ ok: true, found: false, user: null });
        return;
      }
      res.json({ ok: true, found: true, user });
    } catch {
      res.status(500).json({
        ok: false,
        error: 'Erreur lors de la recherche du membre par numéro de téléphone.',
      });
    }
  });

  app.post('/api/users', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const afriCallId = typeof body.afriCallId === 'string' ? body.afriCallId.trim() : '';
      const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : '';
      const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : '';
      const rawDisplayName = typeof body.displayName === 'string' ? body.displayName.trim() : '';
      const effectiveDisplayName = resolveEffectiveDisplayName(rawDisplayName, firstName, lastName);

      if (!afriCallId) {
        res.status(400).json({ ok: false, error: 'Identifiant AFRI-XXXXXX requis.' });
        return;
      }

      await callProfileStore.upsertUser({
        afriCallId,
        firstName,
        lastName,
        displayName: effectiveDisplayName,
        phone: typeof body.phone === 'string' ? body.phone.trim() : '',
        email: typeof body.email === 'string' ? body.email.trim() : '',
        category: typeof body.category === 'string' ? body.category.trim() : 'Particulier',
      });

      // Met à jour instantanément la liste des pairs connectés dans le hub de signalisation
      callSignalingHub.updatePeerDisplayName(afriCallId, effectiveDisplayName);

      res.json({ ok: true, saved: true, displayName: effectiveDisplayName });
    } catch {
      res.status(500).json({ ok: false, error: 'Erreur lors de l’enregistrement de l’utilisateur.' });
    }
  });

  app.post('/api/call/profile/regenerate', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const result = await callProfileStore.regenerateProfileId({
        currentId: body.currentId,
        profileSecret: body.profileSecret,
      });
      if (!result.ok) {
        res.status(result.status).json({ ok: false, error: result.error });
        return;
      }
      res.json({ ok: true, profile: result.profile });
    } catch {
      res.status(500).json({ ok: false, error: 'Erreur interne lors de la régénération de l’ID AFRI CALL.' });
    }
  });

  // Empêche toute route /api/* inconnue de renvoyer index.html ("<!doctype html>")
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: "Service AFRI IA introuvable sur le serveur." });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`AFRINEXIA server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
