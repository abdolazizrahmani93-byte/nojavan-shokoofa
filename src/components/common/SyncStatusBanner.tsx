import React from 'react';
import { useAppStore } from '../../store';
import { AlertTriangle, CloudOff, RefreshCw, X, Monitor } from 'lucide-react';

/**
 * وضعیت ارتباط با سرور: قطع اینترنت، تغییرات ذخیره‌نشده و خطاهای ذخیره.
 * در حالت نمایشی، یادآوری می‌کند که داده‌ها فقط روی همین دستگاه است.
 */
export const SyncStatusBanner: React.FC = () => {
  const { isServerMode, syncStatus, syncError, dismissSyncError, syncNow } = useAppStore();

  if (!isServerMode) {
    return (
      <div className="no-print mb-4 flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-[11px]" dir="rtl">
        <Monitor className="w-4 h-4 shrink-0" />
        <span>حالت نمایشی: داده‌ها فقط روی همین دستگاه ذخیره می‌شوند و با دیگران به اشتراک گذاشته نمی‌شوند.</span>
      </div>
    );
  }

  return (
    <>
      {syncError && (
        <div className="no-print mb-3 flex items-start gap-3 p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs" dir="rtl" role="alert">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="flex-1 leading-relaxed">{syncError}</p>
          <button onClick={dismissSyncError} aria-label="بستن" className="text-rose-500 hover:text-rose-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {!syncStatus.online && (
        <div className="no-print mb-3 flex items-center gap-3 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs" dir="rtl">
          <CloudOff className="w-4 h-4 shrink-0" />
          <p className="flex-1 leading-relaxed">
            اتصال به سرور برقرار نیست.
            {syncStatus.pending > 0
              ? ` ${syncStatus.pending.toLocaleString('fa-IR')} تغییر روی همین گوشی نگه داشته شده و پس از وصل شدن اینترنت خودکار ارسال می‌شود.`
              : ' اطلاعات نمایش‌داده‌شده ممکن است به‌روز نباشد.'}
          </p>
          <button onClick={() => void syncNow()} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 text-white font-bold hover:bg-amber-700">
            <RefreshCw className="w-3.5 h-3.5" /> تلاش دوباره
          </button>
        </div>
      )}
      {syncStatus.online && syncStatus.pending > 0 && (
        <div className="no-print mb-3 flex items-center gap-2 px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-[11px]" dir="rtl">
          <RefreshCw className={`w-3.5 h-3.5 ${syncStatus.syncing ? 'animate-spin' : ''}`} />
          <span>در حال ذخیره {syncStatus.pending.toLocaleString('fa-IR')} تغییر روی سرور...</span>
        </div>
      )}
    </>
  );
};
