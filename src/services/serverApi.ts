/**
 * ارتباط برنامه با سرور مرکزی (Supabase).
 * همه خواندن‌ها و نوشتن‌ها از توابع پایگاه داده (app_*) و توابع سمت سرور عبور می‌کنند؛
 * مرورگر به هیچ جدولی دسترسی مستقیم ندارد.
 */
import { authEmailFor, requireSupabase } from './supabaseClient';
import { NetworkError } from './errors';

export { NetworkError };
import type { OrgNode, User, UserRole } from '../types';

export type Result<T = undefined> = { success: true; message: string; data?: T } | { success: false; message: string };

export interface PulledRecord {
  collection: string;
  id: string;
  version: number;
  deleted: boolean;
  data: any;
}

export interface InboxRow {
  id: string;
  batchId: string;
  kind: string;
  priority: 'urgent' | 'normal' | 'info';
  title: string;
  body: string;
  linkTab?: string | null;
  studentId?: string | null;
  unitId?: string | null;
  createdAt: string;
  readAt?: string | null;
  senderId?: string | null;
}

export interface SentBatch {
  batchId: string;
  title: string;
  body: string;
  createdAt: string;
  total: number;
  read: number;
  audience?: { roles?: string[]; unitId?: string | null; classIds?: string[] | null } | null;
}

export interface PullResult {
  serverTime: string;
  records: PulledRecord[];
  inbox: InboxRow[];
  sent: SentBatch[];
}

export interface SaveChange {
  collection: string;
  id: string;
  data: any | null;
  baseVersion: number | null;
}

export interface SaveResultRow {
  collection: string;
  id: string;
  ok: boolean;
  version?: number | null;
  conflict?: boolean;
  current?: { version: number; deleted: boolean; data: any } | null;
  error?: string;
}


const isNetworkFailure = (err: any): boolean => {
  const msg = String(err?.message || err || '');
  return /Failed to fetch|NetworkError|Load failed|network|fetch/i.test(msg) && !err?.code;
};

const errorText = (err: any): string => {
  const msg = String(err?.message || err || 'خطای نامشخص');
  if (/JWT|not authenticated|کاربر وارد نشده/i.test(msg)) return 'نشست شما منقضی شده است. دوباره وارد شوید.';
  return msg.replace(/^.*?ERROR:\s*/i, '');
};

async function rpc<T = any>(fn: string, params?: Record<string, unknown>): Promise<T> {
  const sb = requireSupabase();
  let res: { data: any; error: any };
  try {
    res = await sb.rpc(fn, params || {});
  } catch (e) {
    throw new NetworkError(String((e as Error)?.message || e));
  }
  if (res.error) {
    if (isNetworkFailure(res.error)) throw new NetworkError(res.error.message);
    throw new Error(errorText(res.error));
  }
  return res.data as T;
}

async function invoke<T = any>(name: string, body: Record<string, unknown>): Promise<T & { success: boolean; message: string }> {
  const sb = requireSupabase();
  try {
    const { data, error } = await sb.functions.invoke(name, { body });
    if (error) {
      // پاسخ‌های غیر ۲xx متن خطای فارسی را در بدنه دارند
      const ctx = (error as any).context;
      if (ctx && typeof ctx.json === 'function') {
        try {
          const payload = await ctx.json();
          if (payload?.message) return { success: false, message: String(payload.message) } as any;
        } catch {
          /* ignore */
        }
      }
      return { success: false, message: isNetworkFailure(error) ? 'اتصال به سرور برقرار نشد. اینترنت را بررسی کنید.' : errorText(error) } as any;
    }
    return data as any;
  } catch (e) {
    return { success: false, message: 'اتصال به سرور برقرار نشد. اینترنت را بررسی کنید.' } as any;
  }
}

const wrap = async <T>(fn: () => Promise<T>, okMessage = 'انجام شد.'): Promise<Result<T>> => {
  try {
    const data = await fn();
    return { success: true, message: okMessage, data };
  } catch (e) {
    if (e instanceof NetworkError) return { success: false, message: 'اتصال به سرور برقرار نشد. اینترنت را بررسی کنید.' };
    return { success: false, message: (e as Error).message };
  }
};

// ---------------- ورود و حساب ----------------
export const serverApi = {
  async signIn(nationalId: string, password: string): Promise<Result> {
    const sb = requireSupabase();
    try {
      const { error } = await sb.auth.signInWithPassword({ email: authEmailFor(nationalId), password });
      if (error) {
        if (isNetworkFailure(error)) return { success: false, message: 'اتصال به سرور برقرار نشد. اینترنت را بررسی کنید.' };
        if (/banned/i.test(error.message)) return { success: false, message: 'این حساب کاربری غیرفعال یا معلق است. با مدیر سامانه تماس بگیرید.' };
        return { success: false, message: 'کد ملی یا رمز عبور نادرست است.' };
      }
      return { success: true, message: '' };
    } catch {
      return { success: false, message: 'اتصال به سرور برقرار نشد. اینترنت را بررسی کنید.' };
    }
  },

  async signOut() {
    try {
      await requireSupabase().auth.signOut();
    } catch {
      /* ignore */
    }
  },

  async hasSession(): Promise<boolean> {
    try {
      const { data } = await requireSupabase().auth.getSession();
      return !!data.session;
    } catch {
      return false;
    }
  },

  onSignedOut(cb: () => void) {
    const { data } = requireSupabase().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') cb();
    });
    return () => data.subscription.unsubscribe();
  },

  me: () => rpc<User | null>('app_me'),
  /** فهرست واحدهای فعال برای فرم ثبت‌نام (بدون ورود) */
  publicUnits: () => rpc<OrgNode[]>('app_public_units'),
  listUsers: () => rpc<User[]>('app_list_users'),

  async changeOwnPassword(newPassword: string): Promise<Result> {
    const sb = requireSupabase();
    try {
      const { error } = await sb.auth.updateUser({ password: newPassword });
      if (error) return { success: false, message: /weak|short/i.test(error.message) ? 'رمز عبور ضعیف است؛ رمز طولانی‌تری انتخاب کنید.' : errorText(error) };
      await rpc('app_password_changed');
      return { success: true, message: 'رمز عبور شخصی شما ثبت شد.' };
    } catch (e) {
      return { success: false, message: e instanceof NetworkError ? 'اتصال به سرور برقرار نشد.' : (e as Error).message };
    }
  },

  setMyPrefs: (patch: Record<string, unknown>) => wrap(() => rpc<Record<string, unknown>>('app_set_my_prefs', { p_patch: patch }), 'ذخیره شد.'),

  updateOwnProfile: (p: { avatar?: string | null; phone?: string | null; email?: string | null }) =>
    wrap(() => rpc<User>('app_update_own_profile', { p_avatar: p.avatar ?? null, p_phone: p.phone ?? null, p_email: p.email ?? null }), 'اطلاعات ذخیره شد.'),

  adminCreateUser: (input: {
    fullName: string; nationalId: string; phone?: string; email?: string; role: UserRole; unitId?: string;
    unitName?: string; coachId?: string; studentId?: string; parentId?: string; tempPassword: string;
  }) => invoke<{ user?: User }>('admin-users', { action: 'create', ...input }),

  adminUpdateUser: (userId: string, updates: Partial<User>) => invoke<{ user?: User }>('admin-users', { action: 'update', userId, updates }),

  adminDeleteUser: (userId: string) => invoke('admin-users', { action: 'delete', userId }),

  adminSetCredentials: (userId: string, nationalId?: string, password?: string) =>
    invoke<{ user?: User }>('admin-users', { action: 'set_credentials', userId, nationalId, password }),

  registerStudent: (payload: Record<string, unknown>) => invoke<{ username?: string }>('register-student', payload),

  requestPasswordReset: (nationalId: string, phone: string) => invoke('password-reset', { action: 'request', nationalId, phone }),
  verifyPasswordReset: (nationalId: string, code: string, newPassword: string) =>
    invoke('password-reset', { action: 'verify', nationalId, code, newPassword }),

  // ---------------- داده ----------------
  pull: (since: string | null) => rpc<PullResult>('app_pull', { p_since: since }),
  save: async (changes: SaveChange[]): Promise<SaveResultRow[]> => {
    const res = await rpc<{ results: SaveResultRow[] }>('app_save_records', { p_changes: changes });
    return res?.results || [];
  },

  // ---------------- عملیات مخصوص ----------------
  submitAssignment: (assignmentId: string, content: string) =>
    wrap(() => rpc('app_submit_assignment', { p_assignment_id: assignmentId, p_content: content }), 'پاسخ ارسال شد.'),
  respondConsent: (consentId: string, status: 'approved' | 'rejected', notes?: string) =>
    wrap(() => rpc('app_respond_consent', { p_consent_id: consentId, p_status: status, p_notes: notes ?? null }), 'پاسخ ثبت شد.'),
  addFeePayment: (feeId: string, payment: Record<string, unknown>) =>
    wrap(() => rpc('app_add_fee_payment', { p_fee_id: feeId, p_payment: payment }), 'پرداخت ثبت شد و منتظر تأیید مدیر واحد است.'),
  updateStudentHealth: (studentId: string, health: Record<string, unknown>, parentEmail?: string) =>
    wrap(() => rpc('app_update_student_health', { p_student_id: studentId, p_health: health, p_parent_email: parentEmail ?? null }), 'ذخیره شد.'),
  submitSurvey: (targetType: string, targetId: string, ratings: Record<string, number>, strengths?: string, suggestions?: string) =>
    wrap(() => rpc<{ updated: boolean }>('app_submit_survey', {
      p_target_type: targetType, p_target_id: targetId, p_ratings: ratings,
      p_strengths: strengths ?? null, p_suggestions: suggestions ?? null,
    }), 'نظر شما ثبت شد. سپاسگزاریم.'),
  sendMessage: (to: string, subject: string, body: string, aboutStudentId?: string, threadId?: string) =>
    wrap(() => rpc('app_send_message', {
      p_to: to, p_subject: subject, p_body: body, p_about_student: aboutStudentId ?? null, p_thread: threadId ?? null,
    }), 'پیام ارسال شد.'),
  markMessageRead: (id: string) => wrap(() => rpc('app_mark_message_read', { p_id: id })),

  sendNotification: (p: {
    title: string; body: string; roles: UserRole[]; unitId?: string | null; classIds?: string[] | null;
    priority?: 'urgent' | 'normal' | 'info'; linkTab?: string | null; kind?: string;
  }) =>
    wrap(() => rpc<{ batchId: string; recipients: number }>('app_send_notification', {
      p_title: p.title, p_body: p.body, p_roles: p.roles, p_unit: p.unitId ?? null, p_class_ids: p.classIds ?? null,
      p_priority: p.priority || 'normal', p_link_tab: p.linkTab ?? null, p_kind: p.kind || 'broadcast',
    })),
  notifyConsentParent: (consentId: string) =>
    wrap(() => rpc<{ recipients: number }>('app_notify_consent_parent', { p_consent_id: consentId, p_reminder: true })),
  markNotificationRead: (id: string) => wrap(() => rpc('app_mark_notification_read', { p_id: id })),
  markAllNotificationsRead: () => wrap(() => rpc('app_mark_all_notifications_read')),
  notificationReceipts: (batchId: string) =>
    rpc<{ userId: string; name: string; role: UserRole; unitName?: string; readAt?: string | null }[]>('app_notification_receipts', { p_batch: batchId }),

  // ---------------- فایل ----------------
  async uploadFile(blob: Blob, purpose: 'library' | 'receipt', unitId?: string, studentId?: string): Promise<string> {
    const id = await rpc<string>('app_register_file', { p_purpose: purpose, p_unit: unitId ?? null, p_student: studentId ?? null });
    const { error } = await requireSupabase().storage.from('files').upload(id, blob, {
      contentType: blob.type || 'application/octet-stream',
      upsert: false,
    });
    if (error) throw new Error('بارگذاری فایل ناموفق بود: ' + error.message);
    return id;
  },

  async downloadFile(id: string): Promise<Blob | null> {
    const { data, error } = await requireSupabase().storage.from('files').download(id);
    if (error) return null;
    return data as Blob;
  },
};
