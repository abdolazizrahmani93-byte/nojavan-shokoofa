/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { compressImage } from '../../utils/imageUtils';
import { Upload, X } from 'lucide-react';

interface Props {
  value: string;
  onChange: (value: string) => void;
}

/** آدرس اینترنتی عکس یا آپلود از دستگاه (با فشرده‌سازی خودکار برای صرفه‌جویی در حافظه مرورگر). */
export const PhotoSourceInput: React.FC<Props> = ({ value, onChange }) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isUploaded = value.startsWith('data:');

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      onChange(await compressImage(file));
    } catch (err: any) {
      setError(err?.message || 'آپلود ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      {isUploaded ? (
        <div className="flex items-center gap-3 p-2 rounded-lg border border-slate-300 bg-slate-50">
          <img src={value} alt="پیش‌نمایش" className="w-14 h-14 object-cover rounded-md" />
          <span className="flex-1 text-[11px] text-slate-600">تصویر از دستگاه شما (فشرده‌شده)</span>
          <button type="button" onClick={() => onChange('')} className="p-1.5 text-slate-400 hover:text-rose-700" aria-label="حذف">
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://..."
          className="w-full p-2.5 rounded-lg border border-slate-300 font-mono text-[11px]"
          dir="ltr"
        />
      )}
      <div className="flex items-center gap-2">
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <Upload className="w-3.5 h-3.5" />
          {busy ? 'در حال پردازش...' : 'آپلود از دستگاه'}
        </button>
        <span className="text-[10px] text-slate-400">عکس‌ها در مرورگر ذخیره می‌شوند؛ تعداد زیاد حافظه را پر می‌کند.</span>
      </div>
      {error && <p className="text-[11px] text-rose-700">{error}</p>}
    </div>
  );
};
