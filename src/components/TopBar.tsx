import { useState, useRef, useEffect } from 'react';
import { Home, Settings, ChevronDown, Mic, User, Sparkles, BookOpen, Compass, Shield } from 'lucide-react';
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
}

export function TopBar({
  activeTab,
  activeModule,
  isAdminVerified,
  isAdminAuthenticated = false,
  onSelectTab,
  onOpenModule,
  customLogo,
}: TopBarProps) {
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
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-[#DCE6E0] shadow-2xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-1.5 sm:gap-4 w-full max-w-full overflow-x-clip">
          {/* Left: Home Icon Button */}
          <button
            type="button"
            onClick={() => onSelectTab('accueil')}
            aria-label="Accueil"
            className="p-1.5 sm:p-2 text-[#14532d] hover:bg-[#EBF7F0] rounded-xl transition-colors cursor-pointer flex items-center justify-center shrink-0"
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
              className="flex items-center gap-1.5 font-sans text-base sm:text-xl font-bold text-[#14532d] hover:text-[#0b3b1e] leading-snug cursor-pointer px-1.5 sm:px-3 py-1.5 rounded-xl hover:bg-[#EBF7F0]/60 transition-colors whitespace-nowrap max-w-full min-w-0"
            >
              <OfficialLogoSymbol customLogo={customLogo} size={28} className="shrink-0 border-[#d97706]/80" />
              <div className="flex flex-col items-start text-left min-w-0">
                <span className="whitespace-nowrap">AFRINEXIA</span>
                <span className="hidden lg:block font-sans text-xs font-normal text-[#4B5563] leading-relaxed whitespace-nowrap">
                  L’intelligence qui relie l’Afrique et le monde — Ensemble vers la réussite
                </span>
              </div>
              <ChevronDown className={`w-4 h-4 shrink-0 transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>

            {dropdownOpen && (
              <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-72 bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl shadow-xl z-50 p-2 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-2 border-b border-[#DCE6E0] mb-1">
                  <p className="text-sm font-bold text-[#111827] leading-snug">AFRINEXIA</p>
                  <p className="text-xs font-normal text-[#4B5563] leading-relaxed">
                    L’intelligence qui relie l’Afrique et le monde — Ensemble vers la réussite
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    onSelectTab('accueil');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#111827] hover:bg-[#EBF7F0] hover:text-[#14532d] flex items-center gap-2 cursor-pointer"
                >
                  <Home className="w-4 h-4 text-[#14532d]" aria-hidden="true" />
                  <span>Accueil principal</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    onSelectTab('modules');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#111827] hover:bg-[#EBF7F0] hover:text-[#14532d] flex items-center gap-2 cursor-pointer"
                >
                  <Compass className="w-4 h-4 text-[#14532d]" aria-hidden="true" />
                  <span>Les 12 Modules Officiels</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    onOpenModule('africa-ai');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#111827] hover:bg-[#EBF7F0] hover:text-[#14532d] flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-amber-600" aria-hidden="true" />
                  <span>AFRI IA (Assistant)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    onSelectTab('profil');
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#111827] hover:bg-[#EBF7F0] hover:text-[#14532d] flex items-center gap-2 cursor-pointer"
                >
                  <User className="w-4 h-4 text-[#14532d]" aria-hidden="true" />
                  <span>Profil &amp; Préférences</span>
                </button>
                {isVerifiedAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      onSelectTab('gouvernance');
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-[#111827] hover:bg-[#EBF7F0] hover:text-[#14532d] flex items-center gap-2 cursor-pointer border-t border-[#DCE6E0] pt-2 mt-1"
                  >
                    <Shield className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                    <span>Gouvernance Fondateur</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right: Settings / Profile Icon Button */}
          <button
            type="button"
            onClick={() => onSelectTab('profil')}
            aria-label="Paramètres et profil"
            className="p-1.5 sm:p-2 text-[#14532d] hover:bg-[#EBF7F0] rounded-xl transition-colors cursor-pointer flex items-center justify-center shrink-0"
          >
            <Settings className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile Thumb-Zone Bottom Navigation */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#DCE6E0] h-14 grid grid-cols-4 items-center shadow-lg"
      >
        <button
          type="button"
          onClick={() => onSelectTab('accueil')}
          className={`relative flex flex-col items-center justify-center h-full text-xs leading-none transition-colors cursor-pointer ${
            activeTab === 'accueil' && !activeModule
              ? 'bg-[#EBF7F0] text-[#14532d] font-semibold'
              : 'text-[#4B5563] font-semibold hover:text-[#14532d]'
          }`}
        >
          {activeTab === 'accueil' && !activeModule && (
            <span className="absolute top-0 left-0 right-0 h-[3px] bg-[#14532d]" aria-hidden="true" />
          )}
          <Home className={`w-5 h-5 mb-0.5 ${activeTab === 'accueil' && !activeModule ? 'text-[#14532d]' : 'text-[#4B5563]'}`} aria-hidden="true" />
          <span>Accueil</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenModule('africa-ai')}
          className={`relative flex flex-col items-center justify-center h-full text-xs leading-none transition-colors cursor-pointer ${
            activeModule === 'africa-ai'
              ? 'bg-[#EBF7F0] text-[#14532d] font-semibold'
              : 'text-[#4B5563] font-semibold hover:text-[#14532d]'
          }`}
        >
          {activeModule === 'africa-ai' && (
            <span className="absolute top-0 left-0 right-0 h-[3px] bg-[#14532d]" aria-hidden="true" />
          )}
          <ModuleIcon id="africa-ai" className="w-6 h-6 mb-0.5" />
          <span>AFRI IA</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenModule('africa-voice')}
          className={`relative flex flex-col items-center justify-center h-full text-xs leading-none transition-colors cursor-pointer ${
            activeModule === 'africa-voice'
              ? 'bg-[#EBF7F0] text-[#14532d] font-semibold'
              : 'text-[#4B5563] font-semibold hover:text-[#14532d]'
          }`}
        >
          {activeModule === 'africa-voice' && (
            <span className="absolute top-0 left-0 right-0 h-[3px] bg-[#14532d]" aria-hidden="true" />
          )}
          <Mic className={`w-5 h-5 mb-0.5 ${activeModule === 'africa-voice' ? 'text-[#14532d]' : 'text-[#4B5563]'}`} aria-hidden="true" />
          <span>Voix</span>
        </button>
        <button
          type="button"
          onClick={() => onSelectTab('profil')}
          className={`relative flex flex-col items-center justify-center h-full text-xs leading-none transition-colors cursor-pointer ${
            activeTab === 'profil'
              ? 'bg-[#EBF7F0] text-[#14532d] font-semibold'
              : 'text-[#4B5563] font-semibold hover:text-[#14532d]'
          }`}
        >
          {activeTab === 'profil' && (
            <span className="absolute top-0 left-0 right-0 h-[3px] bg-[#14532d]" aria-hidden="true" />
          )}
          <User className={`w-5 h-5 mb-0.5 ${activeTab === 'profil' ? 'text-[#14532d]' : 'text-[#4B5563]'}`} aria-hidden="true" />
          <span>Profil</span>
        </button>
      </nav>
    </>
  );
}
