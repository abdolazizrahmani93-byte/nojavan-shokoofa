// بازیابی رمز عبور با پیامک (ملی‌پیامک، ارسال با الگوی خدماتی)
//   {action: 'request', nationalId, phone}  → اگر کد ملی و شماره با هم بخوانند، کد ۶ رقمی پیامک می‌شود
//   {action: 'verify', nationalId, code, newPassword} → تعیین رمز جدید
// برای جلوگیری از شناسایی حساب‌ها، پاسخ مرحله اول همیشه یکسان است.
//
// متغیرهای لازم (Supabase → Edge Functions → Secrets):
//   MELIPAYAMAK_USERNAME   نام کاربری پنل
//   MELIPAYAMAK_API_KEY    کلید API (به‌جای رمز پنل)
//   MELIPAYAMAK_BODY_ID    شناسه الگوی تأییدشده با یک متغیر {0} برای کد
//   OTP_PEPPER             یک رشته تصادفی طولانی
import {
  authEmail, corsHeaders, fail, json, normalizeMobile, normalizeNationalId, passwordProblem,
  readJson, serviceClient, sha256Hex, str, toEnglishDigits,
} from '../_shared/common.ts';

const CODE_TTL_MS = 5 * 60 * 1000;
const RESEND_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;
const GENERIC = 'اگر کد ملی و شماره همراه با هم مطابقت داشته باشند، کد تأیید پیامک می‌شود.';

const sendSms = async (to: string, code: string): Promise<boolean> => {
  const username = Deno.env.get('MELIPAYAMAK_USERNAME');
  const apiKey = Deno.env.get('MELIPAYAMAK_API_KEY');
  const bodyId = Deno.env.get('MELIPAYAMAK_BODY_ID');
  if (!username || !apiKey || !bodyId) {
    console.error('Melipayamak secrets are not configured');
    return false;
  }
  try {
    const res = await fetch('https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ username, password: apiKey, text: code, to, bodyId }),
    });
    const data = await res.json().catch(() => null) as { Value?: string; RetStatus?: number } | null;
    // موفق: RetStatus = 1 و Value یک شناسه ارسال طولانی (recId)
    const ok = !!data && data.RetStatus === 1 && String(data.Value || '').length > 5;
    if (!ok) console.error('Melipayamak send failed', data);
    return ok;
  } catch (e) {
    console.error('Melipayamak request error', e);
    return false;
  }
};

const hashCode = (userId: string, code: string) =>
  sha256Hex(`${userId}:${code}:${Deno.env.get('OTP_PEPPER') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return fail('روش درخواست نامعتبر است.', 405);
  const body = await readJson(req);
  if (!body) return fail('درخواست نامعتبر است.');

  const action = str(body.action, 20);
  const nationalId = normalizeNationalId(str(body.nationalId, 20));
  const admin = serviceClient();

  const { data: user } = await admin.from('app_users').select('id, auth_id, phone, status').eq('national_id', nationalId).maybeSingle();

  if (action === 'request') {
    const phone = normalizeMobile(str(body.phone, 20));
    if (!nationalId || !phone) return fail('کد ملی و شماره همراه ثبت‌شده را وارد کنید.');
    if (!user || user.status !== 'active' || !user.auth_id || normalizeMobile(user.phone || '') !== phone) {
      return json({ success: true, message: GENERIC });
    }
    const { data: prev } = await admin.from('app_password_otps').select('last_sent_at').eq('user_id', user.id).maybeSingle();
    if (prev && Date.now() - new Date(prev.last_sent_at).getTime() < RESEND_MS) {
      return fail('کد قبلی همین الان ارسال شده است. یک دقیقه بعد دوباره تلاش کنید.', 429);
    }
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const code = String(100000 + (buf[0] % 900000));
    await admin.from('app_password_otps').upsert({
      user_id: user.id, code_hash: await hashCode(user.id, code),
      expires_at: new Date(Date.now() + CODE_TTL_MS).toISOString(), attempts: 0, last_sent_at: new Date().toISOString(),
    });
    const sent = await sendSms(phone, code);
    if (!sent) {
      await admin.from('app_password_otps').delete().eq('user_id', user.id);
      return fail('ارسال پیامک ناموفق بود. چند دقیقه بعد دوباره تلاش کنید یا با مدیر واحد تماس بگیرید.', 502);
    }
    return json({ success: true, message: GENERIC });
  }

  if (action === 'verify') {
    const code = toEnglishDigits(str(body.code, 10));
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    const pw = passwordProblem(newPassword);
    if (pw) return fail(pw);
    if (!user || !user.auth_id) return fail('کد تأیید نادرست یا منقضی شده است.');
    const { data: otp } = await admin.from('app_password_otps').select('*').eq('user_id', user.id).maybeSingle();
    if (!otp || new Date(otp.expires_at).getTime() < Date.now()) return fail('کد تأیید منقضی شده یا درخواست نشده است. دوباره کد بگیرید.');
    if (otp.attempts >= MAX_ATTEMPTS) return fail('تعداد تلاش‌های ناموفق زیاد بود. دوباره کد جدید دریافت کنید.', 429);
    if ((await hashCode(user.id, code)) !== otp.code_hash) {
      await admin.from('app_password_otps').update({ attempts: otp.attempts + 1 }).eq('user_id', user.id);
      return fail('کد تأیید نادرست است.');
    }
    const { error } = await admin.auth.admin.updateUserById(user.auth_id, { password: newPassword, email: authEmail(nationalId) });
    if (error) return fail('تغییر رمز ناموفق بود. دوباره تلاش کنید.', 500);
    await admin.from('app_password_otps').delete().eq('user_id', user.id);
    await admin.from('app_users').update({ must_change_password: false, updated_at: new Date().toISOString() }).eq('id', user.id);
    return json({ success: true, message: 'رمز عبور با موفقیت تغییر کرد. اکنون می‌توانید وارد شوید.' });
  }

  return fail('عملیات نامعتبر است.');
});
