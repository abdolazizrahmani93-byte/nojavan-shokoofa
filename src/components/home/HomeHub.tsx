import React, { useMemo, useState } from 'react';
import { useAppStore } from '../../store';
import { getNavSections } from '../layout/navConfig';
import { useNavBadges } from '../layout/useNavBadges';
import { useScopedStudents } from '../../hooks/useScopedData';
import { pressFeedback } from '../../utils/press';
import { jalaliSortKey, todayJalaliText } from '../../utils/dates';
import { nonRejectedPaid } from '../../utils/fees';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronDown, CalendarDays, Users, School, UserCheck, Zap, LayoutDashboard, Settings2, Pin, BarChart3 } from 'lucide-react';
import { useDeskPrefs, checkerTone, requestProfileTab, DeskWidgetId } from '../../utils/deskPrefs';
import type { NavItem } from '../layout/navConfig';
import { todayJalali as todayParts, jalaliWeekday, JALALI_MONTHS, toFaDigits } from '../../utils/jalaliCalendar';

const WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
const KPI_STYLE = [
  { icon: Users, ring: 'from-teal-50 to-white', chip: 'bg-teal-100 text-teal-700' },
  { icon: School, ring: 'from-amber-50 to-white', chip: 'bg-amber-100 text-amber-700' },
  { icon: UserCheck, ring: 'from-emerald-50 to-white', chip: 'bg-emerald-100 text-emerald-700' },
];

interface ActionItem {
  key: string;
  text: string;
  count: number;
  tab: string;
}

interface Kpi {
  label: string;
  value: string;
}

const fa = (n: number) => n.toLocaleString('fa-IR');

const greeting = () => {
  const h = new Date().getHours();
  if (h < 11) return 'صبح بخیر';
  if (h < 16) return 'روز بخیر';
  return 'عصر بخیر';
};

/**
 * صفحه خانه هر نقش: «امروز چه کاری دارم؟»
 * ۱) کارهای نیازمند اقدام  ۲) چند عدد مهم  ۳) کاشی همه بخش‌ها (گروه‌بندی‌شده)
 */
export const HomeHub: React.FC<{ stats?: React.ReactNode }> = ({ stats }) => {
  const store = useAppStore();
  const { currentUser, setActiveTab, setIsUserAccountOpen, classes, sessions, attendance, assignments, studentFees, consents, reportCards, inspections, orgNodes, events, coaches } = store;
  const role = currentUser.role;
  const badges = useNavBadges();
  const scoped = useScopedStudents();
  const sections = getNavSections(role);
  const todayKey = jalaliSortKey(todayJalaliText());

  const { actions, kpis } = useMemo(() => {
    const actions: ActionItem[] = [];
    const kpis: Kpi[] = [];
    const scopedIds = new Set(scoped.map((s) => s.id));
    const attendanceRate = (ids: Set<string>) => {
      const recs = attendance.filter((a) => ids.has(a.studentId));
      if (!recs.length) return '—';
      const ok = recs.filter((a) => a.status === 'present' || a.status === 'late').length;
      return `${fa(Math.round((ok / recs.length) * 100))}٪`;
    };

    if (role === 'unit_manager') {
      const absent = scoped.filter((s) => s.totalAbsences - (s.excusedAbsences || 0) > 3).length;
      const pendingPays = studentFees
        .filter((f) => f.unitId === currentUser.unitId)
        .reduce((n, f) => n + f.payments.filter((p) => p.status === 'pending').length, 0);
      const unapproved = reportCards.filter((r) => r.unitId === currentUser.unitId && !r.unitManagerApproval).length;
      if (absent) actions.push({ key: 'abs', text: 'دانش‌آموز بیش از ۳ غیبت غیرموجه', count: absent, tab: 'early_warning' });
      if (pendingPays) actions.push({ key: 'pay', text: 'فیش واریزی منتظر تأیید', count: pendingPays, tab: 'student_fees' });
      if (unapproved) actions.push({ key: 'rc', text: 'کارنامه منتظر تأیید', count: unapproved, tab: 'report_cards' });
      const unitClasses = classes.filter((c) => c.unitId === currentUser.unitId);
      kpis.push(
        { label: 'دانش‌آموز', value: fa(scoped.length) },
        { label: 'کلاس', value: fa(unitClasses.length) },
        {
          label: 'مربی',
          value: fa(
            coaches.filter(
              (c) =>
                !!currentUser.unitId &&
                (c.unitIds.includes(currentUser.unitId) || unitClasses.some((cls) => cls.coachIds.includes(c.id)))
            ).length
          ),
        }
      );
    } else if (role === 'coach') {
      const myClassIds = new Set(classes.filter((c) => !!currentUser.coachId && c.coachIds.includes(currentUser.coachId)).map((c) => c.id));
      const missing = sessions.filter(
        (s) => myClassIds.has(s.classId) && s.status === 'scheduled' && jalaliSortKey(s.date) > 0 && jalaliSortKey(s.date) <= todayKey
      ).length;
      const toGrade = assignments
        .filter((a) => myClassIds.has(a.classId))
        .reduce((n, a) => n + a.submissions.filter((x) => x.status === 'submitted').length, 0);
      if (missing) actions.push({ key: 'att', text: 'جلسه بدون حضور و غیاب', count: missing, tab: 'class_attendance' });
      if (toGrade) actions.push({ key: 'grade', text: 'پاسخ تکلیف منتظر نمره', count: toGrade, tab: 'exams' });
      kpis.push(
        { label: 'کلاس من', value: fa(myClassIds.size) },
        { label: 'دانش‌آموز', value: fa(scoped.length) },
        { label: 'حضور دانش‌آموزان', value: attendanceRate(scopedIds) }
      );
    } else if (role === 'parent') {
      const pendingConsents = consents.filter((c) => scopedIds.has(c.studentId) && c.parentId === currentUser.parentId && c.status === 'pending').length;
      const unpaid = studentFees.filter(
        (f) => scopedIds.has(f.studentId) && !f.waived && f.amount - nonRejectedPaid(f) > 0
      ).length;
      if (pendingConsents) actions.push({ key: 'cons', text: 'رضایت‌نامه منتظر پاسخ شما', count: pendingConsents, tab: 'events' });
      if (unpaid) actions.push({ key: 'fee', text: 'شهریه پرداخت‌نشده', count: unpaid, tab: 'student_fees' });
      const kidUnits = new Set(scoped.map((s) => s.unitId));
      kpis.push(
        { label: scoped.length > 1 ? 'فرزندان' : 'فرزند', value: fa(scoped.length) },
        { label: 'حضور در کلاس', value: attendanceRate(scopedIds) },
        { label: 'اردوی پیش‌رو', value: fa(events.filter((e) => e.status === 'upcoming' && e.unitIds.some((u) => kidUnits.has(u))).length) }
      );
    } else if (role === 'student') {
      const me = scoped[0];
      const myClassIds = new Set(me?.enrolledClassIds || []);
      const todo = assignments.filter((a) => myClassIds.has(a.classId) && !a.submissions.some((x) => x.studentId === me?.id)).length;
      if (todo) actions.push({ key: 'asg', text: 'تکلیف ارسال‌نشده', count: todo, tab: 'exams' });
      kpis.push(
        { label: 'کلاس من', value: fa(myClassIds.size) },
        { label: 'حضور من', value: attendanceRate(scopedIds) },
        { label: 'تکلیف باز', value: fa(todo) }
      );
    } else {
      if (role !== 'system_admin') {
        const followUp = inspections.filter((i) => i.status === 'followup_required').length;
        const openActions = inspections.reduce((n, i) => n + i.correctiveActions.filter((c) => c.status !== 'resolved').length, 0);
        if (followUp) actions.push({ key: 'insp', text: 'بازدید نیازمند پیگیری', count: followUp, tab: 'inspections' });
        if (openActions) actions.push({ key: 'ca', text: 'اقدام اصلاحی باز', count: openActions, tab: 'inspections' });
      }
      kpis.push(
        { label: 'واحد فعال', value: fa(orgNodes.filter((n) => n.type === 'unit' && n.active).length) },
        { label: 'دانش‌آموز', value: fa(scoped.length) },
        { label: 'کلاس', value: fa(classes.length) }
      );
    }

    // همه نقش‌ها: اعلان و پیام خوانده‌نشده
    if (badges.notifications) actions.push({ key: 'notif', text: 'اعلان خوانده‌نشده', count: badges.notifications, tab: 'notifications' });
    const hasMessages = sections.some((s) => s.items.some((i) => i.id === 'messages'));
    if (hasMessages && badges.messages) actions.push({ key: 'msg', text: 'پیام خوانده‌نشده', count: badges.messages, tab: 'messages' });
    if (badges.surveys) actions.push({ key: 'srv', text: 'نظرسنجی منتظر پاسخ', count: badges.surveys, tab: 'surveys' });
    return { actions, kpis };
  }, [role, currentUser, scoped, classes, sessions, attendance, assignments, studentFees, consents, reportCards, inspections, orgNodes, events, coaches, badges, sections, todayKey]);

  const firstName = (currentUser.fullName || '').split(' ')[0];

  // ---------- میز کار شخصی ----------
  const allItems = useMemo(() => sections.flatMap((sec) => sec.items).filter((it) => it.id !== 'dashboard'), [sections]);
  const validPins = useMemo(() => allItems.map((it) => it.id), [allItems]);
  const defaultPins = useMemo(
    () => sections.map((sec) => sec.items.find((it) => it.id !== 'dashboard')?.id).filter(Boolean).slice(0, 6) as string[],
    [sections]
  );
  const [desk] = useDeskPrefs(defaultPins, validPins);
  const [statsOpen, setStatsOpen] = useState(false);
  const pinned = desk.pins.map((id) => allItems.find((it) => it.id === id)).filter(Boolean) as NavItem[];
  const openDeskSettings = () => {
    requestProfileTab('desk');
    setIsUserAccountOpen(true);
  };

  const renderTile = (item: NavItem, i: number) => {
    const Icon = item.icon;
    const badge = badges[item.id] || 0;
    return (
      <button
        key={item.id}
        onClick={() => setActiveTab(item.id)}
        onPointerDown={pressFeedback}
        className="tap-tile flex flex-col items-center justify-center gap-2 px-1.5 pt-3.5 pb-3 rounded-2xl bg-slate-50/70 hover:bg-teal-50 border border-transparent hover:border-teal-100"
      >
        <span className={`tap-icon relative w-12 h-12 rounded-2xl bg-gradient-to-br ${checkerTone(i)} text-white flex items-center justify-center`}>
          <Icon className="w-6 h-6" strokeWidth={2} />
          {badge > 0 && (
            <span className="absolute -top-1.5 -left-1.5 min-w-5 h-5 px-1 rounded-full bg-rose-600 text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white">
              {badge > 99 ? '۹۹+' : fa(badge)}
            </span>
          )}
        </span>
        <span className="text-xs font-medium text-slate-700 text-center leading-snug">{item.label}</span>
      </button>
    );
  };

  const SubTitle = ({ icon: I, children }: { icon: React.ElementType; children: React.ReactNode }) => (
    <h3 className="flex items-center gap-2 text-[13px] font-extrabold text-teal-900 mb-2.5">
      <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
        <I className="w-3.5 h-3.5" />
      </span>
      {children}
    </h3>
  );

  const renderWidget = (id: DeskWidgetId) => {
    if (id === 'actions')
      return actions.length > 0 ? (
        <section key={id} className="rounded-2xl border border-rose-200 bg-rose-50 p-4" aria-label="نیاز به اقدام">
          <div className="flex items-center gap-2 mb-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-600" />
            <h2 className="text-base font-bold text-rose-900">نیاز به اقدام</h2>
          </div>
          <div className="space-y-1.5">
            {actions.map((a) => (
              <button
                key={a.key}
                onClick={() => setActiveTab(a.tab)}
                onPointerDown={pressFeedback}
                className="tap w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/80 hover:bg-white text-right"
              >
                <span className="min-w-8 h-8 px-2 rounded-full bg-rose-600 text-white text-sm font-bold flex items-center justify-center">
                  {fa(a.count)}
                </span>
                <span className="flex-1 text-sm font-medium text-rose-950">{a.text}</span>
                <ChevronLeft className="w-4 h-4 text-rose-400" />
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section key={id} className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex items-center gap-3">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
          <p className="text-sm font-medium text-emerald-900">کار عقب‌افتاده‌ای ندارید.</p>
        </section>
      );
    if (id === 'kpis')
      return (
        <section key={id} className="grid grid-cols-3 gap-3" aria-label="خلاصه">
          {kpis.map((k, i) => {
            const st = KPI_STYLE[i % KPI_STYLE.length];
            const Icon = st.icon;
            return (
              <div
                key={k.label}
                className={`card-soft rounded-2xl bg-gradient-to-b ${st.ring} border px-3 py-3 md:px-4 md:py-4 flex flex-col md:flex-row items-center gap-2 md:gap-3 text-center md:text-right`}
              >
                <span className={`w-10 h-10 md:w-12 md:h-12 rounded-full ${st.chip} flex items-center justify-center shrink-0`}>
                  <Icon className="w-5 h-5 md:w-6 md:h-6" />
                </span>
                <div>
                  <div className="text-xs text-slate-500">{k.label}</div>
                  <div className="text-xl md:text-2xl font-extrabold text-teal-950 tabular-nums">{k.value}</div>
                </div>
              </div>
            );
          })}
        </section>
      );
    if (id === 'pins')
      return (
        <section key={id} aria-label="میانبرهای من">
          <SubTitle icon={Pin}>میانبرهای من</SubTitle>
          {pinned.length ? (
            <div className="tile-flow">
              {pinned.map((item, i) => (
                renderTile(item, i)
              ))}
            </div>
          ) : (
            <button
              onClick={openDeskSettings}
              className="w-full rounded-2xl border-2 border-dashed border-teal-200 py-5 text-xs font-semibold text-teal-700 hover:bg-teal-50"
            >
              هنوز میانبری روی میز نگذاشته‌اید — برای افزودن بزنید
            </button>
          )}
        </section>
      );
    if (id === 'stats' && stats)
      return (
        <section key={id} className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <button
            onClick={() => setStatsOpen((v) => !v)}
            aria-expanded={statsOpen}
            className="w-full flex items-center justify-between gap-3 px-4 py-3 text-right hover:bg-slate-50"
          >
            <span className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                <BarChart3 className="w-3.5 h-3.5" />
              </span>
              <span>
                <span className="block text-[13px] font-extrabold text-teal-900">آمار و جزئیات</span>
                <span className="block text-[11px] text-slate-500">نمودارها و جدول‌های کامل</span>
              </span>
            </span>
            <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform ${statsOpen ? 'rotate-180' : ''}`} />
          </button>
          {statsOpen && <div className="p-4 border-t border-slate-200 bg-slate-50 page-enter">{stats}</div>}
        </section>
      );
    return null;
  };

  const activeWidgets = desk.widgets.filter((w) => w.on && (w.id !== 'stats' || !!stats));

  return (
    <div className="space-y-5 page-enter">
      {/* سلام + تاریخ امروز */}
      {(() => {
        const t = todayParts();
        const wd = WEEKDAYS[jalaliWeekday(t.jy, t.jm, t.jd)] || '';
        return (
          <div className="page-hero px-5 py-4 md:px-6 md:py-5 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm text-teal-700 font-medium">{greeting()}</p>
              <h1 className="text-xl md:text-2xl font-extrabold text-teal-950 mt-0.5 truncate">
                {firstName ? `سلام، ${currentUser.fullName} عزیز` : 'خوش آمدید'}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                به سامانه نوجوان شکوفا خوش آمدید{currentUser.unitName ? ` · ${currentUser.unitName}` : ''}
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-3 shrink-0 rounded-2xl bg-white/80 border border-teal-100 px-4 py-2.5">
              <span className="w-10 h-10 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center">
                <CalendarDays className="w-5 h-5" />
              </span>
              <div className="text-right">
                <p className="text-sm font-extrabold text-teal-900">{wd} {toFaDigits(t.jd)} {JALALI_MONTHS[t.jm - 1]}</p>
                <p className="text-xs text-slate-500">{toFaDigits(t.jy)}</p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* میز کار من — بالای صفحه، قابل تنظیم برای هر نفر */}
      {desk.enabled ? (
        <div className="desk-frame">
          <div className="desk-inner">
            <div className="desk-head flex items-center justify-between gap-3 px-4 py-3.5 md:px-5">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-white/15 ring-1 ring-white/25 flex items-center justify-center shrink-0">
                  <LayoutDashboard className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base font-extrabold">میز کار من</h2>
                  <p className="text-[11px] text-emerald-100/90 truncate">چیدمان دلخواه شما؛ هر بخش را می‌توانید اضافه یا حذف کنید</p>
                </div>
              </div>
              <button
                onClick={openDeskSettings}
                className="tap shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 ring-1 ring-white/30 text-xs font-bold"
              >
                <Settings2 className="w-4 h-4" />
                <span className="hidden sm:inline">مدیریت میز کار</span>
                <span className="sm:hidden">تنظیم</span>
              </button>
            </div>
            <div className="desk-ornament" />
            <div className="p-4 md:p-5 space-y-4">
              {activeWidgets.length ? (
                activeWidgets.map((w) => renderWidget(w.id))
              ) : (
                <p className="text-xs text-slate-500 text-center py-4">همه بخش‌های میز کار را خاموش کرده‌اید.</p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <button
          onClick={openDeskSettings}
          className="tap w-full flex items-center justify-between gap-3 rounded-2xl border border-dashed border-teal-300 bg-white px-4 py-3 text-right"
        >
          <span className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <LayoutDashboard className="w-4 h-4 text-teal-700" />
            میز کار خاموش است
          </span>
          <span className="text-xs font-bold text-teal-800">روشن کردن</span>
        </button>
      )}

      <h2 className="flex items-center gap-2 text-base font-extrabold text-teal-950 pt-1">
        <Zap className="w-5 h-5 text-amber-500" />
        دسترسی سریع
      </h2>

      {/* همه بخش‌ها */}
      {sections.map((sec) => (
        <section key={sec.section} aria-label={sec.section} className="card-soft rounded-2xl bg-white border p-3.5">
          <h3 className="text-sm font-bold text-teal-900 mb-2.5 pr-1">{sec.section}</h3>
          <div className="tile-flow">
            {sec.items.map((item, i) => (
              renderTile(item, i)
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};
