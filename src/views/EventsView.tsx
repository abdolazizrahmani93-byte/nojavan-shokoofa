/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { JalaliDateInput } from '../components/common/JalaliDateInput';
import { todayJalaliText } from '../utils/dates';
import { useScopedStudents } from '../hooks/useScopedData';
import { SelectWithOther } from '../components/common/SelectWithOther';
import { GroupGrid, DrillBack, ExpandableCard, EmptyBox, DrillGroup } from '../components/common/DrillDown';
import React, { useState } from 'react';
import { PageIcon } from '../components/common/PageKit';
import { useAppStore } from '../store';
import { EventItem, EventType, ConsentSlip } from '../types';
import {
  Compass,
  Tent,
  Plus,
  Calendar,
  MapPin,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  FileCheck,
  DollarSign,
  X,
  AlertCircle,
  Bell,
  Send,
  HelpCircle,
  UserCheck,
  Building2,
  PhoneCall,
  Search,
} from 'lucide-react';

export const EventsView: React.FC = () => {
  const scopedStudents = useScopedStudents();
  const {
    events,
    consents,
    students,
    orgNodes,
    addEvent,
    respondToConsent,
    updateConsentStatus,
    sendConsentReminder,
    currentUser,
    optionLists,
  } = useAppStore();

  const [activeTabSub, setActiveTabSub] = useState<'events' | 'consents'>('events');
  const [consentStatusFilter, setConsentStatusFilter] = useState<'all' | 'approved' | 'rejected' | 'pending' | 'not_received'>('all');
  const [isAddEventModalOpen, setIsAddEventModalOpen] = useState(false);
  const [reminderToast, setReminderToast] = useState<string | null>(null);
  const [eventDrill, setEventDrill] = useState<string | null>(null);

  // Form states for New Event
  const [title, setTitle] = useState('');
  const [type, setType] = useState<EventType>('camp');
  const [date, setDate] = useState(`${todayJalaliText()} الی ${todayJalaliText()}`);
  const [location, setLocation] = useState('اردوگاه تفریحی و فرهنگی ساحلی');
  const [capacity, setCapacity] = useState<number>(45);
  const [requiresParentConsent, setRequiresParentConsent] = useState<boolean>(true);
  const [budgetExpense, setBudgetExpense] = useState<number>(18000000);
  const [budgetIncome, setBudgetIncome] = useState<number>(20000000);
  const [description, setDescription] = useState('');

  const typeLabels: Record<string, string> = {
    meeting: 'نشست و هم‌اندیشی',
    ...Object.fromEntries(optionLists.eventTypes.map((o) => [o.value, o.label])),
  };

  const isParent = currentUser.role === 'parent';
  const isStudent = currentUser.role === 'student';
  const isUnitManager = currentUser.role === 'unit_manager';
  const isAdmin = currentUser.role === 'system_admin';
  const isFamilyPortal = isParent || isStudent;
  const scopedStudentIds = new Set(scopedStudents.map((s) => s.id));
  const familyUnitIds = new Set(scopedStudents.map((s) => s.unitId));

  // Strict role check:
  // "اردوها و رضایت‌نامه‌ها: فقط برای مدیر واحد بمونه و برای مسئول شاخه و معاونت و مربیان حذف بشه"
  if (currentUser.role === 'branch_lead' || currentUser.role === 'social_deputy' || currentUser.role === 'coach') {
    return (
      <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center max-w-2xl mx-auto my-12 space-y-4 shadow-2xs">
        <div className="w-14 h-14 bg-teal-50 text-teal-800 rounded-2xl mx-auto flex items-center justify-center">
          <Compass className="w-7 h-7" />
        </div>
        <h2 className="text-base font-bold text-slate-800">تفویض امور اردوها و رضایت‌نامه‌ها به مدیران واحدها</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          بر اساس فرایند سامانه‌ای جدید، برنامه‌ریزی اردوهای منطقه‌ای و پیگیری برخط رضایت‌نامه‌های والدین صرفاً در کارتابل مدیران واحدهای تابعه و اولیای گرامی فعال است.
        </p>
        <p className="text-xs text-teal-800 font-semibold">
          مسئول شاخه و معاونت محترم در بخش «کارگاه‌های آموزشی» و «جلسات هماهنگی» برنامه‌ها و توانمندسازی شبکه را مدیریت می‌نمایند.
        </p>
      </div>
    );
  }

  // Filter events: unit manager sees events for their unit or shared
  const filteredEvents = events.filter((evt) => {
    if (isUnitManager && currentUser.unitId) {
      return evt.unitIds.includes(currentUser.unitId) || evt.organizer.includes(currentUser.unitName || '');
    }
    if (isFamilyPortal) {
      const hasOwnConsent = consents.some((c) => c.eventId === evt.id && scopedStudentIds.has(c.studentId));
      return evt.unitIds.some((id) => familyUnitIds.has(id)) || hasOwnConsent;
    }
    return isAdmin;
  });

  // Filter consents
  const filteredConsents = consents.filter((c) => {
    if (isParent) {
      if (!currentUser.parentId) return false;
      const linkedStudent = students.find((student) => student.id === c.studentId);
      return c.parentId === currentUser.parentId && linkedStudent?.parentId === currentUser.parentId;
    }
    if (isStudent) return !!currentUser.studentId && c.studentId === currentUser.studentId;
    if (isUnitManager) return !!currentUser.unitId && c.unitId === currentUser.unitId;
    return isAdmin;
  }).filter((c) => {
    if (consentStatusFilter === 'all') return true;
    return c.status === consentStatusFilter;
  });

  // Counts for the 4 distinct statuses
  const allRoleConsents = consents.filter((c) => {
    if (isUnitManager && currentUser.unitId) return c.unitId === currentUser.unitId;
    if (isParent && currentUser.parentId) {
      const linkedStudent = students.find((student) => student.id === c.studentId);
      return c.parentId === currentUser.parentId && linkedStudent?.parentId === currentUser.parentId;
    }
    if (isStudent && currentUser.studentId) return c.studentId === currentUser.studentId;
    return isAdmin;
  });

  const countApproved = allRoleConsents.filter((c) => c.status === 'approved').length;
  const countRejected = allRoleConsents.filter((c) => c.status === 'rejected').length;
  const countPending = allRoleConsents.filter((c) => c.status === 'pending').length;
  const countNotReceived = allRoleConsents.filter((c) => c.status === 'not_received').length;

  const visibleEvents = filteredEvents.filter((evt) => {
    if (!isFamilyPortal) return true;
    const isPast = evt.status === 'completed' || evt.status === 'cancelled';
    return activeTabSub === 'consents' ? isPast : !isPast;
  });

  // فهرست مرحله‌ای: ناظران ← واحدها؛ مدیر واحد ← پیش‌رو / پایان‌یافته؛ خانواده ← مستقیم
  const isPastEvent = (e: EventItem) => e.status === 'completed' || e.status === 'cancelled';
  const eventGroupMode: 'unit' | 'status' | 'none' = isFamilyPortal ? 'none' : isUnitManager ? 'status' : 'unit';
  const eventUnits = orgNodes.filter((n) => n.type === 'unit' && n.active);
  const eventGroups: DrillGroup[] =
    eventGroupMode === 'unit'
      ? eventUnits.map((u) => ({ id: u.id, title: u.title, count: visibleEvents.filter((e) => e.unitIds.includes(u.id)).length }))
      : eventGroupMode === 'status'
      ? [
          { id: 'upcoming', title: 'رویدادهای پیش‌رو', count: visibleEvents.filter((e) => !isPastEvent(e)).length, icon: Calendar },
          { id: 'past', title: 'برگزارشده و پایان‌یافته', count: visibleEvents.filter(isPastEvent).length, icon: CheckCircle2 },
        ]
      : [];
  const showEventGroups = eventGroupMode !== 'none' && !eventDrill;
  const drilledEvents = visibleEvents.filter((e) => {
    if (eventGroupMode === 'unit' && eventDrill) return e.unitIds.includes(eventDrill);
    if (eventGroupMode === 'status' && eventDrill) return eventDrill === 'past' ? isPastEvent(e) : !isPastEvent(e);
    return true;
  });

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const unitId = currentUser.unitId || orgNodes.find((n) => n.type === 'unit')?.id || '';
    const unitName = currentUser.unitName || 'واحد آموزشی';

    addEvent({
      title,
      type,
      organizer: `واحد ${unitName}`,
      unitIds: [unitId],
      date,
      location,
      capacity: Number(capacity),
      requiresParentConsent,
      budgetExpense: Number(budgetExpense),
      budgetIncome: Number(budgetIncome),
      description,
      status: 'upcoming',
    });

    setIsAddEventModalOpen(false);
    setTitle('');
    setDescription('');
  };

  const handleSendReminder = (consentId: string) => {
    const res = sendConsentReminder(consentId);
    setReminderToast(res.message);
    setTimeout(() => {
      setReminderToast(null);
    }, 3500);
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {reminderToast && (
        <div className="fixed bottom-6 left-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-2 text-xs border border-slate-700 animate-in fade-in slide-in-from-bottom-2">
          <Bell className="w-4 h-4 text-emerald-400" />
          <span>{reminderToast}</span>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold text-slate-900">{isFamilyPortal ? "اردوها و رویدادها" : "اردوها و مدیریت رضایت‌نامه‌ها"}</h1>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-teal-50 text-teal-800">
              {currentUser.unitName ? `واحد ${currentUser.unitName}` : 'پنل اختصاصی واحد'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {isFamilyPortal ? 'مشاهده اردوهای پیش‌رو و گذشته و وضعیت رضایت فرزند شما.' : 'برنامه‌ریزی اردوهای تربیتی، رصد وضعیت رضایت‌نامه‌ها و ارسال یادآوری.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(isUnitManager || isAdmin) && (
            <button
              onClick={() => setIsAddEventModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              تعریف اردوی جدید برای واحد
            </button>
          )}
        </div>
      </div>

      {/* منوی خانواده فقط دو پوشه دارد؛ مدیریت و رصد رضایت‌نامه مخصوص مدیر است. */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        <button onClick={() => setActiveTabSub('events')} className={`px-4 py-2 text-xs font-bold rounded-md ${activeTabSub === 'events' ? 'bg-white text-teal-900 shadow-2xs' : 'text-slate-600'}`}>
          {isFamilyPortal ? 'اردوهای پیش‌رو' : `فهرست رویدادها و اردوها (${filteredEvents.length})`}
        </button>
        {isFamilyPortal ? (
          <button onClick={() => setActiveTabSub('consents')} className={`px-4 py-2 text-xs font-bold rounded-md ${activeTabSub === 'consents' ? 'bg-white text-teal-900 shadow-2xs' : 'text-slate-600'}`}>اردوهای گذشته</button>
        ) : (
          <button onClick={() => setActiveTabSub('consents')} className={`px-4 py-2 text-xs font-bold rounded-md ${activeTabSub === 'consents' ? 'bg-white text-teal-900 shadow-2xs' : 'text-slate-600'}`}>رصد رضایت‌نامه‌ها ({allRoleConsents.length})</button>
        )}
      </div>

      {/* Events View */}
      {(activeTabSub === 'events' || (activeTabSub === 'consents' && isFamilyPortal)) && (
        showEventGroups ? (
          <GroupGrid groups={eventGroups} onSelect={setEventDrill} countLabel="رویداد" />
        ) : (
        <div>
          {eventGroupMode !== 'none' && (
            <DrillBack
              title={eventGroups.find((g) => g.id === eventDrill)?.title || ''}
              backLabel={eventGroupMode === 'unit' ? 'همه واحدها' : 'بازگشت'}
              onBack={() => setEventDrill(null)}
              count={drilledEvents.length}
              countLabel="رویداد"
            />
          )}
          {drilledEvents.length === 0 && <EmptyBox text="رویدادی برای نمایش نیست." />}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
          {drilledEvents.map((evt) => {
            const ownConsents = consents.filter((c) => c.eventId === evt.id && scopedStudentIds.has(c.studentId) && (isParent ? c.parentId === currentUser.parentId && students.some((st) => st.id === c.studentId && st.parentId === currentUser.parentId) : isStudent ? c.studentId === currentUser.studentId : false));
            const approvedConsentsCount = consents.filter((c) => c.eventId === evt.id && c.status === 'approved').length;

            return (
              <ExpandableCard
                key={evt.id}
                defaultOpen={isParent && ownConsents.some((c) => c.status === 'pending' || c.status === 'not_received')}
                avatar={
                  <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-50 to-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Tent className="w-5 h-5" />
                  </span>
                }
                title={evt.title}
                subtitle={`${typeLabels[evt.type] || evt.type} · ${evt.date}`}
                badge={
                  evt.status === 'completed' || evt.status === 'cancelled' ? (
                    <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-bold shrink-0">پایان‌یافته</span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-bold shrink-0">پیش‌رو</span>
                  )
                }
              >
                <div>

                  <div className="py-3 space-y-2 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{evt.date}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{evt.location}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>ظرفیت پذیرش: {evt.capacity} نفر</span>
                    </div>
                  </div>

                  {evt.description && (
                    <p className="text-xs text-slate-600 p-2.5 bg-slate-50 rounded-lg border border-slate-100 leading-relaxed mb-3">
                      {evt.description}
                    </p>
                  )}

                  {evt.requiresParentConsent && !isFamilyPortal && (
                    <div className="p-2.5 rounded-lg bg-teal-50/70 border border-teal-100 text-xs text-teal-900 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-medium">
                        <ShieldCheck className="w-4 h-4 text-teal-700" />
                        نیازمند رضایت ولی:
                      </span>
                      <span className="font-bold tabular-nums">
                        {approvedConsentsCount} نفر تأیید شده
                      </span>
                    </div>
                  )}
                </div>

                {isFamilyPortal ? (
                  <div className="pt-3 mt-3 border-t border-slate-100 text-xs space-y-2">
                    {!evt.requiresParentConsent ? <span className="font-bold text-emerald-700">نیازی به رضایت ولی ندارد</span> : ownConsents.length === 0 ? <span className="font-bold text-amber-700">رضایت‌نامه هنوز صادر نشده است</span> : ownConsents.map((ownConsent) => {
                      const childName = scopedStudents.find((st) => st.id === ownConsent.studentId)?.fullName || ownConsent.studentName;
                      return <div key={ownConsent.id} className="rounded-lg bg-slate-50 p-2">
                        <div><b className="text-slate-700">{childName}: </b><span className={ownConsent.status === 'approved' ? 'text-emerald-700 font-bold' : ownConsent.status === 'rejected' ? 'text-rose-700 font-bold' : 'text-amber-700 font-bold'}>{ownConsent.status === 'approved' ? 'رضایت ثبت شده' : ownConsent.status === 'rejected' ? 'عدم رضایت ثبت شده' : 'در انتظار پاسخ'}</span></div>
                        {isParent && ['pending', 'not_received'].includes(ownConsent.status) && <div className="flex gap-2 mt-2"><button onClick={() => respondToConsent(ownConsent.id, 'approved', 'موافقت با حضور فرزند ثبت گردید.')} className="px-3 py-1 rounded bg-emerald-700 text-white font-bold">اعلام رضایت</button><button onClick={() => respondToConsent(ownConsent.id, 'rejected', 'عدم امکان حضور')} className="px-3 py-1 rounded bg-rose-100 text-rose-800 font-bold">عدم رضایت</button></div>}
                      </div>;
                    })}
                  </div>
                ) : (
                  <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-mono tabular-nums">هزینه برآوردی: {(evt.budgetExpense ? evt.budgetExpense / 1000000 : 0).toFixed(1)} م.ت</span>
                    <button onClick={() => setActiveTabSub('consents')} className="text-teal-800 hover:text-teal-950 font-bold">مدیریت رضایت‌نامه‌ها</button>
                  </div>
                )}
              </ExpandableCard>
            );
          })}
        </div>
        </div>
        )
      )}

      {/* Consents View with 4 distinct statuses */}
      {activeTabSub === 'consents' && !isFamilyPortal && (
        <div className="space-y-5">
          {/* 4 Status KPI Overview Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {/* 1. رضایت داده شده */}
            <div
              onClick={() => setConsentStatusFilter(consentStatusFilter === 'approved' ? 'all' : 'approved')}
              className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                consentStatusFilter === 'approved'
                  ? 'bg-emerald-50 border-emerald-400 shadow-sm ring-2 ring-emerald-500/20'
                  : 'bg-white border-slate-200 hover:border-emerald-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-900">۱. رضایت داده شده</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-black text-emerald-800 mt-2 font-mono tabular-nums">
                {countApproved}
              </div>
              <p className="text-[11px] text-emerald-700 mt-1">تأیید رسمی توسط ولی</p>
            </div>

            {/* 2. عدم رضایت */}
            <div
              onClick={() => setConsentStatusFilter(consentStatusFilter === 'rejected' ? 'all' : 'rejected')}
              className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                consentStatusFilter === 'rejected'
                  ? 'bg-rose-50 border-rose-400 shadow-sm ring-2 ring-rose-500/20'
                  : 'bg-white border-slate-200 hover:border-rose-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-900">۲. عدم رضایت</span>
                <XCircle className="w-4 h-4 text-rose-600" />
              </div>
              <div className="text-2xl font-black text-rose-800 mt-2 font-mono tabular-nums">
                {countRejected}
              </div>
              <p className="text-[11px] text-rose-700 mt-1">عدم موافقت یا انصراف</p>
            </div>

            {/* 3. در انتظار پاسخ */}
            <div
              onClick={() => setConsentStatusFilter(consentStatusFilter === 'pending' ? 'all' : 'pending')}
              className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                consentStatusFilter === 'pending'
                  ? 'bg-amber-50 border-amber-400 shadow-sm ring-2 ring-amber-500/20'
                  : 'bg-white border-slate-200 hover:border-amber-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-900">۳. در انتظار پاسخ</span>
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-black text-amber-800 mt-2 font-mono tabular-nums">
                {countPending}
              </div>
              <p className="text-[11px] text-amber-700 mt-1">پیامک دریافت شده ولی بررسی نشده</p>
            </div>

            {/* 4. هنوز دریافت نکرده */}
            <div
              onClick={() => setConsentStatusFilter(consentStatusFilter === 'not_received' ? 'all' : 'not_received')}
              className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                consentStatusFilter === 'not_received'
                  ? 'bg-slate-100 border-slate-400 shadow-sm ring-2 ring-slate-500/20'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">۴. هنوز دریافت نکرده</span>
                <AlertCircle className="w-4 h-4 text-slate-500" />
              </div>
              <div className="text-2xl font-black text-slate-700 mt-2 font-mono tabular-nums">
                {countNotReceived}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">نیاز به تماس یا ارسال مجدد پیامک</p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
            <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
              <span className="text-slate-400 font-semibold pl-2">فیلتر وضعیت:</span>
              <button
                onClick={() => setConsentStatusFilter('all')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                  consentStatusFilter === 'all' ? 'bg-teal-800 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                همه ({allRoleConsents.length})
              </button>
              <button
                onClick={() => setConsentStatusFilter('approved')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                  consentStatusFilter === 'approved' ? 'bg-emerald-700 text-white' : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                رضایت داده شده ({countApproved})
              </button>
              <button
                onClick={() => setConsentStatusFilter('rejected')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                  consentStatusFilter === 'rejected' ? 'bg-rose-700 text-white' : 'bg-rose-50 text-rose-800 hover:bg-rose-100'
                }`}
              >
                عدم رضایت ({countRejected})
              </button>
              <button
                onClick={() => setConsentStatusFilter('pending')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                  consentStatusFilter === 'pending' ? 'bg-amber-600 text-white' : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                در انتظار پاسخ ({countPending})
              </button>
              <button
                onClick={() => setConsentStatusFilter('not_received')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                  consentStatusFilter === 'not_received' ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                هنوز دریافت نکرده ({countNotReceived})
              </button>
            </div>

            <span className="text-xs text-slate-400 font-mono">
              تعداد نمایش: {filteredConsents.length}
            </span>
          </div>

          {/* Consents Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
                  <tr>
                    <th className="py-3 px-4">عنوان رویداد / اردو</th>
                    <th className="py-3 px-3">نام متربی</th>
                    <th className="py-3 px-3">ولی قانونی و شماره تماس</th>
                    <th className="py-3 px-3">واحد تابعه</th>
                    <th className="py-3 px-3 text-center">وضعیت تفکیکی رضایت</th>
                    <th className="py-3 px-3 text-center">زمان پاسخ / ارسال</th>
                    <th className="py-3 px-4 text-left">عملیات و یادآوری</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredConsents.map((consent) => {
                    const statusConfig = {
                      approved: {
                        label: '۱. رضایت داده شده',
                        bg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
                        icon: CheckCircle2,
                      },
                      rejected: {
                        label: '۲. عدم رضایت',
                        bg: 'bg-rose-100 text-rose-800 border-rose-300',
                        icon: XCircle,
                      },
                      pending: {
                        label: '۳. در انتظار پاسخ',
                        bg: 'bg-amber-100 text-amber-800 border-amber-300',
                        icon: Clock,
                      },
                      not_received: {
                        label: '۴. هنوز دریافت نکرده',
                        bg: 'bg-slate-100 text-slate-700 border-slate-300',
                        icon: AlertCircle,
                      },
                    }[consent.status] || {
                      label: 'نامشخص',
                      bg: 'bg-slate-100 text-slate-700 border-slate-200',
                      icon: HelpCircle,
                    };

                    const StatusIcon = statusConfig.icon;

                    return (
                      <tr key={consent.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4 font-bold text-slate-900">
                          {consent.eventTitle}
                        </td>
                        <td className="py-3.5 px-3 font-semibold text-slate-800">
                          {consent.studentName}
                        </td>
                        <td className="py-3.5 px-3 text-slate-600">
                          <div>{consent.parentName}</div>
                          {consent.parentPhone && (
                            <span className="font-mono text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <PhoneCall className="w-3 h-3" />
                              {consent.parentPhone}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-slate-600">
                          {consent.unitName || 'واحد کنخ'}
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-bold text-[11px] border ${statusConfig.bg}`}
                          >
                            <StatusIcon className="w-3.5 h-3.5" />
                            {statusConfig.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-center font-mono tabular-nums text-slate-500 text-[11px]">
                          {consent.respondedAt || consent.sentAt || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-left">
                          {/* Parent Action */}
                          {isParent && (
                            <div className="flex items-center justify-end gap-2">
                              {consent.status !== 'approved' && (
                                <button
                                  onClick={() => respondToConsent(consent.id, 'approved', 'موافقت با حضور فرزند ثبت گردید.')}
                                  className="px-3 py-1 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-md text-[11px] transition-colors"
                                >
                                  اعلام رضایت
                                </button>
                              )}
                              {consent.status !== 'rejected' && (
                                <button
                                  onClick={() => respondToConsent(consent.id, 'rejected', 'عدم امکان حضور')}
                                  className="px-2.5 py-1 bg-rose-100 hover:bg-rose-200 text-rose-800 font-semibold rounded-md text-[11px] transition-colors"
                                >
                                  عدم رضایت
                                </button>
                              )}
                            </div>
                          )}

                          {/* Unit Manager Actions */}
                          {(isUnitManager || isAdmin) && (
                            <div className="flex items-center justify-end gap-2">
                              {/* Quick status dropdown */}
                              <select
                                value={consent.status}
                                onChange={(e) =>
                                  updateConsentStatus(
                                    consent.id,
                                    e.target.value as 'approved' | 'rejected' | 'pending' | 'not_received'
                                  )
                                }
                                className="text-[11px] py-1 px-2 rounded border border-slate-200 bg-white font-medium"
                              >
                                <option value="approved">۱. رضایت داده شده</option>
                                <option value="rejected">۲. عدم رضایت</option>
                                <option value="pending">۳. در انتظار پاسخ</option>
                                <option value="not_received">۴. هنوز دریافت نکرده</option>
                              </select>

                              {/* Send reminder SMS if pending or not received */}
                              {(consent.status === 'not_received' || consent.status === 'pending') && (
                                <button
                                  onClick={() => handleSendReminder(consent.id)}
                                  title="ارسال پیامک یادآوری مجدد به ولی دانش‌آموز"
                                  className="flex items-center gap-1 px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded text-[11px] font-semibold transition-colors shrink-0"
                                >
                                  <Send className="w-3 h-3" />
                                  ارسال پیامک یادآوری
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filteredConsents.length === 0 && (
              <div className="p-8 text-center text-slate-400 text-xs">
                هیچ موردی مطابق فیلتر انتخاب شده یافت نشد.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Event Modal */}
      {isAddEventModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">تعریف اردو یا رویداد تربیتی جدید برای واحد</h3>
              <button onClick={() => setIsAddEventModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateEvent} className="p-6 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">عنوان رویداد / اردو *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: اردوی سه‌روزه ساحلی و تفریحی"
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">نوع برنامه</label>
                  <SelectWithOther
                    value={type as string}
                    onChange={(v) => setType(v as EventType)}
                    options={optionLists.eventTypes}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ظرفیت پذیرش (نفر)</label>
                  <input
                    type="number"
                    value={capacity}
                    onChange={(e) => setCapacity(Number(e.target.value))}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">بازه زمانی تاریخ</label>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="block text-[10px] text-slate-500 mb-1">از تاریخ</span>
                      <JalaliDateInput
                        value={date.split(' الی ')[0]}
                        onChange={(v) => setDate(`${v} الی ${date.split(' الی ')[1] || v}`)}
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500 mb-1">تا تاریخ</span>
                      <JalaliDateInput
                        value={date.split(' الی ')[1] || date.split(' الی ')[0]}
                        onChange={(v) => setDate(`${date.split(' الی ')[0]} الی ${v}`)}
                      />
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">محل برگزاری</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">توضیحات و اهداف تربیتی برنامه</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="شرح اهداف، ملزومات سفر و نکات ضروری برای اولیا..."
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 leading-relaxed"
                />
              </div>

              <div className="flex items-center gap-2 p-3 bg-teal-50 rounded-xl border border-teal-200">
                <input
                  type="checkbox"
                  id="reqConsent"
                  checked={requiresParentConsent}
                  onChange={(e) => setRequiresParentConsent(e.target.checked)}
                  className="rounded text-teal-800 focus:ring-teal-700"
                />
                <label htmlFor="reqConsent" className="text-xs text-teal-900 font-medium">
                  نیاز به رضایت‌نامه رسمی الکترونیکی اولیا دارد (با ثبت ۴ وضعیت پیگیری)
                </label>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddEventModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-700 rounded-lg shadow-xs"
                >
                  ثبت اردوی جدید
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
