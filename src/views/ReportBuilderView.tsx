/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import { useAppStore } from '../store';
import { exportCsv, exportExcel, Cell } from '../utils/exportUtils';
import { printReport } from '../utils/pdfReport';
import { ExportMenu } from '../components/common/ExportMenu';
import { confirmedPaid } from '../utils/fees';
import { FileSpreadsheet, FileText, Printer, Search } from 'lucide-react';

interface Column {
  key: string;
  label: string;
  get: (row: any) => Cell;
}

interface Dataset {
  id: string;
  label: string;
  /** نقش‌هایی که اجازه دارند این گزارش را بگیرند */
  roles: string[];
  rows: any[];
  columns: Column[];
  unitOf?: (row: any) => string | undefined;
}

const STATUS_FA: Record<string, string> = {
  active: 'فعال',
  transferred: 'منتقل‌شده',
  withdrawn: 'انصرافی',
  finished: 'پایان‌یافته',
  cancelled: 'لغو‌شده',
  present: 'حاضر',
  absent: 'غایب',
  late: 'تأخیر',
  excused: 'موجه',
};

export const ReportBuilderView: React.FC = () => {
  const { currentUser, students, attendance, sessions, classes, coaches, exams, behaviorRecords, studentFees, finances, orgNodes } =
    useAppStore();

  const isUnitManager = currentUser.role === 'unit_manager';
  const ownUnit = isUnitManager ? currentUser.unitId : undefined;

  const datasets = useMemo<Dataset[]>(() => {
    const classTitle = (id: string) => classes.find((c) => c.id === id)?.title || '';
    const sessionDate = (id: string) => sessions.find((s) => s.id === id)?.date || '';
    const unitName = (id?: string) => orgNodes.find((n) => n.id === id)?.title || '';
    const allRoles = ['unit_manager', 'branch_lead', 'social_deputy', 'system_admin'];
    const financeRoles = ['unit_manager', 'branch_lead'];
    // گزارش‌های ریزِ دانش‌آموزی فقط برای مدیر واحد؛ مسئول شاخه و معاونت مستقیم با دانش‌آموز مرتبط نیستند
    const unitOnly = ['unit_manager'];

    return [
      {
        id: 'students',
        label: 'دانش‌آموزان',
        roles: allRoles,
        rows: students,
        unitOf: (r) => r.unitId,
        columns: [
          { key: 'code', label: 'کد دانش‌آموزی', get: (r) => r.studentCode },
          { key: 'name', label: 'نام و نام خانوادگی', get: (r) => r.fullName },
          { key: 'nid', label: 'کد ملی', get: (r) => r.nationalId },
          { key: 'gender', label: 'جنسیت', get: (r) => (r.gender === 'male' ? 'پسر' : 'دختر') },
          { key: 'birth', label: 'تاریخ تولد', get: (r) => r.birthDate },
          { key: 'unit', label: 'واحد', get: (r) => r.unitName },
          { key: 'parent', label: 'نام ولی', get: (r) => r.parentName },
          { key: 'pphone', label: 'تلفن ولی', get: (r) => r.parentPhone },
          { key: 'status', label: 'وضعیت', get: (r) => STATUS_FA[r.status] || r.status },
          { key: 'abs', label: 'کل غیبت', get: (r) => r.totalAbsences },
          { key: 'exabs', label: 'غیبت موجه', get: (r) => r.excusedAbsences },
        ],
      },
      {
        id: 'attendance',
        label: 'حضور و غیاب',
        roles: unitOnly,
        rows: attendance.map((a) => ({ ...a, _unitId: students.find((s) => s.id === a.studentId)?.unitId })),
        unitOf: (r) => r._unitId,
        columns: [
          { key: 'date', label: 'تاریخ جلسه', get: (r) => sessionDate(r.sessionId) },
          { key: 'class', label: 'کلاس', get: (r) => classTitle(r.classId) },
          { key: 'student', label: 'دانش‌آموز', get: (r) => r.studentName },
          { key: 'status', label: 'وضعیت', get: (r) => STATUS_FA[r.status] || r.status },
          { key: 'note', label: 'توضیح', get: (r) => r.note },
          { key: 'by', label: 'ثبت‌کننده', get: (r) => r.loggedBy },
        ],
      },
      {
        id: 'classes',
        label: 'کلاس‌ها',
        roles: allRoles,
        rows: classes,
        unitOf: (r) => r.unitId,
        columns: [
          { key: 'code', label: 'کد', get: (r) => r.code },
          { key: 'title', label: 'عنوان', get: (r) => r.title },
          { key: 'unit', label: 'واحد', get: (r) => r.unitName },
          { key: 'grade', label: 'پایه هدف', get: (r) => r.targetGrade },
          { key: 'coaches', label: 'مربیان', get: (r) => (r.coachNames || []).join('، ') },
          { key: 'cap', label: 'ظرفیت', get: (r) => r.capacity },
          { key: 'enrolled', label: 'ثبت‌نام‌شده', get: (r) => (r.enrolledStudentIds || []).length },
          { key: 'status', label: 'وضعیت', get: (r) => STATUS_FA[r.status] || r.status },
        ],
      },
      {
        id: 'coaches',
        label: 'مربیان',
        roles: allRoles,
        rows: coaches,
        unitOf: (r) => (r.unitIds || [])[0],
        columns: [
          { key: 'name', label: 'نام و نام خانوادگی', get: (r) => r.fullName },
          { key: 'spec', label: 'حوزه تخصص', get: (r) => r.specialty },
          { key: 'phone', label: 'تلفن', get: (r) => r.phone },
          { key: 'units', label: 'واحدها', get: (r) => (r.unitIds || []).map(unitName).join('، ') },
          { key: 'status', label: 'وضعیت', get: (r) => STATUS_FA[r.status] || r.status },
        ],
      },
      {
        id: 'exams',
        label: 'نتایج آزمون‌ها',
        roles: unitOnly,
        rows: exams.flatMap((ex) =>
          ex.results.map((r) => ({
            ...r,
            exam: ex.title,
            classId: ex.classId,
            total: ex.totalScore,
            date: ex.examDate,
            _unitId: students.find((s) => s.id === r.studentId)?.unitId,
          }))
        ),
        unitOf: (r) => r._unitId,
        columns: [
          { key: 'exam', label: 'آزمون', get: (r) => r.exam },
          { key: 'class', label: 'کلاس', get: (r) => classTitle(r.classId) },
          { key: 'date', label: 'تاریخ', get: (r) => r.date },
          { key: 'student', label: 'دانش‌آموز', get: (r) => r.studentName },
          { key: 'score', label: 'نمره', get: (r) => r.score },
          { key: 'total', label: 'از', get: (r) => r.total },
          { key: 'pct', label: 'درصد', get: (r) => (r.total ? Math.round((r.score / r.total) * 100) : '') },
        ],
      },
      {
        id: 'behavior',
        label: 'رفتار و انضباط',
        roles: unitOnly,
        rows: behaviorRecords,
        unitOf: (r) => r.unitId,
        columns: [
          { key: 'date', label: 'تاریخ', get: (r) => r.date },
          { key: 'student', label: 'دانش‌آموز', get: (r) => r.studentName },
          { key: 'kind', label: 'نوع', get: (r) => (r.kind === 'positive' ? 'مثبت' : r.kind === 'negative' ? 'انضباطی' : 'یادداشت') },
          { key: 'cat', label: 'دسته‌بندی', get: (r) => r.category },
          { key: 'sev', label: 'شدت', get: (r) => (r.kind === 'negative' ? ['', 'کم', 'متوسط', 'جدی'][r.severity] : '') },
          { key: 'desc', label: 'شرح', get: (r) => r.description },
          { key: 'by', label: 'ثبت‌کننده', get: (r) => r.recordedByName },
        ],
      },
      {
        id: 'fees',
        label: 'شهریه و همیاری دانش‌آموزان',
        roles: unitOnly,
        rows: studentFees.map((f) => {
          const paid = confirmedPaid(f);
          return { ...f, _paid: paid, _remaining: f.waived ? 0 : Math.max(0, f.amount - paid) };
        }),
        unitOf: (r) => r.unitId,
        columns: [
          { key: 'student', label: 'دانش‌آموز', get: (r) => r.studentName },
          { key: 'unit', label: 'واحد', get: (r) => r.unitName },
          { key: 'title', label: 'عنوان', get: (r) => r.title },
          { key: 'amount', label: 'مبلغ', get: (r) => r.amount },
          { key: 'paid', label: 'پرداخت‌شده', get: (r) => r._paid },
          { key: 'rem', label: 'باقی‌مانده', get: (r) => r._remaining },
          { key: 'due', label: 'سررسید', get: (r) => r.dueDate },
          { key: 'waived', label: 'بخشوده', get: (r) => (r.waived ? 'بله' : '') },
        ],
      },
      {
        id: 'finances',
        label: 'درآمد و هزینه‌های واحد',
        roles: financeRoles,
        rows: finances,
        unitOf: (r) => r.unitId,
        columns: [
          { key: 'date', label: 'تاریخ', get: (r) => r.date },
          { key: 'type', label: 'نوع', get: (r) => (r.type === 'income' ? 'درآمد' : 'هزینه') },
          { key: 'title', label: 'عنوان', get: (r) => r.title },
          { key: 'cat', label: 'سرفصل', get: (r) => r.category },
          { key: 'unit', label: 'واحد', get: (r) => r.unitName },
          { key: 'amount', label: 'مبلغ', get: (r) => r.amount },
          { key: 'receipt', label: 'شماره رسید', get: (r) => r.receiptNumber },
        ],
      },
    ].filter((d) => d.roles.includes(currentUser.role)) as Dataset[];
  }, [students, attendance, sessions, classes, coaches, exams, behaviorRecords, studentFees, finances, orgNodes, currentUser.role]);

  const [datasetId, setDatasetId] = useState<string>('');
  const dataset = datasets.find((d) => d.id === datasetId) || datasets[0];

  const [selectedKeys, setSelectedKeys] = useState<Record<string, string[]>>({});
  const [unitFilter, setUnitFilter] = useState('all');
  const [search, setSearch] = useState('');

  const keys = dataset ? selectedKeys[dataset.id] || dataset.columns.map((c) => c.key) : [];
  const toggleKey = (k: string) => {
    if (!dataset) return;
    const next = keys.includes(k) ? keys.filter((x) => x !== k) : [...keys, k];
    setSelectedKeys({ ...selectedKeys, [dataset.id]: next });
  };

  const columns = dataset ? dataset.columns.filter((c) => keys.includes(c.key)) : [];

  const rows = useMemo(() => {
    if (!dataset) return [];
    return dataset.rows
      .filter((r) => {
        const unit = dataset.unitOf ? dataset.unitOf(r) : undefined;
        if (ownUnit) return !dataset.unitOf || unit === ownUnit;
        return unitFilter === 'all' || !dataset.unitOf || unit === unitFilter;
      })
      .filter((r) => {
        if (!search.trim()) return true;
        const q = search.trim();
        return dataset.columns.some((c) => String(c.get(r) ?? '').includes(q));
      });
  }, [dataset, ownUnit, unitFilter, search]);

  const headers = columns.map((c) => c.label);
  const body: Cell[][] = rows.map((r) => columns.map((c) => c.get(r)));
  const fileBase = `report_${dataset?.id || 'data'}`;

  if (!dataset) {
    return <div className="bg-white p-8 rounded-2xl border border-slate-200 text-xs text-slate-500">دسترسی به گزارش‌ها برای نقش شما فعال نیست.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="page-hero p-5">
        <h1 className="text-lg font-bold text-slate-900">گزارش‌ساز</h1>
        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
          نوع گزارش و ستون‌های دلخواه را انتخاب کنید و با دکمه «خروجی» فایل اکسل یا PDF بگیرید.
          {ownUnit && ' گزارش‌ها فقط شامل اطلاعات واحد شماست.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-1">
          <h3 className="px-2 pb-2 text-[11px] font-bold text-slate-400">نوع گزارش</h3>
          {datasets.map((d) => (
            <button
              key={d.id}
              onClick={() => {
                setDatasetId(d.id);
                setSearch('');
              }}
              className={`w-full text-right px-3 py-2 text-xs rounded-lg ${
                dataset.id === d.id ? 'bg-teal-800 text-white font-bold' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
            <div>
              <p className="text-xs font-bold text-slate-700 mb-2">ستون‌ها</p>
              <div className="flex flex-wrap gap-2">
                {dataset.columns.map((c) => (
                  <label
                    key={c.key}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] cursor-pointer ${
                      keys.includes(c.key) ? 'bg-teal-50 border-teal-300 text-teal-900' : 'border-slate-200 text-slate-500'
                    }`}
                  >
                    <input type="checkbox" checked={keys.includes(c.key)} onChange={() => toggleKey(c.key)} />
                    {c.label}
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="فیلتر بر اساس متن..."
                  className="w-full text-xs pr-9 pl-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-teal-700"
                />
              </div>
              {!ownUnit && dataset.unitOf && (
                <select
                  value={unitFilter}
                  onChange={(e) => setUnitFilter(e.target.value)}
                  className="text-xs p-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="all">همه واحدها</option>
                  {orgNodes
                    .filter((n) => n.type === 'unit')
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title}
                      </option>
                    ))}
                </select>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <span className="text-xs text-slate-500 ml-auto">{rows.length.toLocaleString('fa-IR')} ردیف</span>
              <ExportMenu
                disabled={rows.length === 0 || columns.length === 0}
                onExcel={() => exportExcel(fileBase, dataset.label, headers, body)}
                onPdf={() =>
                  printReport({
                    title: `گزارش ${dataset.label}`,
                    author: currentUser.fullName,
                    meta: [
                      ownUnit ? `واحد: ${orgNodes.find((n) => n.id === ownUnit)?.title || ''}` : unitFilter === 'all' ? 'همه واحدها' : `واحد: ${orgNodes.find((n) => n.id === unitFilter)?.title || ''}`,
                      ...(search.trim() ? [`فیلتر: ${search.trim()}`] : []),
                    ],
                    sections: [{ columns: headers, rows: body }],
                  })
                }
              />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <p className="px-4 py-2.5 text-[11px] text-slate-500 border-b border-slate-100">پیش‌نمایش (۲۰ ردیف اول)</p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    {columns.map((c) => (
                      <th key={c.key} className="py-2.5 px-3 font-bold whitespace-nowrap">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {body.slice(0, 20).map((r, i) => (
                    <tr key={i}>
                      {r.map((cell, j) => (
                        <td key={j} className="py-2 px-3 text-slate-700 whitespace-nowrap">
                          {cell === null || cell === undefined ? '' : String(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {body.length === 0 && (
                    <tr>
                      <td colSpan={Math.max(1, columns.length)} className="py-8 text-center text-slate-400">
                        داده‌ای برای نمایش نیست.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
