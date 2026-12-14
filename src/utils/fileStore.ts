/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * ذخیره‌ی فایل‌ها (کتابخانه، فیش واریزی).
 * - حالت سرور: فایل در فضای فایل خصوصی سرور ذخیره می‌شود و فقط کسانی که مجازند آن را می‌بینند.
 * - حالت نمایشی: فایل در IndexedDB همین مرورگر می‌ماند.
 */
import { isServerMode } from '../services/supabaseClient';
import { serverApi } from '../services/serverApi';

export interface FileTarget {
  purpose: 'library' | 'receipt';
  unitId?: string;
  studentId?: string;
}

const DB_NAME = 'nojavan-shokoofa-files';
const STORE = 'files';

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export const ACCEPTED_DOCS = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,image/*';

const openDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('ذخیره‌ی فایل در این مرورگر پشتیبانی نمی‌شود.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('باز کردن حافظه‌ی فایل ناموفق بود.'));
  });

export const saveFile = async (blob: Blob, target?: FileTarget): Promise<string> => {
  if (isServerMode) {
    if (!target) throw new Error('نوع فایل مشخص نشده است.');
    return serverApi.uploadFile(blob, target.purpose, target.unitId, target.studentId);
  }
  const id = `f_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('ذخیره‌ی فایل ناموفق بود (ممکن است حافظه پر باشد).'));
    tx.onabort = () => reject(tx.error || new Error('ذخیره‌ی فایل ناموفق بود (ممکن است حافظه پر باشد).'));
  });
  db.close();
  return id;
};

export const getFile = async (id: string): Promise<Blob | null> => {
  if (isServerMode) return serverApi.downloadFile(id);
  const db = await openDb();
  const blob = await new Promise<Blob | null>((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(id);
    req.onsuccess = () => resolve((req.result as Blob) || null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return blob;
};

export const deleteFile = async (id: string): Promise<void> => {
  // در حالت سرور فایل‌ها از مرورگر حذف نمی‌شوند (سابقه مالی و آموزشی)
  if (isServerMode) return;
  const db = await openDb();
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
  db.close();
};

export const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes.toLocaleString('fa-IR')} بایت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString('fa-IR', { maximumFractionDigits: 0 })} کیلوبایت`;
  return `${(bytes / (1024 * 1024)).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} مگابایت`;
};

/** فایل ذخیره‌شده را دانلود می‌کند (در گوشی هم با دکمه‌ی دانلود کار می‌کند) */
export const downloadStoredFile = async (id: string, fileName: string): Promise<boolean> => {
  const blob = await getFile(id);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
};

/** نمایش فایل (تصویر یا PDF) در تب جدید */
export const openStoredFile = async (id: string): Promise<boolean> => {
  const blob = await getFile(id);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 120000);
  return true;
};
