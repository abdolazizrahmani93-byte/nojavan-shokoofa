/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface Props {
  value: number;
  onChange: (value: number) => void;
  className?: string;
  placeholder?: string;
  required?: boolean;
}

const toEn = (s: string) =>
  s.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

/** فیلد مبلغ: ارقام سه‌تا‌سه‌تا جدا و فارسی نمایش داده می‌شود (مثلاً ۲٬۰۰۰٬۰۰۰) */
export const MoneyInput: React.FC<Props> = ({
  value,
  onChange,
  className = 'w-full text-xs p-2.5 rounded-lg border border-slate-300 font-mono',
  placeholder = '۰',
  required,
}) => (
  <input
    type="text"
    inputMode="numeric"
    value={value ? value.toLocaleString('fa-IR') : ''}
    onChange={(e) => {
      const digits = toEn(e.target.value).replace(/\D/g, '');
      onChange(digits ? Math.min(Number(digits), 999999999999) : 0);
    }}
    placeholder={placeholder}
    required={required}
    className={className}
    dir="ltr"
  />
);
