/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useAppStore } from '../../store';
import { Lock, AlertCircle, CheckCircle2, LogOut } from 'lucide-react';

/**
 * مودال اجباری تعیین رمز شخصی
 * وقتی حساب با «رمز موقت» ساخته شده باشد، کاربر تا زمانی که رمز شخصی تعیین نکند
 * نمی‌تواند از سامانه استفاده کند.
 */
export const ForcePasswordChangeModal: React.FC = () => {
  const { currentUser, changeOwnPassword, logout } = useAppStore();
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [error, setError] = useState('');
  // همه هوک‌ها باید قبل از هر return شرطی صدا زده شوند
  const [busy, setBusy] = useState(false);

  if (!currentUser.mustChangePassword) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPass.length < 8) {
      setError('رمز عبور جدید باید حداقل ۸ نویسه باشد.');
      return;
    }
    if (currentUser.password && newPass === currentUser.password) {
      setError('رمز جدید نباید با رمز موقت یکسان باشد.');
      return;
    }
    if (newPass !== confirmPass) {
      setError('رمز جدید و تکرار آن یکسان نیستند.');
      return;
    }
    setBusy(true);
    const res = await changeOwnPassword(currentUser.id, newPass);
    setBusy(false);
    if (!res.success) setError(res.message);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm" dir="rtl">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">تعیین رمز عبور شخصی</h3>
            <p className="text-xs text-slate-500">{currentUser.fullName}</p>
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed mb-4">
          حساب شما با یک رمز موقت ساخته شده است. برای ادامه، یک رمز عبور شخصی تعیین کنید که فقط خودتان بدانید.
        </p>

        {error && (
          <div className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            placeholder="رمز عبور جدید (حداقل ۸ نویسه)"
            autoComplete="new-password"
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-800"
            dir="ltr"
          />
          <input
            type="password"
            value={confirmPass}
            onChange={(e) => setConfirmPass(e.target.value)}
            placeholder="تکرار رمز عبور جدید"
            autoComplete="new-password"
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-teal-800"
            dir="ltr"
          />
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-teal-800 hover:bg-teal-900 text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              ثبت رمز شخصی
            </button>
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              خروج
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
