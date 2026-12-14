/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { DeskManager } from './DeskManager';
import { takeProfileTab } from '../../utils/deskPrefs';
import { FontPicker } from '../common/DocTemplateEditor';
import { AVATAR_PRESETS } from '../../data/islamicAvatars';
import { useAppStore } from '../../store';
import { UserRole } from '../../types';
import {
  X,
  User as UserIcon,
  Camera,
  Trash2,
  Phone,
  KeyRound,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Type,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Sparkles,
  Check,
  LayoutDashboard,
  Palette,
} from 'lucide-react';
import { APP_THEMES, DEFAULT_THEME } from '../../data/appThemes';

export const UserAccountModal: React.FC = () => {
  const {
    isUserAccountOpen,
    setIsUserAccountOpen,
    currentUser,
    updateUserProfile,
    changeOwnPasswordWithCurrent,
    themeMode,
    setThemeMode,
    fontFamily,
    setFontFamily,
    fontSizeScale,
    setFontSizeScale,
    logout,
    saveMyPrefs,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<'avatar' | 'phone' | 'password' | 'settings' | 'desk'>('avatar');
  // باز شدن مستقیم روی «میز کار» از دکمه صفحه خانه
  useEffect(() => {
    if (isUserAccountOpen) {
      const t = takeProfileTab();
      if (t === 'desk') setActiveTab('desk');
    }
  }, [isUserAccountOpen]);

  // Phone state
  const [phoneNumber, setPhoneNumber] = useState(currentUser?.phone || '');
  const [phoneMessage, setPhoneMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [emailAddress, setEmailAddress] = useState(currentUser?.email || '');

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Avatar state
  const [avatarMessage, setAvatarMessage] = useState<string | null>(null);

  if (!isUserAccountOpen) return null;

  const roleTitles: Record<UserRole, string> = {
    system_admin: 'مدیر کل سامانه',
    social_deputy: 'معاونت اجتماعی',
    branch_lead: 'مسئول شاخه دانش‌آموزی',
    unit_manager: 'مدیر واحد',
    coach: 'مربی تربیتی',
    student: 'دانش‌آموز',
    parent: 'ولی دانش‌آموز',
  };

  // Avatar file upload handler
  const handleAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setAvatarMessage('حجم تصویر نباید بیشتر از ۲ مگابایت باشد.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      updateUserProfile(currentUser.id, { avatar: result });
      setAvatarMessage('تصویر نمایه با موفقیت به‌روزرسانی شد.');
      setTimeout(() => setAvatarMessage(null), 3000);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = () => {
    updateUserProfile(currentUser.id, { avatar: '' });
    setAvatarMessage('تصویر نمایه حذف گردید.');
    setTimeout(() => setAvatarMessage(null), 3000);
  };

  // آیکن‌های آماده پروفایل (آدمک ساده با پوشش اسلامی)
  const presetAvatars = AVATAR_PRESETS;

  // Phone submit handler
  const handleSavePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneMessage(null);
    if (!phoneNumber.trim()) {
      setPhoneMessage({ type: 'error', text: 'لطفاً شماره تماس را وارد فرمایید.' });
      return;
    }
    const emailTrim = emailAddress.trim();
    if (emailTrim && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailTrim)) {
      setPhoneMessage({ type: 'error', text: 'قالب ایمیل معتبر نیست.' });
      return;
    }
    const res = await updateUserProfile(currentUser.id, { phone: phoneNumber.trim(), email: emailTrim || undefined });
    setPhoneMessage(res.success ? { type: 'success', text: 'شماره تماس و ایمیل شما با موفقیت ذخیره شد.' } : { type: 'error', text: res.message });
    if (res.success) setTimeout(() => setPhoneMessage(null), 3000);
  };

  // Password submit handler
  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage(null);

    if (newPassword.length < 8) {
      setPasswordMessage({ type: 'error', text: 'رمز عبور جدید باید حداقل ۸ نویسه باشد.' });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMessage({ type: 'error', text: 'رمز عبور جدید و تکرار آن یکسان نیستند.' });
      return;
    }

    const res = await changeOwnPasswordWithCurrent(currentPassword, newPassword);
    if (!res.success) {
      setPasswordMessage({ type: 'error', text: res.message });
      return;
    }
    setPasswordMessage({ type: 'success', text: 'رمز عبور با موفقیت تغییر یافت.' });
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setTimeout(() => setPasswordMessage(null), 3000);
  };


  // Font size scales
  const fontSizeScales = [
    { id: 'normal', label: 'عادی', sizeText: '۱۰۰٪' },
    { id: 'medium', label: 'متوسط', sizeText: '۱۱۰٪' },
    { id: 'large', label: 'بزرگ', sizeText: '۱۲۰٪' },
    { id: 'xlarge', label: 'خیلی بزرگ', sizeText: '۱۳۰٪' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs" dir="rtl">
      <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header with User Info */}
        <div className="p-5 sm:p-6 bg-gradient-to-l from-teal-800 to-teal-900 text-white relative">
          <button
            onClick={() => setIsUserAccountOpen(false)}
            className="absolute left-4 top-4 p-1.5 rounded-full text-teal-200 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-4">
            <div className="relative group shrink-0">
              {currentUser.avatar ? (
                <img
                  src={currentUser.avatar}
                  alt={currentUser.fullName}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-2xl object-cover border-2 border-white/30 shadow-md"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-teal-700 border-2 border-white/20 text-white flex items-center justify-center text-2xl font-black">
                  {currentUser.fullName.charAt(0)}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white tracking-tight">{currentUser.fullName}</h2>
                <span className="text-[11px] font-semibold bg-white/20 text-teal-100 px-2 py-0.5 rounded-full border border-white/20">
                  {roleTitles[currentUser.role]}
                </span>
              </div>
              <p className="text-xs text-teal-200 mt-0.5">
                نام کاربری: <code className="font-mono text-white">{currentUser.username}</code>
                {currentUser.unitName ? ` · واحد: ${currentUser.unitName}` : ''}
              </p>
              <p className="text-[11px] text-teal-300 mt-1">
                شماره تماس: <span className="font-mono" dir="ltr">{currentUser.phone || 'ثبت نشده'}</span>
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="grid grid-cols-5 gap-1 mt-5 bg-teal-950/40 p-1 rounded-xl text-[11px] sm:text-xs font-semibold">
            <button
              onClick={() => setActiveTab('avatar')}
              className={`py-2 rounded-lg transition-all flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 ${
                activeTab === 'avatar'
                  ? 'bg-white text-teal-900 shadow-xs'
                  : 'text-teal-100 hover:text-white hover:bg-white/10'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>۱. آواتار</span>
            </button>
            <button
              onClick={() => setActiveTab('phone')}
              className={`py-2 rounded-lg transition-all flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 ${
                activeTab === 'phone'
                  ? 'bg-white text-teal-900 shadow-xs'
                  : 'text-teal-100 hover:text-white hover:bg-white/10'
              }`}
            >
              <Phone className="w-3.5 h-3.5" />
              <span>۲. تماس و ایمیل</span>
            </button>
            <button
              onClick={() => setActiveTab('password')}
              className={`py-2 rounded-lg transition-all flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 ${
                activeTab === 'password'
                  ? 'bg-white text-teal-900 shadow-xs'
                  : 'text-teal-100 hover:text-white hover:bg-white/10'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>۳. رمز عبور</span>
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`py-2 rounded-lg transition-all flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 ${
                activeTab === 'settings'
                  ? 'bg-white text-teal-900 shadow-xs'
                  : 'text-teal-100 hover:text-white hover:bg-white/10'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>۴. تنظیمات</span>
            </button>
            <button
              onClick={() => setActiveTab('desk')}
              className={`py-2 rounded-lg transition-all flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 ${
                activeTab === 'desk'
                  ? 'bg-white text-teal-900 shadow-xs'
                  : 'text-teal-100 hover:text-white hover:bg-white/10'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>۵. میز کار</span>
            </button>
          </div>
        </div>

        {/* Tab Content Body */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {/* TAB 1: AVATAR */}
          {activeTab === 'avatar' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
                  ویرایش آواتار و تصویر نمایه
                </h3>
                <p className="text-xs text-slate-500">
                  تصویر انتخابی شما در نوار بالایی و بخش‌های مختلف سامانه نمایش داده خواهد شد.
                </p>
              </div>

              {avatarMessage && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{avatarMessage}</span>
                </div>
              )}

              {/* Upload & Remove Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <label className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-800 hover:bg-teal-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs">
                  <Camera className="w-4 h-4" />
                  <span>بارگذاری تصویر جدید</span>
                  <input type="file" accept="image/*" onChange={handleAvatarFile} className="hidden" />
                </label>

                {currentUser.avatar && (
                  <button
                    onClick={handleRemoveAvatar}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-bold transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>حذف تصویر نمایه</span>
                  </button>
                )}
              </div>

              {/* Suggested Presets */}
              <div className="pt-3">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  یا انتخاب یکی از آیکن‌های آماده:
                </label>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
                  {presetAvatars.map(({ url, label, id }) => (
                    <button
                      key={id}
                      aria-label={label}
                      type="button"
                      onClick={() => {
                        updateUserProfile(currentUser.id, { avatar: url });
                        setAvatarMessage('تصویر نمایه انتخاب و ذخیره شد.');
                        setTimeout(() => setAvatarMessage(null), 3000);
                      }}
                      className={`tap relative rounded-full overflow-hidden border-2 transition-transform hover:scale-105 ${
                        currentUser.avatar === url ? 'border-teal-700 ring-2 ring-teal-700/30' : 'border-slate-200'
                      }`}
                    >
                      <img src={url} alt={label} className="w-full aspect-square object-cover" />
                      {currentUser.avatar === url && (
                        <div className="absolute inset-0 bg-teal-800/40 flex items-center justify-center text-white">
                          <Check className="w-4 h-4" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PHONE */}
          {activeTab === 'phone' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
                  تغییر و ویرایش شماره تماس و ایمیل
                </h3>
                <p className="text-xs text-slate-500">
                  بازیابی رمز عبور باید با شماره موبایل انجام شود. ایمیل در این بخش اختیاری و صرفاً برای اطلاعات تماس است.
                </p>
              </div>

              {phoneMessage && (
                <div
                  className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                    phoneMessage.type === 'error'
                      ? 'bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300'
                      : 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                  }`}
                >
                  {phoneMessage.type === 'error' ? (
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  )}
                  <span>{phoneMessage.text}</span>
                </div>
              )}

              <form onSubmit={handleSavePhone} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    شماره تلفن همراه جدید:
                  </label>
                  <div className="relative">
                    <Phone className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="مثال: 09171234567"
                      className="w-full pl-3 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-teal-700"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    ایمیل (اختیاری؛ برای اطلاعات تماس):
                  </label>
                  <input
                    type="email"
                    value={emailAddress}
                    onChange={(e) => setEmailAddress(e.target.value)}
                    placeholder="example@mail.com"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-teal-700"
                    dir="ltr"
                  />
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-teal-800 hover:bg-teal-700 text-white font-bold text-xs shadow-xs transition-colors"
                >
                  ذخیره اطلاعات تماس
                </button>
              </form>
            </div>
          )}

          {/* TAB 3: PASSWORD */}
          {activeTab === 'password' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-1">
                  تغییر رمز عبور حساب کاربری
                </h3>
                <p className="text-xs text-slate-500">
                  برای امنیت بیشتر، از رمز عبور حداقل ۸ کاراکتری شامل حروف و اعداد استفاده نمایید.
                </p>
              </div>

              {passwordMessage && (
                <div
                  className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                    passwordMessage.type === 'error'
                      ? 'bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300'
                      : 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                  }`}
                >
                  {passwordMessage.type === 'error' ? (
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  )}
                  <span>{passwordMessage.text}</span>
                </div>
              )}

              <form onSubmit={handleSavePassword} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    رمز عبور فعلی:
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="رمز عبور فعلی خود را وارد کنید"
                    required
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-teal-700"
                    dir="ltr"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    رمز عبور جدید:
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="حداقل ۴ نویسه"
                    required
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-teal-700"
                    dir="ltr"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    تکرار رمز عبور جدید:
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="تکرار رمز عبور جدید"
                    required
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:border-teal-700"
                    dir="ltr"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 flex items-center gap-1.5"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showPassword ? 'مخفی کردن حروف رمز' : 'نمایش حروف رمز'}</span>
                  </button>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-teal-800 hover:bg-teal-700 text-white font-bold text-xs shadow-xs transition-colors"
                  >
                    ثبت و تغییر رمز عبور
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 4: SETTINGS (Theme, Fonts, Font Size) */}
          {activeTab === 'desk' && <DeskManager />}

          {activeTab === 'settings' && (
            <div className="space-y-6">
              {/* پوسته رنگی برنامه — روی حساب کاربر ذخیره می‌شود */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Palette className="w-4 h-4 text-amber-500" />
                  <span>پوسته رنگی برنامه</span>
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {APP_THEMES.map((t) => {
                    const on = (currentUser.prefs?.theme || DEFAULT_THEME) === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => saveMyPrefs({ theme: t.id })}
                        aria-pressed={on}
                        className={`text-right rounded-2xl border-2 p-2.5 transition-all ${on ? 'border-amber-400 shadow-md' : 'border-transparent hover:border-slate-300'}`}
                        style={{ background: t.bg }}
                      >
                        <span className="flex items-center gap-1.5 mb-2">
                          <span className="w-7 h-7 rounded-lg" style={{ background: `linear-gradient(135deg, ${t.soft}, ${t.main})` }} />
                          <span className="w-4 h-4 rounded-full" style={{ background: t.gold }} />
                          {on && <Check className="w-4 h-4 mr-auto" style={{ color: t.main }} />}
                        </span>
                        <span className="block text-xs font-extrabold" style={{ color: t.main }}>{t.name}</span>
                        <span className="block text-[10.5px] text-slate-500 leading-snug mt-0.5">{t.desc}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500">پوسته روی حساب شما ذخیره می‌شود و در هر دستگاهی همین را می‌بینید.</p>
              </div>

              {/* Part A: Light Mode / Dark Mode */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Sun className="w-4 h-4 text-amber-500" />
                    <span>الف: تم و حالت نمایش (لایت مود / دارک مود)</span>
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    {themeMode === 'light' ? 'حالت روز فعال است' : 'حالت شب فعال است'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setThemeMode('light')}
                    className={`p-3 rounded-2xl border flex items-center justify-center gap-2.5 font-bold text-xs transition-all ${
                      themeMode === 'light'
                        ? 'border-teal-700 bg-teal-50 text-teal-900 ring-2 ring-teal-700/20'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <Sun className="w-4 h-4 text-amber-500" />
                    <span>حالت روشن (لایت مود)</span>
                    {themeMode === 'light' && <Check className="w-3.5 h-3.5 mr-auto text-teal-700" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setThemeMode('dark')}
                    className={`p-3 rounded-2xl border flex items-center justify-center gap-2.5 font-bold text-xs transition-all ${
                      themeMode === 'dark'
                        ? 'border-indigo-600 bg-indigo-950/50 text-indigo-200 ring-2 ring-indigo-600/30'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <Moon className="w-4 h-4 text-indigo-400" />
                    <span>حالت تیره (دارک مود)</span>
                    {themeMode === 'dark' && <Check className="w-3.5 h-3.5 mr-auto text-indigo-400" />}
                  </button>
                </div>
              </div>

              {/* Part B: Font Family Selection */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Type className="w-4 h-4 text-teal-700" />
                  <span>ب: انتخاب قلم و فونت فارسی سامانه</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="sm:col-span-2">
                    <FontPicker value={fontFamily === 'system' ? 'tahoma' : fontFamily} onChange={setFontFamily} hasCustom={false} />
                  </div>
                </div>
              </div>

              {/* Part C: Font Size Scaling */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    <span>ج: بزرگ کردن قلم (اندازه فونت)</span>
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    برای راحتی مطالعه در تمام صفحات
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {fontSizeScales.map((scale) => (
                    <button
                      key={scale.id}
                      type="button"
                      onClick={() => setFontSizeScale(scale.id)}
                      className={`p-2.5 rounded-2xl border text-center font-bold text-xs transition-all flex flex-col items-center gap-1 ${
                        fontSizeScale === scale.id
                          ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/40 text-teal-900 dark:text-teal-200 ring-2 ring-teal-700/20'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{scale.label}</span>
                      <span className="text-[10px] font-mono text-slate-400">{scale.sizeText}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer: Logout Button */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setIsUserAccountOpen(false);
              logout();
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-colors shadow-xs"
          >
            <LogOut className="w-4 h-4" />
            <span>خروج از حساب کاربری</span>
          </button>

          <button
            type="button"
            onClick={() => setIsUserAccountOpen(false)}
            className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  );
};
