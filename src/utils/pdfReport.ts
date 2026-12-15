/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Cell } from './exportUtils';
import { todayJalaliText } from './dates';
import { getDocTemplate, resolveSignatures } from './docTemplate';
import { fontLinks, fontStack, customFontFace } from '../data/persianFonts';

/**
 * خروجی PDF گزارش‌ها
 *
 * سندی مستقل با قالب A4 در یک فریم مخفی ساخته و چاپ می‌شود؛ در پنجره چاپ مرورگر «Save as PDF» را بزنید.
 * (به‌جای چاپ کل صفحه‌ی برنامه که باعث صفحه‌ی اول خالی یا خیلی بزرگ می‌شد.)
 */

export const ORG_NAME = 'مجتمع دینی صدرالاسلام بندرخمیر';
export const SYSTEM_NAME = 'سامانه آموزشی نوجوان شکوفا';

/** عددهای لاتین به فارسی (برای متن‌های نمایشی) */
export const faDigits = (v: string) => v.replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);

const esc = (v: unknown): string =>
  String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export interface ReportSection {
  heading?: string;
  columns: string[];
  rows: Cell[][];
  note?: string;
}

export interface PrintReportOptions {
  title: string;
  subtitle?: string;
  /** برچسب‌های کوچک زیر عنوان (بازه، فیلتر، تعداد و ...) */
  meta?: string[];
  /** کارت‌های خلاصه‌ی عددی بالای گزارش */
  cards?: { label: string; value: string | number }[];
  sections: ReportSection[];
  /** عنوان محل امضا (مثلاً «مدیر واحد»، «مسئول شاخه») */
  signatures?: string[];
  landscape?: boolean;
  author?: string;
  /** ستون ردیف (پیش‌فرض: روشن) */
  numbered?: boolean;
}

/* ---------------------------------------------------------------- */
/*  قالب رسمی همه خروجی‌ها (الهام از نمونه کارنامه)                     */
/* ---------------------------------------------------------------- */

const C = { navy: '#0d2b5e', navy2: '#163d7a', teal: '#0f9b8e', green: '#1f9e69', gold: '#f2b632', ink: '#0f1f3a', mute: '#5b6b85', line: '#d9e2ef', soft: '#f3f7fc', mint: '#e8f7f1' };

const origin = () =>
  typeof location !== 'undefined' ? new URL(import.meta.env.BASE_URL, location.href).href.replace(/\/$/, '') : '';
export const logoUrl = () => getDocTemplate().customLogo || `${origin()}/icons/icon-512.png?v=2`;

/** رنگ‌های قالب از تنظیمات مدیر */
const mixHex = (hex: string, toward: string, amt: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  try {
    const a = p(hex), b = p(toward);
    return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * amt).toString(16).padStart(2, '0')).join('');
  } catch {
    return hex;
  }
};
const syncColors = () => {
  const t = getDocTemplate();
  C.navy = t.colorPrimary;
  C.navy2 = mixHex(t.colorPrimary, '#ffffff', 0.12);
  C.teal = t.colorAccent;
  C.gold = t.colorGold;
};

/** قلم‌ها: قلم متن و عنوان انتخاب‌شده مدیر + وزیرمتن (جایگزین) + نیکان و قلم بارگذاری‌شده */
const FONT_HEAD = () => {
  const t = getDocTemplate();
  return `
${fontLinks(['vazirmatn', t.bodyFontId, t.titleFontId])}
<style>
${customFontFace(t.customFontRegular, t.customFontBold)}
html, body { font-family: ${fontStack(t.bodyFontId)} !important; }
.titlebar h1, .sys, .bism, .divider, .summary .avg b, .cert .name, .card .v { font-family: ${fontStack(t.titleFontId)}; }
</style>
<style>
@font-face { font-family: 'Nikan'; src: url('${origin()}/fonts/Nikan-Regular.woff2') format('woff2'); font-weight: 400; }
@font-face { font-family: 'Nikan'; src: url('${origin()}/fonts/Nikan-Bold.woff2') format('woff2'); font-weight: 600 900; }
</style>`;
};

/** آیکن‌های کوچک خطی برای نوار اطلاعات */
export const ICON: Record<string, string> = {
  doc: '<path d="M7 3h7l5 5v13H7z M14 3v5h5 M10 13h6 M10 17h6"/>',
  cal: '<path d="M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5 M8 14h2 M12 14h2 M16 14h0.5 M8 17h2 M12 17h2"/>',
  user: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c1-4 4.5-6 8-6s7 2 8 6"/>',
  unit: '<path d="M4 21V9l8-5 8 5v12 M9 21v-6h6v6 M4 21h16"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  hash: '<path d="M5 9h14 M5 15h14 M10 4L8 20 M16 4l-2 16"/>',
  chart: '<path d="M5 20V10 M12 20V4 M19 20v-7"/>',
  filter: '<path d="M4 5h16l-6 8v6l-4-2v-4z"/>',
  trophy: '<path d="M8 4h8v6a4 4 0 0 1-8 0z M8 6H4c0 3 2 5 4 5 M16 6h4c0 3-2 5-4 5 M12 14v4 M8 20h8"/>',
};
export const icon = (name: keyof typeof ICON | string, size = 16, color = C.navy) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px">${ICON[name] || ''}</svg>`;

/** نقش موج گوشه بالا */
const TOP_DECO = () => `<svg class="deco-top" viewBox="0 0 320 210" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
<path d="M0 0H300C210 18 120 70 0 205Z" fill="${C.navy}"/>
<path d="M0 205C110 78 205 26 316 4" fill="none" stroke="${C.teal}" stroke-width="16"/>
<path d="M0 236C120 98 220 40 320 20" fill="none" stroke="${C.gold}" stroke-width="4"/>
</svg>
<svg class="deco-top-r" viewBox="0 0 220 120" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
<path d="M220 0V100C170 40 110 12 30 0Z" fill="${C.soft}"/>
</svg>`;

/** نقش موج پایین با شعار */
const BOTTOM_DECO = () => `<div class="deco-bottom">
<svg viewBox="0 0 800 120" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
<path d="M0 34C220 -6 520 -6 800 40" fill="none" stroke="${C.gold}" stroke-width="4"/>
<path d="M0 52C240 8 540 10 800 58V120H0Z" fill="${C.teal}"/>
<path d="M0 66C250 28 560 30 800 74V120H0Z" fill="${C.navy}"/>
</svg>
${getDocTemplate().showSlogan && getDocTemplate().slogan ? `<div class="slogan"><span class="dash"></span>${esc(getDocTemplate().slogan)}<span class="dash"></span></div>` : ''}
</div>`;

const PAGE_CSS = (landscape: boolean) => `
@page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #fff; color: ${C.ink}; direction: rtl;
  font-family: 'Nikan', Vazirmatn, Tahoma, 'Segoe UI', Arial, sans-serif; font-size: 11.5px; line-height: 1.8;
  -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { position: relative; padding: 0 34px; background: linear-gradient(180deg, #ffffff 0, #f7faff 100%); }
.deco-top { position: absolute; top: 0; left: 0; width: ${landscape ? 300 : 250}px; height: ${landscape ? 150 : 170}px; }
.deco-top-r { position: absolute; top: 0; right: 0; width: 200px; height: 110px; }
.hdr { position: relative; display: flex; align-items: flex-start; gap: 14px; padding-top: 22px; margin-bottom: 10px; }
.hdr .logo { width: ${landscape ? 82 : 92}px; height: ${landscape ? 82 : 92}px; object-fit: contain; border-radius: 22px; flex-shrink: 0; }
.hdr .mid { flex: 1; text-align: center; padding-left: ${landscape ? 150 : 110}px; }
.bism { display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 12px; font-weight: 700; color: ${C.navy}; }
.bism::before, .bism::after { content: ''; height: 1.5px; width: 70px; background: ${C.navy}; opacity: .6; }
.sys { font-size: 15px; font-weight: 800; color: ${C.navy}; margin-top: 2px; }
.titlebar { display: flex; align-items: center; justify-content: center; gap: 10px; margin-top: 8px; }
.titlebar h1 { margin: 0; background: linear-gradient(180deg, ${C.navy2}, ${C.navy}); color: #fff; font-size: ${landscape ? 17 : 18}px;
  font-weight: 900; padding: 6px 30px; border-radius: 999px; box-shadow: 0 6px 14px -8px rgba(13,43,94,.8); white-space: nowrap; }
.rays { width: 64px; height: 18px; flex-shrink: 0; background:
  linear-gradient(${C.gold},${C.gold}) 0 50%/100% 2.5px no-repeat,
  linear-gradient(${C.gold},${C.gold}) 18px 20%/46px 1.5px no-repeat,
  linear-gradient(${C.gold},${C.gold}) 18px 80%/46px 1.5px no-repeat; }
.rays.l { transform: scaleX(-1); }
.sub { font-size: 11px; color: ${C.mute}; margin: 5px 0 0; }
.metabar { display: flex; justify-content: center; margin: 4px 0 10px; }
.metabar .in { display: inline-flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0; background: ${C.soft};
  border: 1px solid ${C.line}; border-radius: 999px; padding: 4px 6px; }
.metabar .it { display: inline-flex; align-items: center; gap: 6px; padding: 2px 16px; font-size: 11px; color: ${C.mute}; }
.metabar .it b { color: ${C.ink}; font-weight: 800; }
.metabar .it + .it { border-right: 1.5px solid ${C.line}; }
.divider { display: flex; align-items: center; gap: 12px; margin: 12px 0 8px; color: ${C.navy}; font-size: 13px; font-weight: 800; break-after: avoid; }
.divider::before, .divider::after { content: ''; flex: 1; height: 1.5px; background: ${C.navy}; opacity: .55; }
.cards { display: flex; flex-wrap: wrap; gap: 8px; margin: 6px 0 12px; }
.card { flex: 1 1 110px; border: 1px solid #cfeee2; border-radius: 14px; padding: 8px 12px; background: linear-gradient(180deg, ${C.mint}, #fff); }
.card .v { font-size: 17px; font-weight: 900; color: ${C.navy}; }
.card .l { font-size: 10.5px; color: ${C.mute}; }
.tbl { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 10.8px; margin-bottom: 4px;
  border: 1.5px solid ${C.navy}; border-radius: 14px; overflow: hidden; }
.tbl thead { display: table-header-group; }
.tbl th { background: ${C.navy}; color: #fff; font-weight: 800; padding: 8px 7px; text-align: center; line-height: 1.5;
  border-left: 1px solid rgba(255,255,255,.25); }
.tbl th:last-child { border-left: 0; }
.tbl td { padding: 7px 8px; border-top: 1px solid ${C.line}; border-left: 1px solid ${C.line}; vertical-align: middle; text-align: center; word-break: break-word; }
.tbl td:last-child { border-left: 0; }
.tbl td.t { text-align: right; }
.tbl tr { break-inside: avoid; page-break-inside: avoid; }
.tbl tbody tr:nth-child(even) td { background: ${C.soft}; }
.tbl td.n, .tbl th.n { width: 36px; font-weight: 800; color: ${C.navy}; background: #eef3fb; }
.tbl th.n { background: ${C.navy}; color: #fff; }
.empty { text-align: center; color: #94a3b8; padding: 16px; }
.note { font-size: 10px; color: ${C.mute}; margin: 4px 2px 0; }
.pill { display: inline-block; padding: 2px 10px; border-radius: 10px; font-weight: 800; font-size: 10.5px; }
.pill.ok { background: #d9f5e6; color: #13724a; }
.pill.warn { background: #fdf0d2; color: #8a5a00; }
.pill.bad { background: #fde2e4; color: #9f1239; }
.sign { display: flex; gap: 0; margin-top: 26px; font-size: 11.5px; color: ${C.ink}; break-inside: avoid; }
.sign > div { flex: 1; text-align: center; padding: 0 12px; position: relative; min-height: 86px; }
.sign > div + div { border-right: 1.5px solid ${C.line}; }
.sign b { display: block; font-weight: 800; }
.sign .dots { border-bottom: 2px dotted #9fb0c8; margin: 38px 18px 0; }
.deco-bottom { position: relative; margin: 22px -34px 0; height: 92px; break-inside: avoid; }
.deco-bottom svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.deco-bottom .slogan { position: absolute; left: 0; right: 0; bottom: 14px; display: flex; align-items: center; justify-content: center; gap: 12px;
  color: #fff; font-size: 12px; font-weight: 700; font-style: italic; }
.slogan .dash { width: 90px; height: 1.5px; background: ${C.gold}; position: relative; }
.slogan .dash::after { content: ''; position: absolute; top: -3px; left: 0; width: 7px; height: 7px; border-radius: 50%; background: ${C.gold}; }
.slogan .dash:first-child::after { left: auto; right: 0; }
.foot-meta { display: flex; justify-content: space-between; font-size: 9.5px; color: ${C.mute}; margin-top: 10px; }
`;

interface FrameOptions {
  title: string;
  subtitle?: string;
  /** موارد نوار اطلاعات زیر عنوان */
  metaItems?: { icon?: string; label?: string; value: string }[];
  bodyHtml: string;
  signatures?: string[];
  author?: string;
  landscape?: boolean;
  extraCss?: string;
  /** امضاها همان‌طور که هست (بدون اعمال تنظیمات امضای سراسری) */
  rawSignatures?: boolean;
}

/** بزرگ/کوچک کردن همه اندازه قلم‌ها طبق تنظیمات */
const scaleCss = (css: string, k: number) =>
  k === 1 ? css : css.replace(/font-size:\s*([\d.]+)px/g, (_, n) => `font-size: ${(parseFloat(n) * k).toFixed(1)}px`);

/** قاب کامل سند: سربرگ، نوار اطلاعات، محتوا، امضاها و موج پایین */
export const frameDocument = (o: FrameOptions): string => {
  syncColors();
  const t = getDocTemplate();
  const landscape = !!o.landscape;
  const items = [...(t.showDate ? [{ icon: 'cal', label: 'تاریخ تهیه', value: faDigits(todayJalaliText()) }] : []), ...(o.metaItems || [])];
  const metabar = items.length
    ? `<div class="metabar"><div class="in">${items
        .map((m) => `<span class="it">${m.icon ? icon(m.icon) : ''}${m.label ? `${esc(m.label)}: ` : ''}<b>${esc(m.value)}</b></span>`)
        .join('')}</div></div>`
    : '';
  const sigs = o.rawSignatures ? o.signatures || [] : resolveSignatures(o.signatures);
  const sign = sigs.length
    ? `<div class="sign">${sigs.map((s) => `<div><b>${esc(s)}</b><div class="dots"></div></div>`).join('')}</div>`
    : '';
  const logo = t.logoPosition === 'hidden' ? '' : `<img class="logo" src="${logoUrl()}" alt="">`;
  const layoutCss = `
.hdr { flex-direction: ${t.logoPosition === 'left' ? 'row-reverse' : t.logoPosition === 'center' ? 'column' : 'row'}; align-items: ${t.logoPosition === 'center' ? 'center' : 'flex-start'}; }
.hdr .logo { width: ${t.logoSize}px; height: ${t.logoSize}px; }
.hdr .mid { text-align: ${t.titleAlign}; ${t.logoPosition === 'center' || t.logoPosition === 'hidden' ? 'padding-left: 0; padding-right: 0;' : t.logoPosition === 'left' ? `padding-left: 0; padding-right: ${t.showTopDeco ? (landscape ? 150 : 110) : 0}px;` : t.showTopDeco ? '' : 'padding-left: 0;'} width: 100%; }
.bism, .titlebar, .metabar { justify-content: ${t.titleAlign === 'center' ? 'center' : t.titleAlign === 'right' ? 'flex-start' : 'flex-end'}; }
${t.logoPosition === 'left' && t.showTopDeco ? '.deco-top { left: auto; right: 0; transform: scaleX(-1); } .deco-top-r { right: auto; left: 0; transform: scaleX(-1); }' : ''}
.sign .dots { ${t.signatureStyle === 'line' ? 'border-bottom: 1.5px solid #6b7c96;' : t.signatureStyle === 'box' ? 'border: 1.5px dashed #9fb0c8; border-radius: 10px; height: 54px; margin-top: 10px;' : ''} }
`;
  const footer = [t.showOrgFooter ? esc(t.orgName) : '', esc(t.footerNote || '')].filter(Boolean).join(' — ');
  return `<!doctype html><html dir="rtl" lang="fa"><head><meta charset="utf-8"><title>${esc(o.title)}</title>
${FONT_HEAD()}
<style>${scaleCss(PAGE_CSS(landscape) + layoutCss + (o.extraCss || ''), t.fontScale)}</style></head><body>
${t.showTopDeco ? TOP_DECO() : ''}
<div class="hdr">
  ${logo}
  <div class="mid">
    ${t.showBism && t.bism ? `<div class="bism">${esc(t.bism)}</div>` : ''}
    ${t.showBrandTitle && t.brandTitle ? `<div class="sys">${esc(t.brandTitle)}</div>` : ''}
    <div class="titlebar"><span class="rays"></span><h1>${esc(o.title)}</h1><span class="rays l"></span></div>
    ${o.subtitle ? `<p class="sub">${esc(o.subtitle)}</p>` : ''}
  </div>
</div>
${metabar}
${o.bodyHtml}
${sign}
<div class="foot-meta"><span>${footer}</span><span>${o.author ? `تهیه‌کننده: ${esc(o.author)}` : ''}</span></div>
${t.showBottomDeco ? BOTTOM_DECO() : '<div class="deco-bottom" style="height:12px"></div>'}
</body></html>`;
};

/** جدول استاندارد خروجی‌ها */
export const tableHtml = (columns: string[], rows: Cell[][], numbered = true): string => {
  const head = `<tr>${numbered ? '<th class="n">ردیف</th>' : ''}${columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>`;
  const isText = (c: Cell) => typeof c === 'string' && c.length > 18;
  const body =
    rows.length === 0
      ? `<tr><td class="empty" colspan="${columns.length + (numbered ? 1 : 0)}">موردی برای نمایش وجود ندارد.</td></tr>`
      : rows
          .map(
            (r, i) =>
              `<tr>${numbered ? `<td class="n">${(i + 1).toLocaleString('fa-IR')}</td>` : ''}${r
                .map((c) => `<td${isText(c) ? ' class="t"' : ''}>${typeof c === 'number' ? c.toLocaleString('fa-IR') : faDigits(esc(c))}</td>`)
                .join('')}</tr>`
          )
          .join('');
  return `<table class="tbl"><thead>${head}</thead><tbody>${body}</tbody></table>`;
};

/** چاپ سند HTML در یک فریم مخفی (پس از آماده‌شدن فونت و استایل‌ها) */
const printHtmlDocument = (html: string, waitForStyles = false) => {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    iframe.remove();
    alert('امکان آماده‌سازی خروجی PDF در این مرورگر وجود ندارد.');
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => setTimeout(() => iframe.remove(), 1500);
  win.onafterprint = cleanup;
  setTimeout(cleanup, 180000);

  const sheetsReady = waitForStyles
    ? Promise.all(
        Array.from(doc.querySelectorAll('link[rel="stylesheet"]')).map(
          (l) =>
            new Promise<void>((resolve) => {
              (l as HTMLLinkElement).onload = () => resolve();
              (l as HTMLLinkElement).onerror = () => resolve();
              setTimeout(resolve, 2500);
            })
        )
      )
    : Promise.resolve([]);
  const fontsReady: Promise<unknown> = (doc as any).fonts?.ready ?? Promise.resolve();

  Promise.race([Promise.all([sheetsReady, fontsReady]), new Promise((r) => setTimeout(r, 3000))]).then(() => {
    setTimeout(() => {
      win.focus();
      win.print();
    }, 150);
  });
};


/* ---------------------------------------------------------------- */
/*  ساخت فایل PDF واقعی (قابل دانلود و اشتراک‌گذاری در گوشی)            */
/* ---------------------------------------------------------------- */

const showToast = (text: string): (() => void) => {
  const el = document.createElement('div');
  el.setAttribute('dir', 'rtl');
  el.textContent = text;
  el.style.cssText =
    'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:100000;background:#0f172a;color:#fff;padding:10px 18px;border-radius:999px;font:12px Tahoma,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25)';
  document.body.appendChild(el);
  return () => el.remove();
};

/** متن «صفحه x از y» به‌صورت تصویر (jsPDF قلم فارسی ندارد) */
const pageNumberImage = (n: number, total: number): string | null => {
  try {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 52;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#5b6b85';
    ctx.font = "600 26px Nikan, Vazirmatn, Tahoma, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    (ctx as any).direction = 'rtl';
    ctx.fillText(`صفحه ${n.toLocaleString('fa-IR')} از ${total.toLocaleString('fa-IR')}`, c.width / 2, c.height / 2);
    return c.toDataURL('image/png');
  } catch {
    return null;
  }
};

const A4 = { portrait: { w: 794, h: 1123 }, landscape: { w: 1123, h: 794 } };

const makePdfFile = async (html: string, landscape: boolean, title: string): Promise<void> => {
  const [h2cMod, pdfMod] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const html2canvas: any = (h2cMod as any).default || h2cMod;
  const JsPDF: any = (pdfMod as any).jsPDF || (pdfMod as any).default;

  const page = landscape ? A4.landscape : A4.portrait;
  const marginPx = 30; // حاشیه‌ی بالا و پایین صفحه‌های دوم به بعد (صفحه اول از لبه شروع می‌شود)

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = `position:fixed;left:-100000px;top:0;width:${page.w}px;height:${page.h}px;border:0;`;
  document.body.appendChild(iframe);

  try {
    const doc = iframe.contentDocument!;
    doc.open();
    doc.write(
      html.replace(
        '</head>',
        `<style>html,body{width:${page.w}px;margin:0!important;}body{min-height:${page.h}px;display:flex;flex-direction:column}.deco-bottom{margin-top:auto!important}.foot-meta{margin-top:auto}.foot-meta+.deco-bottom{margin-top:6px!important}</style></head>`
      )
    );
    doc.close();

    // آماده‌شدن استایل و فونت
    await Promise.all(
      Array.from(doc.querySelectorAll('link[rel="stylesheet"]')).map(
        (l) =>
          new Promise<void>((resolve) => {
            (l as HTMLLinkElement).onload = () => resolve();
            (l as HTMLLinkElement).onerror = () => resolve();
            setTimeout(resolve, 2500);
          })
      )
    );
    await Promise.race([(doc as any).fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 3000))]);
    // آماده‌شدن تصویرها (لوگو، مهر)
    await Promise.all(
      Array.from(doc.images).map((img) =>
        img.complete ? Promise.resolve() : new Promise<void>((r) => { img.onload = img.onerror = () => r(); setTimeout(r, 3000); })
      )
    );
    await new Promise((r) => setTimeout(r, 120));

    const body = doc.body;
    const total = Math.max(body.scrollHeight, 1);
    iframe.style.height = `${total}px`;

    // نقطه‌های مجاز برش (پایین ردیف‌ها و بخش‌ها) تا ردیف‌ها نصفه نشوند
    const top0 = body.getBoundingClientRect().top;
    const cuts = Array.from(body.querySelectorAll('tr, h2, .divider, .card, .cards, .metabar, .sign, .hdr, p.sub, .note, .q, .box, .summary, .para, .deco-bottom, .foot-meta'))
      .map((el) => Math.round(el.getBoundingClientRect().bottom - top0))
      .filter((n) => n > 0)
      .sort((a, b) => a - b);

    const pdf = new JsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
    const pageWpt = pdf.internal.pageSize.getWidth();
    const ratio = pageWpt / page.w;
    const marginPt = marginPx * ratio;

    let start = 0;
    let pageNo = 0;
    const offsets: number[] = [];
    while (start < total - 1) {
      // صفحه اول از لبه بالا (برای نقش سربرگ)، بقیه با حاشیه
      const topPad = pageNo === 0 ? 0 : marginPx;
      const maxSlice = page.h - topPad - marginPx;
      const limit = start + maxSlice;
      let end = limit;
      if (limit >= total) {
        end = total;
      } else {
        const candidates = cuts.filter((c) => c > start + 40 && c <= limit);
        if (candidates.length) end = candidates[candidates.length - 1];
      }
      const canvas: HTMLCanvasElement = await html2canvas(body, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        x: 0,
        y: start,
        width: page.w,
        height: end - start,
        windowWidth: page.w,
        windowHeight: total,
        scrollX: 0,
        scrollY: 0,
      });
      if (pageNo > 0) pdf.addPage();
      // آخرین تکه (موج پایین) به پایین صفحه چسبانده می‌شود
      const sliceH = (end - start) * ratio;
      const pageHpt = pdf.internal.pageSize.getHeight();
      const isLast = end >= total;
      // صفحه آخرِ چندصفحه‌ای: موج پایین به لبه پایین صفحه می‌چسبد
      const y = isLast && pageNo > 0 ? Math.max(topPad * ratio, pageHpt - sliceH) : topPad * ratio;
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, y, pageWpt, sliceH);
      offsets.push(y);
      pageNo += 1;
      start = end;
    }

    // نوار رنگی بالای صفحه‌های دوم به بعد و شماره صفحه
    const pageCount = pdf.getNumberOfPages();
    const pageHpt = pdf.internal.pageSize.getHeight();
    for (let i = 1; i <= pageCount; i++) {
      pdf.setPage(i);
      if (i > 1) {
        pdf.setFillColor(13, 43, 94);
        pdf.rect(0, 0, pageWpt, 6, 'F');
        pdf.setFillColor(15, 155, 142);
        pdf.rect(0, 6, pageWpt, 2.5, 'F');
      }
      if (pageCount > 1 && i > 1 && getDocTemplate().showPageNumbers) {
        const img = pageNumberImage(i, pageCount);
        if (img) pdf.addImage(img, 'PNG', 14, 12, 80, 13);
      }
    }

    const fileName = `${title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'report'}.pdf`;
    const blob: Blob = pdf.output('blob');
    const file = new File([blob], fileName, { type: 'application/pdf' });
    const nav: any = navigator;
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
    if (isTouch && nav.canShare && nav.canShare({ files: [file] })) {
      try {
        await nav.share({ files: [file], title });
        return;
      } catch (e: any) {
        if (e?.name === 'AbortError') return; // کاربر اشتراک‌گذاری را بست
      }
    }
    pdf.save(fileName);
  } finally {
    iframe.remove();
  }
};

/** ساخت و دریافت PDF؛ اگر ساخت فایل ممکن نبود، پنجره‌ی چاپ مرورگر باز می‌شود. */
const outputPdf = async (html: string, landscape: boolean, title: string): Promise<void> => {
  const hide = showToast('در حال ساخت PDF...');
  try {
    await makePdfFile(html, landscape, title);
    hide();
  } catch (err) {
    console.error('ساخت PDF ناموفق بود:', err);
    hide();
    printHtmlDocument(html, true);
  }
};

/** گزارش جدولی با قالب رسمی A4 */
export const reportHtml = (opts: PrintReportOptions): { html: string; landscape: boolean } => {
  const numbered = opts.numbered !== false;
  const widest = Math.max(1, ...opts.sections.map((s) => s.columns.length));
  const landscape = opts.landscape ?? widest >= 8;

  const sections = opts.sections
    .map(
      (s) =>
        `${s.heading ? `<div class="divider">${esc(s.heading)}</div>` : ''}${tableHtml(s.columns, s.rows, numbered)}${
          s.note ? `<p class="note">${esc(s.note)}</p>` : ''
        }`
    )
    .join('');

  const cards = opts.cards?.length
    ? `<div class="cards">${opts.cards
        .map(
          (c) =>
            `<div class="card"><div class="v">${esc(typeof c.value === 'number' ? c.value.toLocaleString('fa-IR') : c.value)}</div><div class="l">${esc(
              c.label
            )}</div></div>`
        )
        .join('')}</div>`
    : '';

  const html = frameDocument({
    title: opts.title,
    subtitle: opts.subtitle,
    metaItems: (opts.meta || []).slice(0, 4).map((m) => ({ icon: 'filter', value: m })),
    bodyHtml: `${(opts.meta || []).length > 4 ? `<p class="note" style="text-align:center">${esc((opts.meta || []).slice(4).join(' · '))}</p>` : ''}${cards}${sections}`,
    signatures: opts.signatures,
    author: opts.author,
    landscape,
  });
  return { html, landscape };
};

export const printReport = (opts: PrintReportOptions) => {
  const { html, landscape } = reportHtml(opts);
  void outputPdf(html, landscape, opts.title);
};


export interface PrintDocumentOptions {
  title: string;
  subtitle?: string;
  meta?: string[];
  author?: string;
  /** محتوای HTML آماده (متن‌ها باید قبلاً escape شده باشند) */
  bodyHtml: string;
  extraCss?: string;
  landscape?: boolean;
  signatures?: string[];
}

/** سند آزاد با سربرگ رسمی (برای برگه‌ی آزمون و مشابه) */
export const printDocument = (opts: PrintDocumentOptions) => {
  const html = frameDocument({
    title: opts.title,
    subtitle: opts.subtitle,
    metaItems: (opts.meta || []).map((m) => ({ icon: 'doc', value: m })),
    bodyHtml: opts.bodyHtml,
    extraCss: opts.extraCss,
    author: opts.author,
    landscape: opts.landscape,
    signatures: opts.signatures,
  });
  void outputPdf(html, !!opts.landscape, opts.title);
};

/* ---------------------------------------------------------------- */
/*  کارنامه رسمی دانش‌آموز (مطابق نمونه)                               */
/* ---------------------------------------------------------------- */

export interface ReportCardPrintData {
  id: string;
  studentName: string;
  academicYearTitle: string;
  unitName: string;
  issueDate: string;
  items: {
    classTitle: string;
    coachName: string;
    attendancePercent: number;
    continuousScore: number;
    finalScore: number;
    qualitativeGrade: string;
    coachNote: string;
  }[];
  averageScore: number;
  generalQualitativeEvaluation: string;
  unitManagerApproval: boolean;
}

const fa = (n: number | string) => (typeof n === 'number' ? n.toLocaleString('fa-IR', { maximumFractionDigits: 2 }) : n);

const LAUREL = (flip = false) => `<svg width="46" height="64" viewBox="0 0 46 64" style="${flip ? 'transform:scaleX(-1)' : ''}">
<path d="M34 60C14 52 6 34 12 8" fill="none" stroke="#d9a21b" stroke-width="2.4" stroke-linecap="round"/>
${[0, 1, 2, 3, 4, 5]
  .map((k) => {
    const y = 12 + k * 8;
    const x = 12 + k * 1.6 + (k > 3 ? (k - 3) * 3 : 0);
    return `<ellipse cx="${x - 5}" cy="${y}" rx="6" ry="2.8" transform="rotate(-35 ${x - 5} ${y})" fill="#f2b632"/><ellipse cx="${x + 5}" cy="${y + 3}" rx="6" ry="2.8" transform="rotate(30 ${x + 5} ${y + 3})" fill="#e5a91f"/>`;
  })
  .join('')}
</svg>`;

/** مهر دایره‌ای واحد */
const STAMP = (unitName: string) => `<div class="stamp">
<svg viewBox="0 0 120 120" width="112" height="112">
  <circle cx="60" cy="60" r="56" fill="none" stroke="#1f4fa8" stroke-width="3"/>
  <circle cx="60" cy="60" r="47" fill="none" stroke="#1f4fa8" stroke-width="1.2" stroke-dasharray="3 3"/>
  <text x="60" y="20" text-anchor="middle" font-size="9" fill="#1f4fa8">★ ★ ★</text>
</svg>
<img src="${logoUrl()}" alt="">
<span class="st-unit">${esc(unitName)}</span>
</div>`;

export const reportCardHtml = (rc: ReportCardPrintData): string => {
  const gradeTone = (g: string) => (/عالی|خیلی خوب/.test(g) ? 'ok' : /خوب|قابل قبول/.test(g) ? 'warn' : 'bad');
  const rows = rc.items
    .map(
      (it, i) => `<tr>
  <td class="n">${fa(i + 1)}</td>
  <td><b>${esc(it.classTitle)}</b></td>
  <td>${esc(it.coachName)}</td>
  <td><b>${fa(it.attendancePercent)}٪</b></td>
  <td><b>${fa(it.continuousScore)}</b></td>
  <td><b>${fa(it.finalScore)}</b></td>
  <td><span class="pill ${gradeTone(it.qualitativeGrade)}">${esc(it.qualitativeGrade)}</span></td>
  <td class="t" style="font-size:10.3px;line-height:1.7">${esc(it.coachNote)}</td>
</tr>`
    )
    .join('');
  const body = `
<div class="divider">${esc(rc.academicYearTitle)}</div>
<div class="box">
  <div class="col">
    <div class="f">${icon('user', 20)}<div><span>نام و نام خانوادگی:</span><b>${esc(rc.studentName)}</b></div></div>
    <div class="f">${icon('cal', 20)}<div><span>سال تحصیلی:</span><b>${esc(rc.academicYearTitle)}</b></div></div>
  </div>
  <div class="col">
    <div class="f">${icon('unit', 20)}<div><span>واحد برگزارکننده:</span><b>${esc(rc.unitName)}</b></div></div>
    <div class="f">${icon('check', 20, '#13724a')}<div><span>وضعیت تأییدیه:</span>${
      rc.unitManagerApproval ? '<span class="pill ok big">✓ تأیید شده توسط مدیر واحد</span>' : '<span class="pill warn big">در انتظار تأیید مدیر واحد</span>'
    }</div></div>
  </div>
</div>
<table class="tbl rc">
  <thead><tr><th class="n">ردیف</th><th>عنوان درس /<br>کارگاه مهارتی</th><th>استاد<br>راهنما</th><th>درصد<br>حضور</th><th>نمره<br>مستمر</th><th>نمره<br>پایانی</th><th>رتبه<br>کیفی</th><th style="width:30%">توصیف پیشرفت مربی</th></tr></thead>
  <tbody>${rows || '<tr><td class="empty" colspan="8">درسی ثبت نشده است.</td></tr>'}</tbody>
</table>
<div class="summary">
  <div class="eval">${icon('trophy', 34, '#f2b632')}<div><b>ارزیابی کلی دانش‌آموز:</b><p>${esc(rc.generalQualitativeEvaluation || '—')}</p></div></div>
  <div class="avg">${LAUREL()}<div><span>معدل کل دروس:</span><b>${fa(Math.round(rc.averageScore * 100) / 100)}</b></div>${LAUREL(true)}</div>
</div>
${getDocTemplate().signatureMode === 'none' ? '' : `<div class="sign">
  <div><b>${esc(getDocTemplate().reportCardSignatures[0])}</b><div class="dots"></div></div>
  <div><b>${esc(getDocTemplate().reportCardSignatures[1])}</b><span style="color:#5b6b85">(${esc(rc.unitName)})</span>${rc.unitManagerApproval && getDocTemplate().showStamp ? STAMP(rc.unitName) : '<div class="dots"></div>'}</div>
  <div><b>${esc(getDocTemplate().reportCardSignatures[2])}</b><div class="dots"></div></div>
</div>`}`;
  const css = `
.box { display: flex; border: 1.5px solid #bfe6d6; border-radius: 16px; background: linear-gradient(180deg, #eaf8f2, #f6fcf9); margin: 6px 0 14px; break-inside: avoid; }
.box .col { flex: 1; padding: 10px 16px; display: flex; flex-direction: column; gap: 8px; }
.box .col + .col { border-right: 1.5px solid #cfe9dd; }
.box .f { display: flex; align-items: flex-start; gap: 10px; }
.box .f span { display: block; color: #5b6b85; font-size: 11px; }
.box .f b { display: block; font-size: 14px; font-weight: 900; color: #0f1f3a; }
.pill.big { font-size: 11px; padding: 3px 12px; border-radius: 999px; margin-top: 3px; }
.tbl.rc td { font-size: 11.5px; }
.summary { display: flex; margin-top: 14px; border: 1.5px solid #d9e2ef; border-radius: 16px; overflow: hidden; break-inside: avoid; min-height: 92px; }
.summary .eval { flex: 1.25; display: flex; align-items: center; gap: 12px; padding: 12px 18px; color: #fff;
  background: linear-gradient(135deg, #163d7a, #0d2b5e); clip-path: polygon(0 0, 100% 0, 100% 100%, 7% 100%); }
.summary .eval b { font-size: 13.5px; font-weight: 900; }
.summary .eval p { margin: 2px 0 0; font-size: 11.5px; line-height: 1.8; opacity: .95; }
.summary .avg { flex: 1; display: flex; align-items: center; justify-content: center; gap: 12px; background: #f7f9fd; }
.summary .avg span { display: block; font-size: 12.5px; font-weight: 800; color: #0d2b5e; text-align: center; }
.summary .avg b { display: block; font-size: 36px; font-weight: 900; color: #0f1f3a; text-align: center; line-height: 1.2; }
.stamp { position: relative; width: 112px; height: 112px; margin: 2px auto 0; opacity: .92; transform: rotate(-8deg); }
.stamp img { position: absolute; width: 50px; height: 50px; top: 24px; left: 31px; border-radius: 12px; }
.stamp .st-unit { position: absolute; left: 0; right: 0; top: 76px; text-align: center; font-size: 10px; font-weight: 800; color: #1f4fa8; }
`;
  const html = frameDocument({
    title: getDocTemplate().reportCardTitle,
    metaItems: [
      { icon: 'doc', label: 'شماره کارنامه', value: rc.id },
      { icon: 'cal', label: 'تاریخ صدور', value: rc.issueDate },
    ],
    bodyHtml: body,
    extraCss: css,
  }).replace(/<span class="it">.*?تاریخ تهیه.*?<\/span>/, ''); // کارنامه تاریخ صدور خودش را دارد
  return html;
};

export const printReportCard = (rc: ReportCardPrintData) => void outputPdf(reportCardHtml(rc), false, `کارنامه ${rc.studentName}`);

/* ---------------------------------------------------------------- */
/*  گواهی‌نامه رسمی (افقی)                                            */
/* ---------------------------------------------------------------- */

export interface CertificatePrintData {
  studentName: string;
  nationalId: string;
  studentCode: string;
  unitName: string;
  certificateTitle: string;
  gpaOrGrade: string;
  issuedByManagerName: string;
  certificateNumber: string;
  issueDate: string;
  notes?: string;
}

export const certificateHtml = (c: CertificatePrintData): string => {
  const body = `
<div class="cert">
  <p class="lead">بدین‌وسیله گواهی می‌شود</p>
  <div class="name">${esc(c.studentName)}</div>
  <p class="para">دانش‌آموز گرامی به شماره ملی <b>${esc(c.nationalId)}</b> و کد تحصیلی <b>${esc(c.studentCode)}</b>، در دوره آموزشی
  <b>«${esc(c.certificateTitle)}»</b> در <b>${esc(c.unitName)}</b> شرکت نموده و با موفقیت تمامی سرفصل‌های علمی، کارگاهی و بینشی را سپری کرده
  و موفق به کسب رتبه <span class="pill ok big">${esc(c.gpaOrGrade)}</span> گردیده است.</p>
  ${c.notes ? `<p class="para note2">${esc(c.notes)}</p>` : ''}
</div>
<div class="sign">
  <div><b>${esc(c.issuedByManagerName)}</b><span style="color:#5b6b85">تأیید و صدور واحد آموزشی</span>${getDocTemplate().showStamp ? STAMP(c.unitName) : '<div class="dots"></div>'}</div>
  <div><b>${esc(getDocTemplate().certificateSignerName || '')}</b><span style="color:#5b6b85">مسئول شاخه دانش‌آموزی ${esc(getDocTemplate().orgName)}</span><div class="dots"></div></div>
</div>`;
  const css = `
body::before { content: ''; position: absolute; inset: 10px; border: 2.5px solid #f2b632; border-radius: 18px; pointer-events: none; }
body::after { content: ''; position: absolute; inset: 16px; border: 1px solid #0d2b5e; border-radius: 14px; pointer-events: none; opacity: .5; }
.cert { text-align: center; margin: 8px 40px 0; }
.cert .lead { font-size: 14px; color: #5b6b85; margin: 4px 0; }
.cert .name { display: inline-block; font-size: 30px; font-weight: 900; color: #0d2b5e; padding: 0 30px 4px; border-bottom: 2.5px solid #f2b632; margin-bottom: 10px; }
.cert .para { font-size: 14px; line-height: 2.2; color: #0f1f3a; margin: 6px 0; }
.cert .note2 { font-size: 12px; color: #5b6b85; }
.pill.big { font-size: 13px; padding: 2px 14px; border-radius: 999px; }
.sign span { display: block; font-size: 11px; }
.stamp { position: relative; width: 112px; height: 112px; margin: 2px auto 0; opacity: .92; transform: rotate(-8deg); }
.stamp img { position: absolute; width: 50px; height: 50px; top: 24px; left: 31px; border-radius: 12px; }
.stamp .st-unit { position: absolute; left: 0; right: 0; top: 76px; text-align: center; font-size: 10px; font-weight: 800; color: #1f4fa8; }
`;
  const html = frameDocument({
    title: getDocTemplate().certificateTitle,
    metaItems: [
      { icon: 'hash', label: 'شماره ثبت', value: c.certificateNumber },
      { icon: 'cal', label: 'تاریخ صدور', value: c.issueDate },
    ],
    bodyHtml: body,
    extraCss: css,
    landscape: true,
  }).replace(/<span class="it">.*?تاریخ تهیه.*?<\/span>/, '');
  return html;
};

export const printCertificate = (c: CertificatePrintData) => void outputPdf(certificateHtml(c), true, `گواهی‌نامه ${c.studentName}`);

/* ---------------------------------------------------------------- */
/*  تبدیل متن CSV (همان خروجی‌های قدیمی) به گزارش PDF                  */
/* ---------------------------------------------------------------- */

export const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cur += '"';
          i++;
        } else inQuotes = false;
      } else cur += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') {
      row.push(cur);
      cur = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cur);
      cur = '';
      rows.push(row);
      row = [];
    } else cur += ch;
  }
  if (cur !== '' || row.length) {
    row.push(cur);
    rows.push(row);
  }
  return rows;
};

/**
 * CSV گزارش (با چند خط عنوان قبل از سطر سرستون) را به PDF رسمی تبدیل می‌کند.
 * خط‌های تک‌ستونه‌ی قبل از جدول به‌عنوان توضیح زیر عنوان نمایش داده می‌شوند.
 */
export const printCsvReport = (
  title: string,
  csv: string,
  extra: Partial<PrintReportOptions> & { headerStartsWith?: string } = {}
) => {
  const { headerStartsWith, meta: extraMeta = [], ...rest } = extra;
  const records = parseCsv(csv).filter((r) => r.some((c) => c.trim() !== ''));
  const headerIdx = records.findIndex((r) => (headerStartsWith ? r[0]?.trim() === headerStartsWith && r.length > 1 : r.length > 1));
  const pre = (headerIdx > 0 ? records.slice(0, headerIdx) : []).map((r) => r.join(' ').trim()).filter((t) => t && t !== title);
  const header = headerIdx >= 0 ? records[headerIdx] : [];
  const rows = headerIdx >= 0 ? records.slice(headerIdx + 1) : [];
  printReport({
    title,
    meta: [...pre, ...extraMeta, `تعداد ردیف: ${rows.length.toLocaleString('fa-IR')}`],
    sections: [{ columns: header, rows }],
    ...rest,
  });
};

/* ---------------------------------------------------------------- */
/*  چاپ یک بخش از صفحه (کارنامه، گواهی، شناسنامه آماری) به‌صورت A4    */
/* ---------------------------------------------------------------- */

export const printElement = (el: Element | null, opts: { title: string; landscape?: boolean }) => {
  if (!el) {
    alert('محتوایی برای چاپ پیدا نشد.');
    return;
  }
  // استایل‌های برنامه برای همان بخش + قاب رسمی خروجی‌ها
  const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
    .map((n) => n.outerHTML)
    .join('\n');
  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('.no-print, button').forEach((n) => n.remove());
  const html = frameDocument({
    title: opts.title,
    bodyHtml: `<div class="print-doc">${clone.outerHTML}</div>`,
    landscape: opts.landscape,
    extraCss: `
html body { background: #fff !important; padding: 0 34px !important; }
.print-doc { width: 100%; font-size: 12px; }
.print-doc * { box-shadow: none !important; max-height: none !important; }
.print-doc .overflow-hidden, .print-doc .overflow-y-auto, .print-doc .overflow-auto, .print-doc .overflow-x-auto { overflow: visible !important; }
.print-doc .fixed, .print-doc .sticky { position: static !important; }
.print-doc table { break-inside: auto; } .print-doc tr { break-inside: avoid; }
`,
  }).replace('<meta charset="utf-8">', `<meta charset="utf-8">${styles}`); // استایل برنامه قبل از قالب تا قالب غالب باشد
  void outputPdf(html, !!opts.landscape, opts.title);
};
