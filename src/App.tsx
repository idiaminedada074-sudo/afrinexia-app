import { useState, useEffect } from 'react';
import { WifiOff } from 'lucide-react';
import { TopBar, type MainTab } from './components/TopBar';
import { HomeHub } from './components/HomeHub';
import { ProfileView } from './components/ProfileView';
import { ModuleContainer } from './components/ModuleContainer';
import { AfricaManagementPanel } from './components/modules/SocialManagementView';
import { SEED_REPORTS, type ModerationReport } from './data/seedData';
import { PUBLIC_USER_CATEGORIES, type ModuleId, type ModuleStatus, type UserCategory } from './utils/ecosystem';

import { OfficialLogo } from './components/OfficialLogo';
import { AdminUnlockModal } from './components/AdminUnlockModal';
import { cancelActiveSpeech } from './utils/voiceEngine';
import {
  appendAuditLog,
  ensureDefaultAdminSecretCode,
  loadModerationReports,
  loadModuleStatusOverrides,
  saveModerationReports,
  saveModuleStatusOverrides,
} from './utils/managementHelpers';
import {
  getSafeLocalStorage,
  readSessionEntered,
  readUserPrefs,
  writeSessionEntered,
  writeUserPrefs,
  resolveEffectiveDisplayName,
} from './utils/sessionPrefs';
import { loadOrCreateAfriCallProfile } from './utils/callHelpers';

const LOGO_KEY = 'aa_custom_logo_v1';
const THEME_MODE_KEY = 'aa_theme_mode_v1';

function isAdminOnlyLocation(pathname: string, hash: string): boolean {
  const combined = `${pathname} ${hash}`.toLowerCase();
  return (
    combined.includes('africa-management') ||
    combined.includes('afri-management') ||
    combined.includes('module-12') ||
    combined.includes('gouvernance')
  );
}

export default function App() {
  const [isEntered, setIsEntered] = useState<boolean>(() =>
    readSessionEntered(getSafeLocalStorage())
  );
  const [activeTab, setActiveTab] = useState<MainTab>('accueil');
  const [activeModule, setActiveModule] = useState<ModuleId | null>(null);

  const [customLogo, setCustomLogo] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem(LOGO_KEY);
      if (!saved) return null;
      const trimmed = saved.trim();
      if (
        trimmed.startsWith('data:image/') ||
        trimmed.startsWith('/') ||
        trimmed.startsWith('https://') ||
        trimmed.startsWith('http://')
      ) {
        return trimmed;
      }
      return null;
    } catch {
      return null;
    }
  });

  const [userName, setUserName] = useState<string>(() => {
    const storage = getSafeLocalStorage();
    const prefs = readUserPrefs(storage);
    const fName = storage?.getItem('aa_user_firstname') || '';
    const lName = storage?.getItem('aa_user_lastname') || '';
    return resolveEffectiveDisplayName(prefs.userName, fName, lName);
  });

  // Synchronise automatiquement le profil complet dans PostgreSQL au chargement de l'application
  useEffect(() => {
    const storage = getSafeLocalStorage();
    if (!storage || typeof fetch === 'undefined') return;
    const fName = storage.getItem('aa_user_firstname') || '';
    const lName = storage.getItem('aa_user_lastname') || '';
    const phone = storage.getItem('aa_user_phone') || '';
    const email = storage.getItem('aa_user_email') || '';
    const callProfile = loadOrCreateAfriCallProfile(storage);
    const effective = resolveEffectiveDisplayName(userName, fName, lName);

    if (effective && effective !== userName && (userName === 'Visiteur AFRINEXIA' || !userName.trim())) {
      setUserName(effective);
    }

    void fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        afriCallId: callProfile.afriCallId,
        firstName: fName,
        lastName: lName,
        displayName: effective,
        phone,
        email,
        category: userCategory,
      }),
    }).catch(() => {});
  }, []);

  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [showAdminUnlockModal, setShowAdminUnlockModal] = useState<boolean>(false);
  const [pendingAdminTarget, setPendingAdminTarget] = useState<'module-12' | 'gouvernance' | 'profile' | null>(null);

  const [userCategory, setUserCategory] = useState<UserCategory>(() => {
    const stored = readUserPrefs(getSafeLocalStorage()).userCategory;
    return stored === 'Administrateur' ? 'Particulier' : stored;
  });

  const [preferredLang, setPreferredLang] = useState<string>(() =>
    readUserPrefs(getSafeLocalStorage()).preferredLang
  );

  const [ecoMode, setEcoMode] = useState<boolean>(() =>
    readUserPrefs(getSafeLocalStorage()).ecoMode
  );

  const [themeMode, setThemeMode] = useState<'light' | 'dark'>(() => {
    const saved = getSafeLocalStorage()?.getItem(THEME_MODE_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [statusOverrides, setStatusOverrides] = useState<Partial<Record<ModuleId, ModuleStatus>>>(() =>
    loadModuleStatusOverrides(getSafeLocalStorage())
  );
  const [reports, setReports] = useState<ModerationReport[]>(() =>
    loadModerationReports(getSafeLocalStorage(), SEED_REPORTS)
  );
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.removeItem('afrinexia_admin_secret_code');
    } catch {
      // ignore
    }
    ensureDefaultAdminSecretCode(getSafeLocalStorage());
  }, []);

  useEffect(() => {
    if (!isEntered) return;
    writeUserPrefs(getSafeLocalStorage(), {
      userName,
      userCategory:
        userCategory === 'Administrateur' && !isAdminAuthenticated
          ? 'Particulier'
          : userCategory,
      preferredLang,
      ecoMode,
    });
  }, [isEntered, userName, userCategory, isAdminAuthenticated, preferredLang, ecoMode]);

  useEffect(() => {
    if (ecoMode) {
      document.body.classList.add('eco-mode');
    } else {
      document.body.classList.remove('eco-mode');
    }
  }, [ecoMode]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', themeMode === 'dark');
    try {
      getSafeLocalStorage()?.setItem(THEME_MODE_KEY, themeMode);
    } catch {
      // ignore
    }
  }, [themeMode]);

  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 3500);
  };

  const isVisitorSession = userName.trim().toLowerCase() === 'visiteur afrinexia';
  const isAdminVerified = Boolean(
    isAdminAuthenticated && userCategory === 'Administrateur' && !isVisitorSession
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const enforcePublicRouteGuard = () => {
      if (!isAdminVerified && isAdminOnlyLocation(window.location.pathname, window.location.hash)) {
        window.history.replaceState(null, '', '/');
        setActiveModule(null);
        setActiveTab('accueil');
        setPendingAdminTarget('module-12');
        setShowAdminUnlockModal(true);
      }
    };
    enforcePublicRouteGuard();
    window.addEventListener('hashchange', enforcePublicRouteGuard);
    window.addEventListener('popstate', enforcePublicRouteGuard);
    return () => {
      window.removeEventListener('hashchange', enforcePublicRouteGuard);
      window.removeEventListener('popstate', enforcePublicRouteGuard);
    };
  }, [isAdminVerified]);

  const handleSelectTab = (tab: MainTab) => {
    if (tab === 'gouvernance' && !isAdminVerified) {
      setPendingAdminTarget('gouvernance');
      setShowAdminUnlockModal(true);
      return;
    }
    setActiveTab(tab);
    setActiveModule(null);
    window.scrollTo({ top: 0, behavior: ecoMode ? 'auto' : 'smooth' });
  };

  const handleOpenModule = (id: ModuleId) => {
    if (id === 'africa-management' && !isAdminVerified) {
      setPendingAdminTarget('module-12');
      setShowAdminUnlockModal(true);
      return;
    }
    setActiveModule(id);
    setActiveTab('modules');
    window.scrollTo({ top: 0, behavior: ecoMode ? 'auto' : 'smooth' });
  };

  const handleChangeCategory = (next: UserCategory) => {
    if (next === 'Administrateur' && !isAdminAuthenticated) {
      return;
    }
    if (next !== 'Administrateur' && isAdminAuthenticated) {
      setIsAdminAuthenticated(false);
    }
    setUserCategory(next);
  };

  const handleAdminAuthChange = (authenticated: boolean) => {
    setIsAdminAuthenticated(authenticated);
    if (authenticated) {
      setUserCategory('Administrateur');
      setUserName((cur) =>
        cur.trim().toLowerCase() === 'visiteur afrinexia'
          ? 'Administrateur AFRINEXIA'
          : cur
      );
      showToast('Mode Administrateur authentifié activé.');
    } else {
      setUserCategory((cur) => (cur === 'Administrateur' ? 'Particulier' : cur));
      setUserName((cur) =>
        cur === 'Administrateur AFRINEXIA' ? 'Visiteur AFRINEXIA' : cur
      );
      showToast('Mode Administrateur verrouillé. Retour au profil public.');
    }
  };

  const handleEnterEcosystem = () => {
    const cleanName = userName.trim() || 'Visiteur AFRINEXIA';
    const safeCategory: UserCategory =
      userCategory === 'Administrateur' && !isAdminVerified
        ? 'Particulier'
        : userCategory;
    setUserName(cleanName);
    setUserCategory(safeCategory);
    const storage = getSafeLocalStorage();
    writeUserPrefs(storage, {
      userName: cleanName,
      userCategory: safeCategory,
      preferredLang,
      ecoMode,
    });
    writeSessionEntered(storage, true);
    setIsEntered(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
    showToast('Bienvenue dans AFRINEXIA ! Session active.');
  };

  const handleLogout = () => {
    cancelActiveSpeech();
    setIsAdminAuthenticated(false);
    setUserCategory((cur) => (cur === 'Administrateur' ? 'Particulier' : cur));
    writeSessionEntered(getSafeLocalStorage(), false);
    setIsEntered(false);
    setActiveTab('accueil');
    setActiveModule(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
    showToast('Session fermée. Retour à l’écran d’entrée.');
  };

  const handleUpdateLogo = (logo: string | null) => {
    if (!isAdminVerified) return;
    setCustomLogo(logo);
    try {
      if (logo) {
        localStorage.setItem(LOGO_KEY, logo);
        showToast('Logo officiel mis à jour et sauvegardé !');
      } else {
        localStorage.removeItem(LOGO_KEY);
        showToast('Logo officiel rétabli par défaut.');
      }
    } catch (e) {
      console.warn('Failed to save logo in localStorage:', e);
      showToast('Image trop volumineuse pour être enregistrée en local.');
    }
  };

  const handleAddReport = (
    module: ModerationReport['module'],
    targetTitle: string,
    reason: string
  ) => {
    const entry: ModerationReport = {
      id: `rep-${Date.now()}`,
      module,
      targetTitle,
      reason,
      createdAt: new Date().toLocaleDateString('fr-FR'),
      status: 'En attente',
    };
    const s = getSafeLocalStorage();
    setReports((prev) => {
      const next = [entry, ...prev];
      saveModerationReports(s, next);
      appendAuditLog(s, {
        actor: 'Utilisateur',
        category: 'MODÉRATION',
        action: `Nouveau signalement enregistré (${module})`,
        details: `Cible : « ${targetTitle} » — Motif : ${reason}`,
      });
      return next;
    });
    showToast(`Signalement enregistré dans AFRI MANAGEMENT (${module}).`);
  };

  const handleResolveReport = (id: string, nextStatus: ModerationReport['status']) => {
    if (!isAdminVerified) return;
    setReports((prev) => {
      const next = prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r));
      saveModerationReports(getSafeLocalStorage(), next);
      return next;
    });
  };

  const handleChangeModuleStatus = (id: ModuleId, status: ModuleStatus) => {
    if (!isAdminVerified) return;
    setStatusOverrides((prev) => {
      const next = { ...prev, [id]: status };
      saveModuleStatusOverrides(getSafeLocalStorage(), next);
      return next;
    });
    showToast('Statut du module mis à jour.');
  };

  if (!isEntered) {
    return (
      <div className="min-h-screen w-full max-w-[100vw] overflow-x-hidden bg-[#F8FAFC] dark:bg-[#0A0F12] text-[#111827] dark:text-[#F3F4F6] flex flex-col items-center justify-center p-4 sm:p-6 antialiased transition-colors">
        {toastMessage && (
          <div
            role="status"
            data-testid="app-toast-banner"
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md pointer-events-none"
          >
            <div className="bg-[#EBF7F0] dark:bg-[#132A20] border border-slate-200/80 dark:border-slate-800 text-[#065F46] dark:text-[#6EE7B7] text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs pointer-events-auto text-center">
              {toastMessage}
            </div>
          </div>
        )}
        <div className="max-w-md w-full bg-white dark:bg-[#12181B] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
          <OfficialLogo customLogo={customLogo} theme="light" frameless className="mb-2 justify-center" />
          <div className="text-center space-y-1">
            <p className="text-xs text-[#4B5563] dark:text-[#D1D5DB]">
              Écosystème numérique intelligent · Pilote Brazzaville, République du Congo
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="entry-name" className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1">
                Votre nom ou identifiant de session
              </label>
              <input
                id="entry-name"
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="Ex. Visiteur Brazzaville"
                className="w-full px-3.5 py-3 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-sm font-medium text-[#111827] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF]"
              />
            </div>

            <div>
              <label htmlFor="entry-cat" className="block text-xs font-semibold text-[#111827] dark:text-[#F3F4F6] mb-1">
                Profil utilisateur
              </label>
              <select
                id="entry-cat"
                value={userCategory}
                onChange={(e) => handleChangeCategory(e.target.value as UserCategory)}
                className="w-full px-3.5 py-3 bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-[#1B4D3E]/20 rounded-xl text-sm font-semibold text-[#111827] dark:text-[#F3F4F6] cursor-pointer"
              >
                {PUBLIC_USER_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={handleEnterEcosystem}
            className="w-full py-3.5 bg-[#14532d] hover:bg-[#0f3d22] text-white text-sm font-bold rounded-xl shadow-md cursor-pointer transition-colors active:scale-98"
          >
            Entrer dans l'écosystème
          </button>

          <p className="text-[11px] text-center text-[#4B5563] dark:text-[#D1D5DB]">
            En continuant, vous accédez aux 11 modules publics avec support mode Eco-Data et hors-ligne.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-[100vw] overflow-x-hidden flex flex-col bg-[#F8FAFC] dark:bg-[#0A0F12] text-[#111827] dark:text-[#F3F4F6] pb-16 md:pb-0 antialiased transition-colors">
      {isOffline && (
        <div
          role="status"
          className="bg-[#B7791F] text-white text-xs font-semibold px-4 py-2 text-center flex items-center justify-center gap-2"
        >
          <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            Mode Hors-Ligne détecté : vos paramètres, l’historique local et le lexique AFRI VOICE restent accessibles.
          </span>
        </div>
      )}

      <TopBar
        activeTab={activeTab}
        activeModule={activeModule}
        isAdminVerified={isAdminVerified}
        isAdminAuthenticated={isAdminAuthenticated && userCategory === 'Administrateur'}
        onSelectTab={handleSelectTab}
        onOpenModule={handleOpenModule}
        customLogo={customLogo}
        themeMode={themeMode}
        onToggleTheme={() => setThemeMode((m) => (m === 'dark' ? 'light' : 'dark'))}
      />

      {toastMessage && (
        <div
          role="status"
          data-testid="app-toast-banner"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-xl pointer-events-none"
        >
          <div className="bg-[#EBF7F0] dark:bg-[#132A20] border border-slate-200/80 dark:border-slate-800 text-[#065F46] dark:text-[#6EE7B7] text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xs pointer-events-auto">
            {toastMessage}
          </div>
        </div>
      )}

      <main
        className={`flex-1 max-w-7xl w-full max-w-[100vw] mx-auto px-3 sm:px-6 ${
          !activeModule && activeTab === 'accueil'
            ? 'py-3 sm:py-6 pb-20 sm:pb-10'
            : 'py-6 sm:py-8 pb-24 sm:pb-12'
        } overflow-x-hidden`}
      >
        {activeModule &&
        (activeModule !== 'africa-management' || isAdminVerified) ? (
          <ModuleContainer
            moduleId={activeModule}
            userCategory={userCategory}
            isAdminVerified={isAdminVerified}
            isAdminAuthenticated={isAdminAuthenticated}
            onAdminAuthChange={handleAdminAuthChange}
            userName={userName}
            ecoMode={ecoMode}
            isOffline={isOffline}
            statusOverrides={statusOverrides}
            onChangeModuleStatus={handleChangeModuleStatus}
            reports={reports}
            onAddReport={handleAddReport}
            onResolveReport={handleResolveReport}
            onBack={() => {
              cancelActiveSpeech();
              setActiveModule(null);
              setActiveTab('accueil');
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
            onOpenModule={handleOpenModule}
            customLogo={customLogo}
          />
        ) : activeTab === 'profil' ? (
          <ProfileView
            userName={userName}
            onChangeUserName={setUserName}
            userCategory={userCategory}
            isAdminVerified={isAdminVerified}
            isAdminAuthenticated={isAdminAuthenticated}
            onAdminAuthChange={handleAdminAuthChange}
            onRequestAdminUnlock={() => {
              setPendingAdminTarget('profile');
              setShowAdminUnlockModal(true);
            }}
            onChangeCategory={handleChangeCategory}
            preferredLang={preferredLang}
            onChangePreferredLang={setPreferredLang}
            ecoMode={ecoMode}
            onToggleEcoMode={() => setEcoMode((v) => !v)}
            onOpenModule={handleOpenModule}
            onLogout={handleLogout}
            customLogo={customLogo}
            onUpdateLogo={handleUpdateLogo}
          />
        ) : activeTab === 'gouvernance' && isAdminVerified ? (
          <div className="space-y-4">
            <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-6 shadow-xs transition-colors">
              <h2 className="font-display text-2xl font-extrabold text-[#1B4D3E] dark:text-[#F4C430]">
                AFRI MANAGEMENT — Gouvernance &amp; Transparence
              </h2>
              <p className="text-sm text-[#374151] dark:text-[#D1D5DB] mt-1">
                Pilotage progressif des 12 modules officiels, gestion des droits par catégorie
                d’utilisateur et traitement des signalements.
              </p>
            </div>
            <div className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs transition-colors">
              <AfricaManagementPanel
                userCategory={userCategory}
                isAdminVerified={isAdminVerified}
                isAdminAuthenticated={isAdminAuthenticated}
                onAdminAuthChange={handleAdminAuthChange}
                adminAuthorName={userName}
                statusOverrides={statusOverrides}
                onChangeModuleStatus={handleChangeModuleStatus}
                reports={reports}
                onResolveReport={handleResolveReport}
              />
            </div>
          </div>
        ) : (
          <HomeHub
            userCategory={userCategory}
            isAdminVerified={isAdminVerified}
            isAdminAuthenticated={isAdminAuthenticated}
            onChangeCategory={handleChangeCategory}
            userName={userName}
            onChangeUserName={setUserName}
            ecoMode={ecoMode}
            onToggleEcoMode={() => setEcoMode((v) => !v)}
            statusOverrides={statusOverrides}
            onOpenModule={handleOpenModule}
            onOpenProfile={() => handleSelectTab('profil')}
            onOpenModulesList={() => handleSelectTab('modules')}
            showHero={activeTab === 'accueil'}
            customLogo={customLogo}
          />
        )}
      </main>

      <AdminUnlockModal
        open={showAdminUnlockModal}
        onClose={() => {
          setShowAdminUnlockModal(false);
          setPendingAdminTarget(null);
        }}
        onSuccess={() => {
          const target = pendingAdminTarget;
          setShowAdminUnlockModal(false);
          setPendingAdminTarget(null);
          handleAdminAuthChange(true);
          if (target === 'module-12') {
            setActiveModule('africa-management');
            setActiveTab('modules');
            window.scrollTo({ top: 0, behavior: ecoMode ? 'auto' : 'smooth' });
          } else if (target === 'gouvernance') {
            setActiveModule(null);
            setActiveTab('gouvernance');
            window.scrollTo({ top: 0, behavior: ecoMode ? 'auto' : 'smooth' });
          }
        }}
      />

      {/* Bottom Action Bar: Sortir & Déconnexion */}
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-3 flex items-center justify-between gap-3 bg-[#F8FAFC] dark:bg-[#0A0F12] border-t border-slate-200/80 dark:border-slate-800 transition-colors">
        <button
          type="button"
          onClick={() => {
            if (activeModule) {
              cancelActiveSpeech();
              setActiveModule(null);
              setActiveTab('modules');
            } else {
              setActiveTab('accueil');
            }
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          className="flex-1 py-2.5 px-4 min-h-[44px] bg-white dark:bg-[#12181B] hover:bg-[#F1F5F9] dark:hover:bg-[#1B2429] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs active:scale-98 transition-transform"
        >
          <span>← Sortir</span>
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="flex-1 py-2.5 px-4 min-h-[44px] bg-[#B91C1C] hover:bg-[#991B1B] text-white rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs active:scale-98 transition-transform"
        >
          <span>Déconnexion</span>
        </button>
      </div>

      <footer className="border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#12181B] py-6 px-4 text-center text-xs text-[#4B5563] dark:text-[#D1D5DB] transition-colors">
        <p className="font-display font-extrabold text-[#14532d] dark:text-[#F4C430]">
          © 2027 AFRINEXIA — L'intelligence qui relie l'Afrique et le monde — Ensemble vers la réussite
        </p>
        <p className="mt-1">
          Plateforme modulaire · Pilote Brazzaville, République du Congo
        </p>
      </footer>
    </div>
  );
}
