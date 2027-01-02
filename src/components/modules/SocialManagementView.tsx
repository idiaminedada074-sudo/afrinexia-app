import { useState } from 'react';
import {
  ThumbsUp,
  MessageSquare,
  Flag,
  UserPlus,
  Check,
  Store,
  Volume2,
  CheckCircle2,
  X,
  Send,
} from 'lucide-react';
import {
  SEED_POSTS,
  SEED_CONNECT_PROFILES,
  type CommunityPost,
  type ConnectProfile,
} from '../../data/seedData';
import { type ModuleId, type UserCategory } from '../../utils/ecosystem';
import {
  loadCommunityModerationState,
  loadConnectModerationState,
  loadModerationReports,
  saveCustomCommunityPosts,
} from '../../utils/managementHelpers';
import { getSafeLocalStorage } from '../../utils/sessionPrefs';
import { speakEnhancedText } from '../../utils/voiceEngine';

/* ======================== 10. AFRI COMMUNITY ======================== */
export function AfricaCommunityPanel({
  userName,
  userCategory,
  onReport,
  onOpenModule,
}: {
  userName: string;
  userCategory: UserCategory;
  onReport: (module: 'AFRI COMMUNITY', title: string, reason: string) => void;
  onOpenModule?: (id: ModuleId) => void;
}) {
  const communityModState = loadCommunityModerationState(getSafeLocalStorage());
  const [posts, setPosts] = useState<CommunityPost[]>(() => {
    const existingReports = loadModerationReports(getSafeLocalStorage(), []);
    const reportedTitles = new Set(
      existingReports.filter((r) => r.module === 'AFRI COMMUNITY').map((r) => r.targetTitle)
    );
    return [...communityModState.customPosts, ...SEED_POSTS]
      .filter((p) => !communityModState.deletedIds.includes(p.id))
      .map((p) =>
        reportedTitles.has(`Publication de ${p.author}`) ? { ...p, reported: true } : p
      );
  });
  const [groupFilter, setGroupFilter] = useState('Tous');
  const [newGroup, setNewGroup] = useState('Commerçants de Brazzaville');
  const [newContent, setNewContent] = useState('');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [reportNotification, setReportNotification] = useState<string | null>(null);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);

  const visiblePosts =
    groupFilter === 'Tous' ? posts : posts.filter((p) => p.group === groupFilter);

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContent.trim()) return;
    const newPost: CommunityPost = {
      id: `post-${Date.now()}`,
      author: userName || 'Membre Brazzaville',
      authorCategory: userCategory,
      group: newGroup,
      createdAt: 'À l’instant',
      content: newContent.trim(),
      likes: 0,
      comments: [],
    };
    const storage = getSafeLocalStorage();
    const existingCustom = loadCommunityModerationState(storage).customPosts;
    saveCustomCommunityPosts(storage, [newPost, ...existingCustom]);
    setPosts((prev) => [newPost, ...prev]);
    setNewContent('');
  };

  const handleLike = (id: string) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, likes: p.likes + 1 } : p))
    );
  };

  const handleAddComment = (postId: string) => {
    const text = (commentDrafts[postId] ?? '').trim();
    if (!text) return;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [
                ...p.comments,
                { id: `c-${Date.now()}`, author: userName || 'Vous', text },
              ],
            }
          : p
      )
    );
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
  };

  const handlePlayKitubaPronunciation = (commentText: string) => {
    const match = commentText.match(/«\s*([^»]+)\s*»/);
    const phraseToSpeak = match?.[1]?.trim() || 'Mbote na beno, beno kwisa mbote';
    const utterance = speakEnhancedText(phraseToSpeak, {
      langHint: 'kituba',
      onEnd: () => setVoiceFeedback(null),
    });
    if (utterance) {
      setVoiceFeedback(`Lecture vocale AFRI VOICE (Kituba) : « ${phraseToSpeak} »`);
    } else {
      onOpenModule?.('africa-voice');
    }
  };

  return (
    <div className="space-y-5">
      {reportNotification && (
        <div
          role="status"
          className="bg-[#EBF7F0] dark:bg-[#142920] border border-emerald-700/50 dark:border-emerald-500/50 text-[#1B4D3E] dark:text-[#F3F4F6] rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430] shrink-0" aria-hidden="true" />
            <span>{reportNotification}</span>
          </span>
          <button
            type="button"
            onClick={() => setReportNotification(null)}
            className="underline cursor-pointer shrink-0"
          >
            OK
          </button>
        </div>
      )}

      {voiceFeedback && (
        <div
          role="status"
          className="bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 text-[#92400E] dark:text-[#F4C430] rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-1.5">
            <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{voiceFeedback}</span>
          </span>
          {onOpenModule && (
            <button
              type="button"
              onClick={() => onOpenModule('africa-voice')}
              className="underline font-bold cursor-pointer shrink-0"
            >
              Ouvrir AFRI VOICE
            </button>
          )}
        </div>
      )}

      <form
        onSubmit={handlePublish}
        className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs transition-colors"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="community-group-select" className="text-xs font-bold text-[#1B4D3E] dark:text-[#F4C430]">
            Nouvelle publication communautaire
          </label>
          <select
            id="community-group-select"
            value={newGroup}
            onChange={(e) => setNewGroup(e.target.value)}
            className="px-3 py-1.5 bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs font-medium text-[#111827] dark:text-[#F3F4F6]"
          >
            <option value="Commerçants de Brazzaville">Commerçants de Brazzaville</option>
            <option value="Entraide Étudiants & Langues">Entraide Étudiants & Langues</option>
            <option value="Tech & Entrepreneurs Congo">Tech & Entrepreneurs Congo</option>
          </select>
        </div>
        <textarea
          rows={2}
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder="Partagez un conseil, un événement ou posez une question à la communauté..."
          required
          className="w-full px-3 py-2 bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs text-[#111827] dark:text-[#F3F4F6]"
        />
        <button
          type="submit"
          className="px-4 py-2 min-h-[40px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-semibold rounded-lg cursor-pointer transition-colors"
        >
          Publier dans le groupe
        </button>
      </form>

      <div className="flex flex-wrap gap-1.5">
        {[
          'Tous',
          'Commerçants de Brazzaville',
          'Entraide Étudiants & Langues',
          'Tech & Entrepreneurs Congo',
        ].map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGroupFilter(g)}
            className={`px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
              groupFilter === g
                ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                : 'bg-[#F8FAFC] dark:bg-[#182126] text-[#374151] dark:text-[#D1D5DB] border-slate-200/80 dark:border-slate-800 hover:bg-[#EBF7F0] dark:hover:bg-[#142920]'
            }`}
          >
            {g}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {visiblePosts.map((post) => (
          <article
            key={post.id}
            className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs transition-colors"
          >
            <div className="flex items-start justify-between gap-2 text-xs">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                    {post.author} · <span className="font-medium text-[#4B5563] dark:text-[#9CA3AF]">{post.authorCategory}</span>
                  </p>
                  {communityModState.approvedIds.includes(post.id) ? (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#1B4D3E] text-white border border-[#1B4D3E]">
                      Vérifié
                    </span>
                  ) : communityModState.infoVerifiedIds.includes(post.id) ? (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60">
                      Informations vérifiées
                    </span>
                  ) : null}
                </div>
                <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                  {post.group} · {post.createdAt}
                </p>
              </div>
              <button
                type="button"
                disabled={post.reported}
                onClick={() => {
                  setPosts((prev) =>
                    prev.map((p) => (p.id === post.id ? { ...p, reported: true } : p))
                  );
                  onReport(
                    'AFRI COMMUNITY',
                    `Publication de ${post.author}`,
                    `Contenu signalé : « ${post.content.slice(0, 70)}${
                      post.content.length > 70 ? '...' : ''
                    } »`
                  );
                  setReportNotification(
                    `Signalement enregistré dans la file d’attente du Module 12 (AFRI MANAGEMENT) pour la publication de ${post.author}.`
                  );
                }}
                className="text-xs text-[#B45309] dark:text-[#F4C430] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{post.reported ? 'Signalé' : 'Signaler'}</span>
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#374151] dark:text-[#D1D5DB] leading-relaxed">{post.content}</p>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800 text-xs">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => handleLike(post.id)}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#111827] dark:text-[#F3F4F6] cursor-pointer"
                >
                  <ThumbsUp className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                  <span className="font-mono-num">Utile ({post.likes})</span>
                </button>
                <span className="inline-flex items-center gap-1.5 text-[#4B5563] dark:text-[#9CA3AF] font-mono-num">
                  <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{post.comments.length} réponse(s)</span>
                </span>
              </div>

              {post.author === 'Nadine B.' && post.authorCategory === 'Commerçant' && (
                <button
                  type="button"
                  onClick={() => onOpenModule?.('africa-business')}
                  className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] border border-slate-200/80 dark:border-slate-800 text-[#111827] dark:text-[#F3F4F6] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Store className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                  <span>Voir sur AFRI BUSINESS</span>
                </button>
              )}
            </div>

            {post.comments.length > 0 && (
              <div className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 space-y-2">
                {post.comments.map((c) => {
                  const isGracesKitubaReply =
                    c.author === 'Grâce L.' && /Mbote na beno/i.test(c.text);
                  return (
                    <div
                      key={c.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#374151] dark:text-[#D1D5DB]"
                    >
                      <p>
                        <strong className="text-[#111827] dark:text-[#F3F4F6]">{c.author} :</strong> {c.text}
                      </p>
                      {isGracesKitubaReply && (
                        <button
                          type="button"
                          onClick={() => handlePlayKitubaPronunciation(c.text)}
                          className="px-2.5 py-1 rounded-lg bg-[#1B4D3E] hover:bg-[#14532d] border border-[#1B4D3E] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-auto"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                          <span>Écouter la prononciation (AFRI VOICE)</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={commentDrafts[post.id] ?? ''}
                onChange={(e) =>
                  setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                }
                placeholder="Écrire un commentaire constructif..."
                className="flex-1 px-3 py-2 min-h-[38px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6]"
              />
              <button
                type="button"
                onClick={() => handleAddComment(post.id)}
                className="px-3 py-2 min-h-[38px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-semibold rounded-lg cursor-pointer"
              >
                Répondre
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ======================== 11. AFRI CONNECT ======================== */
export function AfricaConnectPanel() {
  const { approvedIds, infoVerifiedIds, deletedIds, customProfiles } = loadConnectModerationState(
    getSafeLocalStorage()
  );
  const [profiles, setProfiles] = useState<ConnectProfile[]>(() =>
    [...customProfiles, ...SEED_CONNECT_PROFILES].filter((p) => !deletedIds.includes(p.id))
  );
  const [typeFilter, setTypeFilter] = useState('Tous');
  const [inviteTarget, setInviteTarget] = useState<ConnectProfile | null>(null);
  const [proposalTopic, setProposalTopic] = useState('Partenariat commercial & distribution');
  const [proposalMessage, setProposalMessage] = useState('');
  const [confirmationMsg, setConfirmationMsg] = useState<string | null>(null);

  const visible =
    typeFilter === 'Tous' ? profiles : profiles.filter((p) => p.type === typeFilter);

  const formatProfileDisplayName = (prof: ConnectProfile) =>
    prof.organization && prof.organization !== prof.name
      ? `${prof.name} — ${prof.organization}`
      : prof.name;

  const disconnectProfile = (id: string) => {
    setProfiles((prev) =>
      prev.map((p) => (p.id === id ? { ...p, connected: false } : p))
    );
  };

  const openInviteModal = (prof: ConnectProfile) => {
    setInviteTarget(prof);
    setProposalTopic('Partenariat commercial & distribution');
    setProposalMessage('');
  };

  const handleSubmitProposal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteTarget || !proposalMessage.trim()) return;
    const targetName = formatProfileDisplayName(inviteTarget);
    setProfiles((prev) =>
      prev.map((p) => (p.id === inviteTarget.id ? { ...p, connected: true } : p))
    );
    setConfirmationMsg(
      `Proposition de partenariat envoyée à ${targetName} (${proposalTopic}). Confirmation enregistrée et contact ajouté à votre réseau.`
    );
    setInviteTarget(null);
    setProposalMessage('');
  };

  return (
    <div className="space-y-4">
      {confirmationMsg && (
        <div
          role="status"
          className="bg-[#EBF7F0] dark:bg-[#142920] border border-[#1B4D3E]/40 dark:border-[#1B4D3E] text-[#1B4D3E] dark:text-[#F3F4F6] rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430] shrink-0" aria-hidden="true" />
            <span>{confirmationMsg}</span>
          </span>
          <button
            type="button"
            onClick={() => setConfirmationMsg(null)}
            className="underline cursor-pointer shrink-0"
          >
            OK
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['Tous', 'PME', 'Entrepreneur', 'Association'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                typeFilter === t
                  ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                  : 'bg-[#F8FAFC] dark:bg-[#182126] text-[#374151] dark:text-[#D1D5DB] border-slate-200/80 dark:border-slate-800 hover:bg-[#EBF7F0] dark:hover:bg-[#142920]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <span className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
          Réseaux locaux Brazzaville, Pointe-Noire & Diaspora
        </span>
      </div>

      <div className="bg-[#FFFBEB] dark:bg-[#1E190E] border border-amber-300/80 dark:border-amber-700/60 rounded-xl px-4 py-2.5 text-xs text-[#92400E] dark:text-[#F4C430] leading-relaxed">
        Les fiches marquées <strong>Exemple Démo</strong> illustrent le fonctionnement du catalogue en attendant l’enregistrement des commerçants partenaires.
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visible.map((prof) => {
          const isVerified = Boolean(prof.verified) || approvedIds.includes(prof.id);
          const isInfoVerified = infoVerifiedIds.includes(prof.id);
          const badgeLabel = isVerified
            ? 'Vérifié'
            : prof.isUserAdded
            ? 'Ajouté par utilisateur'
            : 'Exemple Démo';
          const displayTitle = formatProfileDisplayName(prof);

          return (
            <div
              key={prof.id}
              className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-3 shadow-xs transition-colors"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <p className="text-xs text-[#1B4D3E] dark:text-[#F4C430] font-semibold">
                    {prof.type} · {prof.sector}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                        isVerified
                          ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                          : prof.isUserAdded
                          ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#34D399] border-[#1B4D3E]/30 dark:border-[#34D399]/30'
                          : 'bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border-amber-300/80 dark:border-amber-700/60'
                      }`}
                    >
                      {badgeLabel}
                    </span>
                    {isInfoVerified && !isVerified && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#FFFBEB] dark:bg-[#1E190E] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60">
                        Informations vérifiées
                      </span>
                    )}
                  </div>
                </div>
                <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] mt-1">
                  {displayTitle}
                </h4>
                <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] mt-0.5">{prof.location}</p>
                <p className="text-xs text-[#374151] dark:text-[#D1D5DB] mt-2 leading-relaxed">{prof.offer}</p>
              </div>

              <button
                type="button"
                onClick={() =>
                  prof.connected ? disconnectProfile(prof.id) : openInviteModal(prof)
                }
                className={`px-4 py-2 min-h-[40px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer border transition-colors ${
                  prof.connected
                    ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#F4C430] border-emerald-700/50 dark:border-emerald-500/50'
                    : 'bg-[#1B4D3E] hover:bg-[#14532d] text-white border-[#1B4D3E]'
                }`}
              >
                {prof.connected ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Connecté dans votre réseau</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Inviter à collaborer</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {inviteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="connect-invite-modal-title"
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl transition-colors">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800">
              <div>
                <h3
                  id="connect-invite-modal-title"
                  className="font-display text-base font-bold text-[#1B4D3E] dark:text-[#F4C430]"
                >
                  Envoyer une proposition de partenariat
                </h3>
                <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] mt-0.5">
                  {formatProfileDisplayName(inviteTarget)} · {inviteTarget.location}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInviteTarget(null)}
                aria-label="Fermer la fenêtre de partenariat"
                className="p-1.5 rounded-lg text-[#4B5563] dark:text-[#9CA3AF] hover:bg-[#F1F5F9] dark:hover:bg-[#182126] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitProposal} className="space-y-3">
              <div>
                <label
                  htmlFor="connect-proposal-topic"
                  className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1"
                >
                  Objet du partenariat
                </label>
                <select
                  id="connect-proposal-topic"
                  value={proposalTopic}
                  onChange={(e) => setProposalTopic(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs font-medium text-[#111827] dark:text-[#F3F4F6]"
                >
                  <option value="Partenariat commercial & distribution">
                    Partenariat commercial & distribution
                  </option>
                  <option value="Inclusion numérique & formation">
                    Inclusion numérique & formation
                  </option>
                  <option value="Mentorat & co-investissement Diaspora">
                    Mentorat & co-investissement Diaspora
                  </option>
                  <option value="Logistique & approvisionnement local">
                    Logistique & approvisionnement local
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="connect-proposal-message"
                  className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1"
                >
                  Votre message de collaboration
                </label>
                <textarea
                  id="connect-proposal-message"
                  rows={3}
                  required
                  value={proposalMessage}
                  onChange={(e) => setProposalMessage(e.target.value)}
                  placeholder="Présentez brièvement votre projet, votre ville et les modalités de collaboration souhaitées..."
                  className="w-full px-3 py-2 bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs text-[#111827] dark:text-[#F3F4F6]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInviteTarget(null)}
                  className="px-3.5 py-2 min-h-[38px] rounded-lg border border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#182126] text-xs font-semibold text-[#374151] dark:text-[#D1D5DB] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 min-h-[38px] rounded-lg bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Envoyer la proposition</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ======================== 12. AFRI MANAGEMENT ======================== */
export { AfricaManagementPanel } from './AfricaManagementView';
