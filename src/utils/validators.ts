/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** تبدیل ارقام فارسی و عربی به انگلیسی */
export const toEnglishDigits = (input: string): string =>
  (input || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

/**
 * اعتبارسنجی کد ملی ایران (۱۰ رقم + رقم کنترلی)
 * کدهای با همه ارقام یکسان (مثل ۱۱۱۱۱۱۱۱۱۱) نامعتبرند.
 */
/** ارقام را انگلیسی می‌کند و کدهای ۸ یا ۹ رقمی (بدون صفر ابتدایی) را به ۱۰ رقم می‌رساند */
export const normalizeNationalId = (value: string): string => {
  const s = toEnglishDigits((value || '').trim().replace(/[\s-]/g, ''));
  return /^\d{8,10}$/.test(s) ? s.padStart(10, '0') : s;
};

/** رقم کنترلی درست برای ۹ رقم اول */
const expectedCheckDigit = (code: string): number => {
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(code[i]) * (10 - i);
  const r = sum % 11;
  return r < 2 ? r : 11 - r;
};

export const isValidNationalId = (value: string): boolean => {
  const code = normalizeNationalId(value);
  if (!/^\d{10}$/.test(code)) return false;
  if (/^(\d)\1{9}$/.test(code)) return false;
  return expectedCheckDigit(code) === Number(code[9]);
};

/** پیام خطای دقیق برای کد ملی (یا null اگر معتبر است) */
export const nationalIdProblem = (value: string): string | null => {
  const code = normalizeNationalId(value);
  if (!/^\d{10}$/.test(code)) return 'کد ملی باید فقط عدد و ۱۰ رقم باشد.';
  if (/^(\d)\1{9}$/.test(code)) return 'کد ملی نمی‌تواند همه ارقام یکسان باشد.';
  const exp = expectedCheckDigit(code);
  if (exp !== Number(code[9])) {
    return `رقم کنترلی کد ملی درست نیست. اگر ۹ رقم اول را درست زده‌اید، رقم آخر باید «${exp.toLocaleString('fa-IR')}» باشد؛ کد را دوباره بررسی کنید.`;
  }
  return null;
};

/** شماره همراه ایران: 09xxxxxxxxx یا +989xxxxxxxxx */
export const isValidIranMobile = (value: string): boolean => {
  const v = toEnglishDigits((value || '').replace(/[\s-]/g, ''));
  return /^(\+98|0098|0)?9\d{9}$/.test(v);
};

export const isValidEmail = (value: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((value || '').trim());

export const validateNationalIdMessage = (value: string): string | null => nationalIdProblem(value);

export const validateMobileMessage = (value: string): string | null =>
  !value || isValidIranMobile(value) ? null : 'شماره همراه معتبر نیست (مثال: 09121234567).';

/** شماره کارت بانکی ۱۶ رقمی (با بررسی رقم کنترلی Luhn) */
export const isValidCardNumber = (value: string): boolean => {
  const s = toEnglishDigits((value || '').replace(/[\s-]/g, ''));
  if (!/^\d{16}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 16; i++) {
    let d = Number(s[15 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
};

export const formatCardNumber = (value: string): string =>
  toEnglishDigits((value || '').replace(/\D/g, '')).replace(/(\d{4})(?=\d)/g, '$1 ').trim();
