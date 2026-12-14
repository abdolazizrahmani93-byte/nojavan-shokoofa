/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * پرداخت آنلاین
 *
 * درگاه واقعی پرداخت (زرین‌پال، ‌بانک و ...) باید سمت سرور ساخته و تأیید شود؛ این برنامه هنوز سرور ندارد.
 * بنابراین «پرداخت آنلاین» فقط در حالت آزمایشی فعال می‌شود:
 *   - هنگام توسعه (npm run dev)، یا
 *   - با متغیر VITE_ALLOW_DEMO_PAYMENT=true
 * در نسخه‌ی واقعی، راه پرداخت «کارت‌به‌کارت با تأیید مدیر واحد» است.
 */

const env: any = (import.meta as any).env || {};

export const isDemoPaymentAllowed = (): boolean =>
  !!env.DEV || String(env.VITE_ALLOW_DEMO_PAYMENT || '').toLowerCase() === 'true';

// جای اتصال درگاه واقعی در آینده
export const isGatewayConfigured = (): boolean => false;

export const isOnlinePaymentAvailable = (): boolean => isDemoPaymentAllowed() || isGatewayConfigured();

export const generateDemoReference = (): string => `DEMO-${Date.now().toString(36).toUpperCase()}`;
