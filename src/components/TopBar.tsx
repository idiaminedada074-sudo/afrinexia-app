import { useState, useRef, useEffect } from 'react';
import { Home, Settings, ChevronDown, Mic, User, Sparkles, Compass, Shield, Sun, Moon } from 'lucide-react';
import type { ModuleId } from '../utils/ecosystem';
import { OfficialLogoSymbol } from './OfficialLogo';
import { ModuleIcon } from './ModuleIcon';

export type MainTab = 'accueil' | 'modules' | 'profil' | 'gouvernance';

interface TopBarProps {
  activeTab: MainTab;
  activeModule: ModuleId | null;
  isAdminVerified?: boolean;
  isAdminAuthenticated?: boolean;
  onSelectTab: (tab: MainTab) => void;
  onOpenModule: (id: ModuleId) => void;
  customLogo?: string | null;
  themeMode?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

export function TopBar({
  activeTab,
  activeModule,
  isAdminVerified,
  isAdminAuthenticated = false,
  onSelectTab,
  onOpenModule,
  customLogo,
  themeMode = 'light',
  onToggleTheme,
}: TopBarProps) {
  const isDark = themeMode === 'dark';
  const isVerifiedAdmin = Boolean(isAdminVerified ?? isAdminAuthenticated);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-50 bg-white/95 dark:bg-[#12181B]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shadow-2xs transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-1.5 sm:gap-4 w-full max-w-full overflow-x-clip">
          {/* Left: Home Icon Button */}
          <button
            type="button"
            onClick={() => onSelectTab('accueil')}
            aria-label="Accueil"
            className="p-1.5 sm:p-2 text-[#14532d] dark:text-[#F4C430] hover:bg-[#EBF7F0] dark:hover:bg-[#1B2A24] rounded-xl transition-colors cursor-pointer flex items-center justify-center shrink-0"
          >
            <Home className="w-5 h-5" aria-hidden="true" />
          </button>

          {/* Center: AFRINEXIA ∨ Dropdown Menu */}
          <div className="relative flex items-center justify-center flex-1 min-w-0" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen((v) => !v)}
              aria-expanded={dropdownOpen}
              aria-label="Menu principal AFRINEXIA"
              className="flex items-center gap-1.5 font-sans text-base sm:text-xl font-bold text-[#14532d] dark:text-[#F4C430] hover:text-[#0b3b1e] dark:hover:text-[#fde047] leading-snug cursor-pointer px-1.5 sm:px-3 py-1.5 rounded-xl hover:bg-[#EBF7F0]/60 dark:hover:bg-[#1B2A24] transition-colors whitespace-nowrap max-w-full min-w-0"
            >
              <OfficialLogoSymbol customLogo={customLogo} size={28} className="shrink-0 border-[#d97706]/80 dark:border-[#D4AF37]" />
              <div className="flex flex-col items-start text-left min-w-0">
                <span className="whitespace-nowrap">AFRINEXIA</span>
                <span className="hidden lg:block font-sans text-xs font-normal text-[#4B5563] dark:text-[#D1D5DB] leading-relaxed whitespace-nowrap">
                  L’intelligence qui relie l’Afrique et le monde — Ensemble vers la réussite
                </span>
              </div>
              <ChevronDown className={`w-4 h-4 shrink-0 transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>

            {dropdownOpen && (
              <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-72 bg-white dark:bg-[#12181B] text-[#111827] dark:text-[#F3F4F6] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xl z-50 p-2 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-2 border-b border-slate-200/80 dark:border-slate-800 mb-1">
                  <p className="text-sm font-bold text-[#111827] dark:text-[#F4C430] leading-snug">AFRINEXIA</p>
                  <p className="text-xs font-normal text-[#4B5563] dark:text-[#D1D5DB] leading-relaxed">
                    L’intelligence qui relie l’Afrique et le monde — Ensemble vers la réussite
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    onSelectTab('accueil');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#111827] dark:text-[#F3F4F6] hover:bg-[#EBF7F0] dark:hover:bg-[#1B2A24] hover:text-[#14532d] dark:hover:text-[#F4C430] flex items-center gap-2 cursor-pointer"
                >
                  <Home className="w-4 h-4 text-[#14532d] dark:text-[#F4C430]" aria-hidden="true" />
                  <span>Accueil principal</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    onSelectTab('modules');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#111827] dark:text-[#F3F4F6] hover:bg-[#EBF7F0] dark:hover:bg-[#1B2A24] hover:text-[#14532d] dark:hover:text-[#F4C430] flex items-center gap-2 cursor-pointer"
                >
                  <Compass className="w-4 h-4 text-[#14532d] dark:text-[#F4C430]" aria-hidden="true" />
                  <span>Les 12 Modules Officiels</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    onOpenModule('africa-ai');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#111827] dark:text-[#F3F4F6] hover:bg-[#EBF7F0] dark:hover:bg-[#1B2A24] hover:text-[#14532d] dark:hover:text-[#F4C430] flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-amber-600 dark:text-[#F4C430]" aria-hidden="true" />
                  <span>AFRI IA (Assistant)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    onSelectTab('profil');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#111827] dark:text-[#F3F4F6] hover:bg-[#EBF7F0] dark:hover:bg-[#1B2A24] hover:text-[#14532d] dark:hover:text-[#F4C430] flex items-center gap-2 cursor-pointer"
                >
                  <User className="w-4 h-4 text-[#14532d] dark:text-[#F4C430]" aria-hidden="true" />
                  <span>Profil &amp; Préférences</span>
                </button>
                {isVerifiedAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      onSelectTab('gouvernance');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#111827] dark:text-[#F3F4F6] hover:bg-[#EBF7F0] dark:hover:bg-[#1B2A24] hover:text-[#14532d] dark:hover:text-[#F4C430] flex items-center gap-2 cursor-pointer border-t border-slate-200/80 dark:border-slate-800 pt-2 mt-1"
                  >
                    <Shield className="w-4 h-4 text-[#B45309] dark:text-[#F4C430]" aria-hidden="true" />
                    <span>Gouvernance Fondateur</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right: Discreet Light/Dark Toggle + Settings / Profile Icon Button */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="theme-toggle-btn"
              onClick={() => onToggleTheme?.()}
              aria-pressed={isDark}
              aria-label={isDark ? 'Activer le mode clair' : 'Activer le mode sombre'}
              title={isDark ? 'Mode clair (blanc)' : 'Mode sombre (noir)'}
              className="p-1.5 sm:p-2 text-[#14532d] dark:text-[#F4C430] hover:bg-[#EBF7F0] dark:hover:bg-[#1B2A24] rounded-xl transition-colors cursor-pointer flex items-center justify-center shrink-0"
            >
              {isDark ? (
                <Sun className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Moon className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('profil')}
              aria-label="Paramètres et profil"
              className="p-1.5 sm:p-2 text-[#14532d] dark:text-[#F4C430] hover:bg-[#EBF7F0] dark:hover:bg-[#1B2A24] rounded-xl transition-colors cursor-pointer flex items-center justify-center shrink-0"
            >
              <Settings className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Thumb-Zone Bottom Navigation */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-[#12181B] border-t border-slate-200/80 dark:border-slate-800 h-14 grid grid-cols-4 items-center shadow-lg transition-colors"
      >
        <button
          type="button"
          onClick={() => onSelectTab('accueil')}
          className={`relative flex flex-col items-center justify-center h-full text-xs leading-none transition-colors cursor-pointer ${
            activeTab === 'accueil' && !activeModule
              ? 'bg-[#EBF7F0] dark:bg-[#1B2A24] text-[#14532d] dark:text-[#F4C430] font-semibold'
              : 'text-[#4B5563] dark:text-[#D1D5DB] font-semibold hover:text-[#14532d] dark:hover:text-[#F4C430]'
          }`}
        >
          {activeTab === 'accueil' && !activeModule && (
            <span className="absolute top-0 left-0 right-0 h-[3px] bg-[#14532d] dark:bg-[#D4AF37]" aria-hidden="true" />
          )}
          <Home className={`w-5 h-5 mb-0.5 ${activeTab === 'accueil' && !activeModule ? 'text-[#14532d] dark:text-[#F4C430]' : 'text-[#4B5563] dark:text-[#D1D5DB]'}`} aria-hidden="true" />
          <span>Accueil</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenModule('africa-ai')}
          className={`relative flex flex-col items-center justify-center h-full text-xs leading-none transition-colors cursor-pointer ${
            activeModule === 'africa-ai'
              ? 'bg-[#EBF7F0] dark:bg-[#1B2A24] text-[#14532d] dark:text-[#F4C430] font-semibold'
              : 'text-[#4B5563] dark:text-[#D1D5DB] font-semibold hover:text-[#14532d] dark:hover:text-[#F4C430]'
          }`}
        >
          {activeModule === 'africa-ai' && (
            <span className="absolute top-0 left-0 right-0 h-[3px] bg-[#14532d] dark:bg-[#D4AF37]" aria-hidden="true" />
          )}
          <ModuleIcon id="africa-ai" className="w-6 h-6 mb-0.5" />
          <span>AFRI IA</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenModule('africa-voice')}
          className={`relative flex flex-col items-center justify-center h-full text-xs leading-none transition-colors cursor-pointer ${
            activeModule === 'africa-voice'
              ? 'bg-[#EBF7F0] dark:bg-[#1B2A24] text-[#14532d] dark:text-[#F4C430] font-semibold'
              : 'text-[#4B5563] dark:text-[#D1D5DB] font-semibold hover:text-[#14532d] dark:hover:text-[#F4C430]'
          }`}
        >
          {activeModule === 'africa-voice' && (
            <span className="absolute top-0 left-0 right-0 h-[3px] bg-[#14532d] dark:bg-[#D4AF37]" aria-hidden="true" />
          )}
          <Mic className={`w-5 h-5 mb-0.5 ${activeModule === 'africa-voice' ? 'text-[#14532d] dark:text-[#F4C430]' : 'text-[#4B5563] dark:text-[#D1D5DB]'}`} aria-hidden="true" />
          <span>Voix</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('profil')}
          className={`relative flex flex-col items-center justify-center h-full text-xs leading-none transition-colors cursor-pointer ${
            activeTab === 'profil'
              ? 'bg-[#EBF7F0] dark:bg-[#1B2A24] text-[#14532d] dark:text-[#F4C430] font-semibold'
              : 'text-[#4B5563] dark:text-[#D1D5DB] font-semibold hover:text-[#14532d] dark:hover:text-[#F4C430]'
          }`}
        >
          {activeTab === 'profil' && (
            <span className="absolute top-0 left-0 right-0 h-[3px] bg-[#14532d] dark:bg-[#D4AF37]" aria-hidden="true" />
          )}
          <User className={`w-5 h-5 mb-0.5 ${activeTab === 'profil' ? 'text-[#14532d] dark:text-[#F4C430]' : 'text-[#4B5563] dark:text-[#D1D5DB]'}`} aria-hidden="true" />
          <span>Profil</span>
        </button>
      </nav>
    </>
  );
}
