/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { PageIcon } from '../components/common/PageKit';
import { useAppStore, type NotificationReceipt } from '../store';
import { NotificationItem, UserRole } from '../types';
import { isNotificationReadBy, resolveNotificationLink, useVisibleNotifications } from '../utils/notificationAccess';
import { AlertTriangle, CheckCircle2, Info, Send, X, Eye, Inbox, Users, ChevronLeft } from 'lucide-react';

const ROLE_LABELS: Record<string, string> = {
  unit_manager: 'مدیران واحد',
  coach: 'مربیان',
  student: 'دانش‌آموزان',
  parent: 'اولیا',
  branch_lead: 'شاخه دانش‌آموزی',
  social_deputy: 'معاونت اجتماعی',
  system_admin: 'مدیر سامانه',
};

const ROLE_SINGLE: Record<string, string> = {
  unit_manager: 'مدیر واحد',
  coach: 'مربی',
  student: 'دانش‌آموز',
  parent: 'ولی',
  branch_lead: 'شاخه',
  social_deputy: 'معاونت',
  system_admin: 'مدیر سامانه',
};

const formatDate = (n: { createdAt?: string; date?: string }) => {
  if (n.createdAt) {
    try {
      return new Date(n.createdAt).toLocaleString('fa-IR', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    } catch {
      /* ignore */
    }
  }
  return n.date || '';
};

const TypeIcon: React.FC<{ n: NotificationItem; small?: boolean }> = ({ n, small }) => {
  const cls = small ? 'w-4 h-4' : 'w-5 h-5';
  if (n.type === 'absence_alert')
    return (
      <div className="p-2 rounded-lg bg-rose-100 text-rose-700 shrink-0">
        <AlertTriangle className={cls} />
      </div>
    );
  if (n.type === 'consent_request')
    return (
      <div className="p-2 rounded-lg bg-teal-100 text-teal-800 shrink-0">
        <CheckCircle2 className={cls} />
      </div>
    );
  return (
    <div className="p-2 rounded-lg bg-sky-100 text-sky-700 shrink-0">
      <Info className={cls} />
    </div>
  );
};

export const NotificationsView: React.FC = () => {
  const {
    currentUser,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    sendBroadcastNotification,
    sentNotifications,
    getNotificationReceipts,
    allowedNotificationRoles,
    setActiveTab,
    activeSubView,
    setActiveSubView,
    orgNodes,
    classes,
  } = useAppStore();

  const visible = useVisibleNotifications();
  const allowedRoles = allowedNotificationRoles(currentUser.role);
  const canSend = allowedRoles.length > 0;
  const isNetwork = ['system_admin', 'social_deputy', 'branch_lead'].includes(currentUser.role);

  const [tab, setTab] = useState<'inbox' | 'sent'>('inbox');
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = visible.find((n) => n.id === openId) || null;

  // ارسال
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [unitId, setUnitId] = useState('');
  const [classIds, setClassIds] = useState<string[]>([]);
  const [priority, setPriority] = useState<'urgent' | 'normal' | 'info'>('normal');
  const [sending, setSending] = useState(false);
  const [composeMsg, setComposeMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // رسید خواندن
  const [receiptsFor, setReceiptsFor] = useState<{ id: string; title: string } | null>(null);
  const [receipts, setReceipts] = useState<NotificationReceipt[] | null>(null);

  // باز کردن اعلان از زنگ سربرگ
  useEffect(() => {
    if (activeSubView?.type === 'notification' && activeSubView.id) {
      setTab('inbox');
      setOpenId(activeSubView.id);
      setActiveSubView(null);
    }
  }, [activeSubView, setActiveSubView]);

  // خواندن = باز کردن اعلان
  useEffect(() => {
    if (opened && !isNotificationReadBy(opened, currentUser.id)) markNotificationAsRead(opened.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId]);

  useEffect(() => {
    if (!receiptsFor) return;
    let cancelled = false;
    setReceipts(null);
    getNotificationReceipts(receiptsFor.id).then((r) => !cancelled && setReceipts(r));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receiptsFor]);

  const units = orgNodes.filter((n) => n.type === 'unit' && n.active);
  const selectableClasses = useMemo(() => {
    if (currentUser.role === 'coach') return classes.filter((c) => !!currentUser.coachId && c.coachIds.includes(currentUser.coachId));
    if (currentUser.role === 'unit_manager') return classes.filter((c) => c.unitId === currentUser.unitId);
    return [];
  }, [classes, currentUser]);

  const unreadCount = visible.filter((n) => !isNotificationReadBy(n, currentUser.id)).length;

  const openCompose = () => {
    setTitle('');
    setMessage('');
    setRoles([...allowedRoles]);
    setUnitId('');
    setClassIds([]);
    setPriority('normal');
    setComposeMsg(null);
    setIsComposeOpen(true);
  };

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roles.length) {
      setComposeMsg({ ok: false, text: 'حداقل یک گروه مخاطب انتخاب کنید.' });
      return;
    }
    setSending(true);
    const res = await sendBroadcastNotification({
      title,
      message,
      roles,
      unitId: isNetwork ? unitId || undefined : undefined,
      classIds: classIds.length ? classIds : undefined,
      priority,
    });
    setSending(false);
    setComposeMsg({ ok: res.success, text: res.message });
    if (res.success) {
      setTimeout(() => {
        setIsComposeOpen(false);
        setTab('sent');
      }, 1200);
    }
  };

  const audienceHint = (() => {
    if (currentUser.role === 'coach') return 'اعلان فقط به دانش‌آموزان و اولیای کلاس‌های انتخاب‌شده شما می‌رسد.';
    if (currentUser.role === 'unit_manager') return `اعلان فقط به اعضای ${currentUser.unitName ? `واحد ${currentUser.unitName}` : 'واحد شما'} می‌رسد.`;
    return 'بدون انتخاب واحد، اعلان به کل شبکه ارسال می‌شود.';
  })();

  return (
    <div className="space-y-5">
      {/* سربرگ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <h1 className="text-lg font-bold text-slate-900">اعلان‌ها</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {unreadCount > 0 ? `${unreadCount.toLocaleString('fa-IR')} اعلان خوانده‌نشده` : 'همه اعلان‌ها خوانده شده‌اند'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canSend && (
            <button
              onClick={openCompose}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-colors"
            >
              <Send className="w-4 h-4" />
              ارسال اعلان
            </button>
          )}
          {unreadCount > 0 && (
            <button
              onClick={markAllNotificationsAsRead}
              className="px-3.5 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-medium hover:bg-slate-50 transition-colors"
            >
              علامت‌گذاری همه به‌عنوان خوانده‌شده
            </button>
          )}
        </div>
      </div>

      {/* زبانه‌ها */}
      {(canSend || sentNotifications.length > 0) && (
        <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
          <button
            onClick={() => setTab('inbox')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold ${tab === 'inbox' ? 'bg-white text-teal-900 shadow-sm' : 'text-slate-600'}`}
          >
            <Inbox className="w-4 h-4" /> دریافتی
          </button>
          <button
            onClick={() => setTab('sent')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold ${tab === 'sent' ? 'bg-white text-teal-900 shadow-sm' : 'text-slate-600'}`}
          >
            <Send className="w-4 h-4" /> ارسال‌شده
          </button>
        </div>
      )}

      {tab === 'inbox' ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
          {visible.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs">اعلانی وجود ندارد.</div>
          ) : (
            visible.map((n) => {
              const unread = !isNotificationReadBy(n, currentUser.id);
              return (
                <button
                  key={n.id}
                  onClick={() => setOpenId(n.id)}
                  className={`w-full text-right p-4 flex items-center gap-3 transition-colors ${unread ? 'bg-teal-50/40 hover:bg-teal-50' : 'hover:bg-slate-50'}`}
                >
                  <TypeIcon n={n} small />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className={`text-xs truncate ${unread ? 'font-bold text-slate-900' : 'font-medium text-slate-700'}`}>{n.title}</h3>
                      {n.priority === 'urgent' && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 shrink-0">فوری</span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400 mt-1 block">{formatDate(n)}</span>
                  </div>
                  {unread && <span className="w-2.5 h-2.5 rounded-full bg-rose-600 shrink-0" aria-label="خوانده‌نشده" />}
                  <ChevronLeft className="w-4 h-4 text-slate-300 shrink-0" />
                </button>
              );
            })
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
          {sentNotifications.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs">هنوز اعلانی نفرستاده‌اید.</div>
          ) : (
            sentNotifications.map((s) => (
              <button
                key={s.id}
                onClick={() => setReceiptsFor({ id: s.id, title: s.title })}
                className="w-full text-right p-4 flex items-center gap-3 hover:bg-slate-50"
              >
                <div className="p-2 rounded-lg bg-slate-100 text-slate-600 shrink-0">
                  <Users className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-xs font-bold text-slate-900 truncate">{s.title}</h3>
                  <span className="text-[11px] text-slate-400 mt-1 block">{formatDate(s)}</span>
                </div>
                <div className="text-left shrink-0">
                  <span className="text-xs font-bold text-teal-800">
                    {s.read.toLocaleString('fa-IR')} از {s.total.toLocaleString('fa-IR')}
                  </span>
                  <span className="block text-[10px] text-slate-500">خوانده‌اند</span>
                </div>
                <Eye className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))
          )}
        </div>
      )}

      {/* متن کامل اعلان */}
      {opened && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50" onClick={() => setOpenId(null)}>
          <div
            className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-start gap-3">
              <TypeIcon n={opened} />
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-slate-900">{opened.title}</h3>
                <span className="text-[11px] text-slate-400">{formatDate(opened)}</span>
              </div>
              <button onClick={() => setOpenId(null)} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md" aria-label="بستن">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto">
              <p className="text-sm text-slate-700 leading-7 whitespace-pre-wrap">{opened.message}</p>
            </div>
            {resolveNotificationLink(opened, currentUser.role) && (
              <div className="p-4 border-t border-slate-200">
                <button
                  onClick={() => {
                    const tabId = resolveNotificationLink(opened, currentUser.role)!;
                    setOpenId(null);
                    setActiveTab(tabId);
                  }}
                  className="w-full py-2.5 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700"
                >
                  رفتن به بخش مربوط
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* رسید خواندن */}
      {receiptsFor && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50" onClick={() => setReceiptsFor(null)}>
          <div
            className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 truncate">{receiptsFor.title}</h3>
                <span className="text-[11px] text-slate-500">چه کسانی اعلان را دیده‌اند</span>
              </div>
              <button onClick={() => setReceiptsFor(null)} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md" aria-label="بستن">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-100">
              {receipts === null ? (
                <div className="p-8 text-center text-xs text-slate-400">در حال دریافت...</div>
              ) : receipts.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">گیرنده‌ای پیدا نشد.</div>
              ) : (
                receipts.map((r) => (
                  <div key={r.userId} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">{r.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {ROLE_SINGLE[r.role] || r.role}
                        {r.unitName ? ` · ${r.unitName}` : ''}
                      </p>
                    </div>
                    {r.readAt ? (
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md shrink-0">دیده شد</span>
                    ) : (
                      <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-md shrink-0">هنوز ندیده</span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ارسال اعلان */}
      {isComposeOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
          <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">ارسال اعلان</h3>
              <button onClick={() => setIsComposeOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md" aria-label="بستن">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSend} className="p-5 space-y-4 overflow-y-auto">
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-2">مخاطبان (یک یا چند گروه)</span>
                <div className="flex flex-wrap gap-2">
                  {allowedRoles.map((r) => (
                    <label
                      key={r}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs cursor-pointer ${
                        roles.includes(r) ? 'border-teal-600 bg-teal-50 text-teal-900 font-bold' : 'border-slate-300 text-slate-600'
                      }`}
                    >
                      <input type="checkbox" className="accent-teal-700" checked={roles.includes(r)} onChange={() => setRoles((p) => toggle(p, r))} />
                      {ROLE_LABELS[r]}
                    </label>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 mt-2">{audienceHint}</p>
              </div>

              {isNetwork && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">واحد</label>
                  <select value={unitId} onChange={(e) => setUnitId(e.target.value)} className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white">
                    <option value="">همه واحدها (کل شبکه)</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {selectableClasses.length > 0 && (
                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-2">
                    کلاس‌ها {currentUser.role === 'unit_manager' && <span className="font-normal text-slate-500">(اختیاری؛ بدون انتخاب = کل واحد)</span>}
                    {currentUser.role === 'coach' && <span className="font-normal text-slate-500">(بدون انتخاب = همه کلاس‌های شما)</span>}
                  </span>
                  <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                    {selectableClasses.map((c) => (
                      <label
                        key={c.id}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] cursor-pointer ${
                          classIds.includes(c.id) ? 'border-teal-600 bg-teal-50 text-teal-900 font-bold' : 'border-slate-300 text-slate-600'
                        }`}
                      >
                        <input type="checkbox" className="accent-teal-700" checked={classIds.includes(c.id)} onChange={() => setClassIds((p) => toggle(p, c.id))} />
                        {c.title}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">عنوان *</label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
                <p className="text-[11px] text-slate-500 mt-1">در فهرست اعلان‌ها فقط عنوان نمایش داده می‌شود.</p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">متن *</label>
                <textarea
                  rows={4}
                  required
                  maxLength={5000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">اولویت</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as 'urgent' | 'normal' | 'info')}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="normal">عادی</option>
                  <option value="urgent">فوری</option>
                  <option value="info">اطلاع‌رسانی</option>
                </select>
              </div>

              {composeMsg && (
                <div
                  className={`p-3 rounded-lg text-xs ${composeMsg.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}`}
                >
                  {composeMsg.text}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setIsComposeOpen(false)} className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg">
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700 disabled:opacity-60"
                >
                  {sending ? 'در حال ارسال...' : 'ارسال'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
