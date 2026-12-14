/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { canExportReports } from '../../utils/exportAccess';
import { useAppStore } from '../../store';
import { SURVEY_QUESTIONS } from '../../data/surveyQuestions';
import { printReport } from '../../utils/pdfReport';
import { SurveyTargetType } from '../../types';
import { Printer, MessageSquareQuote } from 'lucide-react';

const ROLE_FA: Record<string, string> = { coach: 'مربی', unit_manager: 'مدیر واحد' };
const fa = (n: number, d = 1) => n.toLocaleString('fa-IR', { minimumFractionDigits: d, maximumFractionDigits: d });

interface Props {
  targetType: SurveyTargetType;
  targetId: string;
  title: string;
  date?: string;
  /** تعداد افرادی که می‌توانستند نظر بدهند (شرکت‌کنندگان غایب‌نشده) */
  eligibleCount?: number;
}

/** نتایج نظرسنجی یک کارگاه یا جلسه، به‌همراه خروجی PDF (فقط مسئول شاخه و معاونت) */
export const SurveyResults: React.FC<Props> = ({ targetType, targetId, title, date, eligibleCount }) => {
  const { surveyResponses, currentUser } = useAppStore();

  const responses = useMemo(
    () => surveyResponses.filter((r) => r.targetType === targetType && r.targetId === targetId),
    [surveyResponses, targetType, targetId]
  );

  const avg = useMemo(() => {
    const out: Record<string, number> = {};
    SURVEY_QUESTIONS.forEach((q) => {
      out[q.key] = responses.length ? responses.reduce((s, r) => s + r.ratings[q.key], 0) / responses.length : 0;
    });
    return out;
  }, [responses]);

  const handlePdf = () =>
    printReport({
      title: `نتایج نظرسنجی: ${title}`,
      subtitle: targetType === 'workshop' ? 'نظرسنجی پایان کارگاه' : 'نظرسنجی پایان جلسه',
      author: currentUser.fullName,
      meta: [...(date ? [`تاریخ برگزاری: ${date}`] : []), `تعداد پاسخ‌ها: ${responses.length.toLocaleString('fa-IR')}`],
      cards: SURVEY_QUESTIONS.map((q) => ({ label: `${q.label} (از ۵)`, value: responses.length ? fa(avg[q.key]) : '—' })),
      sections: [
        {
          heading: 'پاسخ‌های ثبت‌شده',
          columns: ['پاسخ‌دهنده', 'نقش / واحد', 'محتوا', 'نظم', 'کاربردی', 'رضایت کلی', 'نقاط قوت', 'پیشنهاد برای بهبود'],
          rows: responses.map((r) => [
            r.respondentName,
            `${ROLE_FA[r.respondentRole] || ''}${r.unitName ? ` — ${r.unitName}` : ''}`,
            r.ratings.content,
            r.ratings.organization,
            r.ratings.usefulness,
            r.ratings.overall,
            r.strengths || '',
            r.suggestions || '',
          ]),
        },
      ],
      signatures: ['مسئول شاخه دانش‌آموزی', 'معاونت اجتماعی'],
    });

  return (
    <div className="mt-4 pt-4 border-t border-slate-100 space-y-4" data-no-override>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <MessageSquareQuote className="w-4 h-4 text-teal-700" />
          نظرسنجی شرکت‌کنندگان
        </h4>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-500">
            {responses.length.toLocaleString('fa-IR')}
            {typeof eligibleCount === 'number' ? ` از ${eligibleCount.toLocaleString('fa-IR')}` : ''} پاسخ
          </span>
          {canExportReports(currentUser.role) && (
            <button
              onClick={handlePdf}
              disabled={responses.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <Printer className="w-3.5 h-3.5" />
              خروجی PDF
            </button>
          )}
        </div>
      </div>

      {responses.length === 0 ? (
        <p className="text-xs text-slate-400 py-3 text-center">هنوز نظری ثبت نشده است.</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SURVEY_QUESTIONS.map((q) => (
              <div key={q.key} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1.5">
                  <span>{q.label}</span>
                  <strong className="text-slate-900">{fa(avg[q.key])} از ۵</strong>
                </div>
                <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${avg[q.key] >= 4 ? 'bg-emerald-500' : avg[q.key] >= 3 ? 'bg-amber-400' : 'bg-rose-500'}`}
                    style={{ width: `${(avg[q.key] / 5) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            {responses
              .filter((r) => r.strengths || r.suggestions)
              .map((r) => (
                <div key={r.id} className="p-3 rounded-xl border border-slate-200 text-xs space-y-1">
                  <p className="font-bold text-slate-800">
                    {r.respondentName}{' '}
                    <span className="font-normal text-slate-500">
                      ({ROLE_FA[r.respondentRole]}
                      {r.unitName ? ` — ${r.unitName}` : ''})
                    </span>
                  </p>
                  {r.strengths && (
                    <p className="text-slate-700">
                      <span className="text-emerald-700 font-semibold">نقاط قوت: </span>
                      {r.strengths}
                    </p>
                  )}
                  {r.suggestions && (
                    <p className="text-slate-700">
                      <span className="text-amber-700 font-semibold">پیشنهاد: </span>
                      {r.suggestions}
                    </p>
                  )}
                </div>
              ))}
          </div>
        </>
      )}
    </div>
  );
};
