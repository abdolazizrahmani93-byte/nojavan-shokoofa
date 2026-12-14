/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ClassRoom, ClassSession } from '../types';
import { formatJalali, gregorianToJalali, jalaliToGregorian, parseJalaliParts } from './jalaliCalendar';
import { jalaliSortKey } from './dates';

const DAY_NAMES = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه', 'شنبه']; // به ترتیب Date.getDay()
const norm = (s: string) => (s || '').replace(/[\u200c\s]/g, '');
const FA = '۰۱۲۳۴۵۶۷۸۹';
const toEn = (s: string) => (s || '').replace(/[۰-۹]/g, (d) => String(FA.indexOf(d)));

/** پایان بازه‌ی «۱۶:۰۰ الی ۱۷:۳۰» به دقیقه (اگر نبود، یک ساعت بعد از شروع) */
export const slotEndMinutes = (time: string): number => {
  const m = [...toEn(time).matchAll(/(\d{1,2}):(\d{2})/g)];
  if (m.length === 0) return 24 * 60;
  const mins = (x: RegExpMatchArray) => Number(x[1]) * 60 + Number(x[2]);
  return m[1] ? mins(m[1]) : mins(m[0]) + 60;
};

export interface ExpectedSlot {
  classId: string;
  date: string; // مثل ۱۴۰۵/۰۸/۱۲
  dateKey: number;
  time: string;
  location: string;
}

const jalaliTextToDate = (text: string): Date | null => {
  const p = parseJalaliParts(text);
  if (!p) return null;
  try {
    const g = jalaliToGregorian(p.jy, p.jm, p.jd);
    return new Date(g.gy, g.gm - 1, g.gd);
  } catch {
    return null;
  }
};

/** تاریخ شروع محاسبه‌ی جلسات مورد انتظار یک کلاس: زمان تعریف کلاس، یا اولین جلسه‌ی ثبت‌شده */
export const classTrackingStart = (cls: ClassRoom, sessions: ClassSession[]): Date | null => {
  if (cls.createdAt) {
    const d = new Date(cls.createdAt);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }
  const dates = sessions
    .filter((s) => s.classId === cls.id)
    .map((s) => jalaliTextToDate(s.date))
    .filter((d): d is Date => !!d)
    .sort((a, b) => a.getTime() - b.getTime());
  return dates[0] || null;
};

/** جلسات هفتگیِ مورد انتظار (طبق برنامه‌ی هفتگی) که تا الان باید برگزار شده باشند */
export const expectedSlots = (cls: ClassRoom, sessions: ClassSession[], lookbackDays: number, now: Date = new Date()): ExpectedSlot[] => {
  const tracked = classTrackingStart(cls, sessions);
  if (!tracked) return [];
  const windowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - lookbackDays);
  const start = tracked.getTime() > windowStart.getTime() ? tracked : windowStart;
  const out: ExpectedSlot[] = [];
  const minsNow = now.getHours() * 60 + now.getMinutes();
  for (let d = new Date(start); d.getTime() <= now.getTime(); d.setDate(d.getDate() + 1)) {
    const dayName = DAY_NAMES[d.getDay()];
    const j = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    const isToday = d.toDateString() === now.toDateString();
    (cls.schedule || [])
      .filter((sc) => norm(sc.day) === norm(dayName))
      .forEach((sc) => {
        if (isToday && minsNow < slotEndMinutes(sc.time)) return; // هنوز تمام نشده
        const date = formatJalali(j.jy, j.jm, j.jd);
        out.push({ classId: cls.id, date, dateKey: jalaliSortKey(date), time: sc.time, location: sc.location });
      });
  }
  return out;
};

/** جلسات هفتگیِ پیش‌رو (از امروز تا چند روز بعد) طبق برنامه‌ی هفتگی کلاس */
export const upcomingSlots = (cls: ClassRoom, days: number, now: Date = new Date()): ExpectedSlot[] => {
  const out: ExpectedSlot[] = [];
  const minsNow = now.getHours() * 60 + now.getMinutes();
  for (let i = 0; i <= days; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const dayName = DAY_NAMES[d.getDay()];
    const j = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    (cls.schedule || [])
      .filter((sc) => norm(sc.day) === norm(dayName))
      .forEach((sc) => {
        if (i === 0 && minsNow >= slotEndMinutes(sc.time)) return; // امروز و تمام‌شده
        const date = formatJalali(j.jy, j.jm, j.jd);
        out.push({ classId: cls.id, date, dateKey: jalaliSortKey(date), time: sc.time, location: sc.location });
      });
  }
  return out;
};
