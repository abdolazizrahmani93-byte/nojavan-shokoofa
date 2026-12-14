/**
 * فهرست قلم‌های فارسی برنامه و خروجی‌ها.
 *  - رایگان: از jsDelivr یا Google Fonts بارگذاری می‌شوند.
 *  - نصب‌شده روی دستگاه: قلم‌های رایج اداری (بی‌نازنین، ایران‌سنس و ...) که مجوز انتشار آزاد ندارند؛
 *    فقط اگر روی همان دستگاه نصب باشند دیده می‌شوند. برای همه دستگاه‌ها: «قلم بارگذاری‌شده».
 */

export type FontGroup = 'free' | 'google' | 'system' | 'local';

export interface FontDef {
  id: string;
  title: string;
  family: string;
  group: FontGroup;
  /** نشانی CSS قلم (برای قلم‌های اینترنتی) */
  css?: string;
  desc: string;
}

const JS = 'https://cdn.jsdelivr.net';
const GF = (q: string) => `https://fonts.googleapis.com/css2?family=${q}&display=swap`;

export const FONT_CATALOG: FontDef[] = [
  // قلم‌های آزاد صابر راستی‌کردار و دیگران
  { id: 'vazirmatn', title: 'وزیرمتن', family: 'Vazirmatn', group: 'free', css: `${JS}/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css`, desc: 'استاندارد، مدرن و بسیار خوانا' },
  { id: 'sahel', title: 'ساحل', family: 'Sahel', group: 'free', css: `${JS}/gh/rastikerdar/sahel-font@v3.4.0/dist/font-face.css`, desc: 'نرم و چشم‌نواز' },
  { id: 'samim', title: 'صمیم', family: 'Samim', group: 'free', css: `${JS}/gh/rastikerdar/samim-font@v4.0.5/dist/font-face.css`, desc: 'صمیمی و ساده' },
  { id: 'shabnam', title: 'شبنم', family: 'Shabnam', group: 'free', css: `${JS}/gh/rastikerdar/shabnam-font@v5.0.1/dist/font-face.css`, desc: 'هندسی و باوقار' },
  { id: 'tanha', title: 'تنها', family: 'Tanha', group: 'free', css: `${JS}/npm/tanha-font/dist/font-face.css`, desc: 'تزئینی، مناسب عنوان' },
  { id: 'parastoo', title: 'پرستو', family: 'Parastoo', group: 'free', css: `${JS}/npm/parastoo-font/dist/font-face.css`, desc: 'نسخ کتابی، شبیه قلم‌های چاپی' },
  { id: 'gandom', title: 'گندم', family: 'Gandom', group: 'free', css: `${JS}/npm/gandom-font/dist/font-face.css`, desc: 'گرد و دوستانه' },
  { id: 'nahid', title: 'ناهید', family: 'Nahid', group: 'free', css: `${JS}/npm/nahid-font/dist/font-face.css`, desc: 'ظریف و رسمی' },
  // Google Fonts با پشتیبانی فارسی
  { id: 'lalezar', title: 'لاله‌زار', family: 'Lalezar', group: 'google', css: GF('Lalezar'), desc: 'درشت و پرانرژی، فقط برای عنوان' },
  { id: 'noto-naskh', title: 'نوتو نسخ', family: 'Noto Naskh Arabic', group: 'google', css: GF('Noto+Naskh+Arabic:wght@400;500;600;700'), desc: 'نسخ رسمی، مناسب کارنامه و گواهی' },
  { id: 'noto-sans', title: 'نوتو سنس', family: 'Noto Sans Arabic', group: 'google', css: GF('Noto+Sans+Arabic:wght@400;500;600;700;800'), desc: 'ساده و تمیز' },
  { id: 'amiri', title: 'امیری', family: 'Amiri', group: 'google', css: GF('Amiri:wght@400;700'), desc: 'نسخ کلاسیک، حال‌وهوای متون دینی' },
  { id: 'scheherazade', title: 'شهرزاد', family: 'Scheherazade New', group: 'google', css: GF('Scheherazade+New:wght@400;700'), desc: 'نسخ سنتی و درشت' },
  { id: 'markazi', title: 'مرکزی', family: 'Markazi Text', group: 'google', css: GF('Markazi+Text:wght@400;600;700'), desc: 'کتابی و خوش‌خوان' },
  { id: 'mirza', title: 'میرزا', family: 'Mirza', group: 'google', css: GF('Mirza:wght@400;700'), desc: 'نسخ تزئینی' },
  { id: 'reem-kufi', title: 'ریم کوفی', family: 'Reem Kufi', group: 'google', css: GF('Reem+Kufi:wght@400;600;700'), desc: 'کوفی هندسی، مناسب عنوان' },
  { id: 'katibeh', title: 'کتیبه', family: 'Katibeh', group: 'google', css: GF('Katibeh'), desc: 'کتیبه‌ای، فقط برای عنوان' },
  { id: 'lateef', title: 'لطیف', family: 'Lateef', group: 'google', css: GF('Lateef:wght@400;700'), desc: 'نسخ ساده' },
  // قلم‌های رایج نصب‌شده روی ویندوزهای اداری
  { id: 'b-nazanin', title: 'بی نازنین', family: 'B Nazanin', group: 'system', desc: 'رایج‌ترین قلم نامه‌های اداری' },
  { id: 'b-titr', title: 'بی تیتر', family: 'B Titr', group: 'system', desc: 'عنوان‌های رسمی' },
  { id: 'b-lotus', title: 'بی لوتوس', family: 'B Lotus', group: 'system', desc: 'متن رسمی' },
  { id: 'b-mitra', title: 'بی میترا', family: 'B Mitra', group: 'system', desc: 'متن رسمی' },
  { id: 'b-yekan', title: 'بی یکان', family: 'B Yekan', group: 'system', desc: 'ساده و خوانا' },
  { id: 'iransans', title: 'ایران‌سنس', family: 'IRANSans', group: 'system', desc: 'رایج در نرم‌افزارها' },
  { id: 'iranyekan', title: 'ایران‌یکان', family: 'IRANYekan', group: 'system', desc: 'رایج در نرم‌افزارها' },
  { id: 'tahoma', title: 'تاهوما', family: 'Tahoma', group: 'system', desc: 'قلم پیش‌فرض ویندوز' },
  // فایل‌های داخل پروژه و بارگذاری‌شده
  { id: 'nikan', title: 'نیکان', family: 'Nikan', group: 'local', desc: 'اگر فایلش در پوشه public/fonts باشد' },
  { id: 'custom', title: 'قلم بارگذاری‌شده', family: 'NSCustomFont', group: 'local', desc: 'فایلی که مدیر سامانه بارگذاری کرده' },
];

export const FONT_GROUP_TITLE: Record<FontGroup, string> = {
  free: 'قلم‌های آزاد فارسی',
  google: 'قلم‌های گوگل با پشتیبانی فارسی',
  system: 'قلم‌های نصب‌شده روی دستگاه (بی‌نازنین، ایران‌سنس و ...)',
  local: 'قلم‌های اختصاصی',
};

export const getFont = (id: string): FontDef => FONT_CATALOG.find((f) => f.id === id) || FONT_CATALOG[0];

/** پشته قلم با جایگزین‌های مطمئن */
export const fontStack = (id: string) => `'${getFont(id).family}', 'Vazirmatn', Tahoma, 'Segoe UI', Arial, sans-serif`;

/** بارگذاری قلم در یک سند (برنامه یا فریم خروجی) */
export const ensureFontLoaded = (id: string, doc: Document = document) => {
  const f = getFont(id);
  if (!f.css || !doc?.head) return;
  const key = `font-${f.id}`;
  if (doc.getElementById(key)) return;
  const l = doc.createElement('link');
  l.id = key;
  l.rel = 'stylesheet';
  l.href = f.css;
  doc.head.appendChild(l);
};

/** تگ‌های link برای HTML خروجی */
export const fontLinks = (ids: string[]) =>
  Array.from(new Set(ids))
    .map((id) => getFont(id).css)
    .filter(Boolean)
    .map((href) => `<link href="${href}" rel="stylesheet">`)
    .join('\n');

/** @font-face قلم بارگذاری‌شده توسط مدیر */
export const customFontFace = (regular: string, bold: string) =>
  [
    regular ? `@font-face { font-family: 'NSCustomFont'; src: url('${regular}'); font-weight: 100 500; }` : '',
    bold || regular ? `@font-face { font-family: 'NSCustomFont'; src: url('${bold || regular}'); font-weight: 600 900; }` : '',
  ].join('\n');
