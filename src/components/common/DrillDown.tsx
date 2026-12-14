/**
 * فهرست‌های مرحله‌ای:
 *  ۱) اول گروه‌ها (مثلاً واحدها) به‌صورت کاشی نمایش داده می‌شوند.
 *  ۲) با انتخاب یک گروه، فقط نام اعضا در کادرهای جمع‌وجور می‌آید.
 *  ۳) با «مشخصات کامل» (گوشه پایین چپ هر کادر) همان کادر باز می‌شود و همه جزئیات دیده می‌شود.
 */
import React, { useState } from 'react';
import { Building2, ChevronLeft, ChevronDown, ArrowRight, Search } from 'lucide-react';
import { pressFeedback } from '../../utils/press';

const fa = (n: number) => n.toLocaleString('fa-IR');

export interface DrillGroup {
  id: string;
  title: string;
  subtitle?: string;
  count: number;
  icon?: React.ElementType;
}

/** کاشی‌های گروه (مرحله اول) */
export const GroupGrid: React.FC<{
  groups: DrillGroup[];
  onSelect: (id: string) => void;
  countLabel?: string;
  emptyText?: string;
}> = ({ groups, onSelect, countLabel = 'نفر', emptyText = 'موردی برای نمایش نیست.' }) => {
  if (groups.length === 0) return <EmptyBox text={emptyText} />;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {groups.map((g) => {
        const Icon = g.icon || Building2;
        return (
          <button
            key={g.id}
            onClick={() => onSelect(g.id)}
            onPointerDown={pressFeedback}
            className="tap-tile card-soft group w-full flex items-center gap-3 p-4 rounded-2xl bg-white border text-right hover:border-teal-200"
          >
            <span className="tap-icon w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-50 to-teal-100 text-teal-700 flex items-center justify-center shrink-0">
              <Icon className="w-6 h-6" strokeWidth={1.8} />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-bold text-slate-900 line-clamp-2 leading-6">{g.title}</span>
              {g.subtitle && <span className="block text-xs text-slate-500 truncate mt-0.5">{g.subtitle}</span>}
            </span>
            <span className="shrink-0 text-center">
              <span className="block text-lg font-extrabold text-teal-800 tabular-nums leading-none">{fa(g.count)}</span>
              <span className="block text-[12px] text-slate-500 mt-1">{countLabel}</span>
            </span>
            <ChevronLeft className="w-4 h-4 text-slate-300 group-hover:text-teal-600 shrink-0" />
          </button>
        );
      })}
    </div>
  );
};

/** نوار بازگشت به مرحله قبل */
export const DrillBack: React.FC<{ title: string; backLabel?: string; onBack: () => void; count?: number; countLabel?: string }> = ({
  title,
  backLabel = 'همه واحدها',
  onBack,
  count,
  countLabel = 'نفر',
}) => (
  <div className="flex items-center justify-between gap-3 mb-3">
    <div className="flex items-center gap-2 min-w-0">
      <button
        onClick={onBack}
        onPointerDown={pressFeedback}
        className="tap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-teal-800 hover:bg-teal-50 shrink-0"
      >
        <ArrowRight className="w-4 h-4" />
        {backLabel}
      </button>
      <h3 className="text-sm font-extrabold text-teal-950 truncate">{title}</h3>
    </div>
    {count !== undefined && (
      <span className="text-xs text-slate-500 shrink-0">
        {fa(count)} {countLabel}
      </span>
    )}
  </div>
);

/** کادر جمع‌وجور با «مشخصات کامل» */
export const ExpandableCard: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  avatar?: React.ReactNode;
  /** برچسب کوچک کنار نام (وضعیت و ...) */
  badge?: React.ReactNode;
  /** دکمه‌های سریع که همیشه دیده می‌شوند (اختیاری) */
  actions?: React.ReactNode;
  children?: React.ReactNode;
  defaultOpen?: boolean;
  moreLabel?: string;
}> = ({ title, subtitle, avatar, badge, actions, children, defaultOpen = false, moreLabel = 'مشخصات کامل' }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`card-soft rounded-2xl bg-white border transition-colors ${open ? 'border-teal-200' : ''}`}>
      <div className="flex items-center gap-3 p-3.5">
        {avatar}
        <div className="flex-1 min-w-0">
          <div className="flex items-start gap-2 min-w-0">
            <h4 className="text-sm font-bold text-slate-900 line-clamp-2 leading-6">{title}</h4>
            {badge}
          </div>
          {subtitle && <div className="text-xs text-slate-500 truncate mt-0.5">{subtitle}</div>}
        </div>
        {actions && <div className="flex items-center gap-1 shrink-0">{actions}</div>}
      </div>
      {children && (
        <>
          <div className="reveal-body" data-open={open}>
            <div>
              <div className="px-3.5 pb-3 pt-1 border-t border-dashed border-slate-200 text-xs text-slate-700 space-y-2.5">{children}</div>
            </div>
          </div>
          <div className="flex justify-end px-2 pb-2">
            <button
              onClick={() => setOpen((v) => !v)}
              onPointerDown={pressFeedback}
              aria-expanded={open}
              className="tap inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-teal-700 hover:bg-teal-50"
            >
              {open ? 'بستن' : moreLabel}
              <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </>
      )}
    </div>
  );
};

/** ردیف «عنوان: مقدار» داخل جزئیات */
export const DetailRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-start gap-2">
    <span className="text-slate-500 shrink-0 min-w-[88px]">{label}</span>
    <span className="font-medium text-slate-800 min-w-0 break-words">{children}</span>
  </div>
);

/** دایره حرف اول نام */
export const InitialAvatar: React.FC<{ name: string; src?: string }> = ({ name, src }) =>
  src ? (
    <img src={src} alt="" referrerPolicy="no-referrer" className="w-11 h-11 rounded-full object-cover shrink-0 border-2 border-white shadow-sm" />
  ) : (
    <span className="w-11 h-11 rounded-full bg-gradient-to-br from-teal-100 to-teal-200 text-teal-800 flex items-center justify-center font-extrabold text-base shrink-0">
      {(name || '؟').trim().charAt(0)}
    </span>
  );

export const EmptyBox: React.FC<{ text: string }> = ({ text }) => (
  <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center text-xs text-slate-500">{text}</div>
);

/** کادر جست‌وجوی یکدست */
export const SearchBox: React.FC<{ value: string; onChange: (v: string) => void; placeholder?: string }> = ({ value, onChange, placeholder }) => (
  <div className="relative flex-1 min-w-[200px]">
    <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full text-xs pr-9 pl-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-teal-600 text-right"
    />
  </div>
);
