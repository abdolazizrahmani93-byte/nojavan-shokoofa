/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// پرسش‌های ثابت نظرسنجی پایان جلسه یا کارگاه (امتیاز ۱ تا ۵)

export type SurveyRatingKey = 'content' | 'organization' | 'usefulness' | 'overall';

export const SURVEY_QUESTIONS: { key: SurveyRatingKey; label: string }[] = [
  { key: 'content', label: 'کیفیت و غنای محتوای ارائه‌شده' },
  { key: 'organization', label: 'نظم، زمان‌بندی و مدیریت برگزاری' },
  { key: 'usefulness', label: 'کاربردی‌بودن برای کار من در واحد' },
  { key: 'overall', label: 'رضایت کلی' },
];

export const RATING_LABELS: Record<number, string> = {
  1: 'ضعیف',
  2: 'نیازمند بهبود',
  3: 'متوسط',
  4: 'خوب',
  5: 'عالی',
};
