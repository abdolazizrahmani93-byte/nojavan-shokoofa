/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PageIcon } from '../components/common/PageKit';
import { useAppStore } from '../store';
import { useScopedStudents } from '../hooks/useScopedData';
import { DirectMessage, User } from '../types';
import { MessageSquare, Plus, Send, X } from 'lucide-react';

const ROLE_LABEL: Record<string, string> = {
  parent: 'ولی',
  coach: 'مربی',
  unit_manager: 'مدیر واحد',
  branch_lead: 'مسئول شاخه',
  social_deputy: 'معاونت اجتماعی',
  system_admin: 'مدیر فنی',
  student: 'دانش‌آموز',
};

interface Thread {
  id: string;
  subject: string;
  other: { id: string; name: string };
  last: DirectMessage;
  unread: number;
  aboutStudentId?: string;
}

const timeText = (ms: number) =>
  `${new Date(ms).toLocaleDateString('fa-IR')} ${new Date(ms).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}`;

export const MessagesView: React.FC = () => {
  const { currentUser, users, classes, coaches, messages, sendDirectMessage, markMessageRead } = useAppStore();
  const scopedStudents = useScopedStudents();

  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [toUserId, setToUserId] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [aboutStudentId, setAboutStudentId] = useState('');
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  const myMessages = useMemo(
    () => messages.filter((m) => m.fromUserId === currentUser.id || m.toUserId === currentUser.id),
    [messages, currentUser.id]
  );

  const threads = useMemo<Thread[]>(() => {
    const map = new Map<string, DirectMessage[]>();
    myMessages.forEach((m) => map.set(m.threadId, [...(map.get(m.threadId) || []), m]));
    return Array.from(map.entries())
      .map(([id, list]) => {
        const sorted = [...list].sort((a, b) => a.sentAt - b.sentAt);
        const first = sorted[0];
        const last = sorted[sorted.length - 1];
        const other =
          first.fromUserId === currentUser.id
            ? { id: first.toUserId, name: first.toName }
            : { id: first.fromUserId, name: first.fromName };
        return {
          id,
          subject: first.subject,
          other,
          last,
          unread: sorted.filter((m) => m.toUserId === currentUser.id && !m.readAt).length,
          aboutStudentId: first.aboutStudentId,
        };
      })
      .sort((a, b) => b.last.sentAt - a.last.sentAt);
  }, [myMessages, currentUser.id]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;
  const activeMessages = useMemo(
    () => myMessages.filter((m) => m.threadId === activeThreadId).sort((a, b) => a.sentAt - b.sentAt),
    [myMessages, activeThreadId]
  );

  // علامت‌گذاری پیام‌های دریافتی به‌عنوان خوانده‌شده
  useEffect(() => {
    activeMessages.filter((m) => m.toUserId === currentUser.id && !m.readAt).forEach((m) => markMessageRead(m.id));
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages, currentUser.id, markMessageRead]);

  // گیرندگان مجاز
  const recipients = useMemo<User[]>(() => {
    const me = currentUser;
    const active = users.filter((u) => u.id !== me.id && u.status === 'active');
    const parentIdsOfScoped = new Set(scopedStudents.map((s) => s.parentId));
    const coachUnitOk = (u: User, unitId?: string) =>
      !!unitId && (u.unitId === unitId || !!coaches.find((c) => c.id === u.coachId)?.unitIds.includes(unitId));

    switch (me.role) {
      case 'parent': {
        const kidUnits = new Set(scopedStudents.map((k) => k.unitId));
        const kidClassIds = new Set(scopedStudents.flatMap((k) => k.enrolledClassIds));
        const coachIds = new Set(classes.filter((c) => kidClassIds.has(c.id)).flatMap((c) => c.coachIds));
        return active.filter(
          (u) =>
            (u.role === 'coach' && !!u.coachId && coachIds.has(u.coachId)) ||
            (u.role === 'unit_manager' && !!u.unitId && kidUnits.has(u.unitId))
        );
      }
      case 'coach':
        return active.filter(
          (u) =>
            (u.role === 'parent' && !!u.parentId && parentIdsOfScoped.has(u.parentId)) ||
            (u.role === 'unit_manager' && !!u.unitId && coachUnitOk(me, u.unitId))
        );
      case 'unit_manager':
        return active.filter(
          (u) =>
            (u.role === 'parent' && !!u.parentId && parentIdsOfScoped.has(u.parentId)) ||
            (u.role === 'coach' && coachUnitOk(u, me.unitId)) ||
            u.role === 'branch_lead'
        );
      case 'branch_lead':
        // مسئول شاخه مستقیم با اولیا و دانش‌آموزان در ارتباط نیست؛ فقط مدیران واحدها
        return active.filter((u) => u.role === 'unit_manager');
      default:
        return [];
    }
  }, [currentUser, users, scopedStudents, classes, coaches]);

  const openNew = () => {
    setToUserId(recipients[0]?.id || '');
    setSubject('');
    setBody('');
    setAboutStudentId('');
    setError('');
    setIsNewOpen(true);
  };

  const handleSendNew = (e: React.FormEvent) => {
    e.preventDefault();
    const res = sendDirectMessage({ toUserId, subject, body, aboutStudentId: aboutStudentId || undefined });
    if (!res.success) {
      setError(res.message);
      return;
    }
    setIsNewOpen(false);
  };

  const handleReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread) return;
    const res = sendDirectMessage({
      toUserId: activeThread.other.id,
      subject: activeThread.subject,
      body: reply,
      threadId: activeThread.id,
      aboutStudentId: activeThread.aboutStudentId,
    });
    if (res.success) setReply('');
  };

  const studentName = (id?: string) => (id ? scopedStudents.find((s) => s.id === id)?.fullName : undefined);

  return (
    <div className="space-y-6">
      <div className="page-hero has-icon p-5 flex flex-wrap items-center justify-between gap-3">
<PageIcon />
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-teal-700" />
            پیام‌ها
          </h1>
          <p className="text-xs text-slate-500 mt-1">گفت‌وگوی مستقیم میان اولیا، مربیان و مدیران درباره‌ی دانش‌آموزان</p>
        </div>
        <button
          onClick={openNew}
          disabled={recipients.length === 0}
          className="flex items-center gap-2 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 disabled:opacity-40"
        >
          <Plus className="w-4 h-4" />
          پیام جدید
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* فهرست گفت‌وگوها */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden lg:max-h-[65vh] overflow-y-auto">
          {threads.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">هنوز پیامی ندارید.</div>
          ) : (
            threads.map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveThreadId(t.id)}
                className={`w-full text-right p-4 border-b border-slate-100 hover:bg-slate-50 ${
                  activeThreadId === t.id ? 'bg-teal-50/60' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 truncate">{t.other.name}</span>
                  {t.unread > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                      {t.unread.toLocaleString('fa-IR')}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 mt-1 truncate">{t.subject}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{timeText(t.last.sentAt)}</p>
              </button>
            ))
          )}
        </div>

        {/* گفت‌وگوی انتخاب‌شده */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 flex flex-col min-h-[50vh] lg:max-h-[65vh]">
          {!activeThread ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-400 p-8">یک گفت‌وگو را انتخاب کنید.</div>
          ) : (
            <>
              <div className="px-5 py-3 border-b border-slate-100">
                <p className="text-sm font-bold text-slate-900">{activeThread.subject}</p>
                <p className="text-[11px] text-slate-500">
                  با {activeThread.other.name}
                  {studentName(activeThread.aboutStudentId) ? ` • درباره‌ی ${studentName(activeThread.aboutStudentId)}` : ''}
                </p>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {activeMessages.map((m) => {
                  const mine = m.fromUserId === currentUser.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-start' : 'justify-end'}`}>
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                          mine ? 'bg-teal-800 text-white' : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        {m.body}
                        <p className={`text-[10px] mt-1.5 ${mine ? 'text-teal-200' : 'text-slate-400'}`}>
                          {mine ? 'شما' : `${m.fromName} (${ROLE_LABEL[m.fromRole] || m.fromRole})`} • {timeText(m.sentAt)}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>
              <form onSubmit={handleReply} className="p-3 border-t border-slate-100 flex items-end gap-2">
                <textarea
                  rows={2}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="پاسخ خود را بنویسید..."
                  className="flex-1 text-xs p-2.5 rounded-lg border border-slate-300 resize-none"
                />
                <button
                  type="submit"
                  disabled={!reply.trim()}
                  className="p-3 bg-teal-800 text-white rounded-lg hover:bg-teal-700 disabled:opacity-40"
                  aria-label="ارسال"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {isNewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">پیام جدید</h3>
              <button onClick={() => setIsNewOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSendNew} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">گیرنده *</label>
                <select
                  value={toUserId}
                  onChange={(e) => setToUserId(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  {recipients.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({ROLE_LABEL[u.role] || u.role})
                    </option>
                  ))}
                </select>
              </div>
              {scopedStudents.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">درباره‌ی دانش‌آموز (اختیاری)</label>
                  <select
                    value={aboutStudentId}
                    onChange={(e) => setAboutStudentId(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">— انتخاب نشده —</option>
                    {scopedStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="موضوع"
                className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
              />
              <textarea
                rows={5}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="متن پیام..."
                className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
              />
              {error && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">{error}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setIsNewOpen(false)} className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg">
                  انصراف
                </button>
                <button type="submit" className="px-5 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700">
                  ارسال
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
