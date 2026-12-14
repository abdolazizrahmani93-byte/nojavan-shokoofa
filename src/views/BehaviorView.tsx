/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GroupGrid, DrillBack, ExpandableCard, DetailRow, EmptyBox, SearchBox, DrillGroup } from '../components/common/DrillDown';
import React, { useEffect, useMemo, useState } from 'react';
import { PageIcon } from '../components/common/PageKit';
import { ExportMenu } from '../components/common/ExportMenu';
import { useAppStore } from '../store';
import { printReport } from '../utils/pdfReport';
import { useScopedStudents } from '../hooks/useScopedData';
import { Pagination, usePagination } from '../components/common/Pagination';
import { SelectWithOther } from '../components/common/SelectWithOther';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import { exportExcel } from '../utils/exportUtils';
import { todayJalaliText, jalaliSortKey } from '../utils/dates';
import { BehaviorKind, BehaviorRecord } from '../types';
import { ThumbsUp, ThumbsDown, StickyNote, Plus, Trash2, X, FileSpreadsheet, Search, Printer, UserRound } from 'lucide-react';

const KIND_LABEL: Record<BehaviorKind, string> = {
  positive: 'رفتار مثبت',
  negative: 'مورد انضباطی',
  note: 'یادداشت مربی',
};

const KIND_STYLE: Record<BehaviorKind, string> = {
  positive: 'bg-emerald-100 text-emerald-800',
  negative: 'bg-rose-100 text-rose-800',
  note: 'bg-slate-100 text-slate-700',
};


const SEVERITY_LABEL = { 1: 'کم', 2: 'متوسط', 3: 'جدی' } as const;

interface BehaviorViewProps {
  /** از صفحه‌ی هشدارها: ثبت مستقیم مورد برای دانش‌آموزِ علامت‌خورده */
  prefill?: { studentId: string; description: string } | null;
  onPrefillHandled?: () => void;
}

export const BehaviorView: React.FC<BehaviorViewProps> = ({ prefill, onPrefillHandled }) => {
  const { currentUser, behaviorRecords, addBehaviorRecord, deleteBehaviorRecord, classes, users, sendDirectMessage, optionLists } = useAppStore();
  // دسته‌بندی‌ها از فهرست‌های قابل ویرایش مدیر سامانه
  const CATEGORIES: Record<BehaviorKind, string[]> = {
    positive: optionLists.behaviorPositive.map((o) => o.label),
    negative: optionLists.behaviorNegative.map((o) => o.label),
    note: optionLists.behaviorNote.map((o) => o.label),
  };
  const scopedStudents = useScopedStudents();

  const isParent = currentUser.role === 'parent';
  const canAdd = ['coach', 'unit_manager'].includes(currentUser.role);
  const canDeleteAny = currentUser.role === 'unit_manager';

  const [studentFilter, setStudentFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState<'all' | BehaviorKind>('all');
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [error, setError] = useState('');

  // فرم
  const [studentId, setStudentId] = useState('');
  const [date, setDate] = useState(todayJalaliText());
  const [kind, setKind] = useState<BehaviorKind>('negative');
  const [category, setCategory] = useState(CATEGORIES.negative[0] || '');
  const [severity, setSeverity] = useState<1 | 2 | 3>(1);
  const [description, setDescription] = useState('');
  const [groupMode, setGroupMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [groupClassId, setGroupClassId] = useState('all');
  const [notifyParent, setNotifyParent] = useState(false);
  const [notifyManager, setNotifyManager] = useState(false);

  const scopedIds = useMemo(() => new Set(scopedStudents.map((s) => s.id)), [scopedStudents]);

  const visible = useMemo(() => {
    return behaviorRecords
      .filter((r) => scopedIds.has(r.studentId))
      // یادداشت‌های داخلی مربی برای ولی نمایش داده نمی‌شود
      .filter((r) => !(isParent && r.kind === 'note'))
      .filter((r) => studentFilter === 'all' || r.studentId === studentFilter)
      .filter((r) => kindFilter === 'all' || r.kind === kindFilter)
      .filter((r) => {
        if (!search.trim()) return true;
        const q = search.trim();
        return r.studentName.includes(q) || r.description.includes(q) || r.category.includes(q);
      })
      .sort((a, b) => jalaliSortKey(b.date) - jalaliSortKey(a.date) || b.createdAt - a.createdAt);
  }, [behaviorRecords, scopedIds, isParent, studentFilter, kindFilter, search]);

  const pg = usePagination(visible, 10);

  // مرحله انتخاب دانش‌آموز (فقط وقتی بیش از یک دانش‌آموز در دسترس است)
  const studentGroups: DrillGroup[] = scopedStudents
    .map((st) => ({
      id: st.id,
      title: st.fullName,
      subtitle: st.unitName,
      count: behaviorRecords.filter(
        (r) => r.studentId === st.id && !(isParent && r.kind === 'note') && (kindFilter === 'all' || r.kind === kindFilter)
      ).length,
      icon: UserRound,
    }))
    .filter((g) => g.count > 0)
    .sort((a, b) => b.count - a.count);
  const showStudentStep = scopedStudents.length > 1 && studentFilter === 'all' && !search.trim();

  const stats = useMemo(() => {
    const base = behaviorRecords.filter((r) => scopedIds.has(r.studentId) && !(isParent && r.kind === 'note'));
    return {
      positive: base.filter((r) => r.kind === 'positive').length,
      negative: base.filter((r) => r.kind === 'negative').length,
      severe: base.filter((r) => r.kind === 'negative' && r.severity === 3).length,
    };
  }, [behaviorRecords, scopedIds, isParent]);

  const openModal = () => {
    setStudentId(scopedStudents[0]?.id || '');
    setDate(todayJalaliText());
    setKind('negative');
    setCategory(CATEGORIES.negative[0] || '');
    setSeverity(1);
    setDescription('');
    setGroupMode(false);
    setSelectedIds([]);
    setGroupClassId('all');
    setNotifyParent(false);
    setNotifyManager(false);
    setError('');
    setIsModalOpen(true);
  };

  // ثبت مستقیم پس از هشدار: فرم با دانش‌آموز و دلایل هشدار پر می‌شود
  useEffect(() => {
    if (!prefill || !canAdd) return;
    openModal();
    setStudentId(prefill.studentId);
    setDescription(prefill.description);
    setKind('negative');
    setCategory(CATEGORIES.negative[0] || '');
    onPrefillHandled?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  const handleKindChange = (k: BehaviorKind) => {
    setKind(k);
    setCategory(CATEGORIES[k][0] || '');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const targets = groupMode
      ? scopedStudents.filter((s) => selectedIds.includes(s.id))
      : scopedStudents.filter((s) => s.id === studentId);
    if (targets.length === 0) {
      setError(groupMode ? 'حداقل یک دانش‌آموز را انتخاب کنید.' : 'دانش‌آموز را انتخاب کنید.');
      return;
    }
    if (!category.trim() || !description.trim()) {
      setError('دسته‌بندی و شرح مورد را وارد کنید.');
      return;
    }
    targets.forEach((st) =>
      addBehaviorRecord({
        studentId: st.id,
        studentName: st.fullName,
        unitId: st.unitId,
        date,
        kind,
        category: category.trim(),
        severity: kind === 'negative' ? severity : 1,
        description: description.trim(),
      })
    );

    // اطلاع‌رسانی فوری به ولی و/یا مدیر واحد
    targets.forEach((st) => {
      const text = `${KIND_LABEL[kind]}: ${category.trim()} — ${description.trim()}`;
      if (notifyParent) {
        const parentUser = users.find((u) => u.role === 'parent' && u.parentId === st.parentId);
        if (parentUser) {
          sendDirectMessage({
            toUserId: parentUser.id,
            subject: `گزارش رفتاری ${st.fullName}`,
            body: `${st.parentName} گرامی،\n${text}`,
            aboutStudentId: st.id,
          });
        }
      }
      if (notifyManager && currentUser.role === 'coach') {
        const manager = users.find((u) => u.role === 'unit_manager' && u.unitId === st.unitId);
        if (manager) {
          sendDirectMessage({
            toUserId: manager.id,
            subject: `گزارش رفتاری ${st.fullName}`,
            body: `${st.fullName}\n${text}`,
            aboutStudentId: st.id,
          });
        }
      }
    });
    setIsModalOpen(false);
  };

  const handleExport = () => {
    exportExcel(
      'behavior_report',
      'رفتار و انضباط',
      ['تاریخ', 'دانش‌آموز', 'نوع', 'دسته‌بندی', 'شدت', 'شرح', 'ثبت‌کننده'],
      visible.map((r) => [
        r.date,
        r.studentName,
        KIND_LABEL[r.kind],
        r.category,
        r.kind === 'negative' ? SEVERITY_LABEL[r.severity] : '',
        r.description,
        r.recordedByName,
      ])
    );
  };

  const handlePdf = () =>
    printReport({
      title: 'گزارش رفتار و انضباط',
      author: currentUser.fullName,
      meta: [
        studentFilter === 'all' ? 'همه دانش‌آموزان' : `دانش‌آموز: ${scopedStudents.find((s) => s.id === studentFilter)?.fullName || ''}`,
        kindFilter === 'all' ? 'همه انواع' : KIND_LABEL[kindFilter],
      ],
      cards: [
        { label: 'رفتار مثبت', value: stats.positive },
        { label: 'موارد انضباطی', value: stats.negative },
        { label: 'موارد جدی', value: stats.severe },
      ],
      sections: [
        {
          columns: ['تاریخ', 'دانش‌آموز', 'نوع', 'دسته‌بندی', 'شدت', 'شرح', 'ثبت‌کننده'],
          rows: visible.map((r) => [
            r.date,
            r.studentName,
            KIND_LABEL[r.kind],
            r.category,
            r.kind === 'negative' ? SEVERITY_LABEL[r.severity] : '',
            r.description,
            r.recordedByName,
          ]),
        },
      ],
    });

  const canDelete = (r: BehaviorRecord) => canDeleteAny || r.recordedById === currentUser.id;

  return (
    <div className="space-y-6">
      <div className="page-hero has-icon p-5 flex flex-wrap items-center justify-between gap-3">
<PageIcon />
        <div>
          <h1 className="text-lg font-bold text-slate-900">رفتار و انضباط</h1>
          <p className="text-xs text-slate-500 mt-1">
            {isParent
              ? 'موارد رفتاری و انضباطی ثبت‌شده برای فرزندان شما'
              : 'ثبت رفتارهای مثبت، موارد انضباطی و یادداشت‌های مربی برای پیگیری و هشدار زودهنگام'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isParent && (
            <>
          <ExportMenu onExcel={handleExport} onPdf={handlePdf} disabled={visible.length === 0} />
            </>
          )}
          {canAdd && (
            <button
              onClick={openModal}
              disabled={scopedStudents.length === 0}
              className="flex items-center gap-2 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 disabled:opacity-40"
            >
              <Plus className="w-4 h-4" />
              ثبت مورد جدید
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
          <ThumbsUp className="w-6 h-6 text-emerald-600" />
          <div>
            <p className="text-[11px] text-slate-500">رفتار مثبت</p>
            <p className="text-lg font-bold text-slate-900">{stats.positive.toLocaleString('fa-IR')}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
          <ThumbsDown className="w-6 h-6 text-rose-600" />
          <div>
            <p className="text-[11px] text-slate-500">موارد انضباطی</p>
            <p className="text-lg font-bold text-slate-900">{stats.negative.toLocaleString('fa-IR')}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
          <StickyNote className="w-6 h-6 text-amber-600" />
          <div>
            <p className="text-[11px] text-slate-500">موارد جدی</p>
            <p className="text-lg font-bold text-slate-900">{stats.severe.toLocaleString('fa-IR')}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="جست‌وجو در نام، دسته‌بندی یا شرح..." />
        <select
          value={kindFilter}
          onChange={(e) => setKindFilter(e.target.value as any)}
          className="text-xs py-2.5 px-3 rounded-xl border border-slate-200 bg-white"
        >
          <option value="all">همه انواع</option>
          <option value="positive">رفتار مثبت</option>
          <option value="negative">مورد انضباطی</option>
          {!isParent && <option value="note">یادداشت مربی</option>}
        </select>
      </div>

      {/* مرحله ۱: دانش‌آموزان (با تعداد موارد) — مرحله ۲: موارد ثبت‌شده — مرحله ۳: شرح کامل */}
      {showStudentStep ? (
        <GroupGrid
          groups={studentGroups}
          onSelect={setStudentFilter}
          countLabel="مورد"
          emptyText="موردی ثبت نشده است."
        />
      ) : (
        <div>
          {scopedStudents.length > 1 && !search.trim() && (
            <DrillBack
              title={scopedStudents.find((s) => s.id === studentFilter)?.fullName || 'همه موارد'}
              backLabel="همه دانش‌آموزان"
              onBack={() => setStudentFilter('all')}
              count={visible.length}
              countLabel="مورد"
            />
          )}
          {visible.length === 0 ? (
            <EmptyBox text="موردی ثبت نشده است." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
              {pg.pageItems.map((r) => (
                <ExpandableCard
                  key={r.id}
                  avatar={
                    <span
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                        r.kind === 'positive' ? 'bg-emerald-100 text-emerald-700' : r.kind === 'negative' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {r.kind === 'positive' ? <ThumbsUp className="w-5 h-5" /> : r.kind === 'negative' ? <ThumbsDown className="w-5 h-5" /> : <StickyNote className="w-5 h-5" />}
                    </span>
                  }
                  title={r.category}
                  subtitle={`${r.studentName} · ${r.date}`}
                  badge={
                    r.kind === 'negative' && r.severity === 3 ? (
                      <span className="px-1.5 py-0.5 rounded-md bg-rose-700 text-white text-[11px] font-bold shrink-0">جدی</span>
                    ) : null
                  }
                  actions={
                    canDelete(r) ? (
                      <button
                        onClick={() => {
                          if (window.confirm('این مورد حذف شود؟')) deleteBehaviorRecord(r.id);
                        }}
                        title="حذف"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : undefined
                  }
                >
                  <DetailRow label="نوع">{KIND_LABEL[r.kind]}</DetailRow>
                  {r.kind === 'negative' && <DetailRow label="شدت">{SEVERITY_LABEL[r.severity]}</DetailRow>}
                  <DetailRow label="ثبت‌کننده">{r.recordedByName}</DetailRow>
                  <p className="leading-relaxed">{r.description}</p>
                </ExpandableCard>
              ))}
            </div>
          )}
          {visible.length > 10 && (
            <div className="mt-3 bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <Pagination {...pg} onChange={pg.setPage} />
            </div>
          )}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">ثبت مورد رفتاری یا انضباطی</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4 overflow-y-auto">
              <div className="flex gap-2">
                {([false, true] as const).map((g) => (
                  <button
                    type="button"
                    key={String(g)}
                    onClick={() => setGroupMode(g)}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold ${groupMode === g ? 'bg-teal-800 text-white' : 'bg-slate-100 text-slate-700'}`}
                  >
                    {g ? 'گروهی (چند دانش‌آموز)' : 'یک دانش‌آموز'}
                  </button>
                ))}
              </div>

              {!groupMode ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">دانش‌آموز *</label>
                  <select
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    {scopedStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} — {s.unitName}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <select
                      value={groupClassId}
                      onChange={(e) => setGroupClassId(e.target.value)}
                      className="flex-1 text-xs p-2 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="all">همه دانش‌آموزان</option>
                      {classes
                        .filter((c) => scopedStudents.some((s) => s.enrolledClassIds.includes(c.id)))
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            کلاس: {c.title}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const ids = scopedStudents
                          .filter((s) => groupClassId === 'all' || s.enrolledClassIds.includes(groupClassId))
                          .map((s) => s.id);
                        setSelectedIds((prev) => (ids.every((id) => prev.includes(id)) ? prev.filter((id) => !ids.includes(id)) : Array.from(new Set([...prev, ...ids]))));
                      }}
                      className="px-3 py-2 text-xs font-semibold text-teal-800 bg-teal-50 rounded-lg hover:bg-teal-100 whitespace-nowrap"
                    >
                      انتخاب / لغو همه
                    </button>
                  </div>
                  <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2 rounded-lg border border-slate-200">
                    {scopedStudents
                      .filter((s) => groupClassId === 'all' || s.enrolledClassIds.includes(groupClassId))
                      .map((s) => (
                        <label
                          key={s.id}
                          className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer ${
                            selectedIds.includes(s.id) ? 'bg-teal-50 border-teal-300 text-teal-900' : 'border-slate-200 text-slate-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(s.id)}
                            onChange={() =>
                              setSelectedIds((prev) => (prev.includes(s.id) ? prev.filter((id) => id !== s.id) : [...prev, s.id]))
                            }
                          />
                          {s.fullName}
                        </label>
                      ))}
                  </div>
                  <p className="text-[11px] text-slate-500">{selectedIds.length.toLocaleString('fa-IR')} دانش‌آموز انتخاب شده است؛ همین مورد برای همه‌ی آن‌ها ثبت می‌شود.</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">نوع</label>
                  <select
                    value={kind}
                    onChange={(e) => handleKindChange(e.target.value as BehaviorKind)}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="positive">رفتار مثبت</option>
                    <option value="negative">مورد انضباطی</option>
                    <option value="note">یادداشت مربی (داخلی)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">تاریخ</label>
                  <JalaliDateInput value={date} onChange={setDate} />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">دسته‌بندی *</label>
                <SelectWithOther
                  value={category}
                  onChange={setCategory}
                  options={CATEGORIES[kind].map((c) => ({ value: c, label: c }))}
                />
              </div>

              {kind === 'negative' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">شدت</label>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(Number(e.target.value) as 1 | 2 | 3)}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value={1}>کم</option>
                    <option value={2}>متوسط</option>
                    <option value={3}>جدی</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">شرح *</label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                  placeholder="شرح دقیق و بی‌طرفانه‌ی مورد..."
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <p className="text-[11px] font-semibold text-slate-600">اطلاع‌رسانی فوری (اختیاری)</p>
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input type="checkbox" checked={notifyParent} onChange={(e) => setNotifyParent(e.target.checked)} />
                  ارسال پیام به ولی دانش‌آموز
                </label>
                {currentUser.role === 'coach' && (
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input type="checkbox" checked={notifyManager} onChange={(e) => setNotifyManager(e.target.checked)} />
                    گزارش به مدیر واحد
                  </label>
                )}
              </div>

              {error && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">{error}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  انصراف
                </button>
                <button type="submit" className="px-5 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700">
                  ثبت
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
