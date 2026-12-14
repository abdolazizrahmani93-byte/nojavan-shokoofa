// ثبت‌نام عمومی دانش‌آموز (بدون ورود). پرونده دانش‌آموز، پرونده ولی و حساب کاربری دانش‌آموز را می‌سازد.
// شهریه ثبت‌نام همیشه از تنظیمات واحد خوانده می‌شود، نه از مقدار ارسالی. پرداخت کارت‌به‌کارت تا تأیید مدیر واحد «در انتظار» می‌ماند.
import {
  authEmail, corsHeaders, fail, json, nationalIdProblem, normalizeMobile, normalizeNationalId,
  passwordProblem, randomId, readJson, serviceClient, str,
} from '../_shared/common.ts';

const todayJalali = () =>
  new Intl.DateTimeFormat('fa-IR-u-ca-persian', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

/** سال شمسی جاری با رقم لاتین (برای کد دانش‌آموزی) */
const jalaliYear = () =>
  new Intl.DateTimeFormat('en-US-u-ca-persian', { timeZone: 'Asia/Tehran', year: 'numeric' }).format(new Date()).replace(/\D/g, '');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return fail('روش درخواست نامعتبر است.', 405);
  const body = await readJson(req);
  if (!body) return fail('درخواست نامعتبر است.');

  const checkOnly = body.checkOnly === true;
  const fullName = str(body.fullName, 120);
  const nationalId = normalizeNationalId(str(body.nationalId, 20));
  const phone = normalizeMobile(str(body.phone, 20));
  const parentName = str(body.parentName, 120);
  const parentPhone = normalizeMobile(str(body.parentPhone, 20));
  const unitId = str(body.unitId, 100);
  const gender = str(body.gender, 10);
  const birthDate = str(body.birthDate, 20);
  const password = typeof body.password === 'string' ? body.password : '';
  const email = str(body.email, 200);
  const payment = (body.payment && typeof body.payment === 'object' ? body.payment : null) as Record<string, unknown> | null;

  if (!fullName || !parentName) return fail('نام دانش‌آموز و نام ولی را وارد کنید.');
  const idProblem = nationalIdProblem(nationalId);
  if (idProblem) return fail(idProblem);
  if (str(body.phone, 20) && !phone) return fail('شماره همراه دانش‌آموز معتبر نیست (مثال: 09121234567).');
  if (!parentPhone) return fail('شماره همراه ولی معتبر نیست (مثال: 09121234567).');
  if (!['male', 'female'].includes(gender)) return fail('جنسیت را انتخاب کنید.');
  const pw = passwordProblem(password);
  if (pw) return fail(pw);

  const admin = serviceClient();
  const { data: unit } = await admin.from('app_records').select('data').eq('collection', 'orgNodes').eq('id', unitId).eq('deleted', false).maybeSingle();
  const unitData = unit?.data as Record<string, any> | undefined;
  if (!unitData || unitData.type !== 'unit' || unitData.active === false) return fail('واحد انتخاب‌شده معتبر یا فعال نیست.');

  const { data: dupUser } = await admin.from('app_users').select('id').eq('national_id', nationalId).maybeSingle();
  const { data: dupStudent } = await admin.from('app_records').select('id').eq('collection', 'students').eq('deleted', false)
    .eq('data->>nationalId', nationalId).limit(1);
  if (dupUser || (dupStudent && dupStudent.length)) return fail('دانش‌آموزی با این کد ملی قبلاً ثبت شده است.');

  const fee = unitData.registrationFee as { enabled?: boolean; amount?: number; cardNumber?: string } | undefined;
  const feeRequired = !!(fee && fee.enabled && (fee.amount || 0) > 0);
  if (feeRequired && !checkOnly) {
    if (!payment) return fail('برای تکمیل ثبت‌نام باید شهریه ثبت‌نام پرداخت شود.');
    if (payment.method !== 'card') return fail('پرداخت آنلاین هنوز فعال نشده است؛ از کارت‌به‌کارت استفاده کنید.');
    if (!fee!.cardNumber) return fail('شماره کارت این واحد هنوز ثبت نشده است؛ با مدیر واحد هماهنگ کنید.');
    if (!str(payment.referenceCode, 60)) return fail('شماره پیگیری کارت‌به‌کارت را وارد کنید.');
  }
  if (checkOnly) return json({ success: true, message: 'اطلاعات معتبر است.' });

  const studentId = randomId('std');
  const parentId = randomId('par');
  const today = todayJalali();

  const { data: created, error: authErr } = await admin.auth.admin.createUser({
    email: authEmail(nationalId), password, email_confirm: true,
  });
  if (authErr || !created?.user) return fail('ساخت حساب ناموفق بود. چند دقیقه بعد دوباره تلاش کنید.', 500);

  // کد دانش‌آموزی فقط عددی: سال جاری + شماره بعدی
  const jy = jalaliYear();
  const { data: codes } = await admin.from('app_records').select('data->>studentCode').eq('collection', 'students')
    .like('data->>studentCode', `${jy}____`);
  const used = (codes || []).map((r: Record<string, string>) => parseInt(String(Object.values(r)[0]).slice(jy.length), 10)).filter((n) => !isNaN(n));
  const studentCode = `${jy}${String((used.length ? Math.max(...used) : 0) + 1).padStart(4, '0')}`;

  const records = [
    {
      collection: 'students', id: studentId, data: {
        id: studentId, studentCode, fullName, nationalId, birthDate, gender,
        unitId, unitName: unitData.title || 'واحد', academicYearId: str(body.academicYearId, 60) || '', status: 'active',
        phone, address: 'ثبت‌نام آنلاین', parentId, parentName, parentPhone, enrolledClassIds: [], totalAbsences: 0,
        excusedAbsences: 0, registrationDate: today, notes: 'ثبت‌نام آنلاین از درگاه عمومی نوجوان',
      },
    },
    {
      collection: 'parents', id: parentId, data: {
        id: parentId, fullName: parentName, nationalId: '', phone: parentPhone, childrenIds: [studentId], studentIds: [studentId],
      },
    },
  ] as { collection: string; id: string; data: Record<string, unknown> }[];
  if (feeRequired) {
    const feeId = randomId('fee');
    records.push({
      collection: 'studentFees', id: feeId, data: {
        id: feeId, studentId, studentName: fullName, unitId, unitName: unitData.title || '', title: 'شهریه ثبت‌نام',
        amount: fee!.amount, dueDate: today, createdAt: Date.now(), createdByName: 'ثبت‌نام آنلاین',
        payments: [{
          id: randomId('pay'), amount: fee!.amount, date: today, method: 'کارت‌به‌کارت',
          receiptNumber: str(payment!.referenceCode, 60), note: 'پرداخت هنگام ثبت‌نام آنلاین', status: 'pending',
        }],
      },
    });
  }

  // ترتیب مهم است: پرونده دانش‌آموز پیش از پرونده ولی و شهریه (محدوده آن‌ها از روی دانش‌آموز محاسبه می‌شود)
  for (const r of records) {
    const { error } = await admin.from('app_records').insert({ ...r, updated_by: 'register' });
    if (error) {
      await admin.from('app_records').delete().in('id', records.map((x) => x.id));
      await admin.auth.admin.deleteUser(created.user.id);
      return fail('ثبت اطلاعات ناموفق بود. دوباره تلاش کنید.', 500);
    }
  }
  const { error: userErr } = await admin.from('app_users').insert({
    id: randomId('user_std'), auth_id: created.user.id, role: 'student', full_name: fullName, national_id: nationalId,
    phone: phone || null, email: email || null, unit_id: unitId, unit_name: unitData.title || null,
    student_id: studentId, parent_id: parentId, status: 'active', must_change_password: false,
  });
  if (userErr) {
    await admin.from('app_records').delete().in('id', records.map((x) => x.id));
    await admin.auth.admin.deleteUser(created.user.id);
    return fail('ثبت حساب ناموفق بود. دوباره تلاش کنید.', 500);
  }

  return json({
    success: true,
    message: `ثبت‌نام «${fullName}» با موفقیت انجام شد. نام کاربری شما کد ملی‌تان است.`,
    username: nationalId,
  });
});
