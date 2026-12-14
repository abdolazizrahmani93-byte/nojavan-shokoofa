/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { StaffMeeting, SurveyResponse, SurveyTargetType, TrainingWorkshop, UserRole } from '../types';

export interface SurveyTarget {
  type: SurveyTargetType;
  id: string;
  title: string;
  date: string;
  attendees: { userId: string; attended: boolean | null }[];
}

/** موارد قابل نظرسنجی: کارگاه‌های برگزارشده و جلسات برگزارشده‌ی شاخه دانش‌آموزی */
export const buildSurveyTargets = (workshops: TrainingWorkshop[], meetings: StaffMeeting[]): SurveyTarget[] => [
  ...workshops
    .filter((w) => w.status === 'completed')
    .map((w) => ({ type: 'workshop' as const, id: w.id, title: w.title, date: w.date, attendees: w.attendees })),
  ...meetings
    .filter((m) => m.status === 'conducted' && m.organizerRole === 'branch_lead')
    .map((m) => ({ type: 'meeting' as const, id: m.id, title: m.title, date: m.date, attendees: m.attendees })),
];

/** فقط شرکت‌کننده‌ای که غایب ثبت نشده می‌تواند نظر بدهد */
export const canRespond = (userId: string, t: SurveyTarget): boolean => {
  const a = t.attendees.find((x) => x.userId === userId);
  return !!a && a.attended !== false;
};

export const hasResponded = (userId: string, t: SurveyTarget, responses: SurveyResponse[]): boolean =>
  responses.some((r) => r.targetType === t.type && r.targetId === t.id && r.respondentId === userId);

/** تعداد نظرسنجی‌هایی که هنوز منتظر نظر این کاربر است */
export const pendingSurveyCount = (userId: string, role: UserRole, targets: SurveyTarget[], responses: SurveyResponse[]): number =>
  role === 'coach' || role === 'unit_manager'
    ? targets.filter((t) => canRespond(userId, t) && !hasResponded(userId, t, responses)).length
    : 0;
