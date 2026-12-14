/**
 * نشانه برنامه (جوانه سه‌برگ) و تصویر تزئینی مسجد برای پایین منوی کناری.
 * هر دو با SVG ساده کشیده شده‌اند تا حجم برنامه کم بماند.
 */
import React from 'react';

export const BrandMark: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="bm-l" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#5fd39a" />
        <stop offset="1" stopColor="#0f7049" />
      </linearGradient>
      <linearGradient id="bm-r" x1="1" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#8fe0b4" />
        <stop offset="1" stopColor="#138556" />
      </linearGradient>
    </defs>
    {/* برگ چپ و راست */}
    <path d="M24 40C13 38 7 29 9 17c9 1 15 8 15 23z" fill="url(#bm-l)" />
    <path d="M24 40c11-2 17-11 15-23-9 1-15 8-15 23z" fill="url(#bm-r)" />
    {/* شکوفه وسط */}
    <path d="M24 33c-4-4-5-10-2-16 1-2 3-2 4 0 3 6 2 12-2 16z" fill="#f5b83d" />
    <circle cx="24" cy="10" r="3.6" fill="#f5b83d" />
    <circle cx="16.5" cy="13" r="2.4" fill="#f7c95c" />
    <circle cx="31.5" cy="13" r="2.4" fill="#f7c95c" />
  </svg>
);

export const MosqueArt: React.FC<{ className?: string }> = ({ className = 'w-full h-auto' }) => (
  <svg viewBox="0 0 280 170" className={className} aria-hidden="true" preserveAspectRatio="xMidYMax meet">
    <defs>
      <linearGradient id="ma-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
        <stop offset="1" stopColor="#d6f2e2" />
      </linearGradient>
      <linearGradient id="ma-b" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5fc893" />
        <stop offset="1" stopColor="#1f9e69" />
      </linearGradient>
    </defs>
    <rect width="280" height="170" fill="url(#ma-sky)" />
    {/* پرندگان */}
    <path d="M60 30q5-5 10 0q5-5 10 0" stroke="#3fb683" strokeWidth="2" fill="none" strokeLinecap="round" />
    <path d="M86 20q4-4 8 0q4-4 8 0" stroke="#3fb683" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    {/* تپه پشت */}
    <path d="M0 140c50-30 110-34 150-20s90 6 130-12v62H0z" fill="#bfe8d1" />
    {/* مناره‌ها */}
    <g fill="url(#ma-b)">
      <rect x="206" y="52" width="9" height="90" rx="2" />
      <path d="M204 52h13l-6.5-16z" />
      <rect x="203" y="74" width="15" height="4" rx="1" />
      <rect x="92" y="78" width="7" height="64" rx="2" />
      <path d="M90 78h11l-5.5-13z" />
    </g>
    {/* بدنه و گنبدها */}
    <g fill="url(#ma-b)">
      <rect x="110" y="104" width="86" height="40" rx="3" />
      <path d="M118 104c0-22 16-36 35-40 19 4 35 18 35 40z" />
      <rect x="151" y="54" width="4" height="12" rx="1" />
      <path d="M100 116c0-10 6-16 12-18 6 2 12 8 12 18z" />
      <path d="M182 116c0-10 6-16 12-18 6 2 12 8 12 18z" />
    </g>
    {/* پنجره‌ها */}
    <g fill="#e9f7ef" opacity=".9">
      <path d="M146 144v-16a7 7 0 0 1 14 0v16z" />
      <path d="M124 132v-9a4 4 0 0 1 8 0v9z" />
      <path d="M174 132v-9a4 4 0 0 1 8 0v9z" />
    </g>
    {/* درختان */}
    <g>
      <rect x="31" y="118" width="3" height="24" fill="#0f7049" />
      <path d="M32.5 84l14 36h-28z" fill="#2fae74" />
      <rect x="248" y="122" width="3" height="20" fill="#0f7049" />
      <path d="M249.5 94l12 30h-24z" fill="#3fb683" />
      <circle cx="62" cy="128" r="12" fill="#5fc893" />
      <rect x="61" y="132" width="2.5" height="12" fill="#0f7049" />
    </g>
    {/* تپه جلو */}
    <path d="M0 150c60-14 120-14 160-4s80 4 120-6v30H0z" fill="#9edcbc" />
  </svg>
);
