/**
 * تنظیمات شخصی «میز کار» هر کاربر
 *  - روشن/خاموش بودن کل میز کار
 *  - ترتیب و نمایش بخش‌های میز کار
 *  - میانبرهایی که خود کاربر روی میزش گذاشته
 * روی حساب هر کاربر ذخیره می‌شود و روی همه دستگاه‌هایش یکسان است.
 */
import { useCallback, useEffect, useMemo } from 'react';
import { useAppStore } from '../store';

export type DeskWidgetId = 'actions' | 'kpis' | 'pins' | 'stats';

export const DESK_WIDGETS: { id: DeskWidgetId; label: string; desc: string }[] = [
  { id: 'actions', label: 'کارهای نیازمند اقدام', desc: 'غیبت‌ها، فیش‌ها، کارنامه‌ها، پیام‌ها و اعلان‌های خوانده‌نشده' },
  { id: 'kpis', label: 'اعداد مهم', desc: 'سه عدد کلیدی نقش شما در یک نگاه' },
  { id: 'pins', label: 'میانبرهای من', desc: 'بخش‌هایی که خودتان انتخاب کرده‌اید' },
  { id: 'stats', label: 'آمار و جزئیات', desc: 'نمودارها و جدول‌های کامل (بازشونده)' },
];

export interface DeskPrefs {
  enabled: boolean;
  widgets: { id: DeskWidgetId; on: boolean }[];
  pins: string[];
}


export const defaultDesk = (defaultPins: string[]): DeskPrefs => ({
  enabled: true,
  widgets: DESK_WIDGETS.map((w) => ({ id: w.id, on: true })),
  pins: defaultPins,
});

/** داده خراب یا قدیمی را به شکل درست برمی‌گرداند */
const normalize = (raw: any, defaultPins: string[], validPins: string[]): DeskPrefs => {
  const base = defaultDesk(defaultPins);
  if (!raw || typeof raw !== 'object') return base;
  const known = new Set(DESK_WIDGETS.map((w) => w.id));
  const widgets: DeskPrefs['widgets'] = Array.isArray(raw.widgets)
    ? raw.widgets.filter((w: any) => w && known.has(w.id)).map((w: any) => ({ id: w.id, on: w.on !== false }))
    : [];
  for (const w of DESK_WIDGETS) if (!widgets.some((x) => x.id === w.id)) widgets.push({ id: w.id, on: true });
  const valid = new Set(validPins);
  const pins = Array.isArray(raw.pins) ? raw.pins.filter((p: any) => typeof p === 'string' && valid.has(p)) : base.pins;
  return { enabled: raw.enabled !== false, widgets: widgets.filter((w, i, a) => a.findIndex((x) => x.id === w.id) === i), pins };
};

/** نسخه قدیمی که فقط روی دستگاه ذخیره می‌شد (برای انتقال خودکار به حساب) */
const legacyKey = (uid: string) => `NOJAVAN_DESK_V1_${uid}`;

/**
 * خواندن و نوشتن تنظیمات میز کار — روی **حساب کاربر** ذخیره می‌شود
 * تا با هر گوشی یا رایانه‌ای که وارد شود همان چیدمان را ببیند.
 */
export const useDeskPrefs = (defaultPins: string[], validPins: string[]) => {
  const { currentUser, saveMyPrefs } = useAppStore();
  const raw = currentUser.prefs?.desk;
  const prefs = useMemo(() => normalize(raw, defaultPins, validPins), [raw, defaultPins, validPins]);

  // انتقال یک‌باره چیدمانی که قبلاً فقط روی این دستگاه بود
  useEffect(() => {
    if (raw !== undefined || !currentUser.id) return;
    try {
      const old = localStorage.getItem(legacyKey(currentUser.id));
      if (old) {
        localStorage.removeItem(legacyKey(currentUser.id));
        saveMyPrefs({ desk: normalize(JSON.parse(old), defaultPins, validPins) });
      }
    } catch {
      /* */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.id, raw]);

  const update = useCallback((next: DeskPrefs) => saveMyPrefs({ desk: next }), [saveMyPrefs]);
  const reset = useCallback(() => saveMyPrefs({ desk: null }), [saveMyPrefs]);
  return [prefs, update, reset] as const;
};

/** باز کردن پروفایل مستقیم روی زبانه «میز کار» */
let pendingProfileTab: string | null = null;
export const requestProfileTab = (tab: string) => {
  pendingProfileTab = tab;
};
export const takeProfileTab = () => {
  const t = pendingProfileTab;
  pendingProfileTab = null;
  return t;
};

/**
 * رنگ کاشی‌ها یکی‌درمیان (شطرنجی) — در هر اندازه صفحه جداگانه حساب می‌شود
 * تا ردیف‌ها و ستون‌ها همیشه منظم بمانند (۳ ستون گوشی، ۴ تبلت، ۶ رایانه).
 */
export const checkerTone = (i: number) => {
  const odd = (per: number) => (Math.floor(i / per) + (i % per)) % 2 === 1;
  const G = 'from-teal-500 to-teal-700';
  const A = 'from-amber-400 to-amber-600';
  const sm = odd(4) ? 'sm:from-amber-400 sm:to-amber-600' : 'sm:from-teal-500 sm:to-teal-700';
  const lg = odd(6) ? 'lg:from-amber-400 lg:to-amber-600' : 'lg:from-teal-500 lg:to-teal-700';
  return `${odd(3) ? A : G} ${sm} ${lg}`;
};
