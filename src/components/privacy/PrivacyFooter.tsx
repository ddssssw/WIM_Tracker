import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface PrivacyFooterProps {
  onOpenPrivacy: () => void;
  noticeVersion?: string;
  compact?: boolean;
  className?: string;
}

export const PrivacyFooter: React.FC<PrivacyFooterProps> = ({
  onOpenPrivacy,
  noticeVersion,
  compact = false,
  className = '',
}) => {
  return (
    <footer
      className={`border-t border-[#EFE2E8] bg-white/80 text-xs text-[#6B5A62] ${
        compact ? 'px-4 py-2.5' : 'px-4 sm:px-6 lg:px-8 py-3'
      } ${className}`}
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-[#9E2556] shrink-0" />
          <span>
            Women in Mining (WIM) at Wits · POPIA Privacy &amp; Consent
            {noticeVersion ? ` · Notice ${noticeVersion}` : ''}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="font-semibold text-[#9E2556] hover:text-[#7F1D45] underline underline-offset-2 transition-colors"
          >
            Privacy
          </button>
        </div>
      </div>
    </footer>
  );
};
