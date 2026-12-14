/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { RegistrationFeeSettings } from '../../types';
import { RegistrationPaymentInput } from '../../store';
import { formatCardNumber } from '../../utils/validators';
import { generateDemoReference, isGatewayConfigured, isOnlinePaymentAvailable } from '../../services/paymentService';
import { CreditCard, Copy, ArrowRight, ShieldAlert, Landmark } from 'lucide-react';

interface Props {
  unitTitle: string;
  fee: RegistrationFeeSettings;
  error?: string;
  onBack: () => void;
  onPaid: (payment: RegistrationPaymentInput) => void;
}

/** مرحله‌ی پرداخت شهریه‌ی ثبت‌نام (پرداخت آنلاین آزمایشی یا کارت‌به‌کارت با تأیید مدیر واحد) */
export const RegistrationPayment: React.FC<Props> = ({ unitTitle, fee, error, onBack, onPaid }) => {
  const [tracking, setTracking] = useState('');
  const [localError, setLocalError] = useState('');
  const [gatewayOpen, setGatewayOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const onlineAvailable = isOnlinePaymentAvailable();
  const cardAvailable = !!fee.cardNumber;
  const amountText = fee.amount.toLocaleString('fa-IR');

  const copyCard = async () => {
    try {
      await navigator.clipboard.writeText(fee.cardNumber || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* کپی در این مرورگر ممکن نیست */
    }
  };

  const submitCard = () => {
    if (!tracking.trim()) {
      setLocalError('شماره پیگیری یا کد رهگیری پرداخت را وارد کنید.');
      return;
    }
    setLocalError('');
    onPaid({ method: 'card', referenceCode: tracking.trim() });
  };

  return (
    <div className="space-y-4" dir="rtl">
      <button type="button" onClick={onBack} className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800">
        <ArrowRight className="w-4 h-4" />
        بازگشت به فرم ثبت‌نام
      </button>

      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
        <p className="text-xs text-emerald-800">شهریه ثبت‌نام {unitTitle}</p>
        <p className="text-2xl font-black text-teal-800 mt-1">
          {amountText} <span className="text-sm font-bold">تومان</span>
        </p>
        {fee.note && <p className="text-[11px] text-emerald-900 mt-1.5 leading-relaxed">{fee.note}</p>}
      </div>

      {onlineAvailable && (
        <div className="p-4 rounded-2xl border border-slate-200 space-y-2">
          <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Landmark className="w-4 h-4 text-teal-800" />
            پرداخت آنلاین
          </p>
          {!isGatewayConfigured() && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2 flex items-start gap-1.5 leading-relaxed">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              حالت آزمایشی: درگاه واقعی هنوز متصل نیست و پولی کسر نمی‌شود.
            </p>
          )}
          <button
            type="button"
            onClick={() => setGatewayOpen(true)}
            className="w-full py-2.5 rounded-xl bg-teal-800 hover:bg-teal-900 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
          >
            <CreditCard className="w-4 h-4" />
            پرداخت {amountText} تومان
          </button>
        </div>
      )}

      {cardAvailable && (
        <div className="p-4 rounded-2xl border border-slate-200 space-y-3">
          <p className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-teal-800" />
            کارت‌به‌کارت
          </p>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-1">
            <p className="text-lg font-black tracking-widest text-slate-900 font-mono" dir="ltr">
              {formatCardNumber(fee.cardNumber || '')}
            </p>
            {fee.cardHolder && <p className="text-xs text-slate-600">به نام {fee.cardHolder}</p>}
            <button type="button" onClick={copyCard} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-800">
              <Copy className="w-3.5 h-3.5" />
              {copied ? 'کپی شد' : 'کپی شماره کارت'}
            </button>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            مبلغ را به این کارت واریز کنید و شماره پیگیری را بنویسید. ثبت‌نام شما انجام می‌شود و پرداخت پس از بررسی مدیر واحد تأیید می‌شود.
          </p>
          <input
            type="text"
            value={tracking}
            onChange={(e) => setTracking(e.target.value)}
            placeholder="شماره پیگیری / کد رهگیری پرداخت"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:border-teal-800"
            dir="ltr"
          />
          <button
            type="button"
            onClick={submitCard}
            className="w-full py-2.5 rounded-xl bg-teal-800 hover:bg-teal-900 text-white text-xs sm:text-sm font-bold"
          >
            ثبت پرداخت و تکمیل ثبت‌نام
          </button>
        </div>
      )}

      {!onlineAvailable && !cardAvailable && (
        <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3 leading-relaxed">
          راه پرداخت این واحد هنوز تنظیم نشده است. لطفاً با مدیر واحد هماهنگ کنید تا شماره کارت یا درگاه پرداخت را فعال کند.
        </p>
      )}

      {(error || localError) && (
        <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{error || localError}</p>
      )}

      {gatewayOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70" dir="rtl">
          <div className="w-full max-w-sm bg-white rounded-2xl p-5 text-center space-y-3 shadow-2xl">
            <p className="text-sm font-bold text-slate-900">درگاه پرداخت آزمایشی</p>
            <p className="text-xs text-slate-500 leading-relaxed">این صفحه فقط برای آزمایش است. مبلغ {amountText} تومان کسر نمی‌شود.</p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setGatewayOpen(false);
                  onPaid({ method: 'online', referenceCode: generateDemoReference() });
                }}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                پرداخت موفق
              </button>
              <button
                type="button"
                onClick={() => {
                  setGatewayOpen(false);
                  setLocalError('پرداخت انجام نشد. دوباره تلاش کنید.');
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 text-xs font-bold"
              >
                پرداخت ناموفق
              </button>
            </div>
            <button type="button" onClick={() => setGatewayOpen(false)} className="text-xs text-slate-500 hover:text-slate-800">
              انصراف
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
