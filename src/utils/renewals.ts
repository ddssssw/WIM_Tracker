import { RenewalBucket } from '../types/notification';
import { Sponsor } from '../types/sponsor';
import { formatZar, getDaysFromToday, getTodayIsoDate } from './formatters';

export interface RenewalSponsorItem {
  sponsor: Sponsor;
  renewalDate: string;
  daysUntilRenewal: number; // positive = future, negative = past due
  bucket: RenewalBucket;
}

export const RENEWAL_BUCKET_META: Record<
  RenewalBucket,
  { label: string; description: string; toneClass: string }
> = {
  overdue: {
    label: 'Overdue',
    description: 'Renewal date passed within the last 60 days — immediate outreach recommended.',
    toneClass: 'text-[#9E2556] bg-[#FDF0F5] border-[#F3D1DE]',
  },
  due_30: {
    label: 'Due in 30 days',
    description: 'Renewals coming up within the next 30 days.',
    toneClass: 'text-[#9A5B00] bg-[#FEF6E7] border-[#F4DDA8]',
  },
  due_60: {
    label: 'Due in 60 days',
    description: 'Renewals approaching within 31–60 days.',
    toneClass: 'text-[#352C30] bg-[#FAF5F7] border-[#E5D6DD]',
  },
  due_90: {
    label: 'Due in 90 days',
    description: 'Early-window renewals 61–90 days ahead.',
    toneClass: 'text-[#352C30] bg-white border-[#EFE2E8]',
  },
  lapsed: {
    label: 'Lapsed',
    description: 'More than 60 days past renewal — prime candidates for fresh cycle re-approach.',
    toneClass: 'text-[#594A51] bg-[#F3EFF1] border-[#DFD5DA]',
  },
};

export function classifyRenewalBucket(
  renewalDate: string,
  today: string = getTodayIsoDate()
): { bucket: RenewalBucket; daysUntilRenewal: number } | null {
  if (!renewalDate) return null;
  // getDaysFromToday returns positive when date is in the past
  const daysPast = getDaysFromToday(renewalDate, today);
  const daysUntilRenewal = -daysPast;

  if (daysUntilRenewal < -60) {
    return { bucket: 'lapsed', daysUntilRenewal };
  }
  if (daysUntilRenewal < 0) {
    return { bucket: 'overdue', daysUntilRenewal };
  }
  if (daysUntilRenewal <= 30) {
    return { bucket: 'due_30', daysUntilRenewal };
  }
  if (daysUntilRenewal <= 60) {
    return { bucket: 'due_60', daysUntilRenewal };
  }
  if (daysUntilRenewal <= 90) {
    return { bucket: 'due_90', daysUntilRenewal };
  }
  return null;
}

export function getRenewalItems(
  sponsors: Sponsor[],
  today: string = getTodayIsoDate()
): RenewalSponsorItem[] {
  const items: RenewalSponsorItem[] = [];
  for (const sponsor of sponsors) {
    if (sponsor.anonymised) continue;
    const renewalDate = sponsor.renewalDate?.trim() || '';
    if (!renewalDate) continue;
    const classified = classifyRenewalBucket(renewalDate, today);
    if (!classified) continue;
    items.push({
      sponsor,
      renewalDate,
      daysUntilRenewal: classified.daysUntilRenewal,
      bucket: classified.bucket,
    });
  }
  return items.sort((a, b) => a.daysUntilRenewal - b.daysUntilRenewal);
}

export function getDueRenewalsCount(
  sponsors: Sponsor[],
  today: string = getTodayIsoDate()
): number {
  return getRenewalItems(sponsors, today).filter(
    (item) =>
      item.bucket === 'overdue' ||
      item.bucket === 'due_30' ||
      item.bucket === 'due_60' ||
      item.bucket === 'due_90'
  ).length;
}

export const DEFAULT_RENEWAL_EMAIL_TEMPLATE = {
  subject: 'Thank you & {{cycle}} Partnership Renewal — Women in Mining at Wits',
  body: [
    'Dear {{contactPerson}},',
    '',
    'Thank you sincerely for {{companyName}}\u2019s generous support of {{amountConfirmed}} toward {{eventPurpose}} during our previous partnership cycle.',
    '',
    'As Women in Mining (WIM) at the University of the Witwatersrand launches our {{cycle}} society cycle, we would be honoured to welcome {{companyName}} back as a partner. Your contribution directly enables mining engineering student mentorship, safety site visits, and career readiness.',
    '',
    'Could we schedule a brief 15-minute call this month to share our {{cycle}} sponsorship prospectus and discuss how we can tailor your visibility and student engagement benefits?',
    '',
    'Warm regards,',
    '{{senderName}}',
    'Women in Mining (WIM) · School of Mining Engineering, Wits',
  ].join('\n'),
};

export function renderRenewalEmail(
  template: { subject: string; body: string },
  sponsor: Sponsor,
  cycle: string,
  senderName: string
): { subject: string; body: string; mailtoHref: string } {
  const vars: Record<string, string> = {
    '{{contactPerson}}': sponsor.contactPerson || 'Team',
    '{{companyName}}': sponsor.companyName,
    '{{eventPurpose}}': sponsor.eventPurpose || 'WIM student initiatives',
    '{{amountConfirmed}}': formatZar(sponsor.amountConfirmed || sponsor.amountRequested || 0),
    '{{cycle}}': cycle,
    '{{senderName}}': senderName || 'WIM Chairperson',
  };

  let subject = template.subject;
  let body = template.body;
  Object.entries(vars).forEach(([token, val]) => {
    subject = subject.split(token).join(val);
    body = body.split(token).join(val);
  });

  const mailtoHref = `mailto:${encodeURIComponent(sponsor.email || '')}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;

  return { subject, body, mailtoHref };
}
