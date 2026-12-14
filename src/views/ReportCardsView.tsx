/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { todayJalaliText } from '../utils/dates';
import { getDocTemplate } from '../utils/docTemplate';
import { canExportReports } from '../utils/exportAccess';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import React, { useState } from 'react';
import { DrillBack, ExpandableCard, InitialAvatar, EmptyBox, SearchBox } from '../components/common/DrillDown';
import { useAppStore } from '../store';
import { printReportCard, printCertificate } from '../utils/pdfReport';
import { ReportCard, CertificateRecord } from '../types';
import {
  ScrollText,
  Printer,
  CheckCircle2,
  Plus,
  Building2,
  Calendar,
  GraduationCap,
  Award,
  Search,
  BookOpen,
  FileCheck2,
  X,
  Eye,
  Sparkles,
  ShieldAlert,
} from 'lucide-react';

export const ReportCardsView: React.FC = () => {
  const {
    reportCards,
    students,
    academicYears,
    selectedAcademicYearId,
    generateReportCard,
    approveReportCard,
    currentUser,
    certificates,
    issueStudentCertificate,
    exams,
    assignments,
    classes,
  } = useAppStore();

  const [activeSubTab, setActiveSubTab] = useState<'report_cards' | 'coach_grades' | 'certificates'>('report_cards');
  const safeActiveSubTab = ['parent', 'student'].includes(currentUser.role) ? 'report_cards' : activeSubTab;
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id || '');
  const [activeReportCard, setActiveReportCard] = useState<ReportCard | null>(reportCards[0] || null);
  
  // Certificate Modal state
  const [isCertModalOpen, setIsCertModalOpen] = useState(false);
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);
  const [rcPicked, setRcPicked] = useState(false);
  const [rcSearch, setRcSearch] = useState('');

  // Form for issuing certificate
  const [certStudentId, setCertStudentId] = useState<string>(students[0]?.id || '');
  const [certTitle, setCertTitle] = useState('گواهی‌نامه رسمی پایان دوره مهارتی و تربیتی (سطح ۱)');
  const [certField, setCertField] = useState('رباتیک و هوش محاسباتی');
  const [certDate, setCertDate] = useState(todayJalaliText());
  const [certGrade, setCertGrade] = useState('عالی - نمره ۱۹.۵ از ۲۰');
  const [certNotes, setCertNotes] = useState('متربی با کسب نمره کامل در بخش پروژه علمی و حضور مستمر در تمامی جلسات موفق به دریافت این مدرک گردید.');

  const isUnitManager = currentUser.role === 'unit_manager';
  const isBranchLeadOrDeputy = currentUser.role === 'branch_lead' || currentUser.role === 'social_deputy';
  const canManage = isUnitManager || currentUser.role === 'system_admin';

  // Available students for this unit
  const unitStudents = students.filter((s) => {
    if (isUnitManager && currentUser.unitId) {
      return s.unitId === currentUser.unitId;
    }
    return true;
  });

  // Filter report cards based on role
  const filteredReportCards = reportCards.filter((rc) => {
    if (currentUser.role === 'student') return !!currentUser.studentId && rc.studentId === currentUser.studentId && rc.unitManagerApproval === true;
    if (currentUser.role === 'parent') {
      if (!currentUser.parentId) return false;
      const student = students.find((s) => s.id === rc.studentId);
      return !!student && student.parentId === currentUser.parentId && rc.unitManagerApproval === true;
    }
    if (isUnitManager) return !!currentUser.unitId && rc.unitId === currentUser.unitId;
    return true;
  });

  // Filter certificates based on role
  // بیش از ۳ کارنامه: اول فهرست نام‌ها
  const manyCards = filteredReportCards.length > 3;
  const rcList = filteredReportCards.filter((rc) => !rcSearch.trim() || rc.studentName.includes(rcSearch.trim()));

  const filteredCertificates = certificates.filter((c) => {
    if (currentUser.role === 'student') return !!currentUser.studentId && c.studentId === currentUser.studentId;
    if (currentUser.role === 'parent') {
      if (!currentUser.parentId) return false;
      const student = students.find((s) => s.id === c.studentId);
      return !!student && student.parentId === currentUser.parentId;
    }
    if (isUnitManager) return !!currentUser.unitId && c.unitId === currentUser.unitId;
    return true;
  });

  // Filter exams and assignments for unit
  const relevantClasses = classes.filter((c) => {
    if (isUnitManager && currentUser.unitId) {
      return c.unitId === currentUser.unitId;
    }
    return true;
  });
  const relevantClassIds = relevantClasses.map((c) => c.id);
  const unitExams = exams.filter((e) => relevantClassIds.includes(e.classId));
  const unitAssignments = assignments.filter((a) => relevantClassIds.includes(a.classId));

  const handleGenerate = () => {
    if (!selectedStudentId) return;
    const generated = generateReportCard(selectedStudentId, selectedAcademicYearId);
    if (generated) setActiveReportCard(generated);
  };

  const handleIssueCertificate = (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === certStudentId);
    if (!st) return;

    const managerName = currentUser.fullName || 'مدیر واحد';
    const certNum = `CRT-${(st.unitId || 'UNIT').replace('unit_', '').toUpperCase()}-1403-${Math.floor(100 + Math.random() * 900)}`;

    issueStudentCertificate({
      studentId: st.id,
      studentName: st.fullName,
      studentCode: st.studentCode,
      nationalId: st.nationalId,
      unitId: st.unitId,
      unitName: st.unitName,
      certificateTitle: certTitle,
      fieldOrCourse: certField,
      issueDate: certDate,
      gpaOrGrade: certGrade,
      issuedByManagerName: `${managerName} (مدیر ${st.unitName})`,
      certificateNumber: certNum,
      notes: certNotes,
    });

    setIsCertModalOpen(false);
  };

  const displayReportCard = filteredReportCards.find((rc) => rc.id === activeReportCard?.id) || filteredReportCards[0] || null;

  // چاپ کارنامه: مدیر واحد؛ دانش‌آموز و ولی فقط بعد از تأیید مدیر
  const isFamily = currentUser.role === 'parent' || currentUser.role === 'student';
  const canPrintCard = !!displayReportCard && (canExportReports(currentUser.role) || (isFamily && !!displayReportCard.unitManagerApproval));
  const handlePrint = () => {
    if (!displayReportCard || !canPrintCard) return;
    printReportCard(displayReportCard);
  };

  if (isBranchLeadOrDeputy) {
    return (
      <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center max-w-2xl mx-auto my-12 space-y-4">
        <div className="w-14 h-14 bg-teal-50 text-teal-800 rounded-2xl mx-auto flex items-center justify-center">
          <GraduationCap className="w-7 h-7" />
        </div>
        <h2 className="text-base font-bold text-slate-800">تفویض امور کارنامه و مدارک به مدیران واحدها</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          مطابق مصوبات ساختار سازمانی شبکه، صدور کارنامه جزئی، بازبینی نمرات کلاسی و ثبت مدارک تحصیلی دانش‌آموزان به صورت مستقیم در حیطه اختیارات مدیران واحدها می‌باشد.
        </p>
        <p className="text-xs text-teal-800 font-semibold">
          شما در پنل مسئول شاخه و معاونت اجتماعی، گزارش‌ها و آمارهای کلان تحصیلی را در بخش «پرونده جامع دانش‌آموزان» و گزارش دوره‌ای را در بخش «کارگاه‌های آموزشی» دریافت می‌فرمایید.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-print-root="report-cards">
      {/* Top Header (no-print) */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-900">کارنامه، نمرات مربیان و مدارک تحصیلی</h1>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-teal-50 text-teal-800">
              {currentUser.role === 'unit_manager' ? `واحد ${currentUser.unitName || ''}` : 'سامانه آموزشی'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            ارزشیابی نمرات ثبت‌شده توسط اساتید، صدور کارنامه ترمیک و اعطای گواهی‌نامه رسمی پایان دوره به دانش‌آموزان.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {canManage && safeActiveSubTab === 'certificates' && (
            <button
              onClick={() => setIsCertModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-800 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 transition-colors shadow-xs"
            >
              <Award className="w-4 h-4" />
              + ثبت مدرک تحصیلی / گواهی جدید
            </button>
          )}

          {canManage && safeActiveSubTab === 'report_cards' && (
            <div className="flex items-center gap-2">
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="text-xs py-2 px-3 rounded-lg border border-slate-200 bg-white"
              >
                {unitStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.unitName})
                  </option>
                ))}
              </select>

              <button
                onClick={handleGenerate}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-colors shadow-xs"
              >
                <Plus className="w-4 h-4" />
                صدور کارنامه جدید
              </button>
            </div>
          )}

          {isUnitManager && displayReportCard && !displayReportCard.unitManagerApproval && (
            <button onClick={() => approveReportCard(displayReportCard.id)} className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 text-white rounded-lg text-xs font-bold hover:bg-emerald-800">
              <CheckCircle2 className="w-4 h-4" /> تأیید نهایی و انتشار کارنامه
            </button>
          )}
          {canPrintCard && (
            <button onClick={handlePrint} className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-medium hover:bg-slate-50 transition-colors">
              <Printer className="w-4 h-4" /> چاپ رسمی (A4)
            </button>
          )}
        </div>
      </div>

      {/* Sub Tabs Navigation (no-print) */}
      <div className="no-print flex items-center gap-2 p-1.5 bg-slate-100 rounded-xl w-fit">
        <button
          onClick={() => setActiveSubTab('report_cards')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
            safeActiveSubTab === 'report_cards'
              ? 'bg-white text-teal-900 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ScrollText className="w-4 h-4" />
          کارنامه‌های جامع ({filteredReportCards.length})
        </button>

        {canManage && (
          <button
            onClick={() => setActiveSubTab('coach_grades')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              safeActiveSubTab === 'coach_grades'
                ? 'bg-white text-teal-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileCheck2 className="w-4 h-4" />
            نمرات ثبت‌شده مربیان ({unitExams.length + unitAssignments.length})
          </button>
        )}

        {!['parent', 'student'].includes(currentUser.role) && (
          <button onClick={() => setActiveSubTab('certificates')} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${safeActiveSubTab === 'certificates' ? 'bg-white text-teal-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}>
            <Award className="w-4 h-4" /> مدارک تحصیلی و گواهی‌ها ({filteredCertificates.length})
          </button>
        )}
      </div>

      {/* Tab 1: Report Cards View */}
      {safeActiveSubTab === 'report_cards' && (
        <div className="space-y-4">
          {/* مدیران: اول فهرست نام‌ها، با انتخاب، کارنامه کامل */}
          {manyCards && !rcPicked ? (
            <div className="no-print space-y-3">
              <SearchBox value={rcSearch} onChange={setRcSearch} placeholder="جست‌وجوی نام دانش‌آموز..." />
              {rcList.length === 0 ? (
                <EmptyBox text="کارنامه‌ای پیدا نشد." />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {rcList.map((rc) => (
                    <button
                      key={rc.id}
                      onClick={() => {
                        setActiveReportCard(rc);
                        setRcPicked(true);
                      }}
                      className="tap card-soft flex items-center gap-3 p-3 rounded-2xl bg-white border text-right hover:border-teal-200"
                    >
                      <InitialAvatar name={rc.studentName} />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-bold text-slate-900 truncate">{rc.studentName}</span>
                        <span className="block text-xs text-slate-500 truncate">{rc.academicYearTitle}</span>
                      </span>
                      <ScrollText className="w-4 h-4 text-teal-600 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : manyCards ? (
            <div className="no-print">
              <DrillBack title={`کارنامه ${displayReportCard?.studentName || ''}`} backLabel="همه کارنامه‌ها" onBack={() => setRcPicked(false)} />
            </div>
          ) : null}
          <div className={`no-print flex items-center gap-2 overflow-x-auto pb-1 ${manyCards ? 'hidden' : ''}`}>
            {filteredReportCards.map((rc) => {
              const isSelected = displayReportCard?.id === rc.id;
              return (
                <button
                  key={rc.id}
                  onClick={() => setActiveReportCard(rc)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-2 ${
                    isSelected
                      ? 'bg-teal-800 text-white shadow-xs'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <ScrollText className="w-3.5 h-3.5" />
                  <span>{rc.studentName}</span>
                  <span className="text-[10px] opacity-80">({rc.academicYearTitle})</span>
                </button>
              );
            })}
          </div>

          {/* Main Official Printable Report Card Document */}
          {manyCards && !rcPicked ? null : displayReportCard ? (
            <div className="bg-white rounded-2xl border-2 border-slate-300 p-6 md:p-10 shadow-sm text-right">
              {/* Official Document Header */}
              <div className="border-b-2 border-slate-900 pb-5 mb-6">
                <div className="flex items-center justify-between">
                  <div className="w-16 h-16 rounded-xl bg-teal-900 text-white flex items-center justify-center font-black text-2xl">
                    شکوفا
                  </div>

                  <div className="text-center">
                    <span className="text-xs text-slate-500 font-medium">بسمه‌تعالی</span>
                    <h2 className="text-base md:text-lg font-black text-slate-900 mt-1">
                      سامانه یکپارچه شبکه تربیتی «نوجوان شکوفا»
                    </h2>
                    <p className="text-xs font-bold text-teal-800 mt-0.5">
                      کارنامه ارزشیابی جامع تحصیلی، مهارتی و بینشی
                    </p>
                  </div>

                  <div className="text-left text-[11px] text-slate-500 space-y-0.5 font-mono tabular-nums">
                    <p>تاریخ صدور: {displayReportCard.issueDate}</p>
                    <p>شماره کارنامه: {displayReportCard.id.slice(0, 14)}</p>
                    <p>{displayReportCard.academicYearTitle}</p>
                  </div>
                </div>

                {/* Student Info Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200 mt-5 text-xs">
                  <div>
                    <span className="text-slate-400 block">نام و نام خانوادگی:</span>
                    <span className="font-bold text-slate-900">{displayReportCard.studentName}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">واحد برگزارکننده:</span>
                    <span className="font-bold text-slate-900">{displayReportCard.unitName}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">سال تحصیلی:</span>
                    <span className="font-medium text-slate-700">{displayReportCard.academicYearTitle}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">وضعیت تاییدیه:</span>
                    <span className="font-bold text-emerald-700">تایید شده توسط مدیر واحد</span>
                  </div>
                </div>
              </div>

              {/* Grades Table */}
              <div className="border border-slate-300 rounded-xl overflow-hidden mb-6">
                <table className="w-full text-right text-xs">
                  <thead className="bg-slate-100 border-b border-slate-300 text-slate-800 font-bold">
                    <tr>
                      <th className="py-3 px-3">ردیف</th>
                      <th className="py-3 px-3">عنوان درس / کارگاه مهارتی</th>
                      <th className="py-3 px-3">استاد راهنما</th>
                      <th className="py-3 px-3 text-center">درصد حضور</th>
                      <th className="py-3 px-3 text-center">نمره مستمر</th>
                      <th className="py-3 px-3 text-center">نمره پایانی</th>
                      <th className="py-3 px-3 text-center">رتبه کیفی</th>
                      <th className="py-3 px-3">توصیف پیشرفت مربی</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {displayReportCard.items.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="py-3 px-3 font-mono tabular-nums text-slate-400">{idx + 1}</td>
                        <td className="py-3 px-3 font-bold text-slate-900">{item.classTitle}</td>
                        <td className="py-3 px-3 text-slate-600">{item.coachName}</td>
                        <td className="py-3 px-3 text-center font-mono tabular-nums">{item.attendancePercent}%</td>
                        <td className="py-3 px-3 text-center font-mono tabular-nums font-bold text-slate-800">
                          {item.continuousScore}
                        </td>
                        <td className="py-3 px-3 text-center font-mono tabular-nums font-bold text-teal-800">
                          {item.finalScore}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className="font-bold text-teal-900 bg-teal-50 px-2 py-0.5 rounded-md">
                            {item.qualitativeGrade}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-600 text-[11px] leading-relaxed">
                          {item.coachNote}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
                    <tr>
                      <td colSpan={5} className="py-3 px-3 text-left">معدل کل دروس:</td>
                      <td className="py-3 px-3 text-center font-mono text-base tabular-nums text-teal-950">
                        {displayReportCard.averageScore}
                      </td>
                      <td colSpan={2} className="py-3 px-3 text-xs text-slate-700">
                        ارزیابی کلی: {displayReportCard.generalQualitativeEvaluation}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Official Signatures & Stamp */}
              <div className="pt-8 mt-6 border-t border-slate-200 grid grid-cols-3 gap-6 text-center text-xs text-slate-600">
                <div>
                  <p className="font-bold text-slate-800">امضای اساتید و مربیان دوره</p>
                  <div className="h-16 flex items-center justify-center text-slate-300">
                    ..........................................
                  </div>
                </div>

                <div>
                  <p className="font-bold text-slate-800">مهر و امضای مدیر واحد ({displayReportCard.unitName})</p>
                  <div className="h-16 flex flex-col items-center justify-center">
                    <span className="text-emerald-700 font-bold border-2 border-dashed border-emerald-600 px-4 py-1.5 rounded-xl">
                      ✓ تایید رسمی ثبت شد
                    </span>
                    <span className="text-[10px] text-slate-400 mt-1 font-mono">{displayReportCard.approvedAt}</span>
                  </div>
                </div>

                <div>
                  <p className="font-bold text-slate-800">امضا و تایید اولیای محترم</p>
                  <div className="h-16 flex items-center justify-center text-slate-300">
                    ..........................................
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-400 text-xs">
              کارنامه‌ای صادر نشده است.
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Coach Submitted Grades (for Unit Manager) */}
      {safeActiveSubTab === 'coach_grades' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 mb-1">ارزشیابی‌ها و آزمون‌های برگزارشده توسط اساتید</h3>
            <p className="text-xs text-slate-500 mb-4">
              نمرات و بازخوردهای ثبت‌شده توسط مربیان برای آزمون‌های کلاسی و تکالیف مهارتی
            </p>

            <div className="space-y-4">
              {unitExams.map((exam) => (
                <ExpandableCard
                  key={exam.id}
                  title={exam.title}
                  subtitle={`${exam.classTitle} · ${exam.examDate} · ${exam.results.length} نمره`}
                  moreLabel="نمرات و بازخوردها"
                >

                  {exam.results.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-right text-xs">
                        <thead className="text-slate-600 bg-slate-100 rounded">
                          <tr>
                            <th className="py-2 px-3">نام متربی</th>
                            <th className="py-2 px-3 text-center">نمره اخذ شده</th>
                            <th className="py-2 px-3 text-center">رتبه کیفی</th>
                            <th className="py-2 px-3">بازخورد و توصیه مربی</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {exam.results.map((res, rIdx) => (
                            <tr key={rIdx}>
                              <td className="py-2 px-3 font-semibold text-slate-800">{res.studentName}</td>
                              <td className="py-2 px-3 text-center font-mono font-bold text-teal-900">{res.score} / 20</td>
                              <td className="py-2 px-3 text-center">
                                <span className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded text-[11px] font-bold">
                                  {res.descriptiveGrade || 'عالی'}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-slate-600 text-[11px]">{res.feedback || 'پیشرفت عالی در مباحث عملی'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 py-2">نمره‌ای برای این آزمون ثبت نشده است.</p>
                  )}
                </ExpandableCard>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Certificates / Diplomas */}
      {safeActiveSubTab === 'certificates' && (
        <div className="space-y-4">
          {filteredCertificates.length === 0 && <EmptyBox text="گواهی‌نامه‌ای صادر نشده است." />}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
            {filteredCertificates.map((cert) => (
              <ExpandableCard
                key={cert.id}
                avatar={
                  <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-50 to-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Award className="w-5 h-5" />
                  </span>
                }
                title={cert.studentName}
                subtitle={cert.certificateTitle}
              >
                <div>
                  <div className="text-xs text-amber-800 font-bold">{cert.unitName}</div>

                  <div className="py-3 space-y-2 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span className="text-slate-400">نام دانش‌آموز:</span>
                      <span className="font-bold text-slate-900">{cert.studentName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">کد ملی / شناسه:</span>
                      <span className="font-mono text-slate-700">{cert.nationalId}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">رشته / دوره:</span>
                      <span className="font-semibold text-slate-800">{cert.fieldOrCourse}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">سطح ارزشیابی:</span>
                      <span className="font-bold text-emerald-700">{cert.gpaOrGrade}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">شماره ثبت گواهی:</span>
                      <span className="font-mono text-[11px] text-slate-500">{cert.certificateNumber}</span>
                    </div>
                    {cert.notes && (
                      <p className="text-[11px] text-slate-500 bg-slate-50 p-2 rounded-lg mt-2 leading-relaxed">
                        {cert.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-mono">صدور: {cert.issueDate}</span>
                  <button
                    onClick={() => setPreviewCert(cert)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-colors shadow-2xs"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    مشاهده مدرک رسمی
                  </button>
                </div>
              </ExpandableCard>
            ))}
          </div>
        </div>
      )}

      {/* Modal: Issue New Certificate (for Unit Manager) */}
      {isCertModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-600" />
                <h3 className="text-sm font-bold text-slate-900">ثبت مدرک تحصیلی / گواهی پایان دوره دانش‌آموز</h3>
              </div>
              <button onClick={() => setIsCertModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleIssueCertificate} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">انتخاب متربی / دانش‌آموز واحد *</label>
                <select
                  value={certStudentId}
                  onChange={(e) => setCertStudentId(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  {unitStudents.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.fullName} (کد ملی: {st.nationalId} - {st.unitName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">عنوان مدرک یا گواهینامه *</label>
                <input
                  type="text"
                  required
                  value={certTitle}
                  onChange={(e) => setCertTitle(e.target.value)}
                  placeholder="مثال: گواهینامه رسمی پایان دوره رباتیک و محاسبات خلاق (سطح ۱)"
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">رشته / دوره آموزشی</label>
                  <input
                    type="text"
                    value={certField}
                    onChange={(e) => setCertField(e.target.value)}
                    placeholder="فناوری و رباتیک"
                    className="w-full p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">تاریخ صدور</label>
                  <JalaliDateInput value={certDate} onChange={setCertDate} />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">رتبه / نمره نهایی</label>
                <input
                  type="text"
                  value={certGrade}
                  onChange={(e) => setCertGrade(e.target.value)}
                  placeholder="عالی (۱۹.۵ از ۲۰)"
                  className="w-full p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">توضیحات و مصوبات پروژه پایانی</label>
                <textarea
                  rows={3}
                  value={certNotes}
                  onChange={(e) => setCertNotes(e.target.value)}
                  placeholder="شرح موفقیت در آزمون عملی یا دفاعیه..."
                  className="w-full p-2.5 rounded-lg border border-slate-300 leading-relaxed"
                />
              </div>

              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 leading-relaxed">
                این مدرک پس از ثبت، به عنوان سابقه رسمی دانش‌آموز بایگانی شده و گواهی ممهور با سربرگ مجتمع صادر می‌گردد.
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCertModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-800 hover:bg-emerald-700 text-white rounded-lg font-bold shadow-xs flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  ثبت رسمی مدرک تحصیلی
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Official Certificate Preview (Printable) */}
      {previewCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div data-print-root="certificate" className="certificate-document w-full max-w-3xl bg-white rounded-2xl shadow-2xl border-4 border-amber-400 p-8 text-right relative overflow-hidden max-h-[92vh] overflow-y-auto">
            <button
              onClick={() => setPreviewCert(null)}
              className="no-print absolute top-4 left-4 p-2 text-slate-400 hover:text-slate-700 bg-slate-100 rounded-full"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Certificate Header */}
            <div className="text-center border-b-2 border-amber-500/40 pb-5 mb-6">
              <span className="text-xs text-slate-400">بسمه‌تعالی</span>
              <h2 className="text-xl font-black text-amber-950 mt-1">
                مـجـتـمـع دیـنـی و آمـوزشـی — شـبـکـه «نـوجـوان شـکـوفـا»
              </h2>
              <p className="text-sm font-bold text-amber-800 mt-1">گـواهـی‌نـامـه رسـمـی فـارغ‌الـتـحـصـیـلـی و مـهـارت</p>
              <p className="text-[11px] font-mono text-slate-400 mt-1">شماره ثبت دفتر مرکزی: {previewCert.certificateNumber}</p>
            </div>

            {/* Certificate Body */}
            <div className="py-4 space-y-5 text-sm text-slate-800 leading-loose">
              <p className="text-justify">
                بدین‌وسیله گواهی می‌شود دانش‌آموز گرامی <span className="font-black text-slate-950 text-base px-2 py-0.5 bg-amber-50 rounded border border-amber-200">{previewCert.studentName}</span> به شماره ملی <span className="font-mono font-bold">{previewCert.nationalId}</span> و کد تحصیلی <span className="font-mono">{previewCert.studentCode}</span> در دوره آموزشی <span className="font-bold text-teal-900">«{previewCert.certificateTitle}»</span> مربوط به واحد <span className="font-bold">{previewCert.unitName}</span> شرکت نموده و با موفقیت کامل تمامی سرفصل‌های علمی، کارگاهی و بینشی را سپری کرده و موفق به کسب رتبه <span className="font-bold text-emerald-800">{previewCert.gpaOrGrade}</span> گردیده است.
              </p>

              {previewCert.notes && (
                <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {previewCert.notes}
                </p>
              )}
            </div>

            {/* Signatures */}
            <div className="pt-8 mt-6 border-t-2 border-amber-500/30 grid grid-cols-2 gap-8 text-center text-xs">
              <div>
                <p className="font-bold text-slate-900">{previewCert.issuedByManagerName}</p>
                <p className="text-slate-500 mt-1">تأیید و صدور واحد آموزشی</p>
                <div className="h-16 flex items-center justify-center">
                  <span className="text-emerald-700 font-bold border-2 border-dashed border-emerald-600 px-3 py-1 rounded-lg text-[11px]">
                    ممهور به مهر واحد {previewCert.unitName}
                  </span>
                </div>
              </div>

              <div>
                <p className="font-bold text-slate-900">{getDocTemplate().certificateSignerName || '\u00a0'}</p>
                <p className="text-slate-500 mt-1">مسئول شاخه دانش‌آموزی {getDocTemplate().orgName}</p>
                <div className="h-16 flex items-center justify-center">
                  <span className="text-teal-800 font-bold border-2 border-dashed border-teal-700 px-3 py-1 rounded-lg text-[11px]">
                    ثبت و تأیید دبیرخانه مرکزی
                  </span>
                </div>
              </div>
            </div>

            <div className="no-print pt-6 mt-4 border-t border-slate-200 flex justify-end gap-3">
              {(canExportReports(currentUser.role) || isFamily) && (
                <button
                  onClick={() => printCertificate(previewCert)}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold flex items-center gap-2"
                >
                  <Printer className="w-4 h-4" />
                  چاپ این گواهینامه رسمی
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
