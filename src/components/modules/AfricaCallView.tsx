import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Camera,
  CameraOff,
  Check,
  Clock,
  Copy,
  Grid,
  Lock,
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOff,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  UserPlus,
  Users,
  Video,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  SEED_CONTACTS,
  type CallContact,
  type CallContactGroup,
} from '../../data/seedData';
import {
  createCallHistoryRecord,
  createUserCallContact,
  extractAllowedContactIds,
  filterCallContacts,
  filterCallRecipientsByQuery,
  formatBrazzavilleTimeLabel,
  isGenericVisitorName,
  formatCallDuration,
  formatTimerClock,
  getCallModeSummary,
  loadBlockedContactIds,
  loadCallHistory,
  loadCustomCallContacts,
  loadOrCreateAfriCallProfile,
  loadVoiceNotes,
  normalizeContactAfriId,
  regenerateAfriCallProfileId,
  saveAfriCallProfile,
  saveBlockedContactIds,
  saveCallHistory,
  saveCustomCallContacts,
  saveVoiceNotes,
  type AfriCallProfile,
  type CallDirection,
  type CallHistoryItem,
  type CallRecordOutcome,
  type CallSessionMode,
  type VoiceNoteItem,
} from '../../utils/callHelpers';
import {
  AFRI_CALL_STUN_SERVERS,
  applyEcoDataSenderParams,
  buildCallWebSocketUrl,
  buildMediaConstraints,
  buildRtcConfiguration,
  evaluateRtcNetworkQuality,
  hasTurnServerConfigured,
  isRtcPeerConnected,
  mapRtcFailureNotice,
  normalizeAfriCallIdInput,
  preferOpusMonoSdp,
  resolvePeerReconnectedPhase,
  shouldInitiateIceRestart,
  type IceServerEntry,
  type IncomingCallInvite,
  type OnlineCallPeer,
  type RtcNetworkQualitySnapshot,
  type SignalingConnectionState,
  type WebRtcCallPhase,
} from '../../utils/callWebrtc';
import {
  deleteVoiceNoteAudioFromIndexedDb,
  loadAllVoiceNoteAudiosFromIndexedDb,
  saveVoiceNoteAudioToIndexedDb,
} from '../../utils/voiceNoteStorage';
import { requestMicrophonePermission } from '../../utils/permissions';
import { getSafeLocalStorage, readUserPrefs, resolveEffectiveDisplayName } from '../../utils/sessionPrefs';
import { AfriCallChatPanel } from './AfriCallChatPanel';
import { AfriCallHistoryTab } from './AfriCallHistoryTab';
import { AfriCallKeypadTab } from './AfriCallKeypadTab';

export type AfriCallTab = 'contacts' | 'history' | 'keypad';

interface ActiveWebRtcCall {
  callId: string;
  direction: 'outgoing' | 'incoming';
  remotePeerId: string;
  remoteName: string;
  remoteCity: string;
  mode: CallSessionMode;
  mediaType: 'audio' | 'video';
  phase: WebRtcCallPhase;
  wasConnected: boolean;
  elapsedSeconds: number;
  muted: boolean;
  cameraEnabled: boolean;
  startedAtLabel: string;
  iceState: string;
  connectionState: string;
  statusDetail: string;
}

interface AfricaCallPanelProps {
  onReport: (module: 'AFRI CALL', title: string, reason: string) => void;
  ecoMode?: boolean;
  userName?: string;
  initialTab?: AfriCallTab;
  isAdminAuthenticated?: boolean;
}

const CONTACT_FILTERS: Array<'Tous' | CallContactGroup> = [
  'Tous',
  'Équipe pilote',
  'Support AFRINEXIA',
  'Contact utilisateur',
];

const SESSION_PEER_ID_KEY = 'aa_call_ws_peer_id_v1';
const SESSION_TOKEN_KEY = 'aa_call_ws_token_v1';

function getSafeSessionStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // ignore
  }
  return null;
}

export function AfricaCallPanel({
  onReport,
  ecoMode,
  userName,
  initialTab = 'contacts',
  isAdminAuthenticated = false,
}: AfricaCallPanelProps) {
  const storage = getSafeLocalStorage();

  // --- Onglet actif (3 onglets) ---
  const [activeTab, setActiveTab] = useState<AfriCallTab>(initialTab);

  // --- Identité permanente AFRI-XXXXXX & Confidentialité ---
  const [permanentProfile, setPermanentProfile] = useState<AfriCallProfile>(() =>
    loadOrCreateAfriCallProfile(storage)
  );
  const [confirmRegenerateId, setConfirmRegenerateId] = useState<boolean>(false);
  const [isRegeneratingId, setIsRegeneratingId] = useState<boolean>(false);
  const [profileSyncBackend, setProfileSyncBackend] = useState<
    'local' | 'postgresql' | 'local-store'
  >('local');

  const [callerDisplayName, setCallerDisplayName] = useState<string>(() => {
    const fName = storage?.getItem('aa_user_firstname') || '';
    const lName = storage?.getItem('aa_user_lastname') || '';
    const prefs = readUserPrefs(storage);
    return resolveEffectiveDisplayName(userName || prefs.userName, fName, lName);
  });
  const [wsState, setWsState] = useState<SignalingConnectionState>('disconnected');
  const [turnConfigured, setTurnConfigured] = useState<boolean>(false);
  const [myPeerId, setMyPeerId] = useState<string>(() => permanentProfile.afriCallId);
  const [onlinePeers, setOnlinePeers] = useState<OnlineCallPeer[]>([]);
  const [dialPeerInput, setDialPeerInput] = useState<string>('');
  const [dialFeedback, setDialFeedback] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<boolean>(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [callNotice, setCallNotice] = useState<string | null>(null);
  const [confirmClearHistory, setConfirmClearHistory] = useState<boolean>(false);
  const [directoryFeedback, setDirectoryFeedback] = useState<{
    contactId: string;
    message: string;
  } | null>(null);

  // --- Répertoire & Contacts ---
  const [customContacts, setCustomContacts] = useState<CallContact[]>(() =>
    loadCustomCallContacts(storage)
  );
  const [blockedIds, setBlockedIds] = useState<string[]>(() =>
    loadBlockedContactIds(storage)
  );
  const [groupFilter, setGroupFilter] = useState<'Tous' | CallContactGroup>('Tous');
  const [searchQuery, setSearchQuery] = useState('');

  // Formulaire d'ajout de contact utilisateur (sans <form>)
  const [showAddContact, setShowAddContact] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAfriCallId, setNewAfriCallId] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newCity, setNewCity] = useState('Brazzaville');
  const [newPhone, setNewPhone] = useState('');
  const [contactFeedback, setContactFeedback] = useState<string | null>(null);

  // --- Appel actif WebRTC, Qualité réseau & Permissions ---
  const [ecoDataCallEnabled, setEcoDataCallEnabled] = useState<boolean>(() =>
    typeof ecoMode === 'boolean' ? ecoMode : true
  );
  const [permissionState, setPermissionState] = useState<string>('Sur demande uniquement');
  const [activeCall, setActiveCall] = useState<ActiveWebRtcCall | null>(null);
  const [incomingInvite, setIncomingInvite] = useState<IncomingCallInvite | null>(null);
  const [networkQuality, setNetworkQuality] = useState<RtcNetworkQualitySnapshot>(() =>
    evaluateRtcNetworkQuality({ ecoMode: typeof ecoMode === 'boolean' ? ecoMode : true })
  );

  // --- Historique des appels récents (localStorage) ---
  const [callHistory, setCallHistory] = useState<CallHistoryItem[]>(() =>
    loadCallHistory(storage)
  );

  // --- Notes vocales rapides (MediaRecorder + IndexedDB + localStorage) ---
  const [voiceNotes, setVoiceNotes] = useState<VoiceNoteItem[]>(() =>
    loadVoiceNotes(storage)
  );
  const [voiceRecipientId, setVoiceRecipientId] = useState<string>(
    () => SEED_CONTACTS[0]?.id || 'cnt-support'
  );
  const [voiceRecipientSearch, setVoiceRecipientSearch] = useState<string>('');
  const [voiceCaption, setVoiceCaption] = useState('');
  const [isRecordingNote, setIsRecordingNote] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceStatusMsg, setVoiceStatusMsg] = useState<string | null>(null);
  const [pendingAudioUrl, setPendingAudioUrl] = useState<string | undefined>(undefined);
  const [pendingDurationSec, setPendingDurationSec] = useState<number>(0);

  // --- Refs WebSocket, WebRTC & Profil ---
  const callNoticeRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const wsReconnectTimerRef = useRef<number | null>(null);
  const wsReconnectAttemptRef = useRef<number>(0);
  const isUnmountedRef = useRef<boolean>(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const iceServersRef = useRef<IceServerEntry[]>([...AFRI_CALL_STUN_SERVERS]);
  const turnConfiguredRef = useRef<boolean>(false);
  const lastIceRestartAtRef = useRef<number>(0);
  const iceRestartFailedRetriedRef = useRef<boolean>(false);
  const localCallStreamRef = useRef<MediaStream | null>(null);
  const remoteCallStreamRef = useRef<MediaStream | null>(null);
  const pendingIceCandidatesRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const ringTimeoutRef = useRef<number | null>(null);

  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);

  const activeCallRef = useRef<ActiveWebRtcCall | null>(null);
  const activeCallIdRef = useRef<string>('');
  const incomingInviteRef = useRef<IncomingCallInvite | null>(null);
  const ecoDataRef = useRef<boolean>(ecoDataCallEnabled);
  const displayNameRef = useRef<string>(callerDisplayName);
  const permanentProfileRef = useRef<AfriCallProfile>(permanentProfile);
  const allowedContactIdsRef = useRef<string[]>([]);

  const lastWsProfileSignatureRef = useRef<string>('');
  const lastHttpProfileSignatureRef = useRef<string>('');
  const initialDbSyncDoneRef = useRef<boolean>(false);
  const fetchServerVoiceNotesRef = useRef<(() => Promise<void>) | null>(null);
  const mergedContactsRef = useRef<CallContact[]>([]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingSecondsRef = useRef<number>(0);

  // Synchroniser ecoMode externe si transmis depuis App/ModuleContainer
  useEffect(() => {
    if (typeof ecoMode === 'boolean') {
      setEcoDataCallEnabled(ecoMode);
    }
  }, [ecoMode]);

  useEffect(() => {
    const fName = storage?.getItem('aa_user_firstname') || '';
    const lName = storage?.getItem('aa_user_lastname') || '';
    const resolved = resolveEffectiveDisplayName(userName, fName, lName);
    if (resolved) {
      setCallerDisplayName(resolved);
    }
  }, [userName, storage]);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    incomingInviteRef.current = incomingInvite;
  }, [incomingInvite]);

  useEffect(() => {
    ecoDataRef.current = ecoDataCallEnabled;
  }, [ecoDataCallEnabled]);

  useEffect(() => {
    displayNameRef.current = callerDisplayName;
  }, [callerDisplayName]);

  useEffect(() => {
    permanentProfileRef.current = permanentProfile;
  }, [permanentProfile]);

  const [dbRegisteredUsers, setDbRegisteredUsers] = useState<CallContact[]>([]);

  useEffect(() => {
    let active = true;
    const fetchRegisteredUsers = async () => {
      try {
        const res = await fetch('/api/users');
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          users?: Array<{
            afriCallId: string;
            firstName: string;
            lastName: string;
            displayName: string;
            phone: string;
            email: string;
            category: string;
          }>;
        };
        if (!active || !data.ok || !Array.isArray(data.users)) return;
        const mapped: CallContact[] = data.users
          .map((u): CallContact | null => {
            const resolvedName = resolveEffectiveDisplayName(
              u.displayName,
              u.firstName,
              u.lastName,
              ''
            );
            if (isGenericVisitorName(resolvedName)) {
              return null;
            }
            return {
              id: u.afriCallId,
              name: resolvedName,
              afriCallId: u.afriCallId,
              role: u.category || 'Utilisateur enregistré',
              city: 'Brazzaville',
              phone: u.phone || '+242 ...',
              qualityHint: 'HD · P2P STUN',
              blocked: false,
              group: 'Contact utilisateur',
            };
          })
          .filter((item): item is CallContact => item !== null);
        setDbRegisteredUsers(mapped);
      } catch {
        // ignore
      }
    };
    void fetchRegisteredUsers();
    const interval = window.setInterval(fetchRegisteredUsers, 8000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  const mergedContacts: CallContact[] = useMemo(() => {
    const base = [...customContacts, ...SEED_CONTACTS, ...dbRegisteredUsers];
    const seen = new Set<string>();
    return base
      .filter((c) => {
        const key = c.afriCallId || c.id;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((c) => ({
        ...c,
        blocked: blockedIds.includes(c.id) || blockedIds.includes(c.afriCallId || '') || c.blocked,
      }));
  }, [customContacts, blockedIds, dbRegisteredUsers]);

  const allowedContactIds = useMemo(
    () => extractAllowedContactIds(mergedContacts),
    [mergedContacts]
  );

  useEffect(() => {
    allowedContactIdsRef.current = allowedContactIds;
  }, [allowedContactIds]);

  const visibleContacts = useMemo(
    () => filterCallContacts(mergedContacts, groupFilter, searchQuery),
    [mergedContacts, groupFilter, searchQuery]
  );

  const displayedId = permanentProfile.afriCallId || myPeerId;

  const unblockedContacts = useMemo(() => {
    const selfIds = new Set(
      [myPeerId, displayedId, permanentProfile.afriCallId]
        .map((id) => (id || '').trim().toUpperCase())
        .filter(Boolean)
    );
    return mergedContacts.filter((c) => {
      if (c.blocked || isGenericVisitorName(c.name)) return false;
      const cid = (c.id || '').trim().toUpperCase();
      const cafri = (c.afriCallId || '').trim().toUpperCase();
      if (selfIds.has(cid) || (cafri && selfIds.has(cafri))) return false;
      return true;
    });
  }, [mergedContacts, myPeerId, displayedId, permanentProfile.afriCallId]);

  const filteredVoiceRecipients = useMemo(
    () => filterCallRecipientsByQuery(unblockedContacts, voiceRecipientSearch),
    [unblockedContacts, voiceRecipientSearch]
  );

  const otherOnlinePeers = useMemo(
    () =>
      onlinePeers
        .filter((p) => p.peerId !== myPeerId && p.peerId !== displayedId)
        .map((p): OnlineCallPeer | null => {
          const matchContact = mergedContacts.find(
            (c) => c.afriCallId === p.peerId || c.id === p.peerId
          );
          const matchDb = dbRegisteredUsers.find(
            (u) => u.afriCallId === p.peerId || u.id === p.peerId
          );
          const candidateName = !isGenericVisitorName(p.displayName)
            ? p.displayName
            : matchContact?.name && !isGenericVisitorName(matchContact.name)
            ? matchContact.name
            : matchDb?.name && !isGenericVisitorName(matchDb.name)
            ? matchDb.name
            : '';
          if (isGenericVisitorName(candidateName)) {
            return null;
          }
          return {
            ...p,
            displayName: candidateName,
          };
        })
        .filter((p): p is OnlineCallPeer => p !== null),
    [onlinePeers, myPeerId, displayedId, mergedContacts, dbRegisteredUsers]
  );

  // Hydratation initiale du profil depuis PostgreSQL / stockage serveur si disponible
  useEffect(() => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
    let active = true;

    const hydrateFromServer = async () => {
      const current = permanentProfileRef.current;
      try {
        const res = await fetch(
          `/api/call/profile?id=${encodeURIComponent(current.afriCallId)}`,
          {
            method: 'GET',
            headers: {
              'x-afri-profile-secret': current.profileSecret,
            },
          }
        );
        if (!active) return;

        if (res.ok) {
          const data = (await res.json()) as {
            ok?: boolean;
            profile?: {
              afriCallId: string;
              displayName: string;
              contactsOnly: boolean;
              storageBackend?: 'postgresql' | 'local-store';
              updatedAt: string;
            } | null;
          };

          if (data.profile) {
            setProfileSyncBackend(data.profile.storageBackend || 'local-store');
            setPermanentProfile((prev) => {
              if (
                prev.afriCallId === data.profile!.afriCallId &&
                prev.contactsOnly === data.profile!.contactsOnly
              ) {
                return prev;
              }
              const reconciled: AfriCallProfile = {
                ...prev,
                afriCallId: data.profile!.afriCallId,
                contactsOnly: Boolean(data.profile!.contactsOnly),
                updatedAt: data.profile!.updatedAt || prev.updatedAt,
              };
              saveAfriCallProfile(getSafeLocalStorage(), reconciled);
              return reconciled;
            });
            initialDbSyncDoneRef.current = true;
            return;
          }
        }

        // Si le profil n'existe pas encore côté serveur, on le crée proprement
        const putRes = await fetch('/api/call/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            afriCallId: current.afriCallId,
            profileSecret: current.profileSecret,
            displayName: displayNameRef.current,
            contactsOnly: current.contactsOnly,
            allowedContactIds: allowedContactIdsRef.current,
          }),
        });
        if (!active) return;
        if (putRes.ok) {
          const putData = (await putRes.json()) as {
            profile?: { storageBackend?: 'postgresql' | 'local-store' };
          };
          if (putData.profile?.storageBackend) {
            setProfileSyncBackend(putData.profile.storageBackend);
          }
        }
      } catch {
        // Repli transparent sur localStorage
      } finally {
        if (active) {
          initialDbSyncDoneRef.current = true;
        }
      }
    };

    void hydrateFromServer();
    return () => {
      active = false;
    };
  }, []);

  // Hydratation IndexedDB des audios des notes vocales après montage client
  useEffect(() => {
    mergedContactsRef.current = mergedContacts;
  }, [mergedContacts]);

  const fetchServerVoiceNotes = useCallback(async () => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
    const primaryId = permanentProfileRef.current.afriCallId || myPeerId;
    if (!primaryId) return;
    try {
      const qs = new URLSearchParams({ userId: primaryId });
      if (myPeerId && myPeerId !== primaryId) {
        qs.set('altId', myPeerId);
      }
      const res = await fetch(`/api/voice-notes?${qs.toString()}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        voiceNotes?: Array<{
          id: string;
          senderId: string;
          senderName: string;
          receiverId: string;
          audioData: string | null;
          duration: number;
          caption: string;
          createdAt: string;
        }>;
      };
      if (!data.ok || !Array.isArray(data.voiceNotes)) return;

      const myIds = new Set([primaryId, myPeerId].filter(Boolean));
      const knownContacts = mergedContactsRef.current;

      const serverItems: VoiceNoteItem[] = data.voiceNotes.map((row) => {
        const isSent = myIds.has(row.senderId);
        const matchRec = knownContacts.find(
          (c) => c.afriCallId === row.receiverId || c.id === row.receiverId
        );
        const matchSender = knownContacts.find(
          (c) => c.afriCallId === row.senderId || c.id === row.senderId
        );
        const createdDate = row.createdAt ? new Date(row.createdAt) : new Date();
        return {
          id: row.id,
          senderId: row.senderId,
          senderName: matchSender?.name || row.senderName || row.senderId,
          receiverId: row.receiverId,
          recipientId: row.receiverId,
          recipientName: matchRec?.name || row.receiverId,
          durationSeconds: Math.min(60, Math.max(1, Number(row.duration) || 5)),
          durationLabel: formatCallDuration(Math.min(60, Math.max(1, Number(row.duration) || 5))),
          createdAtLabel: formatBrazzavilleTimeLabel(createdDate),
          createdAt: row.createdAt,
          audioDataUrl: row.audioData || undefined,
          caption: row.caption || (row.audioData ? 'Message vocal audio' : undefined),
          direction: isSent ? 'sent' : 'received',
          synced: true,
        };
      });

      const serverIds = new Set(serverItems.map((n) => n.id));
      setVoiceNotes((prev) => {
        const localOnly = prev.filter((n) => !n.synced && !serverIds.has(n.id));
        const merged = [...serverItems, ...localOnly];
        merged.sort((a, b) => {
          const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return tb - ta;
        });
        return merged.slice(0, 50);
      });
    } catch {
      // Conservation du cache local hors ligne
    }
  }, [myPeerId]);

  useEffect(() => {
    fetchServerVoiceNotesRef.current = fetchServerVoiceNotes;
  }, [fetchServerVoiceNotes]);

  useEffect(() => {
    void fetchServerVoiceNotes();
  }, [fetchServerVoiceNotes, displayedId]);

  useEffect(() => {
    let active = true;
    void loadAllVoiceNoteAudiosFromIndexedDb().then((audioMap) => {
      if (!active || Object.keys(audioMap).length === 0) return;
      setVoiceNotes((prev) =>
        prev.map((note) =>
          !note.audioDataUrl && audioMap[note.id]
            ? { ...note, audioDataUrl: audioMap[note.id] }
            : note
        )
      );
    });
    return () => {
      active = false;
    };
  }, []);

  // Sauvegarde automatique dans localStorage
  useEffect(() => {
    saveCustomCallContacts(getSafeLocalStorage(), customContacts);
  }, [customContacts]);

  useEffect(() => {
    saveBlockedContactIds(getSafeLocalStorage(), blockedIds);
  }, [blockedIds]);

  useEffect(() => {
    saveCallHistory(getSafeLocalStorage(), callHistory);
  }, [callHistory]);

  useEffect(() => {
    saveVoiceNotes(getSafeLocalStorage(), voiceNotes);
  }, [voiceNotes]);

  const appendCallHistory = useCallback(
    (
      call: Pick<
        ActiveWebRtcCall,
        'remotePeerId' | 'remoteName' | 'mode' | 'elapsedSeconds' | 'startedAtLabel'
      >,
      outcome: CallRecordOutcome,
      direction: CallDirection
    ) => {
      const isTestLocal = call.remotePeerId === 'AFRI-TEST-LOCAL';
      const record = createCallHistoryRecord({
        contactId: call.remotePeerId || 'webrtc-peer',
        contactName: call.remoteName,
        mode: call.mode,
        durationSeconds:
          outcome === 'connected' || outcome === 'local_test'
            ? Math.max(1, call.elapsedSeconds)
            : 0,
        timeLabel: `Aujourd’hui · ${call.startedAtLabel}`,
        callType: isTestLocal ? 'TEST LOCAL' : 'APPEL RÉEL',
        outcome: isTestLocal ? 'local_test' : outcome,
        direction: outcome === 'missed' ? 'missed' : direction,
        remotePeerId: isTestLocal ? undefined : call.remotePeerId,
      });
      setCallHistory((prev) => {
        const next = [record, ...prev];
        saveCallHistory(getSafeLocalStorage(), next);
        return next;
      });
    },
    []
  );

  const sendSignal = useCallback((payload: Record<string, unknown>): boolean => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try {
      ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }, []);

  const cleanupPeerConnection = useCallback(() => {
    activeCallIdRef.current = '';
    lastIceRestartAtRef.current = 0;
    iceRestartFailedRetriedRef.current = false;
    pendingIceCandidatesRef.current.clear();

    if (ringTimeoutRef.current !== null) {
      window.clearTimeout(ringTimeoutRef.current);
      ringTimeoutRef.current = null;
    }

    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.oniceconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // ignore
      }
      pcRef.current = null;
    }

    if (localCallStreamRef.current) {
      localCallStreamRef.current.getTracks().forEach((t) => t.stop());
      localCallStreamRef.current = null;
    }

    if (remoteCallStreamRef.current) {
      if (remoteCallStreamRef.current !== localCallStreamRef.current) {
        remoteCallStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      remoteCallStreamRef.current = null;
    }

    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
  }, []);

  const attachMediaElements = useCallback(() => {
    if (remoteAudioRef.current && remoteCallStreamRef.current) {
      remoteAudioRef.current.srcObject = remoteCallStreamRef.current;
      if (activeCallRef.current?.remotePeerId === 'AFRI-TEST-LOCAL') {
        remoteAudioRef.current.muted = true;
      } else {
        remoteAudioRef.current.muted = false;
        void remoteAudioRef.current.play().catch(() => {
          // Autoplay bloqué jusqu'à interaction utilisateur sur certains mobiles
        });
      }
    }
    if (remoteVideoRef.current && remoteCallStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteCallStreamRef.current;
    }
    if (localVideoRef.current && localCallStreamRef.current) {
      localVideoRef.current.srcObject = localCallStreamRef.current;
    }
  }, []);

  useEffect(() => {
    if (activeCall) {
      attachMediaElements();
    }
  }, [activeCall?.callId, activeCall?.phase, attachMediaElements]);

  const finalizeCallSession = useCallback(
    (outcome: CallRecordOutcome, noticeMsg?: string) => {
      const current = activeCallRef.current;
      if (current) {
        appendCallHistory(
          current,
          current.wasConnected ? 'connected' : outcome,
          current.direction
        );
      }
      cleanupPeerConnection();
      setActiveCall(null);
      if (noticeMsg) {
        setCallNotice(noticeMsg);
        setDialFeedback(noticeMsg);
      }
    },
    [appendCallHistory, cleanupPeerConnection]
  );

  const fetchIceServers = useCallback(async () => {
    if (typeof fetch === 'undefined') return;
    try {
      const res = await fetch('/api/call/ice-servers', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        iceServers?: IceServerEntry[];
        turnConfigured?: boolean;
      };
      if (data.ok && Array.isArray(data.iceServers) && data.iceServers.length > 0) {
        iceServersRef.current = data.iceServers;
        const hasTurn = Boolean(data.turnConfigured) || hasTurnServerConfigured(data.iceServers);
        turnConfiguredRef.current = hasTurn;
        setTurnConfigured(hasTurn);
      }
    } catch {
      // Conserver la configuration STUN gratuite par défaut en cas d'erreur réseau
    }
  }, []);

  const triggerIceRestart = useCallback(
    (force = false) => {
      const pc = pcRef.current;
      const cur = activeCallRef.current;
      const cid = activeCallIdRef.current;
      if (!pc || !cur || !cid) return;

      const nowMs = Date.now();
      const canRestart = shouldInitiateIceRestart({
        hasActivePc: true,
        callPhase: cur.phase,
        wasConnected: cur.wasConnected,
        signalingState: pc.signalingState,
        connectionState: pc.connectionState,
        iceConnectionState: pc.iceConnectionState,
        nowMs,
        lastRestartAtMs: lastIceRestartAtRef.current,
        force,
      });
      if (!canRestart) return;

      lastIceRestartAtRef.current = nowMs;
      try {
        if (typeof pc.restartIce === 'function') {
          pc.restartIce();
        }
        void pc
          .createOffer({ iceRestart: true })
          .then(async (restartOffer) => {
            if (pcRef.current !== pc || activeCallIdRef.current !== cid) return;
            if (pc.signalingState !== 'stable') return;
            const optimizedSdp = preferOpusMonoSdp(
              restartOffer.sdp || '',
              ecoDataRef.current
            );
            await pc.setLocalDescription({
              type: restartOffer.type,
              sdp: optimizedSdp,
            });
            sendSignal({
              type: 'call:renegotiate',
              callId: cid,
              sdp: { type: restartOffer.type, sdp: optimizedSdp },
            });
          })
          .catch(() => {
            // Reprise ICE ignorée si l'état de signalisation a changé entre-temps
          });
      } catch {
        // ignore
      }
    },
    [sendSignal]
  );

  const createConfiguredPeerConnection = useCallback(
    (): RTCPeerConnection => {
      const pc = new RTCPeerConnection(buildRtcConfiguration(iceServersRef.current));
      const remoteStream = new MediaStream();
      remoteCallStreamRef.current = remoteStream;

      pc.onicecandidate = (ev) => {
        if (!ev.candidate) return;
        const cid = activeCallIdRef.current;
        if (cid) {
          sendSignal({
            type: 'call:ice',
            callId: cid,
            candidate: ev.candidate.toJSON(),
          });
        } else {
          const list = pendingIceCandidatesRef.current.get('pending-outgoing') || [];
          if (list.length < 30) {
            list.push(ev.candidate.toJSON());
            pendingIceCandidatesRef.current.set('pending-outgoing', list);
          }
        }
      };

      pc.ontrack = (ev) => {
        if (ev.streams && ev.streams[0]) {
          for (const track of ev.streams[0].getTracks()) {
            if (!remoteStream.getTracks().some((t) => t.id === track.id)) {
              remoteStream.addTrack(track);
            }
          }
        } else if (ev.track) {
          if (!remoteStream.getTracks().some((t) => t.id === ev.track.id)) {
            remoteStream.addTrack(ev.track);
          }
        }
        attachMediaElements();
      };

      const syncConnectionState = () => {
        if (pcRef.current !== pc) return;

        const connState = pc.connectionState || 'new';
        const iceState = pc.iceConnectionState || 'new';

        if (isRtcPeerConnected(connState, iceState)) {
          iceRestartFailedRetriedRef.current = false;
          if (ringTimeoutRef.current !== null) {
            window.clearTimeout(ringTimeoutRef.current);
            ringTimeoutRef.current = null;
          }
          const relayTag = turnConfiguredRef.current ? 'TURN/STUN' : 'STUN';
          setActiveCall((prev) => {
            if (!prev) return prev;
            const updated: ActiveWebRtcCall = {
              ...prev,
              phase: 'connected',
              wasConnected: true,
              connectionState: connState,
              iceState,
              statusDetail: ecoDataRef.current
                ? `Liaison P2P établie (Opus mono Éco-Data · ${relayTag} · 0 pub)`
                : `Liaison audio/vidéo P2P établie (${relayTag} · 0 pub)`,
            };
            activeCallRef.current = updated;
            return updated;
          });
          return;
        }

        if (iceState === 'disconnected' || connState === 'disconnected') {
          setActiveCall((prev) => {
            if (!prev) return prev;
            const updated: ActiveWebRtcCall = {
              ...prev,
              phase: 'reconnecting',
              connectionState: connState,
              iceState,
              statusDetail: 'Réseau instable — tentative de reconnexion ICE...',
            };
            activeCallRef.current = updated;
            return updated;
          });
          triggerIceRestart(false);
          return;
        }

        if (connState === 'failed' || iceState === 'failed') {
          if (activeCallRef.current?.wasConnected && !iceRestartFailedRetriedRef.current) {
            iceRestartFailedRetriedRef.current = true;
            setActiveCall((prev) => {
              if (!prev) return prev;
              const updated: ActiveWebRtcCall = {
                ...prev,
                phase: 'reconnecting',
                connectionState: connState,
                iceState,
                statusDetail: 'Connexion interrompue — ultime tentative de reprise ICE...',
              };
              activeCallRef.current = updated;
              return updated;
            });
            triggerIceRestart(true);
            return;
          }
          finalizeCallSession(
            'failed',
            mapRtcFailureNotice('ICE_FAILED', { turnConfigured: turnConfiguredRef.current })
          );
          return;
        }

        setActiveCall((prev) => {
          if (!prev) return prev;
          const updated: ActiveWebRtcCall = {
            ...prev,
            connectionState: connState,
            iceState,
          };
          activeCallRef.current = updated;
          return updated;
        });
      };

      pc.onconnectionstatechange = syncConnectionState;
      pc.oniceconnectionstatechange = syncConnectionState;
      pcRef.current = pc;
      return pc;
    },
    [attachMediaElements, finalizeCallSession, sendSignal, triggerIceRestart]
  );

  const flushPendingIceCandidates = useCallback(async (callId: string, pc: RTCPeerConnection) => {
    const queued = pendingIceCandidatesRef.current.get(callId);
    if (!queued || queued.length === 0) return;
    pendingIceCandidatesRef.current.delete(callId);
    for (const cand of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // ignore stale ICE candidate
      }
    }
  }, []);

  // --- Connexion WebSocket au serveur de signalisation (/ws/call) ---
  const connectSignaling = useCallback(() => {
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') return;
    if (
      wsRef.current &&
      (wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const wsUrl = buildCallWebSocketUrl(window.location);
    setWsState((prev) => (prev === 'disconnected' ? 'connecting' : 'reconnecting'));

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        wsReconnectAttemptRef.current = 0;
        const sess = getSafeSessionStorage();
        const savedToken = sess?.getItem(SESSION_TOKEN_KEY) || '';
        const profile = permanentProfileRef.current;

        ws.send(
          JSON.stringify({
            type: 'register',
            displayName: displayNameRef.current,
            city: 'Brazzaville',
            ecoMode: ecoDataRef.current,
            requestedPeerId: profile.afriCallId,
            profileSecret: profile.profileSecret,
            sessionToken: savedToken || undefined,
            contactsOnly: profile.contactsOnly,
            allowedContactIds: allowedContactIdsRef.current,
          })
        );
      };

      ws.onmessage = async (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }

        const type = typeof msg.type === 'string' ? msg.type : '';

        if (type === 'registered') {
          const assignedPeerId = String(msg.peerId || '');
          const token = String(msg.sessionToken || '');
          // Préserver toujours l'ID permanent localStorage lors du 'registered'
          setMyPeerId(assignedPeerId || permanentProfileRef.current.afriCallId);
          setWsState('connected');
          const sess = getSafeSessionStorage();
          if (sess && assignedPeerId && token) {
            sess.setItem(SESSION_PEER_ID_KEY, assignedPeerId);
            sess.setItem(SESSION_TOKEN_KEY, token);
          }
          if (Array.isArray(msg.peers)) {
            setOnlinePeers(msg.peers as OnlineCallPeer[]);
          }
          if (typeof msg.turnConfigured === 'boolean' && msg.turnConfigured !== turnConfiguredRef.current) {
            void fetchIceServers();
          }
          lastWsProfileSignatureRef.current = '';
          // Après une reconnexion réseau (Wi-Fi -> 4G), relancer une renégociation ICE sur l'appel actif
          const activeCur = activeCallRef.current;
          const activePc = pcRef.current;
          if (
            activeCur &&
            activePc &&
            (msg.reclaimed === true ||
              activeCur.phase === 'reconnecting' ||
              !isRtcPeerConnected(activePc.connectionState, activePc.iceConnectionState))
          ) {
            triggerIceRestart(true);
          }
          return;
        }

        if (type === 'profile:regenerated') {
          const nextPeerId = String(msg.peerId || '');
          if (nextPeerId) {
            setMyPeerId(nextPeerId);
            setPermanentProfile((prev) => {
              const updated: AfriCallProfile = {
                ...prev,
                afriCallId: nextPeerId,
                updatedAt: new Date().toISOString(),
              };
              saveAfriCallProfile(getSafeLocalStorage(), updated);
              return updated;
            });
            const sess = getSafeSessionStorage();
            if (sess) {
              sess.setItem(SESSION_PEER_ID_KEY, nextPeerId);
            }
          }
          if (Array.isArray(msg.peers)) {
            setOnlinePeers(msg.peers as OnlineCallPeer[]);
          }
          return;
        }

        if (type === 'peers:list') {
          if (Array.isArray(msg.peers)) {
            setOnlinePeers(msg.peers as OnlineCallPeer[]);
          }
          return;
        }

        if (type === 'voice:note') {
          const senderId = String(msg.senderId || '');
          const senderName = String(msg.senderName || senderId || 'Correspondant');
          const durationSec = Math.min(60, Math.max(1, Number(msg.duration) || 5));
          const myCurrentId = permanentProfileRef.current.afriCallId || '';
          if (senderId && senderId !== myCurrentId && senderId !== myPeerId) {
            setVoiceStatusMsg(
              `Nouvelle note vocale reçue de ${senderName} (${formatCallDuration(durationSec)}) !`
            );
          }
          void fetchServerVoiceNotesRef.current?.();
          return;
        }

        if (type === 'call:ringing') {
          const serverCallId = String(msg.callId || '');
          const targetPeerId = String(msg.targetPeerId || '');
          const current = activeCallRef.current;
          if (current && current.remotePeerId === targetPeerId && !activeCallIdRef.current) {
            activeCallIdRef.current = serverCallId;
            const queued = pendingIceCandidatesRef.current.get('pending-outgoing');
            if (queued && queued.length > 0) {
              pendingIceCandidatesRef.current.delete('pending-outgoing');
              for (const cand of queued) {
                sendSignal({ type: 'call:ice', callId: serverCallId, candidate: cand });
              }
            }
            setActiveCall((prev) => {
              if (!prev) return prev;
              const updated: ActiveWebRtcCall = {
                ...prev,
                callId: serverCallId,
                remoteName: String(msg.targetName || prev.remoteName),
                remoteCity: String(msg.targetCity || prev.remoteCity),
                statusDetail: `Sonnerie en cours chez ${msg.targetName || targetPeerId}...`,
              };
              activeCallRef.current = updated;
              return updated;
            });
          }
          return;
        }

        if (type === 'call:incoming') {
          const invite = msg as unknown as IncomingCallInvite;
          const profile = permanentProfileRef.current;
          const callerId = normalizeAfriCallIdInput(invite.fromPeerId || '');

          if (profile.contactsOnly && !allowedContactIdsRef.current.includes(callerId)) {
            sendSignal({
              type: 'call:reject',
              callId: invite.callId,
              reason: 'contacts_only',
            });
            return;
          }

          if (activeCallRef.current || incomingInviteRef.current) {
            sendSignal({
              type: 'call:reject',
              callId: invite.callId,
              reason: 'busy',
            });
            return;
          }
          setCallNotice(null);
          setIncomingInvite({
            callId: invite.callId,
            fromPeerId: invite.fromPeerId,
            fromName: invite.fromName || invite.fromPeerId,
            fromCity: invite.fromCity || 'Brazzaville',
            ecoMode: Boolean(invite.ecoMode),
            mediaType: invite.mediaType === 'video' ? 'video' : 'audio',
            sdp: invite.sdp,
          });
          return;
        }

        if (type === 'call:answer') {
          const callId = String(msg.callId || '');
          const sdp = msg.sdp as RTCSessionDescriptionInit | undefined;
          const pc = pcRef.current;
          const current = activeCallRef.current;
          if (!pc || !current || (activeCallIdRef.current && activeCallIdRef.current !== callId) || !sdp) {
            return;
          }
          activeCallIdRef.current = callId;
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(sdp));
            await flushPendingIceCandidates(callId, pc);
            const connNow = pc.connectionState || 'connecting';
            const iceNow = pc.iceConnectionState || 'checking';
            const alreadyConn = isRtcPeerConnected(connNow, iceNow);
            setActiveCall((prev) => {
              if (!prev) return prev;
              const updated: ActiveWebRtcCall = {
                ...prev,
                callId,
                phase: alreadyConn ? 'connected' : 'connecting',
                wasConnected: prev.wasConnected || alreadyConn,
                connectionState: connNow,
                iceState: iceNow,
                statusDetail: alreadyConn
                  ? 'Liaison audio/vidéo P2P établie (STUN · 0 pub)'
                  : 'Réponse reçue — négociation STUN/ICE en cours...',
              };
              activeCallRef.current = updated;
              return updated;
            });
          } catch {
            finalizeCallSession('failed', 'Erreur lors de la négociation SDP WebRTC.');
          }
          return;
        }

        if (type === 'call:ice') {
          const callId = String(msg.callId || '');
          const candidate = msg.candidate as RTCIceCandidateInit | undefined;
          if (!callId || !candidate) return;
          const pc = pcRef.current;
          if (pc && activeCallIdRef.current === callId && pc.remoteDescription) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(candidate));
            } catch {
              // ignore invalid candidate
            }
          } else {
            const existing = pendingIceCandidatesRef.current.get(callId) || [];
            if (existing.length < 40) {
              existing.push(candidate);
              pendingIceCandidatesRef.current.set(callId, existing);
            }
          }
          return;
        }

        if (type === 'call:renegotiate') {
          const callId = String(msg.callId || '');
          const sdp = msg.sdp as RTCSessionDescriptionInit | undefined;
          const pc = pcRef.current;
          if (!pc || activeCallIdRef.current !== callId || !sdp) return;
          try {
            if (sdp.type === 'offer') {
              // Négociation parfaite (anti-collision ICE restart bidirectionnel) :
              // l'appelé (incoming) est poli (rollback), l'appelant (outgoing) conserve son offre.
              if (pc.signalingState !== 'stable') {
                const isPolite = activeCallRef.current?.direction === 'incoming';
                if (!isPolite) return;
                await pc.setLocalDescription({ type: 'rollback' });
              }
              await pc.setRemoteDescription(new RTCSessionDescription(sdp));
              const ans = await pc.createAnswer();
              const optimizedSdp = preferOpusMonoSdp(ans.sdp || '', ecoDataRef.current);
              await pc.setLocalDescription({ type: ans.type, sdp: optimizedSdp });
              sendSignal({
                type: 'call:renegotiate',
                callId,
                sdp: { type: ans.type, sdp: optimizedSdp },
              });
            } else if (sdp.type === 'answer') {
              if (pc.signalingState === 'have-local-offer') {
                await pc.setRemoteDescription(new RTCSessionDescription(sdp));
              }
            }
          } catch {
            // ignore renegotiation error
          }
          return;
        }

        if (type === 'call:rejected') {
          const reason = String(msg.reason || 'rejected');
          finalizeCallSession(
            'rejected',
            reason === 'busy'
              ? `${msg.fromName || 'Le correspondant'} est déjà en appel.`
              : reason === 'contacts_only'
              ? mapRtcFailureNotice('CONTACTS_ONLY')
              : `${msg.fromName || 'Le correspondant'} a refusé l’appel.`
          );
          return;
        }

        if (type === 'call:busy') {
          finalizeCallSession(
            'failed',
            String(msg.message || 'Le correspondant est déjà en communication.')
          );
          return;
        }

        if (type === 'call:peer-reconnecting') {
          const callId = String(msg.callId || '');
          setActiveCall((prev) =>
            prev && prev.callId === callId
              ? {
                  ...prev,
                  phase: 'reconnecting',
                  statusDetail: `Signalisation du correspondant instable (attente ${msg.graceSeconds || 30}s)...`,
                }
              : prev
          );
          return;
        }

        if (type === 'call:peer-reconnected') {
          const callId = String(msg.callId || '');
          const pc = pcRef.current;
          const mediaConnected = pc
            ? isRtcPeerConnected(pc.connectionState, pc.iceConnectionState)
            : false;
          const nextPhase = resolvePeerReconnectedPhase(
            pc?.connectionState,
            pc?.iceConnectionState
          );
          setActiveCall((prev) =>
            prev && prev.callId === callId
              ? {
                  ...prev,
                  phase: prev.wasConnected ? nextPhase : 'connecting',
                  statusDetail: mediaConnected
                    ? 'Correspondant reconnecté — liaison P2P active.'
                    : 'Signalisation rétablie — reprise audio/vidéo ICE en cours...',
                }
              : prev
          );
          if (!mediaConnected && activeCallRef.current?.callId === callId && activeCallRef.current.wasConnected) {
            triggerIceRestart(true);
          }
          return;
        }

        if (type === 'call:hangup') {
          const callId = String(msg.callId || '');
          const reason = String(msg.reason || '');
          if (incomingInviteRef.current?.callId === callId) {
            appendCallHistory(
              {
                remotePeerId: incomingInviteRef.current.fromPeerId,
                remoteName: incomingInviteRef.current.fromName,
                mode:
                  incomingInviteRef.current.mediaType === 'video'
                    ? 'Vidéo'
                    : 'Audio (Mode Éco-Data)',
                elapsedSeconds: 0,
                startedAtLabel: new Intl.DateTimeFormat('fr-FR', {
                  timeZone: 'Africa/Brazzaville',
                  hour: '2-digit',
                  minute: '2-digit',
                }).format(new Date()),
              },
              'missed',
              'missed'
            );
            setIncomingInvite(null);
            setCallNotice('Appel manqué — le correspondant a raccroché avant votre réponse.');
            return;
          }
          if (activeCallRef.current && (!callId || activeCallRef.current.callId === callId)) {
            const wasConn = activeCallRef.current.wasConnected;
            const notice =
              reason === 'network_lost'
                ? mapRtcFailureNotice('NETWORK_LOST')
                : wasConn
                ? 'Appel terminé par le correspondant.'
                : 'Appel annulé par le correspondant.';
            finalizeCallSession(wasConn ? 'connected' : 'cancelled', notice);
          }
          return;
        }

        if (type === 'call:error' || type === 'error') {
          const code = String(msg.code || '');
          const errMsg = String(msg.message || 'Erreur de signalisation AFRI CALL.');
          if (activeCallRef.current) {
            finalizeCallSession('failed', mapRtcFailureNotice(code) || errMsg);
          } else {
            setCallNotice(errMsg);
          }
        }
      };

      ws.onclose = () => {
        wsRef.current = null;
        if (isUnmountedRef.current) return;
        setWsState('reconnecting');
        const attempt = wsReconnectAttemptRef.current;
        wsReconnectAttemptRef.current = Math.min(attempt + 1, 5);
        const delayMs = Math.min(10_000, 1500 * Math.pow(1.5, attempt));
        wsReconnectTimerRef.current = window.setTimeout(() => {
          connectSignaling();
        }, delayMs);
      };

      ws.onerror = () => {
        setWsState('error');
      };
    } catch {
      setWsState('error');
    }
  }, [appendCallHistory, fetchIceServers, finalizeCallSession, flushPendingIceCandidates, sendSignal, triggerIceRestart]);

  useEffect(() => {
    void fetchIceServers();
  }, [fetchIceServers]);

  useEffect(() => {
    isUnmountedRef.current = false;
    connectSignaling();

    const handleNetworkChange = () => {
      if (isUnmountedRef.current) return;
      void fetchIceServers();
      wsReconnectAttemptRef.current = 0;
      if (wsReconnectTimerRef.current !== null) {
        window.clearTimeout(wsReconnectTimerRef.current);
        wsReconnectTimerRef.current = null;
      }
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        connectSignaling();
      } else if (activeCallRef.current?.wasConnected) {
        triggerIceRestart(true);
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleNetworkChange);
    }
    const navConn =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & {
            connection?: EventTarget;
          }).connection
        : undefined;
    navConn?.addEventListener?.('change', handleNetworkChange);

    return () => {
      isUnmountedRef.current = true;
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleNetworkChange);
      }
      navConn?.removeEventListener?.('change', handleNetworkChange);
      if (wsReconnectTimerRef.current !== null) {
        window.clearTimeout(wsReconnectTimerRef.current);
      }
      if (wsRef.current) {
        try {
          wsRef.current.close(1000, 'Component unmount');
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
      cleanupPeerConnection();
    };
  }, [cleanupPeerConnection, connectSignaling, fetchIceServers, triggerIceRestart]);

  // Synchroniser profil, confidentialité & contacts autorisés via signature dédupliquée (anti rate-limit)
  useEffect(() => {
    const signature = JSON.stringify({
      afriCallId: permanentProfile.afriCallId,
      displayName: callerDisplayName,
      ecoMode: ecoDataCallEnabled,
      contactsOnly: permanentProfile.contactsOnly,
      allowedContactIds,
    });

    if (wsState === 'connected' && lastWsProfileSignatureRef.current !== signature) {
      lastWsProfileSignatureRef.current = signature;
      sendSignal({
        type: 'profile:update',
        displayName: callerDisplayName,
        city: 'Brazzaville',
        ecoMode: ecoDataCallEnabled,
        contactsOnly: permanentProfile.contactsOnly,
        allowedContactIds,
      });
    }

    if (
      initialDbSyncDoneRef.current &&
      typeof fetch !== 'undefined' &&
      lastHttpProfileSignatureRef.current !== signature
    ) {
      lastHttpProfileSignatureRef.current = signature;
      void fetch('/api/call/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          afriCallId: permanentProfile.afriCallId,
          profileSecret: permanentProfile.profileSecret,
          displayName: callerDisplayName,
          contactsOnly: permanentProfile.contactsOnly,
          allowedContactIds,
        }),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json()) as {
            profile?: { storageBackend?: 'postgresql' | 'local-store' };
          };
          if (data.profile?.storageBackend) {
            setProfileSyncBackend(data.profile.storageBackend);
          }
        })
        .catch(() => {
          // Persistance locale déjà sauvegardée
        });
    }
  }, [
    allowedContactIds,
    callerDisplayName,
    ecoDataCallEnabled,
    permanentProfile.afriCallId,
    permanentProfile.contactsOnly,
    permanentProfile.profileSecret,
    sendSignal,
    wsState,
  ]);

  // Chronomètre strict : ne démarre QUE lorsque phase === 'connected'
  useEffect(() => {
    if (!activeCall || activeCall.phase !== 'connected') return;
    const tickTimer = window.setInterval(() => {
      setActiveCall((prev) =>
        prev && prev.phase === 'connected'
          ? { ...prev, elapsedSeconds: prev.elapsedSeconds + 1 }
          : prev
      );
    }, 1000);
    return () => window.clearInterval(tickTimer);
  }, [activeCall?.callId, activeCall?.phase]);

  // Sondage qualité réseau temps réel pendant l'appel (RTT / pertes paquets / Opus mono)
  useEffect(() => {
    if (!activeCall) {
      setNetworkQuality(evaluateRtcNetworkQuality({ ecoMode: ecoDataCallEnabled }));
      return;
    }

    const updateQuality = async () => {
      const pc = pcRef.current;
      let rttMs: number | null = null;
      let packetLossPct: number | null = null;

      if (pc && typeof pc.getStats === 'function') {
        try {
          const stats = await pc.getStats();
          let packetsLost = 0;
          let packetsTotal = 0;

          stats.forEach((report) => {
            const rec = report as unknown as Record<string, unknown>;
            if (
              rec.type === 'candidate-pair' &&
              rec.state === 'succeeded' &&
              typeof rec.currentRoundTripTime === 'number'
            ) {
              rttMs = Math.round(rec.currentRoundTripTime * 1000);
            } else if (rec.type === 'remote-inbound-rtp') {
              if (typeof rec.roundTripTime === 'number' && rttMs === null) {
                rttMs = Math.round(rec.roundTripTime * 1000);
              }
              if (typeof rec.fractionLost === 'number') {
                packetLossPct = rec.fractionLost * 100;
              }
            } else if (rec.type === 'inbound-rtp') {
              const lost = typeof rec.packetsLost === 'number' ? rec.packetsLost : 0;
              const recv = typeof rec.packetsReceived === 'number' ? rec.packetsReceived : 0;
              packetsLost += Math.max(0, lost);
              packetsTotal += Math.max(0, lost + recv);
            }
          });

          if (packetLossPct === null && packetsTotal > 0) {
            packetLossPct = (packetsLost / packetsTotal) * 100;
          }
        } catch {
          // ignore getStats failure on unsupported browsers
        }
      }

      setNetworkQuality(
        evaluateRtcNetworkQuality({
          rttMs,
          packetLossPct,
          ecoMode: ecoDataCallEnabled,
          isReconnecting: activeCall.phase === 'reconnecting',
        })
      );
    };

    void updateQuality();
    const timer = window.setInterval(() => {
      void updateQuality();
    }, 2500);
    return () => window.clearInterval(timer);
  }, [activeCall?.callId, activeCall?.phase, ecoDataCallEnabled]);

  // Chronomètre pendant l'enregistrement d'une note vocale
  useEffect(() => {
    if (!isRecordingNote) return;
    const timer = window.setInterval(() => {
      recordingSecondsRef.current += 1;
      setRecordingSeconds(recordingSecondsRef.current);
      if (recordingSecondsRef.current >= 60) {
        stopVoiceNoteRecording();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecordingNote]);

  // Nettoyage micro note vocale au démontage
  useEffect(() => {
    return () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const checkHardwarePermissions = async () => {
    const perm = await requestMicrophonePermission(true);
    if (perm.ok && perm.stream) {
      perm.stream.getTracks().forEach((t) => t.stop());
      setPermissionState('Microphone autorisé (prêt pour appel et note vocale)');
    } else {
      setPermissionState(perm.errorMessage || 'Permission micro refusée ou appareil absent');
    }
  };

  const showCallNoticeWithScroll = useCallback((msg: string) => {
    setCallNotice(msg);
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => {
        callNoticeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  }, []);

  const handleToggleContactsOnly = () => {
    setPermanentProfile((prev) => {
      const updated: AfriCallProfile = {
        ...prev,
        contactsOnly: !prev.contactsOnly,
        updatedAt: new Date().toISOString(),
      };
      saveAfriCallProfile(getSafeLocalStorage(), updated);
      return updated;
    });
  };

  const handleConfirmRegenerateId = async () => {
    if (activeCallRef.current || isRegeneratingId) return;
    setIsRegeneratingId(true);
    setConfirmRegenerateId(false);

    const current = permanentProfileRef.current;
    let nextProfile: AfriCallProfile | null = null;

    if (typeof fetch !== 'undefined') {
      try {
        const res = await fetch('/api/call/profile/regenerate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            currentId: current.afriCallId,
            profileSecret: current.profileSecret,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            ok?: boolean;
            profile?: {
              afriCallId: string;
              contactsOnly?: boolean;
              updatedAt?: string;
              storageBackend?: 'postgresql' | 'local-store';
            };
          };
          if (data.profile?.afriCallId) {
            nextProfile = {
              afriCallId: data.profile.afriCallId,
              profileSecret: current.profileSecret,
              contactsOnly:
                typeof data.profile.contactsOnly === 'boolean'
                  ? data.profile.contactsOnly
                  : current.contactsOnly,
              updatedAt: data.profile.updatedAt || new Date().toISOString(),
            };
            saveAfriCallProfile(getSafeLocalStorage(), nextProfile);
            if (data.profile.storageBackend) {
              setProfileSyncBackend(data.profile.storageBackend);
            }
          }
        }
      } catch {
        // Fallback local ci-dessous
      }
    }

    if (!nextProfile) {
      nextProfile = regenerateAfriCallProfileId(getSafeLocalStorage(), current);
    }

    setPermanentProfile(nextProfile);
    setMyPeerId(nextProfile.afriCallId);
    const sess = getSafeSessionStorage();
    if (sess) {
      sess.setItem(SESSION_PEER_ID_KEY, nextProfile.afriCallId);
    }

    if (wsState === 'connected') {
      sendSignal({
        type: 'profile:regenerate',
        requestedPeerId: nextProfile.afriCallId,
      });
    }

    setCopyFeedback(`Nouvel ID AFRI CALL attribué : ${nextProfile.afriCallId}.`);
    setIsRegeneratingId(false);
  };

  // --- Démarrer un véritable appel WebRTC P2P vers un correspondant en ligne ---
  const startWebRtcPeerCall = async (
    targetPeerIdInput: string,
    targetLabel: string,
    targetCity: string,
    requestedMode: CallSessionMode
  ) => {
    const targetPeerId = normalizeAfriCallIdInput(targetPeerIdInput);
    setCallNotice(null);
    setDialFeedback(null);

    if (!targetPeerId) {
      const msg =
        'Veuillez saisir un ID AFRI CALL valide (ex. AFRI-7K2M9P) ou choisir un correspondant en ligne dans la liste.';
      setDialFeedback(msg);
      showCallNoticeWithScroll(msg);
      return;
    }
    if (targetPeerId === myPeerId || targetPeerId === displayedId) {
      const msg =
        'Impossible de vous appeler vous-même. Utilisez le bouton « Tester mon micro et ma caméra (Appel test) » ou ouvrez AFRI CALL sur un second appareil.';
      setDialFeedback(msg);
      showCallNoticeWithScroll(msg);
      return;
    }
    if (activeCallRef.current) {
      const msg = 'Un appel est déjà actif.';
      setDialFeedback(msg);
      showCallNoticeWithScroll(msg);
      return;
    }
    if (wsState !== 'connected') {
      const msg =
        'Serveur de signalisation WebSocket non connecté. Vérifiez la connexion ou cliquez sur Reconnecter puis réessayez.';
      setDialFeedback(msg);
      showCallNoticeWithScroll(msg);
      return;
    }
    if (typeof RTCPeerConnection === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      const msg = 'WebRTC ou capture média non pris en charge par ce navigateur.';
      setDialFeedback(msg);
      showCallNoticeWithScroll(msg);
      return;
    }

    const mediaType: 'audio' | 'video' = requestedMode === 'Vidéo' ? 'video' : 'audio';
    const effectiveMode: CallSessionMode =
      mediaType === 'video' ? 'Vidéo' : 'Audio (Mode Éco-Data)';

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia(
        buildMediaConstraints(mediaType, ecoDataCallEnabled)
      );
      setPermissionState(
        mediaType === 'video'
          ? 'Caméra et microphone autorisés (WebRTC actif)'
          : 'Microphone autorisé (Mode Éco-Data Opus mono actif)'
      );
    } catch (err: unknown) {
      const isDenied =
        typeof err === 'object' &&
        err !== null &&
        'name' in err &&
        ((err as { name: string }).name === 'NotAllowedError' ||
          (err as { name: string }).name === 'PermissionDeniedError');

      const permMsg = isDenied
        ? mediaType === 'video'
          ? 'Accès au microphone ou à la caméra refusé. Veuillez autoriser l’accès dans votre navigateur pour lancer l’appel vidéo.'
          : 'Accès au microphone refusé. Veuillez autoriser l’accès dans votre navigateur pour lancer l’appel audio.'
        : mediaType === 'video'
        ? 'Microphone ou caméra introuvable ou indisponible sur cet appareil.'
        : 'Microphone introuvable ou indisponible sur cet appareil.';

      setPermissionState(permMsg);
      setDialFeedback(permMsg);
      showCallNoticeWithScroll(permMsg);
      cleanupPeerConnection();
      setActiveCall(null);
      return;
    }

    activeCallIdRef.current = '';
    localCallStreamRef.current = stream;
    const pc = createConfiguredPeerConnection();

    for (const track of stream.getTracks()) {
      pc.addTrack(track, stream);
    }
    await applyEcoDataSenderParams(pc, ecoDataCallEnabled);

    const startedAtLabel = new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Africa/Brazzaville',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());

    const initialOutgoingCall: ActiveWebRtcCall = {
      callId: '',
      direction: 'outgoing',
      remotePeerId: targetPeerId,
      remoteName: targetLabel || targetPeerId,
      remoteCity: targetCity || 'Réseau distant',
      mode: effectiveMode,
      mediaType,
      phase: 'calling',
      wasConnected: false,
      elapsedSeconds: 0,
      muted: false,
      cameraEnabled: mediaType === 'video',
      startedAtLabel,
      iceState: pc.iceConnectionState,
      connectionState: pc.connectionState,
      statusDetail: `Appel sortant — Sonnerie en cours chez ${targetLabel || targetPeerId}...`,
    };
    activeCallRef.current = initialOutgoingCall;
    setActiveCall(initialOutgoingCall);

    try {
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: mediaType === 'video',
      });
      const optimizedSdp = preferOpusMonoSdp(offer.sdp || '', ecoDataCallEnabled);
      await pc.setLocalDescription({ type: offer.type, sdp: optimizedSdp });

      const sent = sendSignal({
        type: 'call:offer',
        targetPeerId,
        mediaType,
        sdp: { type: 'offer', sdp: optimizedSdp },
      });

      if (!sent) {
        finalizeCallSession(
          'failed',
          'Échec d’envoi de l’offre sur le WebSocket. Vérifiez votre connexion.'
        );
        return;
      }

      ringTimeoutRef.current = window.setTimeout(() => {
        const cur = activeCallRef.current;
        if (cur && (cur.phase === 'calling' || cur.phase === 'connecting') && !cur.wasConnected) {
          if (cur.callId) {
            sendSignal({ type: 'call:hangup', callId: cur.callId, reason: 'no_answer' });
          }
          finalizeCallSession('missed', mapRtcFailureNotice('NO_ANSWER'));
        }
      }, 45_000);
    } catch {
      finalizeCallSession('failed', 'Impossible de créer l’offre WebRTC.');
    }
  };

  // --- Mode Test Local (Micro & Caméra) sans correspondant ---
  const startLocalEchoTestCall = async (requestedMode: CallSessionMode = 'Vidéo') => {
    setDialFeedback(null);
    setCallNotice(null);

    if (activeCallRef.current) {
      const msg = 'Un appel est déjà actif.';
      setDialFeedback(msg);
      showCallNoticeWithScroll(msg);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      const msg = 'Capture média microphone / caméra non prise en charge par ce navigateur.';
      setDialFeedback(msg);
      showCallNoticeWithScroll(msg);
      return;
    }

    const mediaType: 'audio' | 'video' = requestedMode === 'Vidéo' ? 'video' : 'audio';
    const effectiveMode: CallSessionMode =
      mediaType === 'video' ? 'Vidéo' : 'Audio (Mode Éco-Data)';

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia(
        buildMediaConstraints(mediaType, ecoDataCallEnabled)
      );
      setPermissionState(
        mediaType === 'video'
          ? 'Caméra et microphone autorisés (Test local actif)'
          : 'Microphone autorisé (Test local audio actif)'
      );
    } catch {
      if (mediaType === 'video') {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          setPermissionState(
            'Microphone autorisé (Caméra non disponible, bascule audio effectuée)'
          );
        } catch {
          const permNotice = 'Permission microphone / caméra refusée ou périphérique indisponible.';
          setPermissionState(permNotice);
          setDialFeedback(permNotice);
          showCallNoticeWithScroll(permNotice);
          return;
        }
      } else {
        const permNotice = 'Permission microphone refusée ou microphone indisponible.';
        setPermissionState(permNotice);
        setDialFeedback(permNotice);
        showCallNoticeWithScroll(permNotice);
        return;
      }
    }

    cleanupPeerConnection();

    activeCallIdRef.current = 'test-local-call';
    localCallStreamRef.current = stream;
    remoteCallStreamRef.current = stream;

    const startedAtLabel = new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Africa/Brazzaville',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());

    const hasVideo = stream.getVideoTracks().length > 0;
    const initialTestCall: ActiveWebRtcCall = {
      callId: 'test-local-call',
      direction: 'outgoing',
      remotePeerId: 'AFRI-TEST-LOCAL',
      remoteName: hasVideo ? 'Test Local (Micro & Caméra)' : 'Test Local (Audio seul)',
      remoteCity: 'Brazzaville · Appareil local',
      mode: effectiveMode,
      mediaType: hasVideo ? 'video' : 'audio',
      phase: 'connected',
      wasConnected: true,
      elapsedSeconds: 0,
      muted: false,
      cameraEnabled: hasVideo,
      startedAtLabel,
      iceState: 'loopback-local',
      connectionState: 'connected',
      statusDetail:
        'Test matériel local en cours — Votre micro et votre caméra sont actifs sans besoin de correspondant.',
    };

    activeCallRef.current = initialTestCall;
    setActiveCall(initialTestCall);
  };

  // --- Accepter un appel entrant réel ---
  const acceptIncomingCall = async (answerWithVideo: boolean) => {
    const invite = incomingInvite;
    if (!invite) return;
    setIncomingInvite(null);
    setCallNotice(null);

    if (typeof RTCPeerConnection === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      sendSignal({ type: 'call:reject', callId: invite.callId, reason: 'unsupported' });
      setCallNotice('WebRTC non supporté par ce navigateur.');
      return;
    }

    const mediaType: 'audio' | 'video' =
      invite.mediaType === 'video' && answerWithVideo ? 'video' : 'audio';
    const effectiveMode: CallSessionMode =
      mediaType === 'video' ? 'Vidéo' : 'Audio (Mode Éco-Data)';

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia(
        buildMediaConstraints(mediaType, ecoDataCallEnabled)
      );
      setPermissionState(
        mediaType === 'video'
          ? 'Caméra et microphone autorisés (appel entrant)'
          : 'Microphone autorisé (appel entrant)'
      );
    } catch {
      sendSignal({ type: 'call:reject', callId: invite.callId, reason: 'media_denied' });
      setPermissionState('Permission micro/caméra refusée');
      setCallNotice(mapRtcFailureNotice('PERMISSION'));
      return;
    }

    activeCallIdRef.current = invite.callId;
    localCallStreamRef.current = stream;
    const pc = createConfiguredPeerConnection();

    for (const track of stream.getTracks()) {
      pc.addTrack(track, stream);
    }
    await applyEcoDataSenderParams(pc, ecoDataCallEnabled);

    const startedAtLabel = new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Africa/Brazzaville',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());

    const initialIncomingCall: ActiveWebRtcCall = {
      callId: invite.callId,
      direction: 'incoming',
      remotePeerId: invite.fromPeerId,
      remoteName: invite.fromName,
      remoteCity: invite.fromCity,
      mode: effectiveMode,
      mediaType,
      phase: 'connecting',
      wasConnected: false,
      elapsedSeconds: 0,
      muted: false,
      cameraEnabled: mediaType === 'video',
      startedAtLabel,
      iceState: pc.iceConnectionState,
      connectionState: pc.connectionState,
      statusDetail: 'Connexion P2P WebRTC en cours (STUN)...',
    };
    activeCallRef.current = initialIncomingCall;
    setActiveCall(initialIncomingCall);

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(invite.sdp));
      await flushPendingIceCandidates(invite.callId, pc);
      const answer = await pc.createAnswer();
      const optimizedSdp = preferOpusMonoSdp(answer.sdp || '', ecoDataCallEnabled);
      await pc.setLocalDescription({ type: answer.type, sdp: optimizedSdp });
      await flushPendingIceCandidates(invite.callId, pc);

      sendSignal({
        type: 'call:answer',
        callId: invite.callId,
        sdp: { type: 'answer', sdp: optimizedSdp },
      });
    } catch {
      sendSignal({ type: 'call:hangup', callId: invite.callId, reason: 'sdp_error' });
      finalizeCallSession('failed', 'Erreur lors de la réponse WebRTC.');
    }
  };

  const rejectIncomingCall = () => {
    if (!incomingInvite) return;
    const invite = incomingInvite;
    sendSignal({
      type: 'call:reject',
      callId: invite.callId,
      reason: 'rejected_by_callee',
    });
    appendCallHistory(
      {
        remotePeerId: invite.fromPeerId,
        remoteName: invite.fromName,
        mode: invite.mediaType === 'video' ? 'Vidéo' : 'Audio (Mode Éco-Data)',
        elapsedSeconds: 0,
        startedAtLabel: new Intl.DateTimeFormat('fr-FR', {
          timeZone: 'Africa/Brazzaville',
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date()),
      },
      'rejected',
      'incoming'
    );
    setIncomingInvite(null);
  };

  const hangupActiveCall = () => {
    const current = activeCallRef.current;
    if (!current) return;
    if (current.callId && current.remotePeerId !== 'AFRI-TEST-LOCAL') {
      sendSignal({
        type: 'call:hangup',
        callId: current.callId,
        reason: current.wasConnected ? 'hangup' : 'cancelled',
      });
    }
    finalizeCallSession(current.wasConnected ? 'connected' : 'cancelled');
  };

  const toggleActiveMic = () => {
    setActiveCall((prev) => {
      if (!prev) return null;
      const nextMuted = !prev.muted;
      if (localCallStreamRef.current) {
        for (const track of localCallStreamRef.current.getAudioTracks()) {
          track.enabled = !nextMuted;
        }
      }
      return { ...prev, muted: nextMuted };
    });
  };

  const toggleActiveCamera = () => {
    setActiveCall((prev) => {
      if (!prev || prev.mediaType !== 'video') return prev;
      const nextCam = !prev.cameraEnabled;
      if (localCallStreamRef.current) {
        for (const track of localCallStreamRef.current.getVideoTracks()) {
          track.enabled = nextCam;
        }
      }
      return { ...prev, cameraEnabled: nextCam };
    });
  };

  // --- Clic depuis le répertoire rapide (1 seul clic sans retaper le code) ---
  const handleDirectoryContactCall = (contact: CallContact, requestedMode: CallSessionMode) => {
    if (contact.blocked) return;
    const contactAfriId = normalizeContactAfriId(contact.afriCallId || contact.phone);
    const matchedOnline = otherOnlinePeers.find(
      (p) =>
        (contactAfriId && p.peerId === contactAfriId) ||
        p.displayName.toLowerCase() === contact.name.toLowerCase()
    );
    const effectiveTargetId = matchedOnline?.peerId || contactAfriId;

    if (matchedOnline && effectiveTargetId) {
      setDialPeerInput(effectiveTargetId);
      setDirectoryFeedback(null);
      setDialFeedback(null);
      void startWebRtcPeerCall(
        effectiveTargetId,
        contact.name,
        contact.city,
        requestedMode
      );
      return;
    }

    if (effectiveTargetId) {
      setDialPeerInput(effectiveTargetId);
    }

    const offlineNotice = `« ${contact.name} »${effectiveTargetId ? ` (${effectiveTargetId})` : ''} n’est pas connecté en ligne sur AFRI CALL actuellement. Sélectionnez un utilisateur en ligne ou envoyez une note vocale hors ligne.`;
    setDirectoryFeedback({ contactId: contact.id, message: offlineNotice });
    setDialFeedback(offlineNotice);
    setCallNotice(offlineNotice);
  };

  const handleDialClick = (requestedMode: CallSessionMode) => {
    setDialFeedback(null);
    const targetPeerId = normalizeAfriCallIdInput(dialPeerInput);
    if (!targetPeerId) {
      const msg = 'Veuillez saisir un ID AFRI CALL valide ou choisir un correspondant en ligne.';
      setDialFeedback(msg);
      showCallNoticeWithScroll(msg);
      return;
    }
    void startWebRtcPeerCall(targetPeerId, dialPeerInput, 'Réseau distant', requestedMode);
  };

  const handleCallbackFromHistory = (
    peerId: string,
    label: string,
    mode: CallSessionMode
  ) => {
    setActiveTab('contacts');
    setDialPeerInput(peerId);
    setDialFeedback(null);
    const preferredMode: CallSessionMode = ecoDataCallEnabled
      ? 'Audio (Mode Éco-Data)'
      : mode;
    void startWebRtcPeerCall(peerId, label, 'Réseau distant', preferredMode);
  };

  const handleCopyMyId = async () => {
    if (!displayedId) return;
    setCopyFeedback(null);

    let copied = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(displayedId);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied && typeof document !== 'undefined') {
      try {
        const tempInput = document.createElement('textarea');
        tempInput.value = displayedId;
        tempInput.setAttribute('readonly', '');
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        tempInput.style.left = '-9999px';
        document.body.appendChild(tempInput);
        tempInput.focus();
        tempInput.select();
        copied = document.execCommand('copy');
        document.body.removeChild(tempInput);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      const okMsg = `ID ${displayedId} copié.`;
      setCopiedId(true);
      setCopyFeedback(okMsg);
      window.setTimeout(() => {
        setCopiedId(false);
        setCopyFeedback((cur) => (cur === okMsg ? null : cur));
      }, 2500);
    } else {
      setCopiedId(false);
      setCopyFeedback(`Copie bloquée : sélectionnez manuellement ${displayedId}.`);
    }
  };

  const handleAddContact = () => {
    if (!newName.trim()) {
      setContactFeedback('Veuillez saisir le nom complet du contact avant d’enregistrer.');
      return;
    }
    const cleanAfriId = normalizeContactAfriId(newAfriCallId);
    if (newAfriCallId.trim() && !cleanAfriId) {
      setContactFeedback(
        'Format d’ID AFRI CALL invalide (attendu : AFRI-XXXXXX, ex. AFRI-7K2M9P).'
      );
      return;
    }
    const created = createUserCallContact({
      name: newName,
      afriCallId: cleanAfriId || undefined,
      role: newRole,
      city: newCity,
      phone: newPhone,
    });
    const next = [created, ...customContacts];
    setCustomContacts(next);
    saveCustomCallContacts(getSafeLocalStorage(), next);
    setGroupFilter('Tous');
    setSearchQuery('');
    setNewName('');
    setNewAfriCallId('');
    setNewRole('');
    setNewPhone('');
    setShowAddContact(false);
    setVoiceRecipientId(created.id);
    setContactFeedback(
      `Contact « ${created.name} »${created.afriCallId ? ` (${created.afriCallId})` : ''} ajouté au répertoire local.`
    );
  };

  const handleDeleteCustomContact = (id: string) => {
    const next = customContacts.filter((c) => c.id !== id);
    setCustomContacts(next);
    saveCustomCallContacts(getSafeLocalStorage(), next);
  };

  const toggleBlock = (id: string) => {
    setBlockedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      saveBlockedContactIds(getSafeLocalStorage(), next);
      return next;
    });
  };

  const handleClearHistory = () => {
    setCallHistory([]);
    saveCallHistory(getSafeLocalStorage(), []);
    setConfirmClearHistory(false);
  };

  const stopVoiceNoteRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setIsRecordingNote(false);
  };

  const startVoiceNoteRecording = async () => {
    setVoiceStatusMsg(null);
    setPendingAudioUrl(undefined);
    setPendingDurationSec(0);

    const perm = await requestMicrophonePermission(true);
    if (!perm.ok || !perm.stream) {
      setPermissionState(perm.errorMessage || 'Permission micro refusée ou appareil absent');
      setVoiceStatusMsg(
        perm.errorMessage ||
          'Microphone indisponible sur cet appareil. Vous pouvez joindre une note vocale texte ci-dessous.'
      );
      return;
    }

    if (typeof MediaRecorder === 'undefined') {
      perm.stream.getTracks().forEach((t) => t.stop());
      setVoiceStatusMsg(
        'Enregistreur audio non pris en charge par ce navigateur. Utilisez la note vocale texte.'
      );
      return;
    }

    try {
      mediaStreamRef.current = perm.stream;
      recordingChunksRef.current = [];
      recordingSecondsRef.current = 0;
      setRecordingSeconds(0);

      let recorder: MediaRecorder;
      const targetBitrate = ecoDataRef.current ? 16000 : 24000;
      const candidateMimes = [
        'audio/webm;codecs=opus',
        'audio/ogg;codecs=opus',
        'audio/webm',
        'audio/mp4',
      ];
      const supportedMime =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? candidateMimes.find((m) => MediaRecorder.isTypeSupported(m))
          : undefined;
      try {
        recorder = supportedMime
          ? new MediaRecorder(perm.stream, {
              mimeType: supportedMime,
              audioBitsPerSecond: targetBitrate,
            })
          : new MediaRecorder(perm.stream, { audioBitsPerSecond: targetBitrate });
      } catch {
        recorder = new MediaRecorder(perm.stream);
      }
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordingChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || supportedMime || 'audio/webm';
        const blob = new Blob(recordingChunksRef.current, { type: mimeType });
        const recordedDuration = Math.min(60, Math.max(1, recordingSecondsRef.current));
        setPendingDurationSec(recordedDuration);

        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            setPendingAudioUrl(reader.result);
            setVoiceStatusMsg(
              `Note audio compressée prête (${formatCallDuration(recordedDuration)}). Cliquez sur « Envoyer la note vocale ».`
            );
          }
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
      setIsRecordingNote(true);
      setPermissionState('Microphone actif (enregistrement en cours)');
      setVoiceStatusMsg('Enregistrement vocal en cours... Parlez près du micro.');
    } catch {
      perm.stream.getTracks().forEach((t) => t.stop());
      setVoiceStatusMsg('Impossible de démarrer l’enregistrement audio sur ce navigateur.');
    }
  };

  const handleSendVoiceNote = async () => {
    const recipient =
      filteredVoiceRecipients.find((c) => c.id === voiceRecipientId) ||
      filteredVoiceRecipients[0] ||
      (voiceRecipientSearch.trim()
        ? undefined
        : unblockedContacts.find((c) => c.id === voiceRecipientId) || unblockedContacts[0]);
    if (!recipient) {
      setVoiceStatusMsg(
        unblockedContacts.length === 0
          ? 'Aucun destinataire disponible : tous les contacts sont bloqués. Débloquez ou ajoutez un contact pour envoyer une note vocale.'
          : 'Aucun destinataire ne correspond à votre recherche.'
      );
      return;
    }

    if (!pendingAudioUrl && !voiceCaption.trim()) {
      setVoiceStatusMsg('Enregistrez un audio au micro ou saisissez un court message vocal.');
      return;
    }

    const noteId = `vn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const durationSec = pendingAudioUrl ? Math.min(60, Math.max(1, pendingDurationSec)) : 5;
    const senderId = permanentProfileRef.current.afriCallId || myPeerId || 'AFRI-GUEST';
    const senderName =
      callerDisplayName && callerDisplayName.trim() ? callerDisplayName.trim() : senderId;
    const receiverId = recipient.afriCallId || recipient.id;
    const caption = voiceCaption.trim() || (pendingAudioUrl ? 'Message vocal audio' : '');
    const audioToSend = pendingAudioUrl;
    const createdAtIso = new Date().toISOString();

    const optimisticNote: VoiceNoteItem = {
      id: noteId,
      senderId,
      senderName,
      receiverId,
      recipientId: receiverId,
      recipientName: recipient.name,
      durationSeconds: durationSec,
      durationLabel: formatCallDuration(durationSec),
      createdAtLabel: formatBrazzavilleTimeLabel(new Date(createdAtIso)),
      createdAt: createdAtIso,
      audioDataUrl: audioToSend,
      caption: caption || undefined,
      direction: 'sent',
      synced: false,
    };

    if (audioToSend) {
      void saveVoiceNoteAudioToIndexedDb(noteId, audioToSend);
    }

    setVoiceNotes((prev) => [optimisticNote, ...prev]);
    setPendingAudioUrl(undefined);
    setPendingDurationSec(0);
    setVoiceCaption('');
    setVoiceStatusMsg(`Envoi de la note vocale vers ${recipient.name}...`);

    try {
      const res = await fetch('/api/voice-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: noteId,
          senderId,
          senderName,
          receiverId,
          audioData: audioToSend || '',
          duration: durationSec,
          caption,
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        setVoiceStatusMsg(
          errData.error ||
            `Note conservée localement (synchronisation serveur indisponible pour ${recipient.name}).`
        );
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        voiceNote?: { id: string; createdAt: string; duration: number };
      };
      if (data.ok) {
        const syncedCreatedAt = data.voiceNote?.createdAt || createdAtIso;
        setVoiceNotes((prev) =>
          prev.map((n) =>
            n.id === noteId
              ? {
                  ...n,
                  synced: true,
                  createdAt: syncedCreatedAt,
                  createdAtLabel: formatBrazzavilleTimeLabel(new Date(syncedCreatedAt)),
                }
              : n
          )
        );
        setVoiceStatusMsg(
          `Note vocale envoyée et synchronisée pour ${recipient.name}.`
        );
      }
    } catch {
      setVoiceStatusMsg(
        `Note vocale enregistrée localement (hors ligne). Reconnexion au serveur requise pour ${recipient.name}.`
      );
    }
  };

  const handleDeleteVoiceNote = (id: string) => {
    void deleteVoiceNoteAudioFromIndexedDb(id);
    setVoiceNotes((prev) => {
      const next = prev.filter((n) => n.id !== id);
      saveVoiceNotes(getSafeLocalStorage(), next);
      return next;
    });
    const currentUserId = permanentProfileRef.current.afriCallId || myPeerId;
    if (typeof fetch !== 'undefined') {
      const qs = currentUserId ? `?userId=${encodeURIComponent(currentUserId)}` : '';
      void fetch(`/api/voice-notes/${encodeURIComponent(id)}${qs}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
  };

  const activeCallSummary = activeCall ? getCallModeSummary(activeCall.mode) : null;

  return (
    <div className="space-y-5 w-full min-w-0">
      {/* Élément audio distant toujours monté pour restituer les appels WebRTC */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* En-tête Statut WebRTC P2P (EN TEST) & Éco-Data Brazzaville */}
      <div className="bg-[#F8FAFC] dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 transition-colors">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-white dark:bg-[#12181B] text-[#111827] dark:text-[#F3F4F6] text-[11px] font-bold border border-slate-200/80 dark:border-slate-800">
              Mode Pilote Léger · Actif
            </span>
            <span
              data-testid="webrtc-status-badge"
              className="px-2.5 py-0.5 rounded-md bg-[#FFFBEB] dark:bg-[#2B210B] border border-amber-300/80 dark:border-amber-700/60 text-[#92400E] dark:text-[#F4C430] text-[11px] font-extrabold inline-flex items-center gap-1"
            >
              <Radio className="w-3 h-3" aria-hidden="true" />
              <span>WebRTC P2P · EN TEST</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 text-[#B45309] dark:text-[#F4C430] text-[11px] font-bold inline-flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
              <span>Connexion sécurisée · 0 publicité</span>
            </span>
          </div>
          <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
            Permissions matérielles :{' '}
            <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">{permissionState}</span>
          </p>
          <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
            {turnConfigured
              ? `Relais TURN + STUN actif (${AFRI_CALL_STUN_SERVERS[0].urls}) · Codec `
              : `Serveur STUN gratuit (${AFRI_CALL_STUN_SERVERS[0].urls}) · Codec `}
            {ecoDataCallEnabled ? 'Opus mono Éco-Data (~16 kbps)' : 'Audio standard'}
            {turnConfigured ? ' · Traversée Wi-Fi / 3G / 4G.' : ' · Budget 0 FCFA.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="eco-data-call-toggle"
            onClick={() => setEcoDataCallEnabled((v) => !v)}
            aria-pressed={ecoDataCallEnabled}
            className={`px-3 py-2 min-h-[40px] text-xs font-bold rounded-xl border cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
              ecoDataCallEnabled
                ? 'bg-[#1B4D3E] hover:bg-[#14532d] text-white border-[#1B4D3E]'
                : 'bg-white dark:bg-[#12181B] text-[#111827] dark:text-[#F3F4F6] border-slate-200/80 dark:border-slate-800'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Audio Éco-Data : {ecoDataCallEnabled ? 'Activé' : 'Standard'}</span>
          </button>

          <button
            type="button"
            onClick={() => void checkHardwarePermissions()}
            className="px-3 py-2 min-h-[40px] text-xs font-bold rounded-xl bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 text-[#111827] dark:text-[#F3F4F6] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] cursor-pointer transition-colors"
          >
            Vérifier Micro
          </button>
        </div>
      </div>

      {/* Carte d'identité permanente AFRI CALL (AFRI-XXXXXX) & Confidentialité */}
      <section
        aria-label="Identifiant permanent et confidentialité AFRI CALL"
        data-testid="afri-call-identity-card"
        className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-3.5 shadow-xs transition-colors"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] uppercase tracking-wider font-extrabold text-[#1B4D3E] dark:text-[#F4C430]">
                Mon ID AFRI CALL permanent
              </span>
              <span
                data-testid="ws-connection-badge"
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold inline-flex items-center gap-1 border ${
                  wsState === 'connected'
                    ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#065F46] dark:text-[#6EE7B7] border-[#A7DFC0] dark:border-[#1B4D3E]'
                    : wsState === 'reconnecting' || wsState === 'connecting'
                    ? 'bg-[#FFFBEB] dark:bg-[#2B210B] text-[#92400E] dark:text-[#F4C430] border-amber-300/80 dark:border-amber-700/60'
                    : 'bg-[#FEF2F2] dark:bg-[#2C1414] text-[#B91C1C] dark:text-[#FCA5A5] border-[#FECACA] dark:border-[#7F1D1D]'
                }`}
              >
                {wsState === 'connected' ? (
                  <>
                    <Wifi className="w-3 h-3" aria-hidden="true" />
                    <span>Signalisation connectée</span>
                  </>
                ) : wsState === 'reconnecting' || wsState === 'connecting' ? (
                  <>
                    <RefreshCw className="w-3 h-3 animate-spin" aria-hidden="true" />
                    <span>Connexion au serveur...</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3 h-3" aria-hidden="true" />
                    <span>Signalisation hors ligne</span>
                  </>
                )}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 text-[10px] font-bold text-[#4B5563] dark:text-[#9CA3AF]">
                {profileSyncBackend === 'postgresql'
                  ? 'Profil sauvegardé (PostgreSQL + local)'
                  : 'Profil sauvegardé localement'}
              </span>
            </div>
            <p className="text-xs text-[#374151] dark:text-[#D1D5DB]">
              Partagez cet identifiant unique permanent pour recevoir des appels directs depuis Android ou navigateur.
            </p>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-1.5">
            <div className="flex flex-wrap items-center gap-2 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl px-3 py-2">
              <p
                data-testid="my-afri-call-id"
                className="font-mono text-base font-extrabold text-[#1B4D3E] dark:text-[#F4C430] select-all tracking-wider"
              >
                {displayedId}
              </p>

              <button
                type="button"
                disabled={!displayedId}
                onClick={() => void handleCopyMyId()}
                data-testid="copy-my-id-btn"
                aria-label="Copier mon ID AFRI CALL"
                className="px-3 py-1.5 min-h-[34px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 transition-colors"
              >
                {copiedId ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copié</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copier mon ID</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={Boolean(activeCall) || isRegeneratingId}
                onClick={() => setConfirmRegenerateId((v) => !v)}
                data-testid="regenerate-id-btn"
                aria-label="Régénérer mon ID AFRI CALL"
                className="px-2.5 py-1.5 min-h-[34px] bg-white dark:bg-[#182126] hover:bg-[#FEF2F2] dark:hover:bg-[#2C1414] text-[#4B5563] dark:text-[#D1D5DB] hover:text-[#991B1B] dark:hover:text-[#FCA5A5] border border-slate-200/80 dark:border-slate-800 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 transition-colors"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Régénérer mon ID</span>
              </button>
            </div>

            {copyFeedback && (
              <p
                role="status"
                data-testid="copy-id-feedback"
                className={`text-[11px] font-semibold ${
                  copyFeedback.startsWith('Copie bloquée')
                    ? 'text-[#B45309] dark:text-[#F4C430]'
                    : 'text-[#065F46] dark:text-[#6EE7B7]'
                }`}
              >
                {copyFeedback}
              </p>
            )}
          </div>
        </div>

        {/* Confirmation en ligne pour régénérer l'ID sans popup bloquant */}
        {confirmRegenerateId && (
          <div
            role="alert"
            data-testid="regenerate-id-confirm-box"
            className="bg-[#FEF2F2] dark:bg-[#2C1414] border border-[#FECACA] dark:border-[#7F1D1D] rounded-xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
          >
            <span className="font-semibold text-[#991B1B] dark:text-[#FCA5A5]">
              Régénérer votre identifiant AFRI CALL rendra votre ancien code ({displayedId}) injoignable. Continuer ?
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="confirm-regenerate-id-btn"
                onClick={() => void handleConfirmRegenerateId()}
                className="px-3 py-1.5 bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[11px] font-bold rounded-lg cursor-pointer"
              >
                Confirmer la régénération
              </button>
              <button
                type="button"
                data-testid="cancel-regenerate-id-btn"
                onClick={() => setConfirmRegenerateId(false)}
                className="px-3 py-1.5 bg-white dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 text-[#111827] dark:text-[#F3F4F6] text-[11px] font-bold rounded-lg cursor-pointer"
              >
                Annuler
              </button>
            </div>
          </div>
        )}

        {/* Nom affiché + Interrupteur de confidentialité contacts uniquement */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800 items-center">
          <div className="md:col-span-5 space-y-1">
            <label
              htmlFor="afri-call-display-name"
              className="block text-[11px] font-bold text-[#111827] dark:text-[#F3F4F6]"
            >
              Votre nom affiché aux correspondants
            </label>
            <input
              id="afri-call-display-name"
              type="text"
              autoComplete="off"
              maxLength={48}
              value={callerDisplayName}
              onChange={(e) => setCallerDisplayName(e.target.value)}
              placeholder={callerDisplayName || "Nom complet ou d'affichage"}
              className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF]"
            />
          </div>

          <div className="md:col-span-7 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430] shrink-0" aria-hidden="true" />
                <span className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6]">
                  Autoriser uniquement mes contacts à m&apos;appeler
                </span>
              </div>
              <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                {permanentProfile.contactsOnly
                  ? `Protection active : seuls vos ${allowedContactIds.length} contacts avec ID AFRI-XXXXXX peuvent vous joindre.`
                  : 'Tout correspondant disposant de votre ID AFRI-XXXXXX peut vous appeler.'}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={permanentProfile.contactsOnly}
              data-testid="contacts-only-toggle"
              onClick={handleToggleContactsOnly}
              className={`px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-extrabold border shrink-0 cursor-pointer transition-colors ${
                permanentProfile.contactsOnly
                  ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                  : 'bg-white dark:bg-[#182126] text-[#374151] dark:text-[#D1D5DB] border-slate-200/80 dark:border-slate-800'
              }`}
            >
              {permanentProfile.contactsOnly ? 'Activé' : 'Désactivé'}
            </button>
          </div>
        </div>
      </section>

      {/* Bannière d'appel entrant réel */}
      {incomingInvite && (
        <div
          role="alertdialog"
          aria-label="Appel entrant AFRI CALL"
          data-testid="incoming-call-banner"
          className="bg-[#EBF7F0] dark:bg-[#142920] border border-emerald-700/60 dark:border-emerald-500/60 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#1B4D3E] text-white text-[11px] font-extrabold border border-[#1B4D3E]">
                <PhoneIncoming className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {incomingInvite.mediaType === 'video'
                    ? 'Appel vidéo entrant (WebRTC)'
                    : 'Appel audio entrant (WebRTC)'}
                </span>
              </span>
              <span className="font-mono-num text-[11px] font-bold text-[#065F46] dark:text-[#6EE7B7]">
                {incomingInvite.fromPeerId}
              </span>
            </div>
            <p className="font-display text-lg font-extrabold text-[#111827] dark:text-[#F3F4F6]">
              {incomingInvite.fromName}
            </p>
            <p className="text-xs text-[#374151] dark:text-[#D1D5DB]">
              {incomingInvite.fromCity} · Liaison P2P directe · 0 publicité
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void acceptIncomingCall(incomingInvite.mediaType === 'video')}
              data-testid="accept-incoming-call-btn"
              className="px-4 py-2.5 min-h-[42px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PhoneCall className="w-4 h-4" aria-hidden="true" />
              <span>
                {incomingInvite.mediaType === 'video' ? 'Répondre (Vidéo)' : 'Répondre (Audio)'}
              </span>
            </button>

            {incomingInvite.mediaType === 'video' && (
              <button
                type="button"
                onClick={() => void acceptIncomingCall(false)}
                className="px-3.5 py-2.5 min-h-[42px] bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 text-[#1B4D3E] dark:text-[#F4C430] text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Audio seul</span>
              </button>
            )}

            <button
              type="button"
              onClick={rejectIncomingCall}
              data-testid="reject-incoming-call-btn"
              className="px-4 py-2.5 min-h-[42px] bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" aria-hidden="true" />
              <span>Refuser</span>
            </button>
          </div>
        </div>
      )}

      {/* Interface d'appel WebRTC P2P actif + Indicateur qualité réseau temps réel */}
      {activeCall && activeCallSummary && (
        <div
          role="region"
          aria-label="Appel en cours AFRI CALL"
          data-testid="active-call-panel"
          className="bg-white dark:bg-[#12181B] text-[#111827] dark:text-[#F3F4F6] rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 space-y-4 shadow-xs transition-colors"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-white text-[11px] font-extrabold ${
                    activeCall.phase === 'connected'
                      ? 'bg-[#059669]'
                      : activeCall.phase === 'reconnecting'
                      ? 'bg-[#D97706]'
                      : 'bg-[#d97706]'
                  }`}
                >
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  <span>
                    {activeCall.remotePeerId === 'AFRI-TEST-LOCAL'
                      ? 'Appel Test Local connecté · 0 pub'
                      : activeCall.phase === 'connected'
                      ? 'Appel WebRTC P2P connecté (0 pub)'
                      : activeCall.phase === 'reconnecting'
                      ? 'Reconnexion réseau / ICE...'
                      : activeCall.phase === 'calling'
                      ? 'Appel sortant en sonnerie...'
                      : 'Connexion WebRTC P2P en cours...'}
                  </span>
                </span>
                <span className="font-mono-num text-[11px] text-[#4B5563] dark:text-[#9CA3AF] font-semibold">
                  {activeCall.remotePeerId}
                </span>
              </div>
              <h3 className="font-display text-xl font-extrabold text-[#1B4D3E] dark:text-[#F4C430]">{activeCall.remoteName}</h3>
              <p className="text-xs text-[#374151] dark:text-[#D1D5DB]">
                {activeCall.mode} · {activeCallSummary.bandwidthLabel}
              </p>
              <p className="text-[11px] text-[#B45309] dark:text-[#F4C430]">
                {activeCall.statusDetail} · ICE: {activeCall.iceState}
              </p>
            </div>

            <div className="flex flex-col sm:items-end gap-1.5 min-w-0 w-full sm:w-auto sm:shrink-0">
              <div className="text-left sm:text-right">
                <p className="text-[11px] uppercase tracking-wider text-[#4B5563] dark:text-[#9CA3AF] font-semibold">
                  Durée réelle d’appel
                </p>
                <p
                  data-testid="active-call-timer"
                  className="font-mono-num text-2xl font-extrabold text-[#B45309] dark:text-[#F4C430]"
                >
                  {activeCall.phase === 'connected'
                    ? formatTimerClock(activeCall.elapsedSeconds)
                    : '00:00'}
                </p>
                <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">Démarré à {activeCall.startedAtLabel}</p>
              </div>

              {/* Carte de qualité du signal WebRTC */}
              <div
                data-testid="active-call-network-quality"
                className="flex items-center justify-between gap-2 px-3 py-2.5 w-full rounded-xl border border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0A0F12] box-border"
              >
                {/* Icône de barres de signal (ne rétrécit jamais) */}
                <div className="flex items-end gap-1 shrink-0" aria-hidden="true">
                  {[1, 2, 3, 4].map((bar) => (
                    <span
                      key={bar}
                      className={`w-1 rounded-full ${
                        bar === 1
                          ? 'h-2'
                          : bar === 2
                          ? 'h-3'
                          : bar === 3
                          ? 'h-4'
                          : 'h-5'
                      } ${
                        bar <= networkQuality.bars
                          ? networkQuality.tier === 'excellent' || networkQuality.tier === 'good'
                            ? 'bg-emerald-600'
                            : networkQuality.tier === 'fair'
                            ? 'bg-amber-500'
                            : 'bg-red-600'
                          : 'bg-gray-300 dark:bg-gray-700'
                      }`}
                    />
                  ))}
                </div>

                {/* État du réseau (s'adapte proprement à l'espace disponible) */}
                <div className="flex-1 min-w-0">
                  <p className="text-xs leading-tight font-semibold text-[#111827] dark:text-[#F3F4F6] break-words">
                    {activeCall.phase === 'reconnecting'
                      ? 'Réseau instable (reconnexion)'
                      : networkQuality.label}
                  </p>
                  <p className="text-xs leading-tight text-[#4B5563] dark:text-[#9CA3AF] mt-0.5 truncate">
                    {activeCall.mediaType === 'video'
                      ? 'Vidéo + Opus'
                      : networkQuality.codecLabel}
                  </p>
                </div>

                {/* Latence en ms (reste toujours sur une seule ligne) */}
                {activeCall.phase !== 'reconnecting' && networkQuality.rttMs !== null && (
                  <span className="shrink-0 whitespace-nowrap font-mono-num text-xs font-medium text-[#374151] dark:text-[#D1D5DB] bg-white dark:bg-[#182126] px-2 py-1 rounded-md border border-slate-200/80 dark:border-slate-800">
                    {networkQuality.rttMs} ms
                  </span>
                )}
              </div>
            </div>
          </div>

          {activeCall.mediaType === 'video' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#0F172A] rounded-xl p-3">
              <div className="sm:col-span-2 relative rounded-lg overflow-hidden bg-[#1E293B] aspect-video flex items-center justify-center">
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/60 text-white text-[10px] font-semibold">
                  {activeCall.remoteName}
                </span>
              </div>
              <div className="relative rounded-lg overflow-hidden bg-[#1E293B] aspect-video sm:aspect-auto flex items-center justify-center">
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/60 text-white text-[10px] font-semibold">
                  Vous ({activeCall.cameraEnabled ? 'Caméra ON' : 'Caméra OFF'})
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800">
            <button
              type="button"
              onClick={toggleActiveMic}
              aria-pressed={activeCall.muted}
              className={`px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
                activeCall.muted
                  ? 'bg-[#FEF2F2] dark:bg-[#2C1414] text-[#B91C1C] dark:text-[#FCA5A5] border-[#FECACA] dark:border-[#7F1D1D]'
                  : 'bg-[#F8FAFC] dark:bg-[#182126] text-[#111827] dark:text-[#F3F4F6] border-slate-200/80 dark:border-slate-800 hover:bg-[#F1F5F9] dark:hover:bg-[#1F2A30]'
              }`}
            >
              {activeCall.muted ? (
                <>
                  <MicOff className="w-4 h-4" aria-hidden="true" />
                  <span>Micro coupé</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" aria-hidden="true" />
                  <span>Couper le micro</span>
                </>
              )}
            </button>

            {activeCall.mediaType === 'video' && (
              <button
                type="button"
                onClick={toggleActiveCamera}
                aria-pressed={!activeCall.cameraEnabled}
                className="px-4 py-2.5 min-h-[42px] rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer border bg-[#F8FAFC] dark:bg-[#182126] text-[#111827] dark:text-[#F3F4F6] border-slate-200/80 dark:border-slate-800 hover:bg-[#F1F5F9] dark:hover:bg-[#1F2A30] transition-colors"
              >
                {activeCall.cameraEnabled ? (
                  <>
                    <Camera className="w-4 h-4" aria-hidden="true" />
                    <span>Couper caméra</span>
                  </>
                ) : (
                  <>
                    <CameraOff className="w-4 h-4" aria-hidden="true" />
                    <span>Activer caméra</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={hangupActiveCall}
              data-testid="hangup-call-btn"
              className="px-5 py-2.5 min-h-[42px] bg-[#B91C1C] hover:bg-[#991B1B] text-white border border-[#B91C1C] font-bold text-xs sm:text-sm rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <PhoneOff className="w-4 h-4" aria-hidden="true" />
              <span>
                {activeCall.remotePeerId === 'AFRI-TEST-LOCAL'
                  ? 'Terminer le test'
                  : activeCall.wasConnected
                  ? 'Raccrocher'
                  : 'Annuler / Raccrocher'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Message d'état / erreur honnête */}
      {callNotice && (
        <div
          ref={callNoticeRef}
          role="status"
          data-testid="call-notice-banner"
          className="bg-[#FFFBEB] dark:bg-[#2B210B] border border-amber-300/80 dark:border-amber-700/60 text-[#92400E] dark:text-[#F4C430] rounded-xl px-4 py-3 text-xs font-medium flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{callNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setCallNotice(null)}
            className="underline font-bold text-xs cursor-pointer shrink-0"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Barre de navigation à 3 onglets AFRI CALL */}
      <nav
        role="tablist"
        aria-label="Onglets 03 AFRI CALL"
        className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-[#F8FAFC] dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'contacts'}
          data-testid="afri-call-tab-contacts"
          onClick={() => setActiveTab('contacts')}
          className={`px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
            activeTab === 'contacts'
              ? 'bg-[#1B4D3E] text-white border border-[#1B4D3E] shadow-xs'
              : 'bg-white dark:bg-[#12181B] text-[#111827] dark:text-[#F3F4F6] hover:bg-[#EBF7F0] dark:hover:bg-[#142920]'
          }`}
        >
          <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Contacts &amp; Appel Direct</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          data-testid="afri-call-tab-history"
          onClick={() => setActiveTab('history')}
          className={`px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
            activeTab === 'history'
              ? 'bg-[#1B4D3E] text-white border border-[#1B4D3E] shadow-xs'
              : 'bg-white dark:bg-[#12181B] text-[#111827] dark:text-[#F3F4F6] hover:bg-[#EBF7F0] dark:hover:bg-[#142920]'
          }`}
        >
          <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Historique ({callHistory.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'keypad'}
          data-testid="afri-call-tab-keypad"
          onClick={() => setActiveTab('keypad')}
          className={`px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
            activeTab === 'keypad'
              ? 'bg-[#1B4D3E] text-white border border-[#1B4D3E] shadow-xs'
              : 'bg-white dark:bg-[#12181B] text-[#111827] dark:text-[#F3F4F6] hover:bg-[#EBF7F0] dark:hover:bg-[#142920]'
          }`}
        >
          <Grid className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Clavier Téléphone</span>
        </button>
      </nav>

      {/* ONGLET 1 : Contacts & Appel Direct */}
      {activeTab === 'contacts' && (
        <div className="space-y-5">
          {/* Panneau Signalisation WebSocket & Appel rapide par ID */}
          <div
            data-testid="webrtc-signaling-panel"
            className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-xs transition-colors"
          >
            <div className="space-y-1">
              <h3 className="font-display text-base font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                Appels WebRTC P2P en direct
              </h3>
              <p className="text-xs text-[#374151] dark:text-[#D1D5DB]">
                Saisissez un identifiant AFRI-XXXXXX ci-dessous ou appelez en 1 clic depuis votre répertoire.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-6 space-y-1">
                <label
                  htmlFor="dial-afri-call-id"
                  className="block text-[11px] font-bold text-[#111827] dark:text-[#F3F4F6]"
                >
                  Appeler par ID AFRI CALL
                </label>
                <input
                  id="dial-afri-call-id"
                  data-testid="dial-peer-input"
                  type="text"
                  autoComplete="off"
                  value={dialPeerInput}
                  onChange={(e) => {
                    setDialPeerInput(normalizeAfriCallIdInput(e.target.value));
                    if (dialFeedback) setDialFeedback(null);
                  }}
                  placeholder="Ex. AFRI-7K2M9P"
                  className="w-full px-3 py-2 min-h-[42px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs font-mono uppercase text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF]"
                />
              </div>

              <div className="md:col-span-6 flex flex-wrap sm:flex-nowrap gap-2">
                <button
                  type="button"
                  disabled={Boolean(activeCall)}
                  onClick={() => handleDialClick('Audio (Mode Éco-Data)')}
                  data-testid="dial-audio-btn"
                  className="flex-1 px-3.5 py-2 min-h-[42px] bg-[#1B4D3E] hover:bg-[#14532d] disabled:opacity-40 text-white border border-[#1B4D3E] text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Appel Audio (Éco-Data)</span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(activeCall)}
                  onClick={() => handleDialClick('Vidéo')}
                  data-testid="dial-video-btn"
                  className="flex-1 px-3.5 py-2 min-h-[42px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] disabled:opacity-40 text-[#B45309] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                >
                  <Video className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Appel Vidéo</span>
                </button>
              </div>
            </div>

            {dialFeedback && (
              <div
                role="alert"
                data-testid="dial-inline-feedback"
                className="bg-[#FEF2F2] dark:bg-[#2C1414] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-[#DC2626] dark:text-[#FCA5A5]" aria-hidden="true" />
                  <span>{dialFeedback}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDialFeedback(null)}
                  className="text-[11px] underline font-bold cursor-pointer shrink-0"
                >
                  Fermer
                </button>
              </div>
            )}

            {/* Mode Test Local : Micro et Caméra sans correspondant */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0A0F12] rounded-xl p-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6]">
                  Mode Test Local (Micro &amp; Caméra)
                </p>
                <p className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                  Vérifiez votre micro, votre caméra et l’écran d’appel même avec 0 correspondant en ligne.
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(activeCall)}
                onClick={() => void startLocalEchoTestCall('Vidéo')}
                data-testid="local-echo-test-btn"
                className="px-3.5 py-2 min-h-[38px] bg-[#EBF7F0] dark:bg-[#142920] hover:bg-[#D1FAE5] dark:hover:bg-[#1B4D3E]/50 disabled:opacity-40 text-[#1B4D3E] dark:text-[#F4C430] border border-emerald-700/30 dark:border-emerald-500/40 text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-2xs transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                <span>Tester mon micro et ma caméra (Appel test)</span>
              </button>
            </div>

            {wsState !== 'connected' && (
              <div
                role="status"
                data-testid="ws-unavailable-notice"
                className="bg-[#FEF2F2] dark:bg-[#2C1414] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] rounded-xl px-3.5 py-2.5 text-xs font-medium flex flex-wrap items-center justify-between gap-2"
              >
                <span>
                  {wsState === 'connecting' || wsState === 'reconnecting'
                    ? 'Connexion au serveur de signalisation en cours — les appels en direct seront disponibles dès la connexion.'
                    : 'Signalisation WebSocket indisponible — les appels WebRTC en direct sont temporairement impossibles.'}
                </span>
                <button
                  type="button"
                  onClick={connectSignaling}
                  data-testid="ws-retry-connect-btn"
                  className="px-2.5 py-1 bg-white dark:bg-[#182126] border border-[#FCA5A5] dark:border-[#7F1D1D] rounded-lg text-[11px] font-bold text-[#991B1B] dark:text-[#FCA5A5] hover:bg-[#FEE2E2] dark:hover:bg-[#3B1818] cursor-pointer"
                >
                  Reconnecter
                </button>
              </div>
            )}

            {/* Correspondants actuellement connectés en ligne */}
            <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6]">
                  Correspondants en ligne sur le serveur ({otherOnlinePeers.length})
                </p>
                {wsState !== 'connected' && (
                  <button
                    type="button"
                    onClick={connectSignaling}
                    className="text-xs font-bold text-[#1B4D3E] dark:text-[#F4C430] underline cursor-pointer"
                  >
                    Reconnecter
                  </button>
                )}
              </div>

              {otherOnlinePeers.length === 0 ? (
                <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl px-3 py-2.5">
                  Aucun autre appareil connecté pour l’instant. Ouvrez AFRI CALL sur un second téléphone ou un second onglet pour tester un véritable appel audio ou vidéo.
                </p>
              ) : (
                <div data-testid="online-peers-list" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {otherOnlinePeers.map((peer) => (
                    <div
                      key={peer.peerId}
                      data-testid={`online-peer-${peer.peerId}`}
                      className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0" aria-hidden="true" />
                          <p className="font-display font-bold text-xs text-[#111827] dark:text-[#F3F4F6] truncate">
                            {peer.displayName}
                          </p>
                          {peer.busy && (
                            <span className="px-1.5 py-0.5 rounded bg-[#FFFBEB] dark:bg-[#2B210B] text-[#92400E] dark:text-[#F4C430] text-[10px] font-bold">
                              Occupé
                            </span>
                          )}
                        </div>
                        <p className="font-mono-num text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                          <span className="font-mono font-semibold">{peer.peerId}</span> · {peer.city}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={peer.busy || Boolean(activeCall)}
                          onClick={() => {
                            setDialPeerInput(peer.peerId);
                            setDialFeedback(null);
                            void startWebRtcPeerCall(
                              peer.peerId,
                              peer.displayName,
                              peer.city,
                              'Audio (Mode Éco-Data)'
                            );
                          }}
                          aria-label={`Appeler ${peer.displayName} en audio`}
                          className="px-2.5 py-1.5 min-h-[34px] bg-[#1B4D3E] hover:bg-[#14532d] disabled:opacity-40 text-white border border-[#1B4D3E] text-[11px] font-bold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Phone className="w-3 h-3" aria-hidden="true" />
                          <span>Audio</span>
                        </button>

                        <button
                          type="button"
                          disabled={peer.busy || Boolean(activeCall)}
                          onClick={() => {
                            setDialPeerInput(peer.peerId);
                            setDialFeedback(null);
                            void startWebRtcPeerCall(
                              peer.peerId,
                              peer.displayName,
                              peer.city,
                              'Vidéo'
                            );
                          }}
                          aria-label={`Appeler ${peer.displayName} en vidéo`}
                          className="px-2.5 py-1.5 min-h-[34px] bg-white dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] disabled:opacity-40 text-[#B45309] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 text-[11px] font-bold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Video className="w-3 h-3" aria-hidden="true" />
                          <span>Vidéo</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Répertoire rapide (gauche) + Notes vocales & Chat (droite) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-3.5">
              <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#1B4D3E] dark:text-[#F4C430]">
                      Répertoire de contacts AFRI CALL
                    </h3>
                    <p className="text-xs text-[#374151] dark:text-[#D1D5DB]">
                      Appelez en 1 seul clic via l&apos;ID AFRI CALL sans retaper le code.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="open-add-contact-btn"
                    onClick={() => setShowAddContact((v) => !v)}
                    className="px-3.5 py-2 min-h-[40px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] font-bold text-xs rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                  >
                    {showAddContact ? (
                      <>
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Fermer</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>+ Ajouter un contact</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[#4B5563] dark:text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher un nom, ID AFRI-XXXXXX ou ville..."
                    aria-label="Rechercher dans le répertoire AFRI CALL"
                    className="w-full pl-9 pr-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF]"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {CONTACT_FILTERS.map((grp) => (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setGroupFilter(grp)}
                      className={`px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                        groupFilter === grp
                          ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                          : 'bg-[#F8FAFC] dark:bg-[#182126] text-[#111827] dark:text-[#F3F4F6] border-slate-200/80 dark:border-slate-800 hover:bg-[#EBF7F0] dark:hover:bg-[#142920]'
                      }`}
                    >
                      {grp === 'Contact utilisateur' ? 'Mes contacts' : grp}
                    </button>
                  ))}
                </div>
              </div>

              {contactFeedback && (
                <div
                  role="status"
                  className="bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1B4D3E] text-[#111827] dark:text-[#F3F4F6] rounded-xl px-4 py-2 text-xs font-semibold flex items-center justify-between gap-2"
                >
                  <span>{contactFeedback}</span>
                  <button
                    type="button"
                    onClick={() => setContactFeedback(null)}
                    className="underline text-xs cursor-pointer"
                  >
                    OK
                  </button>
                </div>
              )}

              {/* Ajout de contact par ID AFRI CALL (zéro <form>) */}
              {showAddContact && (
                <div
                  data-testid="add-contact-panel"
                  className="bg-[#F8FAFC] dark:bg-[#182126] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-3"
                >
                  <h4 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-1.5">
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Nouveau contact par ID AFRI CALL</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      autoComplete="off"
                      data-lpignore="true"
                      data-form-type="other"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Nom complet *"
                      className="px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF]"
                    />
                    <input
                      type="text"
                      data-testid="new-contact-afri-id-input"
                      autoComplete="off"
                      data-lpignore="true"
                      data-form-type="other"
                      value={newAfriCallId}
                      onChange={(e) => setNewAfriCallId(normalizeAfriCallIdInput(e.target.value))}
                      placeholder="ID AFRI CALL (ex. AFRI-7K2M9P)"
                      className="px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs font-mono uppercase text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF]"
                    />
                    <input
                      type="text"
                      autoComplete="off"
                      data-lpignore="true"
                      data-form-type="other"
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value)}
                      placeholder="Rôle / Activité (ex. Fournisseur)"
                      className="px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF]"
                    />
                    <input
                      type="text"
                      autoComplete="off"
                      data-lpignore="true"
                      data-form-type="other"
                      value={newCity}
                      onChange={(e) => setNewCity(e.target.value)}
                      placeholder="Ville / Arrondissement"
                      className="px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF]"
                    />
                    <input
                      type="text"
                      autoComplete="off"
                      data-lpignore="true"
                      data-form-type="other"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="Téléphone (+242... optionnel)"
                      className="sm:col-span-2 px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddContact}
                    data-testid="save-contact-btn"
                    className="px-4 py-2 min-h-[40px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-bold rounded-lg cursor-pointer transition-colors"
                  >
                    Enregistrer le contact
                  </button>
                </div>
              )}

              {/* Liste des contacts */}
              <div className="space-y-2.5">
                {visibleContacts.length === 0 ? (
                  <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-xl p-5 text-center text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                    Aucun contact ne correspond à ce filtre.
                  </div>
                ) : (
                  visibleContacts.map((contact) => {
                    const groupLabel: CallContactGroup = contact.isUserAdded
                      ? 'Contact utilisateur'
                      : contact.group || 'Équipe pilote';
                    const contactAfriId = normalizeContactAfriId(
                      contact.afriCallId || contact.phone
                    );
                    const isPeerOnline = otherOnlinePeers.some(
                      (p) =>
                        (contactAfriId && p.peerId === contactAfriId) ||
                        p.displayName.toLowerCase() === contact.name.toLowerCase()
                    );
                    return (
                      <div
                        key={contact.id}
                        data-testid={`directory-contact-${contact.id}`}
                        className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 flex flex-col gap-3 transition-colors"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span
                                data-testid={`contact-status-dot-${contact.id}`}
                                title={isPeerOnline ? 'En ligne' : 'Hors ligne'}
                                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                  isPeerOnline ? 'bg-emerald-500' : 'bg-gray-400'
                                }`}
                                aria-hidden="true"
                              />
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                  contact.isUserAdded
                                    ? 'bg-[#F8FAFC] dark:bg-[#182126] text-[#065F46] dark:text-[#6EE7B7] border-slate-200/80 dark:border-slate-800'
                                    : groupLabel === 'Support AFRINEXIA'
                                    ? 'bg-[#FFFBEB] dark:bg-[#2B210B] text-[#B45309] dark:text-[#F4C430] border-amber-300/80 dark:border-amber-700/60'
                                    : 'bg-[#F8FAFC] dark:bg-[#182126] text-[#4B5563] dark:text-[#9CA3AF] border-slate-200/80 dark:border-slate-800'
                                }`}
                              >
                                {contact.isUserAdded ? 'Ajouté par utilisateur' : groupLabel}
                              </span>
                              {contactAfriId && (
                                <span className="px-2 py-0.5 rounded-md text-xs font-mono font-semibold leading-none bg-[#EBF7F0] dark:bg-[#142920] text-[#1B4D3E] dark:text-[#F4C430] border border-[#A7DFC0] dark:border-[#1B4D3E]">
                                  {contactAfriId}
                                </span>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                  isPeerOnline
                                    ? 'bg-[#EBF7F0] dark:bg-[#142920] text-[#03543F] dark:text-[#6EE7B7] border-[#84E1BC] dark:border-[#1B4D3E]'
                                    : 'bg-gray-100 dark:bg-[#182126] text-gray-600 dark:text-[#9CA3AF] border-slate-200/80 dark:border-slate-800'
                                }`}
                              >
                                {isPeerOnline ? 'En ligne WebRTC' : 'Hors ligne'}
                              </span>
                              {contact.blocked && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#FEF2F2] dark:bg-[#2C1414] text-[#B91C1C] dark:text-[#FCA5A5] border border-[#FECACA] dark:border-[#7F1D1D]">
                                  Bloqué
                                </span>
                              )}
                            </div>
                            {(() => {
                              const matchDbUser = dbRegisteredUsers.find(
                                (u) => (contactAfriId && u.afriCallId === contactAfriId) || u.id === contact.id
                              );
                              const effectiveContactName =
                                contact.name && contact.name.trim().toLowerCase() !== 'visiteur afrinexia'
                                  ? contact.name
                                  : matchDbUser?.name && matchDbUser.name.trim().toLowerCase() !== 'visiteur afrinexia'
                                  ? matchDbUser.name
                                  : contactAfriId || contact.name;
                              return (
                                <p className="font-display font-bold text-sm text-[#111827] dark:text-[#F3F4F6]">
                                  {effectiveContactName}
                                </p>
                              );
                            })()}
                            <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                              {contact.role} · {contact.city}
                              {contact.phone ? ` · ${contact.phone}` : ''}
                            </p>
                            <p className="text-[11px] text-[#374151] dark:text-[#D1D5DB] mt-1">{contact.qualityHint}</p>
                          </div>

                          {contact.isUserAdded && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomContact(contact.id)}
                              aria-label={`Supprimer le contact ${contact.name}`}
                              className="p-1.5 text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#B91C1C] dark:hover:text-[#FCA5A5] rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                          <button
                            type="button"
                            disabled={contact.blocked}
                            onClick={() =>
                              handleDirectoryContactCall(contact, 'Audio (Mode Éco-Data)')
                            }
                            aria-label={`Appel Audio (Mode Éco-Data) avec ${contact.name}`}
                            className="px-3.5 py-2 min-h-[38px] bg-[#1B4D3E] hover:bg-[#14532d] disabled:opacity-40 text-white border border-[#1B4D3E] text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Appel Audio (Mode Éco-Data)</span>
                          </button>

                          <button
                            type="button"
                            disabled={contact.blocked}
                            onClick={() => handleDirectoryContactCall(contact, 'Vidéo')}
                            aria-label={`Appel Vidéo avec ${contact.name}`}
                            className="px-3 py-2 min-h-[38px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] disabled:opacity-40 text-[#B45309] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 text-xs font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Video className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Appel Vidéo</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleBlock(contact.id)}
                            className="px-2.5 py-2 min-h-[38px] text-xs font-medium text-[#4B5563] dark:text-[#D1D5DB] hover:text-[#111827] dark:hover:text-white border border-slate-200/80 dark:border-slate-800 rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{contact.blocked ? 'Débloquer' : 'Bloquer'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onReport(
                                'AFRI CALL',
                                `Contact : ${contact.name}`,
                                'Signalement appel / abus'
                              );
                              setDirectoryFeedback({
                                contactId: contact.id,
                                message: `Signalement pour « ${contact.name} » enregistré dans AFRI MANAGEMENT.`,
                              });
                            }}
                            className="px-2.5 py-2 min-h-[38px] text-xs font-medium text-[#B45309] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 rounded-lg inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Signaler</span>
                          </button>
                        </div>

                        {directoryFeedback?.contactId === contact.id && (
                          <p
                            role="status"
                            data-testid={`contact-inline-feedback-${contact.id}`}
                            className="text-[11px] font-semibold text-[#92400E] dark:text-[#F4C430] bg-[#FFFBEB] dark:bg-[#2B210B] border border-amber-300/80 dark:border-amber-700/60 rounded-lg px-2.5 py-1.5"
                          >
                            {directoryFeedback.message}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Colonne droite : Notes vocales rapides + Messagerie instantanée */}
            <div className="lg:col-span-5 space-y-5">
              <div
                data-testid="voice-notes-panel"
                className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430] inline-flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                    <span>Notes vocales rapides</span>
                  </h3>
                  <span className="text-[11px] font-semibold text-[#1B4D3E] dark:text-[#F4C430]">
                    Max 60 s · Synchronisé · Serveur AFRI CALL
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="vn-recipient-search" className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                        Rechercher un destinataire (nom ou ID)
                      </label>
                      {unblockedContacts.length > 0 && (
                        <span className="text-[11px] font-semibold text-[#1B4D3E] dark:text-[#F4C430]">
                          {filteredVoiceRecipients.length} / {unblockedContacts.length}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <Search
                        className="w-3.5 h-3.5 text-[#4B5563] dark:text-[#9CA3AF] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="vn-recipient-search"
                        data-testid="vn-recipient-search"
                        type="text"
                        autoComplete="off"
                        value={voiceRecipientSearch}
                        disabled={unblockedContacts.length === 0}
                        onChange={(e) => setVoiceRecipientSearch(e.target.value)}
                        placeholder="Filtrer par nom ou AFRI-XXXXXX..."
                        className="w-full pl-8 pr-16 py-2 min-h-[38px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF] disabled:opacity-60"
                      />
                      {voiceRecipientSearch && (
                        <button
                          type="button"
                          onClick={() => setVoiceRecipientSearch('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#1B4D3E] dark:text-[#F4C430] hover:underline px-1 cursor-pointer"
                        >
                          Effacer
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="vn-recipient" className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6]">
                      Destinataire
                    </label>
                    <select
                      id="vn-recipient"
                      data-testid="vn-recipient-select"
                      disabled={filteredVoiceRecipients.length === 0}
                      value={
                        filteredVoiceRecipients.some((c) => c.id === voiceRecipientId)
                          ? voiceRecipientId
                          : filteredVoiceRecipients[0]?.id || ''
                      }
                      onChange={(e) => setVoiceRecipientId(e.target.value)}
                      className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs font-semibold text-[#111827] dark:text-[#F3F4F6] disabled:opacity-60"
                    >
                      {unblockedContacts.length === 0 ? (
                        <option value="">Aucun destinataire disponible</option>
                      ) : filteredVoiceRecipients.length === 0 ? (
                        <option value="">Aucun résultat pour « {voiceRecipientSearch} »</option>
                      ) : (
                        filteredVoiceRecipients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                            {c.afriCallId ? ` · ${c.afriCallId}` : ''} (
                            {c.isUserAdded ? 'Mon contact' : c.group || 'Pilote'})
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  {unblockedContacts.length === 0 && (
                    <p
                      role="status"
                      data-testid="no-voice-recipient-notice"
                      className="text-[11px] font-semibold text-[#B45309] dark:text-[#F4C430] bg-[#FFFBEB] dark:bg-[#2B210B] border border-amber-300/80 dark:border-amber-700/60 rounded-lg px-2.5 py-2"
                    >
                      Aucun destinataire disponible pour une note vocale (tous les contacts sont bloqués). Débloquez un contact ou ajoutez-en un nouveau.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!isRecordingNote ? (
                    <button
                      type="button"
                      onClick={() => void startVoiceNoteRecording()}
                      className="px-3.5 py-2 min-h-[40px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Mic className="w-4 h-4" aria-hidden="true" />
                      <span>Enregistrer une note vocale</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopVoiceNoteRecording}
                      className="px-3.5 py-2 min-h-[40px] bg-[#C53030] text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Arrêter ({formatTimerClock(recordingSeconds)})</span>
                    </button>
                  )}
                </div>

                {pendingAudioUrl && (
                  <div className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-2.5 space-y-1.5">
                    <p className="text-[11px] font-bold text-[#111827] dark:text-[#F3F4F6]">
                      Aperçu audio prêt ({formatCallDuration(pendingDurationSec)}) :
                    </p>
                    <audio controls src={pendingAudioUrl} className="w-full h-9" />
                  </div>
                )}

                <input
                  type="text"
                  autoComplete="off"
                  data-lpignore="true"
                  data-form-type="other"
                  value={voiceCaption}
                  onChange={(e) => setVoiceCaption(e.target.value)}
                  placeholder="Objet ou court message..."
                  aria-label="Objet de la note vocale"
                  className="w-full px-3 py-2 min-h-[38px] bg-white dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-lg text-xs text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF]"
                />

                <button
                  type="button"
                  onClick={() => void handleSendVoiceNote()}
                  data-testid="send-voice-note-btn"
                  className="w-full px-4 py-2.5 min-h-[40px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Envoyer la note vocale</span>
                </button>

                {voiceStatusMsg && (
                  <p
                    role="status"
                    data-testid="voice-status-msg"
                    className="text-[11px] font-medium text-[#111827] dark:text-[#F3F4F6] leading-relaxed"
                  >
                    {voiceStatusMsg}
                  </p>
                )}

                {voiceNotes.length > 0 && (
                  <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
                    <p className="text-[11px] font-bold text-[#4B5563] dark:text-[#9CA3AF] uppercase tracking-wider">
                      Notes vocales sauvegardées ({voiceNotes.length})
                    </p>
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1.5">
                      {voiceNotes.map((vn) => {
                        const isReceived = vn.direction === 'received';
                        const peerLabel = isReceived
                          ? `De : ${vn.senderName || vn.senderId || 'Correspondant'}`
                          : `À : ${vn.recipientName}`;
                        return (
                          <div
                            key={vn.id}
                            data-testid={`voice-note-card-${vn.id}`}
                            className={`border rounded-xl p-2.5 space-y-1.5 text-xs ${
                              isReceived
                                ? 'bg-[#EBF7F0] dark:bg-[#142920] border-emerald-700/40 dark:border-emerald-500/40'
                                : 'bg-[#F8FAFC] dark:bg-[#0A0F12] border-slate-200/80 dark:border-slate-800'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                    isReceived
                                      ? 'bg-[#1B4D3E] text-white'
                                      : 'bg-white dark:bg-[#182126] text-[#1B4D3E] dark:text-[#F4C430] border border-[#1B4D3E]/30 dark:border-[#1B4D3E]'
                                  }`}
                                >
                                  {isReceived ? 'Reçue' : 'Envoyée'}
                                </span>
                                <span className="font-bold text-[#111827] dark:text-[#F3F4F6] truncate">
                                  {peerLabel}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                                <span className="inline-flex items-center gap-1 text-xs font-mono-num text-[#4B5563] dark:text-[#9CA3AF] whitespace-nowrap">
                                  <Mic className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430] shrink-0" aria-hidden="true" />
                                  <span>{vn.durationLabel}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteVoiceNote(vn.id)}
                                  aria-label={`Supprimer la note ${peerLabel}`}
                                  className="p-1 text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#B91C1C] dark:hover:text-[#FCA5A5] cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            {vn.caption && <p className="text-[#111827] dark:text-[#F3F4F6]">{vn.caption}</p>}
                            {vn.audioDataUrl && (
                              <audio controls src={vn.audioDataUrl} className="w-full h-8" />
                            )}
                            <p className="text-[10px] text-[#4B5563] dark:text-[#9CA3AF]">{vn.createdAtLabel}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <AfriCallChatPanel
                myPeerId={myPeerId || displayedId}
                myName={callerDisplayName}
                onlinePeers={onlinePeers}
                contacts={mergedContacts}
                wsRef={wsRef}
                isAdminAuthenticated={isAdminAuthenticated}
              />
            </div>
          </div>
        </div>
      )}

      {/* ONGLET 2 : Historique */}
      {activeTab === 'history' && (
        <AfriCallHistoryTab
          callHistory={callHistory}
          confirmClearHistory={confirmClearHistory}
          onRequestClearHistory={setConfirmClearHistory}
          onConfirmClearHistory={handleClearHistory}
          onCallbackPeer={handleCallbackFromHistory}
        />
      )}

      {/* ONGLET 3 : Clavier Téléphone (+242) */}
      {activeTab === 'keypad' && (
        <AfriCallKeypadTab
          contacts={mergedContacts}
          myPeerId={myPeerId || displayedId}
          onStartCallByPhone={(afriCallId, displayName, mode) =>
            handleCallbackFromHistory(afriCallId, displayName, mode)
          }
        />
      )}
    </div>
  );
}
