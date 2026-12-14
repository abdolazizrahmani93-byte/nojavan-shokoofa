import React, { useState } from 'react';
import { useAppStore } from '../../store';
import { Student, UserRole } from '../../types';
import { X, KeyRound, CheckCircle2 } from 'lucide-react';

/**
 * ساخت حساب کاربری دانش‌آموز و ولی توسط مدیر واحد.
 * نام کاربری = کد ملی، با رمز موقت؛ کاربر در اولین ورود باید رمز شخصی تعیین کند.
 */
export const StudentAccountsModal: React.FC<{ student: Student; onClose: () => void }> = ({ student, onClose }) => {
  const { users, createUserAccount } = useAppStore();
  const studentAccount = users.find((u) => u.role === 'student' && u.studentId === student.id);
  const parentAccount = users.find((u) => u.role === 'parent' && !!student.parentId && u.parentId === student.parentId);

  const [role, setRole] = useState<UserRole | null>(null);
  const [fullName, setFullName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [phone, setPhone] = useState('');
  const [tempPassword, setTempPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const start = (r: UserRole) => {
    setRole(r);
    setMsg(null);
    if (r === 'student') {
      setFullName(student.fullName);
      setNationalId(student.nationalId || '');
      setPhone(student.phone || '');
    } else {
      setFullName(student.parentName || '');
      setNationalId('');
      setPhone(student.parentPhone || '');
    }
    setTempPassword('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!role) return;
    setBusy(true);
    const res = await createUserAccount({
      fullName,
      nationalId,
      phone,
      role,
      unitId: student.unitId,
      unitName: student.unitName,
      studentId: role === 'student' ? student.id : undefined,
      parentId: role === 'parent' ? student.parentId : undefined,
      tempPassword,
    });
    setBusy(false);
    setMsg({ ok: res.success, text: res.success ? 'حساب ساخته شد. نام کاربری (کد ملی) و رمز موقت را به صورت حضوری یا پیامکی به کاربر بدهید.' : res.message });
    if (res.success) setRole(null);
  };

  const Row: React.FC<{ label: string; exists: boolean; name?: string; r: UserRole }> = ({ label, exists, name, r }) => (
    <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200">
      <div>
        <p className="text-xs font-bold text-slate-800">{label}</p>
        <p className="text-[11px] text-slate-500">{exists ? `حساب دارد${name ? ` (${name})` : ''}` : 'هنوز حساب ندارد'}</p>
      </div>
      {exists ? (
        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
      ) : (
        <button onClick={() => start(r)} className="px-3 py-1.5 rounded-lg bg-teal-800 text-white text-[11px] font-bold hover:bg-teal-700">
          ساخت حساب
        </button>
      )}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50" dir="rtl">
      <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-teal-800" />
            <h3 className="text-sm font-bold text-slate-900">حساب‌های کاربری: {student.fullName}</h3>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md" aria-label="بستن">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 space-y-3 overflow-y-auto">
          <Row label="حساب دانش‌آموز" exists={!!studentAccount} name={studentAccount?.fullName} r="student" />
          <Row label="حساب ولی" exists={!!parentAccount} name={parentAccount?.fullName} r="parent" />

          {msg && (
            <div className={`p-3 rounded-lg text-xs ${msg.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}`}>
              {msg.text}
            </div>
          )}

          {role && (
            <form onSubmit={submit} className="space-y-3 pt-3 border-t border-slate-200">
              <p className="text-xs font-bold text-slate-800">ساخت حساب {role === 'student' ? 'دانش‌آموز' : 'ولی'}</p>
              <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="نام و نام خانوادگی" className="w-full text-xs p-2.5 rounded-lg border border-slate-300" />
              <input required value={nationalId} onChange={(e) => setNationalId(e.target.value)} placeholder="کد ملی (نام کاربری)" inputMode="numeric" dir="ltr" className="w-full text-xs p-2.5 rounded-lg border border-slate-300" />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="شماره همراه (برای بازیابی رمز)" inputMode="tel" dir="ltr" className="w-full text-xs p-2.5 rounded-lg border border-slate-300" />
              <input required value={tempPassword} onChange={(e) => setTempPassword(e.target.value)} placeholder="رمز موقت (حداقل ۸ نویسه)" dir="ltr" className="w-full text-xs p-2.5 rounded-lg border border-slate-300" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRole(null)} className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg">
                  انصراف
                </button>
                <button type="submit" disabled={busy} className="px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700 disabled:opacity-60">
                  {busy ? 'در حال ساخت...' : 'ساخت حساب'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
