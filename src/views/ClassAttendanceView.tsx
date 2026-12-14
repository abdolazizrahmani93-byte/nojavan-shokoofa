/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../store';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import { todayJalaliText, jalaliSortKey } from '../utils/dates';
import { AttendanceStatus } from '../types';
import { CheckCheck, Plus, Save, UserCheck } from 'lucide-react';

const OPTIONS: { status: AttendanceStatus; label: string; on: string }[] = [
  { status: 'present', label: 'حاضر', on: 'bg-emerald-600 text-white border-emerald-600' },
  { status: 'absent', label: 'غایب', on: 'bg-rose-600 text-white border-rose-600' },
  { status: 'late', label: 'تأخیر', on: 'bg-amber-500 text-white border-amber-500' },
  { status: 'excused', label: 'موجه', on: 'bg-sky-600 text-white border-sky-600' },
];

type Draft = Record<string, { status: AttendanceStatus; note: string }>;

/** ثبت سریع حضور و غیاب دانش‌آموزان هر جلسه کلاس (فقط مربی) */
export const ClassAttendanceView: React.FC = () => {
  const { currentUser, classes, students, sessions, attendance, addSession, logSessionAttendance, cancelSessionByCoach, restoreSession, optionLists } =
    useAppStore();
  const cancelReasons = [...optionLists.sessionCancelReasons.map((o) => o.label).filter((r) => r !== 'سایر'), 'سایر'];

  const myClasses = useMemo(
    () =>
      classes.filter((c) => {
        if (c.status !== 'active') return false;
        // ثبت حضور و غیاب دانش‌آموزان فقط توسط مربی همان کلاس
        return currentUser.role === 'coach' && c.coachIds.includes(currentUser.coachId || '');
      }),
    [classes, currentUser]
  );

  const [classId, setClassId] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [draft, setDraft] = useState<Draft>({});
  const [message, setMessage] = useState('');
  const [newDate, setNewDate] = useState(todayJalaliText());
  const [newTitle, setNewTitle] = useState('');
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState(optionLists.sessionCancelReasons[0]?.label || 'سایر');
  const [cancelOther, setCancelOther] = useState('');

  const cls = myClasses.find((c) => c.id === classId) || myClasses[0];
  const activeClassId = cls?.id || '';

  const classSessions = useMemo(
    () =>
      sessions
        .filter((s) => s.classId === activeClassId)
        .sort((a, b) => jalaliSortKey(b.date) - jalaliSortKey(a.date) || b.sessionNumber - a.sessionNumber),
    [sessions, activeClassId]
  );

  const session = classSessions.find((s) => s.id === sessionId) || null;

  const roster = useMemo(
    () =>
      cls
        ? students.filter((s) => s.status === 'active' && (cls.enrolledStudentIds.includes(s.id) || s.enrolledClassIds.includes(cls.id)))
        : [],
    [students, cls]
  );

  // بارگذاری وضعیت ثبت‌شده یا مقدار پیش‌فرض «حاضر»
  useEffect(() => {
    if (!session) {
      setDraft({});
      return;
    }
    const existing = attendance.filter((a) => a.sessionId === session.id);
    const next: Draft = {};
    roster.forEach((s) => {
      const rec = existing.find((a) => a.studentId === s.id);
      next[s.id] = { status: rec ? rec.status : 'present', note: rec?.note || '' };
    });
    setDraft(next);
    setMessage('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id, roster.length]);

  const setStatus = (studentId: string, status: AttendanceStatus) =>
    setDraft((d) => ({ ...d, [studentId]: { ...(d[studentId] || { note: '' }), status } }));

  const setNote = (studentId: string, note: string) =>
    setDraft((d) => ({ ...d, [studentId]: { ...(d[studentId] || { status: 'present' }), note } }));

  const markAll = (status: AttendanceStatus) =>
    setDraft((d) => Object.fromEntries(roster.map((s) => [s.id, { status, note: d[s.id]?.note || '' }])));

  const counts = useMemo(() => {
    const c = { present: 0, absent: 0, late: 0, excused: 0 };
    roster.forEach((s) => {
      const st = draft[s.id]?.status;
      if (st) c[st] += 1;
    });
    return c;
  }, [draft, roster]);

  const handleCreateSession = () => {
    if (!cls) return;
    const number = classSessions.reduce((m, s) => Math.max(m, s.sessionNumber), 0) + 1;
    const created = addSession({
      classId: cls.id,
      classTitle: cls.title,
      sessionNumber: number,
      date: newDate,
      title: newTitle.trim() || `جلسه ${number.toLocaleString('fa-IR')}`,
      coachId: currentUser.role === 'coach' ? currentUser.coachId || cls.coachIds[0] || '' : cls.coachIds[0] || '',
      coachName: currentUser.role === 'coach' ? currentUser.fullName : cls.coachNames[0] || '',
      status: 'scheduled',
    });
    setSessionId(created.id);
    setIsNewOpen(false);
    setNewTitle('');
  };

  const handleSave = () => {
    if (!session) return;
    logSessionAttendance(
      session.id,
      roster.map((s) => ({
        studentId: s.id,
        status: draft[s.id]?.status || 'present',
        note: draft[s.id]?.note?.trim() || undefined,
      }))
    );
    setMessage(`حضور و غیاب ${roster.length.toLocaleString('fa-IR')} دانش‌آموز ثبت شد.`);
  };

  if (myClasses.length === 0) {
    return (
      <div className="bg-white p-8 rounded-2xl border border-slate-200 text-xs text-slate-500 text-center">
        کلاس فعالی برای ثبت حضور و غیاب یافت نشد.
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-20">
      <div className="page-hero p-5">
        <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-teal-700" />
          ثبت سریع حضور و غیاب کلاس
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          همه به‌طور پیش‌فرض «حاضر» هستند؛ فقط غایب‌ها و متأخرها را تغییر دهید و ذخیره کنید.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">کلاس</label>
          <select
            value={activeClassId}
            onChange={(e) => {
              setClassId(e.target.value);
              setSessionId('');
            }}
            className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
          >
            {myClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} — {c.unitName}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">جلسه</label>
          <div className="flex items-center gap-2">
            <select
              value={session?.id || ''}
              onChange={(e) => setSessionId(e.target.value)}
              className="flex-1 text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
            >
              <option value="">— یک جلسه انتخاب کنید —</option>
              {classSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.date}){s.status === 'conducted' ? ' ✓' : s.status === 'cancelled' ? ' ✗ لغو شد' : ''}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setNewDate(todayJalaliText());
                setIsNewOpen((v) => !v);
              }}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-teal-800 text-white text-xs font-semibold hover:bg-teal-700 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              جلسه جدید
            </button>
          </div>
        </div>

        {isNewOpen && (
          <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <JalaliDateInput value={newDate} onChange={setNewDate} />
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="عنوان جلسه (اختیاری)"
              className="text-xs p-2.5 rounded-lg border border-slate-300"
            />
            <button type="button" onClick={handleCreateSession} className="px-5 py-2.5 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800">
              ایجاد
            </button>
          </div>
        )}
      </div>

      {session && session.status !== 'cancelled' && session.status !== 'conducted' && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          {!showCancel ? (
            <button onClick={() => setShowCancel(true)} className="text-xs font-semibold text-rose-700 hover:text-rose-900">
              این جلسه برگزار نمی‌شود؟ لغو جلسه
            </button>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-800">دلیل لغو جلسه</p>
              <select value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white">
                {cancelReasons.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              {cancelReason === 'سایر' && (
                <input value={cancelOther} onChange={(e) => setCancelOther(e.target.value)} placeholder="دلیل را بنویسید" className="w-full text-xs p-2.5 rounded-lg border border-slate-300" />
              )}
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    const res = cancelSessionByCoach(session.id, cancelReason === 'سایر' ? cancelOther : cancelReason);
                    setMessage(res.message);
                    setShowCancel(false);
                  }}
                  className="px-4 py-2 rounded-lg bg-rose-700 text-white text-xs font-bold hover:bg-rose-800"
                >
                  تأیید لغو جلسه
                </button>
                <button onClick={() => setShowCancel(false)} className="px-4 py-2 rounded-lg text-xs text-slate-600 hover:bg-slate-100">
                  انصراف
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {session && session.status === 'cancelled' && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-2 text-center">
          <p className="text-sm font-bold text-amber-900">این جلسه لغو شده است{session.cancelReason ? ` (${session.cancelReason})` : ''}.</p>
          <p className="text-xs text-amber-800">دانش‌آموزان و اولیا این جلسه را در بخش «لغوشده» می‌بینند.</p>
          {session.cancelledBy === 'coach' && (
            <button onClick={() => restoreSession(session.id)} className="px-4 py-2 rounded-lg bg-teal-800 text-white text-xs font-bold hover:bg-teal-700">
              فعال‌سازی دوباره‌ی جلسه
            </button>
          )}
        </div>
      )}

      {!session ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-400">
          یک جلسه را انتخاب کنید یا جلسه‌ی جدید بسازید.
        </div>
      ) : session.status === 'cancelled' ? null : roster.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-400">
          دانش‌آموز فعالی در این کلاس ثبت‌نام نشده است.
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <button
              onClick={() => markAll('present')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 text-emerald-800 font-bold hover:bg-emerald-50"
            >
              <CheckCheck className="w-4 h-4" />
              همه حاضر
            </button>
            <span className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-bold">حاضر: {counts.present.toLocaleString('fa-IR')}</span>
            <span className="px-2 py-1 rounded-lg bg-rose-100 text-rose-800 font-bold">غایب: {counts.absent.toLocaleString('fa-IR')}</span>
            <span className="px-2 py-1 rounded-lg bg-amber-100 text-amber-800 font-bold">تأخیر: {counts.late.toLocaleString('fa-IR')}</span>
            <span className="px-2 py-1 rounded-lg bg-sky-100 text-sky-800 font-bold">موجه: {counts.excused.toLocaleString('fa-IR')}</span>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
            {roster.map((s, idx) => {
              const cur = draft[s.id]?.status || 'present';
              return (
                <div key={s.id} className="p-3 sm:p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">
                      <span className="text-[11px] text-slate-400 font-mono ml-2">{(idx + 1).toLocaleString('fa-IR')}</span>
                      {s.fullName}
                    </p>
                    <div className="grid grid-cols-4 gap-1.5 w-full sm:w-auto">
                      {OPTIONS.map((o) => (
                        <button
                          key={o.status}
                          type="button"
                          onClick={() => setStatus(s.id, o.status)}
                          className={`px-3 py-2.5 rounded-lg border text-xs font-bold transition-colors ${
                            cur === o.status ? o.on : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {cur !== 'present' && (
                    <input
                      value={draft[s.id]?.note || ''}
                      onChange={(e) => setNote(s.id, e.target.value)}
                      placeholder="توضیح (اختیاری): مثلاً بیماری، سفر، دلیل تأخیر..."
                      className="w-full text-xs p-2 rounded-lg border border-slate-200"
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="sticky bottom-2 z-10 bg-white/95 backdrop-blur border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-3 shadow-lg">
            <span className="text-xs text-teal-800 font-semibold">{message}</span>
            <button
              onClick={handleSave}
              className="flex items-center gap-2 px-6 py-2.5 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700"
            >
              <Save className="w-4 h-4" />
              ذخیره حضور و غیاب
            </button>
          </div>
        </>
      )}
    </div>
  );
};
