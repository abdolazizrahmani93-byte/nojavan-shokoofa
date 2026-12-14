/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { toEnglishDigits } from './validators';

/**
 * تاریخ‌ها در این برنامه به‌صورت متن شمسی ذخیره می‌شوند (مثل «۱۴۰۴/۸/۱۰» یا «1404/08/10 12:30»).
 * این توابع آن‌ها را به عدد قابل مقایسه تبدیل می‌کنند.
 */

export interface JalaliParts {
  y: number;
  m: number;
  d: number;
}

export const parseJalali = (text: string | undefined | null): JalaliParts | null => {
  if (!text) return null;
  const t = toEnglishDigits(String(text));
  const match = t.match(/(\d{4})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m, d };
};

/** عدد قابل مرتب‌سازی (yyyymmdd). تاریخ نامعتبر = 0 */
export const jalaliSortKey = (text: string | undefined | null): number => {
  const p = parseJalali(text);
  return p ? p.y * 10000 + p.m * 100 + p.d : 0;
};

/** شماره روز تقریبی برای محاسبه اختلاف (ماه‌ها ۳۱ روز فرض می‌شوند؛ خطا چند روز است) */
export const jalaliOrdinal = (p: JalaliParts): number => p.y * 372 + (p.m - 1) * 31 + p.d;

/** تاریخ امروز شمسی با ارقام انگلیسی */
export const todayJalali = (): JalaliParts => {
  const parts = new Intl.DateTimeFormat('fa-IR-u-nu-latn', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date());
  const get = (type: string) => Number(parts.find((x) => x.type === type)?.value || 0);
  return { y: get('year'), m: get('month'), d: get('day') };
};

export const todayJalaliText = (): string => {
  const t = todayJalali();
  return `${t.y}/${String(t.m).padStart(2, '0')}/${String(t.d).padStart(2, '0')}`;
};

/** تعداد روز تقریبی از تاریخ داده‌شده تا امروز؛ null اگر تاریخ نامعتبر باشد */
export const daysSince = (text: string | undefined | null): number | null => {
  const p = parseJalali(text);
  if (!p) return null;
  return jalaliOrdinal(todayJalali()) - jalaliOrdinal(p);
};
