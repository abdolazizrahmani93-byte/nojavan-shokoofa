/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useAppStore } from '../../store';
import { AlertTriangle, X } from 'lucide-react';

/** وقتی حافظه مرورگر پر شود (مثلاً با عکس‌های زیاد)، هشدار می‌دهد تا داده‌ها بی‌صدا از دست نروند. */
export const StorageWarningBanner: React.FC = () => {
  const { storageWarning, dismissStorageWarning, exportDataJson } = useAppStore();
  if (!storageWarning) return null;
  return (
    <div className="no-print mb-4 flex items-start gap-3 p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs" dir="rtl">
      <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
      <div className="flex-1 leading-relaxed">
        <p className="font-bold mb-1">حافظه مرورگر پر شده و تغییرات اخیر ذخیره نمی‌شود!</p>
        <p>
          فوراً از «تنظیمات ← دریافت فایل پشتیبان» نسخه بگیرید، سپس عکس‌های سنگین را از گالری حذف کنید. برای نگهداری عکس و فایل زیاد
          باید سرور و فضای ذخیره‌سازی راه‌اندازی شود.
        </p>
        <button onClick={exportDataJson} className="mt-2 px-3 py-1.5 bg-rose-700 text-white rounded-lg font-bold hover:bg-rose-800">
          دریافت فایل پشتیبان
        </button>
      </div>
      <button onClick={dismissStorageWarning} aria-label="بستن" className="text-rose-500 hover:text-rose-800">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
