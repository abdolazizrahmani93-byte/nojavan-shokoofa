import { todayJalali } from '../utils/jalaliCalendar';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import { RegistrationPayment } from '../components/common/RegistrationPayment';
import { InstallAppButton } from '../components/common/InstallAppButton';
import { RegistrationPaymentInput } from '../store';
import React, { useEffect, useState } from 'react';
import { useAppStore } from '../store';
import {
  Shield,
  GraduationCap,
  Users,
  Eye,
  EyeOff,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Phone,
  Mail,
  ArrowLeft,
  X,
  Send,
  Lock,
  User as UserIcon,
  Settings,
  Presentation,
  UserCheck,
  Building2,
} from 'lucide-react';

export const LoginView: React.FC = () => {
  const {
    login,
    requestPasswordResetOtp,
    resetPasswordWithOtp,
    registerStudentAccount,
    checkStudentRegistration,
    registrationUnits,
    isServerMode,
  } = useAppStore();
  const [busy, setBusy] = useState(false);

  // Selected role for quick preset: 'coach' | 'student' | 'parent' | 'social_deputy' | 'branch_lead' | 'unit_manager' | null
  const [selectedRole, setSelectedRole] = useState<string>('');

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Modals
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [adminUser, setAdminUser] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [adminErr, setAdminErr] = useState('');

  // Forgot Password state
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotNationalId, setForgotNationalId] = useState('');
  const [forgotOtpCode, setForgotOtpCode] = useState('');
  const [forgotNewPass, setForgotNewPass] = useState('');
  const [forgotStep, setForgotStep] = useState<'identify' | 'verify'>('identify');
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [forgotBusy, setForgotBusy] = useState(false);
  const [forgotMsg, setForgotMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  // Student Registration state
  const [regFullName, setRegFullName] = useState('');
  const [regNationalId, setRegNationalId] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regParentName, setRegParentName] = useState('');
  const [regParentPhone, setRegParentPhone] = useState('');
  const [regUnitId, setRegUnitId] = useState('');
  const [regGender, setRegGender] = useState<'male' | 'female'>('male');
  const [regBirthDate, setRegBirthDate] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regError, setRegError] = useState('');
  const [payStep, setPayStep] = useState(false);

  // واحدهای فعال (در حالت سرور از تابع عمومی سرور، پیش از ورود)
  const unitNodes = registrationUnits;
  React.useEffect(() => {
    if (!regUnitId && unitNodes.length) setRegUnitId(unitNodes[0].id);
  }, [unitNodes, regUnitId]);

  // انتخاب نقش فقط برای مشخص‌کردن نوع ورود است؛ هیچ نام کاربری یا رمزی به‌صورت خودکار پر نمی‌شود.
  const handleSelectRole = (roleKey: string) => {
    setSelectedRole((prev) => (prev === roleKey ? '' : roleKey));
    setErrorMessage('');
    setSuccessMessage('');
  };

  // Handle form submit
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!username.trim() || !password.trim()) {
      setErrorMessage('لطفاً نام کاربری و رمز عبور را وارد نمایید.');
      return;
    }

    setBusy(true);
    const res = await login(username, password, (selectedRole || undefined) as any);
    setBusy(false);
    if (!res.success) {
      setErrorMessage(res.message || 'نام کاربری یا رمز عبور اشتباه است.');
    } else {
      setSuccessMessage(`خوش آمدید، ${res.user?.fullName || res.user?.name}`);
    }
  };

  // بازیابی رمز با شماره موبایل ثبت‌شده انجام می‌شود
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotMsg(null);
    if (!forgotIdentifier.trim() || (isServerMode && !forgotNationalId.trim())) {
      setForgotMsg({ type: 'error', text: 'لطفاً کد ملی و شماره موبایل ثبت‌شده در حساب را وارد کنید.' });
      return;
    }

    setForgotBusy(true);
    const res = await requestPasswordResetOtp(forgotIdentifier, forgotNationalId);
    setForgotBusy(false);

    if (res.success) {
      setDemoCode(res.demoCode || null);
      setForgotStep('verify');
      setForgotMsg({ type: 'success', text: res.message });
    } else {
      setForgotMsg({ type: 'error', text: res.message });
    }
  };

  const handleVerifyOtpAndReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotMsg(null);
    if (!forgotOtpCode.trim() || !forgotNewPass.trim()) {
      setForgotMsg({ type: 'error', text: 'لطفاً کد تایید و رمز عبور جدید را کامل وارد نمایید.' });
      return;
    }

    setForgotBusy(true);
    const res = await resetPasswordWithOtp(forgotIdentifier, forgotOtpCode, forgotNewPass, forgotNationalId);
    setForgotBusy(false);
    if (res.success) {
      setForgotMsg({ type: 'success', text: res.message });
      setTimeout(() => {
        setIsForgotModalOpen(false);
        setForgotStep('identify');
        setForgotOtpCode('');
        setForgotNewPass('');
        setDemoCode(null);
        setForgotMsg(null);
        setPassword('');
        setSuccessMessage('رمز عبور تغییر کرد. اکنون با رمز جدید وارد شوید.');
      }, 1600);
    } else {
      setForgotMsg({ type: 'error', text: res.message });
    }
  };

  // Register Student handler
  const unitFee = unitNodes.find((u) => u.id === regUnitId)?.registrationFee;
  const feeRequired = !!(unitFee && unitFee.enabled && unitFee.amount > 0);

  const buildRegData = () => ({
    fullName: regFullName,
    nationalId: regNationalId,
    phone: regPhone,
    parentName: regParentName || `ولی ${regFullName}`,
    parentPhone: regParentPhone,
    unitId: regUnitId,
    gender: regGender,
    birthDate: regBirthDate,
    password: regPassword,
  });

  const completeRegistration = async (payment?: RegistrationPaymentInput) => {
    setBusy(true);
    const res = await registerStudentAccount(buildRegData(), payment);
    if (res.success) {
      setIsRegisterOpen(false);
      setPayStep(false);
      const uname = res.username || regNationalId;
      setUsername(uname);
      setPassword(regPassword);
      const loginRes = await login(uname, regPassword);
      if (!loginRes.success) setSuccessMessage(res.message + ' اکنون با کد ملی و رمز خود وارد شوید.');
    } else {
      setRegError(res.message);
    }
    setBusy(false);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError('');
    if (regPassword.length < 8) {
      setRegError('رمز عبور باید حداقل ۸ نویسه باشد.');
      return;
    }
    if (!regFullName.trim() || !regNationalId.trim() || !regPhone.trim() || !regParentPhone.trim()) {
      setRegError('لطفاً همه فیلدهای ستاره‌دار را تکمیل نمایید.');
      return;
    }
    // پیش از پرداخت، اطلاعات بررسی می‌شود تا پرداخت بی‌نتیجه نماند
    setBusy(true);
    const check = await checkStudentRegistration(buildRegData());
    setBusy(false);
    if (!check.success) {
      setRegError(check.message);
      return;
    }
    if (feeRequired) {
      setPayStep(true);
      return;
    }
    await completeRegistration();
  };

  // با بستن پنجره یا تغییر واحد، مرحله‌ی پرداخت بسته می‌شود
  useEffect(() => {
    if (!isRegisterOpen) setPayStep(false);
  }, [isRegisterOpen]);
  useEffect(() => {
    setPayStep(false);
  }, [regUnitId]);

  return (
    <div className="min-h-screen w-full flex bg-slate-50 selection:bg-teal-800 selection:text-white relative overflow-x-hidden" dir="rtl">
      {/* LEFT COLUMN: Architectural Complex Gate Photo with Persian Calligraphy */}
      <div
        className="hidden lg:block lg:w-5/12 xl:w-[46%] relative bg-cover bg-no-repeat bg-center shrink-0 border-l border-slate-200/60"
        style={{
          backgroundImage: `url('${import.meta.env.BASE_URL}assets/gate-entrance.jpg')`,
          backgroundPosition: 'center center',
          backgroundSize: 'cover',
        }}
      >
        {/* Soft edge gradient to blend naturally with the form section */}
        <div className="absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-white to-transparent pointer-events-none" />
      </div>

      {/* RIGHT COLUMN: Clean, Bright, Symmetrical Educational Portal Login */}
      <div className="flex-1 flex flex-col justify-between p-4 sm:p-6 md:p-8 lg:p-10 relative overflow-y-auto">
        {/* Subtle decorative Islamic watermark in top-right */}
        <div className="absolute top-0 left-0 w-48 h-48 opacity-[0.035] pointer-events-none bg-[radial-gradient(circle,#1b6b54_10%,transparent_70%)]" />

        {/* Top Spacer for Vertical Balance */}
        <div className="hidden sm:block h-2" />

        {/* Main Central Content Stack */}
        <div className="w-full max-w-[560px] mx-auto my-auto space-y-5">
          {/* 1-الف) گوشی و تبلت: عکس سردر مجتمع به‌عنوان پس‌زمینه سربرگ */}
          <div
            className="lg:hidden relative -mx-4 -mt-4 sm:mx-0 sm:mt-0 h-[380px] sm:h-[340px] rounded-b-[2rem] sm:rounded-3xl overflow-hidden bg-cover shadow-lg"
            style={{ backgroundImage: `url('${import.meta.env.BASE_URL}assets/gate-entrance.jpg')`, backgroundPosition: 'center 12%' }}
          >
            <div className="absolute inset-0 bg-gradient-to-t from-teal-950/95 via-teal-950/45 via-40% to-transparent to-75%" />
            <div className="absolute inset-x-0 bottom-0 px-5 pb-5 text-center flex flex-col items-center text-white">
              <span className="text-[12px] font-bold text-amber-200 tracking-wider mb-1 drop-shadow">مجتمع دینی صدرالاسلام بندرخمیر</span>
              <h1 className="text-[1.35rem] sm:text-2xl font-black tracking-tight drop-shadow-md">سامانه آموزشی نوجوان شکوفا</h1>
              <p className="text-xs text-emerald-50/90 font-medium mt-0.5">ورود به سامانه</p>
            </div>
          </div>

          {/* 1-ب) رایانه: سربرگ ساده (عکس در ستون کناری است) */}
          <div className="hidden lg:flex text-center flex-col items-center">
            {/* Mosque Dome Emblem */}
            <div className="w-14 h-14 text-teal-800 flex items-center justify-center mb-1 drop-shadow-xs">
              <svg viewBox="0 0 100 100" fill="none" className="w-full h-full stroke-current" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
                {/* Outer Mihrab Arch */}
                <path d="M22 84 V50 C22 34 38 18 50 12 C62 18 78 34 78 50 V84" />
                {/* Inner Mihrab Arch */}
                <path d="M34 84 V54 C34 42 42 30 50 25 C58 30 66 42 66 54 V84" />
                {/* Central Dome Peak */}
                <path d="M50 12 V8" />
                {/* Base Line */}
                <path d="M16 84 H84" />
              </svg>
            </div>
            <span className="text-[12px] font-bold text-teal-800 tracking-wider mb-1">
              مجتمع دینی صدرالاسلام بندرخمیر
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-teal-950 tracking-tight">
              سامانه آموزشی نوجوان شکوفا
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
              ورود به سامانه
            </p>
          </div>

          {/* 2. Side-by-Side Category Cards: بخش مدیریتی & بخش آموزشی */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* CARD 1: بخش مدیریتی (Soft Green / Mint) */}
            <div className="bg-teal-50 border border-emerald-100 rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between shadow-2xs">
              <div className="flex items-center justify-center gap-1.5 text-teal-800 font-bold text-xs sm:text-sm mb-3">
                <Shield className="w-4 h-4 text-teal-800" />
                <span>بخش مدیریتی</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {/* معاونت اجتماعی */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('social_deputy')}
                  className={`tap-tile bg-white rounded-xl py-3 px-1 flex flex-col items-center justify-center gap-2 border text-center transition-all ${
                    selectedRole === 'social_deputy'
                      ? 'border-teal-800 ring-2 ring-teal-800/20 shadow-xs'
                      : 'border-slate-200/80 hover:border-slate-300 hover:shadow-2xs'
                  }`}
                >
                  <Users className="w-5 h-5 text-teal-800" />
                  <span className="text-[11px] font-bold text-slate-800 leading-tight">
                    معاونت<br />اجتماعی
                  </span>
                </button>

                {/* مسئول شاخه دانش آموزی */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('branch_lead')}
                  className={`tap-tile bg-white rounded-xl py-3 px-1 flex flex-col items-center justify-center gap-2 border text-center transition-all ${
                    selectedRole === 'branch_lead'
                      ? 'border-teal-800 ring-2 ring-teal-800/20 shadow-xs'
                      : 'border-slate-200/80 hover:border-slate-300 hover:shadow-2xs'
                  }`}
                >
                  <GraduationCap className="w-5 h-5 text-teal-800" />
                  <span className="text-[11px] font-bold text-slate-800 leading-tight">
                    مسئول شاخه<br />دانش‌آموزی
                  </span>
                </button>

                {/* مدیر واحد */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('unit_manager')}
                  className={`tap-tile bg-white rounded-xl py-3 px-1 flex flex-col items-center justify-center gap-2 border text-center transition-all ${
                    selectedRole === 'unit_manager'
                      ? 'border-teal-800 ring-2 ring-teal-800/20 shadow-xs'
                      : 'border-slate-200/80 hover:border-slate-300 hover:shadow-2xs'
                  }`}
                >
                  <Building2 className="w-5 h-5 text-teal-800" />
                  <span className="text-[11px] font-bold text-slate-800 leading-tight">
                    مدیر واحد
                  </span>
                </button>
              </div>
            </div>

            {/* CARD 2: بخش آموزشی (Soft Light Blue) */}
            <div className="bg-teal-50 border border-teal-100 rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between shadow-2xs">
              <div className="flex items-center justify-center gap-1.5 text-teal-700 font-bold text-xs sm:text-sm mb-3">
                <GraduationCap className="w-4 h-4 text-teal-700" />
                <span>بخش آموزشی</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {/* مربی */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('coach')}
                  className={`tap-tile bg-white rounded-xl py-3 px-1 flex flex-col items-center justify-center gap-2 border text-center transition-all ${
                    selectedRole === 'coach'
                      ? 'border-teal-700 ring-2 ring-teal-700/20 shadow-xs'
                      : 'border-slate-200/80 hover:border-slate-300 hover:shadow-2xs'
                  }`}
                >
                  <Presentation className="w-5 h-5 text-teal-700" />
                  <span className="text-[11px] font-bold text-slate-800 leading-tight">
                    مربی
                  </span>
                </button>

                {/* دانش آموز */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('student')}
                  className={`tap-tile bg-white rounded-xl py-3 px-1 flex flex-col items-center justify-center gap-2 border text-center transition-all ${
                    selectedRole === 'student'
                      ? 'border-teal-700 ring-2 ring-teal-700/20 shadow-xs'
                      : 'border-slate-200/80 hover:border-slate-300 hover:shadow-2xs'
                  }`}
                >
                  <UserCheck className="w-5 h-5 text-teal-700" />
                  <span className="text-[11px] font-bold text-slate-800 leading-tight">
                    دانش‌آموز
                  </span>
                </button>

                {/* ولی */}
                <button
                  type="button"
                  onClick={() => handleSelectRole('parent')}
                  className={`tap-tile bg-white rounded-xl py-3 px-1 flex flex-col items-center justify-center gap-2 border text-center transition-all ${
                    selectedRole === 'parent'
                      ? 'border-teal-700 ring-2 ring-teal-700/20 shadow-xs'
                      : 'border-slate-200/80 hover:border-slate-300 hover:shadow-2xs'
                  }`}
                >
                  <Users className="w-5 h-5 text-teal-700" />
                  <span className="text-[11px] font-bold text-slate-800 leading-tight">
                    ولی
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* 3. Login Inputs Card */}
          <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-[0_2px_15px_rgba(0,0,0,0.03)] border border-slate-200/70">
            {errorMessage && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                <span>{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{successMessage}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              {/* Field 1: نام کاربری */}
              <div className="relative border border-slate-200/90 rounded-xl px-3.5 py-2.5 flex items-center justify-between bg-white focus-within:border-teal-800 focus-within:ring-1 focus-within:ring-teal-800 transition-all">
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="نام کاربری"
                  className="w-full bg-transparent text-slate-800 placeholder-slate-400 text-xs sm:text-sm focus:outline-none"
                  dir="rtl"
                />
                <UserIcon className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
              </div>

              {/* Field 2: رمز عبور */}
              <div className="relative border border-slate-200/90 rounded-xl px-3.5 py-2.5 flex items-center justify-between bg-white focus-within:border-teal-800 focus-within:ring-1 focus-within:ring-teal-800 transition-all">
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-slate-400 hover:text-slate-600 ml-2"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="رمز عبور"
                  className="w-full bg-transparent text-slate-800 placeholder-slate-400 text-xs sm:text-sm focus:outline-none"
                  dir="rtl"
                />
                <Lock className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
              </div>

              {/* Forgot Password Link (Left-aligned as in screenshot) */}
              <div className="flex items-center justify-start pt-0.5">
                <button
                  type="button"
                  onClick={() => setIsForgotModalOpen(true)}
                  className="flex items-center gap-1.5 text-xs text-teal-800 hover:underline font-medium"
                >
                  <Lock className="w-3.5 h-3.5 text-teal-800" />
                  <span>فراموشی رمز عبور؟</span>
                </button>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 px-6 rounded-2xl bg-teal-800 hover:bg-teal-900 text-white font-bold text-xs sm:text-sm shadow-sm transition-all duration-150 flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <span>{busy ? 'در حال ورود...' : 'ورود به سامانه'}</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* 4. Student Registration Box (ثبت نام دانش آموز) */}
          <button
            type="button"
            onClick={() => setIsRegisterOpen(true)}
            className="w-full bg-teal-50 hover:bg-teal-50 border border-emerald-100 rounded-2xl py-3 px-4 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-teal-800 transition-colors shadow-2xs"
          >
            <UserPlus className="w-4 h-4 text-teal-800" />
            <span>ثبت نام دانش آموز</span>
          </button>
        </div>

        <div className="w-full max-w-[560px] mx-auto pt-4">
          <InstallAppButton className="w-full" />
        </div>

        {/* Bottom Footer: Discreet Technical Admin Link */}
        <div className="w-full max-w-[560px] mx-auto pt-6 flex items-center justify-start text-xs text-slate-400">
          <button
            type="button"
            onClick={() => setIsAdminModalOpen(true)}
            className="flex items-center gap-1.5 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <Settings className="w-3.5 h-3.5 text-slate-400" />
            <span>مدیر فنی سامانه</span>
          </button>
        </div>
      </div>

      {/* MODAL: Technical System Admin Login */}
      {isAdminModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs" dir="rtl">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl relative">
            <button
              onClick={() => setIsAdminModalOpen(false)}
              className="absolute left-4 top-4 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-teal-800 flex items-center justify-center">
                <Settings className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">درگاه مدیر فنی سامانه</h3>
                <p className="text-xs text-slate-500">ورود با نام کاربری و رمز عبور</p>
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setAdminErr('');
                if (!adminUser.trim() || !adminPass.trim()) {
                  setAdminErr('نام کاربری و رمز عبور را وارد کنید.');
                  return;
                }
                const res = await login(adminUser, adminPass, 'system_admin');
                if (!res.success) {
                  setAdminErr(res.message || 'نام کاربری یا رمز عبور نادرست است.');
                } else {
                  setIsAdminModalOpen(false);
                }
              }}
              className="space-y-3"
            >
              {adminErr && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                  <span>{adminErr}</span>
                </div>
              )}
              <input
                type="text"
                value={adminUser}
                onChange={(e) => setAdminUser(e.target.value)}
                placeholder="نام کاربری"
                autoComplete="username"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:border-teal-800"
                dir="ltr"
              />
              <input
                type="password"
                value={adminPass}
                onChange={(e) => setAdminPass(e.target.value)}
                placeholder="رمز عبور"
                autoComplete="current-password"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:border-teal-800"
                dir="ltr"
              />
              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-teal-800 hover:bg-teal-900 text-white font-bold text-xs sm:text-sm shadow-sm transition-all"
                >
                  ورود مدیر فنی
                </button>
                <button
                  type="button"
                  onClick={() => setIsAdminModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium"
                >
                  انصراف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Forgot Password via SMS OTP */}
      {isForgotModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs" dir="rtl">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl relative">
            <button
              onClick={() => {
                setIsForgotModalOpen(false);
                setForgotStep('identify');
                setForgotMsg(null);
              }}
              className="absolute left-4 top-4 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-teal-800 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">فراموشی و تغییر رمز عبور</h3>
                <p className="text-xs text-slate-500">ارسال کد تایید به شماره موبایل ثبت‌شده در حساب شما</p>
              </div>
            </div>

            {forgotMsg && (
              <div
                className={`mb-4 p-3 rounded-xl text-xs flex items-center gap-2 ${
                  forgotMsg.type === 'error'
                    ? 'bg-red-50 border border-red-200 text-red-700'
                    : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                }`}
              >
                {forgotMsg.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                )}
                <span>{forgotMsg.text}</span>
              </div>
            )}

            {forgotStep === 'identify' ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                {isServerMode && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">کد ملی (نام کاربری):</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={forgotNationalId}
                      onChange={(e) => setForgotNationalId(e.target.value)}
                      placeholder="کد ملی ۱۰ رقمی"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:border-teal-800"
                      dir="ltr"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    شماره موبایل ثبت‌شده:
                  </label>
                  <div className="relative">
                    <Phone className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      value={forgotIdentifier}
                      onChange={(e) => setForgotIdentifier(e.target.value)}
                      placeholder="مثلاً 09123456789"
                      className="w-full pl-3 pr-10 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:border-teal-800"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    disabled={forgotBusy}
                    className="flex-1 py-2.5 rounded-xl bg-teal-800 hover:bg-teal-900 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                    <span>{forgotBusy ? 'در حال ارسال...' : 'ارسال کد پیامکی'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsForgotModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium"
                  >
                    انصراف
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtpAndReset} className="space-y-4">
                {demoCode && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs space-y-1">
                    <p className="font-bold">حالت آزمایشی: ارسال پیامک فعال نیست</p>
                    <p className="leading-relaxed">
                      سرویس پیامک هنوز به سرور متصل نشده است. کد آزمایشی فقط برای توسعه است و در نسخه عملیاتی نمایش داده نخواهد شد.
                    </p>
                    <p className="text-center">
                      <strong className="text-base font-mono tracking-widest text-teal-800">{demoCode}</strong>
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    کد تایید ۶ رقمی:
                  </label>
                  <input
                    type="text"
                    value={forgotOtpCode}
                    onChange={(e) => setForgotOtpCode(e.target.value)}
                    placeholder="کد ۶ رقمی"
                    maxLength={6}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-center font-mono text-base tracking-widest text-slate-900 focus:outline-none focus:border-teal-800"
                    dir="ltr"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    رمز عبور جدید:
                  </label>
                  <input
                    type="password"
                    value={forgotNewPass}
                    onChange={(e) => setForgotNewPass(e.target.value)}
                    placeholder="حداقل ۸ نویسه"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-slate-900 text-sm focus:outline-none focus:border-teal-800"
                    dir="ltr"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-teal-800 hover:bg-teal-900 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>ثبت رمز جدید</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setForgotStep('identify')}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium"
                  >
                    بازگشت
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Student Registration */}
      {isRegisterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto" dir="rtl">
          <div className="w-full max-w-xl bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl relative my-8">
            <button
              onClick={() => setIsRegisterOpen(false)}
              className="absolute left-4 top-4 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-teal-800 flex items-center justify-center">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">ثبت نام دانش آموز در سامانه نوجوان شکوفا</h3>
                <p className="text-xs text-slate-500">حساب کاربری پس از ثبت بلافاصله فعال می‌گردد</p>
              </div>
            </div>

            {regError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                <span>{regError}</span>
              </div>
            )}

            {payStep && unitFee ? (
              <RegistrationPayment
                unitTitle={unitNodes.find((u) => u.id === regUnitId)?.title || ''}
                fee={unitFee}
                error={regError}
                onBack={() => setPayStep(false)}
                onPaid={(p) => completeRegistration(p)}
              />
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    نام و نام خانوادگی دانش‌آموز *
                  </label>
                  <input
                    type="text"
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    placeholder="مثال: محمدمهدی مرادی"
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs sm:text-sm focus:outline-none focus:border-teal-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    کد ملی دانش‌آموز (نام کاربری) *
                  </label>
                  <input
                    type="text"
                    value={regNationalId}
                    onChange={(e) => setRegNationalId(e.target.value)}
                    placeholder="مثال: 3430987654"
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs sm:text-sm focus:outline-none focus:border-teal-800"
                    dir="ltr"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    شماره همراه دانش‌آموز *
                  </label>
                  <input
                    type="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="0917..."
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs sm:text-sm focus:outline-none focus:border-teal-800"
                    dir="ltr"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    واحد اجرایی ثبت‌نامی *
                  </label>
                  <select
                    value={regUnitId}
                    onChange={(e) => setRegUnitId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs sm:text-sm focus:outline-none focus:border-teal-800"
                  >
                    {unitNodes.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.title}
                      </option>
                    ))}
                  </select>
                </div>
                {feeRequired && unitFee && (
                  <p className="sm:col-span-2 text-[11px] text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 leading-relaxed">
                    شهریه ثبت‌نام این واحد {unitFee.amount.toLocaleString('fa-IR')} تومان است و در مرحله‌ی بعد پرداخت می‌شود.
                  </p>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    نام و نام خانوادگی ولی (پدر/مادر)
                  </label>
                  <input
                    type="text"
                    value={regParentName}
                    onChange={(e) => setRegParentName(e.target.value)}
                    placeholder="مثال: حسین مرادی"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs sm:text-sm focus:outline-none focus:border-teal-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    شماره همراه ولی *
                  </label>
                  <input
                    type="tel"
                    value={regParentPhone}
                    onChange={(e) => setRegParentPhone(e.target.value)}
                    placeholder="0917..."
                    required
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs sm:text-sm focus:outline-none focus:border-teal-800"
                    dir="ltr"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    جنسیت
                  </label>
                  <div className="flex gap-4 py-1.5">
                    <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="radio"
                        checked={regGender === 'male'}
                        onChange={() => setRegGender('male')}
                        className="text-teal-800 focus:ring-0"
                      />
                      <span>پسر</span>
                    </label>
                    <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="radio"
                        checked={regGender === 'female'}
                        onChange={() => setRegGender('female')}
                        className="text-teal-800 focus:ring-0"
                      />
                      <span>دختر</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    تاریخ تولد (شمسی)
                  </label>
                  <JalaliDateInput value={regBirthDate} onChange={setRegBirthDate} yearRange={[1370, todayJalali().jy - 3]} />
                </div>
              </div>


              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  تعیین رمز عبور حساب کاربری * (حداقل ۸ نویسه)
                </label>
                <input
                  type="password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="رمز عبور"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 text-xs sm:text-sm focus:outline-none focus:border-teal-800"
                  dir="ltr"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 py-2.5 rounded-xl bg-teal-800 hover:bg-teal-900 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{busy ? 'لطفاً صبر کنید...' : feeRequired ? 'ادامه و پرداخت شهریه' : 'تکمیل ثبت‌نام و ورود'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsRegisterOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium"
                >
                  انصراف
                </button>
              </div>
            </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
