/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { DrillBack } from '../components/common/DrillDown';
import { ExportMenu } from '../components/common/ExportMenu';
import { useAppStore } from '../store';
import { Pagination, usePagination } from '../components/common/Pagination';
import { exportExcel } from '../utils/exportUtils';
import { printReport } from '../utils/pdfReport';
import { expectedSlots } from '../utils/classSlots';
import { jalaliSortKey } from '../utils/dates';
import { gregorianToJalali } from '../utils/jalaliCalendar';
import { CoachAbsenceStatus } from '../types';
import { UserCheck, FileSpreadsheet, Lock, Printer } from 'lucide-react';

type RowStatus = 'present' | 'cancelled' | 'missing' | 'excused' | 'holiday';

interface Row {
  key: string;
  date: string;
  dateKey: number;
  classId: string;
  classTitle: string;
  coachId: string;
  coachName: string;
  status: RowStatus;
  note?: string;
}

const STATUS_LABEL: Record<RowStatus, string> = {
  present: 'حاضر (حضور و غیاب ثبت شد)',
  cancelled: 'جلسه را لغو کرد',
  missing: 'ثبت نشد (غیبت)',
  excused: 'غیبت موجه',
  holiday: 'تعطیلی',
};

const STATUS_STYLE: Record<RowStatus, string> = {
  present: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-amber-100 text-amber-800',
  missing: 'bg-rose-100 text-rose-800',
  excused: 'bg-sky-100 text-sky-800',
  holiday: 'bg-slate-100 text-slate-600',
};

/**
 * حضور و غیاب مربیان — فقط برای مدیر واحد، به‌صورت خودکار:
 * وقتی مربی حضور و غیاب دانش‌آموزان یک جلسه را ثبت کند، حضورش خودکار حساب می‌شود.
 * جلسه‌ای که طبق برنامه‌ی هفتگی باید برگزار می‌شد ولی حضور و غیابش ثبت نشده، «غیبت» نمایش داده می‌شود.
 * مدیر واحد فقط می‌تواند برای یک روز، «غیبت موجه» یا «تعطیلی» را مشخص کند.
 */
export const CoachAttendanceView: React.FC = () => {
  const { currentUser, classes, sessions, attendance, coachAttendance, setCoachException } = useAppStore();

  const [days, setDays] = useState(28);
  const [coachFilter, setCoachFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | RowStatus>('all');

  const rows = useMemo<Row[]>(() => {
    const out = new Map<string, Row>();
    // «حاضر» فقط وقتی که حضور و غیاب دانش‌آموزان واقعاً ثبت شده باشد؛
    // علامت «برگزارشده» روی جلسه به‌تنهایی کافی نیست.
    const sessionsWithAttendance = new Set(attendance.map((a) => a.sessionId));
    const isHeld = (s: { id: string; classId: string; status: string }) => {
      if (s.status !== 'conducted') return false;
      if (sessionsWithAttendance.has(s.id)) return true;
      // کلاسی که هیچ دانش‌آموزی ندارد، حضور و غیابی هم برای ثبت ندارد
      const cls = classes.find((c) => c.id === s.classId);
      return !!cls && cls.enrolledStudentIds.length === 0;
    };
    const unitClasses = classes.filter((c) => c.unitId === currentUser.unitId && c.status === 'active' && c.coachIds.length > 0);

    unitClasses.forEach((cls) => {
      // هر مربی کلاس باید ردیف مستقل داشته باشد؛ در نسخه قبلی فقط مربی اول محاسبه می‌شد.
      cls.coachIds.forEach((coachId, coachIndex) => {
        const coachName = cls.coachNames[coachIndex] || `مربی ${coachIndex + 1}`;
        const exceptionOf = (date: string) => coachAttendance.find((r) => r.classId === cls.id && r.coachId === coachId && r.date === date);

        // ۱) جلسات مورد انتظار طبق برنامه‌ی هفتگی
        expectedSlots(cls, sessions, days).forEach((slot) => {
          const ses = sessions.find((s) => s.classId === cls.id && jalaliSortKey(s.date) === slot.dateKey);
          const ex = exceptionOf(slot.date);
          const sessionBelongsToCoach = !!ses && (ses.coachId ? ses.coachId === coachId : coachIndex === 0);
          let status: RowStatus;
          let note: string | undefined;
          if (sessionBelongsToCoach && ses && isHeld(ses)) status = 'present';
          else if (sessionBelongsToCoach && ses?.status === 'cancelled' && ses.cancelledBy === 'coach') {
            status = 'cancelled';
            note = ses.cancelReason;
          } else if (ex) {
            status = ex.status === 'holiday' ? 'holiday' : 'excused';
            note = ex.note;
          } else status = 'missing';
          out.set(`${cls.id}|${coachId}|${slot.dateKey}`, {
            key: `${cls.id}|${coachId}|${slot.dateKey}`,
            date: slot.date,
            dateKey: slot.dateKey,
            classId: cls.id,
            classTitle: cls.title,
            coachId,
            coachName: ses?.coachId === coachId ? (ses.coachName || coachName) : coachName,
            status,
            note,
          });
        });

        // ۲) جلسات برگزارشده یا لغوشده‌ی خارج از برنامه؛ فقط برای مربی ثبت‌کننده
        sessions
          .filter((s) => s.classId === cls.id && (s.coachId ? s.coachId === coachId : coachIndex === 0) && (isHeld(s) || (s.status === 'cancelled' && s.cancelledBy === 'coach')))
          .forEach((s) => {
            const k = jalaliSortKey(s.date);
            const key = `${cls.id}|${coachId}|${k}`;
            if (out.has(key)) return;
            out.set(key, {
              key,
              date: s.date,
              dateKey: k,
              classId: cls.id,
              classTitle: cls.title,
              coachId,
              coachName: s.coachName || coachName,
              status: s.status === 'conducted' ? 'present' : 'cancelled',
              note: s.cancelReason,
            });
          });
      });
    });

    const today = new Date();
    const minDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() - days);
    const mj = gregorianToJalali(minDate.getFullYear(), minDate.getMonth() + 1, minDate.getDate());
    const minKey = mj.jy * 10000 + mj.jm * 100 + mj.jd;
    return Array.from(out.values())
      .filter((r) => r.dateKey >= minKey)
      .sort((a, b) => b.dateKey - a.dateKey);
  }, [classes, sessions, attendance, coachAttendance, currentUser.unitId, days]);

  const coachNames = useMemo(() => Array.from(new Set(rows.map((r) => r.coachName))), [rows]);

  const summary = useMemo(() => {
    const map = new Map<string, { present: number; missing: number; cancelled: number; excused: number }>();
    rows.forEach((r) => {
      const cur = map.get(r.coachName) || { present: 0, missing: 0, cancelled: 0, excused: 0 };
      if (r.status === 'present') cur.present += 1;
      else if (r.status === 'missing') cur.missing += 1;
      else if (r.status === 'cancelled') cur.cancelled += 1;
      else cur.excused += 1;
      map.set(r.coachName, cur);
    });
    return Array.from(map.entries()).map(([name, v]) => {
      const base = v.present + v.missing + v.cancelled;
      return { name, ...v, percent: base ? Math.round((v.present / base) * 100) : 100 };
    });
  }, [rows]);

  const coachStep = summary.length > 1 && coachFilter === 'all';
  const filtered = rows.filter((r) => (coachFilter === 'all' || r.coachName === coachFilter) && (statusFilter === 'all' || r.status === statusFilter));
  const pg = usePagination(filtered, 12);

  const setException = (r: Row, status: CoachAbsenceStatus | null) =>
    setCoachException({ classId: r.classId, coachId: r.coachId, date: r.date, status });

  const exportRows = filtered.map((r) => [r.date, r.coachName, r.classTitle, STATUS_LABEL[r.status], r.note || '']);

  return (
    <div className="space-y-6">
      <div className="page-hero p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-teal-700" />
              حضور و غیاب مربیان
            </h1>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              خودکار است: وقتی مربی حضور و غیاب دانش‌آموزان را ثبت می‌کند، حضور خودش هم ثبت می‌شود. جلسه‌ای که طبق برنامه‌ی هفتگی باید برگزار می‌شد
              و ثبت نشده، «غیبت» می‌خورد.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="text-xs p-2 rounded-lg border border-slate-200 bg-white">
              <option value={14}>۱۴ روز اخیر</option>
              <option value={28}>۲۸ روز اخیر</option>
              <option value={60}>۶۰ روز اخیر</option>
            </select>
            <ExportMenu onExcel={() => exportExcel('coach_attendance', 'حضور و غیاب مربیان', ['تاریخ', 'مربی', 'کلاس', 'وضعیت', 'توضیح'], exportRows)} onPdf={() =>
                printReport({
                  title: 'گزارش حضور و غیاب مربیان واحد',
                  subtitle: 'فقط برای مدیر واحد',
                  author: currentUser.fullName,
                  meta: [`${days.toLocaleString('fa-IR')} روز اخیر`],
                  sections: [{ columns: ['تاریخ', 'مربی', 'کلاس', 'وضعیت', 'توضیح'], rows: exportRows }],
                  signatures: ['مدیر واحد'],
                })
              } disabled={filtered.length === 0} label="خروجی مربیان" />
          </div>
        </div>
        <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          این بخش فقط برای مدیر واحد قابل مشاهده است؛ مربی، ولی، دانش‌آموز، مسئول شاخه و معاونت آن را نمی‌بینند.
        </p>
      </div>

      {/* مرحله ۱: کارت هر مربی با درصد حضور — مرحله ۲: جلسات همان مربی */}
      {coachStep && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {summary.map((c) => (
            <button
              key={c.name}
              onClick={() => setCoachFilter(coachFilter === c.name ? 'all' : c.name)}
              className="tap-tile card-soft text-right bg-white rounded-2xl border p-4 hover:border-teal-200"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-slate-900">{c.name}</p>
                <span className={`text-xs font-black ${c.percent >= 90 ? 'text-emerald-700' : c.percent >= 70 ? 'text-amber-700' : 'text-rose-700'}`}>
                  {c.percent.toLocaleString('fa-IR')}٪
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                حاضر <strong className="text-emerald-700">{c.present.toLocaleString('fa-IR')}</strong> • غیبت{' '}
                <strong className="text-rose-700">{c.missing.toLocaleString('fa-IR')}</strong> • لغو{' '}
                <strong className="text-amber-700">{c.cancelled.toLocaleString('fa-IR')}</strong>
                {c.excused > 0 && (
                  <>
                    {' '}
                    • موجه/تعطیل <strong>{c.excused.toLocaleString('fa-IR')}</strong>
                  </>
                )}
              </p>
            </button>
          ))}
        </div>
      )}

      {!coachStep && summary.length > 1 && (
        <DrillBack title={coachFilter} backLabel="همه مربیان" onBack={() => setCoachFilter('all')} count={filtered.length} countLabel="جلسه" />
      )}
      {!coachStep && (
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-bold text-slate-900 ml-auto">جلسات {coachFilter === 'all' ? 'همه‌ی مربیان' : coachFilter}</h3>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="text-xs p-2 rounded-lg border border-slate-200 bg-white"
          >
            <option value="all">همه وضعیت‌ها</option>
            {(Object.keys(STATUS_LABEL) as RowStatus[]).map((k) => (
              <option key={k} value={k}>
                {STATUS_LABEL[k]}
              </option>
            ))}
          </select>
          {coachNames.length > 1 && (
            <select value={coachFilter} onChange={(e) => setCoachFilter(e.target.value)} className="text-xs p-2 rounded-lg border border-slate-200 bg-white">
              <option value="all">همه مربیان</option>
              {coachNames.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          )}
        </div>
        {filtered.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-400">در این بازه موردی نیست.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {pg.pageItems.map((r) => (
              <div key={r.key} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900">
                    {r.coachName} <span className="text-xs font-normal text-slate-500">— {r.classTitle}</span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {r.date}
                    {r.note ? ` • ${r.note}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_STYLE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
                  {r.status === 'missing' && (
                    <>
                      <button onClick={() => setException(r, 'excused')} className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
                        موجه
                      </button>
                      <button onClick={() => setException(r, 'holiday')} className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
                        تعطیلی
                      </button>
                    </>
                  )}
                  {(r.status === 'excused' || r.status === 'holiday') && (
                    <button onClick={() => setException(r, null)} className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] text-slate-500 hover:bg-slate-50">
                      لغو استثنا
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        <Pagination {...pg} onChange={pg.setPage} />
      </div>
      )}
    </div>
  );
};
