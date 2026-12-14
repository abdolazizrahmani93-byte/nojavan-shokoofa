// مشترک بین توابع سمت سرور نوجوان شکوفا (Supabase Edge Functions / Deno)
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') || '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' } });

export const fail = (message: string, status = 400) => json({ success: false, message }, status);

/** کلاینت با کلید سرویس (دور زدن RLS) — فقط داخل سرور */
export const serviceClient = (): SupabaseClient =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** کلاینت با توکن همان کاربری که درخواست داده (برای بررسی مجوز با توابع پایگاه داده) */
export const callerClient = (req: Request): SupabaseClient =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: req.headers.get('Authorization') || '' } },
  });

/** ایمیل داخلی برای ورود با کد ملی (هیچ ایمیلی به آن ارسال نمی‌شود). باید با VITE_AUTH_EMAIL_DOMAIN یکی باشد. */
export const authEmail = (nationalId: string) =>
  `${nationalId}@${Deno.env.get('AUTH_EMAIL_DOMAIN') || 'users.nojavan-shokoofa.invalid'}`;

export const toEnglishDigits = (input: string): string =>
  (input || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

export const normalizeNationalId = (value: string): string => {
  const s = toEnglishDigits((value || '').trim().replace(/[\s-]/g, ''));
  return /^\d{8,10}$/.test(s) ? s.padStart(10, '0') : s;
};

export const nationalIdProblem = (value: string): string | null => {
  const code = normalizeNationalId(value);
  if (!/^\d{10}$/.test(code)) return 'کد ملی باید فقط عدد و ۱۰ رقم باشد.';
  if (/^(\d)\1{9}$/.test(code)) return 'کد ملی نمی‌تواند همه ارقام یکسان باشد.';
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(code[i]) * (10 - i);
  const r = sum % 11;
  const exp = r < 2 ? r : 11 - r;
  return exp === Number(code[9]) ? null : 'رقم کنترلی کد ملی درست نیست.';
};

/** شماره همراه به قالب 09xxxxxxxxx یا رشته خالی اگر نامعتبر باشد */
export const normalizeMobile = (value: string): string => {
  let v = toEnglishDigits((value || '').replace(/[\s-]/g, ''));
  if (v.startsWith('+98')) v = '0' + v.slice(3);
  else if (v.startsWith('0098')) v = '0' + v.slice(4);
  else if (/^9\d{9}$/.test(v)) v = '0' + v;
  return /^09\d{9}$/.test(v) ? v : '';
};

export const randomId = (prefix: string) => `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;

export const PASSWORD_MIN = 8;
export const passwordProblem = (p: string): string | null =>
  !p || p.length < PASSWORD_MIN ? `رمز عبور باید حداقل ${PASSWORD_MIN} نویسه باشد.` : null;

export const sha256Hex = async (text: string): Promise<string> => {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
};

export const readJson = async (req: Request): Promise<Record<string, unknown> | null> => {
  try {
    const body = await req.json();
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};

export const str = (v: unknown, max = 200): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
