/**
 * فهرست بخش‌های برنامه برای هر نقش — یک منبع واحد برای منوی کناری،
 * نوار پایین گوشی و کاشی‌های صفحه خانه. (هیچ بخشی حذف نشده؛ فقط نام‌ها کوتاه و گروه‌بندی مرتب شده است.)
 */
import React from 'react';
import {
  Home,
  Trophy,
  Building2,
  CalendarDays,
  GraduationCap,
  School,
  Users,
  UserCheck,
  CalendarRange,
  FileCheck2,
  Award,
  HeartHandshake,
  Tent,
  Sparkles,
  ClipboardCheck,
  ClipboardList,
  FileSearch,
  Wallet,
  Receipt,
  BarChart3,
  Library,
  Images,
  MessagesSquare,
  Bell,
  Settings,
  PenLine,
  History,
  UserRoundX,
} from 'lucide-react';
import type { UserRole } from '../../types';

/** رنگ کاشی آیکن (تعداد محدود و معنادار) */
export type NavTone = 'teal' | 'emerald' | 'amber' | 'rose' | 'slate';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ElementType;
  tone: NavTone;
}

export interface NavSection {
  section: string;
  items: NavItem[];
}

const I = (id: string, label: string, icon: React.ElementType, tone: NavTone): NavItem => ({ id, label, icon, tone });

export const HOME_ITEM = I('dashboard', 'خانه', Home, 'teal');

export const getNavSections = (role: UserRole): NavSection[] => {
  switch (role) {
    case 'student':
      return [
        {
          section: 'آموزش',
          items: [
            I('classes', 'کلاس‌های من', School, 'teal'),
            I('weekly_schedule', 'برنامه هفتگی', CalendarRange, 'teal'),
            I('attendance', 'حضور و غیاب', UserCheck, 'emerald'),
            I('exams', 'آزمون و تکلیف', FileCheck2, 'teal'),
            I('report_cards', 'کارنامه', Award, 'amber'),
          ],
        },
        {
          section: 'فعالیت‌ها',
          items: [
            I('events', 'اردوها', Tent, 'amber'),
            I('library', 'کتابخانه', Library, 'teal'),
            I('gallery', 'گالری', Images, 'emerald'),
          ],
        },
        { section: 'ارتباط', items: [I('notifications', 'اعلان‌ها', Bell, 'rose')] },
      ];

    case 'parent':
      return [
        {
          section: 'فرزندان',
          items: [
            I('attendance', 'حضور و غیاب', UserCheck, 'emerald'),
            I('weekly_schedule', 'برنامه هفتگی', CalendarRange, 'teal'),
            I('behavior', 'رفتار و انضباط', HeartHandshake, 'emerald'),
            I('report_cards', 'کارنامه', Award, 'amber'),
          ],
        },
        {
          section: 'شهریه و اردو',
          items: [I('student_fees', 'شهریه', Receipt, 'amber'), I('events', 'اردو و رضایت‌نامه', Tent, 'amber')],
        },
        {
          section: 'ارتباط و منابع',
          items: [
            I('messages', 'پیام‌ها', MessagesSquare, 'teal'),
            I('notifications', 'اعلان‌ها', Bell, 'rose'),
            I('library', 'آموزش والدین', Library, 'teal'),
          ],
        },
      ];

    case 'coach':
      return [
        {
          section: 'کلاس‌داری',
          items: [
            I('class_attendance', 'حضور و غیاب', UserCheck, 'emerald'),
            I('classes', 'کلاس‌ها و دانش‌آموزان', School, 'teal'),
            I('weekly_schedule', 'برنامه هفتگی', CalendarRange, 'teal'),
            I('exams', 'آزمون و تکلیف', FileCheck2, 'teal'),
            I('behavior', 'رفتار و هشدار', HeartHandshake, 'emerald'),
            I('report_cards', 'کارنامه', Award, 'amber'),
            I('side_activities', 'فعالیت‌های جانبی', Trophy, 'amber'),
          ],
        },
        {
          section: 'توانمندسازی',
          items: [
            I('attendance', 'جلسات', ClipboardList, 'teal'),
            I('workshops', 'کارگاه‌ها', Sparkles, 'amber'),
            I('surveys', 'نظرسنجی', ClipboardCheck, 'emerald'),
            I('library', 'کتابخانه', Library, 'teal'),
            I('gallery', 'گالری', Images, 'emerald'),
          ],
        },
        {
          section: 'ارتباط',
          items: [I('messages', 'پیام‌ها', MessagesSquare, 'teal'), I('notifications', 'اعلان‌ها', Bell, 'rose')],
        },
      ];

    case 'unit_manager':
      return [
        {
          section: 'آموزش',
          items: [
            I('students', 'دانش‌آموزان', GraduationCap, 'teal'),
            I('classes', 'کلاس‌ها', School, 'teal'),
            I('coaches', 'مربیان', Users, 'teal'),
            I('coach_attendance', 'حضور مربیان', UserRoundX, 'emerald'),
            I('weekly_schedule', 'برنامه هفتگی', CalendarRange, 'teal'),
            I('behavior', 'رفتار و هشدار', HeartHandshake, 'emerald'),
            I('report_cards', 'کارنامه', Award, 'amber'),
          ],
        },
        {
          section: 'برنامه‌ها',
          items: [
            I('events', 'اردوها', Tent, 'amber'),
            I('attendance', 'جلسات', ClipboardList, 'teal'),
            I('workshops', 'کارگاه‌ها', Sparkles, 'amber'),
            I('side_activities', 'فعالیت‌های جانبی مربیان', Trophy, 'amber'),
            I('surveys', 'نظرسنجی', ClipboardCheck, 'emerald'),
            I('academic_years', 'سال تحصیلی', CalendarDays, 'slate'),
          ],
        },
        {
          section: 'مالی و گزارش',
          items: [
            I('finances', 'امور مالی', Wallet, 'amber'),
            I('student_fees', 'شهریه', Receipt, 'amber'),
            I('report_builder', 'گزارش‌ساز', BarChart3, 'teal'),
          ],
        },
        {
          section: 'منابع و ارتباط',
          items: [
            I('library', 'کتابخانه', Library, 'teal'),
            I('gallery', 'گالری', Images, 'emerald'),
            I('messages', 'پیام‌ها', MessagesSquare, 'teal'),
            I('notifications', 'اعلان‌ها', Bell, 'rose'),
          ],
        },
      ];

    default: {
      // مدیر کل سامانه، معاونت اجتماعی، شاخه دانش‌آموزی
      const isNet = role === 'social_deputy' || role === 'branch_lead';
      const sections: NavSection[] = [];
      if (role === 'system_admin') {
        sections.push({
          section: 'سیستم',
          items: [
            I('settings', 'حساب‌ها و تنظیمات', Settings, 'slate'),
            I('content_manager', 'متن‌ها و فهرست‌ها', PenLine, 'slate'),
            I('audit_logs', 'گزارش عملیات', History, 'slate'),
          ],
        });
      }
      sections.push({
        section: 'ساختار',
        items: [
          ...(isNet ? [I('org_structure', 'واحدها', Building2, 'teal')] : []),
          I('academic_years', 'سال تحصیلی', CalendarDays, 'slate'),
        ],
      });
      sections.push({
        section: 'آموزش',
        items: [
          I('students', 'دانش‌آموزان', GraduationCap, 'teal'),
          I('classes', 'کلاس‌ها', School, 'teal'),
          I('coaches', 'مربیان', Users, 'teal'),
          I('weekly_schedule', 'برنامه هفتگی', CalendarRange, 'teal'),
        ],
      });
      sections.push({
        section: 'نظارت و برنامه‌ها',
        items: [
          I('attendance', 'جلسات', ClipboardList, 'teal'),
          I('workshops', 'کارگاه‌ها', Sparkles, 'amber'),
          I('side_activities', 'فعالیت‌های جانبی مربیان', Trophy, 'amber'),
          ...(isNet
            ? [I('surveys', 'نتایج نظرسنجی', ClipboardCheck, 'emerald'), I('inspections', 'بازدیدها', FileSearch, 'emerald')]
            : []),
        ],
      });
      sections.push({
        section: 'مالی، گزارش و منابع',
        items: [
          ...(role === 'branch_lead' ? [I('finances', 'امور مالی', Wallet, 'amber')] : []),
          ...(isNet ? [I('report_builder', 'گزارش‌ساز', BarChart3, 'teal')] : []),
          I('library', 'کتابخانه', Library, 'teal'),
          I('gallery', 'گالری', Images, 'emerald'),
        ],
      });
      sections.push({
        section: 'ارتباط',
        items: [
          ...(role === 'branch_lead' ? [I('messages', 'پیام‌ها', MessagesSquare, 'teal')] : []),
          I('notifications', 'اعلان‌ها', Bell, 'rose'),
        ],
      });
      return sections;
    }
  }
};

/** چهار بخش پرکاربرد هر نقش برای نوار پایین گوشی (بخش پنجم: «بیشتر») */
const BOTTOM_IDS: Record<UserRole, string[]> = {
  student: ['dashboard', 'classes', 'exams', 'notifications'],
  parent: ['dashboard', 'attendance', 'student_fees', 'messages'],
  coach: ['dashboard', 'class_attendance', 'classes', 'messages'],
  unit_manager: ['dashboard', 'students', 'classes', 'messages'],
  branch_lead: ['dashboard', 'org_structure', 'students', 'messages'],
  social_deputy: ['dashboard', 'org_structure', 'students', 'notifications'],
  system_admin: ['dashboard', 'settings', 'audit_logs', 'notifications'],
};

/** برچسب کوتاه‌تر برای نوار پایین (جای کم) */
const SHORT_LABEL: Record<string, string> = {
  class_attendance: 'حضور و غیاب',
  classes: 'کلاس‌ها',
  student_fees: 'شهریه',
  org_structure: 'واحدها',
  settings: 'تنظیمات',
  audit_logs: 'گزارش‌ها',
  exams: 'آزمون',
};

export const getBottomNav = (role: UserRole): NavItem[] => {
  const all = [HOME_ITEM, ...getNavSections(role).flatMap((s) => s.items)];
  return BOTTOM_IDS[role]
    .map((id) => all.find((i) => i.id === id))
    .filter((i): i is NavItem => !!i)
    .map((i) => ({ ...i, label: i.id === 'dashboard' ? 'خانه' : SHORT_LABEL[i.id] || i.label }));
};

/** عنوان صفحه برای سربرگ */
export const getTabTitle = (role: UserRole, tabId: string): string | undefined =>
  [HOME_ITEM, ...getNavSections(role).flatMap((s) => s.items)].find((i) => i.id === tabId)?.label;

/** کلاس‌های رنگ کاشی آیکن: گرادیان ملایم، برجستگی و سایه برای حس دکمه واقعی */
export const TONE_CLASSES: Record<NavTone, { chip: string; soft: string; text: string }> = {
  teal: { chip: 'from-teal-500 to-teal-700', soft: 'bg-teal-50 text-teal-800', text: 'text-teal-800' },
  emerald: { chip: 'from-emerald-500 to-emerald-700', soft: 'bg-emerald-50 text-emerald-800', text: 'text-emerald-800' },
  amber: { chip: 'from-amber-400 to-amber-600', soft: 'bg-amber-50 text-amber-800', text: 'text-amber-800' },
  rose: { chip: 'from-rose-400 to-rose-600', soft: 'bg-rose-50 text-rose-800', text: 'text-rose-800' },
  slate: { chip: 'from-slate-500 to-slate-700', soft: 'bg-slate-100 text-slate-700', text: 'text-slate-700' },
};
