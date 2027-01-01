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
  sizeClassName?: string;
  className?: string;
}

function isValidCustomLogo(value?: string | null): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
}

/**
 * Renders strictly the circular official emblem of AFRINEXIA:
 * Official round emblem centered cleanly inside a crisp circle (always visible,
 * including when Mode Eco-Data is active), or the administrator's custom logo.
 */
export function OfficialLogoSymbol({
  customLogo,
  size = 36,
  sizeClassName,
  className = '',
}: OfficialLogoSymbolProps) {
  const [useDefaultFallback, setUseDefaultFallback] = useState(false);

  useEffect(() => {
    setUseDefaultFallback(false);
  }, [customLogo]);

  const hasValidCustom = isValidCustomLogo(customLogo) && !useDefaultFallback;
  const activeSrc = hasValidCustom ? customLogo!.trim() : OFFICIAL_LOGO_ASSET;

  return (
    <div
      data-official-logo="true"
      style={sizeClassName ? undefined : { width: size, height: size }}
      className={`official-logo-always-visible ${sizeClassName || ''} rounded-full bg-[#14532d] border border-[#d97706]/80 flex items-center justify-center shrink-0 shadow-xs overflow-hidden ${className}`}
    >
      <img
        src={activeSrc}
        alt="Symbole officiel AFRINEXIA"
        loading="eager"
        decoding="async"
        onError={() => {
          if (hasValidCustom) {
            setUseDefaultFallback(true);
          }
        }}
        onLoad={(e) => {
          if (hasValidCustom && e.currentTarget.naturalWidth === 0) {
            setUseDefaultFallback(true);
          }
        }}
        className={
          hasValidCustom
            ? 'official-logo-img w-full h-full object-cover object-center rounded-full'
            : 'official-logo-img w-full h-full object-cover object-center scale-[1.30] rounded-full'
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
      } rounded-2xl p-3 sm:px-5 sm:py-4 flex flex-col max-w-full min-w-0 overflow-hidden shadow-xs ${className}`}
    >
      <div className="flex items-center gap-2.5 sm:gap-3 w-full min-w-0">
        <OfficialLogoSymbol
          customLogo={customLogo}
          size={size}
          sizeClassName={asHeading ? 'w-12 h-12 min-[380px]:w-14 min-[380px]:h-14 sm:w-20 sm:h-20' : undefined}
          className={isDark ? 'border-[#d97706]' : 'border-[#d97706]/70'}
        />
        {!compact && (
          <TitleTag
            className={`flex-1 min-w-0 font-sans tracking-normal sm:tracking-wide whitespace-nowrap leading-tight ${
              asHeading
                ? 'text-[clamp(15px,5vw,20px)] sm:text-2xl font-bold'
                : 'text-[clamp(15px,4.8vw,20px)] sm:text-xl font-bold'
            } ${isDark ? 'text-white' : 'text-[#14532d]'}`}
          >
            AFRINEXIA
          </TitleTag>
        )}
      </div>
      {!compact && (
        <span
          className={`w-full mt-3 text-xs sm:text-sm font-normal block leading-relaxed break-words ${
            isDark ? 'text-[#fcd34d]' : 'text-[#4B5563]'
          }`}
        >
          L’intelligence qui relie l’Afrique et le monde — Ensemble vers la réussite
        </span>
      )}
    </div>
  );
}
