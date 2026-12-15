/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { todayJalali } from '../utils/jalaliCalendar';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import React, { useState } from 'react';
import { exportCsvTextAsExcel } from '../utils/exportUtils';
import { PageIcon } from '../components/common/PageKit';
import { ExportMenu } from '../components/common/ExportMenu';
import { useAppStore } from '../store';
import { printReport } from '../utils/pdfReport';
import { Student } from '../types';
import { Pagination } from '../components/common/Pagination';
import { SelectWithOther } from '../components/common/SelectWithOther';
import { DEFAULT_CITY, DEFAULT_PROVINCE } from '../data/defaultOptionLists';
import { nationalIdProblem, isValidIranMobile, normalizeNationalId } from '../utils/validators';
import {
  GraduationCap,
  Plus,
  Search,
  Filter,
  ArrowUpDown,
  BookOpen,
  Users,
  Building2,
  Phone,
  UserCheck,
  AlertTriangle,
  MoveRight,
  Eye,
  Edit2,
  X,
  Check,
  FileSpreadsheet,
  Printer,
  Download,
  BarChart3,
  KeyRound,
} from 'lucide-react';
import { StudentProfileView } from './StudentProfileView';
import { StudentAccountsModal } from '../components/common/StudentAccountsModal';
import { StudentWithdrawModal } from '../components/students/StudentWithdrawModal';
import { AddressPicker } from '../components/common/AddressPicker';
import { GroupGrid, DrillBack, ExpandableCard, DetailRow, InitialAvatar, EmptyBox, SearchBox, DrillGroup } from '../components/common/DrillDown';

export const StudentsView: React.FC = () => {
  const {
    students,
    classes,
    orgNodes,
    parents,
    selectedAcademicYearId,
    addStudent,
    registerStudentWithFather,
    updateStudent,
    enrollStudentInClasses,
    transferStudentUnit,
    currentUser,
    activeSubView,
    setActiveSubView,
    optionLists,
  } = useAppStore();

  const [accountsFor, setAccountsFor] = useState<Student | null>(null);
  const [search, setSearch] = useState('');
  const [selectedUnit, setSelectedUnit] = useState<string>('all');
  const [selectedGender, setSelectedGender] = useState<string>('all');
  const [drill, setDrill] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [studentPage, setStudentPage] = useState(1);
  const [createError, setCreateError] = useState('');
  const [selectedStudentForEnrollment, setSelectedStudentForEnrollment] = useState<Student | null>(null);
  const [selectedStudentForTransfer, setSelectedStudentForTransfer] = useState<Student | null>(null);
  const [withdrawFor, setWithdrawFor] = useState<Student | null>(null);

  // Form states for Add Student
  const [fullName, setFullName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [birthDate, setBirthDate] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [addrCity, setAddrCity] = useState(DEFAULT_CITY);
  const [addrProvince, setAddrProvince] = useState(DEFAULT_PROVINCE);
  const [addrLocality, setAddrLocality] = useState('');
  const [unitId, setUnitId] = useState(orgNodes.find((n) => n.type === 'unit')?.id || '');
  const [fatherName, setFatherName] = useState('');
  const [fatherNationalId, setFatherNationalId] = useState('');
  const [fatherPhone, setFatherPhone] = useState('');
  const [createdParentInfo, setCreatedParentInfo] = useState<{ studentName: string; username: string; password?: string; linked: boolean; error?: string } | null>(null);
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');

  // Target Unit for transfer
  const [transferTargetUnitId, setTransferTargetUnitId] = useState('');

  // If subView is viewing a specific student profile
  if (activeSubView?.type === 'view_profile' && activeSubView.id) {
    const student = students.find((s) => s.id === activeSubView.id);
    if (student) {
      return (
        <StudentProfileView
          student={student}
          onBack={() => setActiveSubView(null)}
        />
      );
    }
  }

  const unitsList = orgNodes.filter((n) => n.type === 'unit' && n.active);

  // برای مربیان این ویژگی حذف و دسترسی ندارد
  if (currentUser.role === 'coach') {
    return (
      <div className="bg-amber-50 border border-amber-200 text-amber-800 p-8 rounded-2xl text-center max-w-lg mx-auto mt-12 shadow-sm">
        <h3 className="text-base font-bold mb-2">عدم دسترسی به پرونده جامع دانش‌آموزان</h3>
        <p className="text-xs leading-relaxed text-amber-700">
          مشاهده پرونده جامع دانش‌آموزان ویژه کارتابل مدیران واحدهای آموزشی و مسئولین راهبری می‌باشد.
        </p>
      </div>
    );
  }

  // برای مسئول شاخه دانش‌آموزی و معاونت اجتماعی: نمای کلان آماری به تفکیک واحد و جنسیت همراه با خروجی اکسل و PDF
  if (currentUser.role === 'branch_lead' || currentUser.role === 'social_deputy') {
    const totalNetworkStudents = students.length;
    const totalBoys = students.filter((s) => s.gender === 'male').length;
    const totalGirls = students.filter((s) => s.gender === 'female').length;
    const overallBoysPercent = totalNetworkStudents > 0 ? Math.round((totalBoys / totalNetworkStudents) * 100) : 0;
    const overallGirlsPercent = totalNetworkStudents > 0 ? 100 - overallBoysPercent : 0;

    const displayedUnits = selectedUnit === 'all'
      ? unitsList
      : unitsList.filter((u) => u.id === selectedUnit);

    const exportCsvHelper = (filename: string, content: string) => {
      exportCsvTextAsExcel(`${filename}`, filename, content);
    };

    const handleExportAllUnitsCsv = () => {
      let csv = 'گزارش کلان جمعیت دانش‌آموزی شبکه نوجوان شکوفا\n\n';
      csv += 'نام واحد تابعه,مدیر مسئول,استان/شهرستان,تعداد کل دانش‌آموزان,تعداد پسران,درصد پسران,تعداد دختران,درصد دختران\n';
      unitsList.forEach((u) => {
        const uStudents = students.filter((s) => s.unitId === u.id);
        const boys = uStudents.filter((s) => s.gender === 'male').length;
        const girls = uStudents.filter((s) => s.gender === 'female').length;
        const bp = uStudents.length > 0 ? Math.round((boys / uStudents.length) * 100) : 0;
        const gp = uStudents.length > 0 ? 100 - bp : 0;
        csv += `"${u.title}","${u.managerName || 'ثبت نشده'}","${u.city || u.province || '-'}","${uStudents.length}","${boys}","${bp}%","${girls}","${gp}%"\n`;
      });
      csv += `\n"مجموع کل شبکه","-","-","${totalNetworkStudents}","${totalBoys}","${overallBoysPercent}%","${totalGirls}","${overallGirlsPercent}%"\n`;
      exportCsvHelper('all_units_students_statistics', csv);
    };

    const handlePdfAllUnits = () => {
      printReport({
        title: 'گزارش کلان جمعیت دانش‌آموزی',
        author: currentUser.fullName,
        cards: [
          { label: 'کل دانش‌آموزان', value: totalNetworkStudents },
          { label: `پسران (${overallBoysPercent.toLocaleString('fa-IR')}٪)`, value: totalBoys },
          { label: `دختران (${overallGirlsPercent.toLocaleString('fa-IR')}٪)`, value: totalGirls },
          { label: 'تعداد واحدها', value: unitsList.length },
        ],
        sections: [
          {
            columns: ['واحد', 'مدیر مسئول', 'شهرستان', 'کل', 'پسران', 'درصد پسران', 'دختران', 'درصد دختران'],
            rows: unitsList.map((u) => {
              const us = students.filter((s) => s.unitId === u.id);
              const b = us.filter((s) => s.gender === 'male').length;
              const g = us.filter((s) => s.gender === 'female').length;
              const bp = us.length > 0 ? Math.round((b / us.length) * 100) : 0;
              return [u.title, u.managerName || 'ثبت نشده', u.city || u.province || '-', us.length, b, `${bp.toLocaleString('fa-IR')}٪`, g, `${(us.length > 0 ? 100 - bp : 0).toLocaleString('fa-IR')}٪`];
            }),
          },
        ],
        signatures: ['مسئول شاخه دانش‌آموزی', 'معاونت اجتماعی'],
      });
    };

    const handlePdfUnit = (unit: any) => {
      const us = students.filter((s) => s.unitId === unit.id);
      const b = us.filter((s) => s.gender === 'male').length;
      const g = us.filter((s) => s.gender === 'female').length;
      const bp = us.length > 0 ? Math.round((b / us.length) * 100) : 0;
      printReport({
        title: `شناسنامه آماری ${unit.title}`,
        subtitle: 'جمعیت دانش‌آموزی واحد',
        author: currentUser.fullName,
        cards: [
          { label: 'کل دانش‌آموزان', value: us.length },
          { label: `پسران (${bp.toLocaleString('fa-IR')}٪)`, value: b },
          { label: `دختران (${(us.length > 0 ? 100 - bp : 0).toLocaleString('fa-IR')}٪)`, value: g },
        ],
        sections: [
          {
            columns: ['مشخصه', 'مقدار'],
            rows: [
              ['مدیر مسئول', unit.managerName || 'ثبت نشده'],
              ['موقعیت', unit.city || unit.province || '-'],
              ['نشانی', unit.address || '-'],
              ['تلفن تماس', unit.contactPhone || '-'],
            ],
          },
        ],
        numbered: false,
        signatures: ['مدیر واحد', 'مسئول شاخه دانش‌آموزی'],
      });
    };

    const handleExportUnitCsv = (unit: any) => {
      const uStudents = students.filter((s) => s.unitId === unit.id);
      const boys = uStudents.filter((s) => s.gender === 'male').length;
      const girls = uStudents.filter((s) => s.gender === 'female').length;
      const bp = uStudents.length > 0 ? Math.round((boys / uStudents.length) * 100) : 0;
      const gp = uStudents.length > 0 ? 100 - bp : 0;

      let csv = `شناسنامه آماری جمعیت متربیان - ${unit.title}\n\n`;
      csv += `مدیر مسئول: ${unit.managerName || 'ثبت نشده'}\n`;
      csv += `موقعیت: ${unit.city || unit.province || '-'}\n`;
      csv += `کل دانش‌آموزان واحد: ${uStudents.length} نفر\n`;
      csv += `تعداد دانش‌آموزان پسر: ${boys} نفر (${bp}%)\n`;
      csv += `تعداد دانش‌آموزان دختر: ${girls} نفر (${gp}%)\n`;
      exportCsvHelper(`unit_statistics_${unit.id}`, csv);
    };

    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900">آمار و گزارش کلان جمعیت دانش‌آموزی</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800">
                گزارش مدیریتی شاخه دانش‌آموزی
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              تفکیک آماری جمعیت متربیان به تفکیک واحدهای آموزشی و نسبت جنسیتی پسران و دختران.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <ExportMenu onExcel={handleExportAllUnitsCsv} onPdf={handlePdfAllUnits} label="خروجی همه واحدها" />
          </div>
        </div>

        {/* Global Network KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <span className="text-xs text-slate-500 font-medium">کل جمعیت دانش‌آموزی شبکه</span>
            <p className="text-2xl font-black text-slate-900 mt-1">{totalNetworkStudents} نفر</p>
            <span className="text-[11px] text-teal-700 mt-1 block">در {unitsList.length} واحد آموزشی فعال</span>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 font-medium">دانش‌آموزان پسر</span>
              <span className="text-xs font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md">{overallBoysPercent}٪</span>
            </div>
            <p className="text-2xl font-black text-teal-800 mt-1">{totalBoys} نفر</p>
            <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2">
              <div className="bg-teal-700 h-1.5 rounded-full" style={{ width: `${overallBoysPercent}%` }} />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 font-medium">دانش‌آموزان دختر</span>
              <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md">{overallGirlsPercent}٪</span>
            </div>
            <p className="text-2xl font-black text-rose-800 mt-1">{totalGirls} نفر</p>
            <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2">
              <div className="bg-rose-600 h-1.5 rounded-full" style={{ width: `${overallGirlsPercent}%` }} />
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
            <span className="text-xs text-slate-500 font-medium">میانگین جمعیت در هر واحد</span>
            <p className="text-2xl font-black text-indigo-700 mt-1">
              {unitsList.length > 0 ? Math.round(totalNetworkStudents / unitsList.length) : 0} نفر
            </p>
            <span className="text-[11px] text-slate-400 mt-1 block">پوشش متوازن آموزشی</span>
          </div>
        </div>

        {/* مرحله ۱: کاشی واحدها؛ مرحله ۲: آمار همان واحد */}
        {selectedUnit === 'all' ? (
          <GroupGrid
            groups={unitsList.map((u) => ({
              id: u.id,
              title: u.title,
              subtitle: u.managerName ? `مدیر: ${u.managerName}` : undefined,
              count: students.filter((s) => s.unitId === u.id).length,
            }))}
            onSelect={setSelectedUnit}
            countLabel="دانش‌آموز"
          />
        ) : (
          <DrillBack
            title={unitsList.find((u) => u.id === selectedUnit)?.title || ''}
            onBack={() => setSelectedUnit('all')}
          />
        )}
        {/* Units Statistical Cards & Table */}
        <div className="space-y-4">
          {(selectedUnit === 'all' ? [] : displayedUnits).map((unit) => {
            const uStudents = students.filter((s) => s.unitId === unit.id);
            const boys = uStudents.filter((s) => s.gender === 'male');
            const girls = uStudents.filter((s) => s.gender === 'female');
            const boysP = uStudents.length > 0 ? Math.round((boys.length / uStudents.length) * 100) : 0;
            const girlsP = uStudents.length > 0 ? 100 - boysP : 0;

            return (
              <div
                key={unit.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 hover:shadow-md transition-shadow"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{unit.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        مسئول واحد: <strong className="text-slate-800">{unit.managerName || 'ثبت نشده'}</strong> · {unit.city || unit.province || 'هرمزگان'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <ExportMenu onExcel={() => handleExportUnitCsv(unit)} onPdf={() => handlePdfUnit(unit)} label="خروجی این واحد" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
                  {/* Total Count */}
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <span className="text-[11px] font-medium text-slate-500">کل جمعیت ثبت‌نامی واحد</span>
                    <p className="text-2xl font-black text-slate-900 mt-1">{uStudents.length} نفر</p>
                    <span className="text-[10px] text-slate-400 mt-1 block">پوشش کامل پرونده‌های تربیتی</span>
                  </div>

                  {/* Boys Count */}
                  <div className="bg-teal-50/60 p-4 rounded-xl border border-teal-100">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-teal-900">دانش‌آموزان پسر</span>
                      <span className="text-xs font-black text-teal-800">{boysP}٪</span>
                    </div>
                    <p className="text-2xl font-black text-teal-900 mt-1">{boys.length} نفر</p>
                    <div className="w-full bg-teal-200/60 rounded-full h-1.5 mt-2">
                      <div className="bg-teal-700 h-1.5 rounded-full" style={{ width: `${boysP}%` }} />
                    </div>
                  </div>

                  {/* Girls Count */}
                  <div className="bg-rose-50/60 p-4 rounded-xl border border-rose-100">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-rose-900">دانش‌آموزان دختر</span>
                      <span className="text-xs font-black text-rose-800">{girlsP}٪</span>
                    </div>
                    <p className="text-2xl font-black text-rose-900 mt-1">{girls.length} نفر</p>
                    <div className="w-full bg-rose-200/60 rounded-full h-1.5 mt-2">
                      <div className="bg-rose-600 h-1.5 rounded-full" style={{ width: `${girlsP}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // فهرست مرحله‌ای: مدیر سامانه ← واحدها؛ مدیر واحد ← کلاس‌ها؛ ولی و دانش‌آموز ← مستقیم
  const groupMode: 'unit' | 'class' | 'none' =
    currentUser.role === 'unit_manager' ? 'class' : currentUser.role === 'system_admin' ? 'unit' : 'none';
  const myUnitStudents = students.filter((s) => s.unitId === currentUser.unitId);
  const studentGroups: DrillGroup[] =
    groupMode === 'unit'
      ? unitsList.map((u) => ({
          id: u.id,
          title: u.title,
          subtitle: u.managerName ? `مدیر: ${u.managerName}` : undefined,
          count: students.filter((s) => s.unitId === u.id).length,
        }))
      : groupMode === 'class'
      ? [
          { id: '__all', title: 'همه دانش‌آموزان واحد', count: myUnitStudents.length, icon: Users },
          ...classes
            .filter((c) => c.unitId === currentUser.unitId)
            .map((c) => ({
              id: c.id,
              title: c.title,
              subtitle: c.targetGrade,
              count: myUnitStudents.filter((s) => s.enrolledClassIds.includes(c.id)).length,
              icon: BookOpen,
            })),
          { id: '__none', title: 'بدون کلاس', count: myUnitStudents.filter((s) => s.enrolledClassIds.length === 0).length, icon: AlertTriangle },
        ]
      : [];
  const showGroupStep = groupMode !== 'none' && !drill && !search.trim();

  // Filter students based on current user role boundary and UI filters
  const filteredStudents = students.filter((std) => {
    // If unit manager, restrict to their unit only!
    if (currentUser.role === 'unit_manager' && currentUser.unitId && std.unitId !== currentUser.unitId) {
      return false;
    }
    // If parent, restrict to their children
    if (currentUser.role === 'parent' && currentUser.parentId && std.parentId !== currentUser.parentId) {
      return false;
    }
    // If student, restrict to themselves
    if (currentUser.role === 'student' && currentUser.studentId && std.id !== currentUser.studentId) {
      return false;
    }

    // مرحله انتخاب‌شده (جست‌وجو همه را می‌گردد)
    if (!search.trim() && drill) {
      if (groupMode === 'unit' && std.unitId !== drill) return false;
      if (groupMode === 'class') {
        if (drill === '__none' && std.enrolledClassIds.length > 0) return false;
        if (drill !== '__all' && drill !== '__none' && !std.enrolledClassIds.includes(drill)) return false;
      }
    }
    if (selectedGender !== 'all' && std.gender !== selectedGender) return false;

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        std.fullName.toLowerCase().includes(q) ||
        std.studentCode.toLowerCase().includes(q) ||
        std.nationalId.includes(q) ||
        std.parentName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleOpenAdd = () => {
    setFullName('');
    setNationalId('');
    setCreateError('');
    // کد دانش‌آموزی: سال جاری + شماره بعدی (بدون تکرار)
    {
      const jy = todayJalali().jy;
      const toEn = (v: string) => v.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
      const nums = students
        .map((st) => toEn(st.studentCode || '').match(new RegExp(`^${jy}(\\d{4})$`)))
        .filter(Boolean)
        .map((m) => parseInt((m as RegExpMatchArray)[1], 10));
      const next = (nums.length ? Math.max(...nums) : 0) + 1;
      // فقط عدد: سال جاری + شماره چهاررقمی (مثلاً ۱۴۰۵۰۰۰۱)
      setStudentCode(`${jy}${String(next).padStart(4, '0')}`);
    }
    setGender('male');
    // تاریخ تولد و تلفن خالی؛ پیش‌فرض ساختگی ممکن بود اشتباهی ذخیره شود
    setBirthDate('');
    setPhone('');
    setAddress('');
    setAddrCity(DEFAULT_CITY);
    setAddrProvince(DEFAULT_PROVINCE);
    setAddrLocality('');
    setUnitId(unitsList[0]?.id || '');
    setFatherName('');
    setFatherNationalId('');
    setFatherPhone('');
    setNotes('');
    setIsAddModalOpen(true);
  };

  // اگر این پدر قبلاً ثبت شده (برادر یا خواهر)، به مدیر نشان داده می‌شود
  const existingFather = fatherNationalId.trim().length >= 10
    ? parents.find((p) => normalizeNationalId(p.nationalId || '') === normalizeNationalId(fatherNationalId))
    : undefined;
  const existingParentHint = existingFather
    ? `این پدر قبلاً ثبت شده است (${existingFather.fullName}). دانش‌آموز به همان پنل ولی وصل می‌شود.`
    : '';

  // صفحه‌بندی فهرست (صفحه فعلی در صورت کم‌شدن نتایج به‌صورت خودکار اصلاح می‌شود)
  const STUDENT_PAGE_SIZE = 15;
  const studentTotalPages = Math.max(1, Math.ceil(filteredStudents.length / STUDENT_PAGE_SIZE));
  const currentStudentPage = Math.min(studentPage, studentTotalPages);
  const pagedStudents = filteredStudents.slice(
    (currentStudentPage - 1) * STUDENT_PAGE_SIZE,
    currentStudentPage * STUDENT_PAGE_SIZE
  );

  const [creating, setCreating] = useState(false);
  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || creating) return;
    setCreateError('');
    const idProblem = nationalIdProblem(nationalId);
    if (idProblem) {
      setCreateError(idProblem);
      return;
    }
    if (phone && !isValidIranMobile(phone)) {
      setCreateError('شماره همراه دانش‌آموز معتبر نیست (مثال: 09121234567).');
      return;
    }
    if (!fatherName.trim()) {
      setCreateError('نام و نام خانوادگی پدر یا سرپرست را وارد کنید.');
      return;
    }
    const fatherIdProblem = nationalIdProblem(fatherNationalId);
    if (fatherIdProblem) {
      setCreateError(`کد ملی پدر: ${fatherIdProblem}`);
      return;
    }
    if (normalizeNationalId(fatherNationalId) === normalizeNationalId(nationalId)) {
      setCreateError('کد ملی پدر و دانش‌آموز نمی‌تواند یکی باشد.');
      return;
    }
    if (!isValidIranMobile(fatherPhone)) {
      setCreateError('شماره همراه پدر معتبر نیست (مثال: 09121234567).');
      return;
    }
    if (students.some((s) => normalizeNationalId(s.nationalId) === normalizeNationalId(nationalId))) {
      setCreateError('دانش‌آموزی با این کد ملی قبلاً ثبت شده است.');
      return;
    }

    const targetUnit = orgNodes.find((n) => n.id === unitId);
    setCreating(true);
    try {
      const res = await registerStudentWithFather(
        {
          studentCode,
          fullName,
          nationalId: normalizeNationalId(nationalId),
          gender,
          birthDate,
          phone,
          address: [addrProvince, addrCity, addrLocality, address.trim()].filter(Boolean).join('، '),
          unitId,
          unitName: targetUnit ? targetUnit.title : 'واحد نامشخص',
          academicYearId: selectedAcademicYearId,
          // کلاس‌ها بعداً توسط مدیر از «ثبت‌نام در کلاس» تعیین می‌شود
          enrolledClassIds: [],
          status: 'active',
          notes,
        },
        { fullName: fatherName, nationalId: fatherNationalId, phone: fatherPhone }
      );
      setIsAddModalOpen(false);
      setCreatedParentInfo({
        studentName: res.student.fullName,
        username: res.account?.username || normalizeNationalId(fatherNationalId),
        password: res.account?.password,
        linked: res.linkedToExisting || !!res.account?.existed,
        error: res.accountError,
      });
    } finally {
      setCreating(false);
    }
  };

  const handleSaveEnrollments = () => {
    if (!selectedStudentForEnrollment) return;
    enrollStudentInClasses(selectedStudentForEnrollment.id, selectedClassIds);
    setSelectedStudentForEnrollment(null);
  };

  const handleExecuteTransfer = () => {
    if (!selectedStudentForTransfer || !transferTargetUnitId) return;
    const target = orgNodes.find((n) => n.id === transferTargetUnitId);
    if (target) {
      transferStudentUnit(selectedStudentForTransfer.id, target.id, target.title);
    }
    setSelectedStudentForTransfer(null);
  };

  // ثبت‌نام، ویرایش، ثبت‌نام در کلاس و انتقال دانش‌آموز فقط وظیفه‌ی مدیر واحد است
  const canEdit = currentUser.role === 'unit_manager';

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-900">پرونده جامع دانش‌آموزان</h1>
            <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md tabular-nums">
              {filteredStudents.length} دانش‌آموز
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            ثبت‌نام همزمان در چند کلاس، سوابق تحصیلی، رصد انضباطی و صدور پرونده و کارنامه.
          </p>
        </div>

        {canEdit && (
          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-2 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            ثبت‌نام دانش‌آموز جدید
          </button>
        )}
      </div>

      {/* جست‌وجو و جنسیت */}
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={(v) => { setSearch(v); setStudentPage(1); }} placeholder="جست‌وجو با نام، کد دانش‌آموزی، کدملی یا نام ولی..." />
        <select
          value={selectedGender}
          onChange={(e) => setSelectedGender(e.target.value)}
          className="text-xs py-2.5 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-teal-600"
        >
          <option value="all">همه (پسر و دختر)</option>
          <option value="male">پسران</option>
          <option value="female">دختران</option>
        </select>
      </div>

      {/* مرحله ۱: واحدها (مدیر سامانه) یا کلاس‌ها (مدیر واحد) */}
      {showGroupStep ? (
        <GroupGrid groups={studentGroups} onSelect={(id) => { setDrill(id); setStudentPage(1); }} countLabel="دانش‌آموز" />
      ) : (
        <div>
          {groupMode !== 'none' && !search.trim() && (
            <DrillBack
              title={studentGroups.find((g) => g.id === drill)?.title || 'دانش‌آموزان'}
              backLabel={groupMode === 'unit' ? 'همه واحدها' : 'همه کلاس‌ها'}
              onBack={() => setDrill(null)}
              count={filteredStudents.length}
              countLabel="دانش‌آموز"
            />
          )}
          {filteredStudents.length === 0 ? (
            <EmptyBox text="هیچ پرونده دانش‌آموزی با این مشخصات یافت نشد." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
              {pagedStudents.map((std) => {
                const studentClasses = classes.filter((c) => std.enrolledClassIds.includes(c.id));
                const hasAbsenceAlert = std.totalAbsences > 3;
                return (
                  <ExpandableCard
                    key={std.id}
                    avatar={<InitialAvatar name={std.fullName} src={std.avatar} />}
                    title={std.fullName}
                    subtitle={`${std.gender === 'male' ? 'پسر' : 'دختر'} · ${std.unitName}`}
                    badge={
                      std.status === 'withdrawn' ? (
                        <span className="px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[11px] font-bold shrink-0">اخراجی</span>
                      ) : hasAbsenceAlert ? (
                        <span title="بیش از ۳ غیبت" className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[11px] font-bold shrink-0">
                          <AlertTriangle className="w-3 h-3" />
                          غیبت
                        </span>
                      ) : null
                    }
                    actions={
                      <button
                        onClick={() => setActiveSubView({ type: 'view_profile', id: std.id })}
                        className="p-2 text-teal-700 hover:bg-teal-50 rounded-lg"
                        title="پرونده کامل و کارنامه"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    }
                  >
                    <DetailRow label="کد دانش‌آموزی"><span className="font-mono tabular-nums">{std.studentCode}</span></DetailRow>
                    <DetailRow label="کد ملی"><span className="font-mono tabular-nums">{std.nationalId}</span></DetailRow>
                    <DetailRow label="تاریخ تولد">{std.birthDate || '—'}</DetailRow>
                    <DetailRow label="کلاس‌ها">
                      {studentClasses.length === 0 ? (
                        <span className="text-amber-700">بدون کلاس</span>
                      ) : (
                        studentClasses.map((c) => c.title).join('، ')
                      )}
                    </DetailRow>
                    <DetailRow label="غیبت‌ها">
                      <span className={hasAbsenceAlert ? 'text-rose-700 font-bold' : ''}>{std.totalAbsences} جلسه</span>
                    </DetailRow>
                    {currentUser.role !== 'student' && (
                      <DetailRow label="ولی">
                        {std.parentName} <span dir="ltr" className="font-mono text-slate-500">{std.parentPhone}</span>
                      </DetailRow>
                    )}
                    {std.address && <DetailRow label="نشانی">{std.address}</DetailRow>}
                    {canEdit && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          onClick={() => {
                            setSelectedStudentForEnrollment(std);
                            setSelectedClassIds(std.enrolledClassIds);
                          }}
                          className="tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-800 font-bold hover:bg-teal-100"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          ثبت‌نام در کلاس
                        </button>
                        <button
                          onClick={() => {
                            setSelectedStudentForTransfer(std);
                            setTransferTargetUnitId(unitsList.find((u) => u.id !== std.unitId)?.id || '');
                          }}
                          className="tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-bold hover:bg-slate-200"
                        >
                          <MoveRight className="w-3.5 h-3.5" />
                          انتقال واحد
                        </button>
                        <button
                          onClick={() => setAccountsFor(std)}
                          className="tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 font-bold hover:bg-amber-100"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          حساب کاربری
                        </button>
                        <button
                          onClick={() => setWithdrawFor(std)}
                          className={`tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold ${
                            std.status === 'withdrawn' ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100' : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                          }`}
                        >
                          {std.status === 'withdrawn' ? 'بازگرداندن' : 'حکم اخراج'}
                        </button>
                      </div>
                    )}
                  </ExpandableCard>
                );
              })}
            </div>
          )}
          {filteredStudents.length > STUDENT_PAGE_SIZE && (
            <div className="mt-3 bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <Pagination
                page={currentStudentPage}
                totalPages={studentTotalPages}
                total={filteredStudents.length}
                from={(currentStudentPage - 1) * STUDENT_PAGE_SIZE + 1}
                to={Math.min(currentStudentPage * STUDENT_PAGE_SIZE, filteredStudents.length)}
                onChange={setStudentPage}
              />
            </div>
          )}
        </div>
      )}

      {/* نتیجه ثبت: اطلاعات ورود ولی (رمز موقت فقط همین یک بار نمایش داده می‌شود) */}
      {createdParentInfo && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3 shadow-xl">
            <h3 className="text-sm font-extrabold text-teal-950">پرونده «{createdParentInfo.studentName}» ثبت شد</h3>
            {createdParentInfo.error ? (
              <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                ساخت پنل ولی انجام نشد: {createdParentInfo.error} — می‌توانید بعداً از «حساب کاربری» همین دانش‌آموز بسازید.
              </p>
            ) : createdParentInfo.password ? (
              <div className="space-y-2">
                <p className="text-xs text-slate-700">پنل ولی ساخته شد. این اطلاعات را حضوری یا پیامکی به پدر بدهید؛ در اولین ورود باید رمز را عوض کند.</p>
                <div className="rounded-xl bg-teal-50 border border-teal-200 p-3 text-xs space-y-1.5">
                  <div className="flex justify-between"><span className="text-slate-500">نام کاربری (کد ملی پدر)</span><b className="font-mono" dir="ltr">{createdParentInfo.username}</b></div>
                  <div className="flex justify-between"><span className="text-slate-500">رمز موقت</span><b className="font-mono text-base tracking-wider" dir="ltr">{createdParentInfo.password}</b></div>
                </div>
                <p className="text-[12px] text-amber-800">رمز موقت فقط همین‌جا نمایش داده می‌شود؛ قبل از بستن یادداشت کنید.</p>
              </div>
            ) : (
              <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                این پدر قبلاً پنل ولی داشته است؛ دانش‌آموز جدید به همان پنل اضافه شد (نام کاربری: <b className="font-mono">{createdParentInfo.username}</b>).
              </p>
            )}
            <div className="flex justify-end">
              <button onClick={() => setCreatedParentInfo(null)} className="px-4 py-2 rounded-lg bg-teal-800 text-white text-xs font-bold hover:bg-teal-700">
                متوجه شدم
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Student Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-right flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">ثبت‌نام دانش‌آموز جدید و تشکیل پرونده</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStudent} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">نام و نام خانوادگی *</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="مثال: محمدمهدی کاظمی"
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">کد ملی ده رقمی *</label>
                  <input
                    type="text"
                    required
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-teal-700 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">جنسیت</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'male' | 'female')}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="male">پسر</option>
                    <option value="female">دختر</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">تاریخ تولد</label>
                  <JalaliDateInput value={birthDate} onChange={setBirthDate} yearRange={[1370, todayJalali().jy - 3]} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">شماره همراه</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">واحد سازمانی محل پذیرش</label>
                  <select
                    value={unitId}
                    onChange={(e) => setUnitId(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    {unitsList.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* مشخصات پدر / سرپرست — حساب ولی خودکار ساخته یا به ولی موجود وصل می‌شود */}
              <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-3 space-y-3">
                <p className="text-xs font-bold text-teal-900">مشخصات پدر یا سرپرست</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">نام و نام خانوادگی *</label>
                    <input
                      type="text"
                      value={fatherName}
                      onChange={(e) => setFatherName(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">کد ملی *</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      value={fatherNationalId}
                      onChange={(e) => setFatherNationalId(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">شماره همراه *</label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={fatherPhone}
                      onChange={(e) => setFatherPhone(e.target.value)}
                      placeholder="09121234567"
                      className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white font-mono"
                    />
                  </div>
                </div>
                {existingParentHint && <p className="text-[12px] text-teal-800">{existingParentHint}</p>}
                <p className="text-[12px] text-slate-500">
                  با ثبت دانش‌آموز، پنل ولی خودکار ساخته می‌شود (نام کاربری: کد ملی پدر). اگر این پدر قبلاً فرزند دیگری ثبت کرده باشد، به همان پنل وصل می‌شود.
                </p>
              </div>

              <div>
                <p className="text-xs font-bold text-slate-800 mb-2">نشانی منزل</p>
                <AddressPicker
                  value={{ province: addrProvince, county: addrCity, locality: addrLocality }}
                  onChange={(v) => {
                    setAddrProvince(v.province);
                    setAddrCity(v.county);
                    setAddrLocality(v.locality);
                  }}
                />
                <div className="mt-3">
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="محله، خیابان، کوچه، پلاک"
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">یادداشت و ملاحظات تربیتی</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="استعدادها، شرایط خاص یا تمایلات..."
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              {createError && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">{createError}</p>
              )}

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
                  disabled={creating}
                  className="px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700 disabled:opacity-60"
                >
                  {creating ? 'در حال ثبت…' : 'تایید و تشکیل پرونده'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Multi-Class Enrollment Modal */}
      {selectedStudentForEnrollment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                انتساب کلاس‌ها: {selectedStudentForEnrollment.fullName}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                دانش‌آموز می‌تواند همزمان در هر تعداد کلاس موردنیاز ثبت‌نام شود.
              </p>
            </div>

            <div className="p-6 space-y-2 max-h-80 overflow-y-auto">
              {classes.map((cls) => {
                const isSelected = selectedClassIds.includes(cls.id);
                return (
                  <div
                    key={cls.id}
                    onClick={() => {
                      if (isSelected) {
                        setSelectedClassIds(selectedClassIds.filter((id) => id !== cls.id));
                      } else {
                        setSelectedClassIds([...selectedClassIds, cls.id]);
                      }
                    }}
                    className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between transition-colors ${
                      isSelected
                        ? 'border-teal-700 bg-teal-50 text-teal-950 font-medium'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold">{cls.title} ({cls.code})</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        واحد: {cls.unitName} · مربی: {cls.coachNames.join('، ')}
                      </p>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-teal-800 shrink-0" />}
                  </div>
                );
              })}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                onClick={() => setSelectedStudentForEnrollment(null)}
                className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                انصراف
              </button>
              <button
                onClick={handleSaveEnrollments}
                className="px-4 py-2 bg-teal-800 text-white text-xs font-bold rounded-lg hover:bg-teal-700"
              >
                ذخیره کلاس‌ها ({selectedClassIds.length} کلاس)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Unit Modal */}
      {selectedStudentForTransfer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                انتقال دانش‌آموز: {selectedStudentForTransfer.fullName}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                واحد فعلی: <span className="font-semibold text-slate-800">{selectedStudentForTransfer.unitName}</span>
              </p>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">واحد مقصد جدید</label>
                <select
                  value={transferTargetUnitId}
                  onChange={(e) => setTransferTargetUnitId(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  {unitsList
                    .filter((u) => u.id !== selectedStudentForTransfer.unitId)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.title} ({u.city || u.province})
                      </option>
                    ))}
                </select>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 leading-relaxed">
                توجه: پرونده سوابق، کارنامه‌های قبلی و نمرات حفظ می‌شوند و انتساب کلاس‌های جدید پس از انتقال توسط مدیر واحد مقصد انجام خواهد گرفت.
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                onClick={() => setSelectedStudentForTransfer(null)}
                className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                انصراف
              </button>
              <button
                onClick={handleExecuteTransfer}
                className="px-4 py-2 bg-teal-800 text-white text-xs font-bold rounded-lg hover:bg-teal-700"
              >
                تایید انتقال رسمی
              </button>
            </div>
          </div>
        </div>
      )}
      {withdrawFor && <StudentWithdrawModal student={withdrawFor} onClose={() => setWithdrawFor(null)} />}
      {accountsFor && <StudentAccountsModal student={accountsFor} onClose={() => setAccountsFor(null)} />}
    </div>
  );
};
