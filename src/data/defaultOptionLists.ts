/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// فهرست‌های کشویی پیش‌فرض که مدیر فنی سامانه می‌تواند ویرایش، حذف یا اضافه کند.

export interface OptionItem {
  value: string;
  label: string;
}

export type OptionListKey =
  | 'financeCategories'
  | 'eventTypes'
  | 'libraryCategories'
  | 'cities'
  | 'classCategories'
  | 'classGrades'
  | 'behaviorPositive'
  | 'behaviorNegative'
  | 'behaviorNote'
  | 'sessionCancelReasons'
  | 'feeTitles'
  | 'paymentMethods'
  | 'workshopTopics'
  | 'inspectionStrengths'
  | 'inspectionWeaknesses'
  | 'activityTypes';

/** استان پیش‌فرض و شهرستان پیش‌فرض برای فرم‌های آدرس */
export const DEFAULT_PROVINCE = 'هرمزگان';
export const DEFAULT_CITY = 'خمیر';

/** plain = مقدار و عنوان یکی است (متن ساده)؛ در غیر این صورت مقدار، شناسه ثابت داخلی است و فقط عنوان عوض می‌شود */
export const OPTION_LIST_META: Record<OptionListKey, { title: string; where: string; plain?: boolean }> = {
  financeCategories: {
    title: 'سرفصل‌های مالی',
    plain: true,
    where: 'امور مالی ← ثبت و ویرایش سند (کارتابل مسئول شاخه و مدیر واحد)',
  },
  eventTypes: {
    title: 'انواع برنامه و اردو',
    where: 'اردوها و رضایت‌نامه‌ها ← نوع برنامه',
  },
  cities: {
    title: 'شهرستان‌های استان هرمزگان',
    plain: true,
    where: 'نشانی دانش‌آموزان و محل واحدها (ساختار سازمانی)',
  },
  libraryCategories: {
    title: 'دسته‌بندی‌های کتابخانه',
    where: 'کتابخانه اسناد و منابع ← دسته‌بندی',
  },
  classCategories: { title: 'نوع کلاس', where: 'کلاس‌ها ← تعریف کلاس و فیلتر نوع' },
  classGrades: { title: 'پایه‌ها', where: 'کلاس‌ها ← پایه کلاس', plain: true },
  behaviorPositive: { title: 'رفتار مثبت', where: 'رفتار و انضباط ← دسته‌بندی موارد مثبت', plain: true },
  behaviorNegative: { title: 'رفتار منفی', where: 'رفتار و انضباط ← دسته‌بندی موارد منفی', plain: true },
  behaviorNote: { title: 'یادداشت رفتاری', where: 'رفتار و انضباط ← دسته‌بندی یادداشت‌ها', plain: true },
  sessionCancelReasons: { title: 'دلایل لغو جلسه', where: 'حضور و غیاب مربی ← لغو جلسه («سایر» همیشه هست)', plain: true },
  feeTitles: { title: 'عنوان‌های شهریه', where: 'شهریه ← ثبت شهریه برای دانش‌آموز', plain: true },
  paymentMethods: { title: 'روش‌های پرداخت', where: 'شهریه ← ثبت پرداخت', plain: true },
  workshopTopics: { title: 'سرفصل کارگاه‌ها', where: 'کارگاه‌ها ← تعریف کارگاه', plain: true },
  inspectionStrengths: { title: 'نقاط قوت پیش‌فرض بازدید', where: 'بازدیدها ← ثبت بازدید (متن اولیه نقاط قوت)', plain: true },
  inspectionWeaknesses: { title: 'نواقص پیش‌فرض بازدید', where: 'بازدیدها ← ثبت بازدید (متن اولیه نواقص)', plain: true },
  activityTypes: { title: 'نوع فعالیت‌های جانبی مربیان', where: 'فعالیت‌های جانبی ← ثبت فعالیت', plain: true },
};

const plain = (items: string[]): OptionItem[] => items.map((l) => ({ value: l, label: l }));

export const DEFAULT_OPTION_LISTS: Record<OptionListKey, OptionItem[]> = {
  financeCategories: [
    'تجهیزات کارگاهی',
    'شهریه و همیاری اولیا',
    'سرانه ستادی شاخه',
    'پذیرایی و میان‌وعده',
    'ایاب و ذهاب و اردو',
    'حق‌الزحمه مربیان',
  ].map((l) => ({ value: l, label: l })),
  eventTypes: [
    { value: 'camp', label: 'اردوی تربیتی و تفریحی' },
    { value: 'workshop', label: 'کارگاه توانمندسازی' },
    { value: 'competition', label: 'مسابقه و لیگ علمی/ورزشی' },
    { value: 'cultural', label: 'برنامه فرهنگی - مذهبی' },
  ],
  cities: [
    'بندرعباس',
    'میناب',
    'بندر لنگه',
    'قشم',
    'حاجی‌آباد',
    'رودان',
    'بستک',
    'پارسیان',
    'جاسک',
    'سیریک',
    'بشاگرد',
    'خمیر',
    'ابوموسی',
  ].map((l) => ({ value: l, label: l })),
  libraryCategories: [
    { value: 'book', label: 'کتاب و درسنامه' },
    { value: 'pamphlet', label: 'جزوه آموزشی' },
    { value: 'guideline', label: 'منهج و شیوه‌نامه رسمی' },
    { value: 'form', label: 'فرم و چک‌لیست سازمانی' },
    { value: 'multimedia', label: 'پادکست و چندرسانه‌ای' },
  ],
  classCategories: [
    { value: 'quran', label: 'معارف و قرآن' },
    { value: 'robotics', label: 'فناوری و رباتیک' },
    { value: 'cultural', label: 'فرهنگی و رسانه' },
    { value: 'sports', label: 'ورزش و تندرستی' },
    { value: 'scientific', label: 'پژوهش علمی' },
    { value: 'art', label: 'هنر و خلاقیت' },
  ],
  classGrades: plain(['هفتم', 'هشتم', 'نهم', 'متوسطه اول (پایه هشتم و نهم)']),
  behaviorPositive: plain(['مشارکت فعال', 'کمک به دیگران', 'نظم و انضباط', 'پیشرفت درسی', 'اخلاق نیکو']),
  behaviorNegative: plain(['تأخیر مکرر', 'بی‌نظمی در کلاس', 'مشاجره', 'بی‌احترامی', 'عدم انجام تکلیف']),
  behaviorNote: plain(['یادداشت مربی', 'پیگیری با ولی']),
  sessionCancelReasons: plain(['بیماری مربی', 'تعطیلی', 'مشکل در مکان برگزاری', 'شرایط جوی']),
  feeTitles: plain(['شهریه ترم', 'همیاری اردو', 'هزینه کتاب و جزوه', 'هزینه کارگاه']),
  paymentMethods: plain(['کارت‌به‌کارت', 'نقدی', 'درگاه پرداخت', 'چک']),
  workshopTopics: plain([
    'روش‌های تدریس تعاملی و فعال',
    'روانشناسی ارتباط با نوجوانان',
    'مدیریت کلاس و ایجاد انگیزه',
    'تربیت بینشی و پاسخ به پرسش‌های فکری',
    'مهارت‌های ارتباطی و الگوی مربیگری مؤثر',
  ]),
  inspectionStrengths: plain(['انگیزه بالای نوجوانان در کار گروهی', 'نظم کلاسی و ادب رفتاری']),
  inspectionWeaknesses: plain(['نیاز به افزایش ابزارهای آزمایشگاهی']),
  activityTypes: plain([
    'کلاس فوق‌برنامه',
    'کلاس تقویتی',
    'مسابقه',
    'برنامه مذهبی و مناسبتی',
    'اردوی یک‌روزه',
    'فعالیت فرهنگی و هنری',
    'فعالیت ورزشی',
    'مشاوره و همراهی دانش‌آموز',
    'دیدار با خانواده‌ها',
    'سایر',
  ]),
};
