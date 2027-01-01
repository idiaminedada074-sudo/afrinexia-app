import {
  Mic,
  PhoneCall,
  Briefcase,
  Wallet,
  Landmark,
  Newspaper,
  MapPin,
  GraduationCap,
  Users,
  Network,
  ShieldCheck,
} from 'lucide-react';
import type { ModuleId } from '../utils/ecosystem';

export const AFRI_IA_ICON_ASSET = '/assets/aistudio/image_1cf47ef5__2__c9e48844.jpg';

export function ModuleIcon({ id, className = 'w-5 h-5' }: { id: ModuleId; className?: string }) {
  switch (id) {
    case 'africa-ai':
      return (
        <span
          data-afri-ia-badge="true"
          className={`${className} official-logo-always-visible rounded-full overflow-hidden border border-[#d97706]/80 bg-[#14532d] inline-flex items-center justify-center shrink-0`}
          aria-hidden="true"
        >
          <img
            src={AFRI_IA_ICON_ASSET}
            alt="AFRI IA"
            loading="eager"
            decoding="async"
            className="official-logo-img w-full h-full object-cover object-top scale-[1.30] rounded-full"
          />
        </span>
      );
    case 'africa-voice':
      return <Mic className={className} aria-hidden="true" />;
    case 'africa-call':
      return <PhoneCall className={className} aria-hidden="true" />;
    case 'africa-business':
      return <Briefcase className={className} aria-hidden="true" />;
    case 'africa-pay':
      return <Wallet className={className} aria-hidden="true" />;
    case 'africa-culture':
      return <Landmark className={className} aria-hidden="true" />;
    case 'africa-news':
      return <Newspaper className={className} aria-hidden="true" />;
    case 'africa-map':
      return <MapPin className={className} aria-hidden="true" />;
    case 'africa-learn':
      return <GraduationCap className={className} aria-hidden="true" />;
    case 'africa-community':
      return <Users className={className} aria-hidden="true" />;
    case 'africa-connect':
      return <Network className={className} aria-hidden="true" />;
    case 'africa-management':
      return <ShieldCheck className={className} aria-hidden="true" />;
  }
}
