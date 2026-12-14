/**
 * قطعه‌های یکدست صفحه‌ها (الگوی طرح مرجع):
 * آیکن خودکار سربرگ، پنل سفید با عنوان، نمایشگر درصد نیم‌دایره، نوار اطلاعات و کادر یادداشت رنگی.
 */
import React from 'react';
import { useAppStore } from '../../store';
import { getNavSections, HOME_ITEM } from '../layout/navConfig';

/** آیکن صفحه فعلی (از روی منو) — داخل سربرگ صفحه‌ها قرار می‌گیرد */
export const PageIcon: React.FC = () => {
  const { currentUser, activeTab } = useAppStore();
  const item =
    getNavSections(currentUser.role)
      .flatMap((s) => s.items)
      .find((i) => i.id === activeTab) || HOME_ITEM;
  const Icon = item.icon;
  return (
    <span className="page-icon hidden sm:flex w-14 h-14 shrink-0 rounded-2xl bg-gradient-to-br from-teal-50 to-teal-100 text-teal-700 items-center justify-center shadow-inner">
      <Icon className="w-7 h-7" strokeWidth={1.8} />
    </span>
  );
};

/** پنل سفید با سرتیتر */
export const Panel: React.FC<{
  title?: React.ReactNode;
  icon?: React.ElementType;
  extra?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}> = ({ title, icon: Icon, extra, className = '', bodyClassName = 'p-4', children }) => (
  <section className={`card-soft rounded-2xl bg-white border ${className}`}>
    {(title || extra) && (
      <div className="flex items-center justify-between gap-3 px-4 pt-4">
        <h2 className="flex items-center gap-2 text-sm md:text-base font-extrabold text-teal-950">
          {Icon && <Icon className="w-5 h-5 text-teal-600" />}
          {title}
        </h2>
        {extra}
      </div>
    )}
    <div className={bodyClassName}>{children}</div>
  </section>
);

/** نمایشگر درصد نیم‌دایره */
export const RingGauge: React.FC<{ percent: number; label: string; caption?: React.ReactNode }> = ({ percent, label, caption }) => {
  const p = Math.max(0, Math.min(100, Math.round(percent)));
  const r = 40;
  const len = Math.PI * r;
  const color = p >= 80 ? '#1f9e69' : p >= 50 ? '#d97706' : '#e11d48';
  return (
    <div className="card-soft flex items-center gap-3 rounded-2xl bg-gradient-to-b from-teal-50/70 to-white border px-4 py-3">
      <div className="text-right">
        <p className="text-xs text-slate-500">{label}</p>
        {caption && <div className="mt-1">{caption}</div>}
      </div>
      <div className="relative w-28 h-16 shrink-0">
        <svg viewBox="0 0 100 56" className="w-full h-full">
          <path d="M10 50 A40 40 0 0 1 90 50" fill="none" stroke="#e3efe8" strokeWidth="9" strokeLinecap="round" />
          <path
            d="M10 50 A40 40 0 0 1 90 50"
            fill="none"
            stroke={color}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={`${(len * p) / 100} ${len}`}
            style={{ transition: 'stroke-dasharray .6s ease' }}
          />
        </svg>
        <span className="absolute inset-x-0 bottom-0 text-center text-xl font-extrabold text-teal-950 tabular-nums">
          {p.toLocaleString('fa-IR')}٪
        </span>
      </div>
    </div>
  );
};

/** نوار اطلاعات (ساعت، تاریخ، مکان و ...) */
export const InfoStrip: React.FC<{ items: { icon: React.ElementType; label: string; value: React.ReactNode }[] }> = ({ items }) => (
  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-2xl bg-slate-50 border border-slate-200/70 p-3">
    {items.map(({ icon: Icon, label, value }) => (
      <div key={label} className="flex items-center gap-2 text-xs text-slate-700 min-w-0">
        <span className="w-8 h-8 rounded-xl bg-white text-teal-600 flex items-center justify-center shrink-0 shadow-2xs">
          <Icon className="w-4 h-4" />
        </span>
        <span className="truncate">
          {label}: <strong className="text-slate-900">{value}</strong>
        </span>
      </div>
    ))}
  </div>
);

/** کادر یادداشت رنگی (دستور جلسه، مصوبات و ...) */
export const NoteBox: React.FC<{ tone: 'amber' | 'green'; icon?: React.ElementType; title: string; children: React.ReactNode }> = ({
  tone,
  icon: Icon,
  title,
  children,
}) => (
  <div
    className={`rounded-2xl border p-3.5 ${
      tone === 'amber' ? 'bg-amber-50/70 border-amber-200/80' : 'bg-emerald-50/70 border-emerald-200/80'
    }`}
  >
    <h4 className={`flex items-center gap-2 text-xs font-extrabold mb-1.5 ${tone === 'amber' ? 'text-amber-900' : 'text-emerald-900'}`}>
      {Icon && <Icon className="w-4 h-4" />}
      {title}
    </h4>
    <div className="text-xs text-slate-700 leading-relaxed">{children}</div>
  </div>
);

/** برچسب کوچک رنگی */
export const Tag: React.FC<{ tone?: 'amber' | 'green' | 'teal' | 'rose' | 'slate'; children: React.ReactNode }> = ({ tone = 'teal', children }) => {
  const cls = {
    amber: 'bg-amber-100 text-amber-800',
    green: 'bg-emerald-100 text-emerald-800',
    teal: 'bg-teal-100 text-teal-800',
    rose: 'bg-rose-100 text-rose-800',
    slate: 'bg-slate-100 text-slate-600',
  }[tone];
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold shrink-0 ${cls}`}>{children}</span>;
};
