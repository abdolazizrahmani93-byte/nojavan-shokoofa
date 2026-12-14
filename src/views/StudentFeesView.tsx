/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MoneyInput } from '../components/common/MoneyInput';
import React, { useMemo, useState } from 'react';
import { PageIcon } from '../components/common/PageKit';
import { GroupGrid, DrillBack, ExpandableCard, DetailRow, InitialAvatar, EmptyBox, SearchBox } from '../components/common/DrillDown';
import { ExportMenu } from '../components/common/ExportMenu';
import { useAppStore } from '../store';
import { printReport } from '../utils/pdfReport';
import { useScopedStudents } from '../hooks/useScopedData';
import { Pagination, usePagination } from '../components/common/Pagination';
import { SelectWithOther } from '../components/common/SelectWithOther';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import { exportExcel } from '../utils/exportUtils';
import { jalaliSortKey, todayJalaliText } from '../utils/dates';
import { isNotifyEmailConfigured, sendNotificationEmail } from '../services/emailService';
import { StudentFee } from '../types';
import { confirmedPaid, pendingPayments } from '../utils/fees';
import { formatCardNumber, isValidCardNumber } from '../utils/validators';
import { saveFile, downloadStoredFile } from '../utils/fileStore';
import { Plus, X, Wallet, FileSpreadsheet, Search, CreditCard, Trash2, Mail, Edit2, Ban, Printer, AlertTriangle, CheckCircle2, Receipt } from 'lucide-react';

type FeeStatus = 'waived' | 'paid' | 'partial' | 'overdue' | 'pending';

const STATUS_LABEL: Record<FeeStatus, string> = {
  paid: 'تسویه‌شده',
  partial: 'پرداخت ناقص',
  overdue: 'سررسید گذشته',
  pending: 'در انتظار پرداخت',
  waived: 'بخشوده',
};

const STATUS_STYLE: Record<FeeStatus, string> = {
  paid: 'bg-emerald-100 text-emerald-800',
  partial: 'bg-sky-100 text-sky-800',
  overdue: 'bg-rose-100 text-rose-800',
  pending: 'bg-amber-100 text-amber-800',
  waived: 'bg-slate-100 text-slate-600',
};

const calc = (f: StudentFee) => {
  const paid = confirmedPaid(f);
  const remaining = f.waived ? 0 : Math.max(0, f.amount - paid);
  const dueKey = jalaliSortKey(f.dueDate);
  const todayKey = jalaliSortKey(todayJalaliText());
  let status: FeeStatus;
  if (f.waived) status = 'waived';
  else if (remaining === 0) status = 'paid';
  else if (dueKey && dueKey < todayKey) status = 'overdue';
  else if (paid > 0) status = 'partial';
  else status = 'pending';
  return { paid, remaining, status };
};

const fmt = (n: number) => n.toLocaleString('fa-IR');

export const StudentFeesView: React.FC = () => {
  const {
    currentUser,
    students,
    classes,
    orgNodes,
    studentFees,
    addStudentFee,
    updateStudentFee,
    addFeePayment,
    deleteStudentFee,
    updateRegistrationFee,
    confirmFeePayment,
    optionLists,
  } = useAppStore();
  const scopedStudents = useScopedStudents();
  const canManage = currentUser.role === 'unit_manager';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | FeeStatus>('all');
  const [message, setMessage] = useState('');

  // مودال تعریف
  const [isFeeModal, setIsFeeModal] = useState(false);
  const [mode, setMode] = useState<'single' | 'bulk'>('single');
  const [studentId, setStudentId] = useState('');
  const [bulkClassId, setBulkClassId] = useState('all');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState(500000);
  const [dueDate, setDueDate] = useState(todayJalaliText());
  const [feeError, setFeeError] = useState('');

  // مودال پرداخت
  const [payFee, setPayFee] = useState<StudentFee | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payDate, setPayDate] = useState(todayJalaliText());
  const [payMethod, setPayMethod] = useState('کارت‌به‌کارت');
  const [payReceipt, setPayReceipt] = useState('');
  const [payError, setPayError] = useState('');

  // مودال ویرایش
  const [editFee, setEditFee] = useState<StudentFee | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState(0);
  const [editDue, setEditDue] = useState('');

  const scopedIds = useMemo(() => new Set(scopedStudents.map((s) => s.id)), [scopedStudents]);

  const rows = useMemo(
    () =>
      studentFees
        .filter((f) => scopedIds.has(f.studentId))
        .map((f) => ({ fee: f, ...calc(f) }))
        .filter((r) => statusFilter === 'all' || r.status === statusFilter)
        .filter((r) => !search.trim() || r.fee.studentName.includes(search.trim()) || r.fee.title.includes(search.trim()))
        .sort((a, b) => b.fee.createdAt - a.fee.createdAt),
    [studentFees, scopedIds, statusFilter, search]
  );

  const pg = usePagination(rows, 10);
  // همه موارد بدون فیلتر وضعیت (برای شمارش کاشی‌ها)
  const allRows = useMemo(
    () => studentFees.filter((f) => scopedIds.has(f.studentId)).map((f) => ({ fee: f, ...calc(f) })),
    [studentFees, scopedIds]
  );

  const totals = useMemo(() => {
    const all = studentFees.filter((f) => scopedIds.has(f.studentId)).map(calc);
    const billed = studentFees.filter((f) => scopedIds.has(f.studentId) && !f.waived).reduce((s, f) => s + f.amount, 0);
    return {
      billed,
      paid: all.reduce((s, c) => s + c.paid, 0),
      remaining: all.reduce((s, c) => s + c.remaining, 0),
      overdue: all.filter((c) => c.status === 'overdue').length,
    };
  }, [studentFees, scopedIds]);

  const activeScoped = scopedStudents.filter((s) => s.status === 'active');
  const scopedClasses = classes.filter((c) => activeScoped.some((s) => s.enrolledClassIds.includes(c.id)));

  // ----- تنظیم شهریه ثبت‌نام آنلاین (مدیر واحد) -----
  const myUnit = orgNodes.find((n) => n.id === currentUser.unitId);
  const rf = myUnit?.registrationFee;
  const [rfEnabled, setRfEnabled] = useState(!!rf?.enabled);
  const [rfAmount, setRfAmount] = useState(rf?.amount || 0);
  const [rfCard, setRfCard] = useState(rf?.cardNumber ? formatCardNumber(rf.cardNumber) : '');
  const [rfHolder, setRfHolder] = useState(rf?.cardHolder || '');
  const [rfNote, setRfNote] = useState(rf?.note || '');
  const [rfMessage, setRfMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const saveRegistrationFee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!myUnit) return;
    const res = updateRegistrationFee(myUnit.id, {
      enabled: rfEnabled,
      amount: Number(rfAmount),
      cardNumber: rfCard,
      cardHolder: rfHolder,
      note: rfNote,
    });
    setRfMessage({ ok: res.success, text: res.message });
  };

  const openFeeModal = () => {
    setMode('single');
    setStudentId(activeScoped[0]?.id || '');
    setBulkClassId('all');
    setTitle('');
    setAmount(500000);
    setDueDate(todayJalaliText());
    setFeeError('');
    setIsFeeModal(true);
  };

  const handleCreateFee = (e: React.FormEvent) => {
    e.preventDefault();
    setFeeError('');
    if (mode === 'single') {
      const res = addStudentFee({ studentId, title, amount: Number(amount), dueDate });
      if (!res.success) {
        setFeeError(res.message);
        return;
      }
    } else {
      const targets = activeScoped.filter((s) => bulkClassId === 'all' || s.enrolledClassIds.includes(bulkClassId));
      if (targets.length === 0) {
        setFeeError('دانش‌آموزی برای این گروه یافت نشد.');
        return;
      }
      if (!title.trim() || !(Number(amount) > 0)) {
        setFeeError('عنوان و مبلغ (بزرگ‌تر از صفر) را وارد کنید.');
        return;
      }
      if (!window.confirm(`این مبلغ برای ${targets.length} دانش‌آموز ثبت شود؟`)) return;
      targets.forEach((s) => addStudentFee({ studentId: s.id, title, amount: Number(amount), dueDate }));
    }
    setIsFeeModal(false);
  };

  const openPay = (f: StudentFee) => {
    setPayFee(f);
    setPayAmount(calc(f).remaining);
    setPayDate(todayJalaliText());
    setPayMethod('کارت‌به‌کارت');
    setPayReceipt('');
    setPayError('');
  };

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payFee) return;
    const res = addFeePayment(payFee.id, {
      amount: Number(payAmount),
      date: payDate,
      method: payMethod,
      receiptNumber: payReceipt.trim() || undefined,
    });
    if (!res.success) {
      setPayError(res.message);
      return;
    }
    setPayFee(null);
  };

  const openEdit = (f: StudentFee) => {
    setEditFee(f);
    setEditTitle(f.title);
    setEditAmount(f.amount);
    setEditDue(f.dueDate);
  };

  const handleEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editFee) return;
    const paid = confirmedPaid(editFee);
    if (Number(editAmount) < paid) {
      alert('مبلغ جدید نمی‌تواند از مجموع پرداخت‌های انجام‌شده کمتر باشد.');
      return;
    }
    updateStudentFee(editFee.id, { title: editTitle.trim(), amount: Number(editAmount), dueDate: editDue });
    setEditFee(null);
  };

  const handleRemind = async (f: StudentFee, remaining: number) => {
    const st = students.find((s) => s.id === f.studentId);
    if (!st?.parentEmail) return;
    const res = await sendNotificationEmail(
      st.parentEmail,
      st.parentName,
      'یادآوری پرداخت',
      `${st.parentName} گرامی، بابت «${f.title}» دانش‌آموز ${st.fullName} مبلغ ${fmt(remaining)} تومان باقی‌مانده است (سررسید: ${f.dueDate}). با تشکر.`
    );
    setMessage(res.ok ? `یادآوری برای ${st.parentName} ایمیل شد.` : 'ارسال ایمیل ناموفق بود.');
  };

  const handleExport = () => {
    exportExcel(
      'student_fees',
      'شهریه و همیاری',
      ['دانش‌آموز', 'واحد', 'عنوان', 'مبلغ (تومان)', 'پرداخت‌شده', 'باقی‌مانده', 'سررسید', 'وضعیت'],
      rows.map((r) => [r.fee.studentName, r.fee.unitName, r.fee.title, r.fee.amount, r.paid, r.remaining, r.fee.dueDate, STATUS_LABEL[r.status]])
    );
  };

  const handlePdf = () =>
    printReport({
      title: 'گزارش شهریه و همیاری دانش‌آموزان',
      author: currentUser.fullName,
      meta: [statusFilter === 'all' ? 'همه وضعیت‌ها' : STATUS_LABEL[statusFilter]],
      cards: [
        { label: 'مجموع مبالغ تعریف‌شده (تومان)', value: fmt(totals.billed) },
        { label: 'دریافت‌شده (تومان)', value: fmt(totals.paid) },
        { label: 'باقی‌مانده (تومان)', value: fmt(totals.remaining) },
        { label: 'موارد سررسید گذشته', value: totals.overdue },
      ],
      sections: [
        {
          columns: ['دانش‌آموز', 'واحد', 'عنوان', 'مبلغ (تومان)', 'پرداخت‌شده', 'باقی‌مانده', 'سررسید', 'وضعیت'],
          rows: rows.map((r) => [r.fee.studentName, r.fee.unitName, r.fee.title, fmt(r.fee.amount), fmt(r.paid), fmt(r.remaining), r.fee.dueDate, STATUS_LABEL[r.status]]),
        },
      ],
      signatures: ['مدیر واحد'],
    });

  if (currentUser.role === 'parent') {
    const uploadReceipt = async (fee: StudentFee, file?: File) => {
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) { setMessage('حجم فیش نباید بیشتر از ۵ مگابایت باشد.'); return; }
      if (!(file.type.startsWith('image/') || file.type === 'application/pdf')) { setMessage('فقط تصویر یا فایل PDF پذیرفته می‌شود.'); return; }
      const remaining = calc(fee).remaining;
      if (remaining <= 0 || pendingPayments(fee).length > 0) return;
      try {
        const receiptFileId = await saveFile(file, { purpose: 'receipt', studentId: fee.studentId, unitId: fee.unitId });
        const res = addFeePayment(fee.id, {
          amount: remaining,
          date: todayJalaliText(),
          method: 'کارت‌به‌کارت',
          receiptFileId,
          note: `فیش واریزی بارگذاری‌شده: ${file.name}`,
          status: 'pending',
        });
        setMessage(res.message);
      } catch (error: any) {
        setMessage(error?.message || 'بارگذاری فیش ناموفق بود.');
      }
    };

    return <div className="space-y-5">
      <div className="page-hero p-5">
        <h1 className="text-lg font-bold text-slate-900">شهریه فرزندان</h1>
        <p className="text-xs text-slate-500 mt-1">فقط وضعیت شهریه فرزند یا فرزندان شما نمایش داده می‌شود.</p>
      </div>
      {message && <p className="text-xs p-3 rounded-lg bg-sky-50 border border-sky-200 text-sky-800">{message}</p>}
      <div className="space-y-3">
        {rows.length === 0 ? <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-400">شهریه‌ای برای فرزند شما ثبت نشده است.</div> : rows.map(({ fee, remaining, status }) => {
          const child = students.find((st) => st.id === fee.studentId);
          const unit = orgNodes.find((node) => node.id === fee.unitId);
          const pending = pendingPayments(fee).length > 0;
          const isPaid = status === 'paid' || status === 'waived';
          return <article key={fee.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div><p className="font-bold text-sm text-slate-900">{child?.fullName || fee.studentName}</p><p className="text-xs text-slate-500 mt-1">{fee.title}</p></div>
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${isPaid ? 'bg-emerald-100 text-emerald-800' : pending ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'}`}>{isPaid ? 'پرداخت شده' : pending ? 'فیش ارسال شده؛ در انتظار تأیید' : 'پرداخت نشده'}</span>
            </div>
            {!isPaid && <div className="border-t border-slate-100 pt-3 space-y-2">
              {unit?.registrationFee?.cardNumber ? <p className="text-xs text-slate-700">شماره کارت واریز: <b dir="ltr" className="font-mono">{formatCardNumber(unit.registrationFee.cardNumber)}</b>{unit.registrationFee.cardHolder ? ` — ${unit.registrationFee.cardHolder}` : ''}</p> : <p className="text-xs text-amber-700">شماره کارت توسط مدیر واحد ثبت نشده است.</p>}
              <p className="text-xs text-slate-600">مبلغ قابل پرداخت: <b>{fmt(remaining)} تومان</b></p>
              {!pending && <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-teal-800 text-white text-xs font-bold cursor-pointer">بارگذاری فیش واریزی<input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; void uploadReceipt(fee, file); }} /></label>}
            </div>}
          </article>;
        })}
      </div>
    </div>;
  }

  return (
    <div className="space-y-6">
      <div className="page-hero has-icon p-5 flex flex-wrap items-center justify-between gap-3">
<PageIcon />
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Wallet className="w-5 h-5 text-teal-700" />
            شهریه و همیاری دانش‌آموزان
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {canManage ? 'تعریف مبلغ برای هر دانش‌آموز یا یک گروه، ثبت پرداخت‌ها و پیگیری مانده بدهی' : 'وضعیت پرداخت‌های فرزندان شما'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ExportMenu onExcel={handleExport} onPdf={handlePdf} disabled={rows.length === 0} />
          {canManage && (
            <button
              onClick={openFeeModal}
              disabled={activeScoped.length === 0}
              className="flex items-center gap-2 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 disabled:opacity-40"
            >
              <Plus className="w-4 h-4" />
              تعریف مبلغ جدید
            </button>
          )}
        </div>
      </div>

      {canManage && myUnit && (
        <form onSubmit={saveRegistrationFee} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">شهریه ثبت‌نام دانش‌آموز جدید</h3>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                اگر فعال باشد، دانش‌آموزی که از صفحه‌ی ورود ثبت‌نام می‌کند ابتدا شهریه را می‌پردازد و بعد ثبت‌نام کامل می‌شود. اگر واحد شما شهریه نمی‌گیرد، خاموشش کنید.
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
              <input type="checkbox" checked={rfEnabled} onChange={(e) => setRfEnabled(e.target.checked)} className="w-4 h-4" />
              {rfEnabled ? 'دریافت شهریه فعال است' : 'بدون شهریه'}
            </label>
          </div>

          {rfEnabled && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">مبلغ شهریه ثبت‌نام (تومان) *</label>
                <MoneyInput value={rfAmount} onChange={setRfAmount} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">شماره کارت واحد (برای کارت‌به‌کارت)</label>
                <input
                  value={rfCard}
                  onChange={(e) => setRfCard(formatCardNumber(e.target.value))}
                  placeholder="۱۶ رقم"
                  inputMode="numeric"
                  className={`w-full text-xs p-2.5 rounded-lg border font-mono ${
                    rfCard && rfCard.replace(/\s/g, '').length === 16 && !isValidCardNumber(rfCard) ? 'border-rose-400' : 'border-slate-300'
                  }`}
                  dir="ltr"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">نام صاحب کارت</label>
                <input
                  value={rfHolder}
                  onChange={(e) => setRfHolder(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">توضیح برای دانش‌آموز (اختیاری)</label>
                <input
                  value={rfNote}
                  onChange={(e) => setRfNote(e.target.value)}
                  placeholder="مثلاً شامل کتاب و پوشه"
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
              </div>
              <p className="md:col-span-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5 leading-relaxed">
                پرداخت کارت‌به‌کارت پس از ثبت شماره پیگیری توسط دانش‌آموز «منتظر تأیید» می‌ماند و شما از جدول پایین آن را تأیید یا رد می‌کنید. بدون شماره کارت، ثبت‌نام این واحد (در نسخه‌ی واقعی) تکمیل نمی‌شود.
              </p>
            </div>
          )}

          {rfMessage && (
            <p className={`text-xs rounded-lg p-2.5 border ${rfMessage.ok ? 'text-teal-800 bg-teal-50 border-teal-200' : 'text-rose-700 bg-rose-50 border-rose-200'}`}>
              {rfMessage.text}
            </p>
          )}
          <div className="flex justify-end">
            <button type="submit" className="px-5 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700">
              ذخیره تنظیمات
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'مجموع مبالغ تعریف‌شده', value: `${fmt(totals.billed)} تومان`, cls: 'text-slate-900' },
          { label: 'دریافت‌شده', value: `${fmt(totals.paid)} تومان`, cls: 'text-emerald-700' },
          { label: 'باقی‌مانده', value: `${fmt(totals.remaining)} تومان`, cls: 'text-amber-700' },
          { label: 'موارد سررسید گذشته', value: fmt(totals.overdue), cls: 'text-rose-700' },
        ].map((c) => (
          <div key={c.label} className="bg-white rounded-xl border border-slate-200 p-4">
            <p className="text-[11px] text-slate-500">{c.label}</p>
            <p className={`text-base font-bold mt-1 ${c.cls}`}>{c.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="جست‌وجوی نام دانش‌آموز یا عنوان..." />
      </div>

      {message && <p className="text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-lg p-3">{message}</p>}

      {/* مرحله ۱: وضعیت پرداخت — مرحله ۲: نام دانش‌آموزان — مرحله ۳: جزئیات و عملیات */}
      {statusFilter === 'all' && !search.trim() && canManage ? (
        <GroupGrid
          groups={(['overdue', 'pending', 'partial', 'paid', 'waived'] as FeeStatus[]).map((k) => ({
            id: k,
            title: STATUS_LABEL[k],
            count: allRows.filter((r) => r.status === k).length,
            icon: k === 'overdue' ? AlertTriangle : k === 'paid' ? CheckCircle2 : Receipt,
          }))}
          onSelect={(id) => setStatusFilter(id as FeeStatus)}
          countLabel="مورد"
        />
      ) : (
        <div>
          {canManage && !search.trim() && (
            <DrillBack
              title={statusFilter === 'all' ? 'همه موارد' : STATUS_LABEL[statusFilter]}
              backLabel="همه وضعیت‌ها"
              onBack={() => setStatusFilter('all')}
              count={rows.length}
              countLabel="مورد"
            />
          )}
          {pg.pageItems.length === 0 ? (
            <EmptyBox text="موردی ثبت نشده است." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
              {pg.pageItems.map(({ fee, paid, remaining, status }) => {
                const st = students.find((s) => s.id === fee.studentId);
                return (
                  <ExpandableCard
                    key={fee.id}
                    defaultOpen={!canManage && remaining > 0}
                    avatar={<InitialAvatar name={fee.studentName} />}
                    title={fee.studentName}
                    subtitle={`${fee.title} · مانده ${fmt(remaining)} تومان`}
                    badge={<span className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>}
                  >
                    <DetailRow label="واحد">{fee.unitName}</DetailRow>
                    <DetailRow label="مبلغ"><span className="font-mono">{fmt(fee.amount)}</span> تومان</DetailRow>
                    <DetailRow label="پرداخت‌شده"><span className="font-mono text-emerald-700">{fmt(paid)}</span> تومان</DetailRow>
                    <DetailRow label="باقی‌مانده"><span className="font-mono text-amber-700">{fmt(remaining)}</span> تومان</DetailRow>
                    <DetailRow label="سررسید"><span className="font-mono">{fee.dueDate}</span></DetailRow>
                        {pendingPayments(fee).map((p) => (
                          <div key={p.id} className="mt-1.5 p-1.5 rounded-lg bg-amber-50 border border-amber-200 text-[10px] text-amber-900 space-y-1">
                            <p>
                              کارت‌به‌کارت منتظر تأیید: {fmt(p.amount)} تومان
                              {p.receiptNumber ? ` (پیگیری ${p.receiptNumber})` : ''}
                            </p>
                            {canManage && p.receiptFileId && (
                              <button type="button" onClick={() => void downloadStoredFile(p.receiptFileId!, `receipt-${fee.studentName}`)} className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-bold">دریافت فیش</button>
                            )}
                            {canManage && (
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => confirmFeePayment(fee.id, p.id, true)}
                                  className="px-2 py-0.5 rounded bg-emerald-600 text-white font-bold"
                                >
                                  تأیید
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (window.confirm('این پرداخت رد شود؟')) confirmFeePayment(fee.id, p.id, false);
                                  }}
                                  className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold"
                                >
                                  رد
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                    {canManage && (
                          <div className="flex flex-wrap items-center gap-1 pt-1">
                            {remaining > 0 && (
                              <button
                                onClick={() => openPay(fee)}
                                title="ثبت پرداخت"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50"
                              >
                                <CreditCard className="w-4 h-4" />
                              </button>
                            )}
                            {status === 'overdue' && st?.parentEmail && isNotifyEmailConfigured() && (
                              <button
                                onClick={() => handleRemind(fee, remaining)}
                                title="یادآوری ایمیلی به ولی"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-sky-700 hover:bg-sky-50"
                              >
                                <Mail className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => openEdit(fee)}
                              title="ویرایش"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-teal-800 hover:bg-teal-50"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                if (window.confirm(fee.waived ? 'بخشودگی لغو شود؟' : 'این مبلغ بخشوده شود؟'))
                                  updateStudentFee(fee.id, { waived: !fee.waived });
                              }}
                              title={fee.waived ? 'لغو بخشودگی' : 'بخشودگی'}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-700 hover:bg-amber-50"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                if (window.confirm('این مورد و پرداخت‌های آن حذف شود؟')) deleteStudentFee(fee.id);
                              }}
                              title="حذف"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                    )}
                  </ExpandableCard>
                );
              })}
            </div>
          )}
          {rows.length > 10 && (
            <div className="mt-3 bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <Pagination {...pg} onChange={pg.setPage} />
            </div>
          )}
        </div>
      )}

      {/* مودال تعریف */}
      {isFeeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">تعریف مبلغ شهریه یا همیاری</h3>
              <button onClick={() => setIsFeeModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateFee} className="p-6 space-y-4">
              <div className="flex gap-2">
                {(['single', 'bulk'] as const).map((m) => (
                  <button
                    type="button"
                    key={m}
                    onClick={() => setMode(m)}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold ${
                      mode === m ? 'bg-teal-800 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {m === 'single' ? 'یک دانش‌آموز' : 'گروهی (چند دانش‌آموز)'}
                  </button>
                ))}
              </div>

              {mode === 'single' ? (
                <select
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  {activeScoped.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} — {s.unitName}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={bulkClassId}
                  onChange={(e) => setBulkClassId(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="all">همه دانش‌آموزان فعال ({activeScoped.length.toLocaleString('fa-IR')} نفر)</option>
                  {scopedClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      فقط کلاس: {c.title}
                    </option>
                  ))}
                </select>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">عنوان *</label>
                <SelectWithOther
                  value={title}
                  onChange={setTitle}
                  options={optionLists.feeTitles}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">مبلغ (تومان) *</label>
                  <MoneyInput value={amount} onChange={setAmount} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">سررسید</label>
                  <JalaliDateInput value={dueDate} onChange={setDueDate} />
                </div>
              </div>

              {feeError && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">{feeError}</p>}

              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setIsFeeModal(false)} className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg">
                  انصراف
                </button>
                <button type="submit" className="px-5 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700">
                  ثبت
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* مودال پرداخت */}
      {payFee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">ثبت پرداخت: {payFee.studentName}</h3>
              <button onClick={() => setPayFee(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handlePay} className="p-6 space-y-4">
              <p className="text-xs text-slate-600">
                {payFee.title} — باقی‌مانده: <strong>{fmt(calc(payFee).remaining)}</strong> تومان
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">مبلغ پرداخت *</label>
                  <MoneyInput value={payAmount} onChange={setPayAmount} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">تاریخ</label>
                  <JalaliDateInput value={payDate} onChange={setPayDate} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">روش پرداخت</label>
                <SelectWithOther
                  value={payMethod}
                  onChange={setPayMethod}
                  options={optionLists.paymentMethods}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">شماره رسید (اختیاری)</label>
                <input
                  value={payReceipt}
                  onChange={(e) => setPayReceipt(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 font-mono"
                  dir="ltr"
                />
              </div>
              {payError && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">{payError}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPayFee(null)} className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg">
                  انصراف
                </button>
                <button type="submit" className="px-5 py-2 bg-emerald-700 text-white rounded-lg text-xs font-bold hover:bg-emerald-800">
                  ثبت پرداخت
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* مودال ویرایش */}
      {editFee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">ویرایش: {editFee.studentName}</h3>
              <button onClick={() => setEditFee(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEdit} className="p-6 space-y-4">
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
              />
              <div className="grid grid-cols-2 gap-3">
                <MoneyInput value={editAmount} onChange={setEditAmount} />
                <JalaliDateInput value={editDue} onChange={setEditDue} />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEditFee(null)} className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg">
                  انصراف
                </button>
                <button type="submit" className="px-5 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700">
                  ذخیره
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
