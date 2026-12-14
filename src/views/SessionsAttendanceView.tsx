/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { todayJalaliText } from '../utils/dates';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import React, { useState } from 'react';
import { exportCsvTextAsExcel } from '../utils/exportUtils';
import { ExportMenu } from '../components/common/ExportMenu';
import { PageIcon, Panel, RingGauge, InfoStrip, NoteBox, Tag } from '../components/common/PageKit';
import { pressFeedback } from '../utils/press';
import { useAppStore } from '../store';
import { printCsvReport } from '../utils/pdfReport';
import { SurveyResults } from '../components/common/SurveyResults';
import { StaffMeeting, MeetingAttendee, MeetingTargetAudience } from '../types';
import {
  ClipboardList,
  ChevronLeft,
  CalendarCheck,
  CheckCircle2,
  XCircle,
  Clock,
  MapPin,
  Users,
  Plus,
  Filter,
  Check,
  X,
  Printer,
  FileSpreadsheet,
  Building2,
  Bell,
  AlertCircle,
  UserCheck,
  FileText,
} from 'lucide-react';

export const SessionsAttendanceView: React.FC = () => {
  const {
    staffMeetings,
    users,
    coaches,
    orgNodes,
    currentUser,
    addStaffMeeting,
    updateMeetingAttendance,
  } = useAppStore();

  const isBranchLead = currentUser.role === 'branch_lead';
  const isUnitManager = currentUser.role === 'unit_manager';
  const isSocialDeputy = currentUser.role === 'social_deputy';
  const isCoach = currentUser.role === 'coach';

  // Filter meetings accessible by current user
  const accessibleMeetings = staffMeetings.filter((m) => {
    // جلسات با مدیران واحدها فقط برای مسئول شاخه دانش‌آموزی و معاونت قابل مشاهده است
    if (m.targetAudience === 'managers_only' && !(isBranchLead || isSocialDeputy)) return false;
    if (isBranchLead || isSocialDeputy) return true;
    if (isUnitManager) {
      // Meetings where manager is invited or manager created
      return (
        m.organizerRole === 'branch_lead' ||
        (m.unitId && m.unitId === currentUser.unitId) ||
        m.attendees.some((a) => a.userId === currentUser.id)
      );
    }
    if (isCoach) {
      return m.attendees.some((a) => a.userId === currentUser.id || a.userName === currentUser.fullName);
    }
    return true;
  });

  const [activeMeetingId, setActiveMeetingId] = useState<string>(
    accessibleMeetings[0]?.id || ''
  );
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form states for new meeting
  const [newTitle, setNewTitle] = useState('');
  const [newTargetAudience, setNewTargetAudience] = useState<MeetingTargetAudience>(
    isUnitManager ? 'coaches_only' : 'managers_only'
  );
  const [newDate, setNewDate] = useState(todayJalaliText());
  const [newTime, setNewTime] = useState('۱۰:۰۰ الی ۱۲:۰۰');
  const [newLocation, setNewLocation] = useState(
    isUnitManager ? `اتاق جلسات ${currentUser.unitName || 'واحد'}` : 'سالن همایش‌های مرکز ستاد شاخه دانش‌آموزی'
  );
  const [newAgenda, setNewAgenda] = useState('');

  const activeMeeting = accessibleMeetings.find((m) => m.id === activeMeetingId) || accessibleMeetings[0];

  const handleOpenAddModal = () => {
    if (isUnitManager) {
      setNewTitle(`جلسه هماهنگی مربیان ${currentUser.unitName || 'واحد'}`);
      setNewTargetAudience('coaches_only');
      setNewLocation(`اتاق جلسات واحد ${currentUser.unitName || ''}`);
    } else {
      setNewTitle('جلسه هماهنگی مدیران واحدهای تابعه');
      setNewTargetAudience('managers_only');
      setNewLocation('سالن کنفرانس مرکز ستاد شاخه دانش‌آموزی');
    }
    setNewAgenda('');
    setIsAddModalOpen(true);
  };

  const handleCreateMeeting = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newAgenda.trim()) return;

    const attendees: MeetingAttendee[] = [];

    if (isUnitManager) {
      // Unit manager creates meeting strictly for coaches of their unit
      const unitCoaches = coaches.filter((c) =>
        currentUser.unitId ? c.unitIds.includes(currentUser.unitId) : true
      );
      unitCoaches.forEach((c) => {
        attendees.push({
          userId: c.id,
          userName: c.fullName,
          role: 'coach',
          unitId: currentUser.unitId,
          unitName: currentUser.unitName,
          attended: null,
        });
      });
    } else {
      // Branch lead creates either for managers or for managers + coaches
      if (newTargetAudience === 'managers_only' || newTargetAudience === 'managers_and_coaches') {
        const managers = users.filter((u) => u.role === 'unit_manager');
        managers.forEach((m) => {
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

      if (newTargetAudience === 'managers_and_coaches') {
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
    }

    const created = addStaffMeeting({
      title: newTitle,
      targetAudience: newTargetAudience,
      organizerRole: isUnitManager ? 'unit_manager' : 'branch_lead',
      organizerName: isUnitManager
        ? `${currentUser.fullName} (مدیر واحد)`
        : `${currentUser.fullName} (مسئول شاخه دانش‌آموزی)`,
      unitId: isUnitManager ? currentUser.unitId : undefined,
      unitName: isUnitManager ? currentUser.unitName : undefined,
      date: newDate,
      time: newTime,
      location: newLocation,
      agenda: newAgenda,
      status: 'scheduled',
      attendees,
    });

    setIsAddModalOpen(false);
    setActiveMeetingId(created.id);
  };

  // Export CSV
  const handleExportMeetingCsv = (mode: 'csv' | 'pdf' = 'csv') => {
    if (!activeMeeting) return;
    let csv = `صورتجلسه و لیست حضور و غیاب کادر - ${activeMeeting.title}\n`;
    csv += `برگزارکننده: ${activeMeeting.organizerName}\n`;
    csv += `تاریخ: ${activeMeeting.date} - ساعت: ${activeMeeting.time}\n`;
    csv += `مکان: ${activeMeeting.location}\n`;
    csv += `دستور جلسه: ${activeMeeting.agenda}\n\n`;
    csv += 'ردیف,نام و نام خانوادگی,سمت,واحد سازمانی,وضعیت حضور,توضیحات و مصوبات\n';

    activeMeeting.attendees.forEach((att, idx) => {
      const statusText =
        att.attended === true
          ? 'حاضر'
          : att.attended === false && att.isExcused
          ? 'مرخصی موجه'
          : att.attended === false
          ? 'غایب'
          : 'تعیین تکلیف نشده';
      const roleText = att.role === 'unit_manager' ? 'مدیر واحد' : 'مربی';
      csv += `"${idx + 1}","${att.userName}","${roleText}","${att.unitName || '-'}","${statusText}","${att.notes || '-'}"\n`;
    });

    if (mode === 'pdf') {
      printCsvReport(`صورتجلسه: ${activeMeeting.title}`, csv, {
        headerStartsWith: 'ردیف',
        numbered: false,
        author: currentUser.fullName,
        signatures: ['برگزارکننده جلسه', 'دبیر جلسه'],
      });
      return;
    }
    exportCsvTextAsExcel(`meeting_${activeMeeting.id}`, `صورت‌جلسه ${activeMeeting.title}`, csv);
  };

  // Attendees metrics
  const totalAttendees = activeMeeting?.attendees.length || 0;
  const presentAttendees = activeMeeting?.attendees.filter((a) => a.attended === true).length || 0;
  const excusedAttendees = activeMeeting?.attendees.filter((a) => a.attended === false && a.isExcused).length || 0;
  const absentAttendees = activeMeeting?.attendees.filter((a) => a.attended === false && !a.isExcused).length || 0;
  const pendingAttendees = activeMeeting?.attendees.filter((a) => a.attended === null).length || 0;
  const attendanceRate = totalAttendees > 0 ? Math.round((presentAttendees / totalAttendees) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-900">جلسات هماهنگی و حضور و غیاب مدیران و مربیان</h1>
            {isSocialDeputy && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                حالت نظارتی
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            ثبت نشست‌های هماهنگی مدیران، جلسات مشترک با مربیان، ثبت مصوبات و صدور اعلان خودکار به مدعوین.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(isBranchLead || isUnitManager) && (
            <button
              onClick={handleOpenAddModal}
              className="flex items-center gap-2 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              {isBranchLead ? 'ثبت جلسه مدیران / مربیان' : 'ثبت جلسه مربیان واحد'}
            </button>
          )}

          <ExportMenu onExcel={handleExportMeetingCsv} onPdf={() => handleExportMeetingCsv('pdf')} />
        </div>
      </div>

      {/* دو ستون: فهرست جلسات (راست) و جزئیات جلسه انتخاب‌شده (چپ) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* فهرست جلسات */}
        <Panel
          title={`جلسات ثبت‌شده (${accessibleMeetings.length.toLocaleString('fa-IR')})`}
          extra={<CalendarCheck className="w-5 h-5 text-teal-600" />}
          className="lg:col-span-1 lg:sticky lg:top-0"
          bodyClassName="p-3 space-y-2.5 max-h-[70vh] overflow-y-auto"
        >
          {accessibleMeetings.length === 0 && <p className="py-8 text-center text-xs text-slate-400">جلسه‌ای ثبت نشده است.</p>}
          {accessibleMeetings.map((m) => {
            const isActive = activeMeeting?.id === m.id;
            const tone = m.targetAudience === 'managers_and_coaches' ? 'teal' : m.targetAudience === 'coaches_only' ? 'green' : 'amber';
            const label =
              m.targetAudience === 'managers_and_coaches' ? 'مدیران و مربیان' : m.targetAudience === 'coaches_only' ? 'جلسه مربیان واحد' : 'ویژه مدیران واحدها';
            return (
              <button
                key={m.id}
                onClick={() => setActiveMeetingId(m.id)}
                onPointerDown={pressFeedback}
                className={`tap w-full text-right rounded-2xl border p-3.5 transition-all ${
                  isActive ? 'border-teal-500 ring-2 ring-teal-500/15 bg-teal-50/40 shadow-sm' : 'border-slate-200 bg-white hover:border-teal-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Tag tone={tone as any}>{label}</Tag>
                  <span className="text-xs text-slate-400 tabular-nums">{m.date}</span>
                </div>
                <h3 className="text-sm font-extrabold text-slate-900 mt-2 line-clamp-1">{m.title}</h3>
                <p className="text-xs text-slate-500 mt-1 line-clamp-1">برگزارکننده: {m.organizerName}</p>
                <div className="flex items-center justify-between mt-2 text-xs">
                  <span className={m.status === 'conducted' ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'}>
                    {m.status === 'conducted' ? 'برگزار شده' : 'در نوبت برگزاری'}
                  </span>
                  <span className="text-teal-700 font-bold inline-flex items-center gap-0.5">
                    نمایش کامل
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </Panel>

        {/* جزئیات جلسه */}
        <div className="lg:col-span-2 space-y-5">
          {activeMeeting ? (
            <>
              <Panel bodyClassName="p-4 md:p-5 space-y-4">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                      <Users className="w-6 h-6" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base md:text-lg font-extrabold text-teal-950">{activeMeeting.title}</h2>
                        <Tag
                          tone={
                            activeMeeting.targetAudience === 'managers_and_coaches'
                              ? 'teal'
                              : activeMeeting.targetAudience === 'coaches_only'
                              ? 'green'
                              : 'amber'
                          }
                        >
                          {activeMeeting.targetAudience === 'managers_and_coaches'
                            ? 'جلسه مشترک مدیران و مربیان'
                            : activeMeeting.targetAudience === 'coaches_only'
                            ? 'جلسه داخلی مربیان واحد'
                            : 'جلسه اختصاصی مدیران واحدها'}
                        </Tag>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        برگزارکننده: <strong className="text-slate-800">{activeMeeting.organizerName}</strong>
                      </p>
                    </div>
                  </div>
                  {activeMeeting.status !== 'conducted' ? (
                    <div className="card-soft rounded-2xl border bg-amber-50/60 px-4 py-3 text-center shrink-0">
                      <p className="text-xs text-slate-500">درصد حضور جلسه</p>
                      <p className="text-sm font-extrabold text-amber-800 mt-1">هنوز برگزار نشده</p>
                    </div>
                  ) : (
                  <RingGauge
                    percent={attendanceRate}
                    label="درصد حضور جلسه"
                    caption={
                      <span className={`inline-flex items-center gap-1 text-sm font-extrabold ${attendanceRate >= 80 ? 'text-emerald-700' : attendanceRate >= 50 ? 'text-amber-700' : 'text-rose-700'}`}>
                        <CheckCircle2 className="w-4 h-4" />
                        {attendanceRate >= 80 ? 'عالی' : attendanceRate >= 50 ? 'متوسط' : 'کم'}
                      </span>
                    }
                  />
                  )}
                </div>

                <InfoStrip
                  items={[
                    { icon: Clock, label: 'ساعت', value: activeMeeting.time },
                    { icon: CalendarCheck, label: 'تاریخ', value: activeMeeting.date },
                    { icon: MapPin, label: 'مکان', value: activeMeeting.location },
                  ]}
                />

                <NoteBox tone="amber" icon={ClipboardList} title="دستور جلسه و محورهای هماهنگی">
                  {activeMeeting.agenda}
                </NoteBox>

                {activeMeeting.summaryMinutes && (
                  <NoteBox tone="green" icon={CheckCircle2} title="مصوبات و توصیه‌های جلسه">
                    {activeMeeting.summaryMinutes}
                  </NoteBox>
                )}
              </Panel>

              {/* Attendance Sheet Table */}
              <div className="card-soft bg-white rounded-2xl border overflow-hidden">
                <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-extrabold text-teal-950">
                    لیست مدعوین و وضعیت حضور و غیاب ({activeMeeting.attendees.length} نفر)
                  </h3>

                  <div className="flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1 text-emerald-700 font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {presentAttendees} حاضر
                    </span>
                    <span className="flex items-center gap-1 text-amber-700 font-bold">
                      <AlertCircle className="w-3.5 h-3.5" />
                      {excusedAttendees} مرخصی
                    </span>
                    <span className="flex items-center gap-1 text-rose-700 font-bold">
                      <XCircle className="w-3.5 h-3.5" />
                      {absentAttendees} غایب
                    </span>
                    {pendingAttendees > 0 && (
                      <span className="text-slate-400 font-medium">
                        ({pendingAttendees} نامشخص)
                      </span>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-bold border-y border-slate-200">
                      <tr>
                        <th className="py-3 px-4">ردیف</th>
                        <th className="py-3 px-4">نام مسئول / مدعو</th>
                        <th className="py-3 px-4">سمت</th>
                        <th className="py-3 px-4">واحد مربوطه</th>
                        <th className="py-3 px-4">وضعیت حضور</th>
                        <th className="py-3 px-4">یادداشت / گزارش</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeMeeting.attendees.map((attendee, index) => {
                        return (
                          <tr key={attendee.userId} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4 text-slate-400 font-mono">{index + 1}</td>
                            <td className="py-3 px-4 font-bold text-slate-900">{attendee.userName}</td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                  attendee.role === 'unit_manager'
                                    ? 'bg-teal-100 text-teal-800'
                                    : 'bg-indigo-100 text-indigo-800'
                                }`}
                              >
                                {attendee.role === 'unit_manager' ? 'مدیر واحد' : 'مربی'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-slate-600 font-medium">{attendee.unitName || '-'}</td>

                            <td className="py-3 px-4">
                              {/* Roll call buttons if authorized */}
                              {(isBranchLead || isUnitManager) ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() =>
                                      updateMeetingAttendance(activeMeeting.id, attendee.userId, true, false)
                                    }
                                    title="ثبت حضور"
                                    className={`p-1.5 rounded-lg transition-colors ${
                                      attendee.attended === true
                                        ? 'bg-emerald-600 text-white shadow-xs'
                                        : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
                                    }`}
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    onClick={() =>
                                      updateMeetingAttendance(activeMeeting.id, attendee.userId, false, true, 'مرخصی موجه')
                                    }
                                    title="ثبت مرخصی موجه"
                                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                                      attendee.attended === false && attendee.isExcused
                                        ? 'bg-amber-600 text-white shadow-xs'
                                        : 'bg-slate-100 text-slate-600 hover:bg-amber-50 hover:text-amber-700'
                                    }`}
                                  >
                                    مرخصی
                                  </button>

                                  <button
                                    onClick={() =>
                                      updateMeetingAttendance(activeMeeting.id, attendee.userId, false, false, 'غیبت غیرموجه')
                                    }
                                    title="ثبت غیبت"
                                    className={`p-1.5 rounded-lg transition-colors ${
                                      attendee.attended === false && !attendee.isExcused
                                        ? 'bg-rose-600 text-white shadow-xs'
                                        : 'bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-700'
                                    }`}
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <div>
                                  {attendee.attended === true && (
                                    <span className="text-emerald-700 font-bold">حاضر</span>
                                  )}
                                  {attendee.attended === false && attendee.isExcused && (
                                    <span className="text-amber-700 font-bold">مرخصی</span>
                                  )}
                                  {attendee.attended === false && !attendee.isExcused && (
                                    <span className="text-rose-700 font-bold">غایب</span>
                                  )}
                                  {attendee.attended === null && (
                                    <span className="text-slate-400">نامشخص</span>
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-4 text-slate-500 text-[11px]">
                              {attendee.notes || '-'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {activeMeeting.status === 'conducted' &&
                activeMeeting.organizerRole === 'branch_lead' &&
                (isBranchLead || isSocialDeputy) && (
                  <div className="bg-white rounded-2xl border border-slate-200 p-5">
                    <SurveyResults
                      targetType="meeting"
                      targetId={activeMeeting.id}
                      title={activeMeeting.title}
                      date={activeMeeting.date}
                      eligibleCount={activeMeeting.attendees.filter((a) => a.attended !== false).length}
                    />
                  </div>
                )}
            </>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500">
              جلسه‌ای جهت نمایش انتخاب نشده است.
            </div>
          )}
        </div>
      </div>

      {/* Modal: Create Meeting */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                {isBranchLead ? 'ثبت و هماهنگی جلسه کادر / مدیران' : 'ثبت جلسه هماهنگی مربیان واحد'}
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateMeeting} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">عنوان جلسه:</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full py-2 px-3 rounded-lg border border-slate-300 focus:border-teal-700 focus:outline-hidden"
                />
              </div>

              {/* Target Audience selection for Branch Lead */}
              {isBranchLead && (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">گروه هدف و مدعوین جلسه:</label>
                  <div className="grid grid-cols-2 gap-3 mt-1">
                    <label className={`p-3 rounded-xl border flex items-center gap-2 cursor-pointer transition-colors ${
                      newTargetAudience === 'managers_only' ? 'bg-teal-50 border-teal-700 text-teal-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}>
                      <input
                        type="radio"
                        name="audience"
                        value="managers_only"
                        checked={newTargetAudience === 'managers_only'}
                        onChange={() => setNewTargetAudience('managers_only')}
                        className="text-teal-700"
                      />
                      <span>جلسه ویژه مدیران واحدها</span>
                    </label>

                    <label className={`p-3 rounded-xl border flex items-center gap-2 cursor-pointer transition-colors ${
                      newTargetAudience === 'managers_and_coaches' ? 'bg-teal-50 border-teal-700 text-teal-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}>
                      <input
                        type="radio"
                        name="audience"
                        value="managers_and_coaches"
                        checked={newTargetAudience === 'managers_and_coaches'}
                        onChange={() => setNewTargetAudience('managers_and_coaches')}
                        className="text-teal-700"
                      />
                      <span>جلسه مشترک مدیران و مربیان</span>
                    </label>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">تاریخ برگزاری:</label>
                  <JalaliDateInput value={newDate} onChange={setNewDate} />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">ساعت و مدت:</label>
                  <input
                    type="text"
                    required
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="w-full py-2 px-3 rounded-lg border border-slate-300 focus:border-teal-700 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">محل برگزاری جلسه:</label>
                <input
                  type="text"
                  required
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  className="w-full py-2 px-3 rounded-lg border border-slate-300 focus:border-teal-700 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">دستور جلسه و محورهای مذاکره:</label>
                <textarea
                  rows={3}
                  required
                  value={newAgenda}
                  onChange={(e) => setNewAgenda(e.target.value)}
                  placeholder="موضوعات مورد بررسی، مصوبات قبلی و انتظارات از مدعوین..."
                  className="w-full py-2 px-3 rounded-lg border border-slate-300 focus:border-teal-700 focus:outline-hidden"
                />
              </div>

              <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-[11px] text-teal-900 leading-relaxed">
                🔔 با ثبت این جلسه، اعلان رسمی همراه با تاریخ، زمان و دستور جلسه به طور خودکار به کارتابل مدعوین ارسال خواهد شد.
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
                  ثبت نهایی و ارسال اعلان
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
