/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { canExportReports } from '../utils/exportAccess';
import { PageIcon } from '../components/common/PageKit';
import { useAppStore } from '../store';
import { useScopedStudents } from '../hooks/useScopedData';
import { ClassRoom } from '../types';
import { printReport } from '../utils/pdfReport';
import { CalendarRange, Clock, MapPin, Pencil, Plus, Printer, Trash2, X } from 'lucide-react';

const DAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه'];

// نام روز را با/بدون نیم‌فاصله و فاصله یکسان می‌کند
const norm = (s: string) => (s || '').replace(/[\u200c\s]/g, '');
const DAY_KEYS = DAYS.map(norm);

const FA = '۰۱۲۳۴۵۶۷۸۹';
const toEn = (s: string) => (s || '').replace(/[۰-۹]/g, (d) => String(FA.indexOf(d)));
const toFa = (s: string) => s.replace(/\d/g, (d) => FA[Number(d)]);

/** «۱۶:۰۰ الی ۱۷:۳۰» ← {start: 960, end: 1050} */
const parseRange = (t: string): { start: number; end: number } | null => {
  const m = [...toEn(t).matchAll(/(\d{1,2}):(\d{2})/g)];
  if (m.length === 0) return null;
  const mins = (x: RegExpMatchArray) => Number(x[1]) * 60 + Number(x[2]);
  const start = mins(m[0]);
  return { start, end: m[1] ? mins(m[1]) : start + 60 };
};

const timeKey = (t: string): number => parseRange(t)?.start ?? 9999;

const toInputTime = (mins: number) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

interface Slot {
  classId: string;
  idx: number;
  title: string;
  time: string;
  location: string;
  coaches: string;
  unit: string;
}

interface FormState {
  classId: string;
  idx: number | null; // null = افزودن
  day: string;
  start: string;
  end: string;
  location: string;
}

/** برنامه‌ی هفتگی کلاس‌ها؛ مدیر واحد زمان جلسات کلاس‌های واحد خودش را تنظیم می‌کند. */
export const WeeklyScheduleView: React.FC = () => {
  const { currentUser, classes, orgNodes, updateClass } = useAppStore();
  const scopedStudents = useScopedStudents();
  const [unitFilter, setUnitFilter] = useState('all');
  const [form, setForm] = useState<FormState | null>(null);
  const [error, setError] = useState('');

  const isGlobal = ['branch_lead', 'social_deputy', 'system_admin'].includes(currentUser.role);
  const canEdit = currentUser.role === 'unit_manager';

  const visibleClasses = useMemo(() => {
    const active = classes.filter((c) => c.status === 'active');
    switch (currentUser.role) {
      case 'coach':
        return active.filter((c) => c.coachIds.includes(currentUser.coachId || ''));
      case 'unit_manager':
        return active.filter((c) => c.unitId === currentUser.unitId);
      case 'parent':
      case 'student': {
        const ids = new Set(scopedStudents.flatMap((s) => s.enrolledClassIds));
        return active.filter((c) => ids.has(c.id));
      }
      default:
        return active.filter((c) => unitFilter === 'all' || c.unitId === unitFilter);
    }
  }, [classes, currentUser, scopedStudents, unitFilter]);

  const { byDay, others } = useMemo(() => {
    const map: Record<string, Slot[]> = {};
    DAY_KEYS.forEach((k) => (map[k] = []));
    const other: (Slot & { day: string })[] = [];
    visibleClasses.forEach((c) =>
      (c.schedule || []).forEach((sc, idx) => {
        const slot: Slot = {
          classId: c.id,
          idx,
          title: c.title,
          time: sc.time,
          location: sc.location,
          coaches: (c.coachNames || []).join('، '),
          unit: c.unitName,
        };
        const k = norm(sc.day);
        if (map[k]) map[k].push(slot);
        else other.push({ ...slot, day: sc.day });
      })
    );
    Object.values(map).forEach((list) => list.sort((a, b) => timeKey(a.time) - timeKey(b.time)));
    return { byDay: map, others: other };
  }, [visibleClasses]);

  const total = Object.values(byDay).reduce((n, l) => n + l.length, 0) + others.length;

  const handlePdf = () =>
    printReport({
      title: 'برنامه‌ی هفتگی کلاس‌ها',
      author: currentUser.fullName,
      meta: [isGlobal ? (unitFilter === 'all' ? 'همه واحدها' : `واحد: ${orgNodes.find((n) => n.id === unitFilter)?.title || ''}`) : `${visibleClasses.length.toLocaleString('fa-IR')} کلاس فعال`],
      landscape: false,
      sections: [
        {
          columns: ['روز', 'ساعت', 'کلاس', 'مربی', 'مکان', ...(isGlobal ? ['واحد'] : [])],
          rows: [
            ...DAYS.flatMap((day) => byDay[norm(day)].map((s) => [day, s.time, s.title, s.coaches, s.location, ...(isGlobal ? [s.unit] : [])])),
            ...others.map((o) => [o.day, o.time, o.title, o.coaches, o.location, ...(isGlobal ? [o.unit] : [])]),
          ],
        },
      ],
    });

  const openAdd = () => {
    setError('');
    setForm({ classId: visibleClasses[0]?.id || '', idx: null, day: DAYS[0], start: '16:00', end: '17:30', location: '' });
  };

  const openEdit = (slot: Slot, day: string) => {
    const cls = classes.find((c) => c.id === slot.classId);
    const range = parseRange(slot.time);
    setError('');
    setForm({
      classId: slot.classId,
      idx: slot.idx,
      day: DAYS.find((d) => norm(d) === norm(day)) || DAYS[0],
      start: range ? toInputTime(range.start) : '16:00',
      end: range ? toInputTime(range.end) : '17:30',
      location: cls?.schedule[slot.idx]?.location || slot.location || '',
    });
  };

  const saveClassSchedule = (cls: ClassRoom, schedule: ClassRoom['schedule']) => updateClass(cls.id, { schedule });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || !canEdit) return;
    const cls = visibleClasses.find((c) => c.id === form.classId);
    if (!cls) {
      setError('کلاس را انتخاب کنید.');
      return;
    }
    const [sh, sm] = form.start.split(':').map(Number);
    const [eh, em] = form.end.split(':').map(Number);
    const start = sh * 60 + sm;
    const end = eh * 60 + em;
    if (!form.start || !form.end || !(end > start)) {
      setError('ساعت پایان باید بعد از ساعت شروع باشد.');
      return;
    }

    // تداخل مربی: یک مربی نمی‌تواند همزمان در دو کلاس باشد
    for (const other of classes.filter((c) => c.status === 'active')) {
      const shared = other.coachIds.filter((id) => cls.coachIds.includes(id));
      if (shared.length === 0) continue;
      for (let i = 0; i < other.schedule.length; i++) {
        if (other.id === cls.id && i === form.idx) continue;
        const sc = other.schedule[i];
        const r = parseRange(sc.time);
        if (norm(sc.day) === norm(form.day) && r && start < r.end && r.start < end) {
          const name = other.coachNames[other.coachIds.indexOf(shared[0])] || 'مربی';
          setError(`${name} در همین روز و ساعت کلاس «${other.title}» (${sc.time}) را دارد. زمان دیگری انتخاب کنید.`);
          return;
        }
      }
    }

    // تداخل مکان (هشدار غیرالزامی)
    const loc = form.location.trim();
    if (loc) {
      const clash = classes
        .filter((c) => c.status === 'active' && c.unitId === cls.unitId)
        .flatMap((c) => c.schedule.map((sc, i) => ({ c, sc, i })))
        .find(({ c, sc, i }) => {
          if (c.id === cls.id && i === form.idx) return false;
          const r = parseRange(sc.time);
          return norm(sc.day) === norm(form.day) && sc.location.trim() === loc && !!r && start < r.end && r.start < end;
        });
      if (clash && !window.confirm(`مکان «${loc}» در این زمان برای کلاس «${clash.c.title}» هم ثبت شده است. باز هم ذخیره شود؟`)) {
        return;
      }
    }

    const entry = { day: form.day, time: `${toFa(form.start)} الی ${toFa(form.end)}`, location: loc };
    const schedule = [...cls.schedule];
    if (form.idx === null) schedule.push(entry);
    else schedule[form.idx] = entry;
    saveClassSchedule(cls, schedule);
    setForm(null);
  };

  const handleDelete = (slot: Slot) => {
    const cls = classes.find((c) => c.id === slot.classId);
    if (!cls || !canEdit) return;
    if (window.confirm(`این جلسه‌ی هفتگی از کلاس «${cls.title}» حذف شود؟`)) {
      saveClassSchedule(cls, cls.schedule.filter((_, i) => i !== slot.idx));
    }
  };

  return (
    <div className="space-y-5">
      <div className="page-hero has-icon p-5 flex flex-wrap items-center justify-between gap-3">
<PageIcon />
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <CalendarRange className="w-5 h-5 text-teal-700" />
            برنامه‌ی هفتگی
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {total.toLocaleString('fa-IR')} جلسه‌ی هفتگی از {visibleClasses.length.toLocaleString('fa-IR')} کلاس فعال.{' '}
            {canEdit
              ? 'با «افزودن زمان جلسه» برنامه‌ی کلاس‌های واحد خودتان را تنظیم کنید.'
              : 'برنامه‌ی هر کلاس را مدیر همان واحد تنظیم می‌کند.'}
          </p>
        </div>
        <div className="no-print flex items-center gap-2">
          {isGlobal && (
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="text-xs p-2 rounded-lg border border-slate-200 bg-white"
            >
              <option value="all">همه واحدها</option>
              {orgNodes
                .filter((n) => n.type === 'unit')
                .map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
            </select>
          )}
          {canEdit && (
            <button
              onClick={openAdd}
              disabled={visibleClasses.length === 0}
              className="flex items-center gap-2 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 disabled:opacity-40"
            >
              <Plus className="w-4 h-4" />
              افزودن زمان جلسه
            </button>
          )}
          {canExportReports(currentUser.role) && (
            <button
              onClick={handlePdf}
              className="flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="w-4 h-4" />
              خروجی PDF
            </button>
          )}
        </div>
      </div>

      {total === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-400">
          زمان‌بندی‌ای برای نمایش ثبت نشده است.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {DAYS.map((day) => {
            const list = byDay[norm(day)];
            return (
              <div key={day} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className={`px-3 py-2 text-xs font-bold ${list.length ? 'bg-teal-800 text-white' : 'bg-slate-100 text-slate-500'}`}>
                  {day}
                </div>
                <div className="p-2 space-y-2 min-h-[64px]">
                  {list.length === 0 ? (
                    <p className="text-[11px] text-slate-300 text-center pt-3">—</p>
                  ) : (
                    list.map((s) => (
                      <div key={`${s.classId}-${s.idx}`} className="p-2.5 rounded-lg bg-teal-50/70 border border-teal-100 space-y-1">
                        <div className="flex items-start justify-between gap-1">
                          <p className="text-xs font-bold text-slate-900 leading-snug">{s.title}</p>
                          {canEdit && (
                            <span className="no-print flex items-center shrink-0">
                              <button onClick={() => openEdit(s, day)} className="p-1 text-slate-400 hover:text-teal-800" aria-label="ویرایش">
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button onClick={() => handleDelete(s)} className="p-1 text-slate-400 hover:text-rose-700" aria-label="حذف">
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-teal-700" />
                          {s.time}
                        </p>
                        {s.location && (
                          <p className="text-[11px] text-slate-500 flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {s.location}
                          </p>
                        )}
                        {s.coaches && <p className="text-[10px] text-slate-500">مربی: {s.coaches}</p>}
                        {isGlobal && <p className="text-[10px] text-slate-400">{s.unit}</p>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {others.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 space-y-1">
          <p className="font-bold">زمان‌بندی‌هایی که روز هفته‌شان مشخص نیست:</p>
          {others.map((o, i) => (
            <p key={i} className="flex items-center gap-2">
              <span>
                {o.title} — {o.day} {o.time}
              </span>
              {canEdit && (
                <button onClick={() => openEdit(o, o.day)} className="text-teal-800 font-semibold">
                  اصلاح
                </button>
              )}
            </p>
          ))}
        </div>
      )}

      {form && canEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs" dir="rtl">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{form.idx === null ? 'افزودن زمان جلسه‌ی هفتگی' : 'ویرایش زمان جلسه'}</h3>
              <button onClick={() => setForm(null)} className="text-slate-400 hover:text-slate-700" aria-label="بستن">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">کلاس</label>
                <select
                  value={form.classId}
                  disabled={form.idx !== null}
                  onChange={(e) => setForm({ ...form, classId: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white disabled:bg-slate-50"
                >
                  {visibleClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                      {c.coachNames.length ? ` — ${c.coachNames.join('، ')}` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">روز هفته</label>
                <select
                  value={form.day}
                  onChange={(e) => setForm({ ...form, day: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  {DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">از ساعت</label>
                  <input
                    type="time"
                    value={form.start}
                    onChange={(e) => setForm({ ...form, start: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 font-mono"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">تا ساعت</label>
                  <input
                    type="time"
                    value={form.end}
                    onChange={(e) => setForm({ ...form, end: e.target.value })}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 font-mono"
                    dir="ltr"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">مکان برگزاری</label>
                <input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="مثلاً سالن همایش، کلاس ۲"
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
              </div>
              {error && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5 leading-relaxed">{error}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setForm(null)} className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg">
                  انصراف
                </button>
                <button type="submit" className="px-5 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700">
                  ذخیره
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
