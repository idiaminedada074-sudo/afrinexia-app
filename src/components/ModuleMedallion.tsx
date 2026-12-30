/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ModuleId } from '../utils/ecosystem';
import { OFFICIAL_LOGO_ASSET } from './OfficialLogo';

interface ModuleMedallionProps {
  id: ModuleId;
  size?: number;
  className?: string;
}

export const AFRI_AI_MEDALLION_ASSET = '/assets/aistudio/image_1cf47ef5__2__c9e48844.jpg';
export const AFRI_VOICE_MEDALLION_ASSET = '/assets/aistudio/image_bd5f194d__1__04055f10.jpg';
export const AFRI_CALL_MEDALLION_ASSET = '/assets/aistudio/image_8ded027f_962b1259.jpg';
export const AFRI_BUSINESS_MEDALLION_ASSET = '/assets/aistudio/image_b38e8f60_3cfaf525.jpg';

export function ModuleMedallion({ id, size = 96, className = '' }: ModuleMedallionProps) {
  let imgSrc = OFFICIAL_LOGO_ASSET;
  if (id === 'africa-ai') {
    imgSrc = AFRI_AI_MEDALLION_ASSET;
  } else if (id === 'africa-voice') {
    imgSrc = AFRI_VOICE_MEDALLION_ASSET;
  } else if (id === 'africa-call') {
    imgSrc = AFRI_CALL_MEDALLION_ASSET;
  } else if (id === 'africa-business') {
    imgSrc = AFRI_BUSINESS_MEDALLION_ASSET;
  }

  return (
    <div
      style={size === 96 ? undefined : { width: size, height: size }}
      className={`${size === 96 ? 'w-24 h-24' : ''} rounded-full relative overflow-hidden border-2 border-[#F4C430] shadow-md bg-[#14532d] shrink-0 flex items-center justify-center ${className}`}
    >
      <img
        src={imgSrc}
        alt=""
        loading="eager"
        decoding="async"
        className="w-full h-full object-cover object-top scale-[1.28] rounded-full"
      />
    </div>
  );
}
