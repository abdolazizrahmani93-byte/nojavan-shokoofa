/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useAppStore } from '../../store';
import { Student, StudentHealth } from '../../types';
import { isValidEmail, isValidIranMobile } from '../../utils/validators';
import { HeartPulse, Edit2, X, Phone, ShieldAlert } from 'lucide-react';

/**
 * پرونده سلامت و تماس اضطراری (محرمانه)
 * مشاهده: مدیر واحد، مسئول شاخه، مدیر فنی، مربیان و ولی
 * ویرایش: ولی، مدیر واحد، مسئول شاخه
 */
export const StudentHealthCard: React.FC<{ student: Student }> = ({ student }) => {
  const { currentUser, updateStudentHealth } = useAppStore();

  const canView = ['unit_manager', 'coach', 'parent'].includes(currentUser.role);
  const canEdit = ['unit_manager', 'parent'].includes(currentUser.role);

  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState<StudentHealth>({});
  const [parentEmail, setParentEmail] = useState('');
  const [error, setError] = useState('');

  if (!canView) return null;

  const h = student.health || {};
  const hasAny = Object.values(h).some((v) => !!v && v !== h.updatedAt);

  const open = () => {
    setForm({ ...h });
    setParentEmail(student.parentEmail || '');
    setError('');
    setIsOpen(true);
  };

  const set = (k: keyof StudentHealth, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.emergencyContactPhone && !isValidIranMobile(form.emergencyContactPhone)) {
      setError('شماره تماس اضطراری معتبر نیست (مثال: 09121234567).');
      return;
    }
    if (form.secondGuardianPhone && !isValidIranMobile(form.secondGuardianPhone)) {
      setError('شماره ولی دوم معتبر نیست.');
      return;
    }
    if (parentEmail.trim() && !isValidEmail(parentEmail)) {
      setError('قالب ایمیل ولی معتبر نیست.');
      return;
    }
    updateStudentHealth(student.id, form, parentEmail);
    setIsOpen(false);
  };

  const Row: React.FC<{ label: string; value?: string }> = ({ label, value }) => (
    <div>
      <p className="text-[11px] text-slate-400">{label}</p>
      <p className="text-xs font-semibold text-slate-800 leading-relaxed">{value || '—'}</p>
    </div>
  );

  const field = (label: string, key: keyof StudentHealth, opts?: { ltr?: boolean; area?: boolean }) => (
    <div>
      <label className="block text-xs font-semibold text-slate-700 mb-1">{label}</label>
      {opts?.area ? (
        <textarea
          rows={2}
          value={(form[key] as string) || ''}
          onChange={(e) => set(key, e.target.value)}
          className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
        />
      ) : (
        <input
          value={(form[key] as string) || ''}
          onChange={(e) => set(key, e.target.value)}
          dir={opts?.ltr ? 'ltr' : 'rtl'}
          className={`w-full text-xs p-2.5 rounded-lg border border-slate-300 ${opts?.ltr ? 'font-mono' : ''}`}
        />
      )}
    </div>
  );

  return (
    <div className="no-print bg-white rounded-2xl border border-rose-100 overflow-hidden">
      <div className="px-5 py-3 bg-rose-50/60 border-b border-rose-100 flex items-center justify-between">
        <h3 className="text-sm font-bold text-rose-900 flex items-center gap-2">
          <HeartPulse className="w-4 h-4" />
          سلامت و تماس اضطراری
          <span className="text-[10px] font-normal text-rose-600 flex items-center gap-1">
            <ShieldAlert className="w-3 h-3" />
            محرمانه
          </span>
        </h3>
        {canEdit && (
          <button onClick={open} className="flex items-center gap-1.5 text-xs font-semibold text-rose-800 hover:text-rose-950">
            <Edit2 className="w-3.5 h-3.5" />
            {hasAny ? 'ویرایش' : 'ثبت اطلاعات'}
          </button>
        )}
      </div>

      {!hasAny ? (
        <p className="p-5 text-xs text-slate-500">
          اطلاعات سلامت ثبت نشده است. ثبت آلرژی، بیماری و شماره تماس اضطراری برای اردوها و کلاس‌ها ضروری است.
        </p>
      ) : (
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Row label="آلرژی‌ها" value={h.allergies} />
          <Row label="بیماری‌ها یا شرایط خاص" value={h.medicalConditions} />
          <Row label="داروهای مصرفی" value={h.medications} />
          <Row label="گروه خونی" value={h.bloodType} />
          <div>
            <p className="text-[11px] text-slate-400">تماس اضطراری</p>
            <p className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
              {h.emergencyContactName || '—'}
              {h.emergencyContactRelation ? ` (${h.emergencyContactRelation})` : ''}
              {h.emergencyContactPhone && (
                <a href={`tel:${h.emergencyContactPhone}`} className="flex items-center gap-1 text-teal-700 font-mono" dir="ltr">
                  <Phone className="w-3 h-3" />
                  {h.emergencyContactPhone}
                </a>
              )}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">ولی دوم</p>
            <p className="text-xs font-semibold text-slate-800">
              {h.secondGuardianName || '—'} {h.secondGuardianPhone && <span className="font-mono" dir="ltr">{h.secondGuardianPhone}</span>}
            </p>
          </div>
          <div className="sm:col-span-2">
            <Row label="توضیحات تکمیلی" value={h.healthNotes} />
          </div>
          {h.updatedAt && <p className="sm:col-span-2 text-[10px] text-slate-400">آخرین به‌روزرسانی: {h.updatedAt}</p>}
        </div>
      )}

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">اطلاعات سلامت: {student.fullName}</h3>
              <button onClick={() => setIsOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4 overflow-y-auto">
              {field('آلرژی‌ها (دارویی، غذایی، ...)', 'allergies', { area: true })}
              {field('بیماری‌ها یا شرایط خاص', 'medicalConditions', { area: true })}
              {field('داروهای مصرفی', 'medications', { area: true })}
              {field('گروه خونی', 'bloodType')}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {field('نام تماس اضطراری', 'emergencyContactName')}
                {field('نسبت', 'emergencyContactRelation')}
                {field('شماره تماس اضطراری', 'emergencyContactPhone', { ltr: true })}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {field('نام ولی دوم', 'secondGuardianName')}
                {field('شماره ولی دوم', 'secondGuardianPhone', { ltr: true })}
              </div>
              {field('توضیحات تکمیلی', 'healthNotes', { area: true })}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ایمیل ولی (برای اطلاع‌رسانی)</label>
                <input
                  type="email"
                  value={parentEmail}
                  onChange={(e) => setParentEmail(e.target.value)}
                  dir="ltr"
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
              </div>
              {error && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">{error}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setIsOpen(false)} className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg">
                  انصراف
                </button>
                <button type="submit" className="px-5 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700">
                  ذخیره
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
