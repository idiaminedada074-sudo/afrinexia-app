import { useState } from 'react';
import { Delete, Info, Lock, Phone, RotateCcw } from 'lucide-react';
import {
  COUNTRY_DIAL_CODES,
  formatDialPadNumber,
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

export function AfriCallKeypadTab() {
  const [dialCode, setDialCode] = useState<string>('+242');
  const [localDigits, setLocalDigits] = useState<string>('');

  const handlePressDigit = (digit: string) => {
    setLocalDigits((prev) => (prev.length >= 15 ? prev : `${prev}${digit}`));
  };

  const handleBackspace = () => {
    setLocalDigits((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setLocalDigits('');
  };

  const formattedNumber = formatDialPadNumber(dialCode, localDigits);

  return (
    <section
      aria-labelledby="afri-call-keypad-heading"
      data-testid="afri-call-keypad-panel"
      className="bg-white border border-[#DCE6E0] rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EDE8] pb-3">
        <div className="flex items-center gap-2">
          <Phone className="w-4 h-4 text-[#14532d]" aria-hidden="true" />
          <h3
            id="afri-call-keypad-heading"
            className="font-display text-base font-bold text-[#111827]"
          >
            Clavier Téléphone (+242)
          </h3>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-bold">
          Bientôt disponible
        </span>
      </div>

      {/* Bandeau d'information officiel Étape 3 */}
      <div
        role="note"
        data-testid="keypad-etape3-banner"
        className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-amber-950"
      >
        <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="font-semibold leading-relaxed">
          Appels vers mobiles MTN/Airtel et fixes internationaux — Activation prévue à l&apos;Étape 3 avec AFRI PAY (facturation en FCFA)
        </p>
      </div>

      <div className="max-w-md mx-auto space-y-4">
        {/* Sélecteur d'indicatif international */}
        <div className="space-y-1.5">
          <label
            htmlFor="keypad-country-select"
            className="block text-xs font-bold text-[#374151]"
          >
            Indicatif international
          </label>
          <select
            id="keypad-country-select"
            data-testid="keypad-country-select"
            value={dialCode}
            onChange={(e) => setDialCode(e.target.value)}
            className="w-full px-3.5 py-2.5 min-h-[44px] bg-[#F8FAFC] border border-[#DCE6E0] focus:border-[#0B5D3B] focus:outline-none rounded-xl text-sm font-bold text-[#111827]"
          >
            {COUNTRY_DIAL_CODES.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.code} — {opt.country}
              </option>
            ))}
          </select>
        </div>

        {/* Écran d'affichage du numéro composé */}
        <div className="bg-[#F8FAFC] border-2 border-[#DCE6E0] rounded-2xl px-4 py-3 flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
              Numéro international (Brazzaville / Congo par défaut)
            </span>
            <p
              data-testid="keypad-number-display"
              className="font-mono-num text-xl sm:text-2xl font-extrabold text-[#111827] tracking-wide truncate"
            >
              {formattedNumber}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="keypad-backspace-btn"
              onClick={handleBackspace}
              disabled={!localDigits}
              aria-label="Effacer le dernier chiffre"
              className="p-2.5 min-h-[40px] min-w-[40px] bg-white hover:bg-gray-100 disabled:opacity-40 text-[#374151] border border-[#DCE6E0] rounded-xl inline-flex items-center justify-center cursor-pointer"
            >
              <Delete className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-testid="keypad-clear-btn"
              onClick={handleClear}
              disabled={!localDigits}
              aria-label="Effacer le numéro"
              className="p-2.5 min-h-[40px] min-w-[40px] bg-white hover:bg-gray-100 disabled:opacity-40 text-[#374151] border border-[#DCE6E0] rounded-xl inline-flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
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
              className="min-h-[56px] bg-[#F8FAFC] hover:bg-[#EBF7F0] active:bg-[#D1FAE5] border border-[#DCE6E0] rounded-2xl flex flex-col items-center justify-center cursor-pointer shadow-2xs"
            >
              <span className="font-mono-num text-xl font-extrabold text-[#111827] leading-none">
                {item.digit}
              </span>
              {item.sub && (
                <span className="text-[10px] font-bold text-[#6B7280] tracking-widest mt-1">
                  {item.sub}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Bouton d'appel GSM volontairement désactivé jusqu'à l'Étape 3 */}
        <div className="pt-1 flex flex-col items-center gap-2">
          <button
            type="button"
            disabled
            data-testid="gsm-call-disabled-btn"
            aria-disabled="true"
            className="w-full py-3 px-4 min-h-[48px] bg-gray-200 text-gray-600 border border-gray-300 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-not-allowed opacity-85"
          >
            <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Appeler via passerelle GSM / Mobile</span>
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold">
              Bientôt disponible
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
