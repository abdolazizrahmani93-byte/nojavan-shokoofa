/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { StudentFee } from '../types';

/** پرداخت‌های تأییدشده (وضعیت خالی همان تأییدشده است) */
export const confirmedPaid = (fee: StudentFee): number =>
  fee.payments.filter((p) => !p.status || p.status === 'confirmed').reduce((s, p) => s + p.amount, 0);

/** پرداخت‌های ردنشده (تأییدشده + منتظر تأیید) برای جلوگیری از پرداخت اضافه */
export const nonRejectedPaid = (fee: StudentFee): number =>
  fee.payments.filter((p) => p.status !== 'rejected').reduce((s, p) => s + p.amount, 0);

export const pendingPayments = (fee: StudentFee) => fee.payments.filter((p) => p.status === 'pending');
