import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  MAX_DOCUMENT_SIZE_BYTES,
} from '../types/document';

/**
 * Storage abstraction isolating binary file persistence from UI components and metadata repositories.
 * Replace `IndexedDbPlaceholderStorageService` with Firebase Storage (`uploadBytes`, `getDownloadURL`,
 * `deleteObject`) when Firebase Storage is connected.
 */
export interface StoredFileResult {
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
}

export interface FileStorageService {
  validateFile(file: File): { extension: string; mimeType: string };
  uploadFile(file: File, storagePath: string): Promise<StoredFileResult>;
  getBlobUrl(storageKey: string, fallbackText?: string, fallbackMime?: string): Promise<string | null>;
  getBlob(storageKey: string): Promise<Blob | null>;
  deleteFile(storageKey: string): Promise<void>;
}

const IDB_NAME = 'wim_document_storage_v1';
const IDB_STORE = 'files';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Unable to open file store'));
  });
}

function getExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

class IndexedDbPlaceholderStorageService implements FileStorageService {
  private memoryFallback = new Map<string, Blob>();

  validateFile(file: File): { extension: string; mimeType: string } {
    const ext = getExtension(file.name);
    const allowedMimes = ALLOWED_DOCUMENT_MIME_TYPES[ext];
    if (!allowedMimes) {
      throw new Error(
        `Unsupported file type ".${ext || 'unknown'}". Allowed formats: PDF, DOCX, XLSX, PNG, JPG.`
      );
    }
    if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
      throw new Error('File exceeds the 10 MB maximum limit.');
    }
    if (file.size === 0) {
      throw new Error('Selected file is empty.');
    }
    const mimeType = file.type || allowedMimes[0];
    return { extension: ext, mimeType };
  }

  async uploadFile(file: File, storagePath: string): Promise<StoredFileResult> {
    const { mimeType } = this.validateFile(file);
    const blob = new Blob([await file.arrayBuffer()], { type: mimeType });

    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(blob, storagePath);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to write blob'));
      });
      db.close();
    } catch {
      this.memoryFallback.set(storagePath, blob);
    }

    return {
      storageKey: storagePath,
      mimeType,
      sizeBytes: file.size,
    };
  }

  async getBlob(storageKey: string): Promise<Blob | null> {
    if (this.memoryFallback.has(storageKey)) {
      return this.memoryFallback.get(storageKey) ?? null;
    }
    try {
      const db = await openDb();
      const result = await new Promise<Blob | null>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(storageKey);
        req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
        req.onerror = () => reject(req.error ?? new Error('Failed to read blob'));
      });
      db.close();
      return result;
    } catch {
      return null;
    }
  }

  async getBlobUrl(
    storageKey: string,
    fallbackText?: string,
    fallbackMime = 'text/plain;charset=utf-8'
  ): Promise<string | null> {
    const existing = await this.getBlob(storageKey);
    if (existing) {
      return URL.createObjectURL(existing);
    }
    if (fallbackText) {
      const synthetic = new Blob([fallbackText], { type: fallbackMime });
      return URL.createObjectURL(synthetic);
    }
    return null;
  }

  async deleteFile(storageKey: string): Promise<void> {
    this.memoryFallback.delete(storageKey);
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(storageKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to delete blob'));
      });
      db.close();
    } catch {
      // ignore if store unavailable
    }
  }
}

export const fileStorageService: FileStorageService = new IndexedDbPlaceholderStorageService();
