/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { canExportReports } from '../utils/exportAccess';
import { PageIcon } from '../components/common/PageKit';
import { useAppStore } from '../store';
import { SurveyResults } from '../components/common/SurveyResults';
import { SURVEY_QUESTIONS, RATING_LABELS, SurveyRatingKey } from '../data/surveyQuestions';
import { buildSurveyTargets, canRespond, hasResponded, SurveyTarget } from '../utils/surveys';
import { jalaliSortKey } from '../utils/dates';
import { printReport } from '../utils/pdfReport';
import { ClipboardCheck, CheckCircle2, ChevronDown, ChevronUp, Printer } from 'lucide-react';

type Ratings = Record<SurveyRatingKey, number>;
const EMPTY: Ratings = { content: 0, organization: 0, usefulness: 0, overall: 0 };
const TYPE_LABEL = { workshop: 'کارگاه', meeting: 'جلسه' } as const;

/** فرم نظرسنجی یک کارگاه یا جلسه (برای مربی و مدیر واحد) */
const SurveyForm: React.FC<{ target: SurveyTarget }> = ({ target }) => {
  const { surveyResponses, currentUser, submitSurvey } = useAppStore();
  const existing = surveyResponses.find(
    (r) => r.targetType === target.type && r.targetId === target.id && r.respondentId === currentUser.id
  );

  const [ratings, setRatings] = useState<Ratings>(existing ? { ...existing.ratings } : { ...EMPTY });
  const [strengths, setStrengths] = useState(existing?.strengths || '');
  const [suggestions, setSuggestions] = useState(existing?.suggestions || '');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = submitSurvey({ targetType: target.type, targetId: target.id, ratings, strengths, suggestions });
    setMessage({ ok: res.success, text: res.message });
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 pt-4 border-t border-slate-100 space-y-4">
      {SURVEY_QUESTIONS.map((q) => (
        <div key={q.key} className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-800">{q.label}</p>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRatings((r) => ({ ...r, [q.key]: n }))}
                className={`py-2 rounded-lg border text-[11px] font-bold leading-tight ${
                  ratings[q.key] === n
                    ? 'bg-teal-800 text-white border-teal-800'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {n.toLocaleString('fa-IR')}
                <span className="block text-[9px] font-normal opacity-80">{RATING_LABELS[n]}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">نقاط قوت (اختیاری)</label>
        <textarea
          rows={2}
          value={strengths}
          onChange={(e) => setStrengths(e.target.value)}
          className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">پیشنهاد برای بهبود (اختیاری)</label>
        <textarea
          rows={2}
          value={suggestions}
          onChange={(e) => setSuggestions(e.target.value)}
          className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
        />
      </div>
      {message && (
        <p className={`text-xs rounded-lg p-2.5 border ${message.ok ? 'text-teal-800 bg-teal-50 border-teal-200' : 'text-rose-700 bg-rose-50 border-rose-200'}`}>
          {message.text}
        </p>
      )}
      <div className="flex justify-end">
        <button type="submit" className="px-6 py-2.5 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700">
          {existing ? 'به‌روزرسانی نظر' : 'ثبت نظر'}
        </button>
      </div>
    </form>
  );
};

/** نظرسنجی جلسات و کارگاه‌های شاخه دانش‌آموزی */
export const SurveysView: React.FC = () => {
  const { currentUser, workshops, staffMeetings, surveyResponses } = useAppStore();
  const isViewer = ['branch_lead', 'social_deputy'].includes(currentUser.role);
  const [openId, setOpenId] = useState<string | null>(null);

  const targets = useMemo(
    () =>
      buildSurveyTargets(workshops, staffMeetings).sort((a, b) => jalaliSortKey(b.date) - jalaliSortKey(a.date)),
    [workshops, staffMeetings]
  );

  // مربی و مدیر واحد فقط مواردی را می‌بینند که در آن‌ها شرکت کرده‌اند
  const visible = isViewer ? targets : targets.filter((t) => canRespond(currentUser.id, t));
  const pending = isViewer ? 0 : visible.filter((t) => !hasResponded(currentUser.id, t, surveyResponses)).length;

  const handleAllPdf = () =>
    printReport({
      title: 'گزارش جامع نظرسنجی جلسات و کارگاه‌ها',
      author: currentUser.fullName,
      meta: [`${visible.length.toLocaleString('fa-IR')} مورد`],
      sections: [
        {
          columns: ['نوع', 'عنوان', 'تاریخ', 'تعداد پاسخ', 'محتوا', 'نظم', 'کاربردی', 'رضایت کلی'],
          rows: visible.map((t) => {
            const rs = surveyResponses.filter((r) => r.targetType === t.type && r.targetId === t.id);
            const avg = (k: SurveyRatingKey) => (rs.length ? (rs.reduce((s, r) => s + r.ratings[k], 0) / rs.length).toLocaleString('fa-IR', { maximumFractionDigits: 1 }) : '—');
            return [TYPE_LABEL[t.type], t.title, t.date, rs.length, avg('content'), avg('organization'), avg('usefulness'), avg('overall')];
          }),
        },
      ],
      signatures: ['مسئول شاخه دانش‌آموزی', 'معاونت اجتماعی'],
    });

  return (
    <div className="space-y-6">
      <div className="page-hero has-icon p-5 flex flex-wrap items-center justify-between gap-3">
<PageIcon />
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-teal-700" />
            نظرسنجی جلسات و کارگاه‌ها
          </h1>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            {isViewer
              ? 'نظر مربیان و مدیران واحدها درباره‌ی کارگاه‌ها و جلساتی که شاخه دانش‌آموزی برگزار کرده است.'
              : 'پس از هر کارگاه یا جلسه‌ی شاخه دانش‌آموزی که در آن شرکت کرده‌اید، نظر خود را ثبت کنید.'}
          </p>
        </div>
        {isViewer && canExportReports(currentUser.role) && (
            <button
              onClick={handleAllPdf}
              disabled={visible.length === 0}
              className="flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <Printer className="w-4 h-4" />
              گزارش جامع PDF
            </button>
        )}
      </div>

      {!isViewer && pending > 0 && (
        <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3">
          {pending.toLocaleString('fa-IR')} مورد منتظر نظر شماست.
        </p>
      )}

      {visible.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-400">
          {isViewer ? 'هنوز کارگاه یا جلسه‌ی برگزارشده‌ای برای نظرسنجی وجود ندارد.' : 'موردی برای نظرسنجی ندارید.'}
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((t) => {
            const key = `${t.type}-${t.id}`;
            const open = openId === key;
            const responded = hasResponded(currentUser.id, t, surveyResponses);
            const count = surveyResponses.filter((r) => r.targetType === t.type && r.targetId === t.id).length;
            const eligible = t.attendees.filter((a) => a.attended !== false).length;
            return (
              <div key={key} className="bg-white rounded-xl border border-slate-200 p-4">
                <button onClick={() => setOpenId(open ? null : key)} className="w-full flex items-center justify-between gap-3 text-right">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{t.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {TYPE_LABEL[t.type]} • {t.date}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isViewer ? (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                        {count.toLocaleString('fa-IR')} پاسخ
                      </span>
                    ) : responded ? (
                      <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        ثبت شد
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">منتظر نظر شما</span>
                    )}
                    {open ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </div>
                </button>
                {open &&
                  (isViewer ? (
                    <SurveyResults targetType={t.type} targetId={t.id} title={t.title} date={t.date} eligibleCount={eligible} />
                  ) : (
                    <SurveyForm target={t} />
                  ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
