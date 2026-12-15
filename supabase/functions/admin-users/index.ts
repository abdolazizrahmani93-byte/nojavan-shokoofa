// مدیریت حساب‌های کاربری (ساخت، ویرایش، تعیین رمز)
// مجوزها (همان قوانین برنامه، با تابع پایگاه داده app_can_manage_account بررسی می‌شود):
//   مدیر کل سامانه (مسئول فنی): همه نقش‌ها (در رابط کاربری فقط معاونت اجتماعی)
//   معاونت اجتماعی: مسئول شاخه دانش‌آموزی و مدیران واحد
//   مسئول شاخه دانش‌آموزی: حساب مدیران واحد
//   مدیر واحد: حساب مربی، دانش‌آموز و ولیِ واحد خودش
import {
  authEmail, callerClient, corsHeaders, fail, json, nationalIdProblem, normalizeMobile, normalizeNationalId,
  passwordProblem, randomId, readJson, serviceClient, str,
} from '../_shared/common.ts';

const ROLES = ['system_admin', 'social_deputy', 'branch_lead', 'unit_manager', 'coach', 'student', 'parent'];

type AppUserRow = {
  id: string; auth_id: string | null; role: string; full_name: string; national_id: string | null;
  phone: string | null; email: string | null; unit_id: string | null; unit_name: string | null;
  student_id: string | null; parent_id: string | null; coach_id: string | null; status: string;
};

const toClientUser = (u: AppUserRow) => ({
  id: u.id, role: u.role, fullName: u.full_name, name: u.full_name, username: u.national_id || '',
  nationalId: u.national_id || '', phone: u.phone || '', email: u.email || undefined,
  unitId: u.unit_id || undefined, unitName: u.unit_name || undefined, studentId: u.student_id || undefined,
  parentId: u.parent_id || undefined, coachId: u.coach_id || undefined, status: u.status,
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return fail('روش درخواست نامعتبر است.', 405);

  const caller = callerClient(req);
  const { data: me, error: meErr } = await caller.rpc('app_me');
  if (meErr || !me || me.status !== 'active') return fail('ابتدا وارد سامانه شوید.', 401);

  const body = await readJson(req);
  if (!body) return fail('درخواست نامعتبر است.');
  const action = str(body.action, 40);
  const admin = serviceClient();

  /** واحد واقعی حساب هدف برای بررسی مجوز (برای دانش‌آموز و ولی از روی پرونده دانش‌آموز) */
  const resolveUnit = async (role: string, unitId: string | null, studentId: string | null, parentId: string | null) => {
    if (role === 'student' && studentId) {
      const { data } = await admin.from('app_records').select('unit_ids').eq('collection', 'students').eq('id', studentId).eq('deleted', false).maybeSingle();
      return (data?.unit_ids as string[] | undefined)?.[0] ?? null;
    }
    if (role === 'parent' && parentId) {
      const { data } = await admin.from('app_records').select('unit_ids').eq('collection', 'students').eq('deleted', false)
        .eq('data->>parentId', parentId).limit(1);
      // اگر پرونده دانش‌آموزِ این ولی هنوز به سرور نرسیده، واحد درخواستی (که دسترسی مدیر به آن بررسی می‌شود)
      return (data?.[0]?.unit_ids as string[] | undefined)?.[0] ?? unitId;
    }
    return unitId;
  };

  const canManage = async (role: string, unit: string | null) => {
    const { data, error } = await caller.rpc('app_can_manage_account', { p_target_role: role, p_target_unit: unit });
    return !error && data === true;
  };

  // ---------- ساخت حساب ----------
  if (action === 'create') {
    const role = str(body.role, 30);
    const fullName = str(body.fullName, 120);
    const nationalId = normalizeNationalId(str(body.nationalId, 20));
    const phone = str(body.phone, 20) ? normalizeMobile(str(body.phone, 20)) : '';
    const email = str(body.email, 200);
    const tempPassword = typeof body.tempPassword === 'string' ? body.tempPassword : '';
    const studentId = str(body.studentId, 100) || null;
    const parentId = str(body.parentId, 100) || null;
    const coachId = str(body.coachId, 100) || null;

    if (!ROLES.includes(role)) return fail('نقش نامعتبر است.');
    if (!fullName) return fail('نام و نام خانوادگی را وارد کنید.');
    const idProblem = nationalIdProblem(nationalId);
    if (idProblem) return fail(idProblem);
    if (str(body.phone, 20) && !phone) return fail('شماره همراه معتبر نیست (مثال: 09121234567).');
    const pwProblem = passwordProblem(tempPassword);
    if (pwProblem) return fail(pwProblem);
    if (role === 'student' && !studentId) return fail('برای حساب دانش‌آموز، پرونده دانش‌آموز را مشخص کنید.');
    if (role === 'parent' && !parentId) return fail('برای حساب ولی، شناسه ولی را مشخص کنید.');

    const unitId = await resolveUnit(role, str(body.unitId, 100) || null, studentId, parentId);
    if (!(await canManage(role, unitId))) return fail('شما مجاز به ساخت این نوع حساب نیستید.', 403);

    const { data: dup } = await admin.from('app_users').select('full_name').eq('national_id', nationalId).maybeSingle();
    if (dup) return fail(`حسابی با این کد ملی قبلاً ثبت شده است (${dup.full_name}).`);

    const { data: created, error: authErr } = await admin.auth.admin.createUser({
      email: authEmail(nationalId), password: tempPassword, email_confirm: true,
    });
    if (authErr || !created?.user) return fail('ساخت حساب ناموفق بود: ' + (authErr?.message || 'خطای نامشخص'), 500);

    const row = {
      id: randomId(`user_${role}`), auth_id: created.user.id, role, full_name: fullName, national_id: nationalId,
      phone: phone || null, email: email || null, unit_id: unitId, unit_name: str(body.unitName, 120) || null,
      student_id: studentId, parent_id: parentId, coach_id: coachId, status: 'active', must_change_password: true,
    };
    const { data: inserted, error: insErr } = await admin.from('app_users').insert(row).select().single();
    if (insErr) {
      await admin.auth.admin.deleteUser(created.user.id);
      return fail('ثبت حساب ناموفق بود: ' + insErr.message, 500);
    }
    return json({ success: true, message: 'حساب کاربری ایجاد شد.', user: toClientUser(inserted as AppUserRow) });
  }

  // ---------- عملیات روی حساب موجود ----------
  const userId = str(body.userId, 100);
  const { data: target } = await admin.from('app_users').select('*').eq('id', userId).maybeSingle();
  if (!target) return fail('حساب کاربری یافت نشد.', 404);
  const t = target as AppUserRow;
  const targetUnit = await resolveUnit(t.role, t.unit_id, t.student_id, t.parent_id);
  // تغییر حساب خود کاربر (عکس، تلفن) از مسیر app_update_own_profile انجام می‌شود، نه اینجا
  if (!(await canManage(t.role, targetUnit))) return fail('شما مجاز به تغییر این حساب نیستید.', 403);

  // ---------- حذف حساب ----------
  // فایل‌های بارگذاری‌شده توسط این حساب (مثل کتابخانه) به حذف‌کننده منتقل می‌شوند تا از بین نروند
  if (action === 'delete') {
    if (t.id === me.id) return fail('نمی‌توانید حساب خودتان را حذف کنید.');
    await admin.from('app_files').update({ owner_id: me.id }).eq('owner_id', t.id);
    const { error: delErr } = await admin.from('app_users').delete().eq('id', t.id);
    if (delErr) return fail('حذف حساب ناموفق بود: ' + delErr.message, 500);
    if (t.auth_id) await admin.auth.admin.deleteUser(t.auth_id);
    return json({ success: true, message: 'حساب کاربری حذف شد.' });
  }

  if (action === 'update') {
    const u = (body.updates && typeof body.updates === 'object' ? body.updates : {}) as Record<string, unknown>;
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if ('fullName' in u) patch.full_name = str(u.fullName, 120) || t.full_name;
    if ('phone' in u) {
      const p = normalizeMobile(str(u.phone, 20));
      if (str(u.phone, 20) && !p) return fail('شماره همراه معتبر نیست.');
      patch.phone = p || null;
    }
    if ('email' in u) patch.email = str(u.email, 200) || null;
    if ('coachId' in u) patch.coach_id = str(u.coachId, 100) || null;
    // تغییر نقش و پیوند پرونده‌ها فقط توسط مدیر سامانه
    if ('role' in u && str(u.role, 30) !== t.role) {
      if (me.role !== 'system_admin') return fail('فقط مدیر سامانه می‌تواند نقش حساب را تغییر دهد.', 403);
      const newRole = str(u.role, 30);
      if (!ROLES.includes(newRole)) return fail('نقش نامعتبر است.');
      if (t.id === me.id) return fail('نقش حساب خودتان را نمی‌توانید تغییر دهید.');
      const nextStudent = 'studentId' in u ? str(u.studentId, 100) : t.student_id;
      const nextParent = 'parentId' in u ? str(u.parentId, 100) : t.parent_id;
      if (newRole === 'student' && !nextStudent) return fail('برای نقش دانش‌آموز، پرونده دانش‌آموز را مشخص کنید.');
      if (newRole === 'parent' && !nextParent) return fail('برای نقش ولی، شناسه ولی را مشخص کنید.');
      patch.role = newRole;
    }
    if ('studentId' in u || 'parentId' in u) {
      if (me.role !== 'system_admin') return fail('فقط مدیر سامانه می‌تواند پیوند پرونده را تغییر دهد.', 403);
      if ('studentId' in u) patch.student_id = str(u.studentId, 100) || null;
      if ('parentId' in u) patch.parent_id = str(u.parentId, 100) || null;
    }
    if ('unitId' in u) {
      const newUnit = str(u.unitId, 100) || null;
      // انتقال به واحد دیگر هم باید برای واحد مقصد مجاز باشد
      if (newUnit !== t.unit_id && !(await canManage(t.role, newUnit))) return fail('شما مجاز به انتقال این حساب به آن واحد نیستید.', 403);
      patch.unit_id = newUnit;
      patch.unit_name = newUnit ? str(u.unitName, 120) || null : null;
    } else if ('unitName' in u) {
      patch.unit_name = str(u.unitName, 120) || null;
    }
    if ('status' in u) {
      const st = str(u.status, 20);
      if (!['active', 'suspended', 'inactive'].includes(st)) return fail('وضعیت نامعتبر است.');
      if (t.id === me.id) return fail('وضعیت حساب خودتان را نمی‌توانید تغییر دهید.');
      patch.status = st;
      if (t.auth_id) await admin.auth.admin.updateUserById(t.auth_id, { ban_duration: st === 'active' ? 'none' : '876000h' });
    }
    const { data: updated, error } = await admin.from('app_users').update(patch).eq('id', t.id).select().single();
    if (error) return fail('به‌روزرسانی ناموفق بود: ' + error.message, 500);
    return json({ success: true, message: 'حساب به‌روزرسانی شد.', user: toClientUser(updated as AppUserRow) });
  }

  if (action === 'set_credentials') {
    if (t.id === me.id) return fail('برای تغییر رمز خودتان از بخش حساب کاربری استفاده کنید.');
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    const authPatch: Record<string, unknown> = {};
    const newNid = str(body.nationalId, 20) ? normalizeNationalId(str(body.nationalId, 20)) : '';
    if (newNid && newNid !== t.national_id) {
      const p = nationalIdProblem(newNid);
      if (p) return fail(p);
      const { data: dup } = await admin.from('app_users').select('id').eq('national_id', newNid).maybeSingle();
      if (dup) return fail('این کد ملی برای حساب دیگری ثبت شده است.');
      patch.national_id = newNid;
      authPatch.email = authEmail(newNid);
      authPatch.email_confirm = true;
    }
    const newPassword = typeof body.password === 'string' ? body.password : '';
    if (newPassword) {
      const p = passwordProblem(newPassword);
      if (p) return fail(p);
      authPatch.password = newPassword;
      patch.must_change_password = true;
    }
    if (!t.auth_id) return fail('این حساب به سامانه ورود متصل نیست.', 409);
    if (Object.keys(authPatch).length) {
      const { error } = await admin.auth.admin.updateUserById(t.auth_id, authPatch);
      if (error) return fail('تغییر اطلاعات ورود ناموفق بود: ' + error.message, 500);
    }
    const { data: updated } = await admin.from('app_users').update(patch).eq('id', t.id).select().single();
    return json({ success: true, message: 'اطلاعات ورود به‌روزرسانی شد. کاربر در ورود بعدی باید رمز شخصی تعیین کند.', user: toClientUser(updated as AppUserRow) });
  }

  return fail('عملیات نامعتبر است.');
});
