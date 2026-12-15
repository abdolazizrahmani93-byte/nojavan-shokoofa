/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { uid } from '../utils/uid';
import { todayJalaliText } from '../utils/dates';
import { canExportReports } from '../utils/exportAccess';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import React, { useState } from 'react';
import { PageIcon } from '../components/common/PageKit';
import { useAppStore } from '../store';
import { printReport } from '../utils/pdfReport';
import { InspectionVisit, CorrectiveAction } from '../types';
import {
  FileSearch,
  Plus,
  Building2,
  CheckCircle2,
  Clock,
  AlertCircle,
  Award,
  ChevronDown,
  X,
  Edit2,
  Calendar,
  Printer,
} from 'lucide-react';

export const InspectionsView: React.FC = () => {
  const { inspections, orgNodes, classes, addInspectionVisit, updateCorrectiveAction, currentUser, optionLists } = useAppStore();

  const [activeInspectionId, setActiveInspectionId] = useState<string>(inspections[0]?.id || '');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form states
  const unitsList = orgNodes.filter((n) => n.type === 'unit' && n.active);
  const [targetUnitId, setTargetUnitId] = useState(unitsList[0]?.id || '');
  const [targetClassId, setTargetClassId] = useState(classes[0]?.id || '');
  const [visitDate, setVisitDate] = useState(todayJalaliText());
  const [scoreTeaching, setScoreTeaching] = useState(19);
  const [scoreEngagement, setScoreEngagement] = useState(18);
  const [scoreSyllabus, setScoreSyllabus] = useState(19);
  const [scoreDoc, setScoreDoc] = useState(18);
  const [strengthsText, setStrengthsText] = useState(optionLists.inspectionStrengths.map((o) => o.label).join('\n'));
  const [weaknessesText, setWeaknessesText] = useState(optionLists.inspectionWeaknesses.map((o) => o.label).join('\n'));
  const [correctiveTitle, setCorrectiveTitle] = useState('تجهیز ابزارهای اندازه‌گیری الکترونیکی کارگاه');
  const [correctiveAssignee, setCorrectiveAssignee] = useState('مدیر واحد');
  const [correctiveDueDate, setCorrectiveDueDate] = useState(todayJalaliText());
  const [summaryReport, setSummaryReport] = useState('کلاس با پویایی بالا برگزار شد و اهداف تربیتی جلسه به خوبی محقق گردید.');

  // ثبت گزارش بازدید فقط توسط مسئول شاخه دانش‌آموزی؛ معاونت فقط مشاهده می‌کند
  const canCreate = currentUser.role === 'branch_lead';

  const handlePdf = () =>
    printReport({
      title: 'گزارش بازدیدهای نظارتی',
      author: currentUser.fullName,
      meta: [`${inspections.length.toLocaleString('fa-IR')} بازدید`],
      sections: [
        {
          columns: ['تاریخ', 'واحد', 'کلاس', 'بازدیدکننده', 'نمره کل (از ۲۰)', 'نقاط قوت', 'نواقص', 'جمع‌بندی'],
          rows: inspections.map((i) => [
            i.visitDate,
            i.unitName,
            i.classTitle || '—',
            i.inspectorName,
            i.scores.overallScore,
            i.strengths.join('، '),
            i.weaknesses.join('، '),
            i.summaryReport,
          ]),
        },
      ],
      signatures: ['مسئول شاخه دانش‌آموزی', 'معاونت اجتماعی'],
    });



  const activeInspection = inspections.find((i) => i.id === activeInspectionId) || inspections[0];

  const handleCreateInspection = (e: React.FormEvent) => {
    e.preventDefault();
    const targetUnit = orgNodes.find((n) => n.id === targetUnitId);
    const targetClass = classes.find((c) => c.id === targetClassId);

    const overallScore = parseFloat(
      ((scoreTeaching + scoreEngagement + scoreSyllabus + scoreDoc) / 4).toFixed(1)
    );

    const strengths = strengthsText.split('\n').filter((s) => s.trim().length > 0);
    const weaknesses = weaknessesText.split('\n').filter((w) => w.trim().length > 0);

    const correctiveActions: CorrectiveAction[] = correctiveTitle.trim()
      ? [
          {
            id: `ca_${uid()}`,
            title: correctiveTitle,
            assignedTo: correctiveAssignee,
            dueDate: correctiveDueDate,
            status: 'pending',
          },
        ]
      : [];

    const created = addInspectionVisit({
      unitId: targetUnitId,
      unitName: targetUnit ? targetUnit.title : 'واحد نامشخص',
      classId: targetClassId,
      classTitle: targetClass ? targetClass.title : 'کلاس کارگاهی',
      inspectorId: currentUser.id,
      inspectorName: currentUser.fullName,
      visitDate,
      status: 'completed',
      scores: {
        teachingQuality: scoreTeaching,
        studentEngagement: scoreEngagement,
        adherenceToSyllabus: scoreSyllabus,
        documentation: scoreDoc,
        overallScore,
      },
      strengths,
      weaknesses,
      correctiveActions,
      summaryReport,
    });

    setActiveInspectionId(created.id);
    setIsAddModalOpen(false);
  };

  const handleToggleActionStatus = (visitId: string, action: CorrectiveAction) => {
    const nextStatus =
      action.status === 'pending'
        ? 'in_progress'
        : action.status === 'in_progress'
        ? 'resolved'
        : 'pending';
    updateCorrectiveAction(visitId, action.id, nextStatus, 'به‌روزرسانی وضعیت توسط ناظر سامانه');
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <h1 className="text-lg font-bold text-slate-900">نظارت، بازدید میدانی و ارزیابی واحدها</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            ارزیابی کیفیت تدریس مربی، مشارکت دانش‌آموزان و رهگیری اقدامات اصلاحی.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canExportReports(currentUser.role) && (
            <button
              onClick={handlePdf}
              disabled={inspections.length === 0}
              className="flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <Printer className="w-4 h-4" />
              خروجی PDF
            </button>
          )}
          {canCreate && (
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            ثبت گزارش بازدید جدید
          </button>
        )}
        </div>
      </div>

      {/* 2-Column Split: Inspections History on Right / Detailed Report on Left */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Inspections List */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <h2 className="text-xs font-bold text-slate-800">فهرست بازدیدهای ثبت‌شده</h2>
          <div className="space-y-2">
            {inspections.map((insp) => {
              const isSelected = activeInspection?.id === insp.id;
              return (
                <div
                  key={insp.id}
                  onClick={() => setActiveInspectionId(insp.id)}
                  className={`p-3.5 rounded-xl border text-right cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-teal-50 border-teal-700 text-teal-950 font-medium'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">{insp.unitName}</span>
                    <span className="text-xs font-mono font-bold text-teal-800 bg-white px-2 py-0.5 rounded-md border border-slate-200 tabular-nums">
                      {insp.scores.overallScore} / ۲۰
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    کلاس: {insp.classTitle || 'عمومی واحد'} · ارزیاب: {insp.inspectorName}
                  </p>
                  <span className="text-[10px] text-slate-400 mt-2 block font-mono tabular-nums">
                    {insp.visitDate}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Detailed Evaluation Rubric & Corrective Actions */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6 space-y-6">
          {activeInspection ? (
            <>
              {/* Header Info */}
              <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-2.5 py-0.5 rounded-md bg-teal-100 text-teal-900 font-bold">
                      ارزیابی رسمی
                    </span>
                    <h2 className="text-base font-bold text-slate-900">{activeInspection.unitName}</h2>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    کلاس مورد ارزیابی: <span className="font-semibold text-slate-700">{activeInspection.classTitle}</span> · ارزیاب: {activeInspection.inspectorName} · تاریخ: {activeInspection.visitDate}
                  </p>
                </div>

                <div className="text-center sm:text-left">
                  <span className="text-[11px] text-slate-400 block">نمره تجمیعی ارزیابی:</span>
                  <span className="text-2xl font-black text-teal-900 font-mono tabular-nums">
                    {activeInspection.scores.overallScore} از ۲۰
                  </span>
                </div>
              </div>

              {/* Rubric Criteria 4-Pillars Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                  <span className="text-[11px] text-slate-500 block">کیفیت تدریس مربی</span>
                  <span className="text-base font-bold text-slate-900 font-mono tabular-nums">
                    {activeInspection.scores.teachingQuality} / ۲۰
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                  <span className="text-[11px] text-slate-500 block">مشارکت متربیان</span>
                  <span className="text-base font-bold text-slate-900 font-mono tabular-nums">
                    {activeInspection.scores.studentEngagement} / ۲۰
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                  <span className="text-[11px] text-slate-500 block">تطابق با منهج شکوفا</span>
                  <span className="text-base font-bold text-slate-900 font-mono tabular-nums">
                    {activeInspection.scores.adherenceToSyllabus} / ۲۰
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                  <span className="text-[11px] text-slate-500 block">مستندات و نظم کلاسی</span>
                  <span className="text-base font-bold text-slate-900 font-mono tabular-nums">
                    {activeInspection.scores.documentation} / ۲۰
                  </span>
                </div>
              </div>

              {/* Summary Statement */}
              <div className="p-4 bg-teal-50/50 rounded-xl border border-teal-100 text-xs text-teal-950 leading-relaxed">
                <span className="font-bold block mb-1">جمع‌بندی تحلیلی ارزیاب:</span>
                «{activeInspection.summaryReport}»
              </div>

              {/* Strengths & Weaknesses */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/30">
                  <h3 className="text-xs font-bold text-emerald-900 mb-2 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    نقاط قوت مشاهده‌شده
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {activeInspection.strengths.map((str, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                        <span>{str}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/30">
                  <h3 className="text-xs font-bold text-amber-900 mb-2 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-amber-700" />
                    نواقص و موارد نیازمند ارتقا
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-700">
                    {activeInspection.weaknesses.map((weak, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-600 mt-1.5 shrink-0" />
                        <span>{weak}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Corrective Actions Section */}
              <div className="border-t border-slate-100 pt-5">
                <h3 className="text-xs font-bold text-slate-800 mb-3">
                  اقدامات اصلاحی تعیین‌شده و وضعیت پیگیری
                </h3>
                <div className="space-y-2.5">
                  {activeInspection.correctiveActions.map((ca) => (
                    <div
                      key={ca.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{ca.title}</p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          مسئول پیگیری: {ca.assignedTo} · مهلت اجرا: <span className="font-mono tabular-nums">{ca.dueDate}</span>
                        </p>
                        {ca.resolutionNotes && (
                          <p className="text-[11px] text-emerald-800 mt-1">
                            گزارش اقدام: {ca.resolutionNotes}
                          </p>
                        )}
                      </div>

                      <button
                        onClick={() => handleToggleActionStatus(activeInspection.id, ca)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 ${
                          ca.status === 'resolved'
                            ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                            : ca.status === 'in_progress'
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : 'bg-slate-200 text-slate-800'
                        }`}
                      >
                        {ca.status === 'resolved'
                          ? '✓ انجام شد'
                          : ca.status === 'in_progress'
                          ? 'در حال انجام (کلیک برای تکمیل)'
                          : 'در انتظار اقدام'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-slate-400 text-xs">گزارشی انتخاب نشده است.</div>
          )}
        </div>
      </div>

      {/* Add Inspection Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">ثبت فرم ارزیابی و گزارش بازدید میدانی</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateInspection} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">واحد هدف</label>
                  <select
                    value={targetUnitId}
                    onChange={(e) => setTargetUnitId(e.target.value)}
                    className="w-full text-xs p-2 rounded-lg border border-slate-300 bg-white"
                  >
                    {unitsList.map((u) => (
                      <option key={u.id} value={u.id}>{u.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">کلاس هدف</label>
                  <select
                    value={targetClassId}
                    onChange={(e) => setTargetClassId(e.target.value)}
                    className="w-full text-xs p-2 rounded-lg border border-slate-300 bg-white"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">تاریخ بازدید</label>
                <JalaliDateInput value={visitDate} onChange={setVisitDate} />
              </div>

              {/* Rubric scores */}
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">کیفیت تدریس (از ۲۰)</label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={scoreTeaching}
                    onChange={(e) => setScoreTeaching(Number(e.target.value))}
                    className="w-full text-xs p-1.5 rounded border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">مشارکت دانش‌آموزان (از ۲۰)</label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={scoreEngagement}
                    onChange={(e) => setScoreEngagement(Number(e.target.value))}
                    className="w-full text-xs p-1.5 rounded border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">انطباق با منهج (از ۲۰)</label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={scoreSyllabus}
                    onChange={(e) => setScoreSyllabus(Number(e.target.value))}
                    className="w-full text-xs p-1.5 rounded border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">مستندات و نظم (از ۲۰)</label>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={scoreDoc}
                    onChange={(e) => setScoreDoc(Number(e.target.value))}
                    className="w-full text-xs p-1.5 rounded border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">نقاط قوت (هر خط یک مورد)</label>
                <textarea
                  rows={2}
                  value={strengthsText}
                  onChange={(e) => setStrengthsText(e.target.value)}
                  className="w-full text-xs p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">نواقص مشاهده‌شده (هر خط یک مورد)</label>
                <textarea
                  rows={2}
                  value={weaknessesText}
                  onChange={(e) => setWeaknessesText(e.target.value)}
                  className="w-full text-xs p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <span className="text-xs font-bold text-slate-800 block">تعریف اقدام اصلاحی:</span>
                <input
                  type="text"
                  placeholder="عنوان اقدام اصلاحی..."
                  value={correctiveTitle}
                  onChange={(e) => setCorrectiveTitle(e.target.value)}
                  className="w-full text-xs p-2 rounded border border-slate-300"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="مسئول پیگیری"
                    value={correctiveAssignee}
                    onChange={(e) => setCorrectiveAssignee(e.target.value)}
                    className="w-full text-xs p-1.5 rounded border border-slate-300"
                  />
                  <JalaliDateInput value={correctiveDueDate} onChange={setCorrectiveDueDate} />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">گزارش و جمع‌بندی نهایی ناظر</label>
                <textarea
                  rows={2}
                  value={summaryReport}
                  onChange={(e) => setSummaryReport(e.target.value)}
                  className="w-full text-xs p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700"
                >
                  ثبت گزارش ارزیابی
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
