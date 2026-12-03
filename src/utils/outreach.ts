import { Sponsor } from '../types/sponsor';
import { formatZar } from './formatters';

export type EmailTemplateKey = 'initial_pitch' | 'follow_up' | 'payment_details';

export interface EmailTemplateOption {
  key: EmailTemplateKey;
  label: string;
}

export const EMAIL_TEMPLATE_OPTIONS: EmailTemplateOption[] = [
  { key: 'initial_pitch', label: 'Initial sponsorship pitch' },
  { key: 'follow_up', label: 'Polite follow-up' },
  { key: 'payment_details', label: 'MOU & EFT follow-up' },
];

/**
 * Generates a mailto: URL pre-filled with a Wits Women in Mining outreach template.
 */
export function buildSponsorMailtoUrl(
  sponsor: Sponsor,
  template: EmailTemplateKey,
  senderName: string
): string {
  const recipient = sponsor.email.trim();
  const greetingName = sponsor.contactPerson.trim() || 'Team';
  const eventName = sponsor.eventPurpose.trim() || 'Wits Women in Mining 2026 initiatives';
  const askText =
    sponsor.amountRequested > 0
      ? `our proposed contribution of ${formatZar(sponsor.amountRequested)}`
      : 'a sponsorship partnership';

  let subject = '';
  let body = '';

  if (template === 'initial_pitch') {
    subject = `Partnership Opportunity: Women in Mining at Wits — ${eventName}`;
    body = [
      `Dear ${greetingName},`,
      '',
      `I hope this email finds you well. On behalf of Women in Mining (WIM) at the University of the Witwatersrand, I am reaching out to invite ${sponsor.companyName} to partner with us for ${eventName}.`,
      '',
      `Our student society supports and empowers future women leaders in mining engineering and geology through industry mentorship, technical workshops, and networking events. We would be honoured to discuss ${askText} and how we can profile ${sponsor.companyName} among Wits mining students.`,
      '',
      'Please let us know if you have 15 minutes this week or next for a brief call.',
      '',
      'Warm regards,',
      senderName,
      'Women in Mining (WIM) · University of the Witwatersrand',
    ].join('\n');
  } else if (template === 'follow_up') {
    subject = `Following up: Wits Women in Mining × ${sponsor.companyName}`;
    body = [
      `Dear ${greetingName},`,
      '',
      `I hope your week is going well. I am gently following up on our sponsorship proposal for ${eventName} sent to ${sponsor.companyName}.`,
      '',
      'Please let us know if your team needs any additional details, our society constitution, or a short call to discuss alignment with your CSI or graduate recruitment goals.',
      '',
      'Warm regards,',
      senderName,
      'Women in Mining (WIM) · University of the Witwatersrand',
    ].join('\n');
  } else {
    const confirmedText =
      sponsor.amountConfirmed > 0 ? ` (${formatZar(sponsor.amountConfirmed)})` : '';
    subject = `MOU & EFT Details: Wits Women in Mining — ${eventName}`;
    body = [
      `Dear ${greetingName},`,
      '',
      `Thank you once again for ${sponsor.companyName}'s generous commitment${confirmedText} toward ${eventName}.`,
      '',
      'We are checking in on the signed MOU / invoice processing and are happy to resend the Wits University banking confirmation letter or vendor registration documents if needed.',
      '',
      'Warm regards,',
      senderName,
      'Women in Mining (WIM) · University of the Witwatersrand',
    ].join('\n');
  }

  const params = new URLSearchParams({
    subject,
    body,
  });

  return `mailto:${encodeURIComponent(recipient)}?${params.toString().replace(/\+/g, '%20')}`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Generates and downloads an .ics calendar reminder for a sponsor's next follow-up date.
 */
export function downloadFollowUpIcs(sponsor: Sponsor): void {
  if (!sponsor.nextFollowUpDate) return;

  const dateCompact = sponsor.nextFollowUpDate.replace(/-/g, '');
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const summary = `WIM Follow-up: ${sponsor.companyName}`;

  const detailLines = [
    sponsor.eventPurpose ? `Event: ${sponsor.eventPurpose}` : '',
    sponsor.contactPerson ? `Contact: ${sponsor.contactPerson}` : '',
    sponsor.email ? `Email: ${sponsor.email}` : '',
    sponsor.phone ? `Phone: ${sponsor.phone}` : '',
    sponsor.amountRequested > 0 ? `Requested: ${formatZar(sponsor.amountRequested)}` : '',
    sponsor.notes ? `Notes: ${sponsor.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WIM Sponsor Tracker//Wits//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:wim-followup-${sponsor.id}-${dateCompact}@wimwits`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART:${dateCompact}T090000`,
    `DTEND:${dateCompact}T093000`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(detailLines || 'Follow up with prospective WIM sponsor.')}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(summary)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([icsLines.join('\r\n')], {
    type: 'text/calendar;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const slug = sponsor.companyName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  link.setAttribute('download', `wim-followup-${slug || 'sponsor'}-${sponsor.nextFollowUpDate}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
