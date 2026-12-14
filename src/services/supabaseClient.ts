import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const env: Record<string, string | boolean | undefined> = (import.meta as any).env || {};
const url = env.VITE_SUPABASE_URL as string | undefined;
const anonKey = env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** آدرس و کلید سرور تنظیم شده است → «حالت سرور» (داده مشترک بین همه دستگاه‌ها) */
export const isSupabaseConfigured = Boolean(url && anonKey && !String(url).includes('YOUR_PROJECT'));
export const isServerMode = isSupabaseConfigured;

/**
 * «حالت نمایشی» (داده‌ها فقط در مرورگر همین دستگاه، با حساب‌های نمونه):
 * تا وقتی سرور تنظیم نشده، برنامه خودکار در این حالت اجرا می‌شود (با نوار هشدار ثابت).
 * به محض تنظیم VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY، حالت سرور جایگزین می‌شود.
 * برای مسدود کردن کامل اجرا بدون سرور: VITE_DEMO_MODE=false
 */
const demoFlag = String(env.VITE_DEMO_MODE || '').toLowerCase();
export const isDemoModeAllowed = !!env.DEV || demoFlag !== 'false';

/** ورود با کد ملی: هر کد ملی به یک ایمیل داخلی تبدیل می‌شود (هیچ ایمیلی ارسال نمی‌شود). باید با AUTH_EMAIL_DOMAIN سرور یکی باشد. */
export const AUTH_EMAIL_DOMAIN = (env.VITE_AUTH_EMAIL_DOMAIN as string) || 'users.nojavan-shokoofa.invalid';
export const authEmailFor = (nationalId: string) => `${nationalId}@${AUTH_EMAIL_DOMAIN}`;

// Never put the service-role key in a VITE_ variable or in browser code.
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      global: { headers: { 'X-Client-Info': 'nojavan-shokoofa-web' } },
    })
  : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new Error('اتصال پایگاه داده مرکزی هنوز پیکربندی نشده است.');
  return supabase;
}
