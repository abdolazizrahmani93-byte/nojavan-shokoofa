/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { isEmailServiceConfigured, isDemoResetAllowed } from '../services/emailService';
import React, { useState } from 'react';
import { PageIcon } from '../components/common/PageKit';
import { AdminUserEditor } from '../components/common/AdminUserEditor';
import { GroupGrid, DrillBack, ExpandableCard, DetailRow, InitialAvatar, EmptyBox } from '../components/common/DrillDown';
import { useAppStore } from '../store';
import { User, UserRole } from '../types';
import {
  Settings,
  Database,
  Download,
  Upload,
  RefreshCw,
  Server,
  ShieldCheck,
  FileCode,
  HardDrive,
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Users,
  Lock,
  Copy,
  Edit3,
  Search,
  Eye,
  EyeOff,
  Check,
  Plus,
} from 'lucide-react';

export const SystemSettingsView: React.FC = () => {
  const {
    currentUser,
    users,
    updateUserCredentials,
    resetToDefaults,
    clearDemoData,
    exportDataJson,
    importDataJson,
    students,
    classes,
    orgNodes,
    coaches,
    finances,
    auditLogs,
  } = useAppStore();

  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'accounts' | 'database' | 'architecture'>('accounts');

  // Search & edit state for users
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  // ویرایشگر کامل حساب: undefined = بسته، null = ساخت حساب جدید
  const [editorUser, setEditorUser] = useState<User | null | undefined>(undefined);
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const roleLabels: Record<UserRole, string> = {
    system_admin: 'مدیر کل سامانه',
    social_deputy: 'معاونت اجتماعی',
    branch_lead: 'مسئول شاخه دانش‌آموزی',
    unit_manager: 'مدیر واحد',
    coach: 'مربی',
    student: 'دانش‌آموز',
    parent: 'ولی دانش‌آموز',
  };

  const roleBadgeStyles: Record<UserRole, string> = {
    system_admin: 'bg-purple-100 text-purple-900 border-purple-200',
    social_deputy: 'bg-amber-100 text-amber-900 border-amber-200',
    branch_lead: 'bg-teal-100 text-teal-900 border-teal-200',
    unit_manager: 'bg-cyan-100 text-cyan-900 border-cyan-200',
    coach: 'bg-indigo-100 text-indigo-900 border-indigo-200',
    student: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    parent: 'bg-slate-100 text-slate-800 border-slate-200',
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const success = importDataJson(content);
      if (success) {
        setImportStatus('پایگاه داده با موفقیت از فایل پشتیبان بازیابی شد.');
      } else {
        setImportStatus('خطا در قالب فایل پشتیبان. لطفاً فایل معتبر JSON انتخاب نمایید.');
      }
    };
    reader.readAsText(file);
  };

  const handleClearDemo = () => {
    const typed = window.prompt(
      'این کار همه داده‌های نمونه (دانش‌آموزان، کلاس‌ها، مربیان، اسناد مالی، بازدیدها و ...) و حساب‌های دانش‌آموز، ولی و مربی را پاک می‌کند. حساب‌های مدیریتی، واحدها و سال‌های تحصیلی می‌مانند.\n\nپیش از ادامه حتماً از «دریافت فایل پشتیبان» نسخه بگیرید.\n\nبرای تایید کلمه «پاک‌سازی» را بنویسید:'
    );
    if (typed && typed.trim() === 'پاک‌سازی') {
      clearDemoData();
      alert('داده‌های نمونه پاک شد.');
    }
  };

  const handleReset = () => {
    if (confirm('آیا از بازنشانی داده‌ها به حالت نمونه استاندارد اطمینان دارید؟ تمامی تغییرات دستی شما با داده‌های اولیه جایگزین خواهد شد.')) {
      resetToDefaults();
      alert('داده‌های سامانه با موفقیت به حالت اولیه بازنشانی شدند.');
    }
  };

  const handleStartEdit = (u: User) => {
    setEditingUserId(u.id);
    setEditUsername(u.username || '');
    // رمز فعلی هرگز نمایش داده نمی‌شود؛ خالی = بدون تغییر
    setEditPassword('');
  };

  const handleSaveEdit = async (userId: string) => {
    const res = await updateUserCredentials(userId, editUsername, editPassword || undefined);
    if (!res.success) {
      alert(res.message);
      return;
    }
    setEditingUserId(null);
  };

  const handleCopyCredentials = (u: User) => {
    const text = `نام: ${u.fullName}\nنقش: ${roleLabels[u.role]}\nنام کاربری: ${u.username}${u.password ? `\nرمز عبور: ${u.password}` : ''}`;
    navigator.clipboard?.writeText(text);
    setCopiedId(u.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleShowPassword = (id: string) => {
    setShowPasswords((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Filtered users list
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.fullName.toLowerCase().includes(userSearch.toLowerCase()) ||
      (u.username && u.username.toLowerCase().includes(userSearch.toLowerCase())) ||
      (u.phone && u.phone.includes(userSearch)) ||
      (u.email && u.email.toLowerCase().includes(userSearch.toLowerCase())) ||
      (u.unitName && u.unitName.includes(userSearch));
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-900">
              مرکز مدیریت فنی، امنیت و حساب‌های کاربری
            </h1>
            <span className="text-[11px] font-semibold bg-purple-100 text-purple-800 border border-purple-200 px-2 py-0.5 rounded-full">
              مدیر کل: {currentUser.fullName}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            دسترسی به فهرست نام‌های کاربری و رمزهای عبور کلیه مسئولین، پشتیبان‌گیری و مستندات پایگاه داده.
          </p>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab('accounts')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === 'accounts'
                ? 'bg-white text-teal-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>حساب‌ها و رمزها ({users.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('database')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === 'database'
                ? 'bg-white text-teal-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>پایگاه داده و پشتیبان</span>
          </button>
          <button
            onClick={() => setActiveTab('architecture')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === 'architecture'
                ? 'bg-white text-teal-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Server className="w-3.5 h-3.5" />
            <span>معماری سرور</span>
          </button>
        </div>
      </div>

      {/* TAB 1: ACCOUNTS & PASSWORDS DIRECTORY */}
      {activeTab === 'accounts' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div
            className={`p-3 rounded-xl border text-xs leading-relaxed ${
              isEmailServiceConfigured()
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-300 text-amber-900'
            }`}
          >
            {'بازیابی رمز عبور با شماره موبایل طراحی شده است. تا زمان پیکربندی تابع امن سمت سرور و اتصال ملی‌پیامک، ارسال کد واقعی فعال نیست.'}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-purple-50 text-purple-800">
                <KeyRound className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  دفترچه جامع نام کاربری و رمزهای عبور کاربران سامانه
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  کلیه نام‌های کاربری و گذرواژه‌ها در دسترس مدیر سامانه ({currentUser.fullName}) جهت پشتیبانی و راهبری است.
                </p>
              </div>
            </div>

            {/* Filter Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setEditorUser(null)}
                className="tap flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-teal-700 hover:bg-teal-800 text-white"
              >
                <Plus className="w-3.5 h-3.5" />
                حساب جدید (هر نقش)
              </button>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="جستجوی نام، کدملی، واحد..."
                  className="pl-3 pr-8 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-teal-700 bg-slate-50 w-48"
                />
              </div>

            </div>
          </div>

          {/* مرحله ۱: نقش‌ها — مرحله ۲: نام کاربران — مرحله ۳: مشخصات و ویرایش */}
          {roleFilter === 'all' && !userSearch.trim() ? (
            <GroupGrid
              groups={(Object.keys(roleLabels) as UserRole[]).map((r) => ({
                id: r,
                title: roleLabels[r],
                count: users.filter((u) => u.role === r).length,
                icon: Users,
              }))}
              onSelect={setRoleFilter}
              countLabel="حساب"
            />
          ) : (
            <div>
              {!userSearch.trim() && (
                <DrillBack
                  title={roleLabels[roleFilter as UserRole] || ''}
                  backLabel="همه نقش‌ها"
                  onBack={() => setRoleFilter('all')}
                  count={filteredUsers.length}
                  countLabel="حساب"
                />
              )}
              {filteredUsers.length === 0 && <EmptyBox text="حسابی پیدا نشد." />}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
                {filteredUsers.map((u) => (
                  <ExpandableCard
                    key={u.id}
                    avatar={<InitialAvatar name={u.fullName} src={u.avatar} />}
                    title={u.fullName}
                    subtitle={`${roleLabels[u.role]}${u.unitName ? ` · ${u.unitName}` : ''}`}
                    badge={
                      u.status !== 'active' ? (
                        <span className="px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[11px] font-bold shrink-0">
                          {u.status === 'suspended' ? 'معلق' : 'غیرفعال'}
                        </span>
                      ) : null
                    }
                    actions={
                      <button
                        onClick={() => setEditorUser(u)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-teal-800 hover:bg-teal-50"
                        title="ویرایش کامل حساب (نام، نقش، واحد، وضعیت، تماس، کد ملی و رمز)"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    }
                  >
                    <DetailRow label="نام کاربری"><span className="font-mono" dir="ltr">{u.username}</span></DetailRow>
                    <DetailRow label="شماره تماس"><span className="font-mono" dir="ltr">{u.phone || '—'}</span></DetailRow>
                    <DetailRow label="ایمیل"><span dir="ltr">{u.email || '—'}</span></DetailRow>
                    <DetailRow label="وضعیت">{u.status === 'active' ? 'فعال' : u.status === 'suspended' ? 'معلق' : 'غیرفعال'}</DetailRow>
                    <button
                      onClick={() => setEditorUser(u)}
                      className="tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-800 font-bold hover:bg-teal-100"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      ویرایش کامل حساب
                    </button>
                  </ExpandableCard>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {editorUser !== undefined && <AdminUserEditor user={editorUser} onClose={() => setEditorUser(undefined)} />}

      {/* TAB 2: DATABASE & BACKUP */}
      {activeTab === 'database' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-teal-50 text-teal-800">
                <Database className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">وضعیت مخزن داده جاری سامانه</h2>
                <p className="text-xs text-slate-500 mt-0.5">موتور ذخیره‌سازی محلی Reactive با قابلیت خروجی JSON</p>
              </div>
            </div>
            <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-md border border-emerald-200">
              همگام‌سازی محلی فعال
            </span>
          </div>

          {/* Live Counts */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-[11px] text-slate-400 block">دانش‌آموزان</span>
              <span className="text-base font-bold text-slate-900 tabular-nums">{students.length}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-[11px] text-slate-400 block">کلاس‌ها</span>
              <span className="text-base font-bold text-slate-900 tabular-nums">{classes.length}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-[11px] text-slate-400 block">واحدهای سازمانی</span>
              <span className="text-base font-bold text-slate-900 tabular-nums">{orgNodes.length}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-[11px] text-slate-400 block">مربیان فعال</span>
              <span className="text-base font-bold text-slate-900 tabular-nums">{coaches.length}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-[11px] text-slate-400 block">لاگ‌های ثبت شده</span>
              <span className="text-base font-bold text-slate-900 tabular-nums">{auditLogs.length}</span>
            </div>
          </div>

          {/* Backup & Restore Controls */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={exportDataJson}
              className="flex items-center gap-2 px-4 py-2.5 bg-teal-800 hover:bg-teal-700 text-white rounded-lg text-xs font-bold transition-colors shadow-xs"
            >
              <Download className="w-4 h-4" />
              دریافت فایل پشتیبان کامل (JSON Backup)
            </button>

            <label className="flex items-center gap-2 px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-medium cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              <span>بازیابی از فایل پشتیبان JSON</span>
              <input type="file" accept=".json" onChange={handleFileImport} className="hidden" />
            </label>

            <button
              onClick={handleClearDemo}
              className="flex items-center gap-2 px-4 py-2.5 border border-amber-300 text-amber-800 hover:bg-amber-50 rounded-lg text-xs font-semibold transition-colors mr-auto"
            >
              <RefreshCw className="w-4 h-4" />
              پاک‌سازی داده‌های نمونه (آماده‌سازی برای داده واقعی)
            </button>

            <button
              onClick={handleReset}
              className="flex items-center gap-2 px-4 py-2.5 border border-rose-200 text-rose-700 hover:bg-rose-50 rounded-lg text-xs font-semibold transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              بازنشانی به داده‌های نمونه استاندارد
            </button>
          </div>

          {importStatus && (
            <div className="p-3 bg-slate-100 rounded-lg text-xs text-slate-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
              <span>{importStatus}</span>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PRODUCTION ARCHITECTURE */}
      {activeTab === 'architecture' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
            <Server className="w-5 h-5 text-teal-800" />
            <span>راهنمای معماری استقرار سازمانی روی سرور مرکزی (Production Backend)</span>
          </div>

          <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl text-xs text-amber-950 leading-relaxed space-y-2">
            <p className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-700" />
              شفاف‌سازی و بیانیه امنیتی سامانه:
            </p>
            <p>
              این نسخه دارای احراز هویت واقعی، درگاه‌های اختصاصی مدیریت و آموزش، اعتبارسنجی کدملی، هشدارهای غیبت خودکار، تولید کارنامه، کنترل دسترسی هفت‌گانه و ثبت اسناد است.
            </p>
            <p>
              جهت استقرار در سطح گسترده ملی برای اطلاعات نوجوانان، پایگاه داده با یک لایه سرویس آماده اتصال به <strong>PostgreSQL</strong> یا <strong>Firebase Firestore و Authentication</strong> است.
            </p>
          </div>

          {/* Technical Specification Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700 pt-2">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
                <FileCode className="w-4 h-4 text-teal-700" />
                موجودیت‌های پایگاه داده (Database Schema):
              </h3>
              <ul className="space-y-1 text-slate-600 list-disc list-inside">
                <li><code className="text-teal-800 font-mono">users</code>: حساب‌های کاربری با ۷ نقش اصلی</li>
                <li><code className="text-teal-800 font-mono">org_nodes</code>: درخت چندسطحی ساختار بدون وابستگی جغرافیایی</li>
                <li><code className="text-teal-800 font-mono">students</code>: پرونده پایدار با آرایه <code className="text-teal-800 font-mono">enrolledClassIds</code></li>
                <li><code className="text-teal-800 font-mono">attendance</code>: رویدادهای حضور و غیاب با تریگر خودکار هشدار غیبت</li>
                <li><code className="text-teal-800 font-mono">report_cards</code>: کارنامه رسمی با مهر دیجیتال مدیر واحد</li>
                <li><code className="text-teal-800 font-mono">inspection_visits</code>: فرم‌های نظارت ۴ محوری و اقدامات اصلاحی</li>
                <li><code className="text-teal-800 font-mono">finances</code>: اسناد مالی و دفتر معین درآمد و هزینه</li>
                <li><code className="text-teal-800 font-mono">consents</code>: رضایت‌نامه‌های آنلاین با احراز هویت دیجیتال ولی</li>
              </ul>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <h3 className="font-bold text-slate-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                سیاست‌های امنیتی و حریم خصوصی:
              </h3>
              <ul className="space-y-1.5 text-slate-600">
                <li>✓ عدم نمایش نمرات یا سوابق انضباطی سایر دانش‌آموزان به هم‌کلاسی‌ها</li>
                <li>✓ تفکیک دسترسی مدیر واحد فقط به محدوده واحد تحت تصدی خود</li>
                <li>✓ دسترسی اختصاصی ولی تنها به پرونده فرزندان دارای نسبت تأییدشده</li>
                <li>✓ ثبت لاگ تغییرات حساس در جدول غیرقابل ویرایش <code className="text-teal-800 font-mono">AuditLog</code></li>
                <li>✓ امکان ورود با کد تایید پیامکی (OTP) برای بازیابی رمز عبور</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
