/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { uid } from '../utils/uid';
import React, { useMemo, useState } from 'react';
import { useAppStore } from '../store';
import { DocTemplateEditor } from '../components/common/DocTemplateEditor';
import { OPTION_LIST_META, DEFAULT_OPTION_LISTS, OptionItem, OptionListKey } from '../data/defaultOptionLists';
import {
  PenLine,
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  AlertTriangle,
  RotateCcw,
  Save,
  Type,
  List,
  ListChecks,
  MousePointerClick,
  FileText,
} from 'lucide-react';

/* ------------------------------------------------------------------ */
/*  تعریف فهرست‌های داده‌ای قابل مدیریت توسط مدیر فنی                   */
/* ------------------------------------------------------------------ */

interface CollectionDef {
  key: string;
  label: string;
  where: string; // محل استفاده در کارتابل‌ها
  noAdd?: boolean;
}

const COLLECTIONS: CollectionDef[] = [
  { key: 'classes', label: 'کلاس‌ها', where: 'نظارت و بازدید میدانی ← کلاس هدف | کلاس‌های واحدها | آزمون‌ها' },
  { key: 'orgNodes', label: 'واحدها و ساختار سازمانی', where: 'نظارت و بازدید ← واحد هدف | امور مالی | کلاس‌ها | ساختار سازمانی' },
  { key: 'academicYears', label: 'سال‌های تحصیلی', where: 'مدیریت سال تحصیلی' },
  { key: 'coaches', label: 'مربیان و اساتید (فقط ویرایش و حذف؛ ثبت مربی با مدیر واحد است)', where: 'امور مربیان | کلاس‌ها', noAdd: true },
  { key: 'students', label: 'دانش‌آموزان', where: 'پرونده دانش‌آموزان' },
  { key: 'sessions', label: 'جلسات کلاسی', where: 'حضور و غیاب' },
  { key: 'assignments', label: 'تکالیف', where: 'تکالیف و آزمون‌ها' },
  { key: 'exams', label: 'آزمون‌ها', where: 'آزمون‌ها و ارزشیابی' },
  { key: 'events', label: 'اردوها و رویدادها', where: 'اردوها و رضایت‌نامه‌ها' },
  { key: 'workshops', label: 'کارگاه‌های آموزشی', where: 'کارگاه‌های توانمندسازی' },
  { key: 'library', label: 'کتابخانه اسناد و منابع', where: 'کتابخانه' },
  { key: 'albums', label: 'آلبوم‌های گالری', where: 'گالری تصاویر' },
  { key: 'notifications', label: 'اعلان‌ها و اطلاعیه‌ها', where: 'مرکز اعلان‌ها' },
];

const FIELD_LABELS: Record<string, string> = {
  title: 'عنوان',
  fullName: 'نام و نام خانوادگی',
  name: 'نام',
  code: 'کد',
  description: 'توضیحات',
  notes: 'یادداشت',
  message: 'متن پیام',
  location: 'مکان',
  address: 'آدرس',
  phone: 'تلفن',
  city: 'شهر',
  province: 'استان',
  date: 'تاریخ',
  time: 'ساعت',
  status: 'وضعیت',
  type: 'نوع',
  category: 'دسته‌بندی',
  unitName: 'نام واحد',
  unitId: 'شناسه واحد',
  classTitle: 'عنوان کلاس',
  summaryReport: 'گزارش جمع‌بندی',
  strengths: 'نقاط قوت (هر خط یک مورد)',
  weaknesses: 'نواقص (هر خط یک مورد)',
  author: 'مؤلف / منبع',
  capacity: 'ظرفیت',
  targetGrade: 'پایه هدف',
  agenda: 'دستور جلسه',
  specialty: 'تخصص',
  bio: 'زندگی‌نامه / توضیح',
  certifications: 'گواهی‌ها (هر خط یک مورد)',
  achievements: 'دستاوردها (هر خط یک مورد)',
  coachNames: 'نام مربیان (هر خط یک مورد)',
  active: 'فعال',
};

const HIDDEN_FIELDS = new Set(['id']);

const titleOf = (r: any): string =>
  r.title || r.fullName || r.name || r.classTitle || r.eventTitle || r.id || '—';

const subtitleOf = (r: any): string =>
  [r.unitName, r.date || r.visitDate || r.startDate, r.code].filter(Boolean).join(' • ');

/* ------------------------------------------------------------------ */
/*  ویرایشگر عمومی رکورد                                               */
/* ------------------------------------------------------------------ */

type FieldKind = 'text' | 'textarea' | 'number' | 'boolean' | 'lines' | 'json';

const kindOf = (value: any): FieldKind => {
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'string') return value.length > 60 || value.includes('\n') ? 'textarea' : 'text';
  if (Array.isArray(value)) return value.every((v) => typeof v === 'string') ? 'lines' : 'json';
  if (value === null || value === undefined) return 'text';
  return 'json';
};

const toDraft = (value: any, kind: FieldKind): any => {
  if (kind === 'lines') return (value as string[]).join('\n');
  if (kind === 'json') return JSON.stringify(value, null, 2);
  if (value === null || value === undefined) return '';
  return value;
};

const makeTemplate = (sample: any): any => {
  const t: any = {};
  Object.keys(sample || {}).forEach((k) => {
    if (k === 'id') return;
    const v = sample[k];
    if (typeof v === 'string') t[k] = '';
    else if (typeof v === 'number') t[k] = 0;
    else if (typeof v === 'boolean') t[k] = false;
    else if (Array.isArray(v)) t[k] = [];
    else if (v && typeof v === 'object') t[k] = {};
    else t[k] = '';
  });
  return t;
};

interface RecordEditorProps {
  initial: any;
  isNew: boolean;
  onSave: (rec: any) => void;
  onClose: () => void;
}

const RecordEditor: React.FC<RecordEditorProps> = ({ initial, isNew, onSave, onClose }) => {
  const fields = useMemo(
    () =>
      Object.keys(initial)
        .filter((k) => !HIDDEN_FIELDS.has(k))
        .map((k) => ({ key: k, kind: kindOf(initial[k]), nullable: initial[k] === null })),
    [initial]
  );

  const [draft, setDraft] = useState<Record<string, any>>(() => {
    const d: Record<string, any> = {};
    fields.forEach((f) => (d[f.key] = toDraft(initial[f.key], f.kind)));
    return d;
  });
  const [error, setError] = useState('');

  const handleSave = () => {
    const out: any = { ...initial };
    for (const f of fields) {
      const v = draft[f.key];
      if (f.kind === 'number') out[f.key] = Number(v) || 0;
      else if (f.kind === 'boolean') out[f.key] = !!v;
      else if (f.kind === 'lines')
        out[f.key] = String(v)
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean);
      else if (f.kind === 'json') {
        try {
          out[f.key] = JSON.parse(String(v) || 'null');
        } catch {
          setError(`ساختار فیلد «${FIELD_LABELS[f.key] || f.key}» معتبر نیست (قالب JSON).`);
          return;
        }
      } else out[f.key] = f.nullable && String(v) === '' ? null : v;
    }
    onSave(out);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            {isNew ? 'افزودن مورد جدید' : `ویرایش: ${titleOf(initial)}`}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {fields.map((f) => (
            <div key={f.key}>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {FIELD_LABELS[f.key] || f.key}
                <span className="text-[10px] text-slate-400 font-mono mr-1.5" dir="ltr">
                  {FIELD_LABELS[f.key] ? `(${f.key})` : ''}
                </span>
              </label>
              {f.kind === 'boolean' ? (
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={!!draft[f.key]}
                    onChange={(e) => setDraft({ ...draft, [f.key]: e.target.checked })}
                  />
                  فعال / بله
                </label>
              ) : f.kind === 'number' ? (
                <input
                  type="number"
                  value={draft[f.key]}
                  onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 font-mono"
                />
              ) : f.kind === 'text' ? (
                <input
                  type="text"
                  value={draft[f.key]}
                  onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
              ) : (
                <textarea
                  rows={f.kind === 'json' ? 6 : 3}
                  value={draft[f.key]}
                  dir={f.kind === 'json' ? 'ltr' : 'rtl'}
                  onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                  className={`w-full text-xs p-2.5 rounded-lg border border-slate-300 ${
                    f.kind === 'json' ? 'font-mono' : ''
                  }`}
                />
              )}
              {f.kind === 'json' && (
                <p className="text-[10px] text-slate-400 mt-1">ساختار تو در تو؛ با قالب JSON ویرایش کنید.</p>
              )}
            </div>
          ))}
          {error && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-3 bg-slate-50 border-t border-slate-200">
          <button onClick={onClose} className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg">
            انصراف
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-1.5 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700"
          >
            <Save className="w-3.5 h-3.5" />
            {isNew ? 'افزودن' : 'ذخیره تغییرات'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  تب ۱: لیست‌ها و داده‌ها                                            */
/* ------------------------------------------------------------------ */

const DataListsTab: React.FC = () => {
  const store = useAppStore() as any;
  const { adminSaveRecord, adminDeleteRecord } = store;

  const [activeKey, setActiveKey] = useState<string>(COLLECTIONS[0].key);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<{ record: any; isNew: boolean } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const def = COLLECTIONS.find((c) => c.key === activeKey)!;
  const records: any[] = store[activeKey] || [];

  const filtered = records.filter((r) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (titleOf(r) + ' ' + subtitleOf(r)).toLowerCase().includes(q);
  });

  const openNew = () => {
    const sample = records[0];
    setEditing({ record: makeTemplate(sample || { title: '' }), isNew: true });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
      {/* انتخاب فهرست */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-1 lg:max-h-[70vh] overflow-y-auto">
        <h3 className="px-2 pb-2 text-[11px] font-bold text-slate-400">فهرست‌های سامانه</h3>
        {COLLECTIONS.map((c) => (
          <button
            key={c.key}
            onClick={() => {
              setActiveKey(c.key);
              setSearch('');
            }}
            className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-lg text-right transition-colors ${
              activeKey === c.key ? 'bg-teal-800 text-white font-bold' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="truncate">{c.label}</span>
            <span
              className={`text-[10px] font-mono px-1.5 rounded-full ${
                activeKey === c.key ? 'bg-teal-700 text-teal-100' : 'bg-slate-100 text-slate-500'
              }`}
            >
              {(store[c.key] || []).length}
            </span>
          </button>
        ))}
      </div>

      {/* محتوای فهرست */}
      <div className="lg:col-span-3 space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">{def.label}</h2>
              <p className="text-[11px] text-slate-500 mt-0.5">محل نمایش در کارتابل‌ها: {def.where}</p>
            </div>
            {!def.noAdd && (
              <button
                onClick={openNew}
                className="flex items-center gap-2 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700"
              >
                <Plus className="w-4 h-4" />
                افزودن مورد جدید
              </button>
            )}
          </div>
          <div className="relative">
            <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جست‌وجو در این فهرست..."
              className="w-full text-xs pr-9 pl-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-teal-700"
            />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">موردی یافت نشد.</div>
          ) : (
            filtered.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/60">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{titleOf(r)}</p>
                  {subtitleOf(r) && <p className="text-[11px] text-slate-500 mt-0.5 truncate">{subtitleOf(r)}</p>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => setEditing({ record: r, isNew: false })}
                    title="ویرایش"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-teal-800 hover:bg-teal-50"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(r)}
                    title="حذف"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {editing && (
        <RecordEditor
          initial={editing.record}
          isNew={editing.isNew}
          onClose={() => setEditing(null)}
          onSave={(rec) => {
            adminSaveRecord(activeKey, rec);
            setEditing(null);
          }}
        />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="p-6 space-y-3">
              <div className="flex items-center gap-2 text-rose-700">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="text-sm font-bold">حذف از «{def.label}»</h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                «{titleOf(deleteTarget)}» حذف شود؟ این مورد از همه کارتابل‌ها و لیست‌های کشویی مرتبط حذف می‌شود.
                گزارش‌هایی که قبلاً نام آن را ذخیره کرده‌اند (مثل بازدیدهای ثبت‌شده) بدون تغییر می‌مانند.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 px-6 py-3 bg-slate-50 border-t border-slate-200">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                انصراف
              </button>
              <button
                onClick={() => {
                  adminDeleteRecord(activeKey, deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="px-4 py-2 bg-rose-700 text-white rounded-lg text-xs font-bold hover:bg-rose-800"
              >
                حذف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  تب ۲: گزینه‌های کشویی                                              */
/* ------------------------------------------------------------------ */

const OptionListCard: React.FC<{ listKey: OptionListKey }> = ({ listKey }) => {
  const { optionLists, setOptionList, resetOptionList } = useAppStore();
  const meta = OPTION_LIST_META[listKey];
  const saved = optionLists[listKey];

  const [items, setItems] = useState<OptionItem[]>(saved);
  const [newLabel, setNewLabel] = useState('');

  const dirty = JSON.stringify(items) !== JSON.stringify(saved);
  const valueEqualsLabel = !!meta.plain;

  const addItem = () => {
    const label = newLabel.trim();
    if (!label) return;
    const value = valueEqualsLabel ? label : `custom_${uid()}`;
    if (items.some((i) => i.value === value)) return;
    setItems([...items, { value, label }]);
    setNewLabel('');
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
        <h3 className="text-sm font-bold text-slate-900">{meta.title}</h3>
        <p className="text-[11px] text-slate-500 mt-0.5">{meta.where}</p>
      </div>
      <div className="p-4 space-y-2">
        {items.map((item, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <input
              type="text"
              value={item.label}
              onChange={(e) =>
                setItems(
                  items.map((x, i) =>
                    i === idx ? { value: valueEqualsLabel ? e.target.value : x.value, label: e.target.value } : x
                  )
                )
              }
              className="flex-1 text-xs p-2 rounded-lg border border-slate-300"
            />
            <button
              onClick={() => setItems(items.filter((_, i) => i !== idx))}
              title="حذف از لیست"
              className="p-2 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
        <div className="flex items-center gap-2 pt-2 border-t border-dashed border-slate-200">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addItem();
              }
            }}
            placeholder="مورد جدید..."
            className="flex-1 text-xs p-2 rounded-lg border border-slate-300"
          />
          <button
            onClick={addItem}
            className="flex items-center gap-1 px-3 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" />
            افزودن
          </button>
        </div>
      </div>
      <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-t border-slate-200">
        <button
          onClick={() => {
            resetOptionList(listKey);
            setItems(DEFAULT_OPTION_LISTS[listKey]);
          }}
          className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          بازگشت به پیش‌فرض
        </button>
        <button
          disabled={!dirty}
          onClick={() => setOptionList(listKey, items)}
          className="flex items-center gap-1.5 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Save className="w-3.5 h-3.5" />
          ذخیره تغییرات
        </button>
      </div>
    </div>
  );
};

const OptionListsTab: React.FC = () => (
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
    {/* شهرستان‌ها دیگر فهرست دستی ندارند؛ تقسیمات کامل کشوری در انتخاب نشانی هست */}
    {(Object.keys(OPTION_LIST_META) as OptionListKey[]).filter((k) => k !== 'cities').map((k) => (
      <OptionListCard key={k} listKey={k} />
    ))}
  </div>
);

/* ------------------------------------------------------------------ */
/*  تب ۳: متن‌های رابط کاربری                                          */
/* ------------------------------------------------------------------ */

const UiTextsTab: React.FC = () => {
  const { uiTexts, setUiText, resetUiTexts, isTextEditMode, setIsTextEditMode } = useAppStore();
  const [newOrig, setNewOrig] = useState('');
  const [newText, setNewText] = useState('');
  const entries = Object.entries(uiTexts);

  return (
    <div className="space-y-5">
      <div className="bg-purple-50 border border-purple-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h3 className="text-sm font-bold text-purple-900 flex items-center gap-2">
            <MousePointerClick className="w-4 h-4" />
            ویرایش درجای متن‌ها در تمام کارتابل‌ها
          </h3>
          <p className="text-xs text-purple-800 leading-relaxed">
            حالت ویرایش را روشن کنید، سپس با نقش‌های مختلف (از «تعویض نقش») به هر صفحه بروید و روی هر عنوان، برچسب، دکمه،
            گزینه یا متن راهنما کلیک کنید تا ویرایش شود. هر تغییر برای همه کاربران اعمال می‌شود.
          </p>
        </div>
        <button
          onClick={() => setIsTextEditMode(!isTextEditMode)}
          className={`px-5 py-2.5 rounded-lg text-xs font-bold transition-colors ${
            isTextEditMode ? 'bg-amber-500 text-white hover:bg-amber-600' : 'bg-purple-700 text-white hover:bg-purple-800'
          }`}
        >
          {isTextEditMode ? 'خاموش کردن حالت ویرایش' : 'روشن کردن حالت ویرایش درجا'}
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            متن‌های تغییریافته <span className="text-xs text-slate-400 font-mono">({entries.length})</span>
          </h3>
          {entries.length > 0 && (
            <button
              onClick={() => {
                if (window.confirm('همه متن‌ها به حالت اولیه بازگردانده شوند؟')) resetUiTexts();
              }}
              className="flex items-center gap-1.5 text-xs text-rose-700 hover:text-rose-900"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              بازگردانی همه
            </button>
          )}
        </div>

        {entries.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">هنوز متنی تغییر نکرده است.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {entries.map(([orig, repl]) => (
              <TextRow key={orig} orig={orig} value={repl} onSave={(v) => setUiText(orig, v)} onRemove={() => setUiText(orig, null)} />
            ))}
          </div>
        )}

        <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-2">
          <p className="text-[11px] font-semibold text-slate-600">افزودن دستی یک جایگزینی</p>
          <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-2">
            <input
              type="text"
              value={newOrig}
              onChange={(e) => setNewOrig(e.target.value)}
              placeholder="متن فعلی (دقیقاً مطابق صفحه)"
              className="text-xs p-2 rounded-lg border border-slate-300 bg-white"
            />
            <input
              type="text"
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="متن جدید"
              className="text-xs p-2 rounded-lg border border-slate-300 bg-white"
            />
            <button
              onClick={() => {
                if (!newOrig.trim() || !newText.trim()) return;
                setUiText(newOrig, newText);
                setNewOrig('');
                setNewText('');
              }}
              className="flex items-center gap-1 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700"
            >
              <Plus className="w-3.5 h-3.5" />
              افزودن
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const TextRow: React.FC<{ orig: string; value: string; onSave: (v: string) => void; onRemove: () => void }> = ({
  orig,
  value,
  onSave,
  onRemove,
}) => {
  const [v, setV] = useState(value);
  return (
    <div className="px-4 py-3 grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-2 items-center">
      <p className="text-xs text-slate-500 leading-relaxed">
        <span className="text-[10px] text-slate-400 block">متن اصلی</span>
        {orig}
      </p>
      <input
        type="text"
        value={v}
        onChange={(e) => setV(e.target.value)}
        className="text-xs p-2 rounded-lg border border-slate-300"
      />
      <div className="flex items-center gap-1">
        <button
          disabled={v.trim() === value}
          onClick={() => onSave(v)}
          title="ذخیره"
          className="p-2 rounded-lg text-teal-800 hover:bg-teal-50 disabled:opacity-30"
        >
          <Save className="w-4 h-4" />
        </button>
        <button onClick={onRemove} title="بازگردانی متن اصلی" className="p-2 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50">
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  صفحه اصلی                                                          */
/* ------------------------------------------------------------------ */

export const ContentManagerView: React.FC = () => {
  const [tab, setTab] = useState<'data' | 'options' | 'texts' | 'docs'>('data');

  const tabs = [
    { id: 'data' as const, label: 'لیست‌ها و داده‌های کارتابل‌ها', icon: List },
    { id: 'options' as const, label: 'گزینه‌های کشویی فرم‌ها', icon: ListChecks },
    { id: 'texts' as const, label: 'متن‌های صفحات', icon: Type },
    { id: 'docs' as const, label: 'قالب خروجی PDF و اکسل', icon: FileText },
  ];

  return (
    <div className="space-y-6" data-no-override>
      <div className="page-hero p-5">
        <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <PenLine className="w-5 h-5 text-purple-700" />
          مدیریت متن‌ها و لیست‌های سامانه
        </h1>
        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
          ویرایش، حذف و افزودن همه موارد از پیش نوشته‌شده در تمام بخش‌ها و کارتابل‌ها؛ مثل فهرست کلاس‌ها و واحدها در
          نظارت و بازدید میدانی، سرفصل‌های مالی، انواع اردو و متن عنوان‌ها و برچسب‌ها.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                tab === t.id ? 'bg-teal-800 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'data' && <DataListsTab />}
      {tab === 'options' && <OptionListsTab />}
      {tab === 'texts' && <UiTextsTab />}
      {tab === 'docs' && <DocTemplateEditor />}
    </div>
  );
};
