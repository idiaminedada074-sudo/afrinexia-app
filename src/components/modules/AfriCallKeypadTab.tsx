import { useState } from 'react';
import {
  AlertCircle,
  Delete,
  Loader2,
  Phone,
  PhoneCall,
  RotateCcw,
  Video,
} from 'lucide-react';
import type { CallContact } from '../../data/seedData';
import {
  COUNTRY_DIAL_CODES,
  formatDialPadNumber,
  isGenericVisitorName,
  normalizePhoneDigits,
  phonesMatch,
  type CallSessionMode,
} from '../../utils/callHelpers';

const KEYPAD_KEYS: Array<{ digit: string; sub: string }> = [
  { digit: '1', sub: '' },
  { digit: '2', sub: 'ABC' },
  { digit: '3', sub: 'DEF' },
  { digit: '4', sub: 'GHI' },
  { digit: '5', sub: 'JKL' },
  { digit: '6', sub: 'MNO' },
  { digit: '7', sub: 'PQRS' },
  { digit: '8', sub: 'TUV' },
  { digit: '9', sub: 'WXYZ' },
  { digit: '*', sub: '' },
  { digit: '0', sub: '+' },
  { digit: '#', sub: '' },
];

interface AfriCallKeypadTabProps {
  contacts?: CallContact[];
  myPeerId?: string;
  onStartCallByPhone?: (
    afriCallId: string,
    displayName: string,
    mode: CallSessionMode
  ) => void;
}

export function AfriCallKeypadTab({
  contacts = [],
  myPeerId = '',
  onStartCallByPhone,
}: AfriCallKeypadTabProps) {
  const [selectedCountryId, setSelectedCountryId] = useState<string>('CG');
  const [localDigits, setLocalDigits] = useState<string>('');
  const dialCode =
    COUNTRY_DIAL_CODES.find((opt) => opt.id === selectedCountryId)?.code || '+242';
  const [searchingMode, setSearchingMode] = useState<'audio' | 'video' | null>(null);
  const [lookupFeedback, setLookupFeedback] = useState<{
    type: 'error' | 'info';
    text: string;
  } | null>(null);

  const handlePressDigit = (digit: string) => {
    setLookupFeedback(null);
    setLocalDigits((prev) => (prev.length >= 15 ? prev : `${prev}${digit}`));
  };

  const handleBackspace = () => {
    setLookupFeedback(null);
    setLocalDigits((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setLookupFeedback(null);
    setLocalDigits('');
  };

  const formattedNumber = formatDialPadNumber(dialCode, localDigits);

  const handleDialMember = async (target: 'audio' | 'video') => {
    setLookupFeedback(null);
    const localOnlyDigits = normalizePhoneDigits(localDigits);
    const fullDigits = normalizePhoneDigits(formattedNumber);

    if (localOnlyDigits.length < 6 || fullDigits.length < 6) {
      setLookupFeedback({
        type: 'info',
        text: 'Veuillez composer un numéro complet (au moins 6 chiffres) avant de lancer l’appel.',
      });
      return;
    }

    setSearchingMode(target);
    let resolvedUser: { afriCallId: string; displayName: string } | null = null;

    try {
      const response = await fetch(
        `/api/users/by-phone?phone=${encodeURIComponent(formattedNumber)}`
      );
      if (response.ok) {
        const data = (await response.json()) as {
          ok?: boolean;
          found?: boolean;
          user?: { afriCallId: string; displayName: string } | null;
        };
        if (data.ok && data.found && data.user?.afriCallId) {
          resolvedUser = {
            afriCallId: data.user.afriCallId,
            displayName: data.user.displayName || data.user.afriCallId,
          };
        }
      }
    } catch {
      // Fallback local en cas de coupure réseau temporaire
    }

    if (!resolvedUser && contacts.length > 0) {
      const localMatch = contacts.find(
        (c) =>
          !c.blocked &&
          Boolean(c.afriCallId) &&
          !isGenericVisitorName(c.name) &&
          phonesMatch(c.phone || '', formattedNumber)
      );
      if (localMatch?.afriCallId) {
        resolvedUser = {
          afriCallId: localMatch.afriCallId,
          displayName: localMatch.name,
        };
      }
    }

    setSearchingMode(null);

    if (!resolvedUser) {
      setLookupFeedback({
        type: 'error',
        text: `Aucun membre AFRINEXIA n'est encore inscrit avec le numéro ${formattedNumber}.`,
      });
      return;
    }

    if (myPeerId && resolvedUser.afriCallId === myPeerId) {
      setLookupFeedback({
        type: 'info',
        text: 'Ce numéro correspond à votre propre profil AFRI CALL.',
      });
      return;
    }

    const callMode: CallSessionMode =
      target === 'video' ? 'Vidéo' : 'Audio (Mode Éco-Data)';
    onStartCallByPhone?.(
      resolvedUser.afriCallId,
      resolvedUser.displayName,
      callMode
    );
  };

  return (
    <section
      aria-labelledby="afri-call-keypad-heading"
      data-testid="afri-call-keypad-panel"
      className="bg-white dark:bg-[#12181B] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs transition-colors"
    >
      {/* En-tête mobile-first : titre clair puis numéro composé sur toute la largeur */}
      <div className="border-b border-slate-200/80 dark:border-slate-800 pb-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Phone className="w-4 h-4 text-[#1B4D3E] dark:text-[#F4C430] shrink-0" aria-hidden="true" />
            <h3
              id="afri-call-keypad-heading"
              className="font-display text-base font-bold text-[#1B4D3E] dark:text-[#F4C430]"
            >
              Clavier Téléphone
            </h3>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#EBF7F0] dark:bg-[#142920] border border-[#A7DFC0] dark:border-[#1F4A37] text-[#1B4D3E] dark:text-[#6EE7B7] text-[11px] font-bold shrink-0">
            Appels membres AFRI CALL
          </span>
        </div>

        {/* Écran du numéro composé pleine largeur sous le titre (sans troncature "+24...") */}
        <div
          data-testid="keypad-number-card"
          className="w-full bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 rounded-2xl px-4 py-3 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF]">
              Numéro composé
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="keypad-backspace-btn"
                onClick={handleBackspace}
                disabled={!localDigits}
                aria-label="Effacer le dernier chiffre"
                className="p-2 min-h-[38px] min-w-[38px] bg-white dark:bg-[#182126] hover:bg-gray-100 dark:hover:bg-[#1E292F] disabled:opacity-40 text-[#374151] dark:text-[#D1D5DB] border border-slate-200/80 dark:border-slate-800 rounded-xl inline-flex items-center justify-center cursor-pointer"
              >
                <Delete className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="keypad-clear-btn"
                onClick={handleClear}
                disabled={!localDigits}
                aria-label="Effacer le numéro"
                className="p-2 min-h-[38px] min-w-[38px] bg-white dark:bg-[#182126] hover:bg-gray-100 dark:hover:bg-[#1E292F] disabled:opacity-40 text-[#374151] dark:text-[#D1D5DB] border border-slate-200/80 dark:border-slate-800 rounded-xl inline-flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          <p
            data-testid="keypad-number-display"
            className="w-full font-mono-num text-xl font-extrabold text-[#111827] dark:text-[#F3F4F6] tracking-tight whitespace-nowrap overflow-x-auto leading-snug"
          >
            {formattedNumber}
          </p>
        </div>
      </div>

      <div className="max-w-md mx-auto space-y-4">
        {/* Sélecteur d'indicatif international */}
        <div className="space-y-1.5">
          <label
            htmlFor="keypad-country-select"
            className="block text-xs font-bold text-[#374151] dark:text-[#D1D5DB]"
          >
            Indicatif international
          </label>
          <select
            id="keypad-country-select"
            data-testid="keypad-country-select"
            value={selectedCountryId}
            onChange={(e) => {
              setLookupFeedback(null);
              setSelectedCountryId(e.target.value);
            }}
            className="w-full px-3 py-2.5 min-h-[44px] bg-[#F8FAFC] dark:bg-[#0A0F12] border border-slate-200/80 dark:border-slate-800 focus:border-[#1B4D3E] dark:focus:border-emerald-500 focus:outline-none rounded-xl text-xs sm:text-sm font-bold text-[#111827] dark:text-[#F3F4F6]"
          >
            {COUNTRY_DIAL_CODES.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.country}
              </option>
            ))}
          </select>
        </div>

        {/* Pavé numérique 3x4 */}
        <div
          role="group"
          aria-label="Pavé numérique téléphonique"
          className="grid grid-cols-3 gap-2.5"
        >
          {KEYPAD_KEYS.map((item) => (
            <button
              key={item.digit}
              type="button"
              data-testid={`keypad-digit-${item.digit}`}
              onClick={() => handlePressDigit(item.digit)}
              className="min-h-[56px] bg-[#F8FAFC] dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] active:bg-[#D1FAE5] dark:active:bg-[#1C382B] border border-slate-200/80 dark:border-slate-800 rounded-2xl flex flex-col items-center justify-center cursor-pointer shadow-xs transition-colors"
            >
              <span className="font-mono-num text-xl font-extrabold text-[#111827] dark:text-[#F3F4F6] leading-none">
                {item.digit}
              </span>
              {item.sub && (
                <span className="text-[10px] font-bold text-[#6B7280] dark:text-[#9CA3AF] tracking-widest mt-1">
                  {item.sub}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Message de retour lors de la recherche d'un membre inscrit */}
        {lookupFeedback && (
          <div
            role="status"
            data-testid="keypad-lookup-feedback"
            className={`rounded-xl p-3 flex items-start gap-2 text-xs font-semibold border ${
              lookupFeedback.type === 'error'
                ? 'bg-[#FEF2F2] dark:bg-[#2C1414] border-red-200 dark:border-red-900/60 text-[#991B1B] dark:text-[#FCA5A5]'
                : 'bg-[#F8FAFC] dark:bg-[#182126] border-slate-200/80 dark:border-slate-800 text-[#374151] dark:text-[#D1D5DB]'
            }`}
          >
            <AlertCircle
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                lookupFeedback.type === 'error' ? 'text-red-600 dark:text-[#FCA5A5]' : 'text-amber-700 dark:text-[#F4C430]'
              }`}
              aria-hidden="true"
            />
            <span className="leading-relaxed">{lookupFeedback.text}</span>
          </div>
        )}

        {/* Deux boutons actifs d'appel WebRTC P2P vers un membre AFRINEXIA */}
        <div className="pt-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            data-testid="keypad-audio-call-btn"
            onClick={() => void handleDialMember('audio')}
            disabled={searchingMode !== null}
            className="w-full py-3 px-4 min-h-[48px] bg-[#1B4D3E] hover:bg-[#14532d] disabled:opacity-60 text-white border border-[#1B4D3E] rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            {searchingMode === 'audio' ? (
              <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>Appel Audio AFRI CALL</span>
          </button>

          <button
            type="button"
            data-testid="keypad-video-call-btn"
            onClick={() => void handleDialMember('video')}
            disabled={searchingMode !== null}
            className="w-full py-3 px-4 min-h-[48px] bg-white dark:bg-[#182126] hover:bg-[#EBF7F0] dark:hover:bg-[#142920] disabled:opacity-60 text-[#1B4D3E] dark:text-[#F4C430] border border-slate-200/80 dark:border-slate-800 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            {searchingMode === 'video' ? (
              <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
            ) : (
              <Video className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>Appel Vidéo AFRI CALL</span>
          </button>
        </div>

        <p className="text-[11px] text-center text-[#4B5563] dark:text-[#9CA3AF] leading-relaxed">
          Composez le numéro d’un membre inscrit sur AFRINEXIA pour lancer directement un appel audio ou vidéo WebRTC vers son identifiant <span className="font-mono font-semibold text-[#111827] dark:text-[#F3F4F6]">AFRI-XXXXXX</span>.
        </p>
      </div>
    </section>
  );
}
