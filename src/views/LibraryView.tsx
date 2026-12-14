/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ACCEPTED_DOCS, MAX_FILE_BYTES, downloadStoredFile, formatBytes, saveFile } from '../utils/fileStore';
import { SelectWithOther } from '../components/common/SelectWithOther';
import { GroupGrid, DrillBack, ExpandableCard, DetailRow, EmptyBox, SearchBox } from '../components/common/DrillDown';
import React, { useState } from 'react';
import { PageIcon } from '../components/common/PageKit';
import { useAppStore } from '../store';
import { LibraryResource } from '../types';
import {
  Library,
  Plus,
  Search,
  Download,
  FileText,
  FolderOpen,
  BookOpen,
  FileCheck,
  Video,
  X,
} from 'lucide-react';

export const LibraryView: React.FC = () => {
  const { library, uploadLibraryResource, currentUser, optionLists, isServerMode } = useAppStore();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<any>('guideline');
  const [author, setAuthor] = useState('');
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dlMessage, setDlMessage] = useState('');
  const [description, setDescription] = useState('');

  // بارگذاری: شاخه/معاونت/مدیر سامانه برای کل شبکه، مدیر واحد برای واحد خودش
  const canUpload = ['system_admin', 'social_deputy', 'branch_lead', 'unit_manager'].includes(currentUser.role);
  const [audience, setAudience] = useState<'all' | 'staff'>('all');

  const filteredResources = library.filter((res) => {
    // Role filter
    if (res.targetRoles && !res.targetRoles.includes(currentUser.role)) {
      return false;
    }
    if (selectedCategory !== 'all' && res.category !== selectedCategory) {
      return false;
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        res.title.toLowerCase().includes(q) ||
        res.author.toLowerCase().includes(q) ||
        res.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const categoryLabels: Record<string, string> = Object.fromEntries(
    optionLists.libraryCategories.map((o) => [o.value, o.label])
  );

  const handlePickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    e.target.value = '';
    setUploadError('');
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) {
      setUploadError(`حجم فایل بیش از ${formatBytes(MAX_FILE_BYTES)} است.`);
      return;
    }
    setPickedFile(f);
    if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, ''));
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (!pickedFile) {
      setUploadError('یک فایل انتخاب کنید (PDF، Word، Excel، PowerPoint یا تصویر).');
      return;
    }
    setBusy(true);
    try {
      const unitId = currentUser.role === 'unit_manager' ? currentUser.unitId : undefined;
      const fileId = await saveFile(pickedFile, { purpose: 'library', unitId });
      uploadLibraryResource({
        title,
        category,
        unitId,
        // فایل مخصوص کادر (مدیر و مربی) از فایل عمومی (دانش‌آموز و ولی هم می‌بینند) جداست
        targetRoles:
          audience === 'staff'
            ? ['system_admin', 'social_deputy', 'branch_lead', 'unit_manager', 'coach']
            : ['system_admin', 'social_deputy', 'branch_lead', 'unit_manager', 'coach', 'student', 'parent'],
        author: author || currentUser.fullName,
        fileSize: formatBytes(pickedFile.size),
        description,
        fileId,
        fileName: pickedFile.name,
      });
      setIsUploadModalOpen(false);
      setTitle('');
      setDescription('');
      setPickedFile(null);
      setUploadError('');
    } catch (err: any) {
      setUploadError(err?.message || 'بارگذاری ناموفق بود.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (res: any) => {
    setDlMessage('');
    if (!res.fileId) {
      setDlMessage(`برای «${res.title}» هنوز فایلی بارگذاری نشده است.`);
      return;
    }
    const ok = await downloadStoredFile(res.fileId, res.fileName || res.title);
    if (!ok) setDlMessage('فایل روی این دستگاه پیدا نشد (فایل‌ها فقط روی همان دستگاهی که بارگذاری شده‌اند ذخیره می‌شوند).');
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <h1 className="text-lg font-bold text-slate-900">کتابخانه، اسناد و مخزن منابع آموزشی</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            دستورالعمل‌های رسمی منهج نوجوان شکوفا، کتب کارگاهی، شیوه‌نامه‌های اردویی و رسانه‌های تربیتی.
          </p>
        </div>

        {canUpload && (
          <button
            onClick={() => setIsUploadModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            بارگذاری فایل یا درسنامه
          </button>
        )}
      </div>

      {!isServerMode && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
          <b>حالت نمایشی:</b> فایل‌ها فقط در حافظه مرورگر همین دستگاه ذخیره می‌شوند و برای سایر کاربران یا دستگاه‌ها قابل دریافت نیستند.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="جست‌وجوی سند با عنوان، مؤلف یا کلمات کلیدی..." />
      </div>

      {dlMessage && <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3">{dlMessage}</p>}

      {/* مرحله ۱: دسته‌ها — مرحله ۲: عنوان اسناد — مرحله ۳: توضیح و دریافت فایل */}
      {selectedCategory === 'all' && !search.trim() ? (
        <GroupGrid
          groups={Object.entries(categoryLabels)
            .map(([k, v]) => ({
              id: k,
              title: v,
              count: library.filter((r) => r.category === k && (!r.targetRoles || r.targetRoles.includes(currentUser.role))).length,
              icon: FolderOpen,
            }))
            .filter((g) => g.count > 0)}
          onSelect={setSelectedCategory}
          countLabel="سند"
          emptyText="هنوز سندی بارگذاری نشده است."
        />
      ) : (
        <div>
          {!search.trim() && (
            <DrillBack title={categoryLabels[selectedCategory] || ''} backLabel="همه دسته‌ها" onBack={() => setSelectedCategory('all')} count={filteredResources.length} countLabel="سند" />
          )}
          {filteredResources.length === 0 && <EmptyBox text="سندی پیدا نشد." />}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
            {filteredResources.map((res) => (
              <ExpandableCard
                key={res.id}
                avatar={
                  <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-50 to-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </span>
                }
                title={res.title}
                subtitle={`${res.author} · ${res.uploadDate}`}
                actions={
                  res.fileId ? (
                    <button onClick={() => handleDownload(res)} className="p-2 rounded-lg text-teal-700 hover:bg-teal-50" title="دریافت فایل">
                      <Download className="w-4 h-4" />
                    </button>
                  ) : undefined
                }
              >
                <DetailRow label="دسته">{categoryLabels[res.category] || res.category}</DetailRow>
                <DetailRow label="فایل">{res.fileId ? `حجم ${res.fileSize}` : 'بدون فایل ضمیمه'}</DetailRow>
                {res.description && <p className="leading-relaxed">{res.description}</p>}
              </ExpandableCard>
            ))}
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">بارگذاری منبع جدید در کتابخانه</h3>
              <button onClick={() => setIsUploadModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpload} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">عنوان فایل یا کتابچه *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: جزوه کارگاهی آموزش حل مسئله با هوش مصنوعی"
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">چه کسانی ببینند؟</label>
                <select
                  value={audience}
                  onChange={(e) => setAudience(e.target.value as 'all' | 'staff')}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="all">همه (کادر، دانش‌آموزان و اولیا)</option>
                  <option value="staff">فقط مدیران و مربیان</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">دسته‌بندی</label>
                  <SelectWithOther
                    value={category}
                    onChange={setCategory}
                    options={optionLists.libraryCategories}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">مؤلف / منبع</label>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="نام نویسنده یا شورا"
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">فایل *</label>
                <label className="flex items-center justify-between gap-3 p-3 rounded-xl border-2 border-dashed border-slate-300 hover:border-teal-600 cursor-pointer bg-slate-50">
                  <span className="text-xs text-slate-600 truncate">
                    {pickedFile ? `${pickedFile.name} — ${formatBytes(pickedFile.size)}` : 'انتخاب فایل: PDF، Word، Excel، PowerPoint یا تصویر'}
                  </span>
                  <span className="px-3 py-1.5 rounded-lg bg-teal-800 text-white text-[11px] font-bold shrink-0">انتخاب</span>
                  <input type="file" accept={ACCEPTED_DOCS} className="hidden" onChange={handlePickFile} />
                </label>
                <p className="text-[10px] text-slate-400 mt-1">حداکثر {formatBytes(MAX_FILE_BYTES)}. {isServerMode ? 'فایل روی سرور ذخیره می‌شود.' : 'فایل فقط روی همین دستگاه ذخیره می‌شود.'}</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">توضیحات و مخاطبان</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="اهداف آموزشی یا شیوه استفاده..."
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              {uploadError && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">{uploadError}</p>}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700 disabled:opacity-50"
                >
                  {busy ? 'در حال ذخیره...' : 'ثبت در کتابخانه'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
