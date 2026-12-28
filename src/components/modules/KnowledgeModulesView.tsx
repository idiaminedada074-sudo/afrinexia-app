import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Flag,
  MapPin,
  Star,
  Navigation,
  CheckCircle2,
  BookOpen,
  Plus,
  RefreshCw,
  ExternalLink,
  Search,
  Volume2,
  VolumeX,
  Globe,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Music,
  Film,
  Wifi,
  Upload,
  X,
  ShieldCheck,
} from 'lucide-react';
import {
  SEED_CULTURE,
  SEED_NEWS,
  SEED_MAP_PLACES,
  SEED_COURSES,
  CULTURE_IMAGE_PATH,
  type CultureItem,
  type NewsArticle,
  type MapPlace,
} from '../../data/seedData';
import { calculateQuizScore } from '../../utils/ecosystem';
import { cancelActiveSpeech, speakWithGeminiOrFallback } from '../../utils/voiceEngine';
import { callAfricaAiAgent, fetchSafeJson } from '../../utils/africaAiClient';
import { requestGeolocationPermission } from '../../utils/permissions';
import {
  AFRICA_NEWS_TIMEZONE,
  cleanRssDescription,
  formatRssSummaryForDisplay,
  isNewsArticleToday,
  sortNewsArticlesNewestFirst,
} from '../../utils/newsHelpers';
import {
  loadCultureModerationState,
  loadNewsModerationState,
  saveCustomCultureItems,
  submitCultureItemForFounderApproval,
} from '../../utils/managementHelpers';
import {
  CULTURE_CATEGORIES,
  CULTURE_ECO_AUDIO_ONLY_KEY,
  buildMusicTracksFromTitles,
  buildPlaylistFromCultureItems,
  extractEmblematicTitlesFromAiText,
  filterCultureItems,
  formatCultureLiveHeading,
  formatMediaTime,
  normalizeCultureSearchText,
  parseAiCultureRecord,
  validateAndBuildHeritageItem,
  validateAndBuildMusicItem,
  type PlayableCultureTrack,
} from '../../utils/cultureHelpers';
import { getSafeLocalStorage } from '../../utils/sessionPrefs';

/* ======================== 7. AFRI CULTURE ======================== */
export function AfricaCulturePanel({
  ecoMode,
  isOffline = false,
}: {
  ecoMode: boolean;
  isOffline?: boolean;
}) {
  const storage = getSafeLocalStorage();
  const cultureModState = loadCultureModerationState(storage);
  const [items, setItems] = useState<CultureItem[]>(() =>
    [...cultureModState.customItems, ...SEED_CULTURE].filter(
      (c) => !cultureModState.deletedIds.includes(c.id)
    )
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('Tous');
  const [imgError, setImgError] = useState(false);
  const [brokenCoverIds, setBrokenCoverIds] = useState<Record<string, boolean>>({});

  // Recherche AFRI IA en direct lorsque la recherche locale est vide
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [aiPreviewItem, setAiPreviewItem] = useState<CultureItem | null>(null);
  const [searchSubmittedNotice, setSearchSubmittedNotice] = useState<string | null>(null);

  // Mode Éco-Data : lecture audio prioritaire
  const [audioPriorityEco, setAudioPriorityEco] = useState<boolean>(() => {
    if (!storage) return ecoMode;
    try {
      const saved = storage.getItem(CULTURE_ECO_AUDIO_ONLY_KEY);
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch {
      // ignore
    }
    return ecoMode;
  });

  useEffect(() => {
    if (ecoMode) {
      setAudioPriorityEco(true);
    }
  }, [ecoMode]);

  const toggleAudioPriorityEco = () => {
    setAudioPriorityEco((prev) => {
      const next = !prev;
      if (next) {
        setVideoModalTrackId(null);
        setForceVideoInEco(false);
      }
      try {
        storage?.setItem(CULTURE_ECO_AUDIO_ONLY_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Lecteur Audio & Vidéo intégré (inclut aussi les pistes d'une fiche générée en aperçu IA)
  const playlist = useMemo(
    () =>
      buildPlaylistFromCultureItems(
        aiPreviewItem ? [aiPreviewItem, ...items] : items
      ),
    [aiPreviewItem, items]
  );
  const [activeTrackId, setActiveTrackId] = useState<string | null>(() => {
    const initial = buildPlaylistFromCultureItems([
      ...cultureModState.customItems,
      ...SEED_CULTURE,
    ]);
    return initial[0]?.trackId ?? null;
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [videoModalTrackId, setVideoModalTrackId] = useState<string | null>(null);
  const [forceVideoInEco, setForceVideoInEco] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeTrack: PlayableCultureTrack | null = useMemo(
    () =>
      playlist.find((t) => t.trackId === activeTrackId) ??
      playlist[0] ??
      null,
    [playlist, activeTrackId]
  );

  const activeVideoTrack: PlayableCultureTrack | null = useMemo(
    () => (videoModalTrackId ? playlist.find((t) => t.trackId === videoModalTrackId) ?? null : null),
    [playlist, videoModalTrackId]
  );

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !activeTrack) return;
    audio.muted = isMuted;
  }, [isMuted, activeTrack]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !activeTrack) return;
    if (audio.src !== activeTrack.audioUrl) {
      audio.src = activeTrack.audioUrl;
      audio.load();
      setCurrentTime(0);
      setDuration(activeTrack.durationSec || 0);
    }
    if (isPlaying) {
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Lecture bloquée en contexte sans interaction utilisateur directe
        });
      }
    } else {
      audio.pause();
    }
  }, [activeTrack, isPlaying]);

  const handleSelectAndPlayTrack = (trackId: string) => {
    if (activeTrack?.trackId === trackId) {
      setIsPlaying((p) => !p);
      return;
    }
    setActiveTrackId(trackId);
    setCurrentTime(0);
    setIsPlaying(true);
  };

  const handleOpenVideoClip = (trackId: string) => {
    setActiveTrackId(trackId);
    setVideoModalTrackId(trackId);
    setForceVideoInEco(false);
    setIsPlaying(true);
  };

  const handleStepTrack = (delta: number) => {
    if (playlist.length === 0) return;
    const currentIdx = activeTrack
      ? playlist.findIndex((t) => t.trackId === activeTrack.trackId)
      : 0;
    const safeIdx = currentIdx < 0 ? 0 : currentIdx;
    const nextIdx = (safeIdx + delta + playlist.length) % playlist.length;
    setActiveTrackId(playlist[nextIdx].trackId);
    setCurrentTime(0);
    setIsPlaying(true);
  };

  const handleSeek = (nextSec: number) => {
    setCurrentTime(nextSec);
    if (audioRef.current) {
      try {
        audioRef.current.currentTime = nextSec;
      } catch {
        // ignore
      }
    }
  };

  // Filtrage en temps réel
  const visible = useMemo(
    () => filterCultureItems(items, searchQuery, categoryFilter),
    [items, searchQuery, categoryFilter]
  );

  // Formulaire à 2 onglets
  const [formTab, setFormTab] = useState<'heritage' | 'music'>('heritage');
  const [publishMode, setPublishMode] = useState<'immediate' | 'founder_queue'>('immediate');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Onglet a) Patrimoine / Proverbe
  const [heritageTitle, setHeritageTitle] = useState('');
  const [heritageOrigin, setHeritageOrigin] = useState('République du Congo');
  const [heritageCategory, setHeritageCategory] =
    useState<CultureItem['category']>('Proverbe');
  const [heritageLocalExpr, setHeritageLocalExpr] = useState('');
  const [heritageContent, setHeritageContent] = useState('');
  const [heritageRightsChecked, setHeritageRightsChecked] = useState(false);

  // Onglet b) Musique ou Album
  const [musicArtist, setMusicArtist] = useState('');
  const [musicTitle, setMusicTitle] = useState('');
  const [musicGenre, setMusicGenre] = useState('Rumba congolaise');
  const [musicOrigin, setMusicOrigin] = useState('République du Congo');
  const [musicMediaUrl, setMusicMediaUrl] = useState('');
  const [musicUploadedDataUrl, setMusicUploadedDataUrl] = useState('');
  const [musicUploadedMimeType, setMusicUploadedMimeType] = useState('');
  const [musicUploadedFileName, setMusicUploadedFileName] = useState('');
  const [musicDescription, setMusicDescription] = useState('');
  const [musicRightsChecked, setMusicRightsChecked] = useState(false);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAiError(null);
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchSubmittedNotice(null);
      return;
    }
    if (visible.length > 0) {
      setSearchSubmittedNotice(
        `${visible.length} archive${visible.length > 1 ? 's' : ''} trouvée${visible.length > 1 ? 's' : ''} pour « ${trimmed} ».`
      );
      const firstMusic = visible.find((it) => it.tracks && it.tracks.length > 0);
      if (firstMusic?.tracks?.[0]) {
        setActiveTrackId(firstMusic.tracks[0].id);
      }
    } else {
      setSearchSubmittedNotice(null);
    }
  };

  const handleAskAfriAi = async () => {
    const query = searchQuery.trim();
    if (!query || aiLoading) return;
    if (isOffline) {
      setAiError(
        'Mode hors-ligne actif : reconnectez Internet pour interroger AFRI IA sur ce sujet culturel.'
      );
      return;
    }

    setAiLoading(true);
    setAiError(null);
    setAiNotice(null);
    setSearchSubmittedNotice(null);

    const promptInput = [
      `Artiste, musique ou sujet culturel recherché dans AFRI CULTURE : "${query}".`,
      categoryFilter !== 'Tous' ? `Catégorie souhaitée : ${categoryFilter}.` : '',
      'Rédige uniquement en français soigné (aucun mot anglais isolé comme name). Fournis la biographie ou présentation complète, le pays d’origine, le genre musical (si applicable) et 3 à 5 titres emblématiques (emblematicTitles) au format JSON strict.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      let data: { result?: string; error?: string };
      try {
        data = await callAfricaAiAgent<{ result?: string; error?: string }>({
          task: 'culture_research',
          input: promptInput,
          ecoMode,
        });
      } catch (primaryErr) {
        const msg = primaryErr instanceof Error ? primaryErr.message : '';
        if (msg.toLowerCase().includes('non reconnue')) {
          data = await callAfricaAiAgent<{ result?: string; error?: string }>({
            task: 'learn_explain',
            input: `${promptInput}\nRetourne UNIQUEMENT un objet JSON valide avec ces champs : {"title": string, "category": "Proverbe" | "Musique & Danse" | "Gastronomie" | "Patrimoine & Histoire", "origin": string, "artistName": string, "albumTitle": string, "genre": string, "localExpression": string, "emblematicTitles": string[], "content": string}.`,
            ecoMode,
          });
        } else {
          throw primaryErr;
        }
      }

      if (!data?.result) {
        setAiError('Réponse vide reçue d’AFRI IA pour ce sujet culturel.');
        return;
      }

      const generated = parseAiCultureRecord(query, data.result, categoryFilter);

      // Si le serveur actif n’a pas encore renvoyé emblematicTitles sur une fiche musicale, enrichir avec les vrais titres emblématiques
      if (
        (generated.category === 'Musique & Danse' || Boolean(generated.artistName)) &&
        generated.tracks &&
        generated.tracks.length === 1 &&
        normalizeCultureSearchText(generated.tracks[0].title) ===
          normalizeCultureSearchText(generated.title)
      ) {
        try {
          const subjectName = generated.artistName || generated.title || query;
          const titlesRes = await callAfricaAiAgent<{ result?: string }>({
            task: 'learn_explain',
            input: `Liste 4 chansons ou œuvres musicales emblématiques réelles de « ${subjectName} ». Réponds UNIQUEMENT par un tableau JSON de chaînes, par exemple ["Titre 1", "Titre 2", "Titre 3", "Titre 4"].`,
            ecoMode: true,
          });
          if (titlesRes?.result) {
            const enrichedTitles = extractEmblematicTitlesFromAiText(titlesRes.result);
            if (enrichedTitles.length > 0) {
              generated.tracks = buildMusicTracksFromTitles(
                generated.id,
                enrichedTitles,
                generated.genre,
                `${generated.title} ${generated.origin}`
              );
            }
          }
        } catch {
          // Conserve la piste par défaut si l'enrichissement échoue
        }
      }

      setAiPreviewItem(generated);
      if (generated.tracks && generated.tracks[0]) {
        setActiveTrackId(generated.tracks[0].id);
      }
    } catch (err) {
      setAiError(
        err instanceof Error && err.message
          ? err.message
          : 'Impossible de générer la fiche culturelle avec AFRI IA pour le moment.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveAiPreviewToArchives = () => {
    if (!aiPreviewItem) return;
    const s = getSafeLocalStorage();
    const existingCustom = loadCultureModerationState(s).customItems.filter(
      (c) => c.id !== aiPreviewItem.id
    );
    saveCustomCultureItems(s, [aiPreviewItem, ...existingCustom]);
    setItems((prev) => [aiPreviewItem, ...prev.filter((c) => c.id !== aiPreviewItem.id)]);
    if (aiPreviewItem.tracks?.[0]) {
      setActiveTrackId(aiPreviewItem.tracks[0].id);
    }
    const savedTitle = aiPreviewItem.artistName
      ? `${aiPreviewItem.artistName} — ${aiPreviewItem.title}`
      : aiPreviewItem.title;
    setAiPreviewItem(null);
    setCategoryFilter('Tous');
    setSearchQuery('');
    setSearchSubmittedNotice(null);
    setAiNotice(
      `Fiche « ${savedTitle} » enregistrée définitivement dans les archives AFRINEXIA !`
    );
  };

  const handleMediaFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    if (file.size > 4 * 1024 * 1024) {
      setFormError(
        'Fichier volumineux (> 4 Mo) : préférez un extrait léger ou un lien Audio/Vidéo pour économiser les données.'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMusicUploadedDataUrl(reader.result);
        setMusicUploadedMimeType(file.type || '');
        setMusicUploadedFileName(file.name);
      }
    };
    reader.onerror = () => {
      setFormError('Impossible de lire le fichier sélectionné.');
    };
    reader.readAsDataURL(file);
  };

  const commitCultureSubmission = (newItem: CultureItem) => {
    const s = getSafeLocalStorage();
    if (publishMode === 'founder_queue') {
      submitCultureItemForFounderApproval(s, newItem);
      setFormSuccess(
        `« ${newItem.title} » envoyé dans la file « Décisions Fondateur » (Module 12. AFRI MANAGEMENT) pour validation avant publication.`
      );
    } else {
      const existingCustom = loadCultureModerationState(s).customItems;
      saveCustomCultureItems(s, [newItem, ...existingCustom]);
      setItems((prev) => [newItem, ...prev]);
      setCategoryFilter('Tous');
      if (newItem.category === 'Musique & Danse' && newItem.tracks?.[0]) {
        setActiveTrackId(newItem.tracks[0].id);
      }
      setFormSuccess(
        `« ${newItem.title} » publié immédiatement dans le flux 07. AFRI CULTURE !`
      );
    }
  };

  const handleHeritageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const built = validateAndBuildHeritageItem({
      title: heritageTitle,
      origin: heritageOrigin,
      category: heritageCategory,
      localExpression: heritageLocalExpr,
      content: heritageContent,
      rightsChecked: heritageRightsChecked,
    });

    if (!built.ok || !built.item) {
      setFormError(built.error || 'Veuillez compléter les champs obligatoires.');
      return;
    }

    commitCultureSubmission(built.item);
    setHeritageTitle('');
    setHeritageLocalExpr('');
    setHeritageContent('');
    setHeritageRightsChecked(false);
  };

  const handleMusicSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const built = validateAndBuildMusicItem({
      artistName: musicArtist,
      title: musicTitle,
      genre: musicGenre,
      origin: musicOrigin,
      mediaUrl: musicMediaUrl,
      uploadedDataUrl: musicUploadedDataUrl,
      uploadedMimeType: musicUploadedMimeType,
      uploadedFileName: musicUploadedFileName,
      description: musicDescription,
      rightsChecked: musicRightsChecked,
    });

    if (!built.ok || !built.item) {
      setFormError(built.error || 'Veuillez compléter les informations musicales obligatoires.');
      return;
    }

    commitCultureSubmission(built.item);
    setMusicArtist('');
    setMusicTitle('');
    setMusicMediaUrl('');
    setMusicUploadedDataUrl('');
    setMusicUploadedMimeType('');
    setMusicUploadedFileName('');
    setMusicDescription('');
    setMusicRightsChecked(false);
  };

  const effectiveDuration =
    duration > 0 ? duration : activeTrack?.durationSec || 12;
  const progressPct =
    effectiveDuration > 0
      ? Math.min(100, Math.round((currentTime / effectiveDuration) * 100))
      : 0;

  return (
    <div className="space-y-6 max-w-full overflow-x-hidden">
      {/* Élément Audio HTML5 piloté par le lecteur intégré */}
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onEnded={() => handleStepTrack(1)}
      />

      {!ecoMode && !audioPriorityEco && !imgError && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-0 bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl overflow-hidden items-stretch shadow-sm antialiased">
          <div className="md:col-span-5 min-h-[160px] relative bg-[#0f3f22]">
            <img
              src={CULTURE_IMAGE_PATH}
              alt="Patrimoine culturel congolais : raphia, guitare et sculpture"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover absolute inset-0"
            />
          </div>
          <div className="md:col-span-7 p-5 flex flex-col justify-center">
            <p className="text-xs font-bold uppercase tracking-wide text-[#B45309] break-normal hyphens-none">
              Mémoire, langues &amp; arts vivants
            </p>
            <h3 className="font-display text-lg font-extrabold text-[#111827] mt-1.5 break-normal hyphens-none">
              Valoriser les patrimoines africains et congolais
            </h3>
            <p className="text-xs sm:text-sm text-[#4B5563] mt-2 leading-relaxed break-normal hyphens-none">
              Explorez proverbes bilingues, fiches artistes et albums de rumba congolaise,
              lecteur audio/vidéo intégré, gastronomie et récits historiques documentés.
            </p>
          </div>
        </div>
      )}

      {/* 1. BARRE DE RECHERCHE INTERACTIVE AVEC BOUTON RECHERCHER & OPTIONS ÉCO-DATA AU-DESSUS DES FILTRES */}
      <div className="bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl p-4 space-y-3 shadow-sm">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center"
        >
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-[#0B5D3B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="culture-search-input"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setAiError(null);
                setAiPreviewItem(null);
                setSearchSubmittedNotice(null);
              }}
              placeholder="Rechercher par titre, artiste, pays africain ou mot-clé (ex. Koffi Olomidé, Rumba, Kora)..."
              aria-label="Rechercher dans AFRI CULTURE"
              className="w-full pl-9 pr-16 py-2.5 min-h-[44px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs sm:text-sm text-[#111827]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setAiError(null);
                  setAiPreviewItem(null);
                  setSearchSubmittedNotice(null);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2 py-1 text-[11px] font-semibold text-[#0B5D3B] hover:text-amber-700 bg-[#F8FAFC] border border-[#DCE6E0] rounded-lg cursor-pointer whitespace-nowrap"
              >
                Effacer
              </button>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-2 shrink-0">
            <button
              type="submit"
              data-testid="culture-search-submit-btn"
              className="flex-1 sm:flex-none px-4 py-2.5 min-h-[44px] rounded-xl bg-[#14532d] hover:bg-[#0B5D3B] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm whitespace-nowrap"
            >
              <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Rechercher</span>
            </button>

            <button
              type="button"
              data-testid="culture-ecodata-audio-toggle"
              aria-pressed={audioPriorityEco}
              onClick={toggleAudioPriorityEco}
              className={`flex-1 sm:flex-none px-3.5 py-2.5 min-h-[44px] rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                audioPriorityEco
                  ? 'bg-[#14532d] text-white border-[#14532d] shadow-sm'
                  : 'bg-[#FFFBEB] text-[#92400E] border-amber-400 hover:bg-amber-50'
              }`}
            >
              <Wifi className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {audioPriorityEco ? 'Éco-Data : Audio prioritaire' : 'Mode Audio + Vidéo'}
              </span>
            </button>
          </div>
        </form>

        {audioPriorityEco && (
          <p
            data-testid="culture-ecodata-banner"
            className="text-[11px] font-semibold text-[#14532d] bg-emerald-50 border border-emerald-700/40 rounded-xl px-3 py-1.5 break-normal hyphens-none"
          >
            Mode Éco-Data actif : aperçus vidéo et images lourdes masqués — lecture audio légère et texte uniquement.
          </p>
        )}

        {/* Filtres par catégorie en dessous de la barre de recherche */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            data-linguistic-tabs="true"
            aria-label="Filtres culturels"
          >
            {CULTURE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={categoryFilter === cat}
                data-testid={`culture-filter-${cat}`}
                onClick={() => setCategoryFilter(cat)}
                className={`px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-xl border cursor-pointer whitespace-nowrap break-normal hyphens-none ${
                  categoryFilter === cat
                    ? 'bg-[#14532d] text-white border-[#14532d] shadow-sm'
                    : 'bg-white text-[#111827] border-[#DCE6E0] hover:border-emerald-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <span className="text-xs font-semibold text-[#4B5563] whitespace-nowrap">
            {visible.length} archive{visible.length > 1 ? 's' : ''} affichée{visible.length > 1 ? 's' : ''}
          </span>
        </div>

        {searchSubmittedNotice && visible.length > 0 && (
          <p
            data-testid="culture-search-hit-notice"
            className="text-xs font-semibold text-[#0B5D3B] bg-[#F8FAFC] border border-[#DCE6E0] rounded-xl px-3 py-2 break-normal hyphens-none"
          >
            {searchSubmittedNotice}
          </p>
        )}

        {aiNotice && (
          <div
            data-testid="culture-ai-notice"
            className="p-3 rounded-xl bg-emerald-50 border border-emerald-700 text-xs text-[#14532d] font-medium flex items-center justify-between gap-2"
          >
            <span className="break-normal hyphens-none">{aiNotice}</span>
            <button
              type="button"
              onClick={() => setAiNotice(null)}
              className="p-1 text-emerald-800 hover:text-emerald-950 cursor-pointer shrink-0"
              aria-label="Fermer la notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* 2. LECTEUR AUDIO INTÉGRÉ (VISIBLE SUR L'ONGLET MUSIQUE & DANSE OU LORS D'UNE LECTURE EN COURS) */}
      {activeTrack && (categoryFilter === 'Musique & Danse' || categoryFilter === 'Tous' || isPlaying) && (
        <section
          data-testid="culture-audio-player"
          aria-label="Lecteur audio musical AFRI CULTURE"
          className="bg-gradient-to-br from-[#0B5D3B] to-[#14532d] text-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/60 rounded-2xl p-4 shadow-md space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {!audioPriorityEco &&
              activeTrack.coverImage &&
              !brokenCoverIds[activeTrack.itemId] ? (
                <img
                  src={activeTrack.coverImage}
                  alt={`Pochette ${activeTrack.albumTitle}`}
                  onError={() =>
                    setBrokenCoverIds((prev) => ({ ...prev, [activeTrack.itemId]: true }))
                  }
                  className="w-14 h-14 rounded-xl object-cover border border-amber-400/60 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-[#073d27] border border-amber-400/60 flex items-center justify-center shrink-0">
                  <Music className="w-6 h-6 text-amber-300" aria-hidden="true" />
                </div>
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-300/50 text-[10px] font-bold text-amber-200 uppercase tracking-wide whitespace-nowrap">
                    {isPlaying ? 'Lecture en cours' : 'Lecteur Audio AFRI CULTURE'}
                  </span>
                  {audioPriorityEco && (
                    <span className="px-2 py-0.5 rounded bg-emerald-900/80 border border-emerald-400/40 text-[10px] font-semibold text-emerald-100 whitespace-nowrap">
                      Éco-Data actif
                    </span>
                  )}
                </div>
                <p
                  data-testid="culture-player-track-title"
                  className="font-display text-sm sm:text-base font-extrabold text-white mt-1 truncate"
                >
                  {activeTrack.trackTitle}
                </p>
                <p className="text-xs text-emerald-100 truncate">
                  {activeTrack.artistName} · {activeTrack.genre} ({activeTrack.origin})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleStepTrack(-1)}
                aria-label="Morceau précédent"
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-testid="culture-audio-play-pause"
                onClick={() => setIsPlaying((p) => !p)}
                className="px-4 h-10 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#111827] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm whitespace-nowrap"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-4 h-4" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" aria-hidden="true" />
                    <span>Écouter</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleStepTrack(1)}
                aria-label="Morceau suivant"
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                aria-label={isMuted ? 'Réactiver le son' : 'Couper le son'}
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center cursor-pointer"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              {!audioPriorityEco && (
                <button
                  type="button"
                  data-testid="culture-open-active-video-btn"
                  onClick={() => handleOpenVideoClip(activeTrack.trackId)}
                  className="px-3 h-10 rounded-xl bg-white/15 hover:bg-white/25 border border-amber-300/60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Film className="w-4 h-4 text-amber-300" aria-hidden="true" />
                  <span>Clip Vidéo</span>
                </button>
              )}
            </div>
          </div>

          {/* Barre de progression interactive */}
          <div className="space-y-1">
            <input
              type="range"
              min={0}
              max={effectiveDuration}
              step={0.5}
              value={Math.min(currentTime, effectiveDuration)}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label="Progression du morceau"
              className="w-full accent-amber-400 cursor-pointer h-2"
            />
            <div className="flex items-center justify-between text-[11px] text-emerald-100 font-medium">
              <span>{formatMediaTime(currentTime)}</span>
              <span>{progressPct}% · Audio léger hors-ligne prêt</span>
              <span>{formatMediaTime(effectiveDuration)}</span>
            </div>
          </div>
        </section>
      )}

      {/* 3. LECTEUR VIDÉO INTÉGRÉ (MASQUÉ EN MODE ÉCO-DATA AUDIO PRIORITAIRE) */}
      {!audioPriorityEco && activeVideoTrack && (
        <section
          data-testid="culture-video-player"
          aria-label="Lecteur vidéo musical intégré"
          className="bg-white border-2 border-[#0B5D3B] ring-2 ring-amber-400/50 rounded-2xl overflow-hidden shadow-lg"
        >
          <div className="px-4 py-3 bg-[#0B5D3B] text-white flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wide text-amber-300">
                Lecteur Vidéo Intégré · AFRI CULTURE
              </p>
              <h4 className="font-display text-sm font-bold truncate">
                {activeVideoTrack.trackTitle} — {activeVideoTrack.artistName}
              </h4>
            </div>
            <button
              type="button"
              data-testid="culture-close-video-btn"
              onClick={() => setVideoModalTrackId(null)}
              aria-label="Fermer le lecteur vidéo"
              className="px-2.5 py-1.5 min-h-[36px] rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <X className="w-4 h-4" />
              <span>Fermer</span>
            </button>
          </div>

          <div className="p-4 space-y-3 bg-[#091f16] text-white">
            {audioPriorityEco && !forceVideoInEco ? (
              <div className="rounded-xl border border-amber-400/50 bg-[#0f3525] p-4 space-y-3 text-center">
                <div className="w-12 h-12 rounded-full bg-amber-400/20 border border-amber-300/60 flex items-center justify-center mx-auto">
                  <Wifi className="w-6 h-6 text-amber-300" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-white break-normal hyphens-none">
                    Mode Éco-Data activé — Lecture audio prioritaire
                  </p>
                  <p className="text-xs text-emerald-100 leading-relaxed break-normal hyphens-none">
                    Le flux vidéo est mis en pause par défaut pour économiser votre forfait internet mobile. L’audio du morceau reste actif ci-dessus.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="culture-force-video-btn"
                  onClick={() => setForceVideoInEco(true)}
                  className="px-4 py-2 min-h-[40px] rounded-xl bg-amber-400 hover:bg-amber-300 text-[#111827] text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Charger le lecteur vidéo quand même
                </button>
              </div>
            ) : activeVideoTrack.videoUrl ? (
              <video
                ref={videoRef}
                src={activeVideoTrack.videoUrl}
                controls
                playsInline
                className="w-full max-h-[340px] rounded-xl bg-black border border-emerald-700"
              />
            ) : (
              <div className="relative rounded-xl overflow-hidden border border-amber-400/40 bg-gradient-to-br from-[#0B5D3B] via-[#0f3f22] to-[#081d13] p-5 min-h-[210px] flex flex-col justify-between">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <span className="inline-block px-2 py-0.5 rounded bg-amber-400 text-[#111827] text-[10px] font-extrabold uppercase">
                      Clip Musical Patrimonial
                    </span>
                    <p className="font-display text-base sm:text-lg font-extrabold text-white break-normal hyphens-none">
                      {activeVideoTrack.albumTitle}
                    </p>
                    <p className="text-xs text-emerald-100">
                      {activeVideoTrack.artistName} · {activeVideoTrack.origin}
                    </p>
                  </div>
                  {activeVideoTrack.coverImage && !brokenCoverIds[activeVideoTrack.itemId] && (
                    <img
                      src={activeVideoTrack.coverImage}
                      alt={activeVideoTrack.albumTitle}
                      className="w-20 h-20 rounded-xl object-cover border-2 border-amber-400/70 shrink-0 shadow"
                    />
                  )}
                </div>

                {/* Égaliseur visuel synchronisé */}
                <div className="my-4 flex items-end justify-center gap-1.5 h-12" aria-hidden="true">
                  {[35, 65, 90, 55, 80, 100, 60, 85, 45, 75, 95, 50].map((heightPct, idx) => (
                    <span
                      key={idx}
                      className={`w-2 rounded-full bg-gradient-to-t from-amber-500 to-amber-200 transition-all duration-300 ${
                        isPlaying ? 'animate-pulse' : 'opacity-45'
                      }`}
                      style={{ height: `${isPlaying ? heightPct : Math.max(20, heightPct / 3)}%` }}
                    />
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/15">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="px-3.5 py-2 min-h-[38px] rounded-xl bg-amber-400 text-[#111827] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    <span>{isPlaying ? 'Mettre en pause' : 'Lire le clip'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAudioPriorityEco(true);
                      setForceVideoInEco(false);
                    }}
                    className="px-3 py-2 min-h-[38px] rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    Passer en Audio seul (Éco-Data)
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 4. CARTE « RÉSULTAT AFRI IA EN DIRECT » LORSQUE LA RECHERCHE LOCALE EST VIDE */}
      {visible.length === 0 ? (
        <div
          data-testid="culture-ai-live-card"
          className="bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/50 rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE6E0] pb-3">
            <div className="inline-flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#B45309] shrink-0" aria-hidden="true" />
              <span className="font-display text-sm sm:text-base font-extrabold text-[#111827] break-normal hyphens-none">
                Résultat AFRI IA en direct
              </span>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[#FFFBEB] text-[#92400E] border border-amber-400 text-[11px] font-bold whitespace-nowrap">
              {searchQuery.trim() ? `Recherche : « ${searchQuery.trim()} »` : 'Archives locales vides'}
            </span>
          </div>

          {!aiPreviewItem ? (
            <div data-testid="culture-empty-search" className="text-center space-y-3 py-2">
              <h4 className="font-display text-base font-extrabold text-[#111827] break-normal hyphens-none">
                Aucune archive locale trouvée{searchQuery.trim() ? ` pour « ${searchQuery.trim()} »` : ''}
              </h4>
              <p className="text-xs sm:text-sm text-[#4B5563] max-w-xl mx-auto leading-relaxed break-normal hyphens-none">
                Interrogez AFRI IA en direct pour générer la biographie de l’artiste, son pays d’origine, ses titres emblématiques ou l’histoire culturelle associée.
              </p>
              {aiError && (
                <p className="text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2 max-w-md mx-auto">
                  {aiError}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {searchQuery.trim() && (
                  <button
                    type="button"
                    data-testid="culture-ask-ai-btn"
                    onClick={handleAskAfriAi}
                    disabled={aiLoading}
                    className="px-4 py-2.5 min-h-[44px] bg-[#14532d] hover:bg-[#0B5D3B] disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-sm break-normal hyphens-none"
                  >
                    <Sparkles className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                    <span>
                      {aiLoading
                        ? 'Génération AFRI IA en cours...'
                        : 'Générer la fiche culturelle et musicale avec AFRI IA'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('Tous');
                    setAiError(null);
                    setAiPreviewItem(null);
                  }}
                  className="px-4 py-2.5 min-h-[44px] bg-white border border-emerald-700 text-[#0B5D3B] text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                >
                  Réinitialiser les filtres
                </button>
              </div>
            </div>
          ) : (
            <div data-testid="culture-ai-live-preview" className="space-y-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0B5D3B]">
                    {aiPreviewItem.category} · Pays d’origine : {aiPreviewItem.origin}
                  </span>
                  {aiPreviewItem.genre && (
                    <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-700/40 text-[11px] font-bold text-[#14532d]">
                      {aiPreviewItem.genre}
                    </span>
                  )}
                </div>

                <h4 className="font-display text-base sm:text-lg font-extrabold text-[#111827] break-normal hyphens-none">
                  {formatCultureLiveHeading(aiPreviewItem)}
                </h4>

                {aiPreviewItem.localExpression && (
                  <p className="text-xs sm:text-sm font-semibold text-[#111827] italic bg-[#F8FAFC] border-l-2 border-amber-500 pl-2.5 py-1 rounded-r">
                    « {aiPreviewItem.localExpression} »
                  </p>
                )}

                <p className="text-xs sm:text-sm text-[#111827] leading-relaxed break-normal hyphens-none">
                  {aiPreviewItem.content}
                </p>
              </div>

              {aiPreviewItem.tracks && aiPreviewItem.tracks.length > 0 && (
                <div className="pt-3 border-t border-[#DCE6E0] space-y-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#0B5D3B] flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Titres emblématiques ({aiPreviewItem.tracks.length})</span>
                  </p>
                  <div className="space-y-2">
                    {aiPreviewItem.tracks.map((trk, idx) => {
                      const subject = aiPreviewItem.artistName || aiPreviewItem.title || '';
                      const queryStr = encodeURIComponent(`${subject} ${trk.title} officiel`);
                      const ytUrl = `https://www.youtube.com/results?search_query=${queryStr}`;
                      return (
                        <div
                          key={trk.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-3 rounded-xl border bg-[#F8FAFC] border-[#DCE6E0] text-xs w-full max-w-full min-w-0"
                        >
                          <span className="font-bold text-[#111827] min-w-0 flex-1 truncate">
                            {idx + 1}. {trk.title}
                          </span>
                          <div className="flex flex-col items-stretch sm:items-end gap-1 shrink-0 w-full sm:w-auto">
                            <a
                              href={ytUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Écouter et voir ${trk.title} sur YouTube`}
                              className="w-full box-border px-3 sm:px-4 py-2.5 min-h-[40px] rounded-xl bg-[#14532d] hover:bg-[#0B5D3B] text-white text-[11px] sm:text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-2xs"
                            >
                              <Play className="w-4 h-4 shrink-0 text-white" aria-hidden="true" />
                              <span className="truncate">Écouter &amp; Voir sur YouTube</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
                            </a>
                            {audioPriorityEco && (
                              <span className="text-[10px] text-[#4B5563] text-center sm:text-right">
                                Qualité réglable sur YouTube (Éco-Data)
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#DCE6E0]">
                <button
                  type="button"
                  data-testid="culture-save-ai-record-btn"
                  onClick={handleSaveAiPreviewToArchives}
                  className="px-4 py-2.5 min-h-[44px] bg-[#14532d] hover:bg-[#0B5D3B] text-white text-xs sm:text-sm font-bold rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-sm break-normal hyphens-none"
                >
                  <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>Enregistrer dans les archives AFRINEXIA</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAiPreviewItem(null);
                    setSearchQuery('');
                  }}
                  className="px-4 py-2.5 min-h-[44px] bg-white border border-emerald-700 text-[#0B5D3B] text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                >
                  Nouvelle recherche
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* 5. GRILLE DES FICHES CULTURELLES & FICHES ARTISTES / ALBUMS */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visible.map((item) => {
            const isMusicCard =
              item.category === 'Musique & Danse' ||
              Boolean(item.artistName) ||
              Boolean(item.tracks?.length);
            const itemTracks = item.tracks?.length
              ? item.tracks
              : isMusicCard
              ? [
                  {
                    id: `${item.id}-main`,
                    title: item.title,
                    durationSec: 12,
                    durationLabel: '0:12',
                    audioUrl: item.audioUrl,
                    videoUrl: item.videoUrl,
                  },
                ]
              : [];

            return (
              <article
                key={item.id}
                data-testid={`culture-card-${item.id}`}
                className="bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/30 rounded-2xl overflow-hidden flex flex-col justify-between shadow-sm"
              >
                {isMusicCard &&
                  !audioPriorityEco &&
                  item.coverImage &&
                  !brokenCoverIds[item.id] && (
                    <div className="relative h-44 bg-[#0f3f22] overflow-hidden border-b border-[#DCE6E0]">
                      <img
                        src={item.coverImage}
                        alt={`Pochette ${item.albumTitle || item.title}`}
                        onError={() =>
                          setBrokenCoverIds((prev) => ({ ...prev, [item.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 text-white">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-amber-300 truncate">
                          {item.genre || 'Musique africaine'}
                        </p>
                        <p className="font-display text-sm font-extrabold truncate">
                          {item.artistName || 'Artiste AFRI CULTURE'}
                        </p>
                      </div>
                    </div>
                  )}

                <div className="p-4 space-y-2.5 flex-1 flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#4B5563] break-normal hyphens-none">
                      {item.category} · {item.origin}
                    </p>
                    <div className="flex flex-wrap items-center gap-1">
                      {item.isAiGenerated && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#FFFBEB] text-[#92400E] border border-[#F59E0B] whitespace-nowrap">
                          Documenté AFRI IA
                        </span>
                      )}
                      {cultureModState.approvedIds.includes(item.id) ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#14532d] text-white border border-[#14532d] whitespace-nowrap">
                          Vérifié
                        </span>
                      ) : cultureModState.infoVerifiedIds.includes(item.id) ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#FFFBEB] text-[#92400E] border border-[#F59E0B] whitespace-nowrap">
                          Informations vérifiées
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-display text-sm sm:text-base font-extrabold text-[#111827] break-normal hyphens-none">
                      {item.title}
                    </h4>
                    {isMusicCard && (
                      <p className="text-xs font-semibold text-[#0B5D3B] mt-0.5 break-normal hyphens-none">
                        {item.artistName || 'Artiste AFRI CULTURE'}
                        {item.albumTitle ? ` · Album : ${item.albumTitle}` : ''}
                        {item.genre ? ` · ${item.genre}` : ''}
                      </p>
                    )}
                  </div>

                  {item.localExpression && (
                    <p className="text-xs sm:text-sm font-semibold text-[#111827] italic bg-[#F8FAFC] border-l-2 border-amber-500 pl-2.5 py-1 rounded-r">
                      « {item.localExpression} »
                    </p>
                  )}

                  <p className="text-xs text-[#111827] leading-relaxed break-normal hyphens-none">
                    {item.content}
                  </p>

                  {/* Liste des titres avec boutons Écouter Audio & Clip Vidéo */}
                  {itemTracks.length > 0 && (
                    <div className="mt-2 pt-2.5 border-t border-[#DCE6E0] space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[#0B5D3B] flex items-center gap-1.5">
                        <Music className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Liste des titres ({itemTracks.length})</span>
                      </p>
                      <div className="space-y-1.5">
                        {itemTracks.map((trk, idx) => {
                          const isCurrent = activeTrack?.trackId === trk.id;
                          return (
                            <div
                              key={trk.id}
                              className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-xs ${
                                isCurrent
                                  ? 'bg-emerald-50 border-emerald-700'
                                  : 'bg-[#F8FAFC] border-[#DCE6E0]'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <p className="font-semibold text-[#111827] truncate">
                                  {idx + 1}. {trk.title}
                                </p>
                                <p className="text-[10px] text-[#4B5563]">
                                  Durée : {trk.durationLabel}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  data-testid={`culture-play-track-${trk.id}`}
                                  onClick={() => handleSelectAndPlayTrack(trk.id)}
                                  className="px-2.5 py-1.5 min-h-[36px] rounded-lg bg-[#14532d] hover:bg-[#0B5D3B] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                >
                                  {isCurrent && isPlaying ? (
                                    <>
                                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>Pause</span>
                                    </>
                                  ) : (
                                    <>
                                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>Audio</span>
                                    </>
                                  )}
                                </button>
                                {!audioPriorityEco && (
                                  <button
                                    type="button"
                                    data-testid={`culture-video-track-${trk.id}`}
                                    onClick={() => handleOpenVideoClip(trk.id)}
                                    className="px-2.5 py-1.5 min-h-[36px] rounded-lg bg-[#FFFBEB] hover:bg-amber-100 text-[#92400E] border border-amber-400 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                  >
                                    <Film className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Vidéo</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <p className="text-[11px] text-[#4B5563] pt-2 mt-auto border-t border-[#DCE6E0] break-normal hyphens-none">
                    {item.rightsNote}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 6. AJOUT DE NOUVEAUX TITRES, ALBUMS ET ARCHIVES (FORMULAIRE À 2 ONGLETS) */}
      <section
        data-testid="culture-contribute-section"
        className="bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm"
      >
        <div className="space-y-1">
          <h3 className="font-display text-sm sm:text-base font-extrabold text-[#111827] inline-flex items-center gap-2 break-normal hyphens-none">
            <Plus className="w-4 h-4 text-[#0B5D3B]" aria-hidden="true" />
            <span>Partager un proverbe, un patrimoine ou une œuvre musicale</span>
          </h3>
          <p className="text-xs text-[#4B5563] break-normal hyphens-none">
            Choisissez l’onglet adapté et publiez directement dans Module 07 ou soumettez à l’approbation du Fondateur (Module 12).
          </p>
        </div>

        {/* Deux onglets clairs */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 gap-2"
          role="tablist"
          data-linguistic-tabs="true"
        >
          <button
            type="button"
            role="tab"
            aria-selected={formTab === 'heritage'}
            data-testid="culture-tab-heritage"
            onClick={() => {
              setFormTab('heritage');
              setFormError(null);
              setFormSuccess(null);
            }}
            className={`px-3.5 py-2.5 min-h-[44px] rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer break-normal hyphens-none ${
              formTab === 'heritage'
                ? 'bg-[#14532d] text-white border-[#14532d]'
                : 'bg-[#F8FAFC] text-[#111827] border-[#DCE6E0] hover:border-emerald-700'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Ajouter un patrimoine / proverbe</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={formTab === 'music'}
            data-testid="culture-tab-music"
            onClick={() => {
              setFormTab('music');
              setFormError(null);
              setFormSuccess(null);
            }}
            className={`px-3.5 py-2.5 min-h-[44px] rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer break-normal hyphens-none ${
              formTab === 'music'
                ? 'bg-[#14532d] text-white border-[#14532d]'
                : 'bg-[#F8FAFC] text-[#111827] border-[#DCE6E0] hover:border-emerald-700'
            }`}
          >
            <Music className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Publier une musique ou un album</span>
          </button>
        </div>

        {/* Mode de publication : Direct Module 07 ou File Décisions Fondateur */}
        <div className="bg-[#F8FAFC] border border-[#DCE6E0] rounded-xl p-3 space-y-2">
          <p className="text-[11px] font-bold text-[#0B5D3B] uppercase tracking-wide flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Destination de l’ajout</span>
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <label className="flex-1 flex items-center gap-2 px-3 py-2 bg-white border border-emerald-700 rounded-lg text-xs font-semibold text-[#111827] cursor-pointer">
              <input
                type="radio"
                name="culture-publish-mode"
                value="immediate"
                checked={publishMode === 'immediate'}
                onChange={() => setPublishMode('immediate')}
                className="accent-[#0B5D3B]"
              />
              <span>Publier immédiatement dans le flux</span>
            </label>
            <label className="flex-1 flex items-center gap-2 px-3 py-2 bg-white border border-emerald-700 rounded-lg text-xs font-semibold text-[#111827] cursor-pointer">
              <input
                type="radio"
                name="culture-publish-mode"
                value="founder_queue"
                checked={publishMode === 'founder_queue'}
                onChange={() => setPublishMode('founder_queue')}
                className="accent-[#0B5D3B]"
              />
              <span>Envoyer dans « Décisions Fondateur » (Admin)</span>
            </label>
          </div>
        </div>

        {formError && (
          <p
            data-testid="culture-form-error"
            className="text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2"
          >
            {formError}
          </p>
        )}
        {formSuccess && (
          <p
            data-testid="culture-form-success"
            className="text-xs font-semibold text-[#14532d] bg-emerald-50 border border-emerald-700 rounded-xl px-3 py-2"
          >
            {formSuccess}
          </p>
        )}

        {formTab === 'heritage' ? (
          <form onSubmit={handleHeritageSubmit} className="space-y-3" data-testid="culture-form-heritage">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={heritageTitle}
                onChange={(e) => setHeritageTitle(e.target.value)}
                placeholder="Titre *"
                required
                className="px-3 py-2.5 min-h-[44px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs"
              />
              <input
                type="text"
                value={heritageOrigin}
                onChange={(e) => setHeritageOrigin(e.target.value)}
                placeholder="Pays ou région (ex. Congo)"
                className="px-3 py-2.5 min-h-[44px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs"
              />
              <select
                value={heritageCategory}
                onChange={(e) => setHeritageCategory(e.target.value as CultureItem['category'])}
                aria-label="Catégorie culturelle"
                className="px-3 py-2.5 min-h-[44px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs"
              >
                <option value="Proverbe">Proverbe</option>
                <option value="Gastronomie">Gastronomie</option>
                <option value="Patrimoine & Histoire">Patrimoine &amp; Histoire</option>
                <option value="Musique & Danse">Musique &amp; Danse</option>
              </select>
            </div>
            <input
              type="text"
              value={heritageLocalExpr}
              onChange={(e) => setHeritageLocalExpr(e.target.value)}
              placeholder="Expression en langue locale (optionnel)"
              className="w-full px-3 py-2.5 min-h-[44px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs"
            />
            <textarea
              rows={3}
              value={heritageContent}
              onChange={(e) => setHeritageContent(e.target.value)}
              placeholder="Signification / Histoire culturelle *"
              required
              className="w-full px-3 py-2.5 bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs"
            />
            <label className="flex items-start gap-2.5 text-xs text-[#111827] cursor-pointer">
              <input
                type="checkbox"
                checked={heritageRightsChecked}
                onChange={(e) => setHeritageRightsChecked(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-[#087443] shrink-0"
              />
              <span className="break-normal hyphens-none">
                Je certifie que ce contenu appartient au patrimoine libre ou respecte les droits d’utilisation.
              </span>
            </label>
            <button
              type="submit"
              data-testid="culture-submit-heritage"
              disabled={!heritageRightsChecked || !heritageTitle.trim() || !heritageContent.trim()}
              className="px-4 py-2.5 min-h-[44px] bg-[#14532d] hover:bg-[#0B5D3B] disabled:opacity-45 text-white text-xs font-bold rounded-xl cursor-pointer whitespace-nowrap"
            >
              {publishMode === 'founder_queue'
                ? 'Soumettre au Fondateur'
                : 'Ajouter aux archives'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleMusicSubmit} className="space-y-3" data-testid="culture-form-music">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={musicArtist}
                onChange={(e) => setMusicArtist(e.target.value)}
                placeholder="Nom de l’artiste *"
                required
                className="px-3 py-2.5 min-h-[44px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs"
              />
              <input
                type="text"
                value={musicTitle}
                onChange={(e) => setMusicTitle(e.target.value)}
                placeholder="Titre du morceau ou de l’album *"
                required
                className="px-3 py-2.5 min-h-[44px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs"
              />
              <input
                type="text"
                value={musicGenre}
                onChange={(e) => setMusicGenre(e.target.value)}
                placeholder="Genre (ex. Rumba congolaise, Afrobeats, Kora)"
                className="px-3 py-2.5 min-h-[44px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs"
              />
              <input
                type="text"
                value={musicOrigin}
                onChange={(e) => setMusicOrigin(e.target.value)}
                placeholder="Pays (ex. République du Congo)"
                className="px-3 py-2.5 min-h-[44px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
              <input
                type="url"
                value={musicMediaUrl}
                onChange={(e) => setMusicMediaUrl(e.target.value)}
                placeholder="Lien Audio ou Vidéo (https://... optionnel)"
                className="px-3 py-2.5 min-h-[44px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs"
              />
              <label className="px-3 py-2.5 min-h-[44px] bg-[#F8FAFC] hover:bg-emerald-50 border border-dashed border-emerald-700 rounded-xl text-xs font-semibold text-[#0B5D3B] inline-flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {musicUploadedFileName
                    ? `Fichier prêt : ${musicUploadedFileName}`
                    : 'Importer un fichier Audio / Vidéo'}
                </span>
                <input
                  type="file"
                  accept="audio/*,video/*"
                  onChange={handleMediaFileChange}
                  className="sr-only"
                />
              </label>
            </div>

            <textarea
              rows={2}
              value={musicDescription}
              onChange={(e) => setMusicDescription(e.target.value)}
              placeholder="Présentation du morceau ou de l’album (optionnel)"
              className="w-full px-3 py-2.5 bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs"
            />

            <label className="flex items-start gap-2.5 text-xs text-[#111827] cursor-pointer">
              <input
                type="checkbox"
                data-testid="culture-music-rights-checkbox"
                checked={musicRightsChecked}
                onChange={(e) => setMusicRightsChecked(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-[#087443] shrink-0"
              />
              <span className="break-normal hyphens-none">
                Je certifie détenir les droits d’auteur ou disposer d’une licence libre autorisant la diffusion sur AFRINEXIA.
              </span>
            </label>

            <button
              type="submit"
              data-testid="culture-submit-music"
              disabled={!musicRightsChecked || !musicArtist.trim() || !musicTitle.trim()}
              className="px-4 py-2.5 min-h-[44px] bg-[#14532d] hover:bg-[#0B5D3B] disabled:opacity-45 text-white text-xs font-bold rounded-xl cursor-pointer whitespace-nowrap"
            >
              {publishMode === 'founder_queue'
                ? 'Soumettre au Fondateur'
                : 'Publier dans AFRI CULTURE'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}

/* ======================== 9. AFRI NEWS ======================== */
function normalizeNewsArticles(
  list: NewsArticle[],
  timeZone = AFRICA_NEWS_TIMEZONE
): NewsArticle[] {
  const cleaned = list.map((article) => {
    const cleanedContent = cleanRssDescription(article.content || '');
    const cleanedSummary = formatRssSummaryForDisplay(article.summary || cleanedContent, 220);
    return {
      ...article,
      title: cleanRssDescription(article.title) || article.title,
      summary: cleanedSummary,
      content: cleanedContent || cleanedSummary,
    };
  });
  return sortNewsArticlesNewestFirst(cleaned, new Date(), timeZone);
}

export function AfricaNewsPanel({
  ecoMode,
  isOffline,
  onReport,
}: {
  ecoMode: boolean;
  isOffline: boolean;
  onReport: (module: 'AFRI NEWS', title: string, reason: string) => void;
}) {
  const browserTimeZone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || AFRICA_NEWS_TIMEZONE;
    } catch {
      return AFRICA_NEWS_TIMEZONE;
    }
  }, []);

  const [articles, setArticles] = useState<NewsArticle[]>(() => {
    try {
      const cached = localStorage.getItem('africa_news_cache_v2');
      const cachedTime = localStorage.getItem('africa_news_time_v2');
      if (cached && cachedTime) {
        const parsedTime = Number(cachedTime);
        const twoHours = 2 * 3600 * 1000;
        if (Date.now() - parsedTime < twoHours) {
          const parsedArticles = JSON.parse(cached);
          if (Array.isArray(parsedArticles) && parsedArticles.length > 0) {
            return normalizeNewsArticles(parsedArticles, browserTimeZone);
          }
        }
      }
    } catch {
      // fallback
    }
    return sortNewsArticlesNewestFirst(SEED_NEWS, new Date(), browserTimeZone);
  });
  const [catFilter, setCatFilter] = useState('Tous');
  const [searchQuery, setSearchQuery] = useState('');
  const [speakingArticleId, setSpeakingArticleId] = useState<string | null>(null);
  const [summaries, setSummaries] = useState<Record<string, string>>({});
  const [articleSources, setArticleSources] = useState<
    Record<string, Array<{ uri: string; title: string }>>
  >({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [newsError, setNewsError] = useState<string | null>(null);
  const [supplementStatus, setSupplementStatus] = useState<'not_needed' | 'ok' | 'unavailable' | null>(null);
  const [liveSearchLoading, setLiveSearchLoading] = useState(false);
  const [liveSearchResult, setLiveSearchResult] = useState<{
    query: string;
    text: string;
    sources: Array<{ uri: string; title: string }>;
  } | null>(null);
  const didAutoRefreshRef = useRef(false);

  const currentDateStr = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: browserTimeZone,
  }).format(new Date());

  const newsModState = loadNewsModerationState(getSafeLocalStorage());
  const visible = sortNewsArticlesNewestFirst(articles, new Date(), browserTimeZone).filter((a) => {
    if (newsModState.deletedIds.includes(a.id)) return false;
    const matchCat = catFilter === 'Tous' || a.category === catFilter;
    const q = searchQuery.toLowerCase().trim();
    const matchQuery =
      !q ||
      a.title.toLowerCase().includes(q) ||
      a.summary.toLowerCase().includes(q) ||
      a.source.toLowerCase().includes(q) ||
      a.category.toLowerCase().includes(q);
    return matchCat && matchQuery;
  });

  const handleToggleSpeech = async (article: NewsArticle) => {
    if (speakingArticleId === article.id) {
      cancelActiveSpeech();
      setSpeakingArticleId(null);
      return;
    }
    const cleanedDisplayText = formatRssSummaryForDisplay(article.summary || article.content, 400);
    const textToSpeak = `${article.title}. ${cleanedDisplayText}`;
    setSpeakingArticleId(article.id);
    await speakWithGeminiOrFallback(textToSpeak, {
      langHint: 'fr-FR',
      voiceStyle: 'africaine',
      onEnd: () => setSpeakingArticleId(null),
      onError: () => setSpeakingArticleId(null),
    });
  };

  const handleRefreshNews = async (force = true) => {
    if (isOffline) {
      setNewsError('Actualisation en ligne impossible hors-ligne. Affichage des actualités enregistrées.');
      return;
    }
    setNewsError(null);
    setRefreshing(true);
    try {
      const params = new URLSearchParams({ tz: browserTimeZone });
      if (force) params.set('force', '1');
      const data = await fetchSafeJson<{
        articles?: NewsArticle[];
        todaySupplementStatus?: 'not_needed' | 'ok' | 'unavailable';
      }>(`/api/news/rss?${params.toString()}`);
      setSupplementStatus(data.todaySupplementStatus ?? null);
      if (Array.isArray(data.articles) && data.articles.length > 0) {
        const normalized = normalizeNewsArticles(data.articles, browserTimeZone);
        setArticles(normalized);
        try {
          localStorage.setItem('africa_news_cache_v2', JSON.stringify(normalized));
          localStorage.setItem('africa_news_time_v2', String(Date.now()));
        } catch {
          // ignore storage limits
        }
      }
    } catch (err) {
      setNewsError(err instanceof Error ? err.message : 'Impossible de récupérer les flux RSS.');
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (didAutoRefreshRef.current || isOffline) return;
    const hasTodayArticle = articles.some((a) => isNewsArticleToday(a, new Date(), browserTimeZone));
    let cacheFresh = false;
    try {
      const cachedTime = Number(localStorage.getItem('africa_news_time_v2') || '0');
      cacheFresh = cachedTime > 0 && Date.now() - cachedTime < 15 * 60 * 1000;
    } catch {
      cacheFresh = false;
    }
    if (!hasTodayArticle || !cacheFresh) {
      didAutoRefreshRef.current = true;
      void handleRefreshNews(false);
    }
  }, [isOffline, browserTimeZone]);

  const handleLiveWebSearch = async (queryToSearch?: string) => {
    const q = (queryToSearch || searchQuery).trim();
    if (!q || liveSearchLoading) return;
    if (isOffline) {
      setNewsError('Recherche web Google Search indisponible hors-ligne.');
      return;
    }
    setNewsError(null);
    setLiveSearchLoading(true);
    try {
      const data = await fetchSafeJson<{ result?: string; sources?: Array<{ uri: string; title?: string }> }>('/api/news/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, category: catFilter }),
      });
      setLiveSearchResult({
        query: q,
        text: data.result || '',
        sources: (data.sources || []).map((s) => ({ uri: s.uri, title: s.title || s.uri })),
      });
    } catch (err) {
      setNewsError(err instanceof Error ? err.message : 'Échec de la recherche Google Search.');
    } finally {
      setLiveSearchLoading(false);
    }
  };

  const handleSummarize = async (article: NewsArticle) => {
    if (isOffline) {
      setNewsError('Résumé IA indisponible hors-ligne. Le résumé éditorial reste lisible.');
      return;
    }
    setNewsError(null);
    setLoadingId(article.id);
    try {
      const data = await callAfricaAiAgent<{ result?: string; sources?: Array<{ uri: string; title?: string }> }>({
        task: 'news_summary',
        input: `${article.title}\nMédia: ${article.source}\nStatut: ${article.verification}\n${article.content}`,
        ecoMode,
      });
      if (data.result) {
        setSummaries((prev) => ({ ...prev, [article.id]: data.result! }));
      }
      if (Array.isArray(data.sources) && data.sources.length > 0) {
        const normalizedSources = data.sources.map((s) => ({ uri: s.uri, title: s.title || s.uri }));
        setArticleSources((prev) => ({ ...prev, [article.id]: normalizedSources }));
      }
    } catch (err) {
      setNewsError(err instanceof Error ? err.message : 'Erreur lors du résumé IA.');
    } finally {
      setLoadingId(null);
    }
  };

  const handleReportArticle = (article: NewsArticle) => {
    setArticles((prev) =>
      prev.map((a) => (a.id === article.id ? { ...a, reported: true } : a))
    );
    onReport(
      'AFRI NEWS',
      article.title,
      `Signalement information douteuse (${article.verification})`
    );
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#111827]">
            Date du jour : <span className="font-bold font-mono-num">{currentDateStr}</span>
          </p>
          <p className="text-xs text-[#4B5563] mt-0.5">
            Flux RSS (Vox Congo, RFI, BAD) complétés automatiquement par Google Search si aucun article du jour n’est disponible.
          </p>
          {supplementStatus === 'unavailable' && (
            <p className="text-[11px] text-[#4B5563] mt-1">
              Flux RSS officiels affichés · Le complément Google Search en direct est temporairement en pause (quota API atteint).
            </p>
          )}
        </div>
        <button
          type="button"
          disabled={refreshing || isOffline}
          onClick={() => handleRefreshNews(true)}
          className="px-4 py-2.5 min-h-[42px] bg-[#14532d] hover:bg-[#0f3d22] disabled:opacity-50 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{refreshing ? 'Actualisation RSS en cours...' : 'Actualiser les flux'}</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4B5563]" aria-hidden="true" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleLiveWebSearch();
              }
            }}
            placeholder="Rechercher une actualité ou un fait à vérifier..."
            className="w-full pl-10 pr-4 py-3 bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs sm:text-sm text-[#111827]"
          />
        </div>
        <button
          type="button"
          disabled={liveSearchLoading || !searchQuery.trim()}
          onClick={() => handleLiveWebSearch()}
          className="px-4 py-3 bg-[#14532d] hover:bg-[#0f3d22] disabled:opacity-50 text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors shadow-2xs"
        >
          <Globe className={`w-3.5 h-3.5 ${liveSearchLoading ? 'animate-spin' : ''}`} />
          <span>{liveSearchLoading ? 'Vérification Google Search...' : 'Vérifier en direct (Google Search)'}</span>
        </button>
      </div>

      {liveSearchResult && (
        <div className="bg-[#F8FAFC] border-2 border-[#E5E7EB] rounded-2xl p-4 sm:p-5 space-y-3 relative shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-[#111827]">
              <Globe className="w-4 h-4 shrink-0" />
              <h4 className="font-display text-sm font-bold">
                Vérification en direct (Google Search) : « {liveSearchResult.query} »
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setLiveSearchResult(null)}
              className="text-xs text-[#4B5563] hover:text-[#111827] font-semibold cursor-pointer px-2.5 py-1 bg-white border border-[#DCE6E0] rounded-lg"
            >
              Fermer
            </button>
          </div>

          <div className="text-xs sm:text-sm text-[#111827] whitespace-pre-wrap leading-relaxed bg-white border border-[#DCE6E0] rounded-xl p-3.5">
            {liveSearchResult.text}
          </div>

          {liveSearchResult.sources.length > 0 && (
            <div className="text-xs pt-1">
              <p className="font-semibold text-[#111827] mb-1.5 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                <span>Sources journalistiques vérifiées en ligne :</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {liveSearchResult.sources.map((s, idx) => (
                  <a
                    key={idx}
                    href={s.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-[#EBF7F0] border border-[#DCE6E0] rounded-lg text-[11px] font-medium text-[#111827] transition-colors truncate max-w-[280px]"
                  >
                    <ExternalLink className="w-3 h-3 shrink-0" />
                    <span className="truncate">{s.title || s.uri}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['Tous', 'Congo', 'Afrique', 'Monde', 'Économie'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg border cursor-pointer ${
                catFilter === cat
                  ? 'bg-[#14532d] text-white border-[#14532d]'
                  : 'bg-white text-[#4B5563] border-[#DCE6E0]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <p className="text-xs text-[#4B5563]">
          Tri : du plus récent au plus ancien · Articles du jour en haut
        </p>
      </div>

      {newsError && (
        <div role="alert" className="bg-[#F8FAFC] border border-[#DCE6E0] text-[#B45309] rounded-xl p-3 text-xs">
          {newsError}
        </div>
      )}

      <div className="space-y-4">
        {visible.length === 0 ? (
          <div className="bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl p-8 text-center text-xs text-[#4B5563]">
            Aucune actualité ne correspond à votre recherche.
          </div>
        ) : (
          visible.map((article) => (
            <article
              key={article.id}
              className="bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl p-4 sm:p-5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B5563]">
                <span className="font-semibold text-[#111827]">{article.category}</span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#111827]">{article.source}</span>
                <span aria-hidden="true">·</span>
                <span>{article.publishedAt}</span>
                {isNewsArticleToday(article, new Date(), browserTimeZone) && (
                  <span className="font-semibold text-[#111827] bg-[#EBF7F0] border border-[#E5E7EB] px-2 py-0.5 rounded-md">
                    Aujourd&apos;hui
                  </span>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#B45309] bg-[#F8FAFC] px-2 py-0.5 rounded-md">
                  {article.verification}
                </span>
                {newsModState.approvedIds.includes(article.id) ? (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#14532d] text-white border border-[#14532d]">
                    Vérifié
                  </span>
                ) : newsModState.infoVerifiedIds.includes(article.id) ? (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#FFFBEB] text-[#92400E] border border-[#F59E0B]">
                    Informations vérifiées
                  </span>
                ) : null}
              </div>

              <h3 className="font-display text-base font-bold text-[#111827]">{article.title}</h3>
              <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                {formatRssSummaryForDisplay(article.summary || article.content, 400)}
              </p>

              {summaries[article.id] && (
                <div className="bg-[#F8FAFC] border border-[#DCE6E0] rounded-xl p-3.5 text-xs text-[#111827] whitespace-pre-wrap leading-relaxed space-y-2">
                  <strong className="text-[#111827] block">
                    Vérification & Résumé IA (Google Search · AFRI NEWS) :
                  </strong>
                  <div>{summaries[article.id]}</div>
                  {articleSources[article.id] && articleSources[article.id].length > 0 && (
                    <div className="pt-2 border-t border-[#DCE6E0]">
                      <p className="font-semibold text-[#111827] mb-1 flex items-center gap-1">
                        <Globe className="w-3 h-3 shrink-0" />
                        <span>Sources vérifiées :</span>
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {articleSources[article.id].map((s, idx) => (
                          <a
                            key={idx}
                            href={s.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-white border border-[#DCE6E0] rounded text-[11px] text-[#111827] hover:underline truncate max-w-[240px]"
                          >
                            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{s.title || s.uri}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center gap-2.5">
                {article.link && (
                  <a
                    href={article.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 min-h-[38px] bg-[#14532d] hover:bg-[#0f3d22] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Lire l'article original</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => handleToggleSpeech(article)}
                  className={`px-3.5 py-2 min-h-[38px] border text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    speakingArticleId === article.id
                      ? 'bg-[#14532d] text-white border-[#14532d]'
                      : 'bg-white hover:bg-[#F1F5F9] text-[#111827] border-[#DCE6E0]'
                  }`}
                >
                  {speakingArticleId === article.id ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Arrêter</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Écouter</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={loadingId === article.id || isOffline}
                  onClick={() => handleSummarize(article)}
                  className="px-3.5 py-2 min-h-[38px] bg-[#F8FAFC] hover:bg-[#EBF7F0] text-[#111827] border border-[#DCE6E0] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {loadingId === article.id ? 'Résumé en cours...' : 'Résumer simplement'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={article.reported}
                  onClick={() => handleReportArticle(article)}
                  className="px-3.5 py-2 min-h-[38px] bg-white border border-[#DCE6E0] text-xs font-medium text-[#B45309] rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {article.reported ? 'Signalé' : 'Signaler'}
                  </span>
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}

/* ======================== 10. AFRI MAP ======================== */
export function AfricaMapPanel() {
  const [places] = useState<MapPlace[]>(SEED_MAP_PLACES);
  const [selectedPlace, setSelectedPlace] = useState<MapPlace>(SEED_MAP_PLACES[0]);
  const [typeFilter, setTypeFilter] = useState('Tous');
  const [favorites, setFavorites] = useState<string[]>(['map-1']);
  const [geoMessage, setGeoMessage] = useState<string>(
    'Localisation GPS désactivée par défaut (activable sur votre autorisation).'
  );

  const visiblePlaces =
    typeFilter === 'Tous' ? places : places.filter((p) => p.type === typeFilter);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const requestLocation = () => {
    setGeoMessage('Demande d’autorisation GPS en cours...');
    requestGeolocationPermission((result) => {
      if (result.ok && result.latitude !== undefined && result.longitude !== undefined) {
        setGeoMessage(
          `Position autorisée (${result.latitude.toFixed(4)}, ${result.longitude.toFixed(
            4
          )}) · Réseau Brazzaville prêt.`
        );
      } else {
        setGeoMessage(
          result.errorMessage || 'Autorisation GPS refusée : mode exploration manuelle actif.'
        );
      }
    }, true);
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#F8FAFC] border border-[#DCE6E0] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-[#111827]">{geoMessage}</p>
        <button
          type="button"
          onClick={requestLocation}
          className="px-3.5 py-2 min-h-[38px] bg-[#14532d] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Autoriser ma position</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {['Tous', 'Marché', 'Santé', 'Éducation', 'Transport', 'Service Financier'].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTypeFilter(t)}
            className={`px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg border cursor-pointer ${
              typeFilter === t
                ? 'bg-[#14532d] text-white border-[#14532d]'
                : 'bg-white text-[#4B5563] border-[#DCE6E0]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Carte schématique interactive de Brazzaville */}
        <div className="lg:col-span-7 bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl p-4 relative min-h-[290px] overflow-hidden">
          <p className="text-xs font-bold text-[#111827] mb-2">
            Carte pilote · Brazzaville & Fleuve Congo
          </p>
          <svg
            viewBox="0 0 400 240"
            className="w-full h-56 rounded-xl bg-[#F8FBF9] border border-[#DCE6E0]"
            role="img"
            aria-label="Carte interactive des quartiers de Brazzaville"
          >
            {/* Fleuve Congo */}
            <path
              d="M 10 215 Q 150 190 250 155 T 390 110 L 400 240 L 0 240 Z"
              fill="#D4E8F2"
            />
            <text x="275" y="205" fontSize="10" fill="#2A6282" fontWeight="600">
              Fleuve Congo
            </text>
            {/* Axes principaux */}
            <line x1="70" y1="165" x2="310" y2="50" stroke="#CBD8D0" strokeWidth="2" />
            <line x1="150" y1="35" x2="220" y2="175" stroke="#CBD8D0" strokeWidth="2" />
            {visiblePlaces.map((place) => {
              const cx = (place.xPercent / 100) * 380 + 10;
              const cy = (place.yPercent / 100) * 210 + 10;
              const isSelected = selectedPlace.id === place.id;
              return (
                <g
                  key={place.id}
                  onClick={() => setSelectedPlace(place)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 10 : 7}
                    fill={isSelected ? '#d97706' : '#14532d'}
                    stroke="#145B3B"
                    strokeWidth="2"
                  />
                  <text
                    x={cx + 11}
                    y={cy + 3}
                    fontSize="9"
                    fill="#1A241E"
                    fontWeight={isSelected ? '700' : '500'}
                  >
                    {place.district}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="mt-3 bg-white border border-[#DCE6E0] rounded-xl p-3 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#111827]">
                {selectedPlace.type} · {selectedPlace.district}
              </p>
              <p className="font-display text-sm font-bold text-[#111827]">
                {selectedPlace.name}
              </p>
              <p className="text-xs text-[#4B5563] mt-0.5">
                {selectedPlace.address} · Horaires : {selectedPlace.hours}
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleFavorite(selectedPlace.id)}
              className="px-3 py-2 min-h-[38px] bg-[#F8FAFC] text-[#111827] border border-[#DCE6E0] rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  favorites.includes(selectedPlace.id) ? 'fill-[#d97706] text-[#B45309]' : ''
                }`}
                aria-hidden="true"
              />
              <span>{favorites.includes(selectedPlace.id) ? 'Favori' : 'Enregistrer'}</span>
            </button>
          </div>
        </div>

        {/* Liste des points d'intérêt */}
        <div className="lg:col-span-5 space-y-2">
          {visiblePlaces.map((place) => (
            <button
              key={place.id}
              type="button"
              onClick={() => setSelectedPlace(place)}
              className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                selectedPlace.id === place.id
                  ? 'bg-[#14532d] text-white border-[#14532d]'
                  : 'bg-white text-[#111827] border-[#DCE6E0] hover:border-[#14532d]'
              }`}
            >
              <div>
                <p className="text-xs font-bold">{place.name}</p>
                <p
                  className={`text-[11px] mt-0.5 ${
                    selectedPlace.id === place.id ? 'text-[#4B5563]' : 'text-[#4B5563]'
                  }`}
                >
                  {place.district} · {place.type}
                </p>
              </div>
              <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ======================== 8. AFRI LEARN ======================== */
export function AfricaLearnPanel({
  ecoMode,
  isOffline,
}: {
  ecoMode: boolean;
  isOffline: boolean;
}) {
  const [selectedCourseId, setSelectedCourseId] = useState(SEED_COURSES[0].id);
  const [answers, setAnswers] = useState<Record<string, Record<string, number>>>({});
  const [submittedCourses, setSubmittedCourses] = useState<Record<string, boolean>>({});
  const [tutorNote, setTutorNote] = useState<Record<string, string>>({});
  const [loadingTutor, setLoadingTutor] = useState(false);

  const course = SEED_COURSES.find((c) => c.id === selectedCourseId) ?? SEED_COURSES[0];
  const courseAnswers = answers[course.id] ?? {};
  const isSubmitted = Boolean(submittedCourses[course.id]);

  const correctMap: Record<string, number> = {};
  course.quiz.forEach((q) => {
    correctMap[q.id] = q.correctIndex;
  });
  const score = calculateQuizScore(courseAnswers, correctMap);

  const selectOption = (questionId: string, optionIdx: number) => {
    setAnswers((prev) => ({
      ...prev,
      [course.id]: {
        ...(prev[course.id] ?? {}),
        [questionId]: optionIdx,
      },
    }));
  };

  const askAiTutor = async () => {
    if (isOffline) return;
    setLoadingTutor(true);
    try {
      const data = await callAfricaAiAgent<{ result?: string }>({
        task: 'learn_explain',
        input: `Cours : ${course.title}. Résumé : ${course.lessonSummary}`,
        ecoMode,
      });
      if (data.result) {
        setTutorNote((prev) => ({ ...prev, [course.id]: data.result! }));
      }
    } catch (err) {
      setTutorNote((prev) => ({
        ...prev,
        [course.id]: err instanceof Error ? err.message : 'Impossible de contacter AFRI IA pour le moment.',
      }));
    } finally {
      setLoadingTutor(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-4 space-y-2.5">
        <h3 className="font-display text-sm font-bold text-[#111827]">
          Parcours de formation ({SEED_COURSES.length})
        </h3>
        {SEED_COURSES.map((c) => {
          const active = c.id === course.id;
          const completed = Boolean(submittedCourses[c.id]);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCourseId(c.id)}
              className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#14532d] text-white border-[#14532d]'
                  : 'bg-white text-[#111827] border-[#DCE6E0] hover:border-[#14532d]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className={active ? 'text-amber-400' : 'text-white font-semibold'}>
                  {c.track} · {c.level}
                </span>
                <span className="font-mono-num">{c.duration}</span>
              </div>
              <p className="font-display text-sm font-bold mt-1">{c.title}</p>
              {completed && (
                <p className={`text-[11px] mt-1.5 ${active ? 'text-[#4B5563]' : 'text-[#111827]'}`}>
                  Quiz validé
                </p>
              )}
            </button>
          );
        })}
      </div>

      <div className="lg:col-span-8 bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl p-5 space-y-4">
        <div className="pb-3 border-b border-[#DCE6E0]">
          <p className="text-xs font-medium text-[#111827]">
            {course.track} · {course.level} · {course.duration}
          </p>
          <h3 className="font-display text-lg font-bold text-[#111827] mt-1">{course.title}</h3>
          <p className="text-sm text-[#4B5563] mt-2 leading-relaxed">{course.lessonSummary}</p>
        </div>

        <div>
          <h4 className="text-xs font-bold text-[#111827] inline-flex items-center gap-1.5 mb-2">
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Points clés à retenir</span>
          </h4>
          <ul className="space-y-1.5 text-xs text-[#111827]">
            {course.keyTakeaways.map((point, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#111827] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <button
            type="button"
            disabled={loadingTutor || isOffline}
            onClick={askAiTutor}
            className="px-3.5 py-2 min-h-[38px] bg-[#F8FAFC] text-[#111827] border border-[#DCE6E0] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{loadingTutor ? 'Explication en cours...' : 'Demander un exemple au Tuteur IA'}</span>
          </button>
          {tutorNote[course.id] && (
            <div className="mt-2.5 bg-[#F8FAFC] border border-[#DCE6E0] rounded-xl p-3 text-xs text-[#111827] whitespace-pre-wrap">
              {tutorNote[course.id]}
            </div>
          )}
        </div>

        {/* Quiz d'évaluation */}
        <div className="pt-4 border-t border-[#DCE6E0] space-y-4">
          <h4 className="font-display text-sm font-bold text-[#111827]">
            Évaluation rapide ({course.quiz.length} question{course.quiz.length > 1 ? 's' : ''})
          </h4>
          <div className="divide-y divide-[#E5E7EB]">
            {course.quiz.map((q, qIdx) => (
              <div key={q.id} className="py-3.5 first:pt-0 space-y-2">
                <p className="text-xs font-semibold text-[#111827]">
                  {qIdx + 1}. {q.question}
                </p>
                <div className="space-y-1.5">
                  {q.options.map((opt, optIdx) => {
                    const chosen = courseAnswers[q.id] === optIdx;
                    return (
                      <label
                        key={optIdx}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs cursor-pointer border transition-colors ${
                          chosen
                            ? 'bg-[#F8FAFC] border-[#DCE6E0] font-semibold text-[#111827]'
                            : 'bg-white border-[#DCE6E0] text-[#111827] hover:bg-[#F8FBF9]'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`${course.id}-${q.id}`}
                          checked={chosen}
                          onChange={() => selectOption(q.id, optIdx)}
                          className="accent-[#087443]"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setSubmittedCourses((prev) => ({ ...prev, [course.id]: true }))}
              className="px-4 py-2 min-h-[42px] bg-[#14532d] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              Valider mes réponses
            </button>

            {isSubmitted && (
              <p
                data-testid="learn-quiz-score"
                className="text-xs font-bold font-mono-num text-[#111827]"
              >
                Score obtenu : {score.correct}/{score.total} ({score.percentage}%)
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
