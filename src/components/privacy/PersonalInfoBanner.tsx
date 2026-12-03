import React from 'react';
import { Lock } from 'lucide-react';

interface PersonalInfoBannerProps {
  compact?: boolean;
  className?: string;
}

export const PersonalInfoBanner: React.FC<PersonalInfoBannerProps> = ({
  compact = false,
  className = '',
}) => {
  return (
    <div
      className={`rounded-lg border border-[#EFE2E8] bg-[#FAF5F7] text-[#5D4C54] flex items-center gap-2 ${
        compact ? 'px-3 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
      } ${className}`}
    >
      <Lock className="w-3.5 h-3.5 text-[#9E2556] shrink-0" />
      <span>Personal information. Use only for WIM purposes.</span>
    </div>
  );
};
