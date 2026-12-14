/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { useAppStore } from '../../store';
import { useScopedStudents } from '../../hooks/useScopedData';
import { jalaliSortKey } from '../../utils/dates';
import { BarChart3 } from 'lucide-react';

interface Bar {
  label: string;
  value: number; // ۰ تا ۱۰۰
  hint: string;
}

const colorFor = (v: number) => (v >= 80 ? 'bg-emerald-500' : v >= 60 ? 'bg-amber-400' : 'bg-rose-500');

const ChartCard: React.FC<{ title: string; subtitle: string; bars: Bar[]; empty: string }> = ({ title, subtitle, bars, empty }) => (
  <div className="bg-white rounded-xl border border-slate-200 p-5">
    <div className="flex items-center gap-2 mb-1">
      <BarChart3 className="w-4 h-4 text-teal-700" />
      <h3 className="text-sm font-bold text-slate-900">{title}</h3>
    </div>
    <p className="text-[11px] text-slate-500 mb-4">{subtitle}</p>
    {bars.length === 0 ? (
      <p className="text-xs text-slate-400 py-8 text-center">{empty}</p>
    ) : (
      <div className="flex items-end justify-between gap-2 h-40" dir="rtl">
        {bars.map((b, i) => (
          <div key={`${b.label}-${i}`} className="flex-1 flex flex-col items-center justify-end h-full min-w-0" title={b.hint}>
            <span className="text-[10px] font-bold text-slate-700 mb-1">{b.value.toLocaleString('fa-IR')}٪</span>
            <div className="w-full max-w-[36px] flex-1 flex items-end">
              <div className={`w-full rounded-t-md ${colorFor(b.value)}`} style={{ height: `${Math.max(4, b.value)}%` }} />
            </div>
            <span className="text-[10px] text-slate-500 mt-1.5 truncate max-w-full">{b.label}</span>
          </div>
        ))}
      </div>
    )}
  </div>
);

/** نمودارهای داشبورد: روند حضور، میانگین آزمون‌ها و توزیع دانش‌آموزان (بر اساس محدوده‌ی دسترسی نقش) */
export const DashboardCharts: React.FC = () => {
  const { attendance, sessions, exams, classes, orgNodes, currentUser } = useAppStore();
  const scoped = useScopedStudents();
  const scopedIds = useMemo(() => new Set(scoped.map((s) => s.id)), [scoped]);

  const attendanceBars = useMemo<Bar[]>(() => {
    const bySession = new Map<string, { present: number; total: number }>();
    attendance
      .filter((a) => scopedIds.has(a.studentId))
      .forEach((a) => {
        const cur = bySession.get(a.sessionId) || { present: 0, total: 0 };
        cur.total += 1;
        if (a.status === 'present' || a.status === 'late') cur.present += 1;
        bySession.set(a.sessionId, cur);
      });
    return Array.from(bySession.entries())
      .map(([id, v]) => {
        const s = sessions.find((x) => x.id === id);
        return { key: jalaliSortKey(s?.date), label: (s?.date || '').slice(5) || '—', value: Math.round((v.present / v.total) * 100), hint: `${s?.classTitle || ''} • ${s?.date || ''}` };
      })
      .sort((a, b) => a.key - b.key)
      .slice(-8)
      .map(({ label, value, hint }) => ({ label, value, hint }));
  }, [attendance, sessions, scopedIds]);

  const examBars = useMemo<Bar[]>(() => {
    return exams
      .map((ex) => {
        const rows = ex.results.filter((r) => scopedIds.has(r.studentId));
        if (rows.length === 0 || !(ex.totalScore > 0)) return null;
        const avg = rows.reduce((s, r) => s + (r.score / ex.totalScore) * 100, 0) / rows.length;
        return { key: jalaliSortKey(ex.examDate), label: ex.title.slice(0, 10), value: Math.round(avg), hint: `${ex.title} • ${ex.examDate}` };
      })
      .filter((x): x is { key: number; label: string; value: number; hint: string } => !!x)
      .sort((a, b) => a.key - b.key)
      .slice(-6)
      .map(({ label, value, hint }) => ({ label, value, hint }));
  }, [exams, scopedIds]);

  // توزیع دانش‌آموزان: برای مدیر واحد به تفکیک کلاس، برای بقیه به تفکیک واحد
  const distribution = useMemo(() => {
    const active = scoped.filter((s) => s.status === 'active');
    const groups =
      currentUser.role === 'unit_manager'
        ? classes
            .filter((c) => c.unitId === currentUser.unitId && c.status === 'active')
            .map((c) => ({ name: c.title, count: active.filter((s) => s.enrolledClassIds.includes(c.id)).length }))
        : orgNodes
            .filter((n) => n.type === 'unit' && n.active)
            .map((n) => ({ name: n.title, count: active.filter((s) => s.unitId === n.id).length }));
    const max = Math.max(1, ...groups.map((g) => g.count));
    return { groups, max };
  }, [scoped, classes, orgNodes, currentUser]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <ChartCard
        title="روند حضور در جلسات اخیر"
        subtitle="درصد حاضر و متأخر در هر جلسه"
        bars={attendanceBars}
        empty="هنوز حضور و غیابی ثبت نشده است."
      />
      <ChartCard
        title="میانگین آخرین آزمون‌ها"
        subtitle="میانگین درصد نمره‌ی هر آزمون"
        bars={examBars}
        empty="هنوز نمره‌ای ثبت نشده است."
      />
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex items-center gap-2 mb-1">
          <BarChart3 className="w-4 h-4 text-teal-700" />
          <h3 className="text-sm font-bold text-slate-900">
            {currentUser.role === 'unit_manager' ? 'دانش‌آموزان هر کلاس' : 'دانش‌آموزان هر واحد'}
          </h3>
        </div>
        <p className="text-[11px] text-slate-500 mb-4">تعداد دانش‌آموز فعال</p>
        {distribution.groups.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">داده‌ای برای نمایش نیست.</p>
        ) : (
          <div className="space-y-2.5 max-h-40 overflow-y-auto">
            {distribution.groups.map((g) => (
              <div key={g.name}>
                <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1">
                  <span className="truncate">{g.name}</span>
                  <span className="font-bold text-slate-800">{g.count.toLocaleString('fa-IR')}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-teal-600 rounded-full" style={{ width: `${(g.count / distribution.max) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
