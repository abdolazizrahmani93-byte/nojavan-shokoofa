import React, { useState } from 'react';
import { Plus, UserCog, Phone, Power, Trash2 } from 'lucide-react';
import { useAppStore, PASSWORD_MIN_LENGTH } from '../../store';
import { nationalIdProblem, isValidIranMobile } from '../../utils/validators';

/**
 * تعیین مسئول شاخه دانش‌آموزی توسط معاونت اجتماعی.
 * حساب جدید ساخته می‌شود و (در صورت تمایل) مسئول قبلی غیرفعال می‌گردد.
 */
export const BranchLeadPanel: React.FC = () => {
  const { users, orgNodes, createUserAccount, updateUserProfile, updateOrgNode, deleteUserAccount } = useAppStore();
  const leads = users.filter((u) => u.role === 'branch_lead');
  const branchNode = orgNodes.find((n) => n.type === 'branch');

  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [phone, setPhone] = useState('');
  const [tempPass, setTempPass] = useState('');
  const [deactivateOld, setDeactivateOld] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setFullName('');
    setNationalId('');
    setPhone('');
    setTempPass('');
    setDeactivateOld(true);
    setError('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim()) return setError('نام و نام خانوادگی را وارد کنید.');
    const idErr = nationalIdProblem(nationalId);
    if (idErr) return setError(idErr);
    if (!isValidIranMobile(phone)) return setError('شماره همراه معتبر نیست (مثال: 09121234567).');
    if (tempPass.length < PASSWORD_MIN_LENGTH)
      return setError(`رمز موقت باید حداقل ${PASSWORD_MIN_LENGTH.toLocaleString('fa-IR')} نویسه باشد.`);

    setBusy(true);
    const res = await createUserAccount({ fullName: fullName.trim(), nationalId, phone, role: 'branch_lead', tempPassword: tempPass });
    if (!res.success || !res.user) {
      setBusy(false);
      return setError(res.message);
    }
    if (deactivateOld) {
      for (const old of leads.filter((u) => u.status === 'active' && u.id !== res.user!.id)) {
        await updateUserProfile(old.id, { status: 'inactive' });
      }
    }
    if (branchNode) updateOrgNode(branchNode.id, { managerId: res.user.id, managerName: res.user.fullName });
    setBusy(false);
    setOpen(false);
    reset();
    alert(`حساب «${res.user.fullName}» به‌عنوان مسئول شاخه دانش‌آموزی ساخته شد.\nبا کد ملی و رمز موقت وارد می‌شود و در اولین ورود رمز را عوض می‌کند.`);
  };

  const toggleStatus = async (id: string, active: boolean) => {
    const r = await updateUserProfile(id, { status: active ? 'inactive' : 'active' });
    if (!r.success) alert(r.message);
  };

  const remove = async (id: string, name: string) => {
    if (!confirm(`حساب «${name}» به‌طور کامل حذف شود؟\nاین کار برگشت‌پذیر نیست. اگر فقط می‌خواهید دسترسی‌اش قطع شود، «غیرفعال کردن» را بزنید.`)) return;
    const r = await deleteUserAccount(id);
    if (!r.success) return alert(r.message);
    if (branchNode?.managerId === id) updateOrgNode(branchNode.id, { managerId: undefined, managerName: '' });
  };

  const input = 'w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-teal-500';

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="w-9 h-9 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center">
            <UserCog className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900">مسئول شاخه دانش‌آموزی</h2>
            <p className="text-[11px] text-slate-500">تعیین و تغییر مسئول شاخه زیرمجموعه معاونت اجتماعی</p>
          </div>
        </div>
        <button
          onClick={() => {
            reset();
            setOpen(true);
          }}
          className="tap flex items-center gap-1.5 px-3 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700"
        >
          <Plus className="w-4 h-4" />
          {leads.some((u) => u.status === 'active') ? 'تعیین مسئول جدید' : 'تعیین مسئول شاخه'}
        </button>
      </div>

      {leads.length === 0 ? (
        <p className="text-xs text-slate-500 bg-slate-50 rounded-lg p-3">هنوز مسئول شاخه‌ای تعیین نشده است.</p>
      ) : (
        <div className="space-y-2">
          {leads.map((u) => {
            const active = u.status === 'active';
            return (
              <div key={u.id} className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-100 bg-slate-50">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {u.fullName}
                    {!active && <span className="mr-2 px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[10px]">غیرفعال</span>}
                  </p>
                  {u.phone && (
                    <p dir="ltr" className="text-[11px] text-slate-500 font-mono inline-flex items-center gap-1 mt-0.5">
                      <Phone className="w-3 h-3" />
                      {u.phone}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => toggleStatus(u.id, active)}
                  className={`tap shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold ${
                    active ? 'text-rose-700 hover:bg-rose-50' : 'text-emerald-700 hover:bg-emerald-50'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  {active ? 'غیرفعال کردن' : 'فعال کردن'}
                </button>
                <button
                  onClick={() => remove(u.id, u.fullName)}
                  className="tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  حذف
                </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">تعیین مسئول شاخه دانش‌آموزی</h3>
            </div>
            <form onSubmit={submit} className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">نام و نام خانوادگی *</label>
                <input className={input} value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">کد ملی (نام کاربری) *</label>
                <input className={input} dir="ltr" inputMode="numeric" maxLength={10} value={nationalId} onChange={(e) => setNationalId(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">شماره همراه *</label>
                <input className={input} dir="ltr" inputMode="tel" maxLength={11} placeholder="09121234567" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">رمز موقت (حداقل ۸ نویسه) *</label>
                <input className={input} dir="ltr" value={tempPass} onChange={(e) => setTempPass(e.target.value)} />
              </div>
              {leads.some((u) => u.status === 'active') && (
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input type="checkbox" checked={deactivateOld} onChange={(e) => setDeactivateOld(e.target.checked)} />
                  حساب مسئول قبلی غیرفعال شود
                </label>
              )}
              {error && <p className="text-xs text-rose-700 bg-rose-50 rounded-lg p-2">{error}</p>}
              <div className="flex gap-2 justify-end pt-1">
                <button type="button" onClick={() => setOpen(false)} className="tap px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100">
                  انصراف
                </button>
                <button type="submit" disabled={busy} className="tap px-4 py-2 rounded-lg text-xs font-semibold bg-teal-800 text-white hover:bg-teal-700 disabled:opacity-60">
                  {busy ? 'در حال ساخت…' : 'ساخت حساب'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
