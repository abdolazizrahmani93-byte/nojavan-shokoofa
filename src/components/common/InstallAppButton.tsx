/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Download, X, Share, MoreVertical } from 'lucide-react';

const isStandalone = (): boolean =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true);

const isIOS = (): boolean =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** دکمه‌ی «نصب برنامه روی گوشی» (نصب مستقیم در اندروید؛ راهنمای مرحله‌ای در آیفون و بقیه) */
export const InstallAppButton: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [deferred, setDeferred] = useState<any>(null);
  const [installed, setInstalled] = useState<boolean>(isStandalone());
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed) return null;

  const handleClick = async () => {
    if (deferred) {
      deferred.prompt();
      try {
        await deferred.userChoice;
      } catch {
        /* کاربر نصب را رد کرد */
      }
      setDeferred(null);
    } else {
      setHelp(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`no-print flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-teal-200 bg-teal-50 text-teal-900 hover:bg-teal-100 text-xs font-bold transition-colors ${className}`}
      >
        <Download className="w-4 h-4" />
        نصب برنامه روی گوشی
      </button>

      {help && (
        <div className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center p-4 bg-slate-900/60" dir="rtl" onClick={() => setHelp(false)}>
          <div className="w-full max-w-sm bg-white rounded-2xl p-5 shadow-2xl space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">نصب روی صفحه‌ی اصلی گوشی</h3>
              <button onClick={() => setHelp(false)} className="text-slate-400 hover:text-slate-700" aria-label="بستن">
                <X className="w-5 h-5" />
              </button>
            </div>
            {isIOS() ? (
              <ol className="text-xs text-slate-700 space-y-2 leading-relaxed list-decimal pr-5">
                <li>
                  سایت را در <b>Safari</b> باز کنید (نه مرورگرهای دیگر).
                </li>
                <li className="flex items-center gap-1.5">
                  دکمه‌ی <Share className="w-4 h-4 inline text-sky-600" /> <b>Share</b> را بزنید.
                </li>
                <li>
                  گزینه‌ی <b>Add to Home Screen</b> را انتخاب و تأیید کنید.
                </li>
              </ol>
            ) : (
              <ol className="text-xs text-slate-700 space-y-2 leading-relaxed list-decimal pr-5">
                <li>
                  سایت را در <b>Chrome</b> باز کنید.
                </li>
                <li className="flex items-center gap-1.5">
                  منوی <MoreVertical className="w-4 h-4 inline" /> (سه‌نقطه) را بزنید.
                </li>
                <li>
                  <b>Install app</b> یا <b>Add to Home screen</b> را انتخاب کنید.
                </li>
              </ol>
            )}
            <p className="text-[11px] text-slate-500 leading-relaxed">بعد از نصب، آیکن «شکوفا» روی صفحه‌ی اصلی گوشی می‌آید و برنامه بدون نوار مرورگر باز می‌شود.</p>
          </div>
        </div>
      )}
    </>
  );
};
