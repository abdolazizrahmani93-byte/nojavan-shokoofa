/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';

export const OTHER_VALUE = '__other__';

interface Option {
  value: string;
  label: string;
}

interface SelectWithOtherProps {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  className?: string;
  inputClassName?: string;
  otherLabel?: string;
  placeholder?: string;
}

/**
 * لیست کشویی با گزینه «دیگر (ورود دستی)».
 * با انتخاب آن، یک کادر متن باز می‌شود و کاربر مقدار دلخواه خود را می‌نویسد.
 */
export const SelectWithOther: React.FC<SelectWithOtherProps> = ({
  value,
  onChange,
  options,
  className = 'w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white',
  inputClassName = 'w-full text-xs p-2.5 rounded-lg border border-teal-300 bg-teal-50/40 focus:outline-none focus:border-teal-700',
  otherLabel = 'دیگر (ورود دستی)',
  placeholder = 'مقدار دلخواه را بنویسید...',
}) => {
  const isKnown = options.some((o) => o.value === value);
  const [manual, setManual] = useState<boolean>(!isKnown && value !== '');
  const showManual = manual || (!isKnown && value !== '');

  return (
    <div className="space-y-2">
      <select
        value={showManual ? OTHER_VALUE : value}
        onChange={(e) => {
          if (e.target.value === OTHER_VALUE) {
            setManual(true);
            onChange('');
          } else {
            setManual(false);
            onChange(e.target.value);
          }
        }}
        className={className}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        <option value={OTHER_VALUE}>{otherLabel}</option>
      </select>
      {showManual && (
        <input
          type="text"
          autoFocus={!isKnown && value === ''}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={inputClassName}
        />
      )}
    </div>
  );
};
