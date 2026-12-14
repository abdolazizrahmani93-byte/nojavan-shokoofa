/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { canExportReports } from '../utils/exportAccess';
import { useAppStore } from '../store';
import { printElement } from '../utils/pdfReport';
import { StudentHealthCard } from '../components/common/StudentHealthCard';
import { Student } from '../types';
import {
  ArrowRight,
  Printer,
  Calendar,
  Building2,
  Phone,
  ShieldAlert,
  Award,
  BookOpen,
  ClipboardList,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

interface StudentProfileViewProps {
  student: Student;
  onBack: () => void;
}

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({ student, onBack }) => {
  const { currentUser, classes, reportCards, attendance, sessions, generateReportCard, selectedAcademicYearId } = useAppStore();

  const isUnitManager = currentUser.role === 'unit_manager' || currentUser.role === 'system_admin' || currentUser.role === 'parent';
  const enrolledClasses = classes.filter((c) => student.enrolledClassIds.includes(c.id));
  const studentReportCard = reportCards.find((r) => r.studentId === student.id);
  const studentAttendance = attendance.filter((a) => a.studentId === student.id);

  const handlePrint = () => {
    printElement(document.querySelector('[data-print-root="student-profile"]'), {
      title: `پرونده و کارنامه ${student.fullName}`,
    });
  };

  const handleRegenerateReportCard = () => {
    generateReportCard(student.id, selectedAcademicYearId);
  };

  return (
    <div className="space-y-6" data-print-root="student-profile">
      {/* Top Action Bar (hidden in print) */}
      <div className="no-print flex items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-xs font-semibold text-slate-700 hover:text-slate-900 px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
          بازگشت به فهرست دانش‌آموزان
        </button>

        <div className="flex items-center gap-2">
          {!studentReportCard && (
            <button
              onClick={handleRegenerateReportCard}
              className="px-3.5 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-colors"
            >
              صدور کارنامه برای سال تحصیلی جاری
            </button>
          )}

          {canExportReports(currentUser.role) && (
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-medium hover:bg-slate-50 transition-colors"
            >
              <Printer className="w-4 h-4" />
              چاپ / خروجی PDF پرونده
            </button>
          )}
        </div>
      </div>

      <StudentHealthCard student={student} />

      {/* Main Dossier Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        {/* Profile Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-slate-100">
          <div className="flex items-center gap-4">
            {student.avatar ? (
              <img
                src={student.avatar}
                alt={student.fullName}
                referrerPolicy="no-referrer"
                className="w-20 h-20 rounded-2xl object-cover border-2 border-slate-200 shadow-xs"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-teal-800 text-white flex items-center justify-center text-2xl font-bold">
                {student.fullName.charAt(0)}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black text-slate-900">{student.fullName}</h1>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 font-bold border border-teal-200">
                  {student.gender === 'male' ? 'دانش‌آموز پسر' : 'دانش‌آموز دختر'}
                </span>
                {isUnitManager && student.totalAbsences > 3 && (
                  <span className="text-xs px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-semibold border border-rose-200">
                    بیش از ۳ جلسه غیبت (نیازمند رسیدگی)
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                کد یکتای سراسری: <span className="font-mono font-bold text-slate-700 tabular-nums">{student.studentCode}</span> · کدملی: <span className="font-mono tabular-nums">{student.nationalId}</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">
                واحد محل تحصیل: <span className="font-semibold text-slate-700">{student.unitName}</span>
              </p>
            </div>
          </div>

          {isUnitManager ? (
            <div className="text-right sm:text-left text-xs text-slate-600 space-y-1">
              <p>ولی قانونی: <span className="font-bold text-slate-800">{student.parentName}</span></p>
              <p className="font-mono tabular-nums">تماس ولی: {student.parentPhone}</p>
              <p className="font-mono tabular-nums">تماس دانش‌آموز: {student.phone}</p>
            </div>
          ) : (
            <div className="text-right sm:text-left text-xs text-slate-500 space-y-1">
              <span className="text-[11px] bg-slate-100 text-slate-600 px-2 py-1 rounded-md">
                اطلاعات انضباطی و تماس ولی مختص مدیر واحد است
              </span>
            </div>
          )}
        </div>

        {/* 2-Column: Enrolled Classes & Attendance Dossier */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-6">
          {/* Enrolled Classes List */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-teal-700" />
              کلاس‌های فعال در سال تحصیلی جاری ({enrolledClasses.length} کلاس)
            </h2>

            {enrolledClasses.length === 0 ? (
              <p className="text-xs text-slate-400 p-4 border border-dashed rounded-xl text-center">
                هنوز در کلاسی ثبت‌نام نشده است.
              </p>
            ) : (
              <div className="space-y-2.5">
                {enrolledClasses.map((cls) => (
                  <div key={cls.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">{cls.title}</span>
                      <span className="text-[11px] font-mono text-slate-500">{cls.code}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">مربی مسئول: {cls.coachNames.join('، ')}</p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      برنامه: {cls.schedule.map((s) => `${s.day} ${s.time} (${s.location})`).join(' | ')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Attendance and Achievements */}
          <div className="space-y-4">
            {isUnitManager ? (
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
                  <ClipboardList className="w-4 h-4 text-emerald-700" />
                  سوابق انضباطی و حضور و غیاب
                </h2>
                <div className="grid grid-cols-3 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center">
                  <div>
                    <span className="text-[11px] text-slate-500 block">جلسات ثبت‌شده</span>
                    <span className="text-base font-black text-slate-800 tabular-nums">{studentAttendance.length}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 block">حاضر و با تاخیر</span>
                    <span className="text-base font-black text-emerald-700 tabular-nums">
                      {studentAttendance.filter((a) => a.status === 'present' || a.status === 'late').length}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-500 block">غیبت‌ها (کل)</span>
                    <span className={`text-base font-black tabular-nums ${student.totalAbsences > 3 ? 'text-rose-600' : 'text-slate-800'}`}>
                      {student.totalAbsences} جلسه
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500">
                <p className="font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                  <ClipboardList className="w-4 h-4 text-teal-700" />
                  حوزه نظارت مدیریتی واحد
                </p>
                <p>سوابق تفصیلی انضباطی و تماس اولیا منحصراً در پنل مدیر همان واحد نمایش داده می‌شود.</p>
              </div>
            )}

            {student.achievements && student.achievements.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 mb-2">
                  <Award className="w-4 h-4 text-amber-600" />
                  دستاوردها و افتخارات تربیتی
                </h3>
                <ul className="space-y-1 text-xs text-slate-600">
                  {student.achievements.map((ach, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      {ach}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {student.notes && (
              <div className="p-3 bg-teal-50/50 rounded-xl border border-teal-100 text-xs text-teal-950">
                <span className="font-bold block mb-1">ملاحظات پرونده:</span>
                {student.notes}
              </div>
            )}
          </div>
        </div>

        {/* Official Printable Report Card Section */}
        {studentReportCard && (
          <div className="mt-8 pt-8 border-t-2 border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">کارنامه رسمی ارزشیابی آموزشی و تربیتی</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  صادره برای {studentReportCard.academicYearTitle} · واحد {studentReportCard.unitName}
                </p>
              </div>

              {studentReportCard.unitManagerApproval && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  مهر و تایید رسمی مدیر واحد
                </div>
              )}
            </div>

            {/* Official Report Card Table */}
            <div className="border border-slate-300 rounded-xl overflow-hidden">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold">
                  <tr>
                    <th className="py-2.5 px-3">عنوان درس / کارگاه</th>
                    <th className="py-2.5 px-3">استاد راهنما</th>
                    <th className="py-2.5 px-3 text-center">درصد حضور</th>
                    <th className="py-2.5 px-3 text-center">نمره مستمر (۲۰)</th>
                    <th className="py-2.5 px-3 text-center">نمره پایانی (۲۰)</th>
                    <th className="py-2.5 px-3 text-center">ارزشیابی کیفی</th>
                    <th className="py-2.5 px-3">توصیف مربی</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {studentReportCard.items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-3 font-bold text-slate-900">{item.classTitle}</td>
                      <td className="py-2.5 px-3 text-slate-600">{item.coachName}</td>
                      <td className="py-2.5 px-3 text-center font-mono tabular-nums">{item.attendancePercent}%</td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold tabular-nums text-slate-800">
                        {item.continuousScore}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold tabular-nums text-teal-800">
                        {item.finalScore}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 font-semibold text-[11px]">
                          {item.qualitativeGrade}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 text-[11px] leading-relaxed">
                        {item.coachNote}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 border-t border-slate-300 font-bold text-slate-900">
                  <tr>
                    <td colSpan={4} className="py-3 px-3 text-left">معدل کل و نتیجه ارزیابی:</td>
                    <td className="py-3 px-3 text-center font-mono text-sm tabular-nums text-teal-900">
                      {studentReportCard.averageScore}
                    </td>
                    <td colSpan={2} className="py-3 px-3 text-xs text-slate-700">
                      {studentReportCard.generalQualitativeEvaluation}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Signature Block for Print */}
            <div className="mt-8 grid grid-cols-3 gap-6 text-center text-xs text-slate-600 pt-6">
              <div>
                <p className="font-semibold text-slate-800">امضای مربیان کارگاه‌ها</p>
                <div className="h-12 flex items-center justify-center text-slate-400">............................</div>
              </div>
              <div>
                <p className="font-semibold text-slate-800">تایید و مهر مدیر واحد</p>
                <div className="h-12 flex items-center justify-center text-slate-400">............................</div>
              </div>
              <div>
                <p className="font-semibold text-slate-800">ملاحظه و امضای ولی دانش‌آموز</p>
                <div className="h-12 flex items-center justify-center text-slate-400">............................</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
