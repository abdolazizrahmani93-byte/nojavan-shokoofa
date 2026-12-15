/**
 * ویرایش کامل حساب کاربری توسط مدیر سامانه (همه نقش‌ها) و ساخت حساب جدید با هر نقش.
 * نام، نقش، واحد، وضعیت، تلفن، ایمیل، پیوند پرونده (دانش‌آموز/ولی/مربی)، کد ملی و رمز.
 */
import React, { useMemo, useState } from 'react';
import { X, Save, UserPlus } from 'lucide-react';
import { useAppStore, PASSWORD_MIN_LENGTH } from '../../store';
import type { User, UserRole } from '../../types';

export const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'system_admin', label: 'مدیر کل سامانه' },
  { value: 'social_deputy', label: 'معاونت اجتماعی' },
  { value: 'branch_lead', label: 'شاخه دانش‌آموزی' },
  { value: 'unit_manager', label: 'مدیر واحد' },
  { value: 'coach', label: 'مربی' },
  { value: 'student', label: 'دانش‌آموز' },
  { value: 'parent', label: 'والدین' },
];

const UNIT_ROLES: UserRole[] = ['unit_manager', 'coach', 'student', 'parent'];

interface Props {
  user: User | null; // null = ساخت حساب جدید
  onClose: () => void;
}

const field = 'w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white focus:border-teal-700 focus:outline-hidden';
const labelCls = 'block text-xs font-semibold text-slate-700 mb-1';

export const AdminUserEditor: React.FC<Props> = ({ user, onClose }) => {
  const { currentUser, orgNodes, students, coaches, updateUserProfile, updateUserCredentials, createUserAccount } = useAppStore();
  const isNew = !user;
  const isSelf = user?.id === currentUser.id;

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [role, setRole] = useState<UserRole>(user?.role || 'social_deputy');
  const [unitId, setUnitId] = useState(user?.unitId || '');
  const [status, setStatus] = useState<User['status']>(user?.status || 'active');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [studentId, setStudentId] = useState(user?.studentId || '');
  const [parentId, setParentId] = useState(user?.parentId || '');
  const [coachId, setCoachId] = useState(user?.coachId || '');
  const [nationalId, setNationalId] = useState(user?.username || user?.nationalId || '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const units = useMemo(() => orgNodes.filter((n) => n.type === 'unit'), [orgNodes]);
  const parentOptions = useMemo(() => {
    const map = new Map<string, string>();
    students.forEach((s: any) => {
      if (s.parentId && !map.has(s.parentId)) map.set(s.parentId, `ولیِ ${s.fullName || s.name || s.id}`);
    });
    return [...map.entries()];
  }, [students]);

  const needsUnit = UNIT_ROLES.includes(role) && role !== 'student' && role !== 'parent';

  const save = async () => {
    setError('');
    if (!fullName.trim()) return setError('نام و نام خانوادگی را وارد کنید.');
    if (role === 'student' && !studentId) return setError('برای نقش دانش‌آموز، پرونده دانش‌آموز را انتخاب کنید.');
    if (role === 'parent' && !parentId) return setError('برای نقش ولی، ولیِ مربوط را انتخاب کنید.');
    if (password && password.length < PASSWORD_MIN_LENGTH) return setError(`رمز باید حداقل ${PASSWORD_MIN_LENGTH} نویسه باشد.`);
    const unitName = units.find((u) => u.id === unitId)?.title || '';
    setBusy(true);
    try {
      if (isNew) {
        if (!password) return setError('رمز موقت را وارد کنید.');
        const res = await createUserAccount({
          fullName: fullName.trim(),
          nationalId: nationalId.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          role,
          unitId: needsUnit ? unitId || undefined : undefined,
          unitName: needsUnit ? unitName || undefined : undefined,
          coachId: role === 'coach' ? coachId || undefined : undefined,
          studentId: role === 'student' ? studentId : undefined,
          parentId: role === 'parent' ? parentId : undefined,
          tempPassword: password,
        });
        if (!res.success) return setError(res.message);
        onClose();
        return;
      }

      // فقط فیلدهای تغییرکرده فرستاده می‌شوند
      const u = user!;
      const updates: Partial<User> = {};
      if (fullName.trim() !== u.fullName) updates.fullName = fullName.trim();
      if (role !== u.role) updates.role = role;
      if (needsUnit && unitId !== (u.unitId || '')) {
        updates.unitId = unitId || undefined;
        updates.unitName = unitName || undefined;
      }
      if (status !== u.status) updates.status = status;
      if (phone.trim() !== (u.phone || '')) updates.phone = phone.trim();
      if (email.trim() !== (u.email || '')) updates.email = email.trim();
      if (role === 'student' && studentId !== (u.studentId || '')) updates.studentId = studentId;
      if (role === 'parent' && parentId !== (u.parentId || '')) updates.parentId = parentId;
      if (role === 'coach' && coachId !== (u.coachId || '')) updates.coachId = coachId;

      if (Object.keys(updates).length) {
        const res = await updateUserProfile(u.id, updates);
        if (!res.success) return setError(res.message);
      }
      const idChanged = nationalId.trim() && nationalId.trim() !== (u.username || u.nationalId || '');
      if (!isSelf && (idChanged || password)) {
        const res = await updateUserCredentials(u.id, nationalId.trim() || u.username, password || undefined);
        if (!res.success) return setError(res.message);
      }
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end sm:items-center justify-center p-0 sm:p-4" dir="rtl" onClick={onClose}>
      <div
        className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 sticky top-0 bg-white">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            {isNew ? <UserPlus className="w-4 h-4 text-teal-700" /> : <Save className="w-4 h-4 text-teal-700" />}
            {isNew ? 'ساخت حساب جدید' : `ویرایش حساب: ${user!.fullName}`}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500" aria-label="بستن">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div>
            <label className={labelCls}>نام و نام خانوادگی *</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} className={field} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>نقش *</label>
              <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} disabled={isSelf} className={field}>
                {(isNew ? ROLE_OPTIONS.filter((r) => r.value === 'social_deputy') : ROLE_OPTIONS).map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
              {isSelf && <p className="text-[12px] text-slate-500 mt-1">نقش حساب خودتان قابل تغییر نیست.</p>}
              {isNew && <p className="text-[12px] text-slate-500 mt-1">مسئول فنی فقط معاونت اجتماعی را تعیین می‌کند؛ بقیه حساب‌ها را هر سطح برای زیرمجموعه خودش می‌سازد.</p>}
            </div>
            <div>
              <label className={labelCls}>وضعیت</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as User['status'])} disabled={isSelf || isNew} className={field}>
                <option value="active">فعال</option>
                <option value="suspended">معلق</option>
                <option value="inactive">غیرفعال</option>
              </select>
            </div>
          </div>

          {needsUnit && (
            <div>
              <label className={labelCls}>واحد</label>
              <select value={unitId} onChange={(e) => setUnitId(e.target.value)} className={field}>
                <option value="">— بدون واحد —</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {role === 'student' && (
            <div>
              <label className={labelCls}>پرونده دانش‌آموز *</label>
              <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className={field}>
                <option value="">— انتخاب کنید —</option>
                {students.map((s: any) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName || s.name || s.id}
                  </option>
                ))}
              </select>
              <p className="text-[12px] text-slate-500 mt-1">واحد دانش‌آموز از روی پرونده‌اش تعیین می‌شود.</p>
            </div>
          )}

          {role === 'parent' && (
            <div>
              <label className={labelCls}>ولیِ کدام دانش‌آموز *</label>
              <select value={parentId} onChange={(e) => setParentId(e.target.value)} className={field}>
                <option value="">— انتخاب کنید —</option>
                {parentOptions.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {role === 'coach' && (
            <div>
              <label className={labelCls}>پرونده مربی</label>
              <select value={coachId} onChange={(e) => setCoachId(e.target.value)} className={field}>
                <option value="">— بدون پیوند —</option>
                {coaches.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName || c.name || c.id}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>شماره همراه</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" placeholder="09121234567" className={field} />
            </div>
            <div>
              <label className={labelCls}>ایمیل</label>
              <input value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" className={field} />
            </div>
          </div>

          <div className="pt-3 border-t border-dashed border-slate-200 grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>کد ملی (نام کاربری){isNew && ' *'}</label>
              <input value={nationalId} onChange={(e) => setNationalId(e.target.value)} disabled={isSelf} dir="ltr" className={`${field} font-mono`} />
            </div>
            <div>
              <label className={labelCls}>{isNew ? 'رمز موقت *' : 'رمز جدید'}</label>
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isSelf}
                dir="ltr"
                placeholder={isNew ? '' : 'خالی = بدون تغییر'}
                className={`${field} font-mono`}
              />
            </div>
            {isSelf && (
              <p className="col-span-2 text-[12px] text-slate-500">رمز خودتان را از بخش «حساب کاربری» تغییر دهید.</p>
            )}
          </div>

          {error && <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">{error}</div>}
        </div>

        <div className="flex gap-2 px-5 py-4 border-t border-slate-100 bg-slate-50 sticky bottom-0">
          <button
            onClick={save}
            disabled={busy}
            className="tap flex-1 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold disabled:opacity-60"
          >
            {busy ? 'در حال ذخیره…' : isNew ? 'ساخت حساب' : 'ذخیره تغییرات'}
          </button>
          <button onClick={onClose} className="tap px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold">
            انصراف
          </button>
        </div>
      </div>
    </div>
  );
};
