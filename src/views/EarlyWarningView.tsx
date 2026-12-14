/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ExpandableCard, InitialAvatar, EmptyBox } from '../components/common/DrillDown';
import React, { useMemo, useState } from 'react';
import { PageIcon } from '../components/common/PageKit';
import { ExportMenu } from '../components/common/ExportMenu';
import { useAppStore } from '../store';
import { printReport } from '../utils/pdfReport';
import { useScopedStudents } from '../hooks/useScopedData';
import { Pagination, usePagination } from '../components/common/Pagination';
import { daysSince, jalaliSortKey } from '../utils/dates';
import { isNotifyEmailConfigured, sendNotificationEmail } from '../services/emailService';
import { Student } from '../types';
import { ShieldAlert, Settings2, MessageSquare, Mail, X, FileSpreadsheet , Printer } from 'lucide-react';
import { exportExcel } from '../utils/exportUtils';

interface Thresholds {
  lastSessions: number; // تعداد جلسات اخیر برای بررسی غیبت
  absences: number; // حداقل غیبت غیرموجه در جلسات اخیر
  scoreDrop: number; // افت نمره (درصد) بین دو آزمون آخر
  lowScore: number; // نمره زیر این درصد هشدار می‌شود
  negatives: number; // تعداد موارد انضباطی ۳۰ روز اخیر
  totalUnexcused: number; // مجموع غیبت غیرموجه کل دوره
}

const DEFAULTS: Thresholds = {
  lastSessions: 6,
  absences: 3,
  scoreDrop: 15,
  lowScore: 50,
  negatives: 2,
  totalUnexcused: 6,
};

const FIELD_LABELS: Record<keyof Thresholds, string> = {
  lastSessions: 'تعداد جلسات اخیر برای بررسی غیبت',
  absences: 'غیبت غیرموجه در جلسات اخیر (حداقل)',
  scoreDrop: 'افت نمره بین دو آزمون آخر (درصد)',
  lowScore: 'نمره آخر کمتر از (درصد)',
  negatives: 'موارد انضباطی ۳۰ روز اخیر (حداقل)',
  totalUnexcused: 'مجموع غیبت غیرموجه کل دوره (حداقل)',
};

interface Risk {
  student: Student;
  level: 'high' | 'medium';
  reasons: string[];
}

interface EarlyWarningProps {
  /** ثبت مستقیم در رفتار و انضباط */
  onRecord?: (studentId: string, reasonsText: string) => void;
}

export const EarlyWarningView: React.FC<EarlyWarningProps> = ({ onRecord }) => {
  const { attendance, sessions, exams, behaviorRecords, users, sendDirectMessage, currentUser } = useAppStore();
  const scopedStudents = useScopedStudents();

  const [th, setTh] = useState<Thresholds>(DEFAULTS);
  const [showSettings, setShowSettings] = useState(false);
  const [levelFilter, setLevelFilter] = useState<'all' | 'high' | 'medium'>('all');
  const [notice, setNotice] = useState('');
  const [msgTarget, setMsgTarget] = useState<Risk | null>(null);
  const [msgBody, setMsgBody] = useState('');

  const risks = useMemo<Risk[]>(() => {
    const sessionDate = new Map(sessions.map((s) => [s.id, s.date]));
    const out: Risk[] = [];

    scopedStudents
      .filter((s) => s.status === 'active')
      .forEach((student) => {
        const reasons: string[] = [];
        let severe = false;

        // ۱) غیبت در جلسات اخیر
        const recs = attendance
          .filter((a) => a.studentId === student.id)
          .map((a) => ({ a, key: jalaliSortKey(sessionDate.get(a.sessionId)) }))
          .sort((x, y) => y.key - x.key)
          .slice(0, th.lastSessions);
        const recentAbsent = recs.filter((r) => r.a.status === 'absent').length;
        if (recentAbsent >= th.absences) {
          reasons.push(`${recentAbsent.toLocaleString('fa-IR')} غیبت غیرموجه در ${recs.length.toLocaleString('fa-IR')} جلسه اخیر`);
        }

        // ۲) افت یا ضعف نمره
        const scores = exams
          .map((ex) => {
            const r = ex.results.find((x) => x.studentId === student.id);
            return r && ex.totalScore > 0 ? { key: jalaliSortKey(ex.examDate), pct: (r.score / ex.totalScore) * 100, title: ex.title } : null;
          })
          .filter((x): x is { key: number; pct: number; title: string } => !!x)
          .sort((a, b) => a.key - b.key);
        if (scores.length >= 2) {
          const last = scores[scores.length - 1];
          const prev = scores[scores.length - 2];
          if (prev.pct - last.pct >= th.scoreDrop) {
            reasons.push(`افت نمره از ${Math.round(prev.pct).toLocaleString('fa-IR')}٪ به ${Math.round(last.pct).toLocaleString('fa-IR')}٪`);
          }
        }
        if (scores.length >= 1 && scores[scores.length - 1].pct < th.lowScore) {
          reasons.push(`نمره آخرین آزمون پایین (${Math.round(scores[scores.length - 1].pct).toLocaleString('fa-IR')}٪)`);
        }

        // ۳) رفتار و انضباط
        const negs = behaviorRecords.filter((b) => b.studentId === student.id && b.kind === 'negative');
        const recentNegs = negs.filter((b) => {
          const d = daysSince(b.date);
          return d !== null && d <= 30;
        });
        if (recentNegs.length >= th.negatives) {
          reasons.push(`${recentNegs.length.toLocaleString('fa-IR')} مورد انضباطی در ۳۰ روز اخیر`);
        }
        if (negs.some((b) => b.severity === 3)) {
          reasons.push('سابقه مورد انضباطی جدی');
          severe = true;
        }

        // ۴) مجموع غیبت غیرموجه
        const unexcused = Math.max(0, student.totalAbsences - student.excusedAbsences);
        if (unexcused >= th.totalUnexcused) {
          reasons.push(`مجموع ${unexcused.toLocaleString('fa-IR')} غیبت غیرموجه در این دوره`);
        }

        if (reasons.length > 0) {
          out.push({ student, reasons, level: severe || reasons.length >= 2 ? 'high' : 'medium' });
        }
      });

    return out.sort((a, b) => (a.level === b.level ? b.reasons.length - a.reasons.length : a.level === 'high' ? -1 : 1));
  }, [scopedStudents, attendance, sessions, exams, behaviorRecords, th]);

  const filtered = risks.filter((r) => levelFilter === 'all' || r.level === levelFilter);
  const pg = usePagination(filtered, 8);
  const highCount = risks.filter((r) => r.level === 'high').length;

  const parentUserOf = (s: Student) => users.find((u) => u.role === 'parent' && u.parentId === s.parentId);

  const openMessage = (r: Risk) => {
    setMsgTarget(r);
    setMsgBody(
      `${r.student.parentName} گرامی، در بررسی وضعیت ${r.student.fullName} این موارد مشاهده شد:\n- ${r.reasons.join('\n- ')}\nخواهشمندیم برای هم‌فکری و پیگیری با ما در ارتباط باشید.`
    );
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgTarget) return;
    const parentUser = parentUserOf(msgTarget.student);
    if (!parentUser) {
      setNotice('برای این ولی حساب کاربری ثبت نشده است؛ پیام داخلی ممکن نیست.');
      setMsgTarget(null);
      return;
    }
    const res = sendDirectMessage({
      toUserId: parentUser.id,
      subject: `اطلاع از وضعیت ${msgTarget.student.fullName}`,
      body: msgBody,
      aboutStudentId: msgTarget.student.id,
    });
    setNotice(res.message);
    setMsgTarget(null);
  };

  const handleEmail = async (r: Risk) => {
    if (!r.student.parentEmail) return;
    const res = await sendNotificationEmail(
      r.student.parentEmail,
      r.student.parentName,
      `اطلاع از وضعیت ${r.student.fullName}`,
      `${r.student.parentName} گرامی، موارد زیر درباره ${r.student.fullName} مشاهده شد: ${r.reasons.join('، ')}. برای پیگیری با واحد تماس بگیرید.`
    );
    setNotice(res.ok ? `ایمیل برای ${r.student.parentName} ارسال شد.` : 'ارسال ایمیل ناموفق بود.');
  };

  const handleExport = () => {
    exportExcel(
      'early_warning',
      'هشدار زودهنگام',
      ['دانش‌آموز', 'واحد', 'سطح', 'دلایل'],
      filtered.map((r) => [r.student.fullName, r.student.unitName, r.level === 'high' ? 'بالا' : 'متوسط', r.reasons.join(' | ')])
    );
  };

  const handlePdf = () =>
    printReport({
      title: 'گزارش هشدار زودهنگام دانش‌آموزان',
      author: currentUser.fullName,
      meta: [levelFilter === 'all' ? 'همه سطوح' : levelFilter === 'high' ? 'خطر بالا' : 'خطر متوسط'],
      cards: [
        { label: 'دانش‌آموزان علامت‌خورده', value: risks.length },
        { label: 'خطر بالا', value: highCount },
        { label: 'خطر متوسط', value: risks.length - highCount },
      ],
      sections: [
        {
          columns: ['دانش‌آموز', 'واحد', 'سطح', 'دلایل'],
          rows: filtered.map((r) => [r.student.fullName, r.student.unitName, r.level === 'high' ? 'خطر بالا' : 'خطر متوسط', r.reasons.join(' | ')]),
        },
      ],
    });

  return (
    <div className="space-y-6">
      <div className="page-hero has-icon p-5 flex flex-wrap items-center justify-between gap-3">
<PageIcon />
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-rose-600" />
            هشدار زودهنگام دانش‌آموزان
          </h1>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            شناسایی خودکار دانش‌آموزانی که در حضور، نمره یا رفتار نشانه‌ی خطر دارند تا پیش از تشدید مشکل پیگیری شود.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ExportMenu onExcel={handleExport} onPdf={handlePdf} disabled={filtered.length === 0} />
          <button
            onClick={() => setShowSettings((v) => !v)}
            className="flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Settings2 className="w-4 h-4" />
            تنظیم آستانه‌ها
          </button>
        </div>
      </div>

      {showSettings && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(Object.keys(FIELD_LABELS) as (keyof Thresholds)[]).map((k) => (
              <label key={k} className="flex items-center justify-between gap-3 text-xs text-slate-700">
                <span>{FIELD_LABELS[k]}</span>
                <input
                  type="number"
                  min={1}
                  value={th[k]}
                  onChange={(e) => setTh({ ...th, [k]: Math.max(1, Number(e.target.value) || 1) })}
                  className="w-20 text-xs p-2 rounded-lg border border-slate-300 font-mono text-center"
                />
              </label>
            ))}
          </div>
          <button onClick={() => setTh(DEFAULTS)} className="text-xs text-slate-500 hover:text-slate-800">
            بازگشت به مقادیر پیش‌فرض
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-[11px] text-slate-500">دانش‌آموزان علامت‌خورده</p>
          <p className="text-xl font-bold text-slate-900">{risks.length.toLocaleString('fa-IR')}</p>
        </div>
        <div className="bg-rose-50 rounded-xl border border-rose-200 p-4">
          <p className="text-[11px] text-rose-700">خطر بالا</p>
          <p className="text-xl font-bold text-rose-800">{highCount.toLocaleString('fa-IR')}</p>
        </div>
        <div className="bg-amber-50 rounded-xl border border-amber-200 p-4">
          <p className="text-[11px] text-amber-700">خطر متوسط</p>
          <p className="text-xl font-bold text-amber-800">{(risks.length - highCount).toLocaleString('fa-IR')}</p>
        </div>
      </div>

      <div className="flex gap-2">
        {([['all', 'همه'], ['high', 'خطر بالا'], ['medium', 'خطر متوسط']] as const).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setLevelFilter(k)}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold ${
              levelFilter === k ? 'bg-teal-800 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {notice && <p className="text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-lg p-3">{notice}</p>}

      {filtered.length === 0 ? (
        <EmptyBox text="با آستانه‌های فعلی، دانش‌آموزی علامت‌گذاری نشده است." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
          {pg.pageItems.map((r) => (
            <ExpandableCard
              key={r.student.id}
              avatar={<InitialAvatar name={r.student.fullName} />}
              title={r.student.fullName}
              subtitle={`${r.student.unitName} · ${r.reasons.length} نشانه`}
              badge={
                <span className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${r.level === 'high' ? 'bg-rose-700 text-white' : 'bg-amber-100 text-amber-800'}`}>
                  {r.level === 'high' ? 'خطر بالا' : 'متوسط'}
                </span>
              }
            >
              <ul className="flex flex-wrap gap-1.5">
                {r.reasons.map((reason) => (
                  <li key={reason} className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700">
                    {reason}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {onRecord && (
                  <button
                    onClick={() => onRecord(r.student.id, r.reasons.join('، '))}
                    className="tap px-2.5 py-1.5 rounded-lg bg-teal-700 text-white font-bold hover:bg-teal-800"
                  >
                    ثبت در رفتار و انضباط
                  </button>
                )}
                <button onClick={() => openMessage(r)} className="tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-bold hover:bg-slate-200">
                  <MessageSquare className="w-3.5 h-3.5" />
                  پیام به ولی
                </button>
                {r.student.parentEmail && isNotifyEmailConfigured() && (
                  <button onClick={() => handleEmail(r)} className="tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-bold hover:bg-slate-200">
                    <Mail className="w-3.5 h-3.5" />
                    ایمیل
                  </button>
                )}
              </div>
            </ExpandableCard>
          ))}
        </div>
      )}
      {filtered.length > 10 && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <Pagination {...pg} onChange={pg.setPage} />
        </div>
      )}

      {msgTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">پیام به ولی {msgTarget.student.fullName}</h3>
              <button onClick={() => setMsgTarget(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSendMessage} className="p-6 space-y-4">
              <textarea
                rows={7}
                value={msgBody}
                onChange={(e) => setMsgBody(e.target.value)}
                className="w-full text-xs p-2.5 rounded-lg border border-slate-300 leading-relaxed"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setMsgTarget(null)} className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg">
                  انصراف
                </button>
                <button type="submit" className="px-5 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700">
                  ارسال پیام
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
