/**
 * همگام‌سازی داده‌های برنامه با سرور مرکزی.
 *
 * - هنگام ورود، همه داده‌هایی که کاربر اجازه دیدنشان را دارد دریافت می‌شود.
 * - هر تغییر محلی (افزودن/ویرایش/حذف در Store) تشخیص داده و به سرور ارسال می‌شود.
 *   سرور مجوز را بررسی می‌کند؛ اگر رد کند، نسخه سرور به صفحه برمی‌گردد.
 * - اگر اینترنت قطع باشد، تغییرات در صف (و در حافظه مرورگر) می‌مانند و بعداً ارسال می‌شوند.
 * - هر چند ثانیه تغییرات دیگران و اعلان‌های تازه دریافت می‌شود.
 * - اگر رکوردی هم‌زمان توسط دو نفر تغییر کند، نسخه سرور حفظ و به کاربر اطلاع داده می‌شود.
 */
import type { InboxRow, PullResult, SaveChange, SaveResultRow, SentBatch } from './serverApi';
import { isNetworkError } from './errors';

export const SYNC_COLLECTIONS = [
  'orgNodes', 'academicYears', 'students', 'parents', 'coaches', 'classes', 'sessions', 'attendance',
  'assignments', 'exams', 'reportCards', 'events', 'consents', 'inspections', 'finances', 'library',
  'albums', 'auditLogs', 'staffMeetings', 'workshops', 'certificates', 'behaviorRecords',
  'coachAttendance', 'surveyResponses', 'studentFees', 'messages', 'coachActivities',
] as const;
export type SyncCollection = (typeof SYNC_COLLECTIONS)[number];

/** این مجموعه‌ها فقط از مسیرهای مخصوص سرور نوشته می‌شوند (نه ذخیره عمومی) */
export const SERVER_ONLY_COLLECTIONS = new Set<string>(['auditLogs', 'surveyResponses', 'messages']);

/** تنظیمات سراسری (متن‌ها و فهرست‌ها) در مجموعه settings با این شناسه‌ها ذخیره می‌شوند */
export const SETTINGS_COLLECTION = 'settings';
export const SETTINGS_IDS = ['uiTexts', 'optionLists', 'docTemplate'] as const;
export type SettingsId = (typeof SETTINGS_IDS)[number];

export interface RecordChange {
  collection: string;
  id: string;
  deleted: boolean;
  data: any;
}

export interface SyncStatus {
  pending: number;
  online: boolean;
  syncing: boolean;
  lastSyncAt?: number;
}

export interface SyncApi {
  pull(since: string | null): Promise<PullResult>;
  save(changes: SaveChange[]): Promise<SaveResultRow[]>;
}

export interface SyncCallbacks {
  /** جایگزینی کامل داده‌ها (پس از دریافت کامل) */
  replaceAll(snapshot: Record<string, any[]>, settings: Partial<Record<SettingsId, any>>): void;
  /** اعمال تغییرات جزئی (افزودن/جایگزینی/حذف رکورد) */
  applyRecords(changes: RecordChange[]): void;
  onInbox(rows: InboxRow[], full: boolean): void;
  onSent(rows: SentBatch[]): void;
  onStatus(status: SyncStatus): void;
  onError(message: string): void;
}

type Known = { version: number; json: string; deleted: boolean };

/** JSON با ترتیب ثابت کلیدها (سرور ترتیب کلیدها را عوض می‌کند) */
export const stableJson = (value: unknown): string => {
  const norm = (v: any): any => {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map((x) => (x === undefined ? null : norm(x)));
    const out: Record<string, any> = {};
    for (const k of Object.keys(v).sort()) {
      if (v[k] !== undefined) out[k] = norm(v[k]);
    }
    return out;
  };
  return JSON.stringify(norm(value));
};

const keyOf = (collection: string, id: string) => `${collection}\u0001${id}`;
const splitKey = (k: string) => {
  const i = k.indexOf('\u0001');
  return { collection: k.slice(0, i), id: k.slice(i + 1) };
};

const BATCH_SIZE = 100;
const POLL_MS = 20_000;
const FULL_PULL_MS = 10 * 60_000;
const OVERLAP_MS = 60_000;

export class SyncEngine {
  private known = new Map<string, Known>();
  private byCollection = new Map<string, Set<string>>();
  private lastRef = new Map<string, unknown>();
  private pending = new Map<string, SaveChange>();
  private since: string | null = null;
  private flushing = false;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private lastFullPull = 0;
  private online = true;
  private syncing = false;
  private stopped = false;
  private listeners: (() => void)[] = [];

  constructor(
    private api: SyncApi,
    private cb: SyncCallbacks,
    private storageKey: string,
    private canWrite: (collection: string) => boolean,
    private now: () => number = () => Date.now()
  ) {
    this.loadPending();
  }

  // ---------------- وضعیت ----------------
  private emit() {
    this.cb.onStatus({ pending: this.pending.size, online: this.online, syncing: this.syncing, lastSyncAt: this.lastFullPull || undefined });
  }

  private loadPending() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(this.storageKey) : null;
      if (!raw) return;
      const arr = JSON.parse(raw) as SaveChange[];
      for (const ch of arr) this.pending.set(keyOf(ch.collection, ch.id), ch);
    } catch {
      /* صف خراب نادیده گرفته می‌شود */
    }
  }

  private savePending() {
    try {
      if (typeof localStorage === 'undefined') return;
      if (this.pending.size === 0) localStorage.removeItem(this.storageKey);
      else localStorage.setItem(this.storageKey, JSON.stringify([...this.pending.values()]));
    } catch {
      /* حافظه پر است؛ صف در حافظه موقت باقی می‌ماند */
    }
  }

  get pendingCount() {
    return this.pending.size;
  }

  private remember(collection: string, id: string, version: number, data: any, deleted: boolean) {
    const k = keyOf(collection, id);
    this.known.set(k, { version, json: deleted ? '' : stableJson(data), deleted });
    let set = this.byCollection.get(collection);
    if (!set) this.byCollection.set(collection, (set = new Set()));
    set.add(id);
    this.lastRef.set(k, deleted ? undefined : data);
  }

  // ---------------- دریافت ----------------
  async fullPull(): Promise<void> {
    this.syncing = true;
    this.emit();
    try {
      const res = await this.api.pull(null);
      this.online = true;
      this.known.clear();
      this.byCollection.clear();
      this.lastRef.clear();
      const snapshot: Record<string, any[]> = {};
      const settings: Partial<Record<SettingsId, any>> = {};
      for (const c of SYNC_COLLECTIONS) snapshot[c] = [];
      for (const r of res.records) {
        if (r.deleted) continue;
        this.remember(r.collection, r.id, r.version, r.data, false);
        if (r.collection === SETTINGS_COLLECTION) {
          if ((SETTINGS_IDS as readonly string[]).includes(r.id)) settings[r.id as SettingsId] = r.data?.value;
        } else if (snapshot[r.collection]) {
          snapshot[r.collection].push(r.data);
        }
      }
      // تغییرات ارسال‌نشده (مثلاً ثبت‌شده در حالت آفلاین) روی داده سرور نمایش داده می‌شوند
      for (const [k, ch] of this.pending) {
        const list = snapshot[ch.collection];
        if (!list) continue;
        const idx = list.findIndex((x) => x?.id === ch.id);
        if (ch.data === null) {
          if (idx >= 0) list.splice(idx, 1);
        } else if (idx >= 0) list[idx] = ch.data;
        else list.unshift(ch.data);
        this.lastRef.set(k, ch.data ?? undefined);
      }
      this.cb.replaceAll(snapshot, settings);
      this.cb.onInbox(res.inbox, true);
      this.cb.onSent(res.sent);
      this.since = res.serverTime;
      this.lastFullPull = this.now();
    } catch (e) {
      this.handleFailure(e);
      throw e;
    } finally {
      this.syncing = false;
      this.emit();
    }
  }

  async deltaPull(): Promise<void> {
    if (!this.since) return this.fullPull();
    const sinceMs = new Date(this.since).getTime() - OVERLAP_MS;
    const res = await this.api.pull(new Date(sinceMs).toISOString());
    this.online = true;
    const changes: RecordChange[] = [];
    const settingsChanges: RecordChange[] = [];
    for (const r of res.records) {
      const k = keyOf(r.collection, r.id);
      if (this.pending.has(k)) continue; // تغییر محلی ارسال‌نشده اولویت دارد
      const kn = this.known.get(k);
      if (kn && kn.version >= r.version) continue;
      if (!kn && r.deleted) continue;
      this.remember(r.collection, r.id, r.version, r.data, r.deleted);
      const change = { collection: r.collection, id: r.id, deleted: r.deleted, data: r.data };
      (r.collection === SETTINGS_COLLECTION ? settingsChanges : changes).push(change);
    }
    if (changes.length || settingsChanges.length) this.cb.applyRecords([...changes, ...settingsChanges]);
    this.cb.onInbox(res.inbox, false);
    this.cb.onSent(res.sent);
    this.since = res.serverTime;
  }

  // ---------------- تشخیص تغییرات محلی ----------------
  /** هر بار که یک مجموعه در Store تغییر می‌کند فراخوانی می‌شود */
  track(collection: string, items: any[]) {
    if (this.stopped || !this.canWrite(collection) || SERVER_ONLY_COLLECTIONS.has(collection)) return;
    const seen = new Set<string>();
    let changed = false;
    for (const item of items) {
      if (!item || typeof item.id !== 'string') continue;
      const k = keyOf(collection, item.id);
      seen.add(item.id);
      if (this.lastRef.get(k) === item) continue;
      this.lastRef.set(k, item);
      const kn = this.known.get(k);
      const json = stableJson(item);
      if (kn && !kn.deleted && kn.json === json) {
        // همان نسخه سرور (مثلاً پس از بازگرداندن تغییر)
        if (this.pending.delete(k)) changed = true;
        continue;
      }
      const prev = this.pending.get(k);
      this.pending.set(k, {
        collection,
        id: item.id,
        data: item,
        baseVersion: prev ? prev.baseVersion : kn && !kn.deleted ? kn.version : null,
      });
      changed = true;
    }
    // حذف‌ها
    const ids = this.byCollection.get(collection);
    if (ids) {
      for (const id of ids) {
        if (seen.has(id)) continue;
        const k = keyOf(collection, id);
        const kn = this.known.get(k);
        if (!kn || kn.deleted) continue;
        const prev = this.pending.get(k);
        if (prev && prev.data === null) continue;
        this.pending.set(k, { collection, id, data: null, baseVersion: prev ? prev.baseVersion : kn.version });
        this.lastRef.set(k, undefined);
        changed = true;
      }
    }
    // رکورد تازه‌ای که پیش از ارسال حذف شده
    for (const [k, ch] of this.pending) {
      if (ch.collection === collection && ch.data !== null && !seen.has(ch.id) && !this.known.has(k)) {
        this.pending.delete(k);
        changed = true;
      }
    }
    if (changed) this.queueFlush();
  }

  /** تنظیمات سراسری (فقط مدیر فنی سامانه) */
  trackSetting(id: SettingsId, value: unknown) {
    if (this.stopped || !this.canWrite(SETTINGS_COLLECTION)) return;
    const k = keyOf(SETTINGS_COLLECTION, id);
    if (this.lastRef.get(k) === value) return;
    this.lastRef.set(k, value);
    const data = { id, value };
    const kn = this.known.get(k);
    if (kn && !kn.deleted && kn.json === stableJson(data)) return;
    const prev = this.pending.get(k);
    this.pending.set(k, { collection: SETTINGS_COLLECTION, id, data, baseVersion: prev ? prev.baseVersion : kn && !kn.deleted ? kn.version : null });
    this.queueFlush();
  }

  /** مقدار تنظیمی که از سرور آمده (پس از ادغام با پیش‌فرض‌ها) دوباره ارسال نشود */
  adoptSetting(id: SettingsId, value: unknown) {
    this.lastRef.set(keyOf(SETTINGS_COLLECTION, id), value);
  }

  /** نسخه سرور یک مجموعه را ثبت می‌کند تا ارسال نشود (برای داده‌ای که Store از سرور گرفته) */
  adopt(collection: string, items: any[]) {
    for (const item of items) if (item?.id) this.lastRef.set(keyOf(collection, item.id), item);
  }

  private queueFlush(delay = 400) {
    this.savePending();
    this.emit();
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      void this.flush();
    }, delay);
  }

  // ---------------- ارسال ----------------
  async flush(): Promise<void> {
    if (this.flushing || this.pending.size === 0 || this.stopped) return;
    this.flushing = true;
    this.syncing = true;
    this.emit();
    try {
      while (this.pending.size > 0 && !this.stopped) {
        const batch = [...this.pending.values()].slice(0, BATCH_SIZE);
        let results: SaveResultRow[];
        try {
          results = await this.api.save(batch);
          this.online = true;
        } catch (e) {
          this.handleFailure(e);
          break;
        }
        const reverts: RecordChange[] = [];
        const errors: string[] = [];
        let conflicts = 0;
        for (let i = 0; i < batch.length; i++) {
          const sent = batch[i];
          const k = keyOf(sent.collection, sent.id);
          const r = results.find((x) => x.collection === sent.collection && x.id === sent.id);
          const current = this.pending.get(k);
          if (!r) continue;
          if (r.ok) {
            if (r.version != null) this.remember(sent.collection, sent.id, r.version, sent.data, sent.data === null);
            else this.known.delete(k);
            if (current === sent) this.pending.delete(k);
            else if (current) current.baseVersion = r.version ?? null; // در این فاصله دوباره ویرایش شده
            if (current === sent) this.lastRef.set(k, sent.data ?? undefined);
            continue;
          }
          // تعارض یا رد مجوز: نسخه سرور جایگزین می‌شود
          this.pending.delete(k);
          if (r.conflict) {
            conflicts++;
            if (r.current) {
              this.remember(sent.collection, sent.id, r.current.version, r.current.data, r.current.deleted);
              reverts.push({ collection: sent.collection, id: sent.id, deleted: r.current.deleted, data: r.current.data });
            } else {
              this.known.delete(k);
              reverts.push({ collection: sent.collection, id: sent.id, deleted: true, data: null });
            }
          } else {
            errors.push(r.error || 'ذخیره ناموفق بود.');
            const kn = this.known.get(k);
            if (kn && !kn.deleted) {
              const data = JSON.parse(kn.json);
              this.lastRef.set(k, data);
              reverts.push({ collection: sent.collection, id: sent.id, deleted: false, data });
            } else {
              this.lastRef.set(k, undefined);
              reverts.push({ collection: sent.collection, id: sent.id, deleted: true, data: null });
            }
          }
        }
        if (reverts.length) this.cb.applyRecords(reverts);
        if (conflicts) this.cb.onError('بعضی موارد هم‌زمان توسط کاربر دیگری تغییر کرده بود؛ آخرین نسخه سرور نمایش داده شد. در صورت نیاز دوباره ویرایش کنید.');
        if (errors.length) this.cb.onError([...new Set(errors)].join(' — '));
        this.savePending();
      }
    } finally {
      this.flushing = false;
      this.syncing = false;
      this.savePending();
      this.emit();
    }
  }

  private handleFailure(e: unknown) {
    const msg = String((e as Error)?.message || e);
    if (isNetworkError(e)) {
      this.online = false;
    } else {
      this.cb.onError(msg);
    }
    this.emit();
  }

  // ---------------- چرخه ----------------
  async syncNow(): Promise<void> {
    if (this.stopped) return;
    try {
      await this.flush();
      if (this.now() - this.lastFullPull > FULL_PULL_MS) await this.fullPull();
      else await this.deltaPull();
    } catch (e) {
      this.handleFailure(e);
    }
  }

  start() {
    this.stopped = false;
    if (typeof window === 'undefined') return;
    this.pollTimer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') void this.syncNow();
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void this.syncNow();
    };
    const onOnline = () => void this.syncNow();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    this.listeners.push(() => document.removeEventListener('visibilitychange', onVisible));
    this.listeners.push(() => window.removeEventListener('online', onOnline));
  }

  stop() {
    this.stopped = true;
    if (this.pollTimer) clearInterval(this.pollTimer);
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.listeners.forEach((f) => f());
    this.listeners = [];
    this.savePending();
  }

  /** پاک کردن کامل صف (هنگام خروج کاربر دیگر از دستگاه مشترک استفاده نشود) */
  discardPending() {
    this.pending.clear();
    this.savePending();
  }
}

export const keyParts = splitKey;
