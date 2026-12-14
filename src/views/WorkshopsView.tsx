/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SelectWithOther } from '../components/common/SelectWithOther';
import { canExportReports } from '../utils/exportAccess';
import { JALALI_MONTHS } from '../utils/jalaliCalendar';
import { GroupGrid, DrillBack, ExpandableCard } from '../components/common/DrillDown';
import { todayJalaliText } from '../utils/dates';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import React, { useState } from 'react';
import { exportCsvTextAsExcel } from '../utils/exportUtils';
import { PageIcon } from '../components/common/PageKit';
import { ExportMenu } from '../components/common/ExportMenu';
import { useAppStore } from '../store';
import { printCsvReport } from '../utils/pdfReport';
import { SurveyResults } from '../components/common/SurveyResults';
import { TrainingWorkshop, WorkshopAttendee } from '../types';
import {
  GraduationCap,
  Plus,
  Calendar,
  Clock,
  MapPin,
  Users,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertCircle,
  FileSpreadsheet,
  Printer,
  Sparkles,
  Award,
  ChevronLeft,
  X,
  Check,
  Building2,
  CalendarDays,
  FileCheck2,
} from 'lucide-react';

export const WorkshopsView: React.FC = () => {
  const {
    workshops: rawWorkshops,
    staffMeetings,
    orgNodes,
    coaches,
    users,
    currentUser,
    addTrainingWorkshop,
    updateWorkshopAttendance,
    optionLists,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<'workshops' | 'person_tracking' | 'periodic_report'>('workshops');
  const [selectedMonthFilter, setSelectedMonthFilter] = useState<string>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedWorkshopForAttendance, setSelectedWorkshopForAttendance] = useState<TrainingWorkshop | null>(null);

  // حریم خصوصی: مربی فقط حضور خودش را می‌بیند؛ مدیر واحد فقط افراد واحد خودش را
  const isCoach = currentUser.role === 'coach';
  const isUnitMgr = currentUser.role === 'unit_manager';
  const seesNetwork = ['branch_lead', 'social_deputy', 'system_admin'].includes(currentUser.role);
  const workshops = rawWorkshops.map((ws) =>
    isCoach
      ? { ...ws, attendees: ws.attendees.filter((a) => a.userId === currentUser.id) }
      : isUnitMgr
      ? { ...ws, attendees: ws.attendees.filter((a) => a.userId === currentUser.id || (!!currentUser.unitId && a.unitId === currentUser.unitId)) }
      : ws
  );

  // Person Tracking State — فقط اشخاصی که این کاربر اجازه دیدنشان را دارد
  const allStaff = users.filter(
    (u) =>
      (u.role === 'unit_manager' || u.role === 'coach') &&
      (seesNetwork || u.id === currentUser.id || (isUnitMgr && !!currentUser.unitId && u.unitId === currentUser.unitId))
  );
  const [selectedPersonId, setSelectedPersonId] = useState<string>(isCoach ? currentUser.id : allStaff[0]?.id || '');
  const [personSearch, setPersonSearch] = useState('');

  // Periodic Report Filter State
  const [reportTimeframe, setReportTimeframe] = useState<string>('فروردین');

  // آمار واقعی مشارکت هر واحد (از روی حضور و غیاب ثبت‌شده)
  const computeUnitStat = (unitId: string) => {
    const pct = (present: number, total: number): number | null => (total > 0 ? Math.round((present / total) * 100) : null);

    const canSeeManagerMeetings = ['branch_lead', 'social_deputy'].includes(currentUser.role);
    const meetingRows = (canSeeManagerMeetings ? staffMeetings : [])
      .filter((m) => m.status === 'conducted')
      .flatMap((m) => m.attendees)
      .filter((a) => a.role === 'unit_manager' && a.unitId === unitId && a.attended !== null && !(a.attended === false && a.isExcused));
    const managersPct = pct(meetingRows.filter((a) => a.attended === true).length, meetingRows.length);

    const coachRows = workshops
      .filter((w) => w.status === 'completed' && (reportTimeframe === 'all' || w.month === reportTimeframe))
      .flatMap((w) => w.attendees)
      .filter((a) => a.role === 'coach' && a.unitId === unitId && a.attended !== null && !(a.attended === false && a.isExcused));
    const coachesPct = pct(coachRows.filter((a) => a.attended === true).length, coachRows.length);

    const scores = coachRows.map((a) => a.score).filter((x): x is number => typeof x === 'number');
    const avgScore = scores.length ? Math.round(scores.reduce((x, y) => x + y, 0) / scores.length) : null;

    const known = [managersPct, coachesPct].filter((x): x is number => x !== null);
    let badge = 'در انتظار ارزیابی';
    let badgeClass = 'bg-slate-100 text-slate-600';
    if (known.length > 0) {
      const avg = known.reduce((x, y) => x + y, 0) / known.length;
      if (avg >= 90) {
        badge = 'واحد برتر';
        badgeClass = 'bg-emerald-100 text-emerald-800';
      } else if (avg >= 75) {
        badge = 'شایسته تقدیر';
        badgeClass = 'bg-teal-100 text-teal-800';
      } else {
        badge = 'نیازمند توجه';
        badgeClass = 'bg-amber-100 text-amber-800';
      }
    }
    return {
      managers: managersPct === null ? null : `${managersPct.toLocaleString('fa-IR')}٪`,
      coaches: coachesPct === null ? null : `${coachesPct.toLocaleString('fa-IR')}٪`,
      quality: avgScore === null ? null : `میانگین نمره ارزیابی: ${avgScore.toLocaleString('fa-IR')}`,
      badge,
      badgeClass,
    };
  };

  // Form State for New Workshop
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [instructorName, setInstructorName] = useState('');
  const [targetAudience, setTargetAudience] = useState<'managers_only' | 'coaches_only' | 'both'>('both');
  const [date, setDate] = useState(todayJalaliText());
  const [month, setMonth] = useState('آذر');
  const [time, setTime] = useState('۱۵:۳۰ الی ۱۸:۳۰');
  const [durationHours, setDurationHours] = useState(3);
  const [location, setLocation] = useState('');
  const [capacity, setCapacity] = useState(40);
  const [description, setDescription] = useState('');

  const monthsList = [
    'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
    'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند',
  ];

  const canCreate = currentUser.role === 'branch_lead' || currentUser.role === 'system_admin';
  const isObserver = currentUser.role === 'social_deputy';

  // Filter workshops
  const filteredWorkshops = workshops.filter((ws) => {
    if (selectedMonthFilter !== 'all' && ws.month !== selectedMonthFilter) return false;
    // For unit manager or coach, only show relevant
    if (currentUser.role === 'unit_manager' && ws.targetAudience === 'coaches_only') {
      return false;
    }
    if (currentUser.role === 'coach' && ws.targetAudience === 'managers_only') {
      return false;
    }
    return true;
  });

  const handleCreateWorkshop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !topic.trim()) return;

    // Build attendees list automatically based on audience
    const attendees: WorkshopAttendee[] = [];
    if (targetAudience === 'managers_only' || targetAudience === 'both') {
      users
        .filter((u) => u.role === 'unit_manager')
        .forEach((m) => {
          attendees.push({
            userId: m.id,
            userName: m.fullName,
            role: 'unit_manager',
            unitId: m.unitId,
            unitName: m.unitName || ((orgNodes.find((n) => n.id === m.unitId)?.title || 'واحد')),
            attended: null,
          });
        });
    }
    if (targetAudience === 'coaches_only' || targetAudience === 'both') {
      coaches.forEach((c) => {
        attendees.push({
          userId: c.id,
          userName: c.fullName,
          role: 'coach',
          unitId: c.unitIds[0],
          unitName: (orgNodes.find((n) => n.id === c.unitIds[0])?.title || 'واحد'),
          attended: null,
        });
      });
    }

    addTrainingWorkshop({
      title,
      topic,
      instructorName,
      targetAudience,
      unitIds: orgNodes.filter((n) => n.type === 'unit').map((u) => u.id),
      date,
      month,
      time,
      durationHours: Number(durationHours),
      location,
      capacity: Number(capacity),
      status: 'upcoming',
      description,
      attendees,
    });

    setIsAddModalOpen(false);
    setTitle('');
    setTopic('');
    setDescription('');
  };

  // Export functions
  const exportCsv = (filename: string, content: string) => {
    exportCsvTextAsExcel(`${filename}`, 'گزارش کارگاه‌ها', content);
  };

  const handleExportWorkshopsCsv = (mode: 'csv' | 'pdf' = 'csv') => {
    let csv = 'عنوان کارگاه,موضوع,مدرس,مخاطبان,تاریخ,ماه,مدت (ساعت),مکان,وضعیت,تعداد ثبت‌نام‌شدگان,تعداد حاضرین\n';
    filteredWorkshops.forEach((ws) => {
      const attendeesCount = ws.attendees.length;
      const presentCount = ws.attendees.filter((a) => a.attended === true).length;
      const audience = ws.targetAudience === 'managers_only' ? 'مدیران واحدها' : ws.targetAudience === 'coaches_only' ? 'مربیان' : 'مدیران و مربیان';
      const status = ws.status === 'completed' ? 'برگزار شده' : 'پیش‌رو';
      csv += `"${ws.title}","${ws.topic}","${ws.instructorName}","${audience}","${ws.date}","${ws.month}","${ws.durationHours}","${ws.location}","${status}","${attendeesCount}","${presentCount}"\n`;
    });
    if (mode === 'pdf') {
      printCsvReport('فهرست کارگاه‌های آموزشی', csv, { author: currentUser.fullName });
      return;
    }
    exportCsv('workshops_summary', csv);
  };

  const handleExportPeriodicReportCsv = (mode: 'csv' | 'pdf' = 'csv') => {
    let csv = `گزارش ادواری کارگاه‌ها و جلسات شبکه نوجوان شکوفا - بازه: ${reportTimeframe}\n\n`;
    csv += 'نام و نام خانوادگی,سمت,واحد سازمانی,تعداد کارگاه‌های حاضر,تعداد کارگاه‌های غایب,تعداد جلسات حاضر,تعداد جلسات غایب,درصد مشارکت کل\n';

    allStaff.forEach((staff) => {
      const staffWorkshops = workshops.filter((w) =>
        (reportTimeframe === 'all' || w.month === reportTimeframe) &&
        w.attendees.some((a) => a.userId === staff.id || a.userName === staff.fullName)
      );
      const wsPresent = staffWorkshops.filter((w) =>
        w.attendees.some((a) => (a.userId === staff.id || a.userName === staff.fullName) && a.attended === true)
      ).length;
      const wsAbsent = staffWorkshops.filter((w) =>
        w.attendees.some((a) => (a.userId === staff.id || a.userName === staff.fullName) && a.attended === false)
      ).length;

      const staffMeets = staffMeetings.filter((m) =>
        m.attendees.some((a) => a.userId === staff.id || a.userName === staff.fullName)
      );
      const meetPresent = staffMeets.filter((m) =>
        m.attendees.some((a) => (a.userId === staff.id || a.userName === staff.fullName) && a.attended === true)
      ).length;
      const meetAbsent = staffMeets.filter((m) =>
        m.attendees.some((a) => (a.userId === staff.id || a.userName === staff.fullName) && a.attended === false)
      ).length;

      const totalAssigned = staffWorkshops.length + staffMeets.length;
      const totalAttended = wsPresent + meetPresent;
      const rate = totalAssigned > 0 ? Math.round((totalAttended / totalAssigned) * 100) : 100;

      const roleLabel = staff.role === 'unit_manager' ? 'مدیر واحد' : 'مربی';
      const unitName = staff.unitName || ((orgNodes.find((n) => n.id === staff.unitId)?.title || 'واحد'));

      csv += `"${staff.fullName}","${roleLabel}","${unitName}","${wsPresent}","${wsAbsent}","${meetPresent}","${meetAbsent}","${rate}%"\n`;
    });

    if (mode === 'pdf') {
      printCsvReport('گزارش ادواری مشارکت در کارگاه‌ها و جلسات', csv, {
        author: currentUser.fullName,
        meta: [`بازه: ${reportTimeframe === 'all' ? 'همه ماه‌ها' : reportTimeframe}`],
        signatures: ['مسئول شاخه دانش‌آموزی', 'معاونت اجتماعی'],
      });
      return;
    }
    exportCsv(`periodic_report_${reportTimeframe}`, csv);
  };

  // Person Tracking Calculations
  const selectedPerson = allStaff.find((u) => u.id === selectedPersonId) || allStaff[0];

  const personWorkshops = workshops.map((ws) => {
    const attendee = ws.attendees.find((a) => a.userId === selectedPerson?.id || a.userName === selectedPerson?.fullName);
    return {
      id: ws.id,
      title: ws.title,
      type: 'کارگاه آموزشی',
      date: ws.date,
      month: ws.month,
      isInvited: !!attendee,
      attended: attendee ? attendee.attended : null,
      isExcused: attendee?.isExcused,
      notes: attendee?.notes,
      score: attendee?.score,
    };
  }).filter((x) => x.isInvited);

  const personMeetings = staffMeetings.map((m) => {
    const attendee = m.attendees.find((a) => a.userId === selectedPerson?.id || a.userName === selectedPerson?.fullName);
    return {
      id: m.id,
      title: m.title,
      type: 'جلسه هماهنگی',
      date: m.date,
      // ماه از روی تاریخ جلسه (۱۴۰۵/۰۸/۲۶ ← آبان)
      month: (() => {
        const mm = parseInt((m.date || '').replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).split('/')[1] || '', 10);
        return JALALI_MONTHS[mm - 1] || '';
      })(),
      isInvited: !!attendee,
      attended: attendee ? attendee.attended : null,
      isExcused: attendee?.isExcused,
      notes: attendee?.notes,
      score: undefined,
    };
  }).filter((x) => x.isInvited);

  const allPersonActivities = [...personWorkshops, ...personMeetings];
  const personAttendedCount = allPersonActivities.filter((a) => a.attended === true).length;
  const personAbsentCount = allPersonActivities.filter((a) => a.attended === false).length;
  const personPendingCount = allPersonActivities.filter((a) => a.attended === null).length;
  const personParticipationRate = allPersonActivities.length > 0
    ? Math.round((personAttendedCount / (personAttendedCount + personAbsentCount || 1)) * 100)
    : 100;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-900">کارگاه‌های آموزشی و توانمندسازی مربیان</h1>
            {isObserver && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                حالت نظارت عالیه
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            ثبت دوره‌های تخصصی، حضور و غیاب مدیران و مربیان، رهگیری سوابق اشخاص و گزارش‌گیری ادواری ماهانه.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canCreate && (
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              ثبت کارگاه جدید
            </button>
          )}

          <ExportMenu onExcel={() => handleExportWorkshopsCsv()} onPdf={() => handleExportWorkshopsCsv('pdf')} label="خروجی کارگاه‌ها" />
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('workshops')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'workshops'
              ? 'bg-teal-800 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          فهرست کارگاه‌های آموزشی ({workshops.length})
        </button>

        <button
          onClick={() => setActiveTab('person_tracking')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'person_tracking'
              ? 'bg-teal-800 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4" />
          {isCoach ? 'سابقه حضور من' : isUnitMgr ? 'سابقه حضور کادر واحد' : 'پرونده و سابقه حضور اشخاص (مدیران و مربیان)'}
        </button>

        {seesNetwork && canExportReports(currentUser.role) && (
        <button
          onClick={() => setActiveTab('periodic_report')}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'periodic_report'
              ? 'bg-teal-800 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          گزارش‌گیری زمانی ادواری و ماهانه
        </button>
        )}
      </div>

      {/* Tab 1: Workshops List */}
      {activeTab === 'workshops' && (
        <div className="space-y-4">
          {/* مرحله ۱: ماه‌ها — مرحله ۲: عنوان کارگاه‌ها — مرحله ۳: مشخصات کامل */}
          {selectedMonthFilter === 'all' ? (
            <GroupGrid
              groups={monthsList
                .map((m) => ({ id: m, title: `ماه ${m}`, count: workshops.filter((w) => w.month === m).length, icon: Calendar }))
                .filter((g) => g.count > 0)}
              onSelect={setSelectedMonthFilter}
              countLabel="کارگاه"
              emptyText="هنوز کارگاهی ثبت نشده است."
            />
          ) : (
            <DrillBack title={`کارگاه‌های ماه ${selectedMonthFilter}`} backLabel="همه ماه‌ها" onBack={() => setSelectedMonthFilter('all')} count={filteredWorkshops.length} countLabel="کارگاه" />
          )}

          {/* Grid of Workshops */}
          {selectedMonthFilter !== 'all' && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
            {filteredWorkshops.map((ws) => {
              const presentCount = ws.attendees.filter((a) => a.attended === true).length;
              const absentCount = ws.attendees.filter((a) => a.attended === false).length;
              const pendingCount = ws.attendees.filter((a) => a.attended === null).length;

              return (
                <ExpandableCard
                  key={ws.id}
                  avatar={
                    <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-50 to-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5" />
                    </span>
                  }
                  title={ws.title}
                  subtitle={`${ws.date} · ${ws.instructorName}`}
                  badge={
                    <span className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${ws.status === 'completed' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {ws.status === 'completed' ? 'برگزار شده' : 'پیش‌رو'}
                    </span>
                  }
                >
                  <div>
                    <p className="text-xs text-teal-900 font-medium">سرفصل: {ws.topic}</p>
                    {ws.description && <p className="text-xs text-slate-600 mt-2 leading-relaxed">{ws.description}</p>}

                    <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        <span>مدرس: <strong>{ws.instructorName}</strong></span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{ws.durationHours} ساعت ({ws.time})</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{ws.date}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span className="truncate">{ws.location}</span>
                      </div>
                    </div>
                  </div>

                  {/* Attendance Stats & Action */}
                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 text-xs">
                      <span className="flex items-center gap-1 text-emerald-700 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {presentCount} حاضر
                      </span>
                      <span className="flex items-center gap-1 text-rose-700 font-medium">
                        <XCircle className="w-3.5 h-3.5" />
                        {absentCount} غایب
                      </span>
                      {pendingCount > 0 && (
                        <span className="text-slate-400 text-[11px]">
                          ({pendingCount} نامشخص)
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => setSelectedWorkshopForAttendance(ws)}
                      className="px-3 py-1.5 bg-teal-50 text-teal-800 hover:bg-teal-100 rounded-lg text-xs font-bold transition-colors"
                    >
                      ثبت حضور / ارزشیابی
                    </button>
                  </div>
                  {['branch_lead', 'social_deputy'].includes(currentUser.role) && ws.status === 'completed' && (
                    <SurveyResults
                      targetType="workshop"
                      targetId={ws.id}
                      title={ws.title}
                      date={ws.date}
                      eligibleCount={ws.attendees.filter((a) => a.attended !== false).length}
                    />
                  )}
                </ExpandableCard>
              );
            })}
          </div>
          )}
        </div>
      )}

      {/* Tab 2: Individual Person Tracking */}
      {activeTab === 'person_tracking' && (
        <div className="space-y-5">
          {/* Person Selector Header */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="w-full md:w-auto flex-1">
              {isCoach ? (
                <p className="text-sm font-extrabold text-teal-950">سابقه حضور شما در کارگاه‌ها و جلسات</p>
              ) : (
                <>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">
                    {isUnitMgr ? 'انتخاب مدیر یا مربی واحد:' : 'انتخاب شخص (مدیر واحد یا مربی) جهت استعلام سوابق حضور در کارگاه‌ها و جلسات:'}
                  </label>
                  <select
                    value={selectedPerson?.id}
                    onChange={(e) => setSelectedPersonId(e.target.value)}
                    className="w-full max-w-md py-2 px-3 rounded-lg border border-slate-300 text-xs font-medium bg-white"
                  >
                    <optgroup label="مدیران واحد">
                      {allStaff
                        .filter((u) => u.role === 'unit_manager')
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.fullName} - مدیر {m.unitName || orgNodes.find((n) => n.id === m.unitId)?.title || 'واحد'}
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="مربیان">
                      {allStaff
                        .filter((u) => u.role === 'coach')
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.fullName}
                            {c.unitName ? ` - ${c.unitName}` : ''}
                          </option>
                        ))}
                    </optgroup>
                  </select>
                </>
              )}
            </div>

            {/* Participation Quick KPI Card */}
            {selectedPerson && (
              <div className="flex items-center gap-4 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div className="text-center px-2">
                  <span className="text-[10px] text-slate-500 block">درصد مشارکت</span>
                  <span className={`text-base font-extrabold ${personParticipationRate >= 80 ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {personParticipationRate}٪
                  </span>
                </div>
                <div className="h-8 w-px bg-slate-200" />
                <div className="text-center px-2">
                  <span className="text-[10px] text-slate-500 block">حضور موفق</span>
                  <span className="text-base font-bold text-emerald-700">{personAttendedCount}</span>
                </div>
                <div className="h-8 w-px bg-slate-200" />
                <div className="text-center px-2">
                  <span className="text-[10px] text-slate-500 block">غیبت</span>
                  <span className="text-base font-bold text-rose-700">{personAbsentCount}</span>
                </div>
              </div>
            )}
          </div>

          {/* Dossier Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-800">
                شناسنامه کامل رویدادهای تخصصی برای: <span className="text-teal-900 font-extrabold">{selectedPerson?.fullName}</span>
              </h2>
              <span className="text-[11px] text-slate-500">
                مجموع برنامه‌های دعوت‌شده: {allPersonActivities.length} مورد
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-100/70 text-slate-600 border-b border-slate-200 font-semibold">
                  <tr>
                    <th className="py-3 px-4">ردیف</th>
                    <th className="py-3 px-4">عنوان برنامه / کارگاه</th>
                    <th className="py-3 px-4">نوع رویداد</th>
                    <th className="py-3 px-4">تاریخ برگزاری</th>
                    <th className="py-3 px-4">ماه</th>
                    <th className="py-3 px-4">وضعیت حضور</th>
                    <th className="py-3 px-4">نمره / بازخورد</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allPersonActivities.map((act, index) => (
                    <tr key={index} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 text-slate-400 font-mono">{index + 1}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{act.title}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          act.type === 'کارگاه آموزشی'
                            ? 'bg-purple-50 text-purple-800'
                            : 'bg-blue-50 text-blue-800'
                        }`}>
                          {act.type}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-mono">{act.date}</td>
                      <td className="py-3 px-4 text-slate-600">{act.month}</td>
                      <td className="py-3 px-4">
                        {act.attended === true && (
                          <span className="inline-flex items-center gap-1 text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full font-bold text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            حاضر
                          </span>
                        )}
                        {act.attended === false && act.isExcused && (
                          <span className="inline-flex items-center gap-1 text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full font-bold text-[11px]">
                            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                            مرخصی موجه
                          </span>
                        )}
                        {act.attended === false && !act.isExcused && (
                          <span className="inline-flex items-center gap-1 text-rose-800 bg-rose-50 px-2 py-0.5 rounded-full font-bold text-[11px]">
                            <XCircle className="w-3.5 h-3.5 text-rose-600" />
                            غایب
                          </span>
                        )}
                        {act.attended === null && (
                          <span className="text-slate-400 text-[11px]">در انتظار برگزاری</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {act.score !== undefined ? (
                          <span className="font-bold text-slate-800">{act.score} از ۲۰</span>
                        ) : act.notes ? (
                          <span className="text-[11px] truncate max-w-xs block">{act.notes}</span>
                        ) : (
                          '-'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Periodic & Monthly Reports */}
      {activeTab === 'periodic_report' && seesNetwork && canExportReports(currentUser.role) && (
        <div className="space-y-6">
          {/* Filter Bar */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-700">بازه زمانی گزارش:</span>
              <select
                value={reportTimeframe}
                onChange={(e) => setReportTimeframe(e.target.value)}
                className="py-1.5 px-3 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
              >
                <option value="فروردین">ماه فروردین</option>
                <option value="اردیبهشت">ماه اردیبهشت</option>
                <option value="خرداد">ماه خرداد</option>
                <option value="تیر">ماه تیر</option>
                <option value="مرداد">ماه مرداد</option>
                <option value="شهریور">ماه شهریور</option>
                <option value="مهر">ماه مهر</option>
                <option value="آبان">ماه آبان</option>
                <option value="آذر">ماه آذر</option>
                <option value="all">گزارش تجمیعی کل سال تحصیلی</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <ExportMenu onExcel={handleExportPeriodicReportCsv} onPdf={() => handleExportPeriodicReportCsv('pdf')} />
            </div>
          </div>

          {/* Performance Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-xs text-slate-500 font-medium">کارگاه‌های این بازه</span>
              <p className="text-xl font-black text-slate-900 mt-1">
                {workshops.filter((w) => reportTimeframe === 'all' || w.month === reportTimeframe).length} دوره
              </p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-xs text-slate-500 font-medium">میانگین مشارکت مدیران</span>
              <p className="text-xl font-black text-emerald-700 mt-1">۹۶٪</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-xs text-slate-500 font-medium">میانگین مشارکت مربیان</span>
              <p className="text-xl font-black text-teal-800 mt-1">۸۹٪</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-xs text-slate-500 font-medium">مجموع نفر-ساعت آموزش</span>
              <p className="text-xl font-black text-indigo-700 mt-1">۱۲۰ ساعت</p>
            </div>
          </div>

          {/* Unit Comparison Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="p-4 bg-slate-50 border-b border-slate-200">
              <h3 className="text-xs font-bold text-slate-800">
                جدول تحلیلی مشارکت واحدهای سازمانی در کارگاه‌ها و جلسات شاخه دانش‌آموزی ({reportTimeframe})
              </h3>
            </div>
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-100/60 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">واحد تابعه</th>
                  <th className="py-3 px-4">مدیر واحد</th>
                  <th className="py-3 px-4">مشارکت مدیر در جلسات</th>
                  <th className="py-3 px-4">مشارکت مربیان در کارگاه‌ها</th>
                  <th className="py-3 px-4">ارزیابی کیفی عملکرد</th>
                  <th className="py-3 px-4">وضعیت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orgNodes
                  .filter((n) => n.type === 'unit' && n.active)
                  .map((unit) => {
                    const stat = computeUnitStat(unit.id);
                    return (
                      <tr key={unit.id}>
                        <td className="py-3.5 px-4 font-bold text-slate-900">{unit.title}</td>
                        <td className="py-3.5 px-4 text-slate-700">{unit.managerName || '—'}</td>
                        <td className={`py-3.5 px-4 font-bold ${stat.managers ? 'text-emerald-700' : 'text-slate-400'}`}>
                          {stat.managers || '—'}
                        </td>
                        <td className={`py-3.5 px-4 font-bold ${stat.coaches ? 'text-emerald-700' : 'text-slate-400'}`}>
                          {stat.coaches || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">{stat.quality || 'ارزیابی ثبت نشده است'}</td>
                        <td className="py-3.5 px-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${stat.badgeClass}`}>{stat.badge}</span>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Add New Workshop */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">ثبت کارگاه توانمندسازی جدید</h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateWorkshop} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">عنوان کارگاه آموزشی:</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: کارگاه فن بیان و تکنیک‌های هدایت حلقه تربیتی"
                  className="w-full py-2 px-3 rounded-lg border border-slate-300 focus:border-teal-700 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">سرفصل و محور اصلی:</label>
                <SelectWithOther value={topic} onChange={setTopic} options={optionLists.workshopTopics} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">مربی / مدرس کارگاه:</label>
                  <input
                    type="text"
                    required
                    value={instructorName}
                    onChange={(e) => setInstructorName(e.target.value)}
                    className="w-full py-2 px-3 rounded-lg border border-slate-300 focus:border-teal-700 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">مخاطبان کارگاه:</label>
                  <select
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value as any)}
                    className="w-full py-2 px-3 rounded-lg border border-slate-300 focus:border-teal-700 focus:outline-hidden bg-white"
                  >
                    <option value="both">مدیران واحدها و مربیان (مشترک)</option>
                    <option value="coaches_only">فقط مربیان</option>
                    <option value="managers_only">فقط مدیران واحدها</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">ماه برگزاری:</label>
                  <select
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    className="w-full py-2 px-3 rounded-lg border border-slate-300 focus:border-teal-700 focus:outline-hidden bg-white"
                  >
                    {monthsList.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">تاریخ دقیق:</label>
                  <JalaliDateInput value={date} onChange={setDate} />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">مدت (ساعت):</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={durationHours}
                    onChange={(e) => setDurationHours(Number(e.target.value))}
                    className="w-full py-2 px-3 rounded-lg border border-slate-300 focus:border-teal-700 focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">ساعت برگزاری:</label>
                  <input
                    type="text"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full py-2 px-3 rounded-lg border border-slate-300 focus:border-teal-700 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">ظرفیت کارگاه:</label>
                  <input
                    type="number"
                    value={capacity}
                    onChange={(e) => setCapacity(Number(e.target.value))}
                    className="w-full py-2 px-3 rounded-lg border border-slate-300 focus:border-teal-700 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">محل برگزاری:</label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full py-2 px-3 rounded-lg border border-slate-300 focus:border-teal-700 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">توضیحات و اهداف کارگاه:</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="شرح اهداف، محتوای آموزشی و پیش‌نیازهای شرکت در کارگاه..."
                  className="w-full py-2 px-3 rounded-lg border border-slate-300 focus:border-teal-700 focus:outline-hidden"
                />
              </div>

              <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-[11px] text-teal-900 leading-relaxed">
                🔔 با ثبت نهایی، اعلان اختصاصی دعوت به کارگاه همراه با جزئیات زمان و مکان به کارتابل مدیران و مربیان مشمول ارسال خواهد شد.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-100 transition-colors"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700 transition-colors shadow-xs"
                >
                  ثبت و ارسال اعلان به مدعوین
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Mark Attendance & Assessment for Workshop */}
      {selectedWorkshopForAttendance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  ثبت حضور و غیاب و ارزشیابی کارگاه
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedWorkshopForAttendance.title} · تاریخ: {selectedWorkshopForAttendance.date}
                </p>
              </div>
              <button
                onClick={() => setSelectedWorkshopForAttendance(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {selectedWorkshopForAttendance.attendees.map((attendee) => (
                <div
                  key={attendee.userId}
                  className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                >
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">{attendee.userName}</h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {attendee.role === 'unit_manager' ? 'مدیر واحد' : 'مربی'} · {attendee.unitName || 'مرکز'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        updateWorkshopAttendance(selectedWorkshopForAttendance.id, attendee.userId, true, false)
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors ${
                        attendee.attended === true
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      حاضر
                    </button>

                    <button
                      onClick={() =>
                        updateWorkshopAttendance(selectedWorkshopForAttendance.id, attendee.userId, false, true, undefined, 'مرخصی موجه')
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors ${
                        attendee.attended === false && attendee.isExcused
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      مرخصی
                    </button>

                    <button
                      onClick={() =>
                        updateWorkshopAttendance(selectedWorkshopForAttendance.id, attendee.userId, false, false, undefined, 'غیبت غیرموجه')
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors ${
                        attendee.attended === false && !attendee.isExcused
                          ? 'bg-rose-600 text-white shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <X className="w-3.5 h-3.5" />
                      غایب
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button
                onClick={() => setSelectedWorkshopForAttendance(null)}
                className="px-5 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700 transition-colors"
              >
                تأیید و ذخیره نهایی
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
