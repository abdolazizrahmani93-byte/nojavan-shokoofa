/**
 * پوسته‌های رنگی برنامه — هر کاربر از پروفایل خودش انتخاب می‌کند و روی حسابش ذخیره می‌شود.
 * الهام: رنگ‌های معماری و هنر اسلامی (فیروزه و طلای کاشی‌های ایزنیک، لاجورد و طلای
 * قرآن‌های خطی شیراز) و رنگ‌های آرام و قابل‌اعتماد برای برنامه‌های آموزشی.
 */
export interface AppTheme {
  id: string;
  name: string;
  desc: string;
  /** رنگ اصلی (برای نوار وضعیت گوشی و نمونه رنگ) */
  main: string;
  soft: string;
  gold: string;
  bg: string;
}

export const APP_THEMES: AppTheme[] = [
  { id: 'shokoofa', name: 'سبز شکوفا', desc: 'پوسته اصلی؛ سبز زمردی و طلایی', main: '#0f7049', soft: '#3fb683', gold: '#e9b949', bg: '#f4faf6' },
  { id: 'firoozeh', name: 'فیروزه‌ای', desc: 'فیروزه و طلای کاشی‌های مساجد، زمینه عاجی', main: '#117074', soft: '#56a7ab', gold: '#c9a227', bg: '#faf6ec' },
  { id: 'lajvard', name: 'لاجوردی', desc: 'آبی لاجورد و طلای تذهیب نسخه‌های خطی', main: '#1e458b', soft: '#6182bf', gold: '#d4a72c', bg: '#f4f7fc' },
  { id: 'shab', name: 'شب قدر', desc: 'بنفش آرام و طلایی؛ رنگ رایج برنامه‌های آموزشی', main: '#4c348b', soft: '#8874bf', gold: '#e0b54a', bg: '#f7f5fc' },
  { id: 'anar', name: 'اناری', desc: 'سرخ انار با زمینه گرم و طلایی', main: '#8d1e35', soft: '#c06175', gold: '#d9a43a', bg: '#fcf6f5' },
  { id: 'kavir', name: 'کویر', desc: 'قهوه‌ای سفالی و رنگ شن، گرم و آرام', main: '#814c22', soft: '#b68864', gold: '#c99a3a', bg: '#fbf6ef' },
];

export const DEFAULT_THEME = 'shokoofa';
const CACHE_KEY = 'NOJAVAN_THEME_COLOR';

/** اعمال پوسته روی کل برنامه (و رنگ نوار بالای گوشی) */
export const applyAppTheme = (id?: string | null) => {
  if (typeof document === 'undefined') return;
  const t = APP_THEMES.find((x) => x.id === id) || APP_THEMES[0];
  if (t.id === DEFAULT_THEME) document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t.id);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.main);
  try {
    localStorage.setItem(CACHE_KEY, t.id); // تا صفحه ورود هم با آخرین پوسته باز شود
  } catch {
    /* */
  }
};

export const cachedThemeId = () => {
  try {
    return localStorage.getItem(CACHE_KEY) || DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
};
