/**
 * تنظیمات قالب خروجی‌های PDF و اکسل (قابل ویرایش توسط مدیر سامانه).
 * مقدار فعلی در حافظه ماژول نگه داشته می‌شود تا ابزار ساخت PDF/اکسل بدون React به آن دسترسی داشته باشد.
 */

export type LogoPosition = 'right' | 'left' | 'center' | 'hidden';
export type TitleAlign = 'center' | 'right' | 'left';
export type SignatureMode = 'report' | 'custom' | 'none';

export interface DocTemplate {
  // متن‌ها
  bism: string;
  brandTitle: string;
  orgName: string;
  slogan: string;
  footerNote: string;
  reportCardTitle: string;
  certificateTitle: string;
  /** نام مسئول شاخه برای امضای گواهی‌نامه (خالی = فقط عنوان سمت) */
  certificateSignerName: string;
  // چیدمان سربرگ
  logoPosition: LogoPosition;
  logoSize: number; // پیکسل
  titleAlign: TitleAlign;
  /** لوگوی اختصاصی خروجی‌ها (data URL)؛ خالی = لوگوی برنامه */
  customLogo: string;
  // نمایش بخش‌ها
  showBism: boolean;
  showBrandTitle: boolean;
  showTopDeco: boolean;
  showBottomDeco: boolean;
  showSlogan: boolean;
  showDate: boolean;
  showOrgFooter: boolean;
  showPageNumbers: boolean;
  showStamp: boolean;
  // رنگ‌ها و اندازه
  colorPrimary: string;
  colorAccent: string;
  colorGold: string;
  fontScale: number; // ۰٫۸ تا ۱٫۳
  // قلم‌ها
  bodyFontId: string;
  titleFontId: string;
  /** قلم بارگذاری‌شده توسط مدیر (data URL) */
  customFontName: string;
  customFontRegular: string;
  customFontBold: string;
  // امضاها
  signatureMode: SignatureMode;
  customSignatures: string[];
  signatureStyle: 'dots' | 'line' | 'box';
  reportCardSignatures: [string, string, string];
  // اکسل
  excelHeader: boolean;
  excelSignatures: boolean;
}

export const DEFAULT_DOC_TEMPLATE: DocTemplate = {
  bism: 'بسمه تعالی',
  brandTitle: 'سامانه یکپارچه شبکه تربیتی «نوجوان شکوفا»',
  orgName: 'مجتمع دینی صدرالاسلام بندرخمیر',
  slogan: 'با هم برای ساختن آینده‌ای روشن‌تر',
  footerNote: '',
  reportCardTitle: 'کارنامه جامع آموزشی، مهارتی و بینشی',
  certificateTitle: 'گواهی‌نامه رسمی پایان دوره و مهارت',
  certificateSignerName: '',
  logoPosition: 'right',
  logoSize: 92,
  titleAlign: 'center',
  customLogo: '',
  showBism: true,
  showBrandTitle: true,
  showTopDeco: true,
  showBottomDeco: true,
  showSlogan: true,
  showDate: true,
  showOrgFooter: true,
  showPageNumbers: true,
  showStamp: true,
  colorPrimary: '#0d2b5e',
  colorAccent: '#0f9b8e',
  colorGold: '#f2b632',
  fontScale: 1,
  bodyFontId: 'vazirmatn',
  titleFontId: 'vazirmatn',
  customFontName: '',
  customFontRegular: '',
  customFontBold: '',
  signatureMode: 'report',
  customSignatures: ['تهیه‌کننده', 'مدیر واحد', 'مسئول شاخه'],
  signatureStyle: 'dots',
  reportCardSignatures: ['امضای اساتید و مربیان دوره', 'مهر و امضای مدیر واحد', 'امضا و تأیید اولیای محترم'],
  excelHeader: true,
  excelSignatures: false,
};

let current: DocTemplate = { ...DEFAULT_DOC_TEMPLATE };

/** ادغام مقدار ذخیره‌شده با پیش‌فرض‌ها (فیلدهای جدید نسخه‌های بعد هم مقدار می‌گیرند) */
export const normalizeDocTemplate = (v: unknown): DocTemplate => {
  const o = v && typeof v === 'object' ? (v as Partial<DocTemplate>) : {};
  const t = { ...DEFAULT_DOC_TEMPLATE, ...o };
  if (typeof t.certificateSignerName !== 'string') t.certificateSignerName = '';
  t.fontScale = Math.min(1.3, Math.max(0.8, Number(t.fontScale) || 1));
  t.logoSize = Math.min(140, Math.max(48, Number(t.logoSize) || 92));
  if (!Array.isArray(t.customSignatures)) t.customSignatures = DEFAULT_DOC_TEMPLATE.customSignatures;
  if (!Array.isArray(t.reportCardSignatures) || t.reportCardSignatures.length !== 3)
    t.reportCardSignatures = DEFAULT_DOC_TEMPLATE.reportCardSignatures;
  return t;
};

export const getDocTemplate = (): DocTemplate => current;
export const setDocTemplate = (t: DocTemplate) => {
  current = normalizeDocTemplate(t);
};

/** امضاهای نهایی یک گزارش بر اساس تنظیمات */
export const resolveSignatures = (fromReport?: string[]): string[] => {
  const t = current;
  if (t.signatureMode === 'none') return [];
  if (t.signatureMode === 'custom') return t.customSignatures.filter((s) => s.trim());
  return fromReport || [];
};
