import { PublicApplicationPage } from '../../pages/mentorship/PublicApplicationPage';
import { PublicApplicationReceipt } from '../../types/mentorship';

interface MentorshipApplicationModalProps {
  open: boolean;
  activeCycle: string;
  onClose: () => void;
  onSubmitted?: (receipt: PublicApplicationReceipt) => void;
}

export function MentorshipApplicationModal({
  open,
  activeCycle,
  onClose,
  onSubmitted,
}: MentorshipApplicationModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-[#171315]/30 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Public mentorship application preview"
    >
      <PublicApplicationPage
        isPreview
        cycleOverride={activeCycle}
        onBack={onClose}
        onSubmitted={onSubmitted}
      />
    </div>
  );
}
