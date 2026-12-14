/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { PageIcon } from '../components/common/PageKit';
import { HomeHub } from '../components/home/HomeHub';
import { ChevronDown } from 'lucide-react';
import { useAppStore } from '../store';
import { DashboardCharts } from '../components/common/DashboardCharts';
import { useVisibleNotifications } from '../utils/notificationAccess';
import { useScopedStudents } from '../hooks/useScopedData';
import {
  Users,
  Building2,
  GraduationCap,
  BookOpen,
  CalendarCheck2,
  AlertTriangle,
  TrendingUp,
  FileCheck2,
  ScrollText,
  Compass,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  ChevronLeft,
} from 'lucide-react';

/** نمای کامل قبلی میز کار (آمار، نمودارها، جدول‌ها) — داخل بخش بازشونده صفحه خانه */
const DashboardDetails: React.FC = () => {
  const {
    currentUser,
    students,
    classes,
    coaches,
    orgNodes,
    sessions,
    attendance,
    consents,
    inspections,
    finances,
    events,
    reportCards,
    assignments,
    exams,
    parents,
    setActiveTab,
    respondToConsent,
  } = useAppStore();

  const role = currentUser.role;
  const scopedStudents = useScopedStudents();
  // اعلان‌ها همیشه از فیلتر دسترسی عبور می‌کنند
  const myNotifications = useVisibleNotifications();

  // آمار فقط از داده‌هایی که کاربر اجازه دیدنش را دارد (مدیر واحد: فقط واحد خودش)
  const isUnitScoped = role === 'unit_manager';
  const statClasses = isUnitScoped ? classes.filter((c) => c.unitId === currentUser.unitId) : classes;
  const statCoaches = isUnitScoped
    ? coaches.filter((c) => !!currentUser.unitId && c.unitIds.includes(currentUser.unitId))
    : coaches;

  // Active academic statistics
  const activeUnits = orgNodes.filter(
    (n) => n.type === 'unit' && n.active && (!isUnitScoped || n.id === currentUser.unitId)
  );
  const totalStudentsCount = scopedStudents.length;
  const boysCount = scopedStudents.filter((s) => s.gender === 'male').length;
  const girlsCount = scopedStudents.filter((s) => s.gender === 'female').length;
  const totalClassesCount = statClasses.length;
  const activeCoachesCount = statCoaches.filter((c) => c.status === 'active').length;

  // High absence alerts (> 3 absences) — فقط دانش‌آموزان در دامنه دسترسی
  const studentsWithAlert = scopedStudents.filter((s) => s.totalAbsences - (s.excusedAbsences || 0) > 3);

  // Finances sum
  const statFinances = isUnitScoped ? finances.filter((f) => f.unitId === currentUser.unitId) : finances;
  const totalIncome = statFinances.filter((f) => f.type === 'income').reduce((sum, f) => sum + f.amount, 0);
  const totalExpense = statFinances.filter((f) => f.type === 'expense').reduce((sum, f) => sum + f.amount, 0);
  const netBalance = totalIncome - totalExpense;

  // Role: Student perspective
  if (role === 'student') {
    const studentData = students.find((s) => s.id === currentUser.studentId);
    if (!studentData) {
      return <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">پرونده دانش‌آموزی متصل به این حساب پیدا نشد. برای جلوگیری از نمایش اطلاعات فرد دیگر، داشبورد محدود شده است؛ با مدیر واحد تماس بگیرید.</div>;
    }
    const myClasses = classes.filter((c) => studentData.enrolledClassIds.includes(c.id));
    const mySessions = sessions.filter((s) => studentData.enrolledClassIds.includes(s.classId));
    const myReportCard = reportCards.find((r) => r.studentId === studentData.id);
    const myAssignments = assignments.filter((a) => studentData.enrolledClassIds.includes(a.classId));

    return (
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="bg-gradient-to-l from-teal-900 to-teal-800 rounded-2xl p-6 text-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-teal-200 text-xs font-semibold">پرتال اختصاصی متربی</span>
            <h1 className="text-xl md:text-2xl font-bold mt-1">سلام، {studentData.fullName} عزیز</h1>
            <p className="text-teal-100 text-xs mt-1">
              کد دانش‌آموزی: <span className="font-mono tabular-nums">{studentData.studentCode}</span> · واحد: {studentData.unitName}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab('report_cards')}
              className="px-4 py-2 bg-white text-teal-900 text-xs font-bold rounded-lg hover:bg-teal-50 transition-colors shadow-xs"
            >
              مشاهده کارنامه رسمی
            </button>
            <button
              onClick={() => setActiveTab('classes')}
              className="px-4 py-2 bg-teal-700 text-white text-xs font-medium rounded-lg hover:bg-teal-600 transition-colors"
            >
              برنامه کلاس‌ها
            </button>
          </div>
        </div>

        {/* Quick KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <span className="text-xs text-slate-500">کلاس‌های فعال من</span>
            <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums">{myClasses.length}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <span className="text-xs text-slate-500">تکالیف نیازمند ارسال</span>
            <p className="text-xl font-bold text-amber-600 mt-1 tabular-nums">
              {myAssignments.filter((a) => !a.submissions.some((sub) => sub.studentId === studentData.id)).length}
            </p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <span className="text-xs text-slate-500">مجموع غیبت‌ها</span>
            <p className={`text-xl font-bold mt-1 tabular-nums ${studentData.totalAbsences > 3 ? 'text-rose-600' : 'text-slate-900'}`}>
              {studentData.totalAbsences} جلسه
            </p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <span className="text-xs text-slate-500">معدل کل کارنامه</span>
            <p className="text-xl font-bold text-teal-800 mt-1 tabular-nums">
              {myReportCard ? myReportCard.averageScore : '۱۹.۲'}
            </p>
          </div>
        </div>

        {/* 2-column: My Enrolled Classes & Upcoming Sessions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-900">کلاس‌های ثبت‌نام شده من (چندکلاسه)</h2>
              <button
                onClick={() => setActiveTab('classes')}
                className="text-xs text-teal-700 hover:text-teal-900 font-medium flex items-center gap-1"
              >
                مشاهده همه
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-3">
              {myClasses.map((cls) => (
                <div key={cls.id} className="p-3.5 rounded-lg border border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">{cls.title} ({cls.code})</h3>
                    <p className="text-[11px] text-slate-500 mt-1">
                      مربی: {cls.coachNames.join('، ')} · زمان: {cls.schedule[0]?.day} ساعت {cls.schedule[0]?.time}
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab('exams')}
                    className="self-start sm:self-center px-3 py-1.5 text-xs text-teal-800 bg-teal-100/70 hover:bg-teal-200/80 rounded-md font-medium transition-colors"
                  >
                    تکالیف و آزمون‌ها
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Notifications */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-bold text-slate-900 mb-4">اعلان‌های اخیر من</h2>
            <div className="space-y-3">
              {myNotifications.length === 0 && (
                <p className="text-[11px] text-slate-400">اعلانی برای شما وجود ندارد.</p>
              )}
              {myNotifications.slice(0, 3).map((notif) => (
                <button
                  key={notif.id}
                  onClick={() => setActiveTab('notifications', { type: 'notification', id: notif.id })}
                  className="w-full p-3 rounded-lg border border-slate-100 bg-slate-50 hover:bg-slate-100 text-right"
                >
                  <p className="text-xs font-bold text-slate-800">{notif.title}</p>
                  <span className="text-[10px] text-slate-400 mt-1 block">{notif.date}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Role: Parent perspective
  if (role === 'parent') {
    const parent = parents.find((p) => p.id === currentUser.parentId);
    const myChildren = parent ? students.filter((s) => parent.childrenIds.includes(s.id)) : [];
    const myChildIds = new Set(myChildren.map((child) => child.id));
    const myConsents = consents.filter((c) => myChildIds.has(c.studentId) && c.parentId === currentUser.parentId);
    const pendingConsents = myConsents.filter((c) => c.status === 'pending');

    return (
      <div className="space-y-6">
        {/* Parent Welcome */}
        <div className="bg-gradient-to-l from-slate-900 to-slate-800 rounded-2xl p-6 text-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-emerald-400 text-xs font-semibold">پرتال اولیای شبکه نوجوان شکوفا</span>
            <h1 className="text-xl md:text-2xl font-bold mt-1">جناب آقای {currentUser.fullName}، خوش آمدید</h1>
            <p className="text-slate-300 text-xs mt-1">
              شما پرونده {myChildren.length} فرزند را در شبکه نوجوان شکوفا راهبری و نظارت می‌فرمایید.
            </p>
          </div>
          {pendingConsents.length > 0 && (
            <div className="bg-amber-500/20 border border-amber-400/30 px-3.5 py-2 rounded-xl text-amber-200 text-xs">
              ⚠️ {pendingConsents.length} رضایت‌نامه اردو نیازمند اعلام نظر شماست.
            </div>
          )}
        </div>

        {/* Children Quick Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {myChildren.map((child) => {
            const childReport = reportCards.find((r) => r.studentId === child.id);
            return (
              <div key={child.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-3">
                    {child.avatar ? (
                      <img src={child.avatar} alt={child.fullName} className="w-10 h-10 rounded-full object-cover" />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold">
                        {child.fullName.charAt(0)}
                      </div>
                    )}
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{child.fullName}</h3>
                      <p className="text-[11px] text-slate-500">{child.unitName} · کد: {child.studentCode}</p>
                    </div>
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded-md bg-teal-50 text-teal-800 font-semibold">
                    {child.gender === 'male' ? 'پسرانه' : 'دخترانه'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 py-3 text-center border-b border-slate-100">
                  <div>
                    <span className="text-[11px] text-slate-400 block">تعداد کلاس‌ها</span>
                    <span className="text-sm font-bold text-slate-800 tabular-nums">{child.enrolledClassIds.length}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">وضعیت غیبت</span>
                    <span className={`text-sm font-bold tabular-nums ${child.totalAbsences > 3 ? 'text-rose-600' : 'text-slate-800'}`}>
                      {child.totalAbsences} جلسه {child.totalAbsences > 3 ? '(هشدار!)' : ''}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 block">معدل نهایی</span>
                    <span className="text-sm font-bold text-teal-800 tabular-nums">
                      {childReport ? childReport.averageScore : '۱۸.۷'}
                    </span>
                  </div>
                </div>

                <div className="pt-3 flex items-center justify-between">
                  <button
                    onClick={() => setActiveTab('report_cards')}
                    className="text-xs text-teal-700 hover:text-teal-900 font-medium"
                  >
                    مشاهده کارنامه جامع
                  </button>
                  <button
                    onClick={() => setActiveTab('attendance')}
                    className="text-xs text-slate-600 hover:text-slate-900 font-medium"
                  >
                    ریز حضور و غیاب
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Parent Consents Action Box */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-3">رضایت‌نامه‌های اردو و فعالیت‌های برون‌واحدی</h2>
          <div className="space-y-3">
            {myConsents.map((consent) => (
              <div key={consent.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">{consent.eventTitle}</span>
                    <span className="text-[11px] text-slate-500">برای فرزند: {consent.studentName}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{consent.notes}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {consent.status === 'pending' ? (
                    <>
                      <button
                        onClick={() => respondToConsent(consent.id, 'approved', 'موافقت ولی به صورت الکترونیکی ثبت شد.')}
                        className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg transition-colors"
                      >
                        تایید و امضای رضایت‌نامه
                      </button>
                      <button
                        onClick={() => respondToConsent(consent.id, 'rejected', 'عدم امکان حضور به دلیل برنامه‌ریزی خانوادگی')}
                        className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-medium rounded-lg transition-colors"
                      >
                        عدم موافقت
                      </button>
                    </>
                  ) : consent.status === 'approved' ? (
                    <span className="flex items-center gap-1.5 text-xs text-emerald-800 font-semibold bg-emerald-100 px-3 py-1 rounded-md">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      تایید شده در {consent.respondedAt}
                    </span>
                  ) : (
                    <span className="text-xs text-rose-700 font-semibold bg-rose-100 px-3 py-1 rounded-md">
                      رد شده
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Role: Coach perspective
  if (role === 'coach') {
    // بدون جایگزینی با مربی دیگر: اگر پرونده مربی پیدا نشد، هیچ داده‌ای نمایش داده نمی‌شود
    const coachData = coaches.find((c) => c.id === currentUser.coachId);
    if (!coachData) {
      return (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 p-8 rounded-2xl text-center max-w-lg mx-auto mt-12">
          <h3 className="text-base font-bold mb-2">پرونده مربی برای این حساب پیدا نشد</h3>
          <p className="text-xs leading-relaxed text-amber-700">لطفاً با مدیر واحد تماس بگیرید تا حساب شما به پرونده مربی متصل شود.</p>
        </div>
      );
    }
    const myClasses = classes.filter((cls) => coachData.activeClassIds.includes(cls.id));
    const mySessions = sessions.filter((s) => s.coachId === coachData.id);

    return (
      <div className="space-y-6">
        {/* Coach Welcome */}
        <div className="bg-gradient-to-l from-teal-900 to-teal-800 rounded-2xl p-6 text-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="text-teal-200 text-xs font-semibold">میز کار مربی و استاد راهنما</span>
            <h1 className="text-xl md:text-2xl font-bold mt-1">خداقوت، {coachData.fullName}</h1>
            <p className="text-teal-100 text-xs mt-1">
              تخصص: {coachData.specialty} · امتیاز ارزیابی تربیتی: {coachData.rating} از ۵
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab('class_attendance')}
              className="px-4 py-2 bg-white text-teal-900 text-xs font-bold rounded-lg hover:bg-teal-50 transition-colors shadow-xs"
            >
              ثبت سریع حضور و غیاب
            </button>
            <button
              onClick={() => setActiveTab('exams')}
              className="px-4 py-2 bg-teal-700 text-white text-xs font-medium rounded-lg hover:bg-teal-600 transition-colors"
            >
              طراحی تکلیف و آزمون
            </button>
          </div>
        </div>

        {/* Coach KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <span className="text-xs text-slate-500">کلاس‌های تحت تدریس من</span>
            <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums">{myClasses.length}</p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <span className="text-xs text-slate-500">مجموع متربیان تحت آموزش</span>
            <p className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
              {myClasses.reduce((sum, c) => sum + c.enrolledStudentIds.length, 0)}
            </p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <span className="text-xs text-slate-500">جلسات برگزار شده</span>
            <p className="text-xl font-bold text-emerald-700 mt-1 tabular-nums">
              {mySessions.filter((s) => s.status === 'conducted').length}
            </p>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <span className="text-xs text-slate-500">تکالیف نیازمند تصحیح</span>
            <p className="text-xl font-bold text-amber-600 mt-1 tabular-nums">۱</p>
          </div>
        </div>

        {/* Coach Active Classes Table */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-900">کلاس‌های اختصاص یافته به من</h2>
            <button onClick={() => setActiveTab('classes')} className="text-xs text-teal-700 hover:text-teal-900 font-medium">
              مشاهده فهرست کامل
            </button>
          </div>
          <div className="space-y-3">
            {myClasses.map((cls) => (
              <div key={cls.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-bold text-slate-900">{cls.title} ({cls.code})</h3>
                    <span className="text-[11px] text-teal-800 bg-teal-100/70 px-2 py-0.5 rounded-md font-medium">
                      {cls.targetGrade}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">واحد: {cls.unitName}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    برنامه: {cls.schedule.map((s) => `${s.day} ${s.time}`).join(' | ')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveTab('class_attendance')}
                    className="px-3 py-1.5 text-xs bg-teal-800 text-white rounded-lg hover:bg-teal-700 transition-colors font-medium"
                  >
                    ثبت حضور و غیاب
                  </button>
                  <button
                    onClick={() => setActiveTab('classes')}
                    className="px-3 py-1.5 text-xs border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
                  >
                    لیست شاگردان ({cls.enrolledStudentIds.length})
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Management Dashboards: Social Deputy, Branch Lead, Unit Manager, System Admin
  return (
    <div className="space-y-6">
      {/* Top Welcome Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-teal-800 bg-teal-50 px-2.5 py-0.5 rounded-md border border-teal-200">
              {role === 'social_deputy'
                ? `معاونت اجتماعی: ${currentUser.fullName}`
                : role === 'branch_lead'
                ? `مسئول شاخه دانش‌آموزی: ${currentUser.fullName}`
                : role === 'unit_manager'
                ? `مدیر واحد ${currentUser.unitName || ''}: ${currentUser.fullName}`
                : `مسئول مدیر سامانه: ${currentUser.fullName}`}
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-500">سال تحصیلی ۱۴۰۳ - ۱۴۰۴</span>
          </div>
          <h1 className="text-lg md:text-xl font-black text-slate-900 mt-1.5 flex items-center gap-2">
            <span>داشبورد جامع مدیریت شبکه نوجوان شکوفا</span>
            <span className="text-sm font-bold text-teal-800">({currentUser.fullName})</span>
          </h1>
        </div>

        {currentUser.role === 'unit_manager' && (
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setActiveTab('students')}
              className="px-3.5 py-2 text-xs font-semibold bg-teal-800 text-white hover:bg-teal-700 rounded-lg transition-colors shadow-xs"
            >
              + ثبت‌نام دانش‌آموز جدید
            </button>
            <button
              onClick={() => setActiveTab('classes')}
              className="px-3.5 py-2 text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg transition-colors"
            >
              تعریف کلاس جدید
            </button>
          </div>
        )}
      </div>

      {/* KPI Overview Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-medium">واحدهای اجرایی فعال</span>
            <Building2 className="w-4 h-4 text-teal-700" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 tabular-nums">{activeUnits.length}</span>
            <span className="text-xs text-slate-500">
              واحد در {new Set(activeUnits.map((u) => u.province).filter(Boolean)).size.toLocaleString('fa-IR')} استان
            </span>
          </div>
        </div>

        <div className="bg-white p-4.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-medium">دانش‌آموزان تحت پوشش</span>
            <GraduationCap className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 tabular-nums">{totalStudentsCount}</span>
            <span className="text-xs text-slate-500">
              ({boysCount} پسر · {girlsCount} دختر)
            </span>
          </div>
        </div>

        <div className="bg-white p-4.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-medium">کلاس‌ها و کارگاه‌ها</span>
            <BookOpen className="w-4 h-4 text-sky-700" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 tabular-nums">{totalClassesCount}</span>
            <span className="text-xs text-slate-500">با {activeCoachesCount} مربی تخصصی</span>
          </div>
        </div>

        <div className="bg-white p-4.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-medium">مانده خالص صندوق واحدها</span>
            <TrendingUp className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 tabular-nums">
              {(netBalance / 1000000).toFixed(1)}
            </span>
            <span className="text-xs text-slate-500">میلیون تومان</span>
          </div>
        </div>
      </div>

      {/* Threshold Absence Warning Banner (Only for Unit Manager) */}
      {currentUser.role === 'unit_manager' && studentsWithAlert.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-right">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
            <div>
              <h3 className="text-xs font-bold text-amber-950">
                هشدار سقف غیبت مجاز: {studentsWithAlert.length} دانش‌آموز بیش از ۳ جلسه غیبت غیرموجه دارند
              </h3>
              <p className="text-[11px] text-amber-800 mt-0.5">
                طبق آیین‌نامه انضباطی شکوفا، اطلاع‌رسانی خودکار برای اولیا ارسال شده و جلسه مشاوره تربیتی الزامی است.
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('early_warning')}
            className="px-3 py-1.5 bg-amber-700 text-white rounded-lg text-xs font-medium hover:bg-amber-800 transition-colors shrink-0"
          >
            بررسی و پیگیری غیبت‌ها
          </button>
        </div>
      )}

      <DashboardCharts />

      {/* Main 2-Column Split: Active Units Performance & Supervisory Visits */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Units Overview Card */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">عملکرد واحدهای سازمانی</h2>
              <p className="text-xs text-slate-500 mt-0.5">پوشش کلاس‌ها، متربیان و مدیران مسئول</p>
            </div>
            {['social_deputy', 'branch_lead'].includes(role) && (
              <button
                onClick={() => setActiveTab('org_structure')}
                className="text-xs text-teal-700 hover:text-teal-900 font-medium"
              >
                ساختار درختی
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100">
            {activeUnits.map((unit) => {
              const unitStudents = students.filter((s) => s.unitId === unit.id);
              const unitClasses = classes.filter((c) => c.unitId === unit.id);
              return (
                <div key={unit.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">{unit.title}</h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      مسئول: {unit.managerName || 'ثبت نشده'} · {unit.city || unit.province}
                    </p>
                  </div>
                  <div className="flex items-center gap-6 text-xs text-slate-600">
                    <div className="text-center">
                      <span className="block font-bold text-slate-900 tabular-nums">{unitClasses.length}</span>
                      <span className="text-[10px] text-slate-400">کلاس</span>
                    </div>
                    <div className="text-center">
                      <span className="block font-bold text-slate-900 tabular-nums">{unitStudents.length}</span>
                      <span className="text-[10px] text-slate-400">دانش‌آموز</span>
                    </div>
                    <button
                      onClick={() => setActiveTab('students')}
                      className="text-xs text-teal-800 hover:text-teal-950 font-medium p-1"
                    >
                      جزئیات
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Supervisory Visits & Corrective Actions */}
        {['branch_lead', 'social_deputy'].includes(currentUser.role) && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-900">آخرین بازدید نظارتی ستاد</h2>
              <span className="text-[11px] text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md font-medium">
                تکمیل شده
              </span>
            </div>

            {inspections.length > 0 && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-lg border border-slate-100 bg-slate-50">
                  <h3 className="text-xs font-bold text-slate-900">{inspections[0].unitName}</h3>
                  <p className="text-[11px] text-slate-500 mt-1">
                    ارزیاب: {inspections[0].inspectorName} · نمره کل: {inspections[0].scores.overallScore} از ۲۰
                  </p>
                  <div className="mt-2 text-xs text-slate-600 leading-relaxed">
                    «{inspections[0].summaryReport}»
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-600 block">اقدامات اصلاحی باز:</span>
                  {inspections[0].correctiveActions.map((ca) => (
                    <div key={ca.id} className="p-2.5 rounded-md border border-slate-100 text-xs flex items-center justify-between">
                      <span className="text-slate-800 truncate max-w-[170px]">{ca.title}</span>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                        ca.status === 'resolved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {ca.status === 'resolved' ? 'انجام شد' : 'در حال پیگیری'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={() => setActiveTab('inspections')}
            className="w-full mt-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-lg transition-colors"
          >
            مشاهده گزارش جامع بازرسی و فرم ارزیابی
          </button>
        </div>
        )}
      </div>
    </div>
  );
};


/** صفحه خانه: میز کار شخصی (بالا) و کاشی همه بخش‌ها؛ آمار کامل داخل میز کار باز می‌شود */
export const DashboardView: React.FC = () => <HomeHub stats={<DashboardDetails />} />;
