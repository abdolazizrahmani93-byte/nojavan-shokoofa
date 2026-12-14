/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { exportCsvTextAsExcel } from '../utils/exportUtils';
import { PageIcon } from '../components/common/PageKit';
import { ExportMenu } from '../components/common/ExportMenu';
import { GroupGrid, DrillBack, ExpandableCard, DetailRow, InitialAvatar, EmptyBox, SearchBox } from '../components/common/DrillDown';
import { useAppStore } from '../store';
import { printCsvReport } from '../utils/pdfReport';
import { Coach } from '../types';
import {
  Users,
  Plus,
  Search,
  BookOpen,
  Award,
  Star,
  Building2,
  CheckCircle2,
  X,
  Phone,
  FileSpreadsheet,
  Printer,
  Filter,
} from 'lucide-react';

export const CoachesView: React.FC = () => {
  const { coaches, classes, orgNodes, addCoach, updateCoach, currentUser, createUserAccount, updateUserProfile } = useAppStore();

  const [search, setSearch] = useState('');
  const [selectedUnit, setSelectedUnit] = useState<string>('all');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form states for Add Coach
  const [fullName, setFullName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [phone, setPhone] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [selectedUnitIds, setSelectedUnitIds] = useState<string[]>([]);
  const [certificationsText, setCertificationsText] = useState('مربیگری سطح ۱ منهج شکوفا');
  const [bio, setBio] = useState('');
  const [email, setEmail] = useState('');
  const [tempPassword, setTempPassword] = useState('');
  const [formError, setFormError] = useState('');

  // ثبت مربی جدید فقط و فقط توسط مدیر واحد انجام می‌شود
  const canAddCoach = currentUser.role === 'unit_manager';
  const isSupervisor = currentUser.role === 'branch_lead' || currentUser.role === 'social_deputy' || currentUser.role === 'system_admin';
  const unitsList = orgNodes.filter((n) => n.type === 'unit' && n.active);

  // مدیر واحد فقط یک واحد دارد؛ بقیه اول واحد را انتخاب می‌کنند (جست‌وجو همه واحدها را می‌گردد)
  const showUnitStep = currentUser.role !== 'unit_manager' && selectedUnit === 'all' && !search.trim();

  // مربی عضو واحد است اگر در پرونده‌اش آمده باشد یا در آن واحد کلاس داشته باشد
  const inUnit = (c: Coach, unitId: string) =>
    c.unitIds.includes(unitId) || classes.some((cls) => cls.unitId === unitId && cls.coachIds.includes(c.id));

  const filteredCoaches = coaches.filter((c) => {
    // If unit manager, only show coaches in their unit
    if (currentUser.role === 'unit_manager' && currentUser.unitId && !inUnit(c, currentUser.unitId)) {
      return false;
    }
    // Filter by unit
    if (selectedUnit !== 'all' && !inUnit(c, selectedUnit)) {
      return false;
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.specialty.toLowerCase().includes(q) ||
        c.phone.includes(q)
      );
    }
    return true;
  });

  const handleExportCoachesCsv = (mode: 'csv' | 'pdf' = 'csv') => {
    let csv = 'فهرست و کارنامه مربیان و اساتید راهنمای شبکه نوجوان شکوفا\n\n';
    csv += 'نام و نام خانوادگی,تخصص اصلی,واحدهای آموزشی,تلفن همراه,امتیاز ارزشیابی,وضعیت\n';
    filteredCoaches.forEach((c) => {
      const unitNames = c.unitIds.map((uId) => {
        const found = orgNodes.find((n) => n.id === uId);
        return found ? found.title : uId;
      }).join(' - ');
      const statusText = c.status === 'active' ? 'فعال' : 'غیرفعال';
      csv += `"${c.fullName}","${c.specialty}","${unitNames}","${c.phone}","${c.rating}","${statusText}"\n`;
    });

    if (mode === 'pdf') {
      printCsvReport('فهرست مربیان و اساتید', csv, { author: currentUser.fullName });
      return;
    }
    exportCsvTextAsExcel('coaches_report', 'فهرست مربیان و اساتید', csv);
  };

  const generateTempPassword = () => {
    const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    const buf = new Uint32Array(8);
    crypto.getRandomValues(buf);
    setTempPassword(Array.from(buf).map((n) => chars[n % chars.length]).join(''));
  };

  const handleCreateCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!canAddCoach) return;
    if (!fullName.trim() || !specialty.trim()) return;

    // مدیر واحد فقط برای واحد خودش مربی ثبت می‌کند
    const ownUnit = currentUser.role === 'unit_manager' ? currentUser.unitId : undefined;
    const unitIds =
      ownUnit
        ? [ownUnit]
        : selectedUnitIds.length > 0
        ? selectedUnitIds
        : [unitsList[0]?.id || ''];
    const primaryUnit = orgNodes.find((n) => n.id === unitIds[0]);

    // ابتدا حساب کاربری (نام کاربری = کد ملی، رمز موقت) را می‌سازیم تا در صورت تکراری‌بودن کد ملی مربی ثبت نشود
    const acc = await createUserAccount({
      fullName,
      nationalId,
      phone,
      email,
      role: 'coach',
      unitId: unitIds[0],
      unitName: primaryUnit?.title,
      tempPassword,
    });
    if (!acc.success || !acc.user) {
      setFormError(acc.message);
      return;
    }

    const coach = addCoach({
      fullName,
      nationalId: acc.user.nationalId,
      phone,
      specialty,
      unitIds,
      activeClassIds: [],
      status: 'active',
      rating: 5.0,
      certifications: certificationsText.split('\n').filter((c) => c.trim().length > 0),
      bio,
    });
    const link = await updateUserProfile(acc.user.id, { coachId: coach.id });
    if (!link.success) alert('مربی ثبت شد، اما اتصال حساب کاربری به پرونده مربی ناموفق بود: ' + link.message);

    setIsAddModalOpen(false);
    setFullName('');
    setNationalId('');
    setPhone('');
    setEmail('');
    setTempPassword('');
    setSpecialty('');
    setBio('');
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <h1 className="text-lg font-bold text-slate-900">امور مربیان و اساتید راهنما</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            پرونده مربیگری، ارزیابی شایستگی‌های تربیتی، دوره‌های توانمندسازی و کلاس‌های فعال.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canAddCoach && (
            <button
              onClick={() => {
                // کد ملی و تلفن خالی؛ مقدار ساختگی ممکن بود اشتباهی ذخیره شود
                setNationalId('');
                setPhone('');
                setSelectedUnitIds([currentUser.unitId || unitsList[0]?.id || '']);
                setIsAddModalOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              ثبت مربی جدید
            </button>
          )}

          {isSupervisor && (
            <>
              <ExportMenu onExcel={handleExportCoachesCsv} onPdf={() => handleExportCoachesCsv('pdf')} label="خروجی مربیان" />
            </>
          )}
        </div>
      </div>

      {/* جست‌وجو */}
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="جست‌وجوی مربی با نام، تخصص یا شماره تماس..." />
      </div>

      {/* مرحله ۱: واحدها — مرحله ۲: نام مربیان — مرحله ۳: مشخصات کامل */}
      {showUnitStep ? (
        <GroupGrid
          groups={unitsList.map((u) => ({
            id: u.id,
            title: u.title,
            subtitle: u.managerName ? `مدیر: ${u.managerName}` : undefined,
            count: coaches.filter((c) => inUnit(c, u.id)).length,
          }))}
          onSelect={setSelectedUnit}
          countLabel="مربی"
        />
      ) : (
        <div>
          {currentUser.role !== 'unit_manager' && !search.trim() && (
            <DrillBack
              title={unitsList.find((u) => u.id === selectedUnit)?.title || 'مربیان'}
              onBack={() => setSelectedUnit('all')}
              count={filteredCoaches.length}
              countLabel="مربی"
            />
          )}
          {filteredCoaches.length === 0 ? (
            <EmptyBox text="مربی‌ای پیدا نشد." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
              {filteredCoaches.map((c) => {
                const assignedClasses = classes.filter((cls) => cls.coachIds.includes(c.id));
                const unitNames = c.unitIds.map((id) => unitsList.find((u) => u.id === id)?.title).filter(Boolean).join('، ');
                return (
                  <ExpandableCard
                    key={c.id}
                    avatar={<InitialAvatar name={c.fullName} />}
                    title={c.fullName}
                    subtitle={c.specialty}
                    badge={
                      c.status !== 'active' ? (
                        <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-bold shrink-0">غیرفعال</span>
                      ) : null
                    }
                  >
                    <DetailRow label="شماره تماس">
                      <span dir="ltr" className="font-mono tabular-nums">{c.phone || '—'}</span>
                    </DetailRow>
                    <DetailRow label="واحد">{unitNames || '—'}</DetailRow>
                    <DetailRow label="امتیاز">
                      <span className="inline-flex items-center gap-1 text-amber-700 font-bold">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        {c.rating}
                      </span>
                    </DetailRow>
                    <DetailRow label="کلاس‌های فعال">
                      {assignedClasses.length ? assignedClasses.map((cls) => cls.title).join('، ') : 'ندارد'}
                    </DetailRow>
                    <DetailRow label="وضعیت همکاری">{c.status === 'active' ? 'همکاری فعال' : 'غیرفعال'}</DetailRow>
                    {c.certifications.length > 0 && (
                      <DetailRow label="گواهی‌ها">
                        <span className="flex flex-wrap gap-1.5">
                          {c.certifications.map((cert, idx) => (
                            <span key={idx} className="px-2 py-0.5 bg-teal-50 text-teal-800 rounded-md text-[12px] border border-teal-100">
                              {cert}
                            </span>
                          ))}
                        </span>
                      </DetailRow>
                    )}
                    {c.bio && <p className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 leading-relaxed">{c.bio}</p>}
                  </ExpandableCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add Coach Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">ثبت مربی / استاد راهنمای جدید</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCoach} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">نام و نام خانوادگی *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: استاد مهدی صادقی"
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">کدملی * (نام کاربری)</label>
                  <input
                    type="text"
                    required
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">شماره همراه</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ایمیل (اختیاری؛ اطلاعات تماس)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@mail.com"
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                  dir="ltr"
                />
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                <p className="text-[11px] text-amber-900 leading-relaxed">
                  نام کاربری مربی همان <strong>کد ملی</strong> او خواهد بود. رمز موقت را به مربی بدهید؛ او در اولین ورود
                  باید رمز شخصی خودش را تعیین کند.
                </p>
                <label className="block text-xs font-semibold text-slate-700">رمز عبور موقت * (حداقل ۸ نویسه)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    value={tempPassword}
                    onChange={(e) => setTempPassword(e.target.value)}
                    className="flex-1 text-xs p-2.5 rounded-lg border border-slate-300 font-mono bg-white"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={generateTempPassword}
                    className="px-3 py-2.5 text-xs font-semibold text-teal-800 bg-white border border-teal-200 hover:bg-teal-50 rounded-lg whitespace-nowrap"
                  >
                    ساخت رمز تصادفی
                  </button>
                </div>
              </div>

              {formError && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">{formError}</p>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">حوزه تخصص و مهارت *</label>
                <input
                  type="text"
                  required
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  placeholder="مثال: رباتیک، سواد رسانه یا حکمت و قرآن"
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300"
                />
              </div>

              {currentUser.role !== 'unit_manager' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">واحدهای مجاز فعالیت</label>
                <select
                  multiple
                  value={selectedUnitIds}
                  onChange={(e) => {
                    const selected = Array.from(e.target.selectedOptions, (opt: HTMLOptionElement) => opt.value);
                    setSelectedUnitIds(selected);
                  }}
                  className="w-full text-xs p-2 rounded-lg border border-slate-300 bg-white h-20"
                >
                  {unitsList.map((u) => (
                    <option key={u.id} value={u.id}>{u.title}</option>
                  ))}
                </select>
              </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">گواهی‌ها و مدارک مربیگری</label>
                <textarea
                  rows={2}
                  value={certificationsText}
                  onChange={(e) => setCertificationsText(e.target.value)}
                  placeholder="هر خط یک مدرک..."
                  className="w-full text-xs p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">بیوگرافی و سوابق فعالیت تربیتی</label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="سوابق تدریس و مربیگری..."
                  className="w-full text-xs p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700"
                >
                  ثبت پرونده مربی
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
