/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { todayJalali, toFaDigits } from '../utils/jalaliCalendar';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import { ExpandableCard } from '../components/common/DrillDown';
import React, { useState } from 'react';
import { PageIcon } from '../components/common/PageKit';
import { useAppStore } from '../store';
import { AcademicYear } from '../types';
import {
  CalendarDays,
  Plus,
  CheckCircle2,
  Lock,
  Clock,
  History,
  Archive,
  AlertCircle,
  X,
} from 'lucide-react';

// سال تحصیلی از مهر شروع می‌شود: از مهر به بعد سال جاری، پیش از آن سال قبل
const _t = todayJalali();
const defaultYearStart = _t.jm >= 7 ? _t.jy : _t.jy - 1;

export const AcademicYearsView: React.FC = () => {
  const {
    academicYears,
    selectedAcademicYearId,
    setSelectedAcademicYearId,
    addAcademicYear,
    setAcademicYearStatus,
    students,
    classes,
    currentUser,
  } = useAppStore();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(toFaDigits(`${defaultYearStart}/07/01`));
  const [endDate, setEndDate] = useState(toFaDigits(`${defaultYearStart + 1}/03/31`));

  const canManage = ['system_admin', 'social_deputy', 'branch_lead'].includes(currentUser.role);
  // فعال‌سازی و بستن سال تحصیلی فقط در اختیار مسئول شاخه دانش‌آموزی است
  const canChangeStatus = currentUser.role === 'branch_lead';

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    addAcademicYear({
      title,
      startDate,
      endDate,
      status: 'closing',
      isDefault: false,
    });

    setIsAddModalOpen(false);
    setTitle('');
  };

  const statusLabels = {
    active: 'جاری و فعال',
    closing: 'در حال برنامه‌ریزی / بستن',
    closed: 'بسته شده و بایگانی تاریخی',
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <h1 className="text-lg font-bold text-slate-900">مدیریت سال‌های تحصیلی و دوره‌های تربیتی</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            حفظ دائمی سوابق گذشته، تعیین سال جاری سامانه و انتقال دانش‌آموزان بدون تکرار پرونده.
          </p>
        </div>

        {canManage && (
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            تعریف دوره تحصیلی جدید
          </button>
        )}
      </div>

      {/* Academic Years List */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
        {academicYears.map((year) => {
          const isSelected = selectedAcademicYearId === year.id;
          const isActive = year.status === 'active';
          const isClosed = year.status === 'closed';

          return (
            <ExpandableCard
              key={year.id}
              avatar={
                <span className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${isActive ? 'bg-teal-100 text-teal-700' : 'bg-slate-100 text-slate-500'}`}>
                  <CalendarDays className="w-5 h-5" />
                </span>
              }
              title={year.title}
              subtitle={`${year.startDate} تا ${year.endDate}${isSelected ? ' · در حال نمایش' : ''}`}
              badge={
                <span className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${isActive ? 'bg-emerald-100 text-emerald-800' : isClosed ? 'bg-slate-100 text-slate-600' : 'bg-amber-100 text-amber-800'}`}>
                  {statusLabels[year.status]}
                </span>
              }
            >
              <div>
                <div className="py-4 space-y-2 text-xs text-slate-600 font-mono tabular-nums">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-sans">تاریخ شروع:</span>
                    <span>{year.startDate}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-sans">تاریخ پایان:</span>
                    <span>{year.endDate}</span>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-600 space-y-1">
                  <p>
                    متربیان ثبت‌نامی: <span className="font-bold text-slate-900 tabular-nums">{students.length} نفر</span>
                  </p>
                  <p>
                    کلاس‌های فعال: <span className="font-bold text-slate-900 tabular-nums">{classes.length} کارگاه</span>
                  </p>
                </div>
              </div>

              {canChangeStatus && (
                <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  {!isActive && (
                    <button
                      onClick={() => setAcademicYearStatus(year.id, 'active')}
                      className="px-3 py-1.5 bg-teal-800 hover:bg-teal-700 text-white rounded-lg text-xs font-bold transition-colors"
                    >
                      فعال‌سازی به عنوان سال جاری
                    </button>
                  )}

                  {!isClosed && (
                    <button
                      onClick={() => setAcademicYearStatus(year.id, 'closed')}
                      className="px-3 py-1.5 border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-medium transition-colors"
                    >
                      بستن سال تحصیلی
                    </button>
                  )}
                </div>
              )}
            </ExpandableCard>
          );
        })}
      </div>

      {/* Add Year Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">تعریف سال تحصیلی جدید</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">عنوان سال تحصیلی *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: سال تحصیلی ۱۴۰۴ - ۱۴۰۵"
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">تاریخ شروع</label>
                  <JalaliDateInput value={startDate} onChange={setStartDate} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">تاریخ پایان</label>
                  <JalaliDateInput value={endDate} onChange={setEndDate} />
                </div>
              </div>

              <div className="p-3 bg-teal-50 border border-teal-100 rounded-lg text-xs text-teal-900 leading-relaxed">
                با ایجاد سال جدید، پرونده‌های دانش‌آموزان و مربیان حفظ شده و امکان ثبت‌نام مجدد در دوره‌های جدید فراهم می‌گردد.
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
                  ثبت سال تحصیلی
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
