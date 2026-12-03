import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { ROLE_CHECKLISTS } from '../services/helpService';
import { COMMITTEE_ROLES, CommitteeRole } from '../types/auth';
import { CycleHelpContent } from '../types/helpFeedback';
import { MentorshipSettings } from '../types/mentorship';
import {
  AnonymisedProgrammeStats,
  MentorshipImpactReportData,
  SponsorImpactReport,
} from '../types/report';
import { formatDisplayDate, formatZar, getTodayIsoDate } from './formatters';

function renderMentorshipImpactPage(
  doc: jsPDF,
  data: MentorshipImpactReportData,
  subtitlePrefix = 'Mentorship Programme Impact Report'
): void {
  const pageWidth = 210;
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 18;

  // Branded WIM Rose Header Band
  doc.setFillColor(184, 50, 104);
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('WOMEN IN MINING (WIM) AT WITS', margin, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `${subtitlePrefix} · Cycle ${data.cycle} · School of Mining Engineering`,
    margin,
    19
  );

  y = 38;

  doc.setTextColor(23, 19, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`Mentorship Impact Summary (${data.cycle})`, margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(115, 102, 107);
  doc.text(
    `POPIA anonymised report — excludes ${data.excludedByConsentCount} non-consented participant(s); groups smaller than 3 are hidden.`,
    margin,
    y
  );
  y += 8;

  // KPI Grid
  doc.setFillColor(250, 245, 247);
  doc.setDrawColor(239, 226, 232);
  doc.roundedRect(margin, y, contentWidth, 20, 2, 2, 'FD');

  const cols = [
    { label: 'MENTORS (OPTED IN)', val: String(data.totalMentors) },
    { label: 'MENTEES (OPTED IN)', val: String(data.totalMentees) },
    { label: 'PAIRINGS MADE', val: String(data.pairingsMade) },
    { label: 'TOTAL CHECK-INS', val: String(data.totalCheckIns) },
    { label: 'AVG / PAIR', val: String(data.averageCheckInsPerPair) },
  ];
  const colW = contentWidth / cols.length;
  cols.forEach((col, i) => {
    const cx = margin + 4 + i * colW;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(158, 37, 86);
    doc.text(col.label, cx, y + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(23, 19, 21);
    doc.text(col.val, cx, y + 14.5);
  });
  y += 26;

  // Editable Executive Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(158, 37, 86);
  doc.text('Programme Summary', margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(40, 34, 37);
  const summaryLines = doc.splitTextToSize(data.config.executiveSummary || '—', contentWidth);
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 4.5 + 6;

  // Survey Rating Averages
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(158, 37, 86);
  doc.text(
    `Participant Survey Averages (${data.surveyResponseCount} consented response${
      data.surveyResponseCount === 1 ? '' : 's'
    })`,
    margin,
    y
  );
  y += 5.5;

  doc.setFillColor(253, 240, 245);
  doc.setDrawColor(229, 184, 203);
  doc.roundedRect(margin, y, contentWidth, 16, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(23, 19, 21);
  if (data.surveyResponseCount === 0) {
    doc.text('No consented cycle survey responses submitted yet.', margin + 4, y + 9.5);
  } else {
    doc.text(
      `Overall: ${data.surveyAverages.overallSatisfaction}/5   |   Mentor Support: ${data.surveyAverages.mentorSupport}/5   |   Communication: ${data.surveyAverages.communication}/5   |   Goals Progress: ${data.surveyAverages.goalsProgress}/5`,
      margin + 4,
      y + 9.5
    );
  }
  y += 22;

  // Year & Field Breakdowns (Groups < 3 hidden)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(158, 37, 86);
  doc.text('Participant Breakdown (Counts Only · Groups < 3 Hidden)', margin, y);
  y += 5;

  const yearText =
    data.yearBreakdown.length > 0
      ? data.yearBreakdown.map((b) => `${b.label}: ${b.count}`).join('   ·   ')
      : 'No stage/year group with 3+ opted-in participants yet.';
  const fieldText =
    data.fieldBreakdown.length > 0
      ? data.fieldBreakdown.map((b) => `${b.label}: ${b.count}`).join('   ·   ')
      : 'No field/discipline group with 3+ opted-in participants yet.';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(56, 48, 52);
  doc.text('By stage / year:', margin, y);
  doc.setFont('helvetica', 'normal');
  const yrLines = doc.splitTextToSize(
    `${yearText}${
      data.hiddenYearGroupCount > 0
        ? ` (${data.hiddenYearGroupCount} smaller group${
            data.hiddenYearGroupCount === 1 ? '' : 's'
          } <3 hidden)`
        : ''
    }`,
    contentWidth - 30
  );
  doc.text(yrLines, margin + 30, y);
  y += yrLines.length * 4.2 + 2.5;

  doc.setFont('helvetica', 'bold');
  doc.text('By discipline:', margin, y);
  doc.setFont('helvetica', 'normal');
  const fdLines = doc.splitTextToSize(
    `${fieldText}${
      data.hiddenFieldGroupCount > 0
        ? ` (${data.hiddenFieldGroupCount} smaller group${
            data.hiddenFieldGroupCount === 1 ? '' : 's'
          } <3 hidden)`
        : ''
    }`,
    contentWidth - 30
  );
  doc.text(fdLines, margin + 30, y);
  y += fdLines.length * 4.2 + 6;

  // Anonymised Quotes (Opt-in only)
  if (data.anonymisedQuotes.length > 0 && y < 245) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(158, 37, 86);
    doc.text('Anonymised Participant Reflections (Opted-in Quotes)', margin, y);
    y += 5;

    for (const q of data.anonymisedQuotes.slice(0, 3)) {
      if (y > 250) break;
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(40, 34, 37);
      const qLines = doc.splitTextToSize(`“${q.quote}”`, contentWidth - 4);
      doc.text(qLines, margin + 2, y);
      y += qLines.length * 4.1;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(115, 102, 107);
      doc.text(`— ${q.roleLabel}`, margin + 2, y);
      y += 5.5;
    }
    y += 2;
  }

  // Sponsor Thank-You Note
  if (y < 268) {
    doc.setDrawColor(239, 226, 232);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(158, 37, 86);
    doc.text('Thank You to Our Sponsors', margin, y);
    y += 4.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(56, 48, 52);
    const tyLines = doc.splitTextToSize(data.config.sponsorThankYou || '', contentWidth);
    doc.text(tyLines, margin, y);
  }

  doc.setFontSize(8);
  doc.setTextColor(133, 120, 126);
  doc.text(
    `Generated on ${formatDisplayDate(getTodayIsoDate())} · Women in Mining (WIM), Wits SMES`,
    margin,
    287
  );
}

function buildImpactReportPdfDoc(
  report: SponsorImpactReport,
  stats: AnonymisedProgrammeStats | null,
  attachedMentorshipImpact?: MentorshipImpactReportData | null
): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 18;

  // Branded WIM Rose Header Band
  doc.setFillColor(184, 50, 104); // #B83268
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('WOMEN IN MINING (WIM) AT WITS', margin, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Sponsor Impact Summary · Cycle ${report.cycle} · School of Mining Engineering`,
    margin,
    19
  );

  y = 38;

  // Sponsor Title & Metadata
  doc.setTextColor(23, 19, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(report.sponsorName, margin, y);
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(102, 91, 96);
  doc.text(
    `Tier: ${report.sponsorshipTier}  |  Contribution: ${formatZar(report.amountContributed)}  |  Event(s): ${report.eventsSupported}`,
    margin,
    y,
    { maxWidth: contentWidth }
  );
  y += 10;

  // Subtle summary box
  doc.setFillColor(250, 245, 247);
  doc.setDrawColor(239, 226, 232);
  doc.roundedRect(margin, y, contentWidth, 18, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(158, 37, 86);
  doc.text('CONTRIBUTION (ZAR)', margin + 4, y + 6);
  doc.text('SPONSORSHIP TIER', margin + 62, y + 6);
  doc.text('REPORT STATUS', margin + 122, y + 6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(23, 19, 21);
  doc.text(formatZar(report.amountContributed), margin + 4, y + 13);
  doc.text(report.sponsorshipTier, margin + 62, y + 13);
  doc.text(report.status, margin + 122, y + 13);

  y += 26;

  // Impact Statement
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(158, 37, 86);
  doc.text('Impact Statement', margin, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(40, 34, 37);
  const impactLines = doc.splitTextToSize(report.impactStatement || '—', contentWidth);
  doc.text(impactLines, margin, y);
  y += impactLines.length * 4.8 + 6;

  // Deliverables Promised vs Delivered
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(158, 37, 86);
  doc.text('Deliverables Promised vs. Delivered', margin, y);
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  for (const item of report.deliverablesChecklist) {
    if (y > 255) break;
    const prefix = item.delivered ? '[Delivered]' : '[Pending]  ';
    doc.setTextColor(
      item.delivered ? 33 : 115,
      item.delivered ? 94 : 102,
      item.delivered ? 64 : 107
    );
    doc.setFont('helvetica', 'bold');
    doc.text(prefix, margin, y);
    doc.setTextColor(23, 19, 21);
    doc.setFont('helvetica', 'normal');
    const labelLines = doc.splitTextToSize(item.label, contentWidth - 26);
    doc.text(labelLines, margin + 24, y);
    y += labelLines.length * 4.5 + 1.5;
  }

  y += 5;

  // Optional Anonymised Programme Stats
  if (report.includeProgrammeStats && stats && y < 235) {
    doc.setFillColor(253, 240, 245);
    doc.setDrawColor(229, 184, 203);
    doc.roundedRect(margin, y, contentWidth, 24, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(158, 37, 86);
    doc.text(`Anonymised Programme Reach (${report.cycle})`, margin + 4, y + 6.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(23, 19, 21);
    doc.text(
      `Mentors: ${stats.totalMentors}    |    Mentees: ${stats.totalMentees}    |    Active Pairings: ${stats.activePairings}    |    Events Held: ${stats.eventsHeld}`,
      margin + 4,
      y + 13.5
    );
    doc.setFontSize(7.5);
    doc.setTextColor(115, 102, 107);
    doc.text(
      'Counts only — strictly anonymised under POPIA with zero personal participant details.',
      margin + 4,
      y + 19.5
    );
    y += 30;
  }

  // Optional Photos (up to 2 side-by-side thumbnails on single page)
  if (report.includePhotos && report.photos.length > 0 && y < 228) {
    const visiblePhotos = report.photos.slice(0, 2);
    const thumbW = 56;
    const thumbH = 34;
    let x = margin;
    for (const photo of visiblePhotos) {
      try {
        const format = photo.dataUrl.includes('image/png') ? 'PNG' : 'JPEG';
        doc.addImage(photo.dataUrl, format, x, y, thumbW, thumbH);
        doc.setFontSize(7.5);
        doc.setTextColor(102, 91, 96);
        doc.text(photo.caption || photo.fileName, x, y + thumbH + 3.5, { maxWidth: thumbW });
      } catch {
        // skip unsupported image format gracefully
      }
      x += thumbW + 6;
    }
    y += thumbH + 10;
  }

  // Thank-You Message from Chairperson
  if (y < 258) {
    doc.setDrawColor(239, 226, 232);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(158, 37, 86);
    doc.text('Message from the WIM Chairperson', margin, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(56, 48, 52);
    const tyLines = doc.splitTextToSize(report.thankYouMessage || '', contentWidth);
    doc.text(tyLines, margin, y);
  }

  // Footer Page 1
  doc.setFontSize(8);
  doc.setTextColor(133, 120, 126);
  doc.text(
    `Generated on ${formatDisplayDate(getTodayIsoDate())} · Women in Mining (WIM), Wits SMES`,
    margin,
    287
  );

  // Optional Attached Mentorship Impact Report on Page 2
  if (report.attachedMentorshipCycle && attachedMentorshipImpact) {
    doc.addPage();
    renderMentorshipImpactPage(
      doc,
      attachedMentorshipImpact,
      'Attached Mentorship Impact Summary'
    );
  }

  return doc;
}

export function downloadSponsorReportPdf(
  report: SponsorImpactReport,
  stats: AnonymisedProgrammeStats | null,
  attachedMentorshipImpact?: MentorshipImpactReportData | null
): void {
  const doc = buildImpactReportPdfDoc(
    report,
    report.includeProgrammeStats ? stats : null,
    attachedMentorshipImpact
  );
  const safeName = report.sponsorName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`wim-impact-report-${safeName}-${report.cycle.replace('/', '-')}.pdf`);
}

export function downloadMentorshipImpactPdf(data: MentorshipImpactReportData): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  renderMentorshipImpactPage(doc, data);
  doc.save(`wim-mentorship-impact-report-${data.cycle.replace('/', '-')}.pdf`);
}

export function downloadQuickGuidePdf(): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 18;

  doc.setFillColor(184, 50, 104);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('WIM MENTORSHIP — HOW TO CHECK IN (QUICK GUIDE)', margin, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Women in Mining (WIM) · School of Mining Engineering, Wits', margin, 19);

  y = 36;
  const blocks = [
    {
      title: '1. Four simple steps for every catch-up',
      body: 'Step 1 — Meet with your mentor/mentee (in person on campus, WhatsApp, or call).\nStep 2 — Sign in to the WIM Mentorship Portal and tap "Check in".\nStep 3 — Choose the date, channel, 1–5 rating, and a brief note on what you covered.\nStep 4 — Pick your next check-in date (and download the .ics calendar reminder if helpful).',
    },
    {
      title: '2. If a session is missed or schedules shift',
      body: 'Give fair notice before cancelling where possible. If life, labs, or shifts get busy, propose a shorter 15-minute call or WhatsApp check-in and log the rescheduled date in the portal.',
    },
    {
      title: '3. When to use "I need help from the committee"',
      body: 'Toggle "I need help from the committee" on any check-in if you need urgent academic support, haven’t heard back from your partner after two messages, or feel uncomfortable. Only the Mentorship Lead and Chairperson review flagged items.',
    },
    {
      title: '4. Requesting a re-match safely & without blame',
      body: 'If your schedules, goals, or communication styles aren’t aligning, open "My Pairing" and select "Request re-match". Pick a neutral reason and optional private note. Your reason is NEVER shared with the other person in the pairing.',
    },
    {
      title: '5. Respecting boundaries, safety & POPIA privacy',
      body: 'Keep in-person sessions in public campus venues during reasonable hours. Notes in a check-in are visible to both people in your pairing, the Mentorship Lead, and Chairperson. Manage your data or opt-out preferences anytime on "My data".',
    },
  ];

  blocks.forEach((b) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(158, 37, 86);
    doc.text(b.title, margin, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(40, 34, 37);
    const lines = doc.splitTextToSize(b.body, contentWidth);
    doc.text(lines, margin, y);
    y += lines.length * 4.5 + 6;
  });

  doc.setFontSize(8);
  doc.setTextColor(133, 120, 126);
  doc.text(
    `Printable Cohort Handout · Women in Mining (WIM), Wits SMES · ${formatDisplayDate(getTodayIsoDate())}`,
    margin,
    287
  );
  doc.save('wim-mentorship-how-to-check-in-guide.pdf');
}

export function downloadHandoverPackPdf(
  cycleHelp: CycleHelpContent,
  mentorshipSettings: MentorshipSettings
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (needed: number) => {
    if (y + needed > 276) {
      doc.addPage();
      y = 18;
    }
  };

  doc.setFillColor(184, 50, 104);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(`WIM EXECUTIVE HANDOVER PACK (${cycleHelp.cycle})`, margin, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Updated ${formatDisplayDate(cycleHelp.updatedAt.slice(0, 10))} by ${cycleHelp.updatedBy} · Wits SMES`,
    margin,
    19
  );
  y = 36;

  // Handover notes & mentorship config snapshot
  doc.setFillColor(250, 245, 247);
  doc.setDrawColor(239, 226, 232);
  const notesLines = doc.splitTextToSize(cycleHelp.handoverNotes || '—', contentWidth - 8);
  const boxH = Math.max(20, notesLines.length * 4.5 + 14);
  doc.roundedRect(margin, y, contentWidth, boxH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(158, 37, 86);
  doc.text(`Cycle ${cycleHelp.cycle} Handover Notes`, margin + 4, y + 6.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(40, 34, 37);
  doc.text(notesLines, margin + 4, y + 12.5);
  y += boxH + 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(102, 91, 96);
  doc.text(
    `Active Mentorship Cycle: ${mentorshipSettings.activeCycle}  |  Max mentees/mentor: ${mentorshipSettings.maxMenteesPerMentor}  |  Overdue threshold: ${mentorshipSettings.overdueDaysThreshold} days  |  Code of Conduct: ${mentorshipSettings.codeOfConduct.version}`,
    margin,
    y,
    { maxWidth: contentWidth }
  );
  y += 10;

  // Committee Help Sections
  cycleHelp.sections.forEach((sec) => {
    const bodyLines = doc.splitTextToSize(sec.body, contentWidth);
    ensureSpace(16 + Math.min(bodyLines.length, 6) * 4.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(158, 37, 86);
    doc.text(sec.title, margin, y);
    y += 4.5;

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(115, 102, 107);
    doc.text(`Applies to: ${sec.roles.join(', ')}`, margin, y);
    y += 4.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(40, 34, 37);
    bodyLines.forEach((line: string) => {
      ensureSpace(6);
      doc.text(line, margin, y);
      y += 4.3;
    });
    y += 4;
  });

  // Role onboarding checklists
  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(158, 37, 86);
  doc.text('Role Onboarding Checklists', margin, y);
  y += 6;

  COMMITTEE_ROLES.forEach((role: CommitteeRole) => {
    const items = ROLE_CHECKLISTS[role] ?? [];
    ensureSpace(12 + items.length * 7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(23, 19, 21);
    doc.text(role, margin, y);
    y += 4.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(56, 48, 52);
    items.forEach((item) => {
      const lines = doc.splitTextToSize(`[ ] ${item.title} — ${item.description}`, contentWidth - 4);
      ensureSpace(lines.length * 4.2 + 2);
      doc.text(lines, margin + 2, y);
      y += lines.length * 4.2 + 1.5;
    });
    y += 3;
  });

  doc.save(`wim-handover-pack-${cycleHelp.cycle.replace('/', '-')}.pdf`);
}

export function downloadCompletionCertificatePdf(params: {
  fullName: string;
  role: 'mentor' | 'mentee';
  cycle: string;
  issueDate?: string;
}): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = 297;
  const pageHeight = 210;

  // Border frame
  doc.setDrawColor(184, 50, 104);
  doc.setLineWidth(1.5);
  doc.rect(12, 12, pageWidth - 24, pageHeight - 24);
  doc.setLineWidth(0.4);
  doc.setDrawColor(229, 184, 203);
  doc.rect(16, 16, pageWidth - 32, pageHeight - 32);

  // Header band
  doc.setFillColor(184, 50, 104);
  doc.rect(16, 16, pageWidth - 32, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('WOMEN IN MINING (WIM) AT WITS', pageWidth / 2, 27, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('School of Mining Engineering (SMES) · University of the Witwatersrand', pageWidth / 2, 34, {
    align: 'center',
  });

  doc.setTextColor(158, 37, 86);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('CERTIFICATE OF MENTORSHIP PARTICIPATION', pageWidth / 2, 64, { align: 'center' });

  doc.setTextColor(102, 91, 96);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('This certificate is proudly presented to', pageWidth / 2, 80, { align: 'center' });

  doc.setTextColor(23, 19, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.text(params.fullName, pageWidth / 2, 98, { align: 'center' });

  doc.setDrawColor(217, 184, 198);
  doc.line(70, 104, pageWidth - 70, 104);

  const roleText = params.role === 'mentor' ? 'Mentor' : 'Mentee';
  doc.setTextColor(56, 48, 52);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  const bodyLines = doc.splitTextToSize(
    `in recognition of dedicated participation as a ${roleText} in the WIM at Wits Mentorship Programme during the ${params.cycle} academic cycle, advancing leadership, mutual growth, and community across the School of Mining Engineering.`,
    200
  );
  doc.text(bodyLines, pageWidth / 2, 120, { align: 'center' });

  const dateText = formatDisplayDate(params.issueDate || getTodayIsoDate());
  doc.setFontSize(10);
  doc.setTextColor(102, 91, 96);
  doc.text(`Issued: ${dateText}`, 50, 168);
  doc.text('WIM Mentorship Lead & Chairperson', pageWidth - 50, 168, { align: 'right' });

  const safeName = params.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`wim-mentorship-certificate-${safeName}-${params.cycle.replace('/', '-')}.pdf`);
}

export async function downloadBulkReportsZip(
  reports: SponsorImpactReport[],
  stats: AnonymisedProgrammeStats,
  cycle: string,
  attachedMentorshipImpactByCycle?: Record<string, MentorshipImpactReportData>
): Promise<number> {
  if (reports.length === 0) return 0;
  const zip = new JSZip();
  const folderName = `wim-sponsor-reports-${cycle.replace('/', '-')}`;
  const folder = zip.folder(folderName);
  if (!folder) {
    throw new Error('Unable to build ZIP archive.');
  }

  const summaryLines = [
    `Women in Mining (WIM) at Wits — Bulk Sponsor Impact Reports (${cycle})`,
    `Generated: ${getTodayIsoDate()}`,
    `Confirmed Sponsors Included: ${reports.length}`,
    '',
  ];

  for (const report of reports) {
    const attachedData =
      report.attachedMentorshipCycle && attachedMentorshipImpactByCycle
        ? attachedMentorshipImpactByCycle[report.attachedMentorshipCycle] ?? null
        : null;
    const pdfDoc = buildImpactReportPdfDoc(
      report,
      report.includeProgrammeStats ? stats : null,
      attachedData
    );
    const pdfBytes = pdfDoc.output('arraybuffer');
    const safeName = report.sponsorName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const fileName = `impact-report-${safeName}.pdf`;
    folder.file(fileName, pdfBytes);
    summaryLines.push(
      `- ${report.sponsorName} (${report.sponsorshipTier}, ${formatZar(report.amountContributed)}) · Status: ${report.status} -> ${fileName}`
    );
  }

  folder.file('SUMMARY.txt', summaryLines.join('\n'));
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${folderName}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return reports.length;
}
