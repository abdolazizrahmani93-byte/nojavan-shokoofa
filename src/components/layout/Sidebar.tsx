/**
 * منوی کناری به‌صورت زیرمجموعه‌ای: هر گروه یک سرشاخه با فلش است و با کلیک باز/بسته می‌شود.
 * گروهی که صفحه فعلی در آن است خودکار باز می‌ماند.
 */

import React, { useEffect, useState } from 'react';
import { useAppStore } from '../../store';
import { InstallAppButton } from '../common/InstallAppButton';
import { BrandMark, MosqueArt } from '../common/BrandArt';
import {
  X,
  LogOut,
  ChevronLeft,
  Settings2,
  Network,
  GraduationCap,
  CalendarHeart,
  Wallet,
  MessagesSquare,
  Users,
  FolderOpen,
  Sparkles,
  BookOpenCheck,
} from 'lucide-react';
import { getNavSections, HOME_ITEM, NavItem, NavSection } from './navConfig';
import { useNavBadges } from './useNavBadges';
import { pressFeedback } from '../../utils/press';

interface SidebarProps {
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

const APP_VERSION = '1.1.0';

/** آیکن سرشاخه هر گروه (بر اساس نام گروه) */
const sectionIcon = (name: string): React.ElementType => {
  if (name.includes('سیستم')) return Settings2;
  if (name.includes('ساختار')) return Network;
  if (name.includes('کلاس‌داری') || name.includes('آموزش')) return GraduationCap;
  if (name.includes('فرزند')) return Users;
  if (name.includes('برنامه') || name.includes('فعالیت') || name.includes('نظارت')) return CalendarHeart;
  if (name.includes('مالی') || name.includes('شهریه')) return Wallet;
  if (name.includes('توانمند')) return Sparkles;
  if (name.includes('منابع')) return FolderOpen;
  if (name.includes('ارتباط')) return MessagesSquare;
  return BookOpenCheck;
};

const OPEN_KEY = 'NOJAVAN_NAV_OPEN';

export const Sidebar: React.FC<SidebarProps> = ({ isMobileOpen, onCloseMobile }) => {
  const { currentUser, activeTab, setActiveTab, logout } = useAppStore();
  const badges = useNavBadges();
  const sections = getNavSections(currentUser.role);

  const activeSection = sections.find((s) => s.items.some((i) => i.id === activeTab))?.section;

  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(OPEN_KEY) || '{}');
    } catch {
      return {};
    }
  });

  // گروه صفحه فعلی همیشه باز
  useEffect(() => {
    if (activeSection && !open[activeSection]) setOpen((o) => ({ ...o, [activeSection]: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection]);

  useEffect(() => {
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify(open));
    } catch {
      /* ignore */
    }
  }, [open]);

  const select = (id: string) => {
    setActiveTab(id);
    onCloseMobile();
  };

  const sectionBadge = (sec: NavSection) => sec.items.reduce((sum, i) => sum + (badges[i.id] || 0), 0);

  const renderLeaf = (item: NavItem, nested: boolean) => {
    const Icon = item.icon;
    const active = activeTab === item.id;
    const badge = badges[item.id] || 0;
    return (
      <button
        key={item.id}
        onClick={() => select(item.id)}
        onPointerDown={pressFeedback}
        aria-current={active ? 'page' : undefined}
        className={`tap w-full flex items-center gap-3 rounded-xl text-right ${
          nested ? 'pr-4 pl-2.5 py-2 text-[13px]' : 'px-3 py-2.5 text-sm'
        } ${
          active
            ? 'bg-gradient-to-l from-teal-600 to-teal-500 text-white shadow-[0_8px_18px_-8px_rgba(15,112,73,0.7)]'
            : 'text-slate-700 hover:bg-teal-50'
        }`}
      >
        {nested ? (
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${active ? 'bg-white' : 'bg-teal-300'}`} />
        ) : null}
        <Icon className={`${nested ? 'w-4 h-4' : 'w-5 h-5'} shrink-0 ${active ? 'text-white' : 'text-teal-700'}`} strokeWidth={1.9} />
        <span className={`flex-1 truncate ${active ? 'font-bold' : 'font-medium'}`}>{item.label}</span>
        {badge > 0 && (
          <span
            className={`min-w-5 h-5 px-1.5 rounded-full text-xs font-bold flex items-center justify-center ${
              active ? 'bg-white text-rose-700' : 'bg-rose-600 text-white'
            }`}
          >
            {badge.toLocaleString('fa-IR')}
          </span>
        )}
      </button>
    );
  };

  const renderSection = (sec: NavSection) => {
    // گروه تک‌عضوی لازم نیست زیرمنو داشته باشد
    if (sec.items.length === 1) return <div key={sec.section}>{renderLeaf(sec.items[0], false)}</div>;
    const Icon = sectionIcon(sec.section);
    const isOpen = !!open[sec.section];
    const hasActive = sec.section === activeSection;
    const badge = sectionBadge(sec);
    return (
      <div key={sec.section}>
        <button
          onClick={() => setOpen((o) => ({ ...o, [sec.section]: !isOpen }))}
          onPointerDown={pressFeedback}
          aria-expanded={isOpen}
          className={`tap w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-right text-sm ${
            hasActive ? 'text-teal-900 bg-teal-50/80' : 'text-slate-700 hover:bg-teal-50'
          }`}
        >
          <Icon className="w-5 h-5 shrink-0 text-teal-700" strokeWidth={1.9} />
          <span className={`flex-1 truncate ${hasActive ? 'font-bold' : 'font-semibold'}`}>{sec.section}</span>
          {!isOpen && badge > 0 && (
            <span className="min-w-5 h-5 px-1.5 rounded-full text-xs font-bold flex items-center justify-center bg-rose-600 text-white">
              {badge.toLocaleString('fa-IR')}
            </span>
          )}
          <ChevronLeft className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${isOpen ? '-rotate-90' : ''}`} />
        </button>
        <div className="submenu" data-open={isOpen}>
          <div>
            <div className="mr-5 mt-1 mb-1.5 pr-1 border-r-2 border-teal-100 space-y-0.5">
              {sec.items.map((item) => renderLeaf(item, true))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const content = (
    <aside className="w-72 bg-white/95 border-l border-slate-200 flex flex-col h-full select-none relative overflow-hidden">
      {/* سربرگ فقط در منوی کشویی گوشی */}
      <div className="px-4 py-4 border-b border-slate-200 flex items-center justify-between gap-2 md:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandMark className="w-10 h-10 shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-teal-950 truncate">نوجوان شکوفا</h2>
            <p className="text-xs text-slate-500 truncate">
              {currentUser.fullName}
              {currentUser.unitName ? ` · ${currentUser.unitName}` : ''}
            </p>
          </div>
        </div>
        <button onClick={onCloseMobile} aria-label="بستن منو" className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700">
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 relative z-10">
        {renderLeaf(HOME_ITEM, false)}
        {sections.map(renderSection)}
      </nav>

      {/* تصویر تزئینی و نسخه */}
      <div className="relative">
        <MosqueArt className="w-full h-auto -mb-1 pointer-events-none" />
        <div className="absolute inset-x-3 bottom-3 space-y-2">
          <div className="rounded-xl bg-white/90 backdrop-blur border border-teal-100 px-3 py-2 text-center shadow-sm">
            <p className="text-xs font-bold text-teal-900 flex items-center justify-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-teal-500" />
              نسخه {APP_VERSION.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d])}
            </p>
            <p className="text-[12px] text-slate-500 mt-0.5">توسعه توسط تیم نوجوان شکوفا</p>
          </div>
          <div className="flex gap-2">
            <InstallAppButton className="flex-1" />
            <button
              onClick={() => {
                onCloseMobile();
                void logout();
              }}
              className="tap flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-rose-200 bg-white/90 hover:bg-rose-50 text-rose-700 text-xs font-bold md:hidden"
            >
              <LogOut className="w-4 h-4" />
              خروج
            </button>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="no-print hidden md:block h-full shrink-0">{content}</div>
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={onCloseMobile} />
          <div className="relative flex-1 flex flex-col max-w-xs w-full bg-white z-10 shadow-2xl page-enter">{content}</div>
        </div>
      )}
    </>
  );
};
