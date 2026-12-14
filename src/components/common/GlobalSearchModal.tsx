/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useAppStore } from '../../store';
import { Search, X, GraduationCap, BookOpen, Users, Building2, Compass, ArrowLeft } from 'lucide-react';

export const GlobalSearchModal: React.FC = () => {
  const { isSearchOpen, setIsSearchOpen, currentUser, students, classes, coaches, orgNodes, events, setActiveTab } = useAppStore();
  const [term, setTerm] = useState('');

  // Keyboard shortcut listener (Ctrl+K / Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
      } else if (e.key === 'Escape' && isSearchOpen) {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchOpen, setIsSearchOpen]);

  if (!isSearchOpen) return null;

  const normalized = term.trim().toLowerCase();

  const filteredStudents = normalized
    ? students.filter(
        (s) =>
          s.fullName.toLowerCase().includes(normalized) ||
          s.studentCode.toLowerCase().includes(normalized) ||
          s.nationalId.includes(normalized)
      )
    : [];

  const filteredClasses = normalized
    ? classes.filter(
        (c) =>
          c.title.toLowerCase().includes(normalized) ||
          c.code.toLowerCase().includes(normalized) ||
          c.unitName.toLowerCase().includes(normalized)
      )
    : [];

  const filteredCoaches = normalized
    ? coaches.filter(
        (c) =>
          c.fullName.toLowerCase().includes(normalized) ||
          c.specialty.toLowerCase().includes(normalized)
      )
    : [];

  const canAccessOrgStructure = ['social_deputy', 'branch_lead'].includes(currentUser.role);
  const filteredUnits = (normalized && canAccessOrgStructure)
    ? orgNodes.filter((u) => u.title.toLowerCase().includes(normalized) || (u.city && u.city.toLowerCase().includes(normalized)))
    : [];

  const filteredEvents = normalized
    ? events.filter((e) => e.title.toLowerCase().includes(normalized) || e.location.toLowerCase().includes(normalized))
    : [];

  const hasResults =
    filteredStudents.length > 0 ||
    filteredClasses.length > 0 ||
    filteredCoaches.length > 0 ||
    filteredUnits.length > 0 ||
    filteredEvents.length > 0;

  const handleNavigate = (tab: string, subView?: any) => {
    setActiveTab(tab, subView);
    setIsSearchOpen(false);
    setTerm('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[80vh]">
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 bg-slate-50">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="جست‌وجوی سریع دانش‌آموز، کلاس، مربی، واحد یا رویداد..."
            className="flex-1 bg-transparent text-sm text-slate-900 focus:outline-none placeholder:text-slate-400 text-right"
          />
          <button
            onClick={() => setIsSearchOpen(false)}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Results Area */}
        <div className="p-4 overflow-y-auto space-y-4 text-right">
          {!term && (
            <div className="py-8 text-center text-slate-400 text-xs">
              عبارتی را برای جست‌وجو در پایگاه داده شبکه تایپ کنید (مثلاً: «رباتیک»، «امیرعلی»، «بهاران» یا «تقوی»)
            </div>
          )}

          {term && !hasResults && (
            <div className="py-8 text-center text-slate-500 text-xs">
              موردی با عنوان «{term}» یافت نشد.
            </div>
          )}

          {/* Students results */}
          {filteredStudents.length > 0 && (
            <div>
              <span className="text-[11px] font-bold text-slate-400 block mb-1.5 px-2">دانش‌آموزان</span>
              <div className="space-y-1">
                {filteredStudents.map((std) => (
                  <div
                    key={std.id}
                    onClick={() => handleNavigate('students', { type: 'view_profile', id: std.id })}
                    className="flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-100 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <GraduationCap className="w-4 h-4 text-teal-700 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">{std.fullName}</p>
                        <p className="text-[11px] text-slate-500">کد: {std.studentCode} · واحد: {std.unitName}</p>
                      </div>
                    </div>
                    <ArrowLeft className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Classes results */}
          {filteredClasses.length > 0 && (
            <div>
              <span className="text-[11px] font-bold text-slate-400 block mb-1.5 px-2">کلاس‌ها</span>
              <div className="space-y-1">
                {filteredClasses.map((cls) => (
                  <div
                    key={cls.id}
                    onClick={() => handleNavigate('classes')}
                    className="flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-100 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <BookOpen className="w-4 h-4 text-emerald-700 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">{cls.title} ({cls.code})</p>
                        <p className="text-[11px] text-slate-500">مربی: {cls.coachNames.join('، ')} · {cls.unitName}</p>
                      </div>
                    </div>
                    <ArrowLeft className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Coaches results */}
          {filteredCoaches.length > 0 && (
            <div>
              <span className="text-[11px] font-bold text-slate-400 block mb-1.5 px-2">مربیان و اساتید</span>
              <div className="space-y-1">
                {filteredCoaches.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => handleNavigate('coaches')}
                    className="flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-100 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Users className="w-4 h-4 text-blue-700 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">{c.fullName}</p>
                        <p className="text-[11px] text-slate-500">تخصص: {c.specialty} · امتیاز: {c.rating} از ۵</p>
                      </div>
                    </div>
                    <ArrowLeft className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Units results */}
          {filteredUnits.length > 0 && (
            <div>
              <span className="text-[11px] font-bold text-slate-400 block mb-1.5 px-2">واحدها و بخش‌های سازمانی</span>
              <div className="space-y-1">
                {filteredUnits.map((u) => (
                  <div
                    key={u.id}
                    onClick={() => handleNavigate('org_structure')}
                    className="flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-100 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Building2 className="w-4 h-4 text-amber-700 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">{u.title}</p>
                        <p className="text-[11px] text-slate-500">مسئول: {u.managerName || 'نامشخص'} · {u.city || u.province}</p>
                      </div>
                    </div>
                    <ArrowLeft className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Events results */}
          {filteredEvents.length > 0 && (
            <div>
              <span className="text-[11px] font-bold text-slate-400 block mb-1.5 px-2">رویدادها و اردوها</span>
              <div className="space-y-1">
                {filteredEvents.map((e) => (
                  <div
                    key={e.id}
                    onClick={() => handleNavigate('events')}
                    className="flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-100 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Compass className="w-4 h-4 text-purple-700 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">{e.title}</p>
                        <p className="text-[11px] text-slate-500">تاریخ: {e.date} · مکان: {e.location}</p>
                      </div>
                    </div>
                    <ArrowLeft className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Search Footer */}
        <div className="p-3 bg-slate-50 border-t border-slate-200 text-slate-400 text-[11px] flex items-center justify-between">
          <span>برای انتخاب روی هر مورد کلیک کنید یا دکمه Esc را برای خروج بزنید.</span>
        </div>
      </div>
    </div>
  );
};
