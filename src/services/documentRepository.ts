import { sponsorDocumentStoragePath } from '../firebase/collections';
import { AuthUser, isParticipantRole } from '../types/auth';
import {
  DocumentType,
  MissingDocumentIssue,
  SponsorDocument,
  SponsorDocumentUploadInput,
  SponsorDocumentVersion,
} from '../types/document';
import { Sponsor } from '../types/sponsor';
import { generateId, getTodayIsoDate, shiftIsoDate } from '../utils/formatters';
import { getPermissionsForUser } from '../utils/permissions';
import { privacyRepository } from './privacyRepository';
import { fileStorageService } from './storageService';

const STORAGE_KEY = 'wim_sponsor_documents_v1';

function buildSeedDocuments(sponsors: Sponsor[]): SponsorDocument[] {
  const today = getTodayIsoDate();
  const findByCompany = (snippet: string) =>
    sponsors.find((s) => s.companyName.toLowerCase().includes(snippet.toLowerCase()));

  const anglo = findByCompany('Anglo American');
  const exxaro = findByCompany('Exxaro');
  const implats = findByCompany('Impala');
  const sasol = findByCompany('Sasol');

  const docs: SponsorDocument[] = [];

  if (anglo) {
    const v1: SponsorDocumentVersion = {
      versionNumber: 1,
      fileName: 'Wits_WIM_2026_Gold_Proposal_Anglo.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 428120,
      storageKey: 'seed/anglo_proposal_v1.pdf',
      uploadedByUid: 'uid_chair_default',
      uploadedByName: 'WIM Chairperson',
      uploadedAt: `${shiftIsoDate(today, -18)}T10:15:00.000Z`,
      notes: 'Initial R75k Gold Gala sponsorship prospectus.',
    };
    docs.push({
      id: 'doc_sample_anglo_prop',
      sponsorId: anglo.id,
      sponsorName: anglo.companyName,
      type: 'Proposal',
      title: '2026 Annual Gala Gold Sponsorship Proposal',
      date: shiftIsoDate(today, -18),
      uploadedByUid: 'uid_chair_default',
      uploadedByName: 'WIM Chairperson',
      uploadedAt: v1.uploadedAt,
      notes: 'Sent to Thandiwe Nkosi and Graduate Recruitment Lead.',
      eventName: anglo.eventPurpose,
      cycle: '2026/27',
      currentVersion: v1,
      versions: [v1],
      createdAt: v1.uploadedAt,
      updatedAt: v1.uploadedAt,
    });
  }

  if (exxaro) {
    const v1: SponsorDocumentVersion = {
      versionNumber: 1,
      fileName: 'Exxaro_WIM_MOU_Draft_v1.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      sizeBytes: 184320,
      storageKey: 'seed/exxaro_mou_v1.docx',
      uploadedByUid: 'uid_chair_default',
      uploadedByName: 'WIM Chairperson',
      uploadedAt: `${shiftIsoDate(today, -10)}T09:00:00.000Z`,
      notes: 'Initial draft sent to Exxaro legal & CSI team.',
    };
    const v2: SponsorDocumentVersion = {
      versionNumber: 2,
      fileName: 'Exxaro_WIM_Signed_MOU_2026.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 612400,
      storageKey: 'seed/exxaro_mou_v2.pdf',
      uploadedByUid: 'uid_chair_default',
      uploadedByName: 'WIM Chairperson',
      uploadedAt: `${shiftIsoDate(today, -3)}T14:30:00.000Z`,
      notes: 'Countersigned MOU received for R60,000 Gold Gala table.',
    };
    docs.push({
      id: 'doc_sample_exxaro_mou',
      sponsorId: exxaro.id,
      sponsorName: exxaro.companyName,
      type: 'MOU',
      title: 'Signed Gala Sponsorship MOU (Exxaro)',
      date: shiftIsoDate(today, -3),
      uploadedByUid: 'uid_chair_default',
      uploadedByName: 'WIM Chairperson',
      uploadedAt: v2.uploadedAt,
      notes: 'Countersigned by both Wits SMES WIM and Exxaro CSI.',
      eventName: exxaro.eventPurpose,
      cycle: '2026/27',
      currentVersion: v2,
      versions: [v1, v2],
      createdAt: v1.uploadedAt,
      updatedAt: v2.uploadedAt,
    });

    const invV1: SponsorDocumentVersion = {
      versionNumber: 1,
      fileName: 'Wits_Invoice_Exxaro_R60000.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 245000,
      storageKey: 'seed/exxaro_invoice_v1.pdf',
      uploadedByUid: 'uid_chair_default',
      uploadedByName: 'WIM Treasurer (Sample)',
      uploadedAt: `${shiftIsoDate(today, -2)}T11:20:00.000Z`,
      notes: 'Wits Finance tax invoice #INV-2026-041.',
    };
    docs.push({
      id: 'doc_sample_exxaro_inv',
      sponsorId: exxaro.id,
      sponsorName: exxaro.companyName,
      type: 'Invoice',
      title: 'Wits Finance Tax Invoice #INV-2026-041',
      date: shiftIsoDate(today, -2),
      uploadedByUid: 'uid_chair_default',
      uploadedByName: 'WIM Treasurer (Sample)',
      uploadedAt: invV1.uploadedAt,
      notes: 'Issued with Wits banking confirmation letter.',
      eventName: exxaro.eventPurpose,
      cycle: '2026/27',
      currentVersion: invV1,
      versions: [invV1],
      createdAt: invV1.uploadedAt,
      updatedAt: invV1.uploadedAt,
    });
  }

  if (implats) {
    const popV1: SponsorDocumentVersion = {
      versionNumber: 1,
      fileName: 'Implats_EFT_Proof_R30000.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 310220,
      storageKey: 'seed/implats_pop_v1.pdf',
      uploadedByUid: 'uid_chair_default',
      uploadedByName: 'WIM Treasurer (Sample)',
      uploadedAt: `${shiftIsoDate(today, -8)}T16:10:00.000Z`,
      notes: 'Standard Bank EFT confirmation R30,000.',
    };
    docs.push({
      id: 'doc_sample_implats_pop',
      sponsorId: implats.id,
      sponsorName: implats.companyName,
      type: 'Proof of payment',
      title: 'Implats EFT Proof of Payment (R30,000)',
      date: shiftIsoDate(today, -8),
      uploadedByUid: 'uid_chair_default',
      uploadedByName: 'WIM Treasurer (Sample)',
      uploadedAt: popV1.uploadedAt,
      notes: 'Settled into Wits SMES WIM sub-account. Signed MOU & Invoice still pending upload.',
      eventName: implats.eventPurpose,
      cycle: '2026/27',
      currentVersion: popV1,
      versions: [popV1],
      createdAt: popV1.uploadedAt,
      updatedAt: popV1.uploadedAt,
    });
  }

  if (sasol) {
    const logoV1: SponsorDocumentVersion = {
      versionNumber: 1,
      fileName: 'Sasol_Career_Expo_Logo.png',
      mimeType: 'image/png',
      sizeBytes: 98400,
      storageKey: 'seed/sasol_logo_v1.png',
      uploadedByUid: 'uid_chair_default',
      uploadedByName: 'Sponsorship Officer (Sample)',
      uploadedAt: `${shiftIsoDate(today, -25)}T12:00:00.000Z`,
      notes: 'High-resolution logo for Career Expo pull-up banner.',
    };
    docs.push({
      id: 'doc_sample_sasol_logo',
      sponsorId: sasol.id,
      sponsorName: sasol.companyName,
      type: 'Logo',
      title: 'Sasol Mining Banner Logo Pack',
      date: shiftIsoDate(today, -25),
      uploadedByUid: 'uid_chair_default',
      uploadedByName: 'Sponsorship Officer (Sample)',
      uploadedAt: logoV1.uploadedAt,
      notes: 'Cleared for print & programme booklet.',
      eventName: sasol.eventPurpose,
      cycle: '2026/27',
      currentVersion: logoV1,
      versions: [logoV1],
      createdAt: logoV1.uploadedAt,
      updatedAt: logoV1.uploadedAt,
    });
  }

  return docs;
}

class LocalStorageDocumentRepository {
  private listeners = new Set<() => void>();

  private readAllRaw(sponsorsForSeed: Sponsor[] = []): SponsorDocument[] {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        if (sponsorsForSeed.length === 0) return [];
        const seeded = buildSeedDocuments(sponsorsForSeed);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
        return seeded;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SponsorDocument[]) : [];
    } catch {
      return [];
    }
  }

  private writeAllRaw(docs: SponsorDocument[]): void {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(docs));
    this.listeners.forEach((cb) => cb());
  }

  ensureSeeded(sponsors: Sponsor[]): void {
    if (sponsors.length === 0) return;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      this.readAllRaw(sponsors);
    }
  }

  subscribeDocuments(
    actor: AuthUser,
    sponsors: Sponsor[],
    onChange: (docs: SponsorDocument[]) => void
  ): () => void {
    const perms = getPermissionsForUser(actor);
    if (!perms.canViewDocuments || isParticipantRole(actor.role)) {
      onChange([]);
      return () => {};
    }

    this.ensureSeeded(sponsors);

    const emit = () => {
      const all = this.readAllRaw(sponsors);
      const scoped = all
        .filter((doc) => perms.canViewDocumentType(doc.type))
        .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt));
      onChange(scoped);
    };

    this.listeners.add(emit);
    emit();
    return () => {
      this.listeners.delete(emit);
    };
  }

  getSnapshotForActor(actor: AuthUser): SponsorDocument[] {
    const perms = getPermissionsForUser(actor);
    if (!perms.canViewDocuments || isParticipantRole(actor.role)) return [];
    return this.readAllRaw().filter((doc) => perms.canViewDocumentType(doc.type));
  }

  getAllUnscopedSnapshot(): SponsorDocument[] {
    return this.readAllRaw();
  }

  async uploadNewDocument(
    actor: AuthUser,
    input: SponsorDocumentUploadInput,
    file: File
  ): Promise<SponsorDocument> {
    const perms = getPermissionsForUser(actor);
    if (!perms.canUploadDocumentType(input.type)) {
      throw new Error(`Your role (${actor.role}) cannot upload ${input.type} documents.`);
    }
    if (!input.title.trim()) {
      throw new Error('Document title is required.');
    }

    const docId = generateId('doc');
    const now = new Date().toISOString();
    const storagePath = sponsorDocumentStoragePath(input.sponsorId, docId, 1, file.name);
    const stored = await fileStorageService.uploadFile(file, storagePath);

    const version: SponsorDocumentVersion = {
      versionNumber: 1,
      fileName: file.name,
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      storageKey: stored.storageKey,
      uploadedByUid: actor.uid,
      uploadedByName: actor.displayName,
      uploadedAt: now,
      notes: input.notes.trim() || undefined,
    };

    const doc: SponsorDocument = {
      id: docId,
      sponsorId: input.sponsorId,
      sponsorName: input.sponsorName,
      type: input.type,
      title: input.title.trim(),
      date: input.date || getTodayIsoDate(),
      uploadedByUid: actor.uid,
      uploadedByName: actor.displayName,
      uploadedAt: now,
      notes: input.notes.trim(),
      eventName: input.eventName?.trim() || '',
      cycle: input.cycle || '2026/27',
      currentVersion: version,
      versions: [version],
      createdAt: now,
      updatedAt: now,
    };

    const existing = this.readAllRaw();
    this.writeAllRaw([doc, ...existing]);

    await privacyRepository.logDocumentAudit(actor, {
      eventType: 'document_upload',
      documentId: doc.id,
      documentTitle: `${doc.title} (v1)`,
      sponsorName: doc.sponsorName,
      docType: doc.type,
      details: `${file.name} (${stored.sizeBytes} bytes)`,
    });

    return doc;
  }

  async uploadNewVersion(
    actor: AuthUser,
    documentId: string,
    file: File,
    notes: string
  ): Promise<SponsorDocument> {
    const list = this.readAllRaw();
    const idx = list.findIndex((d) => d.id === documentId);
    if (idx === -1) {
      throw new Error('Document record not found.');
    }
    const existing = list[idx];
    const perms = getPermissionsForUser(actor);
    if (!perms.canUploadDocumentType(existing.type)) {
      throw new Error(`Your role (${actor.role}) cannot upload new versions for ${existing.type}.`);
    }

    const nextVersionNumber =
      existing.versions.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1;
    const now = new Date().toISOString();
    const storagePath = sponsorDocumentStoragePath(
      existing.sponsorId,
      existing.id,
      nextVersionNumber,
      file.name
    );
    const stored = await fileStorageService.uploadFile(file, storagePath);

    const newVersion: SponsorDocumentVersion = {
      versionNumber: nextVersionNumber,
      fileName: file.name,
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      storageKey: stored.storageKey,
      uploadedByUid: actor.uid,
      uploadedByName: actor.displayName,
      uploadedAt: now,
      notes: notes.trim() || undefined,
    };

    const updated: SponsorDocument = {
      ...existing,
      uploadedByUid: actor.uid,
      uploadedByName: actor.displayName,
      uploadedAt: now,
      notes: notes.trim() || existing.notes,
      currentVersion: newVersion,
      versions: [newVersion, ...existing.versions],
      updatedAt: now,
    };

    const nextList = [...list];
    nextList[idx] = updated;
    this.writeAllRaw(nextList);

    await privacyRepository.logDocumentAudit(actor, {
      eventType: 'document_upload',
      documentId: updated.id,
      documentTitle: `${updated.title} (v${nextVersionNumber})`,
      sponsorName: updated.sponsorName,
      docType: updated.type,
      details: `Re-uploaded ${file.name}`,
    });

    return updated;
  }

  async getPreviewOrDownloadUrl(
    actor: AuthUser,
    doc: SponsorDocument,
    versionNumber?: number,
    recordDownloadAudit = true
  ): Promise<{ url: string; fileName: string; mimeType: string }> {
    const perms = getPermissionsForUser(actor);
    if (!perms.canViewDocumentType(doc.type)) {
      throw new Error(`Access denied for ${doc.type} documents.`);
    }

    const targetVersion =
      (versionNumber !== undefined
        ? doc.versions.find((v) => v.versionNumber === versionNumber)
        : undefined) ?? doc.currentVersion;

    const fallbackText = [
      `Women in Mining (WIM) at Wits — Document Placeholder`,
      `Sponsor: ${doc.sponsorName}`,
      `Type: ${doc.type}`,
      `Title: ${doc.title}`,
      `Version: v${targetVersion.versionNumber}`,
      `Date: ${doc.date}`,
      `Uploaded by: ${targetVersion.uploadedByName}`,
      doc.eventName ? `Event: ${doc.eventName}` : '',
      `Cycle: ${doc.cycle}`,
      doc.notes ? `Notes: ${doc.notes}` : '',
      targetVersion.notes ? `Version note: ${targetVersion.notes}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const url = await fileStorageService.getBlobUrl(
      targetVersion.storageKey,
      fallbackText,
      targetVersion.mimeType.startsWith('image/')
        ? 'text/plain;charset=utf-8'
        : 'text/plain;charset=utf-8'
    );

    if (!url) {
      throw new Error('File content is unavailable.');
    }

    if (recordDownloadAudit) {
      await privacyRepository.logDocumentAudit(actor, {
        eventType: 'document_download',
        documentId: doc.id,
        documentTitle: `${doc.title} (v${targetVersion.versionNumber})`,
        sponsorName: doc.sponsorName,
        docType: doc.type,
        details: targetVersion.fileName,
      });
    }

    return {
      url,
      fileName: targetVersion.fileName,
      mimeType: targetVersion.mimeType,
    };
  }

  async deleteDocument(actor: AuthUser, documentId: string): Promise<void> {
    if (actor.role !== 'Chairperson') {
      throw new Error('Access denied: only the Chairperson can delete sponsor documents.');
    }
    const list = this.readAllRaw();
    const target = list.find((d) => d.id === documentId);
    if (!target) {
      throw new Error('Document not found.');
    }

    for (const ver of target.versions) {
      await fileStorageService.deleteFile(ver.storageKey);
    }

    this.writeAllRaw(list.filter((d) => d.id !== documentId));

    await privacyRepository.logDocumentAudit(actor, {
      eventType: 'document_delete',
      documentId: target.id,
      documentTitle: target.title,
      sponsorName: target.sponsorName,
      docType: target.type,
      details: `Deleted ${target.versions.length} version(s)`,
    });
  }

  computeMissingDocuments(sponsors: Sponsor[]): MissingDocumentIssue[] {
    const docs = this.readAllRaw(sponsors);
    const docsBySponsor = new Map<string, SponsorDocument[]>();
    for (const d of docs) {
      const list = docsBySponsor.get(d.sponsorId) ?? [];
      list.push(d);
      docsBySponsor.set(d.sponsorId, list);
    }

    return sponsors
      .filter((s) => s.status === 'Confirmed' && !s.anonymised)
      .map((s) => {
        const sponsorDocs = docsBySponsor.get(s.id) ?? [];
        const hasMouDoc = sponsorDocs.some((d) => d.type === 'MOU');
        const hasInvoiceDoc = sponsorDocs.some((d) => d.type === 'Invoice');
        return {
          sponsorId: s.id,
          sponsorName: s.companyName,
          eventName: s.eventPurpose || 'General Society Support',
          amountConfirmed: s.amountConfirmed,
          paymentStage: s.paymentStage || 'Not applicable',
          missingMou: !hasMouDoc,
          missingInvoice: !hasInvoiceDoc,
          hasLegacyLink: Boolean(s.documentUrl?.trim()),
        };
      })
      .filter((issue) => issue.missingMou || issue.missingInvoice)
      .sort((a, b) => a.sponsorName.localeCompare(b.sponsorName));
  }
}

export const documentRepository = new LocalStorageDocumentRepository();
