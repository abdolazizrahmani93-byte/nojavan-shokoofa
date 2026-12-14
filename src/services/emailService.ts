/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * ارسال ایمیل بازیابی رمز عبور
 *
 * این برنامه بک‌اند ندارد؛ برای ارسال واقعی ایمیل از سرویس EmailJS (قابل استفاده مستقیم از مرورگر) استفاده می‌شود.
 * مقادیر زیر را در فایل .env.local (کنار package.json) قرار دهید:
 *
 *   VITE_EMAILJS_SERVICE_ID=service_xxxxxxx
 *   VITE_EMAILJS_TEMPLATE_ID=template_xxxxxxx
 *   VITE_EMAILJS_PUBLIC_KEY=xxxxxxxxxxxxxxxx
 *
 * قالب (Template) در EmailJS باید این متغیرها را داشته باشد:
 *   {{to_email}}  {{to_name}}  {{code}}  {{expires_minutes}}
 * و فیلد «To Email» قالب روی {{to_email}} تنظیم شود.
 *
 * اگر این مقادیر تنظیم نشده باشند، سامانه در «حالت آزمایشی» کار می‌کند و کد روی صفحه نمایش داده می‌شود.
 */

const env = (import.meta as any).env || {};

const SERVICE_ID: string | undefined = env.VITE_EMAILJS_SERVICE_ID;
const TEMPLATE_ID: string | undefined = env.VITE_EMAILJS_TEMPLATE_ID;
const PUBLIC_KEY: string | undefined = env.VITE_EMAILJS_PUBLIC_KEY;

export const isEmailServiceConfigured = (): boolean => !!(SERVICE_ID && TEMPLATE_ID && PUBLIC_KEY);

/**
 * نمایش کد روی صفحه (حالت آزمایشی) فقط در محیط توسعه یا وقتی صریحاً فعال شده باشد:
 *   VITE_ALLOW_DEMO_RESET=true
 * در نسخه منتشرشده بدون این متغیر، اگر ایمیل تنظیم نباشد کد نمایش داده نمی‌شود و بازیابی رمز غیرفعال است؛
 * تا کسی نتواند رمز دیگران را عوض کند.
 */
export const isDemoResetAllowed = (): boolean =>
  !!env.DEV || String(env.VITE_ALLOW_DEMO_RESET || '').toLowerCase() === 'true';

export const sendResetCodeEmail = async (
  toEmail: string,
  toName: string,
  code: string,
  expiresMinutes = 10
): Promise<{ ok: boolean; error?: string }> => {
  if (!isEmailServiceConfigured()) {
    return { ok: false, error: 'not_configured' };
  }
  try {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: SERVICE_ID,
        template_id: TEMPLATE_ID,
        user_id: PUBLIC_KEY,
        template_params: {
          to_email: toEmail,
          to_name: toName,
          code,
          expires_minutes: String(expiresMinutes),
        },
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      return { ok: false, error: text || `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'network_error' };
  }
};

/**
 * ایمیل اطلاع‌رسانی (هشدار غیبت، یادآوری شهریه و ...)
 * یک قالب دوم در EmailJS بسازید با متغیرهای: {{to_email}} {{to_name}} {{subject}} {{message}}
 * و شناسه آن را در VITE_EMAILJS_NOTIFY_TEMPLATE_ID بگذارید.
 */
const NOTIFY_TEMPLATE_ID: string | undefined = env.VITE_EMAILJS_NOTIFY_TEMPLATE_ID;

export const isNotifyEmailConfigured = (): boolean => !!(SERVICE_ID && NOTIFY_TEMPLATE_ID && PUBLIC_KEY);

export const sendNotificationEmail = async (
  toEmail: string,
  toName: string,
  subject: string,
  message: string
): Promise<{ ok: boolean; error?: string }> => {
  if (!isNotifyEmailConfigured()) return { ok: false, error: 'not_configured' };
  try {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: SERVICE_ID,
        template_id: NOTIFY_TEMPLATE_ID,
        user_id: PUBLIC_KEY,
        template_params: { to_email: toEmail, to_name: toName, subject, message },
      }),
    });
    if (!res.ok) return { ok: false, error: (await res.text()) || `HTTP ${res.status}` };
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'network_error' };
  }
};
