/**
 * فعالیت‌های جانبی مربیان (فوق‌برنامه، مسابقه، برنامه مذهبی و ...)
 *  - مربی: ثبت و ویرایش فعالیت‌های خودش تا وقتی مدیر بررسی نکرده
 *  - مدیر واحد: تأیید یا رد فعالیت‌های مربیان واحد خودش
 *  - شاخه، معاونت و مدیر سامانه: مشاهده همه واحدها
 */
import React, { useMemo, useState } from 'react';
import { Plus, X, CheckCircle2, XCircle, Clock, Trash2, Edit2, Trophy, Building2 } from 'lucide-react';
import { useAppStore } from '../store';
import { PageIcon } from '../components/common/PageKit';
import { GroupGrid, DrillBack, ExpandableCard, DetailRow, EmptyBox, SearchBox, DrillGroup } from '../components/common/DrillDown';
import { SelectWithOther } from '../components/common/SelectWithOther';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import { todayJalaliText } from '../utils/dates';
import type { CoachActivity } from '../types';

const STATUS: Record<CoachActivity['status'], { label: string; cls: string; icon: React.ElementType }> = {
  pending: { label: 'در انتظار تأیید', cls: 'bg-amber-100 text-amber-800', icon: Clock },
  approved: { label: 'تأییدشده', cls: 'bg-emerald-100 text-emerald-800', icon: CheckCircle2 },
  rejected: { label: 'ردشده', cls: 'bg-rose-100 text-rose-800', icon: XCircle },
};

const field = 'w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white focus:border-teal-700 focus:outline-hidden';

export const CoachActivitiesView: React.FC = () => {
  const { currentUser, coachActivities, coaches, orgNodes, optionLists, saveCoachActivity, deleteCoachActivity, reviewCoachActivity } =
    useAppStore();
  const role = currentUser.role;
  const isCoach = role === 'coach';
  const isMgr = role === 'unit_manager';
  const isNetwork = ['branch_lead', 'social_deputy', 'system_admin'].includes(role);

  const [search, setSearch] = useState('');
  const [drill, setDrill] = useState<string | null>(null);
  const [editing, setEditing] = useState<Partial<CoachActivity> | null>(null);
  const [formError, setFormError] = useState('');
  const [reviewing, setReviewing] = useState<{ item: CoachActivity; status: 'approved' | 'rejected' } | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [toast, setToast] = useState('');

  // واحدهای مربی (برای انتخاب واحد فعالیت)
  const myUnits = useMemo(() => {
    const ids = new Set<string>([...(coaches.find((c) => c.id === currentUser.coachId)?.unitIds || []), ...(currentUser.unitId ? [currentUser.unitId] : [])]);
    return orgNodes.filter((n) => n.type === 'unit' && ids.has(n.id));
  }, [coaches, orgNodes, currentUser]);

  // دامنه دید هر نقش
  const scoped = coachActivities.filter((a) =>
    isCoach ? a.coachUserId === currentUser.id : isMgr ? a.unitId === currentUser.unitId : isNetwork
  );

  // مرحله اول: ناظران ← واحدها؛ مدیر واحد ← وضعیت؛ مربی ← مستقیم
  const groups: DrillGroup[] = isNetwork
    ? orgNodes
        .filter((n) => n.type === 'unit')
        .map((u) => ({ id: u.id, title: u.title, count: scoped.filter((a) => a.unitId === u.id).length, icon: Building2 }))
        .filter((g) => g.count > 0)
    : isMgr
    ? (['pending', 'approved', 'rejected'] as const).map((st) => ({
        id: st,
        title: STATUS[st].label,
        count: scoped.filter((a) => a.status === st).length,
        icon: STATUS[st].icon,
      }))
    : [];
  const showGroups = !isCoach && !drill && !search.trim();

  const list = scoped
    .filter((a) => {
      if (search.trim()) {
        const q = search.trim();
        return [a.title, a.coachName, a.category, a.description, a.unitName].some((x) => (x || '').includes(q));
      }
      if (drill && isNetwork) return a.unitId === drill;
      if (drill && isMgr) return a.status === drill;
      return true;
    })
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const openNew = () => {
    setFormError('');
    setEditing({
      title: '',
      category: optionLists.activityTypes[0]?.label || '',
      date: todayJalaliText(),
      unitId: myUnits[0]?.id || currentUser.unitId || '',
      description: '',
    });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = saveCoachActivity(editing as any);
    if (!res.success) return setFormError(res.message);
    setEditing(null);
    setToast(res.message);
    setTimeout(() => setToast(''), 3500);
  };

  const doReview = () => {
    if (!reviewing) return;
    if (reviewing.status === 'rejected' && !reviewNote.trim()) return;
    const res = reviewCoachActivity(reviewing.item.id, reviewing.status, reviewNote);
    setReviewing(null);
    setReviewNote('');
    setToast(res.message);
    setTimeout(() => setToast(''), 3500);
  };

  const pendingCount = scoped.filter((a) => a.status === 'pending').length;

  return (
    <div className="space-y-5" dir="rtl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
        <PageIcon />
        <div>
          <h1 className="text-lg font-bold text-slate-900">فعالیت‌های جانبی مربیان</h1>
          <p className="text-xs text-slate-500 mt-1">
            {isCoach
              ? 'کلاس فوق‌برنامه، مسابقه، برنامه مذهبی و هر فعالیت دیگری که انجام داده‌اید را ثبت کنید تا مدیر واحد تأیید کند.'
              : isMgr
              ? `فعالیت‌های ثبت‌شده مربیان واحد شما${pendingCount ? ` — ${pendingCount.toLocaleString('fa-IR')} مورد در انتظار تأیید` : ''}`
              : 'فعالیت‌های جانبی مربیان همه واحدها'}
          </p>
        </div>
        {isCoach && (
          <button
            onClick={openNew}
            className="flex items-center gap-1.5 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700"
          >
            <Plus className="w-4 h-4" />
            ثبت فعالیت جدید
          </button>
        )}
      </div>

      {toast && <p className="text-xs text-teal-900 bg-teal-50 border border-teal-200 rounded-lg p-3">{toast}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="جست‌وجو در عنوان، نام مربی، نوع یا شرح فعالیت..." />
      </div>

      {showGroups ? (
        <GroupGrid groups={groups} onSelect={setDrill} countLabel="فعالیت" emptyText="هنوز فعالیتی ثبت نشده است." />
      ) : (
        <div>
          {!isCoach && !search.trim() && (
            <DrillBack
              title={groups.find((g) => g.id === drill)?.title || ''}
              backLabel={isNetwork ? 'همه واحدها' : 'بازگشت'}
              onBack={() => setDrill(null)}
              count={list.length}
              countLabel="فعالیت"
            />
          )}
          {list.length === 0 ? (
            <EmptyBox text={isCoach ? 'هنوز فعالیتی ثبت نکرده‌اید. با دکمه «ثبت فعالیت جدید» شروع کنید.' : 'فعالیتی پیدا نشد.'} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
              {list.map((a) => {
                const st = STATUS[a.status];
                return (
                  <ExpandableCard
                    key={a.id}
                    defaultOpen={isMgr && a.status === 'pending'}
                    avatar={
                      <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-50 to-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                        <Trophy className="w-5 h-5" />
                      </span>
                    }
                    title={a.title}
                    subtitle={`${isCoach ? a.category : a.coachName} · ${a.date}`}
                    badge={<span className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${st.cls}`}>{st.label}</span>}
                  >
                    <DetailRow label="نوع فعالیت">{a.category}</DetailRow>
                    {!isCoach && <DetailRow label="مربی">{a.coachName}</DetailRow>}
                    <DetailRow label="واحد">{a.unitName}</DetailRow>
                    {a.location && <DetailRow label="مکان">{a.location}</DetailRow>}
                    {!!a.durationHours && <DetailRow label="مدت">{a.durationHours.toLocaleString('fa-IR')} ساعت</DetailRow>}
                    {!!a.participantsCount && <DetailRow label="شرکت‌کنندگان">{a.participantsCount.toLocaleString('fa-IR')} نفر</DetailRow>}
                    {a.description && <p className="leading-relaxed bg-slate-50 rounded-lg p-2.5 border border-slate-100">{a.description}</p>}
                    {a.reviewNote && (
                      <p className={`leading-relaxed rounded-lg p-2.5 border ${a.status === 'rejected' ? 'bg-rose-50 border-rose-200 text-rose-900' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`}>
                        نظر مدیر{a.reviewedByName ? ` (${a.reviewedByName})` : ''}: {a.reviewNote}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {isCoach && a.status === 'pending' && (
                        <>
                          <button
                            onClick={() => {
                              setFormError('');
                              setEditing({ ...a });
                            }}
                            className="tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-800 font-bold hover:bg-teal-100"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            ویرایش
                          </button>
                          <button
                            onClick={() => window.confirm('این فعالیت حذف شود؟') && deleteCoachActivity(a.id)}
                            className="tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-bold hover:bg-rose-100"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            حذف
                          </button>
                        </>
                      )}
                      {isMgr && a.status === 'pending' && (
                        <>
                          <button
                            onClick={() => {
                              setReviewNote('');
                              setReviewing({ item: a, status: 'approved' });
                            }}
                            className="tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            تأیید
                          </button>
                          <button
                            onClick={() => {
                              setReviewNote('');
                              setReviewing({ item: a, status: 'rejected' });
                            }}
                            className="tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-bold hover:bg-rose-100"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            رد
                          </button>
                        </>
                      )}
                    </div>
                  </ExpandableCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* فرم ثبت / ویرایش (مربی) */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form onSubmit={submit} className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">{editing.id ? 'ویرایش فعالیت' : 'ثبت فعالیت جانبی'}</h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500" aria-label="بستن">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">عنوان فعالیت *</span>
                <input
                  className={field}
                  value={editing.title || ''}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  placeholder="مثلاً کلاس تقویتی ریاضی پایه هشتم"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="block text-xs font-semibold text-slate-700 mb-1">نوع فعالیت</span>
                  <SelectWithOther value={editing.category || ''} onChange={(v) => setEditing({ ...editing, category: v })} options={optionLists.activityTypes} />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-slate-700 mb-1">تاریخ *</span>
                  <JalaliDateInput value={editing.date || ''} onChange={(v) => setEditing({ ...editing, date: v })} />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-slate-700 mb-1">واحد *</span>
                  <select className={field} value={editing.unitId || ''} onChange={(e) => setEditing({ ...editing, unitId: e.target.value })}>
                    {myUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-slate-700 mb-1">مکان</span>
                  <input className={field} value={editing.location || ''} onChange={(e) => setEditing({ ...editing, location: e.target.value })} />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-slate-700 mb-1">مدت (ساعت)</span>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    className={field}
                    value={editing.durationHours ?? ''}
                    onChange={(e) => setEditing({ ...editing, durationHours: e.target.value ? Number(e.target.value) : undefined })}
                  />
                </label>
                <label className="block">
                  <span className="block text-xs font-semibold text-slate-700 mb-1">تعداد شرکت‌کنندگان</span>
                  <input
                    type="number"
                    min={0}
                    className={field}
                    value={editing.participantsCount ?? ''}
                    onChange={(e) => setEditing({ ...editing, participantsCount: e.target.value ? Number(e.target.value) : undefined })}
                  />
                </label>
              </div>
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 mb-1">شرح فعالیت</span>
                <textarea
                  rows={4}
                  className={field}
                  value={editing.description || ''}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  placeholder="چه کاری انجام شد، با چه کسانی و چه نتیجه‌ای داشت"
                />
              </label>
              {myUnits.length === 0 && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                  واحدی برای حساب شما ثبت نشده است؛ از مدیر واحد بخواهید پرونده مربی شما را به واحد وصل کند.
                </p>
              )}
              {formError && <p className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg p-2.5">{formError}</p>}
            </div>
            <div className="flex gap-2 px-5 py-4 border-t border-slate-100 bg-slate-50">
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold">
                {editing.id ? 'ذخیره تغییرات' : 'ثبت و ارسال برای تأیید'}
              </button>
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold">
                انصراف
              </button>
            </div>
          </form>
        </div>
      )}

      {/* تأیید / رد (مدیر واحد) */}
      {reviewing && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              {reviewing.status === 'approved' ? 'تأیید' : 'رد'} فعالیت «{reviewing.item.title}»
            </h3>
            <textarea
              rows={3}
              className={field}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder={reviewing.status === 'rejected' ? 'دلیل رد (الزامی)' : 'توضیح یا تشکر (اختیاری)'}
            />
            <div className="flex gap-2">
              <button
                onClick={doReview}
                disabled={reviewing.status === 'rejected' && !reviewNote.trim()}
                className={`flex-1 py-2.5 rounded-xl text-white text-xs font-bold disabled:opacity-50 ${
                  reviewing.status === 'approved' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {reviewing.status === 'approved' ? 'تأیید فعالیت' : 'رد فعالیت'}
              </button>
              <button onClick={() => setReviewing(null)} className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold">
                انصراف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
