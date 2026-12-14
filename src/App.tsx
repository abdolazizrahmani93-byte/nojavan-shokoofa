/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { AppStoreProvider, useAppStore } from './store';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { BottomNav } from './components/layout/BottomNav';
import { UserAccountModal } from './components/layout/UserAccountModal';
import { GlobalSearchModal } from './components/common/GlobalSearchModal';

// Views
import { DashboardView } from './views/DashboardView';
import { OrgStructureView } from './views/OrgStructureView';
import { AcademicYearsView } from './views/AcademicYearsView';
import { StudentsView } from './views/StudentsView';
import { ClassesView } from './views/ClassesView';
import { CoachesView } from './views/CoachesView';
import { SessionsAttendanceView } from './views/SessionsAttendanceView';
import { ExamsGradingView } from './views/ExamsGradingView';
import { ReportCardsView } from './views/ReportCardsView';
import { InspectionsView } from './views/InspectionsView';
import { FinanceView } from './views/FinanceView';
import { EventsView } from './views/EventsView';
import { LibraryView } from './views/LibraryView';
import { GalleryView } from './views/GalleryView';
import { NotificationsView } from './views/NotificationsView';
import { AuditLogsView } from './views/AuditLogsView';
import { SystemSettingsView } from './views/SystemSettingsView';
import { WorkshopsView } from './views/WorkshopsView';
import { CoachActivitiesView } from './views/CoachActivitiesView';
import { LoginView } from './views/LoginView';
import { ContentManagerView } from './views/ContentManagerView';
import { StudentFeesView } from './views/StudentFeesView';
import { BehaviorHubView } from './views/BehaviorHubView';
import { ReportBuilderView } from './views/ReportBuilderView';
import { MessagesView } from './views/MessagesView';
import { ClassAttendanceView } from './views/ClassAttendanceView';
import { ParentAttendanceView } from './views/ParentAttendanceView';
import { WeeklyScheduleView } from './views/WeeklyScheduleView';
import { CoachAttendanceView } from './views/CoachAttendanceView';
import { SurveysView } from './views/SurveysView';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { StorageWarningBanner } from './components/common/StorageWarningBanner';
import { TextOverrideLayer } from './components/common/TextOverrideLayer';
import { ForcePasswordChangeModal } from './components/layout/ForcePasswordChangeModal';
import { SyncStatusBanner } from './components/common/SyncStatusBanner';
import { isDemoModeAllowed, isServerMode } from './services/supabaseClient';

const MainAppContent: React.FC = () => {
  const { activeTab, isAuthenticated, currentUser, setActiveTab, authLoading, syncError } = useAppStore();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const mainRef = useRef<HTMLElement | null>(null);

  // با رفتن به بخش دیگر، صفحه از بالا شروع شود
  useEffect(() => {
    mainRef.current?.scrollTo?.({ top: 0 });
    if (typeof window !== 'undefined') window.scrollTo({ top: 0 });
  }, [activeTab]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50 text-slate-600" dir="rtl">
        <div className="w-10 h-10 rounded-full border-4 border-teal-200 border-t-teal-700 animate-spin" />
        <p className="text-sm">در حال اتصال به سامانه نوجوان شکوفا...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        {syncError && (
          <div className="fixed top-3 inset-x-3 z-50 max-w-lg mx-auto p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs text-center" dir="rtl">
            {syncError}
          </div>
        )}
        <LoginView />
        {!isServerMode && <DemoModeRibbon />}
      </>
    );
  }

  // ساختار سازمانی و واحدها فقط برای معاونت و مسئول شاخه دانش‌آموزی فعال است
  const canAccessOrgStructure = ['social_deputy', 'branch_lead'].includes(currentUser.role);
  // سیستم و امنیت (سوابق و لاگ عملیات و تنظیمات و پایگاه داده فقط برای مدیر سامانه فعال است)
  const canAccessSystemSecurity = currentUser.role === 'system_admin';
  // آزمون و ارزشیابی فقط برای مربیان (و دانش‌آموز جهت شرکت)
  const canAccessExams = ['coach', 'student', 'system_admin'].includes(currentUser.role);
  // کارنامه و سوابق فقط برای مدیر واحد (و مربی/دانش‌آموز/ولی)
  const canAccessReportCards = ['unit_manager', 'coach', 'student', 'parent', 'system_admin'].includes(currentUser.role);
  // اردو و رضایت‌نامه فقط برای مدیر واحد (و اولیا/دانش‌آموزان)
  // امور مالی فقط برای مسئول شاخه دانش‌آموزی و مدیر واحد
  const canAccessFinances = ['branch_lead', 'unit_manager'].includes(currentUser.role);
  const canAccessEvents = ['unit_manager', 'parent', 'student', 'system_admin'].includes(currentUser.role);

  // دسترسی صفحه‌های جدید بر اساس نقش
  const guard = (allowed: string[], element: React.ReactElement) =>
    allowed.includes(currentUser.role) ? (
      element
    ) : (
      <div className="bg-amber-50 border border-amber-200 text-amber-800 p-8 rounded-2xl text-center max-w-lg mx-auto mt-12 shadow-sm">
        <h3 className="text-base font-bold mb-2">عدم دسترسی</h3>
        <p className="text-xs leading-relaxed text-amber-700">این بخش برای نقش شما فعال نیست.</p>
        <button
          onClick={() => setActiveTab('dashboard')}
          className="mt-5 px-5 py-2 bg-teal-800 text-white text-xs font-bold rounded-lg hover:bg-teal-900 transition-colors"
        >
          بازگشت به میز کار
        </button>
      </div>
    );

  const renderActiveView = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardView />;
      case 'org_structure':
        return canAccessOrgStructure ? (
          <OrgStructureView />
        ) : (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 p-8 rounded-2xl text-center max-w-lg mx-auto mt-12 shadow-sm">
            <h3 className="text-base font-bold mb-2">دسترسی محدود سازمانی</h3>
            <p className="text-xs leading-relaxed text-amber-700">
              مشاهده و ویرایش ساختار سازمانی و واحدها منحصراً در اختیار معاونت اجتماعی و مسئول شاخه دانش‌آموزی می‌باشد.
            </p>
            <button
              onClick={() => setActiveTab('dashboard')}
              className="mt-5 px-5 py-2 bg-teal-800 text-white text-xs font-bold rounded-lg hover:bg-teal-900 transition-colors"
            >
              بازگشت به میز کار
            </button>
          </div>
        );
      case 'academic_years':
        return <AcademicYearsView />;
      case 'students':
        return guard(['unit_manager', 'branch_lead', 'social_deputy', 'system_admin'], <StudentsView />);
      case 'classes':
        return <ClassesView />;
      case 'coaches':
        return <CoachesView />;
      case 'attendance':
        return ['parent', 'student'].includes(currentUser.role) ? <ParentAttendanceView /> : <SessionsAttendanceView />;
      case 'workshops':
        return <WorkshopsView />;
      case 'side_activities':
        return guard(['coach', 'unit_manager', 'branch_lead', 'social_deputy', 'system_admin'], <CoachActivitiesView />);
      case 'exams':
        return canAccessExams ? (
          <ExamsGradingView />
        ) : (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 p-8 rounded-2xl text-center max-w-lg mx-auto mt-12 shadow-sm">
            <h3 className="text-base font-bold mb-2">عدم دسترسی به پنل آزمون</h3>
            <p className="text-xs leading-relaxed text-amber-700">
              طراحی آزمون و ثبت ارزشیابی کلاسی منحصراً در اختیار مربیان محترم می‌باشد.
            </p>
            <button
              onClick={() => setActiveTab('dashboard')}
              className="mt-5 px-5 py-2 bg-teal-800 text-white text-xs font-bold rounded-lg hover:bg-teal-900 transition-colors"
            >
              بازگشت به میز کار
            </button>
          </div>
        );
      case 'report_cards':
        return canAccessReportCards ? (
          <ReportCardsView />
        ) : (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 p-8 rounded-2xl text-center max-w-lg mx-auto mt-12 shadow-sm">
            <h3 className="text-base font-bold mb-2">عدم دسترسی به صدور کارنامه</h3>
            <p className="text-xs leading-relaxed text-amber-700">
              مشاهده و صدور کارنامه‌های تحصیلی منحصراً در کارتابل مدیران واحدهای تابعه می‌باشد.
            </p>
            <button
              onClick={() => setActiveTab('dashboard')}
              className="mt-5 px-5 py-2 bg-teal-800 text-white text-xs font-bold rounded-lg hover:bg-teal-900 transition-colors"
            >
              بازگشت به میز کار
            </button>
          </div>
        );
      case 'inspections':
        return guard(['branch_lead', 'social_deputy'], <InspectionsView />);
      case 'finances':
        return canAccessFinances ? (
          <FinanceView />
        ) : (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 p-8 rounded-2xl text-center max-w-lg mx-auto mt-12 shadow-sm">
            <h3 className="text-base font-bold mb-2">عدم دسترسی به امور مالی</h3>
            <p className="text-xs leading-relaxed text-amber-700">
              امور مالی و هزینه‌ها منحصراً در کارتابل مسئول شاخه دانش‌آموزی و مدیر واحد قرار دارد.
            </p>
            <button
              onClick={() => setActiveTab('dashboard')}
              className="mt-5 px-5 py-2 bg-teal-800 text-white text-xs font-bold rounded-lg hover:bg-teal-900 transition-colors"
            >
              بازگشت به میز کار
            </button>
          </div>
        );
      case 'class_attendance':
        return guard(['coach'], <ClassAttendanceView />);
      case 'coach_attendance':
        return guard(['unit_manager'], <CoachAttendanceView />);
      case 'weekly_schedule':
        return <WeeklyScheduleView />;
      case 'surveys':
        return guard(['coach', 'unit_manager', 'branch_lead', 'social_deputy'], <SurveysView />);
      case 'behavior':
        return guard(['coach', 'unit_manager', 'parent'], <BehaviorHubView key="records" initialTab="records" />);
      case 'early_warning':
        return guard(['coach', 'unit_manager'], <BehaviorHubView key="warnings" initialTab="warnings" />);
      case 'student_fees':
        return guard(['unit_manager', 'parent'], <StudentFeesView />);
      case 'messages':
        return guard(['parent', 'coach', 'unit_manager', 'branch_lead'], <MessagesView />);
      case 'report_builder':
        return guard(['unit_manager', 'branch_lead', 'social_deputy'], <ReportBuilderView />);
      case 'content_manager':
        return canAccessSystemSecurity ? (
          <ContentManagerView />
        ) : (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 p-8 rounded-2xl text-center max-w-lg mx-auto mt-12 shadow-sm">
            <h3 className="text-base font-bold mb-2">عدم دسترسی امنیتی</h3>
            <p className="text-xs leading-relaxed text-rose-700">
              مدیریت متن‌ها و لیست‌های سامانه منحصراً در دسترس مدیر فنی سامانه می‌باشد.
            </p>
            <button
              onClick={() => setActiveTab('dashboard')}
              className="mt-5 px-5 py-2 bg-teal-800 text-white text-xs font-bold rounded-lg hover:bg-teal-900 transition-colors"
            >
              بازگشت به میز کار
            </button>
          </div>
        );
      case 'events':
        return canAccessEvents ? (
          <EventsView />
        ) : (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 p-8 rounded-2xl text-center max-w-lg mx-auto mt-12 shadow-sm">
            <h3 className="text-base font-bold mb-2">عدم دسترسی به مدیریت اردوها</h3>
            <p className="text-xs leading-relaxed text-amber-700">
              برنامه‌ریزی اردوها و پیگیری رضایت‌نامه‌ها منحصراً در کارتابل مدیر واحد قرار دارد.
            </p>
            <button
              onClick={() => setActiveTab('dashboard')}
              className="mt-5 px-5 py-2 bg-teal-800 text-white text-xs font-bold rounded-lg hover:bg-teal-900 transition-colors"
            >
              بازگشت به میز کار
            </button>
          </div>
        );
      case 'library':
        return <LibraryView />;
      case 'gallery':
        return <GalleryView />;
      case 'notifications':
        return <NotificationsView />;
      case 'audit_logs':
        return canAccessSystemSecurity ? (
          <AuditLogsView />
        ) : (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 p-8 rounded-2xl text-center max-w-lg mx-auto mt-12 shadow-sm">
            <h3 className="text-base font-bold mb-2">عدم دسترسی امنیتی</h3>
            <p className="text-xs leading-relaxed text-rose-700">
              سوابق و لاگ عملیات سیستم منحصراً در دسترس مدیر کل سامانه می‌باشد.
            </p>
            <button
              onClick={() => setActiveTab('dashboard')}
              className="mt-5 px-5 py-2 bg-teal-800 text-white text-xs font-bold rounded-lg hover:bg-teal-900 transition-colors"
            >
              بازگشت به میز کار
            </button>
          </div>
        );
      case 'settings':
        return canAccessSystemSecurity ? (
          <SystemSettingsView />
        ) : (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 p-8 rounded-2xl text-center max-w-lg mx-auto mt-12 shadow-sm">
            <h3 className="text-base font-bold mb-2">عدم دسترسی به تنظیمات پایگاه داده</h3>
            <p className="text-xs leading-relaxed text-rose-700">
              پیکربندی پایگاه داده و تنظیمات سیستمی منحصراً در دسترس مدیر کل سامانه می‌باشد.
            </p>
            <button
              onClick={() => setActiveTab('dashboard')}
              className="mt-5 px-5 py-2 bg-teal-800 text-white text-xs font-bold rounded-lg hover:bg-teal-900 transition-colors"
            >
              بازگشت به میز کار
            </button>
          </div>
        );
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="app-shell h-[100dvh] flex flex-col font-sans overflow-hidden" dir="rtl">
      {/* Top Application Header */}
      <Header onToggleMobileSidebar={() => setIsMobileSidebarOpen(true)} />

      {/* Main Workspace: Sidebar + Viewport */}
      <div className="app-row flex-1 min-h-0 flex overflow-hidden">
        {/* Responsive Role-Aware Sidebar */}
        <Sidebar
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />

        {/* Viewport Content Area */}
        <main ref={mainRef} className="app-main flex-1 overflow-y-auto px-4 pt-4 pb-28 md:p-8 max-w-[1440px] w-full mx-auto">
          <SyncStatusBanner />
          <StorageWarningBanner />
          <ErrorBoundary resetKey={activeTab}>
            <div key={activeTab} className="page-enter">{renderActiveView()}</div>
          </ErrorBoundary>
        </main>
      </div>

      <BottomNav onMore={() => setIsMobileSidebarOpen(true)} />

      {/* Global Modals */}
      <UserAccountModal />
      <GlobalSearchModal />
      <TextOverrideLayer />
      <ForcePasswordChangeModal />
    </div>
  );
};

/** نوار ثابت «نسخه آزمایشی» وقتی سرور وصل نیست تا کسی اطلاعات واقعی وارد نکند */
const DemoModeRibbon: React.FC = () => (
  <div
    data-no-override
    className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] bg-amber-500/95 text-white text-[12px] font-bold text-center py-1.5 px-3 rounded-full shadow-md pointer-events-none max-w-[92vw]"
  >
    نسخه آزمایشی بدون سرور
  </div>
);

/** نسخه منتشرشده بدون سرور اجرا نمی‌شود (حالت نمایشی فقط برای توسعه و تست) */
const SetupRequired: React.FC = () => (
  <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50" dir="rtl">
    <div className="max-w-md bg-white rounded-2xl border border-slate-200 p-6 text-right space-y-3">
      <h1 className="text-base font-bold text-slate-900">اتصال به سرور تنظیم نشده است</h1>
      <p className="text-xs text-slate-600 leading-relaxed">
        این نسخه برای اجرا به سرور مرکزی نیاز دارد. مقادیر <code dir="ltr">VITE_SUPABASE_URL</code> و{' '}
        <code dir="ltr">VITE_SUPABASE_ANON_KEY</code> را تنظیم و برنامه را دوباره بسازید. راهنما: فایل «راهنمای-راه‌اندازی.md».
      </p>
      <p className="text-[11px] text-slate-500 leading-relaxed">
        برای آزمایش بدون سرور (فقط روی یک دستگاه، با حساب‌های نمونه) مقدار <code dir="ltr">VITE_DEMO_MODE=true</code> را تنظیم کنید.
      </p>
    </div>
  </div>
);

export default function App() {
  if (!isServerMode && !isDemoModeAllowed) return <SetupRequired />;
  return (
    <AppStoreProvider>
      <MainAppContent />
    </AppStoreProvider>
  );
}
