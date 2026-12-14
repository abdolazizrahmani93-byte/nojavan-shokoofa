/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useAppStore } from '../../store';
import {
  Bell,
  Search,
  UserCheck,
  ChevronDown,
  Building2,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Info,
  Menu,
  LogOut,
} from 'lucide-react';

interface HeaderProps {
  onToggleMobileSidebar: () => void;
}

import { isNotificationReadBy, useVisibleNotifications } from '../../utils/notificationAccess';
import { getTabTitle } from './navConfig';
import { BrandMark } from '../common/BrandArt';

export const Header: React.FC<HeaderProps> = ({ onToggleMobileSidebar }) => {
  const {
    currentUser,
    academicYears,
    selectedAcademicYearId,
    setSelectedAcademicYearId,
    activeTab,
    setIsSearchOpen,
    setIsUserAccountOpen,
    markAllNotificationsAsRead,
    setActiveTab,
    logout,
  } = useAppStore();

  const [isNotifOpen, setIsNotifOpen] = useState(false);

  // Tab titles map for breadcrumbs
  const tabTitles: Record<string, string> = {
    dashboard: 'میز کار و داشبورد',
    org_structure: 'ساختار سازمانی و واحدها',
    academic_years: 'مدیریت سال تحصیلی',
    students: 'پرونده جامع دانش‌آموزان',
    classes: 'مدیریت کلاس‌ها و ثبت‌نام',
    coaches: 'امور مربیان و اساتید',
    attendance: 'جلسات، حضور و غیاب و هشدارها',
    workshops: 'کارگاه‌های آموزشی و توانمندسازی',
    exams: 'آموزش، آزمون‌ها و ارزشیابی',
    report_cards: 'کارنامه و سوابق تحصیلی',
    inspections: 'نظارت، بازدید میدانی و ارزیابی',
    finances: 'امور مالی (درآمد و هزینه)',
    events: 'اردوها، مسابقات و رضایت‌نامه‌ها',
    library: 'کتابخانه و مخزن اسناد',
    gallery: 'گالری و آلبوم تصاویر',
    notifications: 'مرکز اعلان‌ها و پیام‌رسانی',
    audit_logs: 'سوابق و رهگیری عملیات',
    settings: 'تنظیمات، پایگاه داده و معماری',
  };

  const roleTitles: Record<string, string> = {
    system_admin: 'مدیر کل سامانه',
    social_deputy: 'ناظر معاونت اجتماعی',
    branch_lead: 'مسئول شاخه دانش‌آموزی',
    unit_manager: 'مدیر واحد',
    coach: 'مربی',
    student: 'دانش‌آموز',
    parent: 'ولی دانش‌آموز',
  };

  const visibleNotifications = useVisibleNotifications();
  const unreadNotifs = visibleNotifications.filter((n) => !isNotificationReadBy(n, currentUser.id));

  const selectedYear = academicYears.find((y) => y.id === selectedAcademicYearId);

  return (
    <header className="no-print sticky top-0 z-30 h-[65px] flex items-center justify-between gap-3 md:gap-6 px-4 md:px-6 bg-white/85 backdrop-blur-md border-b border-slate-200 shadow-[0_6px_20px_-18px_rgba(13,92,61,0.5)]">
      {/* Zone 1: Mobile toggle, Wordmark & Breadcrumb */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <BrandMark className="w-10 h-10 shrink-0 tap-icon" />
          {/* گوشی: عنوان صفحه فعلی؛ رایانه: نام برنامه */}
          <span className="md:hidden text-base font-bold text-teal-950 truncate max-w-[45vw]">
            {activeTab === 'dashboard' ? 'نوجوان شکوفا' : getTabTitle(currentUser.role, activeTab) || tabTitles[activeTab] || 'نوجوان شکوفا'}
          </span>
          <span className="hidden md:flex flex-col leading-tight">
            <span className="text-lg font-extrabold tracking-tight text-teal-950 whitespace-nowrap">نوجوان شکوفا</span>
            <span className="text-[12px] text-slate-500 whitespace-nowrap">سامانه جامع فعالیت‌های تربیتی و فرهنگی</span>
          </span>
        </div>

        <span className="hidden lg:inline text-slate-300 font-light">/</span>

        <span className="hidden lg:inline text-sm font-medium text-slate-600 whitespace-nowrap truncate max-w-[200px]">
          {getTabTitle(currentUser.role, activeTab) || tabTitles[activeTab] || 'صفحه اصلی'}
        </span>
      </div>

      {/* Zone 2: Search Bar & Academic Year Badge */}
      <div className="flex items-center gap-3">
        {/* Academic Year Selector (for managers) */}
        {['system_admin', 'social_deputy', 'branch_lead', 'unit_manager'].includes(currentUser.role) && (
          <div className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-700 shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={selectedAcademicYearId}
              onChange={(e) => setSelectedAcademicYearId(e.target.value)}
              className="bg-transparent border-none text-xs font-medium text-slate-700 focus:outline-none cursor-pointer"
            >
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.title} {y.status === 'active' ? '(فعال)' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Global Search Button */}
        <button
          onClick={() => setIsSearchOpen(true)}
          className="flex items-center gap-2 px-3.5 py-2 md:min-w-[260px] text-xs text-slate-500 bg-white border border-slate-200 hover:border-teal-300 rounded-xl shadow-2xs transition-colors whitespace-nowrap"
        >
          <Search className="w-3.5 h-3.5 text-slate-500" />
          <span className="hidden md:inline flex-1 text-right">جست‌وجوی سریع در سامانه...</span>
          <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white border border-slate-200 rounded text-slate-500">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Zone 3: Notification Popover & Persona Switcher */}
      <div className="flex items-center gap-3 shrink-0">
        {/* Notifications Popover */}
        <div className="relative">
          <button
            onClick={() => setIsNotifOpen(!isNotifOpen)}
            className="tap relative w-10 h-10 flex items-center justify-center text-slate-600 hover:text-teal-800 rounded-full bg-white border border-slate-200 shadow-2xs"
            title="اعلان‌ها"
            aria-label="اعلان‌ها"
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadNotifs.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-rose-600 text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white">
                {Math.min(unreadNotifs.length, 99).toLocaleString('fa-IR')}
              </span>
            )}
          </button>

          {isNotifOpen && (
            <div className="absolute left-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden text-right">
              <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
                <span className="text-xs font-bold text-slate-800">
                  مرکز اعلان‌ها ({unreadNotifs.length} خوانده نشده)
                </span>
                {unreadNotifs.length > 0 && (
                  <button
                    onClick={() => markAllNotificationsAsRead()}
                    className="text-[11px] text-teal-700 hover:text-teal-900 font-medium transition-colors"
                  >
                    علامت‌گذاری همه
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {visibleNotifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    اعلانی برای نمایش وجود ندارد.
                  </div>
                ) : (
                  visibleNotifications.slice(0, 6).map((notif) => (
                    <div
                      key={notif.id}
                      onClick={() => {
                        // فقط عنوان در فهرست؛ با ضربه، اعلان در صفحه اعلان‌ها باز و «دیده‌شده» ثبت می‌شود
                        setActiveTab('notifications', { type: 'notification', id: notif.id });
                        setIsNotifOpen(false);
                      }}
                      className={`p-3.5 hover:bg-slate-50 cursor-pointer transition-colors ${
                        !isNotificationReadBy(notif, currentUser.id) ? 'bg-teal-50/40' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        {notif.type === 'absence_alert' ? (
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        ) : notif.type === 'consent_request' ? (
                          <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                        ) : (
                          <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs truncate ${!isNotificationReadBy(notif, currentUser.id) ? 'font-bold text-slate-900' : 'font-medium text-slate-700'}`}>
                            {notif.title}
                          </p>
                          <span className="text-[10px] text-slate-400 mt-1.5 block">
                            {notif.date}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="p-2.5 bg-slate-50 border-t border-slate-200 text-center">
                <button
                  onClick={() => {
                    setActiveTab('notifications');
                    setIsNotifOpen(false);
                  }}
                  className="text-xs text-teal-700 hover:text-teal-900 font-medium"
                >
                  مشاهده همه اعلان‌ها
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User Account / Profile Menu Button (No role switching from here) */}
        <button
          onClick={() => setIsUserAccountOpen(true)}
          className="tap flex items-center gap-2.5 p-1 sm:pl-3 sm:pr-1.5 sm:py-1.5 rounded-full sm:rounded-2xl border border-teal-100 bg-gradient-to-l from-teal-50 to-white hover:from-teal-100 shadow-2xs text-right"
          title="حساب کاربری و تنظیمات شخصی"
        >
          {currentUser.avatar ? (
            <img
              src={currentUser.avatar}
              alt={currentUser.fullName}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border-2 border-white shadow-sm shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-teal-800 text-white flex items-center justify-center text-sm font-bold">
              {currentUser.fullName.charAt(0)}
            </div>
          )}
          <div className="hidden sm:block text-right">
            <p className="text-xs font-bold text-teal-950 truncate max-w-[150px]">
              {currentUser.fullName}
            </p>
            <p className="text-[10px] text-teal-700 font-medium">
              {roleTitles[currentUser.role]} {currentUser.unitName ? `• ${currentUser.unitName}` : ''}
            </p>
          </div>
          <ChevronDown className="hidden sm:block w-3.5 h-3.5 text-teal-700 shrink-0" />
        </button>

        {/* Logout Button */}
        <button
          onClick={() => logout()}
          className="hidden md:inline-flex p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 border border-slate-200 transition-colors"
          title="خروج از حساب کاربری"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
