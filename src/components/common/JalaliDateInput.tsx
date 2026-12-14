/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { CalendarDays, ChevronRight, ChevronLeft, X } from 'lucide-react';
import {
  JALALI_MONTHS,
  WEEKDAY_SHORT,
  formatJalali,
  jalaliMonthLength,
  jalaliWeekday,
  parseJalaliParts,
  todayJalali,
  toFaDigits,
} from '../../utils/jalaliCalendar';

interface Props {
  value: string;
  onChange: (value: string) => void;
  className?: string;
  placeholder?: string;
  /** بازه‌ی سال‌های قابل انتخاب (پیش‌فرض: ۱۰ سال قبل تا ۱۰ سال بعد) */
  yearRange?: [number, number];
}

/** فیلد تاریخ شمسی: هم تایپ دستی و هم انتخاب از تقویم. خروجی مثل «۱۴۰۵/۰۸/۱۲» است. */
export const JalaliDateInput: React.FC<Props> = ({
  value,
  onChange,
  className = 'w-full text-xs p-2.5 rounded-lg border border-slate-300 font-mono',
  placeholder = 'انتخاب تاریخ',
  yearRange,
}) => {
  const [open, setOpen] = useState(false);
  const today = todayJalali();
  const selected = parseJalaliParts(value);
  const [view, setView] = useState<{ jy: number; jm: number }>({ jy: today.jy, jm: today.jm });

  const openPicker = () => {
    const base = selected || today;
    setView({ jy: base.jy, jm: base.jm });
    setOpen(true);
  };

  const shiftMonth = (delta: number) => {
    setView((v) => {
      let jm = v.jm + delta;
      let jy = v.jy;
      if (jm < 1) {
        jm = 12;
        jy -= 1;
      } else if (jm > 12) {
        jm = 1;
        jy += 1;
      }
      return { jy, jm };
    });
  };

  const pick = (jd: number) => {
    onChange(formatJalali(view.jy, view.jm, jd));
    setOpen(false);
  };

  const blanks = jalaliWeekday(view.jy, view.jm, 1);
  const length = jalaliMonthLength(view.jy, view.jm);
  const [yFrom, yTo] = yearRange || [today.jy - 10, today.jy + 10];
  const years = Array.from({ length: Math.max(1, yTo - yFrom + 1) }, (_, i) => yFrom + i);
  if (!years.includes(view.jy)) years.push(view.jy);

  return (
    <div className="relative">
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          readOnly
          value={value}
          onClick={openPicker}
          placeholder="انتخاب تاریخ"
          className={`${className} cursor-pointer bg-white`}
          dir="ltr"
        />
        <button
          type="button"
          onClick={openPicker}
          className="p-2.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 shrink-0"
          aria-label="انتخاب از تقویم"
        >
          <CalendarDays className="w-4 h-4" />
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-900/40" onClick={() => setOpen(false)} dir="rtl">
          <div className="w-full max-w-xs bg-white rounded-2xl shadow-xl border border-slate-200 p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <button type="button" onClick={() => shiftMonth(-1)} className="p-1.5 rounded-lg hover:bg-slate-100" aria-label="ماه قبل">
                <ChevronRight className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-slate-900">{JALALI_MONTHS[view.jm - 1]}</span>
                <select
                  value={view.jy}
                  onChange={(e) => setView({ ...view, jy: Number(e.target.value) })}
                  className="text-xs p-1 rounded-md border border-slate-200 bg-white"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {toFaDigits(y)}
                    </option>
                  ))}
                </select>
              </div>
              <button type="button" onClick={() => shiftMonth(1)} className="p-1.5 rounded-lg hover:bg-slate-100" aria-label="ماه بعد">
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-slate-400 mb-1">
              {WEEKDAY_SHORT.map((w) => (
                <span key={w}>{w}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: blanks }).map((_, i) => (
                <span key={`b${i}`} />
              ))}
              {Array.from({ length }, (_, i) => i + 1).map((d) => {
                const isSel = !!selected && selected.jy === view.jy && selected.jm === view.jm && selected.jd === d;
                const isToday = today.jy === view.jy && today.jm === view.jm && today.jd === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => pick(d)}
                    className={`py-1.5 rounded-lg text-xs font-semibold ${
                      isSel
                        ? 'bg-teal-800 text-white'
                        : isToday
                        ? 'border border-teal-600 text-teal-800'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {toFaDigits(d)}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  onChange(formatJalali(today.jy, today.jm, today.jd));
                  setOpen(false);
                }}
                className="text-xs font-semibold text-teal-800 hover:text-teal-950"
              >
                امروز
              </button>
              <button type="button" onClick={() => setOpen(false)} className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800">
                <X className="w-3.5 h-3.5" />
                بستن
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
