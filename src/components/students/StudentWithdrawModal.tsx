import React, { useState } from 'react';
import { useAppStore } from '../../store';
import { Student } from '../../types';
import { todayJalali, formatJalali } from '../../utils/jalaliCalendar';
import { JalaliDateInput } from '../common/JalaliDateInput';

/**
 * صدور حکم اخراج (غیرفعال‌سازی) دانش‌آموز توسط مدیر واحد، یا بازگرداندن او.
 * پرونده و سوابق حفظ می‌شود؛ فقط وضعیت پرونده و حساب ورود دانش‌آموز غیرفعال می‌گردد.
 */
export const StudentWithdrawModal: React.FC<{ student: Student; onClose: () => void }> = ({ student, onClose }) => {
  const { currentUser, users, students, updateStudent, updateUserProfile } = useAppStore();
  const isWithdrawn = student.status === 'withdrawn';
  const [reason, setReason] = useState('');
  const [date, setDate] = useState(() => { const t = todayJalali(); return formatJalali(t.jy, t.jm, t.jd); });
  const [alsoParent, setAlsoParent] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const studentAccount = users.find((u) => u.role === 'student' && u.studentId === student.id);
  const parentAccount = student.parentId ? users.find((u) => u.role === 'parent' && u.parentId === student.parentId) : undefined;
  // ولی فقط وقتی غیرفعال می‌شود که فرزند فعال دیگری در سامانه نداشته باشد
  const parentHasOtherActive = students.some(
    (s) => s.id !== student.id && s.parentId && s.parentId === student.parentId && s.status === 'active'
  );

  const setAccount = async (id: string | undefined, status: 'active' | 'inactive') => {
    if (!id) return true;
    const r = await updateUserProfile(id, { status });
    if (!r.success) setError(r.message);
    return r.success;
  };

  const withdraw = async () => {
    if (!reason.trim()) return setError('علت حکم را بنویسید.');
    setBusy(true);
    setError('');
    updateStudent(student.id, {
      status: 'withdrawn',
      withdrawal: { date, reason: reason.trim(), byName: currentUser.fullName },
    });
    let ok = await setAccount(studentAccount?.id, 'inactive');
    if (ok && alsoParent && parentAccount && !parentHasOtherActive) ok = await setAccount(parentAccount.id, 'inactive');
    setBusy(false);
    if (ok) onClose();
  };

  const reinstate = async () => {
    setBusy(true);
    setError('');
    updateStudent(student.id, { status: 'active', withdrawal: undefined });
    let ok = await setAccount(studentAccount?.id, 'active');
    if (ok && parentAccount && parentAccount.status !== 'active') ok = await setAccount(parentAccount.id, 'active');
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">
            {isWithdrawn ? 'بازگرداندن دانش‌آموز' : 'صدور حکم اخراج'}: {student.fullName}
          </h3>
        </div>

        <div className="p-6 space-y-4">
          {isWithdrawn ? (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed space-y-1">
              <p>تاریخ حکم: {student.withdrawal?.date || '—'}</p>
              <p>علت: {student.withdrawal?.reason || '—'}</p>
              <p>صادرکننده: {student.withdrawal?.byName || '—'}</p>
              <p className="pt-1 text-emerald-800">با بازگرداندن، پرونده و حساب ورود دانش‌آموز (و ولی) دوباره فعال می‌شود.</p>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">تاریخ حکم</label>
                <JalaliDateInput value={date} onChange={setDate} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">علت حکم *</label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-teal-700"
                  placeholder="مثلاً غیبت‌های مکرر بدون عذر موجه"
                />
              </div>
              {parentAccount && !parentHasOtherActive && (
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input type="checkbox" checked={alsoParent} onChange={(e) => setAlsoParent(e.target.checked)} />
                  حساب ولی هم غیرفعال شود
                </label>
              )}
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 leading-relaxed">
                پرونده، کارنامه‌ها و سوابق دانش‌آموز حذف نمی‌شود؛ فقط وضعیت او «اخراجی» و حساب ورودش غیرفعال می‌شود و هر زمان قابل بازگرداندن است.
              </div>
            </>
          )}
          {error && <p className="text-xs text-rose-700 bg-rose-50 rounded-lg p-2">{error}</p>}
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg">
            انصراف
          </button>
          {isWithdrawn ? (
            <button onClick={reinstate} disabled={busy} className="px-4 py-2 bg-emerald-700 text-white text-xs font-bold rounded-lg hover:bg-emerald-600 disabled:opacity-60">
              بازگرداندن دانش‌آموز
            </button>
          ) : (
            <button onClick={withdraw} disabled={busy} className="px-4 py-2 bg-rose-700 text-white text-xs font-bold rounded-lg hover:bg-rose-600 disabled:opacity-60">
              ثبت حکم اخراج
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
