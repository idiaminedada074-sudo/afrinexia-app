/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';

export const OFFICIAL_LOGO_ASSET =
  '/assets/aistudio/RUID97ed231cde8a42af88e739ada67289d3_26d551ee.jpg';

interface OfficialLogoSymbolProps {
  customLogo?: string | null;
  size?: number;
  className?: string;
}

/**
 * Renders strictly the circular official emblem of AFRINEXIA:
 * Official round emblem centered cleanly inside a crisp circle (always visible,
 * including when Mode Eco-Data is active), or the administrator's custom logo.
 */
export function OfficialLogoSymbol({
  customLogo,
  size = 36,
  className = '',
}: OfficialLogoSymbolProps) {
  const [useDefaultFallback, setUseDefaultFallback] = useState(false);

  useEffect(() => {
    setUseDefaultFallback(false);
  }, [customLogo]);

  const activeSrc =
    customLogo && !useDefaultFallback ? customLogo : OFFICIAL_LOGO_ASSET;
  const isCustomActive = Boolean(customLogo && !useDefaultFallback);

  return (
    <div
      data-official-logo="true"
      style={{ width: size, height: size }}
      className={`official-logo-always-visible rounded-full bg-white border border-[#DCE6E0] flex items-center justify-center shrink-0 shadow-xs overflow-hidden ${className}`}
    >
      <img
        src={activeSrc}
        alt="Symbole officiel AFRINEXIA"
        loading="eager"
        decoding="sync"
        onError={() => {
          if (isCustomActive) {
            setUseDefaultFallback(true);
          }
        }}
        className={
          isCustomActive
            ? 'official-logo-img w-full h-full object-cover object-center rounded-full'
            : 'official-logo-img w-full h-full object-contain object-center scale-[1.26] rounded-full'
        }
      />
    </div>
  );
}

interface OfficialLogoProps {
  className?: string;
  customLogo?: string | null;
  compact?: boolean;
  variant?: 'full' | 'symbol';
  size?: number;
  theme?: 'light' | 'dark';
  asHeading?: boolean;
}

export function OfficialLogo({
  className = '',
  customLogo,
  compact = false,
  variant = 'full',
  size = 40,
  theme = 'light',
  asHeading = false,
}: OfficialLogoProps) {
  if (variant === 'symbol') {
    return <OfficialLogoSymbol customLogo={customLogo} size={size} className={className} />;
  }

  const isDark = theme === 'dark';
  const TitleTag = asHeading ? 'h1' : 'span';

  return (
    <div
      className={`${
        isDark
          ? 'bg-white/5 border border-[#d97706]/60'
          : 'bg-white border border-[#DCE6E0]'
      } rounded-2xl p-2.5 sm:px-4 sm:py-3 flex items-center gap-3 shadow-xs ${className}`}
    >
      <OfficialLogoSymbol
        customLogo={customLogo}
        size={size}
        className={isDark ? 'border-[#d97706]/80' : ''}
      />
      {!compact && (
        <div className="min-w-0">
          <TitleTag
            className={`font-sans tracking-tight block ${
              asHeading
                ? 'text-2xl sm:text-3xl font-bold leading-tight'
                : 'text-lg sm:text-xl font-bold leading-snug'
            } ${isDark ? 'text-white' : 'text-[#14532d]'}`}
          >
            AFRINEXIA
          </TitleTag>
          <span
            className={`text-xs font-normal block mt-1 leading-relaxed ${
              isDark ? 'text-[#fcd34d]' : 'text-[#4B5563]'
            }`}
          >
            L’intelligence qui relie l’Afrique et le monde — Ensemble vers la réussite
          </span>
        </div>
      )}
    </div>
  );
}
