import React from 'react';
import { useAppStore } from '../store';
import { useScopedStudents } from '../hooks/useScopedData';
import { CalendarDays, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';

/** نمای محدود حضور و غیاب برای خود دانش‌آموز یا فرزندان همان ولی؛ هرگز جلسات کادر را نمایش نمی‌دهد. */
export const ParentAttendanceView: React.FC = () => {
  const { currentUser, sessions, attendance, classes } = useAppStore();
  const scopedStudents = useScopedStudents();
  const childIds = new Set(scopedStudents.map((s) => s.id));
  const rows = sessions
    .filter((session) => classes.some((c) => c.id === session.classId && scopedStudents.some((s) => s.enrolledClassIds.includes(c.id))))
    .map((session) => {
      const records = attendance.filter((a) => a.sessionId === session.id && childIds.has(a.studentId));
      return { session, records };
    })
    .sort((a, b) => a.session.date.localeCompare(b.session.date));

  const upcoming = rows.filter(({ session }) => session.status === 'scheduled');
  const cancelled = rows.filter(({ session }) => session.status === 'cancelled');
  const held = rows.filter(({ session }) => session.status === 'conducted');
  const attended = held.filter(({ records }) => records.some((r) => r.status === 'present' || r.status === 'late'));
  const absent = held.filter(({ records }) => records.some((r) => r.status === 'absent' || r.status === 'excused'));

  const groups = [
    { title: 'کلاس‌های آینده', items: upcoming, icon: CalendarDays, tone: 'text-sky-700 bg-sky-50' },
    { title: 'کلاس‌های برگزارشده با حضور', items: attended, icon: CheckCircle2, tone: 'text-emerald-700 bg-emerald-50' },
    { title: 'کلاس‌های برگزارشده با غیبت', items: absent, icon: AlertCircle, tone: 'text-rose-700 bg-rose-50' },
    { title: 'کلاس‌های لغوشده توسط مربی', items: cancelled.filter(({ session }) => session.cancelledBy === 'coach'), icon: XCircle, tone: 'text-slate-700 bg-slate-100' },
  ];

  return <div className="space-y-5">
    <div className="page-hero p-5">
      <h1 className="text-lg font-bold text-slate-900">حضور و غیاب {currentUser.role === 'parent' ? 'فرزندان' : 'من'}</h1>
      <p className="text-xs text-slate-500 mt-1">فقط کلاس‌های مربوط به {currentUser.role === 'parent' ? 'فرزند یا فرزندان شما' : 'خود شما'} نمایش داده می‌شود.</p>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {groups.map(({ title, items, icon: Icon, tone }) => <section key={title} className="bg-white border border-slate-200 rounded-2xl p-4">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-800 mb-3"><span className={`p-2 rounded-lg ${tone}`}><Icon className="w-4 h-4" /></span>{title}<span className="text-xs text-slate-400">({items.length})</span></h2>
        {items.length ? <div className="space-y-2">{items.map(({ session, records }) => <div key={session.id} className="border border-slate-100 rounded-xl p-3 text-xs">
          <div className="font-bold text-slate-800">{session.classTitle}</div><div className="text-slate-500 mt-1">{session.date} · {session.title}</div>
          {records.map((r) => <div key={r.id} className="mt-1 text-slate-600">{r.studentName}: {r.status === 'present' ? 'حاضر' : r.status === 'late' ? 'با تأخیر' : r.status === 'excused' ? 'غیبت موجه' : r.status === 'absent' ? 'غایب' : 'ثبت‌نشده'}</div>)}
          {session.status === 'cancelled' && session.cancelReason && <p className="text-slate-500 mt-1">علت لغو: {session.cancelReason}</p>}
        </div>)}</div> : <p className="text-xs text-slate-400 py-4 text-center">موردی ثبت نشده است.</p>}
      </section>)}
    </div>
  </div>;
};
