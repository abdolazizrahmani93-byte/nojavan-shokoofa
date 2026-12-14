/**
 * ویرایشگر قالب خروجی‌های PDF و اکسل (مدیر سامانه)
 * سمت راست: تنظیمات؛ سمت چپ: پیش‌نمایش زنده همان خروجی واقعی.
 */
import React, { useMemo, useState } from 'react';
import { RotateCcw, FileDown, ImagePlus, Trash2, Plus, ArrowUp, ArrowDown, Type, LayoutTemplate, Eye, Palette, PenLine, FileSpreadsheet } from 'lucide-react';
import { useAppStore } from '../../store';
import { setDocTemplate, DocTemplate, LogoPosition, TitleAlign, SignatureMode } from '../../utils/docTemplate';
import { reportHtml, reportCardHtml, certificateHtml, printReport, printReportCard, printCertificate } from '../../utils/pdfReport';
import { compressImage } from '../../utils/imageUtils';
import { FONT_CATALOG, FONT_GROUP_TITLE, FontGroup, ensureFontLoaded, fontStack, getFont, customFontFace } from '../../data/persianFonts';

/** انتخاب قلم با نمونه زنده */
export const FontPicker: React.FC<{ value: string; onChange: (id: string) => void; customName?: string; hasCustom: boolean }> = ({ value, onChange, customName, hasCustom }) => {
  const groups = (['free', 'google', 'system', 'local'] as FontGroup[]).map((g) => ({ g, items: FONT_CATALOG.filter((f) => f.group === g) }));
  React.useEffect(() => {
    ensureFontLoaded(value);
  }, [value]);
  const f = getFont(value);
  return (
    <div className="space-y-2">
      <select value={value} onChange={(e) => onChange(e.target.value)} className={input}>
        {groups.map(({ g, items }) => (
          <optgroup key={g} label={FONT_GROUP_TITLE[g]}>
            {items
              .filter((it) => it.id !== 'custom' || hasCustom)
              .map((it) => (
                <option key={it.id} value={it.id}>
                  {it.id === 'custom' && customName ? customName : it.title} — {it.desc}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-right" style={{ fontFamily: fontStack(value) }}>
        <div className="text-lg font-bold text-teal-950">کارنامه جامع آموزشی نوجوان شکوفا</div>
        <div className="text-sm text-slate-700">بدین‌وسیله گواهی می‌شود دانش‌آموز گرامی با موفقیت دوره را به پایان رسانده است. ۱۲۳۴۵۶۷۸۹۰</div>
      </div>
      {f.group === 'system' && (
        <p className="text-[12px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
          این قلم فقط روی دستگاهی که آن را نصب دارد درست دیده می‌شود. برای اینکه روی همه گوشی‌ها و رایانه‌ها یکسان باشد، فایل همین قلم را در «قلم اختصاصی» پایین بارگذاری کنید.
        </p>
      )}
    </div>
  );
};

type PreviewKind = 'report' | 'card' | 'cert';

const SAMPLE_REPORT = {
  title: 'گزارش نمونه فهرست دانش‌آموزان',
  meta: ['واحد: همه واحدها', 'جنسیت: همه'],
  cards: [
    { label: 'کل دانش‌آموزان', value: 48 },
    { label: 'پسران', value: 30 },
    { label: 'دختران', value: 18 },
  ],
  sections: [
    {
      heading: 'فهرست دانش‌آموزان',
      columns: ['نام و نام خانوادگی', 'واحد', 'کلاس', 'حضور', 'وضعیت'],
      rows: [
        ['امیرعلی کریمی', 'واحد کنگ', 'رباتیک', '۹۲٪', 'عادی'],
        ['محمد رضایی', 'واحد بندرخمیر', 'قرآن و معارف', '۸۵٪', 'عادی'],
        ['زهرا احمدی', 'واحد کنگ', 'هنر و خلاقیت', '۷۴٪', 'هشدار غیبت'],
        ['علی حسینی', 'واحد بندرخمیر', 'فوتسال', '۹۸٪', 'عادی'],
      ],
    },
  ],
  signatures: ['تهیه‌کننده', 'مدیر واحد', 'مسئول شاخه'],
};

const SAMPLE_CARD = {
  id: 'rc_sample',
  studentName: 'امیرعلی کریمی',
  academicYearTitle: 'سال تحصیلی ۱۴۰۴ - ۱۴۰۵',
  unitName: 'واحد کنگ',
  issueDate: '۱۴۰۵/۰۸/۲۸',
  items: [
    { classTitle: 'کارگاه رباتیک و هوش مصنوعی', coachName: 'استاد علی حسینی', attendancePercent: 95, continuousScore: 18.5, finalScore: 19, qualitativeGrade: 'خیلی خوب', coachNote: 'مشارکت فعال و انگیزه بالا در تکالیف عملی.' },
    { classTitle: 'حکمت و تدبیر در آیات برگزیده', coachName: 'آقای مهدی صادقی', attendancePercent: 88, continuousScore: 18, finalScore: 18.5, qualitativeGrade: 'خوب', coachNote: 'پویایی فکری و پرسشگری خوب.' },
  ],
  averageScore: 18.75,
  generalQualitativeEvaluation: 'دارای تعهد اخلاقی برجسته و پیشرفت چشمگیر.',
  unitManagerApproval: true,
};

const SAMPLE_CERT = {
  studentName: 'امیرعلی کریمی',
  nationalId: '۳۴۲۰۱۲۳۴۵۶',
  studentCode: '14050042',
  unitName: 'واحد کنگ',
  certificateTitle: 'پایان دوره سطح ۱ منهج تربیتی نوجوان شکوفا',
  gpaOrGrade: 'عالی',
  issuedByManagerName: 'مدیر واحد کنگ',
  certificateNumber: 'CRT-1405-018',
  issueDate: '۱۴۰۵/۰۸/۲۸',
};

const input = 'w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white focus:border-teal-700 focus:outline-hidden';

const Section: React.FC<{ icon: React.ElementType; title: string; children: React.ReactNode }> = ({ icon: Icon, title, children }) => (
  <section className="card-soft rounded-2xl bg-white border p-4 space-y-3">
    <h3 className="flex items-center gap-2 text-sm font-extrabold text-teal-950">
      <Icon className="w-4 h-4 text-teal-600" />
      {title}
    </h3>
    {children}
  </section>
);

const Field: React.FC<{ label: string; children: React.ReactNode; hint?: string }> = ({ label, children, hint }) => (
  <label className="block">
    <span className="block text-xs font-semibold text-slate-700 mb-1">{label}</span>
    {children}
    {hint && <span className="block text-[12px] text-slate-500 mt-1">{hint}</span>}
  </label>
);

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-100">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          className={`tap flex-1 min-w-[64px] px-2.5 py-1.5 rounded-lg text-xs font-bold ${
            value === o.v ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}

const Toggle: React.FC<{ label: string; checked: boolean; onChange: (v: boolean) => void }> = ({ label, checked, onChange }) => (
  <label className="flex items-center justify-between gap-3 py-1.5 cursor-pointer">
    <span className="text-xs text-slate-700">{label}</span>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-10 h-6 rounded-full transition-colors shrink-0 ${checked ? 'bg-teal-600' : 'bg-slate-300'}`}
    >
      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${checked ? 'right-0.5' : 'right-[18px]'}`} />
    </button>
  </label>
);

export const DocTemplateEditor: React.FC = () => {
  const { docTemplate: t, updateDocTemplate: up, resetDocTemplate, currentUser } = useAppStore();
  const [preview, setPreview] = useState<PreviewKind>('report');
  const [logoError, setLogoError] = useState('');
  const [fontError, setFontError] = useState('');

  // قلم بارگذاری‌شده در خود برنامه هم برای نمونه‌ها شناخته شود
  React.useEffect(() => {
    const id = 'ns-custom-font';
    let el = document.getElementById(id) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement('style');
      el.id = id;
      document.head.appendChild(el);
    }
    el.textContent = customFontFace(t.customFontRegular, t.customFontBold);
  }, [t.customFontRegular, t.customFontBold]);

  const onFont = (key: 'customFontRegular' | 'customFontBold', file?: File) => {
    setFontError('');
    if (!file) return;
    if (!/\.(ttf|otf|woff2?)$/i.test(file.name)) return setFontError('فقط فایل قلم (ttf، otf، woff یا woff2) قابل قبول است.');
    if (file.size > 350 * 1024) return setFontError('حجم فایل قلم بیشتر از ۳۵۰ کیلوبایت است. نسخه woff2 همان قلم معمولاً کم‌حجم‌تر است.');
    const r = new FileReader();
    r.onload = () => up({ [key]: String(r.result), ...(t.customFontName ? {} : { customFontName: file.name.replace(/\.[^.]+$/, '') }) } as Partial<DocTemplate>);
    r.onerror = () => setFontError('خواندن فایل قلم ممکن نشد.');
    r.readAsDataURL(file);
  };

  // پیش‌نمایش با همان کد خروجی واقعی ساخته می‌شود
  const previewHtml = useMemo(() => {
    setDocTemplate(t);
    if (preview === 'card') return reportCardHtml(SAMPLE_CARD);
    if (preview === 'cert') return certificateHtml(SAMPLE_CERT);
    return reportHtml(SAMPLE_REPORT).html;
  }, [t, preview]);

  const landscape = preview === 'cert';
  const pw = landscape ? 1123 : 794;
  const ph = landscape ? 794 : 1123;
  const scale = landscape ? 0.42 : 0.5;

  if (currentUser.role !== 'system_admin') {
    return <p className="text-xs text-slate-500">فقط مدیر سامانه می‌تواند قالب خروجی‌ها را ویرایش کند.</p>;
  }

  const setSig = (i: number, v: string) => up({ customSignatures: t.customSignatures.map((s, k) => (k === i ? v : s)) });
  const moveSig = (i: number, d: -1 | 1) => {
    const a = [...t.customSignatures];
    const j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    up({ customSignatures: a });
  };

  const onLogo = async (file?: File) => {
    setLogoError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) return setLogoError('فقط فایل تصویری انتخاب کنید.');
    try {
      up({ customLogo: await compressImage(file, 320, 0.9) });
    } catch {
      setLogoError('خواندن تصویر ممکن نشد.');
    }
  };

  const samplePdf = () => {
    if (preview === 'card') printReportCard(SAMPLE_CARD);
    else if (preview === 'cert') printCertificate(SAMPLE_CERT);
    else printReport(SAMPLE_REPORT);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_auto] gap-5 items-start">
      {/* تنظیمات */}
      <div className="space-y-4 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={samplePdf} className="tap inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800">
            <FileDown className="w-4 h-4" />
            دریافت PDF نمونه
          </button>
          <button
            onClick={() => window.confirm('همه تنظیمات قالب خروجی به حالت اولیه برگردد؟') && resetDocTemplate()}
            className="tap inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50"
          >
            <RotateCcw className="w-4 h-4" />
            بازگشت به پیش‌فرض
          </button>
          <span className="text-[12px] text-slate-500">تغییرات خودکار ذخیره می‌شود و روی همه خروجی‌ها اعمال می‌شود.</span>
        </div>

        <Section icon={LayoutTemplate} title="سربرگ و جای لوگو">
          <Field label="جای لوگو">
            <Segmented<LogoPosition>
              value={t.logoPosition}
              onChange={(v) => up({ logoPosition: v })}
              options={[
                { v: 'right', l: 'راست' },
                { v: 'center', l: 'وسط' },
                { v: 'left', l: 'چپ' },
                { v: 'hidden', l: 'بدون لوگو' },
              ]}
            />
          </Field>
          <Field label={`اندازه لوگو: ${t.logoSize.toLocaleString('fa-IR')} پیکسل`}>
            <input type="range" min={48} max={140} step={4} value={t.logoSize} onChange={(e) => up({ logoSize: +e.target.value })} className="w-full accent-teal-700" />
          </Field>
          <Field label="جای عنوان و متن‌های سربرگ">
            <Segmented<TitleAlign>
              value={t.titleAlign}
              onChange={(v) => up({ titleAlign: v })}
              options={[
                { v: 'right', l: 'راست' },
                { v: 'center', l: 'وسط' },
                { v: 'left', l: 'چپ' },
              ]}
            />
          </Field>
          <Field label="لوگوی خروجی‌ها" hint="اگر خالی باشد، لوگوی خود برنامه استفاده می‌شود.">
            <div className="flex items-center gap-2">
              {t.customLogo && <img src={t.customLogo} alt="" className="w-12 h-12 rounded-xl object-contain border border-slate-200" />}
              <label className="tap inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-50 text-teal-800 text-xs font-bold cursor-pointer hover:bg-teal-100">
                <ImagePlus className="w-4 h-4" />
                {t.customLogo ? 'تعویض لوگو' : 'بارگذاری لوگو'}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => onLogo(e.target.files?.[0])} />
              </label>
              {t.customLogo && (
                <button onClick={() => up({ customLogo: '' })} className="tap inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100">
                  <Trash2 className="w-4 h-4" />
                  حذف
                </button>
              )}
            </div>
            {logoError && <span className="block text-xs text-rose-700 mt-1">{logoError}</span>}
          </Field>
        </Section>

        <Section icon={Type} title="متن‌های ثابت">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="متن بالای سربرگ">
              <input className={input} value={t.bism} onChange={(e) => up({ bism: e.target.value })} />
            </Field>
            <Field label="نام سامانه (زیر بسمه تعالی)">
              <input className={input} value={t.brandTitle} onChange={(e) => up({ brandTitle: e.target.value })} />
            </Field>
            <Field label="نام مجموعه (پایین صفحه)">
              <input className={input} value={t.orgName} onChange={(e) => up({ orgName: e.target.value })} />
            </Field>
            <Field label="شعار پایین صفحه">
              <input className={input} value={t.slogan} onChange={(e) => up({ slogan: e.target.value })} />
            </Field>
            <Field label="یادداشت پایین صفحه (اختیاری)">
              <input className={input} value={t.footerNote} onChange={(e) => up({ footerNote: e.target.value })} placeholder="مثلاً نشانی یا تلفن" />
            </Field>
            <Field label="عنوان کارنامه">
              <input className={input} value={t.reportCardTitle} onChange={(e) => up({ reportCardTitle: e.target.value })} />
            </Field>
            <Field label="عنوان گواهی‌نامه">
              <input className={input} value={t.certificateTitle} onChange={(e) => up({ certificateTitle: e.target.value })} />
            </Field>
            <Field label="نام مسئول شاخه (امضای گواهی‌نامه)">
              <input className={input} value={t.certificateSignerName} onChange={(e) => up({ certificateSignerName: e.target.value })} placeholder="مثلاً شیخ ... (خالی = فقط عنوان سمت)" />
            </Field>
          </div>
        </Section>

        <Section icon={Type} title="قلم خروجی‌ها">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="قلم متن و جدول‌ها">
              <FontPicker value={t.bodyFontId} onChange={(v) => up({ bodyFontId: v })} customName={t.customFontName} hasCustom={!!t.customFontRegular} />
            </Field>
            <Field label="قلم عنوان‌ها">
              <FontPicker value={t.titleFontId} onChange={(v) => up({ titleFontId: v })} customName={t.customFontName} hasCustom={!!t.customFontRegular} />
            </Field>
          </div>
          <div className="rounded-xl border border-dashed border-slate-300 p-3 space-y-2">
            <p className="text-xs font-bold text-slate-800">قلم اختصاصی (مثلاً بی‌نازنین یا ایران‌سنس که خریده‌اید)</p>
            <p className="text-[12px] text-slate-500">فایل قلم (ttf، otf، woff یا woff2) را بارگذاری کنید تا روی همه دستگاه‌ها در خروجی‌ها استفاده شود. حداکثر ۳۵۰ کیلوبایت برای هر فایل (این فایل برای همه کاربران هماهنگ می‌شود).</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 items-end">
              <Field label="نام نمایشی قلم">
                <input className={input} value={t.customFontName} onChange={(e) => up({ customFontName: e.target.value })} placeholder="مثلاً بی نازنین" />
              </Field>
              {(
                [
                  ['customFontRegular', 'فایل معمولی'],
                  ['customFontBold', 'فایل ضخیم (اختیاری)'],
                ] as ['customFontRegular' | 'customFontBold', string][]
              ).map(([k, l]) => (
                <Field key={k} label={l}>
                  <div className="flex items-center gap-1.5">
                    <label className="tap flex-1 text-center px-3 py-2 rounded-lg bg-teal-50 text-teal-800 text-xs font-bold cursor-pointer hover:bg-teal-100">
                      {t[k] ? 'تعویض فایل ✓' : 'انتخاب فایل'}
                      <input type="file" accept=".ttf,.otf,.woff,.woff2" className="hidden" onChange={(e) => onFont(k, e.target.files?.[0])} />
                    </label>
                    {t[k] && (
                      <button onClick={() => up({ [k]: '' } as Partial<DocTemplate>)} className="p-2 rounded-lg text-rose-600 hover:bg-rose-50" title="حذف">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </Field>
              ))}
            </div>
            {fontError && <p className="text-xs text-rose-700">{fontError}</p>}
            {t.customFontRegular && (
              <button
                onClick={() => up({ bodyFontId: 'custom', titleFontId: 'custom' })}
                className="tap px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-bold hover:bg-teal-800"
              >
                استفاده از این قلم برای متن و عنوان
              </button>
            )}
          </div>
        </Section>

        <Section icon={Eye} title="نمایش بخش‌ها">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
            <Toggle label="«بسمه تعالی»" checked={t.showBism} onChange={(v) => up({ showBism: v })} />
            <Toggle label="نام سامانه" checked={t.showBrandTitle} onChange={(v) => up({ showBrandTitle: v })} />
            <Toggle label="نقش موج بالای صفحه" checked={t.showTopDeco} onChange={(v) => up({ showTopDeco: v })} />
            <Toggle label="نقش موج پایین صفحه" checked={t.showBottomDeco} onChange={(v) => up({ showBottomDeco: v })} />
            <Toggle label="شعار پایین صفحه" checked={t.showSlogan} onChange={(v) => up({ showSlogan: v })} />
            <Toggle label="تاریخ تهیه" checked={t.showDate} onChange={(v) => up({ showDate: v })} />
            <Toggle label="نام مجموعه در پایین" checked={t.showOrgFooter} onChange={(v) => up({ showOrgFooter: v })} />
            <Toggle label="شماره صفحه" checked={t.showPageNumbers} onChange={(v) => up({ showPageNumbers: v })} />
            <Toggle label="مهر واحد (کارنامه و گواهی)" checked={t.showStamp} onChange={(v) => up({ showStamp: v })} />
          </div>
        </Section>

        <Section icon={Palette} title="رنگ‌ها و اندازه متن">
          <div className="grid grid-cols-3 gap-3">
            {(
              [
                ['colorPrimary', 'رنگ اصلی'],
                ['colorAccent', 'رنگ دوم'],
                ['colorGold', 'رنگ طلایی'],
              ] as [keyof DocTemplate, string][]
            ).map(([k, l]) => (
              <Field key={k} label={l}>
                <input type="color" value={t[k] as string} onChange={(e) => up({ [k]: e.target.value } as Partial<DocTemplate>)} className="w-full h-10 rounded-lg border border-slate-300 cursor-pointer" />
              </Field>
            ))}
          </div>
          <Field label={`اندازه متن‌ها: ${Math.round(t.fontScale * 100).toLocaleString('fa-IR')}٪`}>
            <input type="range" min={0.8} max={1.3} step={0.05} value={t.fontScale} onChange={(e) => up({ fontScale: +e.target.value })} className="w-full accent-teal-700" />
          </Field>
        </Section>

        <Section icon={PenLine} title="امضای پایین صفحه">
          <Field label="امضاهای گزارش‌ها">
            <Segmented<SignatureMode>
              value={t.signatureMode}
              onChange={(v) => up({ signatureMode: v })}
              options={[
                { v: 'report', l: 'طبق هر گزارش' },
                { v: 'custom', l: 'امضاهای ثابت من' },
                { v: 'none', l: 'بدون امضا' },
              ]}
            />
          </Field>
          {t.signatureMode === 'custom' && (
            <div className="space-y-2">
              {t.customSignatures.map((sg, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <span className="w-6 text-center text-xs font-bold text-slate-400">{(i + 1).toLocaleString('fa-IR')}</span>
                  <input className={input} value={sg} onChange={(e) => setSig(i, e.target.value)} placeholder="عنوان امضاکننده" />
                  <button onClick={() => moveSig(i, -1)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100" title="جابه‌جایی به راست">
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button onClick={() => moveSig(i, 1)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100" title="جابه‌جایی به چپ">
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button onClick={() => up({ customSignatures: t.customSignatures.filter((_, k) => k !== i) })} className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50" title="حذف">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {t.customSignatures.length < 5 && (
                <button
                  onClick={() => up({ customSignatures: [...t.customSignatures, ''] })}
                  className="tap inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-800 text-xs font-bold hover:bg-teal-100"
                >
                  <Plus className="w-4 h-4" />
                  افزودن امضا
                </button>
              )}
              <p className="text-[12px] text-slate-500">ترتیب از راست به چپ است (اولی سمت راست صفحه).</p>
            </div>
          )}
          <Field label="شکل جای امضا">
            <Segmented<'dots' | 'line' | 'box'>
              value={t.signatureStyle}
              onChange={(v) => up({ signatureStyle: v })}
              options={[
                { v: 'dots', l: 'نقطه‌چین' },
                { v: 'line', l: 'خط' },
                { v: 'box', l: 'کادر' },
              ]}
            />
          </Field>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {t.reportCardSignatures.map((sg, i) => (
              <Field key={i} label={`امضای ${['راست', 'وسط', 'چپ'][i]} کارنامه`}>
                <input
                  className={input}
                  value={sg}
                  onChange={(e) => {
                    const a = [...t.reportCardSignatures] as [string, string, string];
                    a[i] = e.target.value;
                    up({ reportCardSignatures: a });
                  }}
                />
              </Field>
            ))}
          </div>
        </Section>

        <Section icon={FileSpreadsheet} title="خروجی اکسل">
          <Toggle label="سربرگ در بالای فایل اکسل (نام سامانه، عنوان، نام مجموعه و تاریخ)" checked={t.excelHeader} onChange={(v) => up({ excelHeader: v })} />
          <Toggle label="ردیف امضا در پایین فایل اکسل (امضاهای ثابت بالا)" checked={t.excelSignatures} onChange={(v) => up({ excelSignatures: v })} />
          <p className="text-[12px] text-slate-500">رنگ سرستون جدول‌های اکسل همان «رنگ اصلی» است.</p>
        </Section>
      </div>

      {/* پیش‌نمایش زنده */}
      <div className="xl:sticky xl:top-0 space-y-2">
        <Segmented<PreviewKind>
          value={preview}
          onChange={setPreview}
          options={[
            { v: 'report', l: 'گزارش جدولی' },
            { v: 'card', l: 'کارنامه' },
            { v: 'cert', l: 'گواهی‌نامه' },
          ]}
        />
        <div
          className="card-soft rounded-2xl border bg-slate-100 overflow-hidden mx-auto"
          style={{ width: pw * scale, height: ph * scale }}
          aria-label="پیش‌نمایش خروجی"
        >
          <iframe
            title="پیش‌نمایش"
            srcDoc={previewHtml.replace('</head>', `<style>html,body{width:${pw}px}body{min-height:${ph}px;display:flex;flex-direction:column}.deco-bottom{margin-top:auto!important}.foot-meta{margin-top:auto}.foot-meta+.deco-bottom{margin-top:6px!important}</style></head>`)}
            style={{ width: pw, height: ph, border: 0, transform: `scale(${scale})`, transformOrigin: 'top right', background: '#fff' }}
            sandbox="allow-same-origin"
          />
        </div>
        <p className="text-[12px] text-slate-500 text-center">پیش‌نمایش صفحه اول؛ خروجی واقعی همین است.</p>
      </div>
    </div>
  );
};
