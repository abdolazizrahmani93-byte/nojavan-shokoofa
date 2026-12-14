/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SelectWithOther } from '../components/common/SelectWithOther';
import React, { useState } from 'react';
import { exportCsvTextAsExcel } from '../utils/exportUtils';
import { PageIcon } from '../components/common/PageKit';
import { ExportMenu } from '../components/common/ExportMenu';
import { GroupGrid, DrillBack, ExpandableCard, DetailRow, EmptyBox, DrillGroup } from '../components/common/DrillDown';
import { useAppStore } from '../store';
import { printCsvReport } from '../utils/pdfReport';
import { ClassRoom, ClassCategory } from '../types';
import {
  BookOpen,
  School,
  Plus,
  Users,
  Search,
  Calendar,
  Building2,
  Clock,
  CheckCircle2,
  X,
  UserPlus,
  GraduationCap,
  FileSpreadsheet,
  Printer,
  Download,
} from 'lucide-react';

export const ClassesView: React.FC = () => {
  const {
    classes,
    students,
    coaches,
    orgNodes,
    selectedAcademicYearId,
    addClass,
    updateClass,
    enrollStudentInClasses,
    currentUser,
    setActiveTab,
    setActiveSubView,
    optionLists,
  } = useAppStore();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedUnit, setSelectedUnit] = useState<string>('all');
  const [classDrill, setClassDrill] = useState<string | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [viewingRosterClass, setViewingRosterClass] = useState<ClassRoom | null>(null);

  // Form states for Add Class
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [category, setCategory] = useState<ClassCategory>('robotics');
  const [unitId, setUnitId] = useState(orgNodes.find((n) => n.type === 'unit')?.id || '');
  const [targetGrade, setTargetGrade] = useState(optionLists.classGrades[0]?.label || '');
  const [capacity, setCapacity] = useState<number>(20);
  const [selectedCoachIds, setSelectedCoachIds] = useState<string[]>([]);
  const [scheduleDay, setScheduleDay] = useState('دوشنبه');
  const [scheduleTime, setScheduleTime] = useState('۱۶:۰۰ الی ۱۷:۳۰');
  const [scheduleLocation, setScheduleLocation] = useState('آزمایشگاه فناوری');
  const [description, setDescription] = useState('');

  // ثبت کلاس جدید فقط و فقط برای مدیر واحد (یا ادمین) امکان‌پذیر است
  // تعریف و ویرایش کلاس فقط وظیفه‌ی مدیر واحد است
  const canCreate = currentUser.role === 'unit_manager';
  const canManage = canCreate;
  const isSupervisor = currentUser.role === 'branch_lead' || currentUser.role === 'social_deputy';
  const unitsList = orgNodes.filter((n) => n.type === 'unit' && n.active);

  // Filter classes based on role scope
  // عنوان نوع کلاس‌ها از فهرست قابل ویرایش مدیر سامانه
  const categoryLabels: Record<string, string> = Object.fromEntries(
    optionLists.classCategories.map((o) => [o.value, o.label])
  );

  // فهرست مرحله‌ای: ناظران ← واحدها؛ مدیر واحد ← موضوع کلاس؛ مربی و دانش‌آموز ← مستقیم
  const classGroupMode: 'unit' | 'category' | 'none' = ['system_admin', 'branch_lead', 'social_deputy'].includes(currentUser.role)
    ? 'unit'
    : currentUser.role === 'unit_manager'
    ? 'category'
    : 'none';
  const myUnitClasses = classes.filter((c) => c.unitId === currentUser.unitId);
  const classGroups: DrillGroup[] =
    classGroupMode === 'unit'
      ? unitsList.map((u) => ({ id: u.id, title: u.title, count: classes.filter((c) => c.unitId === u.id).length }))
      : classGroupMode === 'category'
      ? Object.entries(categoryLabels)
          .map(([id, title]) => ({ id, title, count: myUnitClasses.filter((c) => c.category === id).length, icon: School }))
          .filter((g) => g.count > 0)
      : [];
  const showClassGroups = classGroupMode !== 'none' && !classDrill && !search.trim();

  const filteredClasses = classes.filter((cls) => {
    // If coach, only see assigned classes
    if (currentUser.role === 'coach' && currentUser.coachId && !cls.coachIds.includes(currentUser.coachId)) {
      return false;
    }
    // If unit manager, only see unit classes
    if (currentUser.role === 'unit_manager' && currentUser.unitId && cls.unitId !== currentUser.unitId) {
      return false;
    }
    // If student, only see enrolled classes
    if (currentUser.role === 'student' && currentUser.studentId && !cls.enrolledStudentIds.includes(currentUser.studentId)) {
      return false;
    }

    if (selectedCategory !== 'all' && cls.category !== selectedCategory) return false;
    if (selectedUnit !== 'all' && cls.unitId !== selectedUnit) return false;
    if (!search.trim() && classDrill) {
      if (classGroupMode === 'unit' && cls.unitId !== classDrill) return false;
      if (classGroupMode === 'category' && cls.category !== classDrill) return false;
    }

    // فیلتر کلاس‌های فعال و غیرفعال
    if (selectedStatus === 'active' && cls.status !== 'active') return false;
    if (selectedStatus === 'inactive' && cls.status === 'active') return false;

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        cls.title.toLowerCase().includes(q) ||
        cls.code.toLowerCase().includes(q) ||
        cls.unitName.toLowerCase().includes(q) ||
        cls.coachNames.some((c) => c.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const handleExportClassesCsv = (mode: 'csv' | 'pdf' = 'csv') => {
    let csv = 'گزارش نظارتی کلاس‌های آموزشی شبکه نوجوان شکوفا\n\n';
    csv += 'کد کلاس,عنوان کلاس,واحد تابعه,وضعیت,مربیان,تعداد دانش‌آموزان ثبت‌نامی,ظرفیت,روز و زمان جلسه,محل برگزاری\n';
    filteredClasses.forEach((cls) => {
      const statusText = cls.status === 'active' ? 'فعال' : 'غیرفعال / پایان‌یافته';
      const coachesText = cls.coachNames.join(' - ');
      const scheduleText = cls.schedule[0] ? `${cls.schedule[0].day} (${cls.schedule[0].time})` : '-';
      const locationText = cls.schedule[0] ? cls.schedule[0].location : '-';
      csv += `"${cls.code}","${cls.title}","${cls.unitName}","${statusText}","${coachesText}","${cls.enrolledStudentIds.length}","${cls.capacity}","${scheduleText}","${locationText}"\n`;
    });

    if (mode === 'pdf') {
      printCsvReport('گزارش نظارتی کلاس‌های آموزشی', csv, { author: currentUser.fullName });
      return;
    }
    exportCsvTextAsExcel('classes_report', 'گزارش کلاس‌های آموزشی', csv);
  };


  // مربیان فعالِ واحد خودِ مدیر
  const unitCoaches = coaches.filter((c) => c.status === 'active' && c.unitIds.includes(currentUser.unitId || ''));

  const handleOpenAdd = () => {
    setTitle('');
    setCode(`CLS-${Math.floor(100 + Math.random() * 900)}`);
    setCategory('robotics');
    setUnitId(currentUser.unitId || unitsList[0]?.id || '');
    setTargetGrade(optionLists.classGrades[0]?.label || '');
    setCapacity(20);
    setSelectedCoachIds([]);
    setScheduleDay('دوشنبه');
    setScheduleTime('۱۶:۰۰ الی ۱۷:۳۰');
    setScheduleLocation('آزمایشگاه نوآوری');
    setDescription('');
    setIsAddModalOpen(true);
  };

  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !canCreate) return;

    // مدیر واحد فقط برای واحد خودش کلاس تعریف می‌کند
    const unitId = currentUser.unitId || '';
    const targetUnit = orgNodes.find((n) => n.id === unitId);
    const assignedCoaches = coaches.filter((c) => selectedCoachIds.includes(c.id));

    addClass({
      code,
      title,
      category,
      unitId,
      unitName: targetUnit ? targetUnit.title : '',
      academicYearId: selectedAcademicYearId,
      targetGrade,
      capacity: Number(capacity),
      coachIds: selectedCoachIds,
      coachNames: assignedCoaches.map((c) => c.fullName),
      schedule: [{ day: scheduleDay, time: scheduleTime, location: scheduleLocation }],
      status: 'active',
      description,
    });

    setIsAddModalOpen(false);
  };

  const handleToggleStudentInRoster = (studentId: string, currentEnrolled: boolean) => {
    if (!viewingRosterClass) return;
    const student = students.find((s) => s.id === studentId);
    if (!student) return;

    const updatedClasses = currentEnrolled
      ? student.enrolledClassIds.filter((id) => id !== viewingRosterClass.id)
      : [...student.enrolledClassIds, viewingRosterClass.id];

    enrollStudentInClasses(studentId, updatedClasses);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-900">
              {currentUser.role === 'coach'
                ? 'کلاس‌ها و دانش‌آموزان من'
                : currentUser.role === 'student' || currentUser.role === 'parent'
                ? 'کلاس‌ها و برنامه'
                : 'مدیریت کلاس‌ها'}
            </h1>
            <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md tabular-nums">
              {filteredClasses.length} کلاس
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {currentUser.role === 'coach'
              ? 'کلاس‌هایی که شما مربی آن‌ها هستید و فهرست دانش‌آموزان هر کلاس.'
              : 'برنامه‌ریزی جلسات، ظرفیت‌سنجی، انتساب مربی و مدیریت اعضای کلاس.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canCreate && (
            <button
              onClick={handleOpenAdd}
              className="flex items-center gap-2 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              تعریف کلاس جدید
            </button>
          )}

          {isSupervisor && (
            <>
              <ExportMenu onExcel={handleExportClassesCsv} onPdf={() => handleExportClassesCsv('pdf')} label="خروجی کلاس‌ها" />
            </>
          )}
        </div>
      </div>

      {/* Filter and Search */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جست‌وجوی کلاس با عنوان، کد، مربی یا واحد..."
              className="w-full text-xs pr-9 pl-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-teal-700 text-right"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* فیلتر وضعیت کلاس فعال یا غیرفعال */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value as any)}
            className="text-xs py-2 px-3 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium"
          >
            <option value="all">وضعیت: همه کلاس‌ها</option>
            <option value="active">فقط کلاس‌های فعال</option>
            <option value="inactive">کلاس‌های غیرفعال / پایان‌یافته</option>
          </select>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="text-xs py-2 px-3 rounded-lg border border-slate-200 bg-white text-slate-700"
          >
            <option value="all">تمام موضوعات</option>
            {Object.entries(categoryLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

        </div>
      </div>

      {/* مرحله ۱: واحدها یا موضوع‌ها — مرحله ۲: نام کلاس‌ها — مرحله ۳: مشخصات کامل */}
      {showClassGroups ? (
        <GroupGrid groups={classGroups} onSelect={setClassDrill} countLabel="کلاس" />
      ) : (
      <div>
        {classGroupMode !== 'none' && !search.trim() && (
          <DrillBack
            title={classGroups.find((g) => g.id === classDrill)?.title || 'کلاس‌ها'}
            backLabel={classGroupMode === 'unit' ? 'همه واحدها' : 'همه موضوع‌ها'}
            onBack={() => setClassDrill(null)}
            count={filteredClasses.length}
            countLabel="کلاس"
          />
        )}
        {filteredClasses.length === 0 && <EmptyBox text="کلاسی پیدا نشد." />}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
        {filteredClasses.map((cls) => {
          const enrolledCount = cls.enrolledStudentIds.length;
          const fillPercent = Math.min(100, Math.round((enrolledCount / cls.capacity) * 100));

          return (
            <ExpandableCard
              key={cls.id}
              avatar={
                <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-50 to-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                  <School className="w-5 h-5" />
                </span>
              }
              title={cls.title}
              subtitle={`${categoryLabels[cls.category] || cls.category} · ${enrolledCount} از ${cls.capacity} نفر`}
              badge={
                cls.status !== 'active' ? (
                  <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-bold shrink-0">غیرفعال</span>
                ) : null
              }
            >
              <DetailRow label="کد کلاس"><span className="font-mono">{cls.code}</span></DetailRow>
              <DetailRow label="واحد">{cls.unitName}</DetailRow>
              <DetailRow label="مربی">{cls.coachNames.join('، ') || '—'}</DetailRow>
              <DetailRow label="پایه">{cls.targetGrade}</DetailRow>
              <DetailRow label="زمان‌بندی">
                {cls.schedule.length ? cls.schedule.map((x) => `${x.day} ${x.time}`).join('، ') : 'اعلام خواهد شد'}
              </DetailRow>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-slate-500">ظرفیت تکمیل‌شده</span>
                  <span className="font-bold tabular-nums">{fillPercent}%</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${fillPercent >= 100 ? 'bg-amber-500' : 'bg-teal-600'}`} style={{ width: `${fillPercent}%` }} />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  onClick={() => setViewingRosterClass(cls)}
                  className="tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-800 font-bold hover:bg-teal-100"
                >
                  <Users className="w-3.5 h-3.5" />
                  لیست متربیان ({enrolledCount})
                </button>
                <button
                  onClick={() => setActiveTab('attendance')}
                  className="tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-bold hover:bg-slate-200"
                >
                  حضور و غیاب
                </button>
              </div>
            </ExpandableCard>
          );
        })}
      </div>
      </div>
      )}

      {/* Roster Modal */}
      {viewingRosterClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right flex flex-col max-h-[85vh]">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  فهرست دانش‌آموزان کلاس: {viewingRosterClass.title}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  کد کلاس: {viewingRosterClass.code} · واحد: {viewingRosterClass.unitName}
                </p>
              </div>
              <button
                onClick={() => setViewingRosterClass(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-3">
              <span className="text-xs font-bold text-slate-700 block">
                تغییر وضعیت عضویت دانش‌آموزان واحد در این کلاس:
              </span>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {students
                  .filter((s) => s.unitId === viewingRosterClass.unitId)
                  .map((std) => {
                    const isEnrolled = std.enrolledClassIds.includes(viewingRosterClass.id);
                    return (
                      <div
                        key={std.id}
                        className="p-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center gap-2.5">
                          <GraduationCap className="w-4 h-4 text-teal-800 shrink-0" />
                          <div>
                            <p className="text-xs font-bold text-slate-900">{std.fullName}</p>
                            <p className="text-[11px] text-slate-500">کد: {std.studentCode} · کدملی: {std.nationalId}</p>
                          </div>
                        </div>

                        {canManage && (
                          <button
                            onClick={() => handleToggleStudentInRoster(std.id, isEnrolled)}
                            className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                              isEnrolled
                                ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                                : 'bg-teal-50 text-teal-800 hover:bg-teal-100 border border-teal-200'
                            }`}
                          >
                            {isEnrolled ? 'حذف از این کلاس' : 'افزودن به کلاس'}
                          </button>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 text-left">
              <button
                onClick={() => setViewingRosterClass(null)}
                className="px-4 py-2 text-xs bg-teal-800 text-white rounded-lg font-bold hover:bg-teal-700"
              >
                بستن فهرست
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Class Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">تعریف کلاس / دوره آموزشی جدید</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateClass} className="p-6 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">عنوان کلاس / کارگاه *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: کارگاه طراحی مدار و اینترنت اشیا"
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">کد کلاس</label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">موضوع / دسته</label>
                  <SelectWithOther
                    value={category as string}
                    onChange={(v) => setCategory(v as ClassCategory)}
                    options={Object.entries(categoryLabels).map(([value, label]) => ({ value, label }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">واحد برگزارکننده</label>
                  <div className="w-full text-xs p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 font-semibold">
                    {orgNodes.find((n) => n.id === currentUser.unitId)?.title || currentUser.unitName || '—'}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ظرفیت کلاس (نفر)</label>
                  <input
                    type="number"
                    min={5}
                    max={100}
                    value={capacity}
                    onChange={(e) => setCapacity(Number(e.target.value))}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">مربی / مربیان مسئول</label>
                <div className="grid grid-cols-2 gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200 max-h-28 overflow-y-auto">
                  {unitCoaches.length === 0 && (
                    <p className="col-span-2 text-[11px] text-amber-700 p-1">
                      هنوز مربی‌ای برای واحد شما ثبت نشده است. ابتدا از «امور مربیان» مربی ثبت کنید.
                    </p>
                  )}
                  {unitCoaches.map((c) => {
                    const isSelected = selectedCoachIds.includes(c.id);
                    return (
                      <label key={c.id} className="flex items-center gap-2 text-xs cursor-pointer p-1">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedCoachIds([...selectedCoachIds, c.id]);
                            } else {
                              setSelectedCoachIds(selectedCoachIds.filter((id) => id !== c.id));
                            }
                          }}
                          className="rounded text-teal-700"
                        />
                        <span>{c.fullName}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">روز جلسه</label>
                  <input
                    type="text"
                    value={scheduleDay}
                    onChange={(e) => setScheduleDay(e.target.value)}
                    placeholder="دوشنبه"
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ساعت برگزاری</label>
                  <input
                    type="text"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    placeholder="۱۶:۰۰ الی ۱۷:۳۰"
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">محل / سالن</label>
                  <input
                    type="text"
                    value={scheduleLocation}
                    onChange={(e) => setScheduleLocation(e.target.value)}
                    placeholder="آزمایشگاه"
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">توضیحات و اهداف آموزشی</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="سرفصل‌ها و رویکرد تربیتی کلاس..."
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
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
                  ثبت کلاس
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
