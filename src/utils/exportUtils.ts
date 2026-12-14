/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getDocTemplate, resolveSignatures } from './docTemplate';
import { todayJalaliText } from './dates';
import { getFont } from '../data/persianFonts';

export type Cell = string | number | boolean | null | undefined;

const download = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

const csvEscape = (v: Cell): string => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV با BOM (فارسی در Excel درست نمایش داده می‌شود) */
export const exportCsv = (filename: string, headers: string[], rows: Cell[][]) => {
  const lines = [headers, ...rows].map((r) => r.map(csvEscape).join(','));
  download(new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' }), `${filename}.csv`);
};

const htmlEscape = (v: Cell): string =>
  String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/**
 * فایل Excel (.xls) با قالب جدول؛ Excel آن را مستقیم باز می‌کند.
 * ممکن است Excel یک هشدار درباره قالب فایل نشان دهد که بی‌خطر است.
 */
export const exportExcel = (filename: string, sheetName: string, headers: string[], rows: Cell[][]) => {
  const t = getDocTemplate();
  const n = Math.max(1, headers.length);
  // اکسل از قلم نصب‌شده روی دستگاه استفاده می‌کند
  const ff = `font-family:'${getFont(t.bodyFontId).family}',Tahoma`;
  // سربرگ و امضاهای فایل اکسل طبق تنظیمات قالب خروجی
  const top = t.excelHeader
    ? [
        t.showBrandTitle && t.brandTitle ? `<tr><td colspan="${n}" style="font-size:15pt;font-weight:bold;text-align:center;color:${t.colorPrimary}">${htmlEscape(t.brandTitle)}</td></tr>` : '',
        `<tr><td colspan="${n}" style="font-size:13pt;font-weight:bold;text-align:center;background:${t.colorPrimary};color:#ffffff">${htmlEscape(sheetName)}</td></tr>`,
        `<tr><td colspan="${n}" style="text-align:center;color:#5b6b85">${htmlEscape([t.orgName, t.showDate ? `تاریخ تهیه: ${todayJalaliText()}` : ''].filter(Boolean).join(' — '))}</td></tr>`,
        `<tr><td colspan="${n}"></td></tr>`,
      ].join('')
    : '';
  const sigs = t.excelSignatures ? resolveSignatures(t.customSignatures) : [];
  const bottom = sigs.length
    ? `<tr><td colspan="${n}"></td></tr><tr>${sigs.map((s) => `<td style="text-align:center;font-weight:bold;height:40px;vertical-align:top">${htmlEscape(s)}</td>`).join('')}</tr>`
    : '';
  const head = `<tr>${headers.map((h) => `<th style="background:${t.colorPrimary};color:#ffffff;font-weight:bold">${htmlEscape(h)}</th>`).join('')}</tr>`;
  const body = rows
    .map((r) => `<tr>${r.map((c) => `<td style="mso-number-format:'\\@'">${htmlEscape(c)}</td>`).join('')}</tr>`)
    .join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>${htmlEscape(
    sheetName
  )}</x:Name><x:WorksheetOptions><x:DisplayRightToLeft/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head><body><table dir="rtl" style="${ff}">${top}</table><table dir="rtl" border="1" style="${ff}">${head}${body}</table><table dir="rtl" style="${ff}">${bottom}</table></body></html>`;
  download(new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8;' }), `${filename}.xls`);
};

/** چاپ یا ذخیره PDF یک جدول ساده با قالب رسمی خروجی‌ها */
export const printTable = (title: string, headers: string[], rows: Cell[][]) => {
  void import('./pdfReport').then((m) => m.printReport({ title, sections: [{ columns: headers, rows }] }));
};

/** تبدیل متن CSV قدیمی صفحه‌ها به فایل اکسل با قالب رسمی (سربرگ، رنگ و امضا از تنظیمات قالب خروجی) */
export const exportCsvTextAsExcel = (filename: string, title: string, csv: string) => {
  void import('./pdfReport').then(({ parseCsv }) => {
    const records = parseCsv(csv).filter((r) => r.some((c) => c.trim() !== ''));
    const headerIdx = records.findIndex((r) => r.length > 1);
    if (headerIdx < 0) return exportCsv(filename, ['مقدار'], records.map((r) => [r.join(' ')]));
    const pre = records.slice(0, headerIdx).map((r) => r.join(' ').trim()).filter(Boolean);
    const header = records[headerIdx];
    const rows: Cell[][] = records.slice(headerIdx + 1);
    exportExcel(filename, pre.length ? `${title} — ${pre.join(' · ')}` : title, header, rows);
  });
};
