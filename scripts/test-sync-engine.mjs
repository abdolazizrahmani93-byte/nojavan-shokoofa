// تست خودکار موتور همگام‌سازی (بدون نیاز به سرور واقعی): npm run test:engine
import { build } from 'esbuild';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = join(mkdtempSync(join(tmpdir(), 'nj-sync-')), 'engine.mjs');
await build({
  stdin: { contents: "export * from './src/services/syncEngine.ts'; export * from './src/services/errors.ts';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error',
});
const { SyncEngine, stableJson, NetworkError } = await import(pathToFileURL(out).href);

class FakeServer {
  constructor() { this.rows = new Map(); this.offline = false; this.t = Date.now(); }
  k(c, id) { return c + '|' + id; }
  seed(c, id, data) { this.rows.set(this.k(c, id), { collection: c, id, version: 1, deleted: false, data: { ...data, id }, at: ++this.t }); }
  async pull(since) {
    if (this.offline) throw new NetworkError('Failed to fetch');
    const s = since ? Number(new Date(since)) : null;
    const records = [...this.rows.values()].filter(r => s === null ? !r.deleted : r.at > s)
      .map(r => ({ collection: r.collection, id: r.id, version: r.version, deleted: r.deleted, data: r.deleted ? null : JSON.parse(JSON.stringify(r.data)) }));
    return { serverTime: new Date(++this.t).toISOString(), records, inbox: [], sent: [] };
  }
  async save(changes) {
    if (this.offline) throw new NetworkError('Failed to fetch');
    await new Promise(r => setTimeout(r, 5));
    return changes.map(ch => {
      const k = this.k(ch.collection, ch.id); const old = this.rows.get(k);
      if (ch.collection === 'finances') return { collection: ch.collection, id: ch.id, ok: false, error: 'شما مجاز به این تغییر نیستید' };
      if (old && old.version !== ch.baseVersion && !(old.deleted && ch.baseVersion === null))
        return { collection: ch.collection, id: ch.id, ok: false, conflict: true, current: { version: old.version, deleted: old.deleted, data: old.data } };
      if (!old && ch.data === null) return { collection: ch.collection, id: ch.id, ok: true, version: null };
      const version = old ? old.version + 1 : 1;
      this.rows.set(k, { collection: ch.collection, id: ch.id, version, deleted: ch.data === null,
        data: ch.data === null ? { id: ch.id } : JSON.parse(JSON.stringify(ch.data)), at: ++this.t });
      return { collection: ch.collection, id: ch.id, ok: true, version };
    });
  }
  editAsOther(c, id, patch) { const r = this.rows.get(this.k(c, id)); r.version++; r.data = { ...r.data, ...patch }; r.at = ++this.t; }
}

const makeStore = () => {
  const state = {}; const errors = [];
  const cb = {
    replaceAll(snap) { for (const [c, arr] of Object.entries(snap)) state[c] = arr; },
    applyRecords(changes) {
      for (const ch of changes) {
        const list = [...(state[ch.collection] || [])];
        const i = list.findIndex(x => x.id === ch.id);
        if (ch.deleted) { if (i >= 0) list.splice(i, 1); }
        else if (i >= 0) list[i] = ch.data; else list.unshift(ch.data);
        state[ch.collection] = list;
      }
    },
    onInbox() {}, onSent() {}, onStatus() {}, onError(m) { errors.push(m); },
  };
  return { state, errors, cb };
};

globalThis.localStorage = { m: new Map(), getItem(k) { return this.m.get(k) ?? null; }, setItem(k, v) { this.m.set(k, v); }, removeItem(k) { this.m.delete(k); } };
const results = []; const t = (label, cond) => results.push([cond ? 'PASS' : 'FAIL', label]);

const srv = new FakeServer();
srv.seed('students', 's1', { fullName: 'امیرعلی', tags: { b: 1, a: 2 } });
srv.seed('students', 's2', { fullName: 'سارا' });
srv.seed('finances', 'f1', { amount: 5 });
const { state, errors, cb } = makeStore();
const eng = new SyncEngine(srv, cb, 'pending_u1', () => true);

await eng.fullPull();
t('دریافت کامل: داده‌ها در Store قرار گرفت', state.students.length === 2 && state.finances.length === 1);
eng.track('students', state.students);
t('بدون تغییر محلی، چیزی ارسال نمی‌شود', eng.pendingCount === 0);

state.students = state.students.map(s => s.id === 's1' ? { tags: { a: 2, b: 1 }, id: 's1', fullName: 'امیرعلی' } : s);
eng.track('students', state.students);
t('شیء جدید با محتوای یکسان (ترتیب کلید متفاوت) ارسال نمی‌شود', eng.pendingCount === 0);

state.students = state.students.map(s => s.id === 's1' ? { ...s, fullName: 'امیرعلی کریمی' } : s);
eng.track('students', state.students);
t('ویرایش در صف قرار گرفت', eng.pendingCount === 1);
await eng.flush();
t('ویرایش ذخیره شد (نسخه سرور ۲)', srv.rows.get('students|s1').version === 2 && eng.pendingCount === 0);

state.students = [{ id: 's3', fullName: 'رضا' }, ...state.students.filter(s => s.id !== 's2')];
eng.track('students', state.students);
t('افزودن و حذف هر دو در صف', eng.pendingCount === 2);
await eng.flush();
t('رکورد تازه روی سرور ساخته شد', srv.rows.get('students|s3')?.version === 1);
t('رکورد حذف‌شده روی سرور حذف شد', srv.rows.get('students|s2').deleted === true);

state.students = [{ id: 's9', fullName: 'موقت' }, ...state.students];
eng.track('students', state.students);
state.students = state.students.filter(s => s.id !== 's9');
eng.track('students', state.students);
t('رکورد تازه‌ای که پیش از ارسال حذف شد، ارسال نمی‌شود', eng.pendingCount === 0);

state.finances = state.finances.map(f => ({ ...f, amount: 999 }));
eng.track('finances', state.finances);
await eng.flush();
t('رد مجوز: نسخه سرور برگشت', state.finances[0].amount === 5);
t('رد مجوز: پیام خطا نمایش داده شد', errors.some(e => e.includes('مجاز')));
eng.track('finances', state.finances);
t('پس از بازگشت، دوباره ارسال نمی‌شود', eng.pendingCount === 0);

srv.editAsOther('students', 's1', { fullName: 'تغییر دیگری' });
state.students = state.students.map(s => s.id === 's1' ? { ...s, fullName: 'تغییر من' } : s);
eng.track('students', state.students);
await eng.flush();
t('تعارض: نسخه سرور حفظ و نمایش داده شد', state.students.find(s => s.id === 's1').fullName === 'تغییر دیگری');
t('تعارض: به کاربر اطلاع داده شد', errors.some(e => e.includes('هم‌زمان')));
eng.track('students', state.students);
t('تعارض: پس از جایگزینی دوباره ارسال نمی‌شود', eng.pendingCount === 0);

srv.editAsOther('students', 's3', { fullName: 'رضا رضایی' });
await eng.deltaPull();
t('دریافت تدریجی: تغییر کاربر دیگر رسید', state.students.find(s => s.id === 's3').fullName === 'رضا رضایی');
eng.track('students', state.students);
t('تغییر دریافتی دوباره ارسال نمی‌شود', eng.pendingCount === 0);
srv.rows.get('students|s1').deleted = true; srv.rows.get('students|s1').version++; srv.rows.get('students|s1').at = ++srv.t;
await eng.deltaPull();
t('دریافت تدریجی: حذف توسط دیگری اعمال شد', !state.students.some(s => s.id === 's1'));
eng.track('students', state.students);
t('حذف دریافتی دوباره ارسال نمی‌شود', eng.pendingCount === 0);

srv.offline = true;
const errCount = errors.length;
state.students = state.students.map(s => s.id === 's3' ? { ...s, totalAbsences: 1 } : s);
eng.track('students', state.students);
await eng.flush();
t('آفلاین: تغییر در صف ماند', eng.pendingCount === 1);
t('آفلاین: صف در حافظه مرورگر ذخیره شد', JSON.parse(localStorage.getItem('pending_u1')).length === 1);
await eng.syncNow();
t('آفلاین: قطعی اینترنت به‌عنوان خطا نمایش داده نشد', errors.length === errCount);

const store2 = makeStore();
const eng2 = new SyncEngine(srv, store2.cb, 'pending_u1', () => true);
t('پس از بستن و باز کردن برنامه، صف بازیابی شد', eng2.pendingCount === 1);
srv.offline = false;
await eng2.fullPull();
t('تغییر ارسال‌نشده روی داده سرور نمایش داده می‌شود', store2.state.students.find(s => s.id === 's3').totalAbsences === 1);
await eng2.flush();
t('آنلاین شد: صف ارسال شد', srv.rows.get('students|s3').data.totalAbsences === 1 && eng2.pendingCount === 0);
t('صف پس از ارسال از حافظه پاک شد', localStorage.getItem('pending_u1') === null);

const store3 = makeStore();
const eng3 = new SyncEngine(srv, store3.cb, 'p3', () => true);
await eng3.fullPull();
const st = store3.state;
st.students = st.students.map(s => s.id === 's3' ? { ...s, notes: 'یک' } : s);
eng3.track('students', st.students);
const p = eng3.flush();
st.students = st.students.map(s => s.id === 's3' ? { ...s, notes: 'دو' } : s);
eng3.track('students', st.students);
await p; await eng3.flush();
t('ویرایش دوباره در حین ارسال: آخرین نسخه بدون تعارض ذخیره شد', srv.rows.get('students|s3').data.notes === 'دو' && !store3.errors.length);

const store4 = makeStore();
const eng4 = new SyncEngine(srv, store4.cb, 'p4', () => false);
await eng4.fullPull();
store4.state.students = store4.state.students.map(s => ({ ...s, fullName: 'x' }));
eng4.track('students', store4.state.students);
t('نقش خانواده: تغییر محلی به سرور ارسال نمی‌شود', eng4.pendingCount === 0);

const before = eng4.pendingCount; const eng5 = new SyncEngine(srv, makeStore().cb, 'p5', () => true);
eng5.track('messages', [{ id: 'm1', body: 'x' }]);
t('پیام‌ها از مسیر عمومی ارسال نمی‌شوند', eng5.pendingCount === 0); eng5.stop();
t('stableJson ترتیب کلید را نادیده می‌گیرد', stableJson({ a: 1, b: { d: 1, c: 2 } }) === stableJson({ b: { c: 2, d: 1 }, a: 1 }));

let fail = 0; for (const [r, l] of results) { if (r === 'FAIL') fail++; console.log(r, l); }
console.log(fail ? `${fail} FAILED of ${results.length}` : `ALL ${results.length} PASS`);
[eng, eng2, eng3, eng4].forEach(e => e.stop());
process.exit(fail ? 1 : 0);
