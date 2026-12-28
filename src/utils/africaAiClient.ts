/**
 * Client unifié AFRI IA pour tous les appels IA et réponses JSON de l'écosystème.
 * Vérifie systématiquement le type et la structure avant JSON.parse pour ne jamais
 * planter sur une page HTML ("<!doctype html>") ou une erreur réseau.
 */

export type AfricaAiTask =
  | 'voice_translate'
  | 'voice_transcribe'
  | 'business_draft'
  | 'news_summary'
  | 'learn_explain'
  | 'lang_suggestion_review'
  | 'culture_research';

export interface AfricaAiAgentRequest {
  task: AfricaAiTask;
  text?: string;
  sourceLang?: string;
  targetLang?: string;
  register?: string;
  audioBase64?: string;
  mimeType?: string;
  languageHint?: string;
  input?: string;
  businessSubtype?: 'whatsapp_ad' | 'negotiation' | 'partnership';
  ecoMode?: boolean;
}

export interface SafeJsonParseResult<T = unknown> {
  ok: boolean;
  data?: T;
  errorMessage?: string;
}

export function formatNetworkErrorFrench(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err || '');
  const lower = msg.toLowerCase();
  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('abort')
  ) {
    return 'Erreur réseau : impossible de joindre AFRI IA. Vérifiez votre connexion Internet et réessayez.';
  }
  if (msg.trim()) {
    return msg;
  }
  return 'Une erreur réseau est survenue lors de la communication avec AFRI IA.';
}

function mapHttpStatusToFrenchError(status: number): string {
  if (status === 400) return 'Requête invalide envoyée à AFRI IA.';
  if (status === 403) return 'Accès refusé par le service AFRI IA (vérifiez la configuration serveur).';
  if (status === 404) return 'Service AFRI IA introuvable sur le serveur (Erreur 404).';
  if (status === 429) return 'Le service AFRI IA est temporairement très sollicité. Patientez quelques instants avant de réessayer.';
  if (status >= 500) return `Le serveur AFRI IA est momentanément indisponible (Erreur ${status}). Veuillez réessayer.`;
  return `Réponse inattendue du serveur (Code ${status}).`;
}

export function parseSafeJsonResponse<T = Record<string, unknown>>(
  rawText: string,
  contentType: string | null | undefined,
  status: number,
  ok: boolean
): SafeJsonParseResult<T> {
  const trimmed = (rawText || '').trim();
  const lowerStart = trimmed.slice(0, 64).toLowerCase();
  const normalizedCt = (contentType || '').toLowerCase();

  // 1. Détection explicite HTML / <!doctype avant tout JSON.parse
  if (
    lowerStart.startsWith('<!doctype') ||
    lowerStart.startsWith('<html') ||
    lowerStart.startsWith('<head') ||
    lowerStart.startsWith('<body') ||
    lowerStart.startsWith('<') ||
    normalizedCt.includes('text/html')
  ) {
    return {
      ok: false,
      errorMessage:
        'Format de réponse invalide : le serveur a renvoyé une page HTML au lieu de données JSON. Vérifiez la connexion au serveur et réessayez.',
    };
  }

  // 2. Réponse vide
  if (!trimmed) {
    return {
      ok: false,
      errorMessage: ok
        ? 'Réponse vide reçue du service AFRI IA. Veuillez réessayer.'
        : mapHttpStatusToFrenchError(status),
    };
  }

  // 3. Vérification du Content-Type ou de la syntaxe JSON attendue avant JSON.parse
  const hasJsonCt = !normalizedCt || normalizedCt.includes('json');
  const looksLikeJsonStructure = trimmed.startsWith('{') || trimmed.startsWith('[');

  if (!hasJsonCt && !looksLikeJsonStructure) {
    return {
      ok: false,
      errorMessage:
        'Format de réponse invalide reçu du serveur (JSON attendu). Veuillez réessayer.',
    };
  }

  if (!looksLikeJsonStructure) {
    return {
      ok: false,
      errorMessage:
        'Format de réponse invalide reçu du serveur (JSON attendu). Veuillez réessayer.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      ok: false,
      errorMessage:
        'Format de réponse invalide reçu du serveur (JSON corrompu). Veuillez réessayer.',
    };
  }

  if (!ok) {
    const serverMsg =
      parsed &&
      typeof parsed === 'object' &&
      'error' in parsed &&
      typeof (parsed as { error?: unknown }).error === 'string' &&
      (parsed as { error: string }).error.trim()
        ? (parsed as { error: string }).error.trim()
        : mapHttpStatusToFrenchError(status);
    return {
      ok: false,
      errorMessage: serverMsg,
    };
  }

  return {
    ok: true,
    data: parsed as T,
  };
}

export async function fetchSafeJson<T = Record<string, unknown>>(
  url: string,
  init?: RequestInit
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (err) {
    throw new Error(formatNetworkErrorFrench(err));
  }

  let rawText = '';
  try {
    rawText = await response.text();
  } catch (err) {
    throw new Error(formatNetworkErrorFrench(err));
  }

  const parsed = parseSafeJsonResponse<T>(
    rawText,
    response.headers?.get?.('content-type'),
    response.status,
    response.ok
  );

  if (!parsed.ok || parsed.data === undefined) {
    throw new Error(parsed.errorMessage || 'Réponse invalide du service AFRI IA.');
  }

  return parsed.data;
}

export async function callAfricaAiAgent<T = Record<string, unknown>>(
  payload: AfricaAiAgentRequest
): Promise<T> {
  return fetchSafeJson<T>('/api/ai/agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
