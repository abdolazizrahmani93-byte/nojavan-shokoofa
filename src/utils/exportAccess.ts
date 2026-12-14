import type { UserRole } from '../types';

/**
 * خروجی اکسل/PDF و گزارش‌گیری فقط برای این سه نقش است.
 * (کارنامه دانش‌آموز استثناست: دانش‌آموز و ولی بعد از تأیید مدیر واحد می‌توانند آن را ببینند و چاپ کنند.)
 */
export const EXPORT_ROLES: UserRole[] = ['unit_manager', 'branch_lead', 'social_deputy'];

export const canExportReports = (role?: UserRole | null): boolean => !!role && EXPORT_ROLES.includes(role);
