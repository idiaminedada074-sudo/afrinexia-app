/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ModuleId } from '../utils/ecosystem';
import { OFFICIAL_LOGO_ASSET } from './OfficialLogo';

interface ModuleMedallionProps {
  id: ModuleId;
  size?: number;
  sizeClassName?: string;
  className?: string;
}

export const AFRI_AI_MEDALLION_ASSET = '/assets/aistudio/image_1cf47ef5__2__c9e48844.jpg';
export const AFRI_VOICE_MEDALLION_ASSET = '/assets/aistudio/image_bd5f194d__1__04055f10.jpg';
export const AFRI_CALL_MEDALLION_ASSET = '/assets/aistudio/image_8ded027f_962b1259.jpg';
export const AFRI_BUSINESS_MEDALLION_ASSET = '/assets/aistudio/image_b38e8f60_3cfaf525.jpg';
export const AFRI_PAY_MEDALLION_ASSET = '/assets/aistudio/image_a14f0f1_828df859.jpg';
export const AFRI_CULTURE_MEDALLION_ASSET = '/assets/aistudio/image_1440e705_d326da93.jpg';
export const AFRI_NEWS_MEDALLION_ASSET = '/assets/aistudio/image_5b0275a5_c8136577.jpg';
export const AFRI_LEARN_MEDALLION_ASSET = '/assets/aistudio/image_65a57607_1fe1f1d8.jpg';
export const AFRI_CONNECT_MEDALLION_ASSET = '/assets/aistudio/image_f169c776_68f092ed.jpg';
export const AFRI_COMMUNITY_MEDALLION_ASSET = '/assets/aistudio/image_2e88c8b7-1_e66ca9ea.jpg';
export const AFRI_MAP_MEDALLION_ASSET = '/assets/aistudio/image_9784e94e_3bd64d51.jpg';
export const AFRI_MANAGEMENT_MEDALLION_ASSET = '/assets/aistudio/image_da8b1304_a36ca9bb.jpg';

export function ModuleMedallion({ id, size = 96, sizeClassName, className = '' }: ModuleMedallionProps) {
  let imgSrc = OFFICIAL_LOGO_ASSET;
  if (id === 'africa-ai') {
    imgSrc = AFRI_AI_MEDALLION_ASSET;
  } else if (id === 'africa-voice') {
    imgSrc = AFRI_VOICE_MEDALLION_ASSET;
  } else if (id === 'africa-call') {
    imgSrc = AFRI_CALL_MEDALLION_ASSET;
  } else if (id === 'africa-business') {
    imgSrc = AFRI_BUSINESS_MEDALLION_ASSET;
  } else if (id === 'africa-pay') {
    imgSrc = AFRI_PAY_MEDALLION_ASSET;
  } else if (id === 'africa-culture') {
    imgSrc = AFRI_CULTURE_MEDALLION_ASSET;
  } else if (id === 'africa-news') {
    imgSrc = AFRI_NEWS_MEDALLION_ASSET;
  } else if (id === 'africa-map') {
    imgSrc = AFRI_MAP_MEDALLION_ASSET;
  } else if (id === 'africa-learn') {
    imgSrc = AFRI_LEARN_MEDALLION_ASSET;
  } else if (id === 'africa-community') {
    imgSrc = AFRI_COMMUNITY_MEDALLION_ASSET;
  } else if (id === 'africa-connect') {
    imgSrc = AFRI_CONNECT_MEDALLION_ASSET;
  } else if (id === 'africa-management') {
    imgSrc = AFRI_MANAGEMENT_MEDALLION_ASSET;
  }

  const positionClass =
    id === 'africa-learn' || id === 'africa-management'
      ? 'object-center scale-[1.30]'
      : 'object-top scale-[1.28]';

  return (
    <div
      style={sizeClassName || size === 96 ? undefined : { width: size, height: size }}
      className={`official-logo-always-visible aspect-square shrink-0 ${sizeClassName ? sizeClassName : size === 96 ? 'w-24 h-24' : ''} rounded-full relative overflow-hidden border-2 border-[#F4C430] shadow-md bg-[#14532d] flex items-center justify-center ${className}`}
    >
      <img
        src={imgSrc}
        alt=""
        loading="eager"
        decoding="async"
        className={`official-logo-img w-full h-full aspect-square object-cover ${positionClass} rounded-full`}
      />
    </div>
  );
}
