/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ExpandableCard, DetailRow } from '../components/common/DrillDown';
import React, { useEffect, useRef, useState } from 'react';
import { PageIcon } from '../components/common/PageKit';
import { useAppStore } from '../store';
import { SelectWithOther } from '../components/common/SelectWithOther';
import { AddressPicker } from '../components/common/AddressPicker';
import { DEFAULT_CITY, DEFAULT_PROVINCE } from '../data/defaultOptionLists';
import { OrgNode, OrgNodeType } from '../types';
import {
  Network,
  Building2,
  Plus,
  Edit2,
  Trash2,
  ChevronRight,
  ChevronDown,
  MapPin,
  Phone,
  User,
  CheckCircle2,
  XCircle,
  FolderTree,
} from 'lucide-react';
import { BranchLeadPanel } from '../components/org/BranchLeadPanel';

export const OrgStructureView: React.FC = () => {
  const {
    orgNodes,
    addOrgNode,
    updateOrgNode,
    deleteOrgNode,
    currentUser,
    createUserAccount,
    updateUserProfile,
    optionLists,
    users,
    deleteUserAccount,
    syncStatus,
    students,
    classes,
  } = useAppStore();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingNode, setEditingNode] = useState<OrgNode | null>(null);
  const [openNodes, setOpenNodes] = useState<Record<string, boolean>>({});

  // Form state
  const [title, setTitle] = useState('');
  const [type, setType] = useState<OrgNodeType>('unit');
  const [managerName, setManagerName] = useState('');
  const [province, setProvince] = useState(DEFAULT_PROVINCE);
  const [city, setCity] = useState(DEFAULT_CITY);
  const [locality, setLocality] = useState('');
  const [address, setAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [notes, setNotes] = useState('');
  // حساب کاربری مدیر واحد (فقط هنگام تعریف واحد جدید)
  const [managerMode, setManagerMode] = useState<'keep' | 'existing' | 'new'>('new');
  const [existingManagerId, setExistingManagerId] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [mgrNationalId, setMgrNationalId] = useState('');
  const [mgrPhone, setMgrPhone] = useState('');
  const [mgrEmail, setMgrEmail] = useState('');
  const [mgrTempPass, setMgrTempPass] = useState('');
  const [formError, setFormError] = useState('');

  // سلسله‌مراتب: مسئول فنی ← معاونت اجتماعی ← مسئول شاخه دانش‌آموزی ← مدیران واحد
  // معاونت اجتماعی: نام معاونت و شاخه را ویرایش و مسئول شاخه را تعیین می‌کند
  // مسئول شاخه: واحدها و مدیرانشان را تعریف، تغییر یا حذف می‌کند
  const isDeputy = currentUser.role === 'social_deputy';
  const isBranchLead = currentUser.role === 'branch_lead';
  const canManage = isBranchLead || isDeputy;
  const canEditNode = (n: OrgNode) => (isBranchLead && n.type === 'unit') || (isDeputy && n.type !== 'unit');

  // ساختار ثابت: معاونت اجتماعی ← شاخه دانش‌آموزی ← واحدها؛ بالادست خودکار تعیین می‌شود
  const deputyNode = orgNodes.find((n) => n.type === 'deputy');
  const branchNode = orgNodes.find((n) => n.type === 'branch');
  const autoParentId = (t: OrgNodeType): string | null =>
    t === 'unit' ? branchNode?.id || null : t === 'branch' ? deputyNode?.id || null : null;
  // معاونت و شاخه هر کدام فقط یکی‌اند؛ هنگام ویرایش نوع عوض نمی‌شود
  // ترتیب ساخت: اول معاونت، بعد شاخه، بعد واحدها
  const newNodeType: OrgNodeType | null = isBranchLead && branchNode ? 'unit' : null;

  // دو بخش بالایی ساختار ثابت‌اند و اگر وجود نداشته باشند خودکار ساخته می‌شوند
  const seeded = useRef(false);
  useEffect(() => {
    // فقط پس از دریافت کامل اطلاعات از سرور (تا گره تکراری ساخته نشود)
    if (seeded.current || !canManage || !syncStatus.lastSyncAt) return;
    if (deputyNode && branchNode) {
      // ترمیم: شاخه همیشه زیر معاونت است
      if (branchNode.parentId !== deputyNode.id) {
        seeded.current = true;
        updateOrgNode(branchNode.id, { parentId: deputyNode.id });
      }
      return;
    }
    seeded.current = true;
    const deputy =
      deputyNode ||
      addOrgNode({
        title: 'معاونت اجتماعی',
        type: 'deputy',
        parentId: null,
        managerId: isDeputy ? currentUser.id : undefined,
        managerName: isDeputy ? currentUser.fullName : '',
        province: DEFAULT_PROVINCE,
        city: DEFAULT_CITY,
        studentCount: 0,
        classesCount: 0,
        active: true,
      });
    if (!branchNode) {
      addOrgNode({
        title: 'شاخه دانش‌آموزی',
        type: 'branch',
        parentId: deputy.id,
        managerId: isBranchLead ? currentUser.id : undefined,
        managerName: isBranchLead ? currentUser.fullName : '',
        province: DEFAULT_PROVINCE,
        city: DEFAULT_CITY,
        studentCount: 0,
        classesCount: 0,
        active: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManage, deputyNode, branchNode, syncStatus.lastSyncAt]);
  const typeChoices: OrgNodeType[] = editingNode ? [editingNode.type] : newNodeType ? [newNodeType] : [];

  const handleOpenAdd = () => {
    setTitle('');
    setType(newNodeType || 'unit');
    setManagerName('');
    setProvince(DEFAULT_PROVINCE);
    setCity(DEFAULT_CITY);
    setLocality('');
    setAddress('');
    setContactPhone('');
    setNotes('');
    setManagerMode('new');
    setExistingManagerId('');
    setIsActive(true);
    setMgrNationalId('');
    setMgrPhone('');
    setMgrEmail('');
    setMgrTempPass('');
    setFormError('');
    setEditingNode(null);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (node: OrgNode) => {
    setEditingNode(node);
    setTitle(node.title);
    setType(node.type);
    setManagerName(node.managerName || '');
    setProvince(node.province || '');
    setCity(node.city || '');
    setLocality(node.locality || '');
    setAddress(node.address || '');
    setContactPhone(node.contactPhone || '');
    setNotes(node.notes || '');
    setManagerMode('keep');
    setExistingManagerId(node.managerId || '');
    setIsActive(node.active);
    setMgrNationalId('');
    setMgrPhone('');
    setMgrEmail('');
    setMgrTempPass('');
    setFormError('');
    setIsAddModalOpen(true);
  };

  // مدیرانی که می‌توان برای این واحد انتخاب کرد: بدون واحد، یا همین واحد
  const candidateManagers = users.filter(
    (u) => u.role === 'unit_manager' && u.status === 'active' && (!u.unitId || (editingNode && u.unitId === editingNode.id))
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !canManage || (editingNode && !canEditNode(editingNode))) return;
    setFormError('');

    const isUnit = type === 'unit';
    let newManagerId: string | undefined;
    let newManagerName = managerName;

    if (isUnit && managerMode === 'existing') {
      const u = users.find((x) => x.id === existingManagerId);
      if (!u) {
        setFormError('مدیر واحد را از فهرست انتخاب کنید.');
        return;
      }
      newManagerId = u.id;
      newManagerName = u.fullName;
    } else if (isUnit && managerMode === 'new') {
      if (!managerName.trim()) {
        setFormError('نام مدیر را وارد کنید.');
        return;
      }
      const acc = await createUserAccount({
        fullName: managerName,
        nationalId: mgrNationalId,
        phone: mgrPhone,
        email: mgrEmail,
        role: 'unit_manager',
        tempPassword: mgrTempPass,
      });
      if (!acc.success || !acc.user) {
        setFormError(acc.message);
        return;
      }
      newManagerId = acc.user.id;
      newManagerName = acc.user.fullName;
    }

    if (editingNode) {
      updateOrgNode(editingNode.id, {
        title,
        type,
        parentId: autoParentId(type),
        managerId: newManagerId ?? editingNode.managerId,
        managerName: newManagerId ? newManagerName : isUnit ? editingNode.managerName : managerName,
        province,
        city,
        locality,
        address,
        contactPhone,
        notes,
        active: isActive,
      });
      if (newManagerId) {
        // مدیر قبلی دیگر به این واحد دسترسی ندارد
        if (editingNode.managerId && editingNode.managerId !== newManagerId) {
          await updateUserProfile(editingNode.managerId, { unitId: undefined, unitName: undefined });
        }
        const r = await updateUserProfile(newManagerId, { unitId: editingNode.id, unitName: title });
        if (!r.success) alert('اتصال مدیر به واحد ناموفق بود: ' + r.message);
      } else if (editingNode.managerId && title !== editingNode.title) {
        updateUserProfile(editingNode.managerId, { unitName: title });
      }
    } else {
      const node = addOrgNode({
        title,
        type,
        parentId: autoParentId(type),
        managerId: newManagerId,
        managerName: newManagerName,
        province,
        city,
        locality,
        address,
        contactPhone,
        studentCount: 0,
        classesCount: 0,
        active: isActive,
        notes,
      });
      if (newManagerId) {
        const r = await updateUserProfile(newManagerId, { unitId: node.id, unitName: node.title });
        if (!r.success) alert('اتصال مدیر به واحد ناموفق بود: ' + r.message);
      }
    }

    setIsAddModalOpen(false);
  };

  const handleDeleteUnit = (node: OrgNode) => {
    const studentCount = students.filter((st) => st.unitId === node.id).length;
    const classCount = classes.filter((c) => c.unitId === node.id).length;
    const childCount = orgNodes.filter((n) => n.parentId === node.id).length;
    if (studentCount || classCount || childCount) {
      const parts = [
        studentCount ? `${studentCount.toLocaleString('fa-IR')} دانش‌آموز` : '',
        classCount ? `${classCount.toLocaleString('fa-IR')} کلاس` : '',
        childCount ? `${childCount.toLocaleString('fa-IR')} زیرمجموعه` : '',
      ].filter(Boolean);
      alert(
        `واحد «${node.title}» قابل حذف نیست چون ${parts.join('، ')} دارد.\nابتدا آن‌ها را منتقل کنید، یا به‌جای حذف، واحد را «غیرفعال» کنید.`
      );
      return;
    }
    if (confirm(`آیا از حذف کامل واحد «${node.title}» اطمینان دارید؟`)) {
      deleteOrgNode(node.id);
      if (node.managerId) updateUserProfile(node.managerId, { unitId: undefined, unitName: undefined });
    }
  };

  const typeLabels: Record<OrgNodeType, string> = {
    deputy: 'معاونت اجتماعی',
    branch: 'شاخه دانش‌آموزی',
    zone: 'حوزه / لایه منطقه‌ای',
    unit: 'واحد اجرایی تربیتی',
  };

  // درخت مرحله‌ای: هر گره فقط نام و نوع؛ مشخصات با «مشخصات کامل»؛ زیرمجموعه‌ها با دکمه جدا باز می‌شوند
  const toggleNode = (id: string) => setOpenNodes((o) => ({ ...o, [id]: !o[id] }));
  const renderTree = (nodeId: string | null = null, depth = 0) => {
    // ریشه‌ها: بدون بالادست، یا بالادستِ نامعتبر (حذف‌شده یا خودش) تا هیچ بخشی از دید پنهان نماند
    const isRoot = (n: OrgNode) => !n.parentId || n.parentId === n.id || !orgNodes.some((x) => x.id === n.parentId);
    const children = orgNodes.filter((n) => (nodeId === null ? isRoot(n) : n.parentId === nodeId && n.id !== nodeId));
    if (children.length === 0) return null;

    return (
      <div className={`space-y-2.5 ${depth > 0 ? 'pr-4 md:pr-6 border-r-2 border-teal-100 mt-2.5' : ''}`}>
        {children.map((node) => {
          const subCount = orgNodes.filter((n) => n.parentId === node.id).length;
          const childrenOpen = openNodes[node.id] ?? depth === 0;
          return (
            <div key={node.id}>
              <ExpandableCard
                avatar={
                  <span
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                      node.type === 'unit' ? 'bg-emerald-100 text-emerald-700' : 'bg-teal-100 text-teal-800'
                    }`}
                  >
                    <Building2 className="w-5 h-5" />
                  </span>
                }
                title={node.title}
                subtitle={`${typeLabels[node.type]}${node.managerName ? ` · ${node.managerName}` : ''}`}
                badge={
                  !node.active ? (
                    <span className="px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[11px] font-bold shrink-0">غیرفعال</span>
                  ) : null
                }
                actions={
                  subCount > 0 ? (
                    <button
                      onClick={() => toggleNode(node.id)}
                      className="tap inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold text-teal-700 hover:bg-teal-50"
                      aria-expanded={childrenOpen}
                    >
                      زیرمجموعه ({subCount.toLocaleString('fa-IR')})
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${childrenOpen ? 'rotate-180' : ''}`} />
                    </button>
                  ) : undefined
                }
              >
                {node.managerName && (
                  <DetailRow label="مسئول">
                    <span className="inline-flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      {node.managerName}
                    </span>
                  </DetailRow>
                )}
                {isBranchLead && node.type === 'unit' && node.managerId && (() => {
                  const mgr = users.find((u) => u.id === node.managerId);
                  if (!mgr) return null;
                  const active = mgr.status === 'active';
                  return (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-slate-500">حساب مدیر: {active ? 'فعال' : 'غیرفعال'}</span>
                      <button
                        onClick={async () => {
                          const r = await updateUserProfile(mgr.id, { status: active ? 'inactive' : 'active' });
                          if (!r.success) alert(r.message);
                        }}
                        className={`tap px-2 py-1 rounded-lg text-[11px] font-bold ${active ? 'text-rose-700 hover:bg-rose-50' : 'text-emerald-700 hover:bg-emerald-50'}`}
                      >
                        {active ? 'غیرفعال کردن مدیر' : 'فعال کردن مدیر'}
                      </button>
                      <button
                        onClick={async () => {
                          if (!confirm(`حساب مدیر «${mgr.fullName}» به‌طور کامل حذف شود؟ این کار برگشت‌پذیر نیست.`)) return;
                          const r = await deleteUserAccount(mgr.id);
                          if (!r.success) return alert(r.message);
                          updateOrgNode(node.id, { managerId: undefined, managerName: '' });
                        }}
                        className="tap px-2 py-1 rounded-lg text-[11px] font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        حذف حساب مدیر
                      </button>
                    </div>
                  );
                })()}
                {(node.province || node.city) && (
                  <DetailRow label="موقعیت">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {[node.province, node.city, node.locality].filter(Boolean).join(' - ')}
                    </span>
                  </DetailRow>
                )}
                {node.contactPhone && (
                  <DetailRow label="تلفن">
                    <span dir="ltr" className="font-mono inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      {node.contactPhone}
                    </span>
                  </DetailRow>
                )}
                {node.notes && <p className="bg-slate-50 p-2 rounded-lg border border-slate-100">{node.notes}</p>}
                {canEditNode(node) && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <button onClick={() => handleOpenEdit(node)} className="tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-800 font-bold hover:bg-teal-100">
                      <Edit2 className="w-3.5 h-3.5" />
                      ویرایش
                    </button>
                    <button
                      onClick={() => updateOrgNode(node.id, { active: !node.active })}
                      className={`tap px-2.5 py-1.5 rounded-lg font-bold ${node.active ? 'bg-rose-50 text-rose-700 hover:bg-rose-100' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}`}
                    >
                      {node.active ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                    </button>
                    {node.type === 'unit' && (
                      <button onClick={() => handleDeleteUnit(node)} className="tap inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-600 font-bold hover:bg-rose-50 hover:text-rose-700">
                        <Trash2 className="w-3.5 h-3.5" />
                        حذف
                      </button>
                    )}
                  </div>
                )}
              </ExpandableCard>
              {childrenOpen && renderTree(node.id, depth + 1)}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <h1 className="text-lg font-bold text-slate-900">ساختار سازمانی و مدیریت واحدها</h1>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
            معاونت اجتماعی ← شاخه دانش‌آموزی ← واحدهای اجرایی تربیتی (هر واحد با مدیر خودش).
          </p>
        </div>

        {canManage && newNodeType && (
          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-2 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            افزودن واحد اجرایی
          </button>
        )}
      </div>

      {currentUser.role === 'social_deputy' && <BranchLeadPanel />}

      {/* Tree Visualization Container */}
      <div>
        {renderTree(null)}
      </div>

      {/* Add / Edit Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                {editingNode ? 'ویرایش بخش سازمانی' : 'تعریف بخش یا واحد سازمانی جدید'}
              </h3>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  عنوان بخش یا واحد *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: واحد کنخ"
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">نوع بخش سازمانی</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as OrgNodeType)}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-teal-700 bg-white"
                >
                  {typeChoices.map((t) => (
                    <option key={t} value={t}>
                      {typeLabels[t]}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  {type === 'unit'
                    ? `زیر نظر ${branchNode?.title || 'شاخه دانش‌آموزی'}`
                    : type === 'branch'
                      ? `زیر نظر ${deputyNode?.title || 'معاونت اجتماعی'}`
                      : 'بالاترین سطح سازمان'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {type !== 'unit' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">نام مدیر / مسئول</label>
                    <input
                      type="text"
                      value={managerName}
                      onChange={(e) => setManagerName(e.target.value)}
                      placeholder="مثال: آقای احمد کمالی"
                      className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-teal-700"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">شماره تماس ثابت/همراه</label>
                  <input
                    type="text"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="۰۲۱۴۴۰۰۱۲۳۴"
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-teal-700 font-mono"
                  />
                </div>
              </div>

              {type === 'unit' && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
                  <p className="text-xs font-bold text-amber-900">
                    تعیین مدیر واحد
                    {editingNode?.managerName ? ` — مدیر فعلی: ${editingNode.managerName}` : ''}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {([
                      ...(editingNode ? [['keep', 'بدون تغییر']] : [['keep', 'فعلاً بدون مدیر']]),
                      ['existing', 'انتخاب از مدیران موجود'],
                      ['new', 'تعریف مدیر جدید'],
                    ] as [string, string][]).map(([k, label]) => (
                      <button
                        type="button"
                        key={k}
                        onClick={() => setManagerMode(k as 'keep' | 'existing' | 'new')}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold ${
                          managerMode === k ? 'bg-amber-700 text-white' : 'bg-white border border-amber-300 text-amber-900'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {managerMode === 'existing' && (
                    <div>
                      <select
                        value={existingManagerId}
                        onChange={(e) => setExistingManagerId(e.target.value)}
                        className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                      >
                        <option value="">— انتخاب مدیر —</option>
                        {candidateManagers.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.fullName}
                          </option>
                        ))}
                      </select>
                      {candidateManagers.length === 0 && (
                        <p className="text-[11px] text-amber-800 mt-1.5">مدیر آزادی وجود ندارد؛ «تعریف مدیر جدید» را بزنید.</p>
                      )}
                    </div>
                  )}

                  {managerMode === 'new' && (
                    <>
                      <p className="text-[11px] text-amber-900 leading-relaxed">
                        نام کاربری مدیر همان <strong>کد ملی</strong> او است. رمز موقت را به مدیر بدهید؛ او در اولین ورود رمز شخصی خودش را
                        تعیین می‌کند.
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={managerName}
                          onChange={(e) => setManagerName(e.target.value)}
                          placeholder="نام و نام خانوادگی مدیر *"
                          className="text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                        />
                        <input
                          type="text"
                          value={mgrNationalId}
                          onChange={(e) => setMgrNationalId(e.target.value)}
                          placeholder="کد ملی مدیر * (نام کاربری)"
                          className="text-xs p-2.5 rounded-lg border border-slate-300 bg-white font-mono"
                          dir="ltr"
                        />
                        <input
                          type="text"
                          value={mgrPhone}
                          onChange={(e) => setMgrPhone(e.target.value)}
                          placeholder="شماره همراه مدیر"
                          className="text-xs p-2.5 rounded-lg border border-slate-300 bg-white font-mono"
                          dir="ltr"
                        />
                        <input
                          type="email"
                          value={mgrEmail}
                          onChange={(e) => setMgrEmail(e.target.value)}
                          placeholder="ایمیل مدیر (اختیاری؛ اطلاعات تماس)"
                          className="text-xs p-2.5 rounded-lg border border-slate-300 bg-white"
                          dir="ltr"
                        />
                        <input
                          type="text"
                          value={mgrTempPass}
                          onChange={(e) => setMgrTempPass(e.target.value)}
                          placeholder="رمز موقت * (حداقل ۸ نویسه)"
                          className="text-xs p-2.5 rounded-lg border border-slate-300 bg-white font-mono col-span-2"
                          dir="ltr"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                این بخش فعال است (غیرفعال‌ها در فرم‌های ثبت‌نام و فهرست‌ها نمایش داده نمی‌شوند)
              </label>

              {formError && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">{formError}</p>
              )}

              <AddressPicker
                value={{ province, county: city, locality }}
                onChange={(v) => {
                  setProvince(v.province);
                  setCity(v.county);
                  setLocality(v.locality);
                }}
              />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">نشانی پستی دقیق</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="خیابان، کوچه، پلاک"
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">توضیحات و اهداف ویژه واحد</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="رویکرد، مأموریت و ملاحظات..."
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-teal-700"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-800 hover:bg-teal-700 text-white text-xs font-semibold rounded-lg transition-colors shadow-xs"
                >
                  {editingNode ? 'ذخیره تغییرات' : 'ثبت بخش'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
