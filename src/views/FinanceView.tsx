/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MoneyInput } from '../components/common/MoneyInput';
import { GroupGrid, DrillBack, ExpandableCard, DetailRow, EmptyBox, SearchBox, DrillGroup } from '../components/common/DrillDown';
import React, { useState } from 'react';
import { PageIcon } from '../components/common/PageKit';
import { ExportMenu } from '../components/common/ExportMenu';
import { useAppStore } from '../store';
import { printReport } from '../utils/pdfReport';
import { exportExcel } from '../utils/exportUtils';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import { todayJalaliText } from '../utils/dates';
import { FinancialRecord } from '../types';
import { SelectWithOther } from '../components/common/SelectWithOther';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  Search,
  Filter,
  FileText,
  DollarSign,
  X,
  Building2,
  Edit2,
  Trash2,
  AlertTriangle,
  Printer,
  FileSpreadsheet,
} from 'lucide-react';

export const FinanceView: React.FC = () => {
  const {
    finances,
    orgNodes,
    addFinancialRecord,
    updateFinancialRecord,
    deleteFinancialRecord,
    optionLists,
    currentUser,
  } = useAppStore();

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all');
  const [selectedUnit, setSelectedUnit] = useState<string>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FinancialRecord | null>(null);

  // Form states for New Financial Transaction
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState<number>(1000000);
  const categoryOptions = optionLists.financeCategories;
  const [category, setCategory] = useState(optionLists.financeCategories[0]?.value || '');
  const [unitId, setUnitId] = useState(orgNodes.find((n) => n.type === 'unit')?.id || '');
  const [date, setDate] = useState(todayJalaliText());
  const [receiptNumber, setReceiptNumber] = useState(`REC-${Math.floor(10000 + Math.random() * 90000)}`);
  const [notes, setNotes] = useState('');

  const unitsList = orgNodes.filter((n) => n.type === 'unit' && n.active);

  // Filter based on user role and filters
  const filteredFinances = finances.filter((rec) => {
    if (currentUser.role === 'unit_manager' && currentUser.unitId && rec.unitId !== currentUser.unitId) {
      return false;
    }
    if (filterType !== 'all' && rec.type !== filterType) return false;
    if (selectedUnit !== 'all' && rec.unitId !== selectedUnit) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        rec.title.toLowerCase().includes(q) ||
        rec.category.toLowerCase().includes(q) ||
        (rec.receiptNumber && rec.receiptNumber.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const isUnitMgr = currentUser.role === 'unit_manager';
  const roleFinances = finances.filter((r) => !isUnitMgr || r.unitId === currentUser.unitId);
  const finGroups: DrillGroup[] = isUnitMgr
    ? [
        { id: 'income', title: 'دریافتی‌ها (درآمد)', count: roleFinances.filter((r) => r.type === 'income').length, icon: TrendingUp },
        { id: 'expense', title: 'پرداختی‌ها (هزینه)', count: roleFinances.filter((r) => r.type === 'expense').length, icon: TrendingDown },
      ]
    : unitsList.map((u) => ({ id: u.id, title: u.title, count: roleFinances.filter((r) => r.unitId === u.id).length }));
  const showFinGroups = !search.trim() && (isUnitMgr ? filterType === 'all' : selectedUnit === 'all');
  const pickFinGroup = (id: string) => (isUnitMgr ? setFilterType(id as 'income' | 'expense') : setSelectedUnit(id));

  // کارت‌های جمع همیشه کل واحد (یا واحد انتخاب‌شده شاخه) را نشان می‌دهند، نه فقط نوع انتخاب‌شده
  const totalsBase = finances.filter(
    (rec) =>
      (currentUser.role !== 'unit_manager' || rec.unitId === currentUser.unitId) && (selectedUnit === 'all' || rec.unitId === selectedUnit)
  );
  const totalIncome = totalsBase
    .filter((f) => f.type === 'income')
    .reduce((sum, f) => sum + f.amount, 0);

  const totalExpense = totalsBase
    .filter((f) => f.type === 'expense')
    .reduce((sum, f) => sum + f.amount, 0);

  const netBalance = totalIncome - totalExpense;

  const resetForm = () => {
    setType('expense');
    setTitle('');
    setAmount(1000000);
    setCategory(categoryOptions[0]?.value || '');
    setDate(todayJalaliText());
    setReceiptNumber(`REC-${Math.floor(10000 + Math.random() * 90000)}`);
    setNotes('');
  };

  const openCreate = () => {
    resetForm();
    setEditingId(null);
    setIsAddModalOpen(true);
  };

  const openEdit = (rec: FinancialRecord) => {
    setEditingId(rec.id);
    setType(rec.type);
    setTitle(rec.title);
    setAmount(rec.amount);
    setCategory(rec.category);
    setUnitId(rec.unitId);
    setDate(rec.date);
    setReceiptNumber(rec.receiptNumber || '');
    setNotes(rec.notes || '');
    setIsAddModalOpen(true);
  };

  const closeModal = () => {
    setIsAddModalOpen(false);
    setEditingId(null);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || amount <= 0) return;

    const unit = orgNodes.find((n) => n.id === unitId);
    const payload = {
      type,
      title,
      amount: Number(amount),
      category,
      unitId,
      unitName: unit ? unit.title : 'واحد نامشخص',
      date,
      receiptNumber,
      notes,
    };

    if (editingId) {
      updateFinancialRecord(editingId, payload);
    } else {
      addFinancialRecord(payload);
    }

    closeModal();
    resetForm();
  };

  const handleConfirmDelete = () => {
    if (deleteTarget) {
      deleteFinancialRecord(deleteTarget.id);
      setDeleteTarget(null);
    }
  };

  // فقط مسئول شاخه دانش‌آموزی و مدیر واحد به امور مالی دسترسی دارند
  // و امکان ثبت، ویرایش و حذف سند را دارند.
  const finRows = () =>
    filteredFinances.map((rec) => [
      rec.date,
      rec.type === 'income' ? 'درآمد' : 'هزینه',
      rec.title,
      categoryOptions.find((c) => c.value === rec.category)?.label || rec.category,
      rec.unitName,
      rec.receiptNumber || '',
      rec.amount.toLocaleString('fa-IR'),
    ]);

  const handlePdf = () =>
    printReport({
      title: 'گزارش مالی (درآمد و هزینه)',
      author: currentUser.fullName,
      cards: [
        { label: 'جمع درآمد (تومان)', value: totalIncome.toLocaleString('fa-IR') },
        { label: 'جمع هزینه (تومان)', value: totalExpense.toLocaleString('fa-IR') },
        { label: 'مانده (تومان)', value: netBalance.toLocaleString('fa-IR') },
      ],
      sections: [{ columns: ['تاریخ', 'نوع', 'عنوان سند', 'سرفصل', 'واحد', 'شماره رسید', 'مبلغ (تومان)'], rows: finRows() }],
      signatures: ['مسئول مالی', currentUser.role === 'branch_lead' ? 'مسئول شاخه دانش‌آموزی' : 'مدیر واحد'],
    });

  const handleExcel = () =>
    exportExcel('finance_report', 'گزارش مالی', ['تاریخ', 'نوع', 'عنوان سند', 'سرفصل', 'واحد', 'شماره رسید', 'مبلغ (تومان)'], finRows());

  const canAdd = ['unit_manager', 'branch_lead'].includes(currentUser.role);
  const canManageDocs = canAdd;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <h1 className="text-lg font-bold text-slate-900">امور مالی ساده (دفتر درآمد و هزینه)</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            ثبت دریافت‌های شهریه، سرانه‌های ستادی، کمک‌های مردمی و فاکتورهای هزینه‌کرد به تومان.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <ExportMenu onExcel={handleExcel} onPdf={handlePdf} disabled={filteredFinances.length === 0} />
          {canAdd && (
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            ثبت سند مالی جدید
          </button>
        )}
        </div>
      </div>

      {/* Financial Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-medium">مجموع درآمدها و واریزی‌ها</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <span className="text-2xl font-black text-emerald-700 font-mono tabular-nums">
            {totalIncome.toLocaleString()}
          </span>
          <span className="text-xs text-slate-400 mr-1.5">تومان</span>
        </div>

        <div className="bg-white p-4.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-medium">مجموع هزینه‌ها و پرداخت‌ها</span>
            <TrendingDown className="w-4 h-4 text-rose-600" />
          </div>
          <span className="text-2xl font-black text-rose-700 font-mono tabular-nums">
            {totalExpense.toLocaleString()}
          </span>
          <span className="text-xs text-slate-400 mr-1.5">تومان</span>
        </div>

        <div className="bg-white p-4.5 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-medium">مانده خالص صندوق</span>
            <Wallet className="w-4 h-4 text-teal-700" />
          </div>
          <span
            className={`text-2xl font-black font-mono tabular-nums ${
              netBalance >= 0 ? 'text-teal-900' : 'text-rose-600'
            }`}
          >
            {netBalance.toLocaleString()}
          </span>
          <span className="text-xs text-slate-400 mr-1.5">تومان</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="جست‌وجوی سند با عنوان، سرفصل یا شماره پیگیری..." />
      </div>

      {/* مرحله ۱: واحدها (شاخه) یا درآمد/هزینه (مدیر واحد) — مرحله ۲: عنوان اسناد — مرحله ۳: جزئیات */}
      {showFinGroups ? (
        <GroupGrid groups={finGroups} onSelect={pickFinGroup} countLabel="سند" />
      ) : (
        <div>
          {!search.trim() && (
            <DrillBack
              title={finGroups.find((g) => g.id === (isUnitMgr ? filterType : selectedUnit))?.title || ''}
              backLabel={isUnitMgr ? 'بازگشت' : 'همه واحدها'}
              onBack={() => (isUnitMgr ? setFilterType('all') : setSelectedUnit('all'))}
              count={filteredFinances.length}
              countLabel="سند"
            />
          )}
          {filteredFinances.length === 0 && <EmptyBox text="سند مالی ثبت‌شده‌ای یافت نشد." />}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
            {filteredFinances.map((rec) => (
              <ExpandableCard
                key={rec.id}
                avatar={
                  <span
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      rec.type === 'income' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {rec.type === 'income' ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
                  </span>
                }
                title={rec.title}
                subtitle={
                  <span>
                    {rec.date} ·{' '}
                    <span className={`font-mono font-bold ${rec.type === 'income' ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {rec.type === 'income' ? '+' : '-'} {rec.amount.toLocaleString()}
                    </span>{' '}
                    تومان
                  </span>
                }
                actions={
                  canManageDocs ? (
                    <>
                      <button type="button" onClick={() => openEdit(rec)} title="ویرایش سند" className="p-1.5 rounded-lg text-slate-500 hover:text-teal-800 hover:bg-teal-50">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => setDeleteTarget(rec)} title="حذف سند" className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  ) : undefined
                }
              >
                <DetailRow label="نوع">{rec.type === 'income' ? 'درآمد' : 'هزینه'}</DetailRow>
                <DetailRow label="سرفصل">{categoryOptions.find((c) => c.value === rec.category)?.label || rec.category}</DetailRow>
                <DetailRow label="واحد">{rec.unitName}</DetailRow>
                <DetailRow label="شماره رسید"><span className="font-mono">{rec.receiptNumber || '—'}</span></DetailRow>
                {rec.notes && <DetailRow label="توضیح">{rec.notes}</DetailRow>}
              </ExpandableCard>
            ))}
          </div>
        </div>
      )}

      {/* Add Financial Transaction Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingId ? 'ویرایش سند مالی' : 'ثبت سند درآمد یا هزینه جدید'}
              </h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setType('expense')}
                  className={`py-1.5 text-xs font-bold rounded-md transition-colors ${
                    type === 'expense' ? 'bg-white text-rose-700 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  ثبت هزینه / پرداخت
                </button>
                <button
                  type="button"
                  onClick={() => setType('income')}
                  className={`py-1.5 text-xs font-bold rounded-md transition-colors ${
                    type === 'income' ? 'bg-white text-emerald-700 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  ثبت درآمد / دریافت
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">عنوان سند / فاکتور *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: خرید قطعات الکترونیک برای آزمایشگاه"
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">مبلغ به تومان *</label>
                  <MoneyInput value={amount} onChange={setAmount} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">سرفصل مالی</label>
                  <SelectWithOther
                    value={category}
                    onChange={setCategory}
                    options={categoryOptions}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">تاریخ سند</label>
                <JalaliDateInput value={date} onChange={setDate} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">واحد مربوطه</label>
                  <select
                    value={unitId}
                    onChange={(e) => setUnitId(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                  >
                    {unitsList.map((u) => (
                      <option key={u.id} value={u.id}>{u.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">شماره رسید / چک</label>
                  <input
                    type="text"
                    value={receiptNumber}
                    onChange={(e) => setReceiptNumber(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">توضیحات و مستندات</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="شماره فاکتور، نام فروشنده یا علت پرداخت..."
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700"
                >
                  {editingId ? 'ذخیره تغییرات' : 'ثبت سند مالی'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="p-6 space-y-3">
              <div className="flex items-center gap-2 text-rose-700">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="text-sm font-bold">حذف سند مالی</h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                آیا از حذف سند «{deleteTarget.title}» به مبلغ {deleteTarget.amount.toLocaleString()} تومان مطمئن هستید؟
                این عملیات قابل بازگشت نیست و در سوابق سامانه ثبت می‌شود.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 px-6 py-3 bg-slate-50 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-rose-700 text-white rounded-lg text-xs font-bold hover:bg-rose-800"
              >
                حذف سند
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
