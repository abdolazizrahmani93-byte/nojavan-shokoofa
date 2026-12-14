/**
 * مدیریت میز کار — داخل پروفایل هر کاربر
 * روشن/خاموش کردن میز کار، انتخاب و ترتیب بخش‌ها، و افزودن/حذف میانبرها
 */
import React, { useMemo } from 'react';
import { ArrowUp, ArrowDown, RotateCcw, Check, Plus, X, LayoutDashboard } from 'lucide-react';
import { useAppStore } from '../../store';
import { getNavSections } from './navConfig';
import { DESK_WIDGETS, DeskPrefs, useDeskPrefs, checkerTone } from '../../utils/deskPrefs';

const Switch: React.FC<{ on: boolean; onChange: (v: boolean) => void; label: string }> = ({ on, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    onClick={() => onChange(!on)}
    className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${on ? 'bg-teal-600' : 'bg-slate-300'}`}
  >
    <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${on ? 'right-0.5' : 'right-[1.375rem]'}`} />
  </button>
);

const move = <T,>(arr: T[], i: number, d: number) => {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const out = [...arr];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
};

export const DeskManager: React.FC = () => {
  const { currentUser } = useAppStore();
  const sections = getNavSections(currentUser.role);
  const allItems = useMemo(() => sections.flatMap((s) => s.items).filter((it) => it.id !== 'dashboard'), [sections]);
  const validPins = useMemo(() => allItems.map((it) => it.id), [allItems]);
  const defaultPins = useMemo(
    () => sections.map((s) => s.items.find((it) => it.id !== 'dashboard')?.id).filter(Boolean).slice(0, 6) as string[],
    [sections]
  );
  const [desk, save, reset] = useDeskPrefs(defaultPins, validPins);
  const set = (patch: Partial<DeskPrefs>) => save({ ...desk, ...patch });
  const byId = (id: string) => allItems.find((it) => it.id === id);

  return (
    <div className="space-y-5">
      {/* روشن / خاموش */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/60 p-4">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-teal-700 text-white flex items-center justify-center">
            <LayoutDashboard className="w-5 h-5" />
          </span>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">نمایش میز کار در صفحه خانه</p>
            <p className="text-[11px] text-slate-500">اگر خاموش کنید، صفحه خانه فقط «دسترسی سریع» را نشان می‌دهد.</p>
          </div>
        </div>
        <Switch on={desk.enabled} onChange={(v) => set({ enabled: v })} label="نمایش میز کار" />
      </div>

      <div className={desk.enabled ? 'space-y-5' : 'space-y-5 opacity-50 pointer-events-none'} aria-disabled={!desk.enabled}>
        {/* بخش‌های میز کار */}
        <div>
          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">بخش‌های میز کار و ترتیب آن‌ها</h4>
          <div className="space-y-2">
            {desk.widgets.map((w, i) => {
              const meta = DESK_WIDGETS.find((x) => x.id === w.id)!;
              return (
                <div key={w.id} className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5">
                  <div className="flex flex-col">
                    <button type="button" onClick={() => set({ widgets: move(desk.widgets, i, -1) })} disabled={i === 0} className="p-0.5 text-slate-500 disabled:opacity-25" aria-label="بالاتر">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => set({ widgets: move(desk.widgets, i, 1) })} disabled={i === desk.widgets.length - 1} className="p-0.5 text-slate-500 disabled:opacity-25" aria-label="پایین‌تر">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs font-bold ${w.on ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 line-through'}`}>{meta.label}</p>
                    <p className="text-[11px] text-slate-500 truncate">{meta.desc}</p>
                  </div>
                  <Switch
                    on={w.on}
                    onChange={(v) => set({ widgets: desk.widgets.map((x) => (x.id === w.id ? { ...x, on: v } : x)) })}
                    label={meta.label}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* میانبرهای انتخاب‌شده */}
        <div>
          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
            میانبرهای روی میز ({desk.pins.length.toLocaleString('fa-IR')})
          </h4>
          {desk.pins.length === 0 ? (
            <p className="text-[11px] text-slate-500 rounded-xl border border-dashed border-slate-300 p-3 text-center">از فهرست پایین بخش‌های دلخواه را اضافه کنید.</p>
          ) : (
            <div className="space-y-1.5">
              {desk.pins.map((id, i) => {
                const it = byId(id);
                if (!it) return null;
                const Icon = it.icon;
                return (
                  <div key={id} className="flex items-center gap-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-2">
                    <span className={`w-8 h-8 rounded-lg bg-gradient-to-br ${checkerTone(i)} text-white flex items-center justify-center shrink-0`}>
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="flex-1 text-xs font-semibold text-slate-800 dark:text-slate-100">{it.label}</span>
                    <button type="button" onClick={() => set({ pins: move(desk.pins, i, -1) })} disabled={i === 0} className="p-1 text-slate-500 disabled:opacity-25" aria-label="جلوتر">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => set({ pins: move(desk.pins, i, 1) })} disabled={i === desk.pins.length - 1} className="p-1 text-slate-500 disabled:opacity-25" aria-label="عقب‌تر">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => set({ pins: desk.pins.filter((p) => p !== id) })} className="p-1 text-rose-600 hover:bg-rose-50 rounded-md" aria-label="برداشتن از میز">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* همه بخش‌ها برای افزودن */}
        <div>
          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">افزودن به میز کار</h4>
          <div className="space-y-3">
            {sections.map((sec) => {
              const items = sec.items.filter((it) => it.id !== 'dashboard');
              if (!items.length) return null;
              return (
                <div key={sec.section}>
                  <p className="text-[11px] font-bold text-teal-800 mb-1.5">{sec.section}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((it) => {
                      const on = desk.pins.includes(it.id);
                      return (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => set({ pins: on ? desk.pins.filter((p) => p !== it.id) : [...desk.pins, it.id] })}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold border transition-colors ${
                            on ? 'bg-teal-700 border-teal-700 text-white' : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:border-teal-400'
                          }`}
                        >
                          {on ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                          {it.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <p className="text-[11px] text-slate-500">تغییرات فوراً روی حساب شما ذخیره می‌شود و در هر دستگاهی که وارد شوید همین چیدمان را می‌بینید.</p>
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold hover:bg-slate-200"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          بازگشت به چیدمان اولیه
        </button>
      </div>
    </div>
  );
};
