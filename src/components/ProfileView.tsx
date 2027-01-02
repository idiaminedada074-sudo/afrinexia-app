import { useEffect, useRef, useState, useCallback } from 'react';
import { Zap, CheckCircle2, ArrowRight, Image as ImageIcon, RotateCcw, Lock, Unlock, X, Eye, EyeOff, ShieldCheck, Mail, Copy, Check } from 'lucide-react';
import {
  PUBLIC_USER_CATEGORIES,
  OFFICIAL_MODULES,
  getCategoryCapabilities,
  type ModuleId,
  type UserCategory,
} from '../utils/ecosystem';
import { loadOrCreateAfriCallProfile } from '../utils/callHelpers';
import {
  hasFounderPinConfigured,
  setupFounderPin,
  verifyFounderPin,
  appendAuditLog,
  DEFAULT_ADMIN_SECRET_CODE,
  FOUNDER_KEY_V2,
} from '../utils/managementHelpers';
import {
  generateAdminSessionToken,
  setAdminSessionToken,
  clearAdminSession,
  type AdminSession,
} from '../utils/adminSession';
import { getSafeLocalStorage, resolveEffectiveDisplayName } from '../utils/sessionPrefs';
import { OfficialLogo } from './OfficialLogo';

interface ProfileViewProps {
  userName: string;
  onChangeUserName: (name: string) => void;
  userCategory: UserCategory;
  displayCategory?: UserCategory;
  isAdminVerified?: boolean;
  isAdminAuthenticated?: boolean;
  session?: AdminSession;
  onAdminAuthChange?: (authenticated: boolean) => void;
  onRequestAdminUnlock?: () => void;
  onChangeCategory: (category: UserCategory) => void;
  preferredLang: string;
  onChangePreferredLang: (lang: string) => void;
  ecoMode: boolean;
  onToggleEcoMode: () => void;
  onOpenModule: (id: ModuleId) => void;
  onLogout: () => void;
  customLogo: string | null;
  onUpdateLogo: (logo: string | null) => void;
}

export function ProfileView({
  userName,
  onChangeUserName,
  userCategory,
  displayCategory,
  isAdminVerified,
  isAdminAuthenticated = false,
  session,
  onAdminAuthChange,
  onRequestAdminUnlock,
  onChangeCategory,
  preferredLang,
  onChangePreferredLang,
  ecoMode,
  onToggleEcoMode,
  onOpenModule,
  onLogout,
  customLogo,
  onUpdateLogo,
}: ProfileViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showAdminAuthForm, setShowAdminAuthForm] = useState(false);
  const [adminPinInput, setAdminPinInput] = useState('');
  const [adminPinConfirm, setAdminPinConfirm] = useState('');
  const [showAdminPin, setShowAdminPin] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [supportCopied, setSupportCopied] = useState(false);

  useEffect(() => {
    if (!showPrivacyModal && !showSupportModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowPrivacyModal(false);
        setShowSupportModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPrivacyModal, showSupportModal]);

  const storage = getSafeLocalStorage();
  const isVisitorUser = userName.trim().toLowerCase() === 'visiteur afrinexia';
  const isVerifiedAdmin = Boolean(
    isAdminVerified !== undefined
      ? isAdminVerified && !isVisitorUser
      : session?.isAdminVerified ??
          (isAdminAuthenticated && userCategory === 'Administrateur')
  );
  const activeCategory: UserCategory = isVerifiedAdmin
    ? (displayCategory || userCategory)
    : (userCategory === 'Administrateur' ? 'Particulier' : (displayCategory || userCategory));
  const pinConfigured = hasFounderPinConfigured(storage);
  const capabilities = getCategoryCapabilities(activeCategory);

  const [callProfile] = useState(() => loadOrCreateAfriCallProfile(storage));
  const [firstName, setFirstName] = useState<string>(() => storage?.getItem('aa_user_firstname') || '');
  const [lastName, setLastName] = useState<string>(() => storage?.getItem('aa_user_lastname') || '');
  const [phone, setPhone] = useState<string>(() => storage?.getItem('aa_user_phone') || '');
  const [email, setEmail] = useState<string>(() => storage?.getItem('aa_user_email') || '');
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  const syncUserToPostgres = useCallback(async (fName: string, lName: string, ph: string, em: string) => {
    const effectiveName = resolveEffectiveDisplayName(userName, fName, lName);
    const payload = {
      afriCallId: callProfile.afriCallId,
      firstName: fName,
      lastName: lName,
      displayName: effectiveName,
      phone: ph,
      email: em,
      category: activeCategory,
    };
    try {
      await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      // ignore
    }
  }, [callProfile.afriCallId, userName, activeCategory]);

  useEffect(() => {
    if (storage) {
      storage.setItem('aa_user_firstname', firstName);
      storage.setItem('aa_user_lastname', lastName);
      storage.setItem('aa_user_phone', phone);
      storage.setItem('aa_user_email', email);
    }
    void syncUserToPostgres(firstName, lastName, phone, email);
  }, [firstName, lastName, phone, email, syncUserToPostgres, storage]);

  const handleSaveProfileForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveName = resolveEffectiveDisplayName(userName, firstName, lastName);
    if (effectiveName && effectiveName !== userName && (userName === 'Visiteur AFRINEXIA' || !userName.trim())) {
      onChangeUserName(effectiveName);
    }
    await syncUserToPostgres(firstName, lastName, phone, email);
    setProfileNotice('Profil et identifiant AFRI-XXXXXX enregistrés et synchronisés dans la base PostgreSQL !');
    setTimeout(() => setProfileNotice(null), 4000);
  };

  const handleSubmitAdminAuth = (e?: React.FormEvent | React.MouseEvent | React.KeyboardEvent) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    setAdminAuthError(null);
    const s = getSafeLocalStorage();
    const cleanPin = adminPinInput.trim();
    const cleanConfirm = adminPinConfirm.trim();

    if (!hasFounderPinConfigured(s)) {
      if (!cleanPin) {
        setAdminAuthError('Le code d’accès administrateur ne peut pas être vide.');
        return;
      }
      if (cleanPin !== cleanConfirm) {
        setAdminAuthError('La confirmation du code ne correspond pas.');
        return;
      }
      const res = setupFounderPin(s, cleanPin);
      if (!res.ok) {
        setAdminAuthError(res.error || 'Impossible d’enregistrer le code.');
        return;
      }
      const sessionToken = generateAdminSessionToken();
      setAdminSessionToken(sessionToken, s);
      setShowAdminAuthForm(false);
      setAdminPinInput('');
      setAdminPinConfirm('');
      onAdminAuthChange?.(true);
      return;
    }

    const codeActif = (s ? s.getItem(FOUNDER_KEY_V2) : null)?.trim() || DEFAULT_ADMIN_SECRET_CODE;
    if (cleanPin === codeActif || verifyFounderPin(s, cleanPin)) {
      appendAuditLog(s, {
        actor: 'Administrateur',
        category: 'AUTH',
        action: 'Authentification Administrateur depuis le profil',
        details: 'Code secret vérifié.',
      });
      const sessionToken = generateAdminSessionToken();
      setAdminSessionToken(sessionToken, s);
      try {
        fetch('/api/admin/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: cleanPin, token: sessionToken }),
        }).catch(() => {});
      } catch {
        // ignore
      }
      setShowAdminAuthForm(false);
      setAdminPinInput('');
      onAdminAuthChange?.(true);
    } else {
      appendAuditLog(s, {
        actor: 'Contrôle d’accès',
        category: 'SÉCURITÉ',
        action: 'Tentative code Administrateur incorrect bloquée (Profil)',
        details: 'Accès refusé.',
      });
      setAdminAuthError('Code d’accès Administrateur incorrect.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isVerifiedAdmin) return;
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        // Optimize image size to fit safely in browser localStorage
        const img = new Image();
        img.onload = () => {
          const maxDim = 400;
          let width = img.width;
          let height = img.height;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const optimized = canvas.toDataURL('image/png', 0.9);
            onUpdateLogo(optimized);
          } else {
            onUpdateLogo(dataUrl);
          }
        };
        img.onerror = () => {
          onUpdateLogo(dataUrl);
        };
        img.src = dataUrl;
      }
    };
    reader.readAsDataURL(file);
  };
  const highlighted = OFFICIAL_MODULES.filter((m) =>
    capabilities.highlightedModules.includes(m.id)
  );

  return (
    <div className="space-y-6 w-full max-w-full overflow-x-hidden break-normal hyphens-none p-0.5">
      <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5 shadow-xs transition-colors">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1B4D3E] dark:text-[#F4C430] break-normal hyphens-none">
            Profil &amp; Services Communs
          </h2>
          <p className="text-sm text-[#374151] dark:text-[#D1D5DB] mt-1">
            Vos préférences sont partagées entre les {isVerifiedAdmin ? '12 modules' : '11 modules publics'} et enregistrées localement pour
            rester disponibles même hors-ligne.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="profile-name" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB] mb-1">
              Nom d’affichage
            </label>
            <input
              id="profile-name"
              type="text"
              value={userName}
              onChange={(e) => onChangeUserName(e.target.value)}
              placeholder="Votre nom"
              className="w-full px-3.5 py-2.5 min-h-[42px] bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-sm font-medium text-[#111827] dark:text-[#F3F4F6]"
            />
          </div>

          <div>
            <label htmlFor="profile-category" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB] mb-1">
              Catégorie d’utilisateur
            </label>
            <select
              id="profile-category"
              value={isVerifiedAdmin ? activeCategory : activeCategory === 'Administrateur' ? 'Particulier' : activeCategory}
              onChange={(e) => {
                const val = e.target.value as UserCategory;
                if (val === 'Administrateur') return;
                onChangeCategory(val);
              }}
              className="w-full px-3.5 py-2.5 min-h-[42px] bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-sm font-semibold text-[#111827] dark:text-[#F3F4F6] cursor-pointer"
            >
              {isVerifiedAdmin && !isVisitorUser && (
                <option value="Administrateur">Administrateur</option>
              )}
              {PUBLIC_USER_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="profile-lang" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB] mb-1">
              Langue principale
            </label>
            <select
              id="profile-lang"
              value={preferredLang}
              onChange={(e) => onChangePreferredLang(e.target.value)}
              className="w-full px-3.5 py-2.5 min-h-[42px] bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-sm font-medium text-[#111827] dark:text-[#F3F4F6] cursor-pointer"
            >
              <option value="Français">Français</option>
              <option value="Lingala">Lingala</option>
              <option value="Kituba / Munukutuba">Kituba / Munukutuba</option>
              <option value="English">English</option>
            </select>
          </div>
        </div>

        {/* Formulaire détaillé : Prénom, Nom, Téléphone, E-mail et ID AFRI-XXXXXX synchronisé vers PostgreSQL */}
        <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
          <div>
            <h3 className="font-display text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">
              Informations personnelles &amp; Identifiant AFRI CALL
            </h3>
            <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] mt-0.5">
              Ces informations permettent de vous identifier dans le réseau AFRINEXIA et d'apparaître automatiquement dans le module 03 AFRI CALL.
            </p>
          </div>

          <form onSubmit={handleSaveProfileForm} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label htmlFor="profile-firstname" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Prénom
                </label>
                <input
                  id="profile-firstname"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Votre prénom"
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs font-medium text-[#111827] dark:text-[#F3F4F6]"
                />
              </div>

              <div>
                <label htmlFor="profile-lastname" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Nom
                </label>
                <input
                  id="profile-lastname"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Votre nom"
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs font-medium text-[#111827] dark:text-[#F3F4F6]"
                />
              </div>

              <div>
                <label htmlFor="profile-phone" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Téléphone
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+242 ..."
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs font-medium text-[#111827] dark:text-[#F3F4F6]"
                />
              </div>

              <div>
                <label htmlFor="profile-email" className="block text-xs font-medium text-[#374151] dark:text-[#D1D5DB] mb-1">
                  E-mail
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="votre@email.com"
                  className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-xs font-medium text-[#111827] dark:text-[#F3F4F6]"
                />
              </div>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-3 bg-[#F8FAFC] dark:bg-[#0A0F12] p-3 sm:p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 w-full min-w-0">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="text-xs font-bold text-[#1B4D3E] dark:text-[#F4C430]">Identifiant AFRI CALL :</span>
                <span className="px-2.5 py-1 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-lg text-xs font-mono font-bold text-[#111827] dark:text-[#F3F4F6] shrink-0">
                  {callProfile.afriCallId}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full lg:w-auto min-w-0">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(callProfile.afriCallId);
                      setProfileNotice('Identifiant AFRI CALL copié dans le presse-papier !');
                      setTimeout(() => setProfileNotice(null), 3000);
                    } catch {
                      // ignore
                    }
                  }}
                  className="w-full px-3.5 py-2.5 min-h-[42px] bg-white dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#1B4D3E] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 text-center cursor-pointer transition-colors"
                >
                  <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Copier mon ID</span>
                </button>
                <button
                  type="submit"
                  className="w-full px-4 py-2.5 min-h-[42px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 text-center cursor-pointer shadow-xs transition-colors"
                >
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Enregistrer le profil</span>
                </button>
              </div>
            </div>
            {profileNotice && (
              <p role="status" className="text-xs font-semibold text-[#1B4D3E] dark:text-[#6EE7B7] bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1F4A37] rounded-lg px-3 py-2">
                {profileNotice}
              </p>
            )}
          </form>
        </div>

        <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">Mode Eco-Data (Connexion faible)</p>
            <p className="text-xs text-[#374151] dark:text-[#D1D5DB] mt-0.5">
              Allège l’interface, masque les images décoratives et demande à AFRI IA des
              réponses brèves.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleEcoMode}
            aria-pressed={ecoMode}
            className={`w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 border cursor-pointer shrink-0 transition-colors ${
              ecoMode
                ? 'bg-[#1B4D3E] text-white border-[#1B4D3E]'
                : 'bg-[#F8FAFC] dark:bg-[#182126] text-[#1B4D3E] dark:text-[#F3F4F6] border-slate-200/80 dark:border-slate-800 hover:bg-[#EBF7F0] dark:hover:bg-[#142920]'
            }`}
          >
            <Zap className="w-4 h-4" aria-hidden="true" />
            <span>Mode Eco-Data : {ecoMode ? 'Activé' : 'Désactivé'}</span>
          </button>
        </div>

        {/* Section Logo Officiel — strictement réservée à l'Administrateur authentifié */}
        {isVerifiedAdmin && (
          <div
            data-testid="admin-official-logo-section"
            className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-[#1B4D3E] dark:text-[#F4C430]">Logo officiel d'AFRINEXIA</p>
                <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] mt-0.5">
                  Réservé à l’Administrateur : importez un logo personnalisé ou conservez le médaillon officiel actif par défaut pour tous les visiteurs.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                  id="gallery-logo-input"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2.5 min-h-[42px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-semibold rounded-xl inline-flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
                >
                  <ImageIcon className="w-4 h-4" aria-hidden="true" />
                  <span>Choisir le logo officiel depuis la galerie</span>
                </button>
                {customLogo && (
                  <button
                    type="button"
                    onClick={() => onUpdateLogo(null)}
                    className="px-3 py-2.5 min-h-[42px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#F1F5F9] dark:hover:bg-[#1E292F] text-[#374151] dark:text-[#D1D5DB] hover:text-[#111827] dark:hover:text-white text-xs font-medium rounded-xl border border-slate-200/80 dark:border-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                    title="Rétablir le logo par défaut"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Rétablir</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl">
              <span className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF] shrink-0">Aperçu du logo actuel :</span>
              <OfficialLogo customLogo={customLogo} compact={true} theme="light" className="py-1 px-3 border border-slate-200/80 dark:border-slate-800 rounded-xl" />
            </div>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs transition-colors">
        {/* Droits Administrateur & Gouvernance — strictement conditionné par session.isAdminVerified */}
        {isVerifiedAdmin && (
          <div
            data-testid="admin-rights-block"
            className="p-4 rounded-xl bg-[#FFFBEB] dark:bg-[#231E12] border border-amber-300/80 dark:border-amber-700/60 text-[#92400E] dark:text-[#FDE68A] space-y-2 mb-2"
          >
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#B45309] dark:text-[#F4C430]" />
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#92400E] dark:text-[#F4C430]">
                Droits Administrateur &amp; Gouvernance vérifiés
              </h4>
            </div>
            <p className="text-xs text-[#78350F] dark:text-[#FDE68A] leading-relaxed">
              Session vérifiée : accès complet au pilotage du Module 12 (AFRI MANAGEMENT), modération de l’écosystème, gestion du logo officiel et publication administrative.
            </p>
          </div>
        )}

        <div>
          <h3 className="font-display text-base font-bold text-[#1B4D3E] dark:text-[#F4C430]">
            Droits et modules recommandés pour « {activeCategory} »
          </h3>
          <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF] mt-1">{capabilities.summary}</p>
        </div>

        <ul className="space-y-2 text-xs text-[#374151] dark:text-[#D1D5DB]">
          <li className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#1B4D3E] dark:text-[#6EE7B7] shrink-0" aria-hidden="true" />
            <span>
              Authentification et paramètres unifiés sur les {isVerifiedAdmin ? '12 services' : '11 services publics'}.
            </span>
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#1B4D3E] dark:text-[#6EE7B7] shrink-0" aria-hidden="true" />
            <span>
              Publication catalogue &amp; réseau :{' '}
              <strong className="text-[#111827] dark:text-[#F3F4F6]">{capabilities.canPublishCatalog ? 'Autorisée' : 'Lecture & demandes'}</strong>
            </span>
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#1B4D3E] dark:text-[#6EE7B7] shrink-0" aria-hidden="true" />
            <span>
              Gouvernance &amp; modération :{' '}
              <strong className="text-[#111827] dark:text-[#F3F4F6]">
                {capabilities.canModerateEcosystem && isVerifiedAdmin ? 'Accès complet Administrateur' : 'Consultation transparente'}
              </strong>
            </span>
          </li>
        </ul>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          {isVerifiedAdmin && (
            <button
              type="button"
              onClick={() => onOpenModule('africa-management')}
              className="px-4 py-2 min-h-[40px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-semibold rounded-xl inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Ouvrir AFRI MANAGEMENT (Gouvernance)</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}

          {isVerifiedAdmin && (
            <button
              type="button"
              onClick={() => {
                if (onAdminAuthChange) {
                  onAdminAuthChange(false);
                } else {
                  onChangeCategory('Particulier');
                }
              }}
              className="px-4 py-2 min-h-[40px] bg-[#FFFBEB] dark:bg-[#231E12] hover:bg-[#FEF3C7] dark:hover:bg-[#2E2716] text-[#92400E] dark:text-[#F4C430] border border-amber-300/80 dark:border-amber-700/60 text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Quitter le mode Admin</span>
            </button>
          )}

          {!isVerifiedAdmin && (
            <button
              type="button"
              data-testid="profile-admin-access-btn"
              onClick={() => {
                if (onRequestAdminUnlock) {
                  onRequestAdminUnlock();
                  return;
                }
                setAdminAuthError(null);
                setShowAdminAuthForm((v) => !v);
              }}
              className="px-3.5 py-2 min-h-[40px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#1B4D3E] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Accès Administration / Fondateur</span>
            </button>
          )}
        </div>

        {!isVerifiedAdmin && showAdminAuthForm && (
          <div
            data-testid="profile-admin-auth-form"
            className="bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <strong className="text-xs font-bold text-[#111827] dark:text-[#F3F4F6] inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#b45309] dark:text-[#F4C430]" aria-hidden="true" />
                <span>
                  {pinConfigured
                    ? 'Authentification Administrateur requise'
                    : 'Initialiser le code secret Administrateur'}
                </span>
              </strong>
              <button
                type="button"
                onClick={() => {
                  setShowAdminAuthForm(false);
                  setAdminAuthError(null);
                }}
                aria-label="Fermer la connexion administrateur"
                className="p-1 text-[#4B5563] dark:text-[#D1D5DB] hover:text-[#111827] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
              {pinConfigured
                ? 'Saisissez votre code secret Administrateur / Fondateur pour débloquer les outils d’édition.'
                : 'Définissez votre code secret sur cet appareil pour protéger les actions administrateur.'}
            </p>
            <div className="flex flex-col sm:flex-row sm:items-end gap-2.5">
              <div className="flex-1">
                <label htmlFor="profile-admin-pin" className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1">
                  Code secret
                </label>
                <div className="relative">
                  <input
                    id="profile-admin-pin"
                    type={showAdminPin ? 'text' : 'password'}
                    autoComplete="off"
                    data-lpignore="true"
                    data-form-type="other"
                    value={adminPinInput}
                    onChange={(e) => setAdminPinInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSubmitAdminAuth();
                      }
                    }}
                    placeholder="Votre code secret..."
                    className="w-full pl-3 pr-9 py-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 text-[#111827] dark:text-[#F3F4F6] rounded-lg text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPin((v) => !v)}
                    aria-label={showAdminPin ? 'Masquer le code' : 'Afficher le code'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#4B5563] dark:text-[#D1D5DB] hover:text-[#111827] dark:hover:text-white cursor-pointer"
                  >
                    {showAdminPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              {!pinConfigured && (
                <div className="flex-1">
                  <label htmlFor="profile-admin-pin-confirm" className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1">
                    Confirmer
                  </label>
                  <input
                    id="profile-admin-pin-confirm"
                    type="password"
                    autoComplete="off"
                    data-lpignore="true"
                    data-form-type="other"
                    value={adminPinConfirm}
                    onChange={(e) => setAdminPinConfirm(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSubmitAdminAuth();
                      }
                    }}
                    placeholder="Confirmer..."
                    className="w-full px-3 py-2 bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 text-[#111827] dark:text-[#F3F4F6] rounded-lg text-xs font-mono"
                  />
                </div>
              )}
              <button
                type="button"
                onClick={() => handleSubmitAdminAuth()}
                className="px-4 py-2 min-h-[36px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{pinConfigured ? 'Valider' : 'Enregistrer'}</span>
              </button>
            </div>
            {adminAuthError && (
              <p role="alert" className="text-xs font-semibold text-[#B91C1C] dark:text-[#FCA5A5]">
                {adminAuthError}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {highlighted.map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => onOpenModule(mod.id)}
              className="p-3.5 text-left bg-[#F8FAFC] dark:bg-[#0A0F12] hover:bg-[#EBF7F0] dark:hover:bg-[#182126] border border-slate-200/80 dark:border-slate-800 hover:border-emerald-700/50 dark:hover:border-emerald-500/50 rounded-xl transition-colors cursor-pointer"
            >
              <p className="font-display text-xs font-extrabold text-[#1B4D3E] dark:text-[#F4C430]">{mod.name}</p>
              <p className="text-xs text-[#374151] dark:text-[#D1D5DB] mt-1 leading-relaxed">{mod.tagline}</p>
              <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold leading-none text-[#1B4D3E] dark:text-[#6EE7B7]">
                <span>Accéder</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </div>

      <div
        data-testid="profile-identity-settings-card"
        className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs transition-colors"
      >
        <div className="space-y-1">
          <h3 className="font-display text-base font-bold text-[#1B4D3E] dark:text-[#F4C430] break-normal hyphens-none">
            Identité &amp; Paramètres
          </h3>
          <p
            data-testid="profile-official-mention"
            className="text-sm font-semibold text-[#374151] dark:text-[#D1D5DB] break-normal hyphens-none"
          >
            AFRINEXIA — Brazzaville, République du Congo
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <button
            type="button"
            data-testid="privacy-policy-btn"
            onClick={() => setShowPrivacyModal(true)}
            className="flex-1 px-4 py-2.5 min-h-[42px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#1B4D3E] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Politique de confidentialité</span>
          </button>

          <button
            type="button"
            data-testid="support-contact-btn"
            onClick={() => {
              setSupportCopied(false);
              setShowSupportModal(true);
            }}
            className="flex-1 px-4 py-2.5 min-h-[42px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Contact support</span>
          </button>
        </div>
      </div>

      <div className="bg-[#FEF2F2] dark:bg-[#241315] border border-[#FECACA] dark:border-[#7F1D1D] rounded-2xl p-6 space-y-3 transition-colors">
        <div>
          <h3 className="font-display text-base font-bold text-[#991B1B] dark:text-[#FCA5A5]">
            Fermeture de session &amp; Sortie de l’écosystème
          </h3>
          <p className="text-xs text-[#7F1D1D] dark:text-[#FECACA] mt-0.5">
            Déconnectez-vous pour fermer la session en cours, couper toute lecture audio active et revenir à l’écran d’entrée.
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="px-5 py-3 min-h-[44px] bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-bold rounded-xl shadow cursor-pointer transition-colors inline-flex items-center gap-2"
        >
          <span>Sortir / Déconnexion de la session</span>
        </button>
      </div>

      {showPrivacyModal && (
        <PrivacyPolicyModal onClose={() => setShowPrivacyModal(false)} />
      )}

      {showSupportModal && (
        <SupportContactModal
          supportCopied={supportCopied}
          onCopy={async () => {
            try {
              await navigator.clipboard.writeText('support@afrinexia.africa');
              setSupportCopied(true);
            } catch {
              setSupportCopied(false);
            }
          }}
          onClose={() => setShowSupportModal(false)}
        />
      )}
    </div>
  );
}

export function PrivacyPolicyModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      data-testid="privacy-policy-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <div
        data-testid="privacy-policy-dialog-panel"
        className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto overscroll-contain shadow-2xl transition-colors"
      >
        <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#12181B]/95 backdrop-blur-xs border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 pt-4 pb-3 flex items-start justify-between gap-2.5 rounded-t-2xl">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1F4A37] text-[#1B4D3E] dark:text-[#6EE7B7] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3
                id="privacy-modal-title"
                className="font-display text-sm sm:text-base font-extrabold text-[#1B4D3E] dark:text-[#F4C430] leading-snug"
              >
                Politique de confidentialité
              </h3>
              <p className="text-xs font-semibold text-[#4B5563] dark:text-[#9CA3AF] truncate">
                AFRINEXIA — Brazzaville, République du Congo
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="privacy-modal-close-top"
            onClick={onClose}
            aria-label="Fermer la politique de confidentialité"
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[38px] rounded-xl bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#1B4D3E] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 text-xs font-extrabold cursor-pointer transition-colors"
          >
            <X className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Fermer</span>
          </button>
        </div>

        <div className="px-4 sm:px-6 pt-5 pb-6 space-y-4">
          <div className="space-y-3 text-xs sm:text-sm text-[#374151] dark:text-[#D1D5DB] leading-relaxed bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 sm:p-5">
            <p>
              <strong>1. Minimisation des données :</strong> AFRINEXIA fonctionne par défaut avec un identifiant de session et une catégorie de profil enregistrés localement sur votre appareil, sans collecte intrusive obligatoire.
            </p>
            <p>
              <strong>2. Autorisations explicites :</strong> L’accès au microphone (AFRI VOICE / AFRI CALL) ou à la localisation (AFRI MAP) n’est déclenché qu’après votre action et votre consentement explicite.
            </p>
            <p>
              <strong>3. Sécurité &amp; Transparence :</strong> Aucune donnée personnelle n’est vendue à des tiers. Durant la phase pilote, aucun paiement Mobile Money réel n’est débité.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full px-4 py-2.5 min-h-[44px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs sm:text-sm font-bold rounded-xl cursor-pointer transition-colors"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}

export function SupportContactModal({
  supportCopied,
  onCopy,
  onClose,
}: {
  supportCopied: boolean;
  onCopy: () => void | Promise<void>;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-modal-title"
      data-testid="support-contact-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[70] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <div
        data-testid="support-contact-dialog-panel"
        className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl max-w-md w-full max-h-[85vh] overflow-y-auto overscroll-contain shadow-2xl transition-colors"
      >
        <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#12181B]/95 backdrop-blur-xs border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 pt-4 pb-3 flex items-start justify-between gap-2.5 rounded-t-2xl">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1F4A37] text-[#1B4D3E] dark:text-[#6EE7B7] flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3
                id="support-modal-title"
                className="font-display text-sm sm:text-base font-extrabold text-[#1B4D3E] dark:text-[#F4C430] leading-snug"
              >
                Contact support AFRINEXIA
              </h3>
              <p className="text-xs font-semibold text-[#4B5563] dark:text-[#9CA3AF] truncate">
                AFRINEXIA — Brazzaville, République du Congo
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="support-modal-close-top"
            onClick={onClose}
            aria-label="Fermer le contact support"
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[38px] rounded-xl bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] text-[#1B4D3E] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 text-xs font-extrabold cursor-pointer transition-colors"
          >
            <X className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Fermer</span>
          </button>
        </div>

        <div className="px-4 sm:px-6 pt-5 pb-6 space-y-4">
          <div className="space-y-3 text-xs sm:text-sm text-[#374151] dark:text-[#D1D5DB] bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-xl p-4 sm:p-5">
            <p className="leading-relaxed">
              Une question sur l’écosystème, un signalement ou une demande d’accompagnement à Brazzaville ? Écrivez directement à l’équipe support :
            </p>
            <div className="space-y-2">
              <a
                href="mailto:support@afrinexia.africa"
                data-testid="support-mailto-link"
                className="w-full max-w-full min-w-0 flex items-center justify-center gap-2 bg-white dark:bg-[#12181B] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] border border-slate-200/80 dark:border-slate-800 rounded-xl px-3 py-2.5 min-h-[44px] font-mono font-bold text-[#1B4D3E] dark:text-[#F4C430] text-xs sm:text-sm break-all text-center transition-colors shadow-2xs"
              >
                <Mail className="w-4 h-4 shrink-0 text-[#1B4D3E] dark:text-[#F4C430]" aria-hidden="true" />
                <span className="min-w-0 break-all">support@afrinexia.africa</span>
              </a>
              <button
                type="button"
                data-testid="support-copy-email-btn"
                onClick={onCopy}
                className="w-full px-3 py-2 min-h-[40px] bg-[#EBF7F0] dark:bg-[#142920] hover:bg-[#D1FAE5] dark:hover:bg-[#1C382B] text-[#1B4D3E] dark:text-[#6EE7B7] border border-[#A7DFC0] dark:border-[#1F4A37] rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                {supportCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Adresse copiée</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Copier l’adresse e-mail</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
              Identifiant officiel : <strong>@afrinexia</strong> · Disponible du lundi au samedi.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full px-4 py-2.5 min-h-[44px] bg-[#1B4D3E] hover:bg-[#14532d] text-white border border-[#1B4D3E] text-xs sm:text-sm font-bold rounded-xl cursor-pointer transition-colors"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
