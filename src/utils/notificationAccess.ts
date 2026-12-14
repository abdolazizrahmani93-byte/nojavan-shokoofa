import { useMemo } from 'react';
import { useAppStore } from '../store';
import { ClassRoom, NotificationItem, Student, User, UserRole } from '../types';

type StudentLite = Pick<Student, 'id' | 'unitId' | 'parentId' | 'enrolledClassIds'>;
type ClassLite = Pick<ClassRoom, 'id' | 'coachIds' | 'unitId'>;

/**
 * واحدهایی که کاربر عضو آن‌هاست.
 * ولی در حساب کاربری خود unitId ندارد؛ واحد او از روی واحد فرزندانش تعیین می‌شود.
 */
const memberUnitIds = (user: User, students: StudentLite[]): Set<string> => {
  const units = new Set<string>();
  if (user.unitId) units.add(user.unitId);
  if (user.role === 'parent' && user.parentId) {
    students.forEach((s) => {
      if (s.parentId === user.parentId && s.unitId) units.add(s.unitId);
    });
  }
  return units;
};

/** کلاس‌هایی که کاربر به آن‌ها مرتبط است: مربیِ کلاس، دانش‌آموزِ عضو، یا ولیِ دانش‌آموزِ عضو */
const relatedClassIds = (user: User, students: StudentLite[], classes: ClassLite[]): Set<string> => {
  const ids = new Set<string>();
  if (user.role === 'coach' && user.coachId) {
    classes.forEach((c) => c.coachIds.includes(user.coachId!) && ids.add(c.id));
  } else if (user.role === 'student' && user.studentId) {
    students.find((s) => s.id === user.studentId)?.enrolledClassIds.forEach((id) => ids.add(id));
  } else if (user.role === 'parent' && user.parentId) {
    students.filter((s) => s.parentId === user.parentId).forEach((s) => s.enrolledClassIds.forEach((id) => ids.add(id)));
  }
  return ids;
};

/**
 * فیلتر دسترسی اعلان‌ها پیش از نمایش در هر بخش رابط کاربری.
 * در حالت سرور، هر اعلان از قبل مخصوص همین کاربر ساخته شده است.
 */
export const getVisibleNotifications = (
  notifications: NotificationItem[],
  user: User,
  students: StudentLite[] = [],
  classes: ClassLite[] = []
): NotificationItem[] => {
  const units = memberUnitIds(user, students);
  let classIds: Set<string> | null = null;
  const myClasses = () => (classIds ??= relatedClassIds(user, students, classes));

  return notifications.filter((notif) => {
    if (notif.serverDelivered) return true;

    if (notif.type === 'absence_alert') {
      // فقط ولی همان دانش‌آموز، مربیان کلاس‌های او و مدیر همان واحد
      if (user.role === 'parent') return !!user.parentId && notif.targetParentId === user.parentId;
      if (user.role === 'unit_manager') return !!user.unitId && notif.targetUnitId === user.unitId;
      if (user.role === 'coach') {
        if (notif.targetClassIds?.length) return notif.targetClassIds.some((id) => myClasses().has(id));
        const st = students.find((s) => s.id === notif.targetStudentId);
        return !!st && st.enrolledClassIds.some((id) => myClasses().has(id));
      }
      return false;
    }
    if (notif.type === 'consent_request') {
      return user.role === 'parent' && (
        (!!user.parentId && notif.targetParentId === user.parentId) || notif.targetUserId === user.id
      );
    }
    if (notif.senderId && notif.senderId === user.id) return false;
    if (notif.targetUserId && notif.targetUserId !== user.id) return false;
    if (notif.targetParentId && notif.targetParentId !== user.parentId) return false;
    if (notif.targetRoles?.length && !notif.targetRoles.includes(user.role)) return false;
    if (!notif.targetRoles?.length && notif.targetRole && notif.targetRole !== user.role) return false;
    if (notif.targetUnitId && !units.has(notif.targetUnitId)) return false;
    if (notif.targetClassIds?.length && !notif.targetClassIds.some((id) => myClasses().has(id))) return false;
    return true;
  });
};

/** آیا این کاربر اعلان را خوانده است؟ (برای هر کاربر جداگانه) */
export const isNotificationReadBy = (n: NotificationItem, userId: string): boolean =>
  n.serverDelivered ? n.isRead : !!n.readBy?.includes(userId);

/**
 * اعلان‌های ذخیره‌شده از نسخه‌های قبل:
 * - isRead قدیمی برای همه مشترک بود؛ به readBy خالی تبدیل می‌شود.
 * - هشدار غیبت یا رضایت‌نامه بدون مخاطب مشخص (که ممکن بود به دیگران نشان داده شود) حذف می‌شود.
 */
export const migrateLegacyNotifications = (items: unknown): NotificationItem[] => {
  if (!Array.isArray(items)) return [];
  return items
    .filter((n: any) => n && typeof n.id === 'string' && typeof n.title === 'string')
    .filter((n: any) => {
      if (n.type === 'absence_alert') return !!n.targetStudentId && !!n.targetParentId;
      if (n.type === 'consent_request') return !!n.targetParentId || !!n.targetUserId;
      return true;
    })
    .map((n: any) => ({
      ...n,
      readBy: Array.isArray(n.readBy) ? n.readBy : [],
      isRead: false,
      serverDelivered: undefined,
    })) as NotificationItem[];
};

/** صفحه مقصد اعلان برای این نقش (ولی و دانش‌آموز به صفحه هشدار زودهنگام دسترسی ندارند) */
export const resolveNotificationLink = (n: NotificationItem, role: UserRole): string | undefined => {
  if (!n.linkTab) return undefined;
  if ((role === 'parent' || role === 'student') && (n.linkTab === 'early_warning' || n.type === 'absence_alert')) return 'attendance';
  if ((role === 'coach' || role === 'unit_manager') && n.type === 'absence_alert') return 'early_warning';
  return n.linkTab;
};

/** اعلان‌های قابل مشاهده برای کاربر فعلی — همه بخش‌های UI باید از همین استفاده کنند. */
export const useVisibleNotifications = (): NotificationItem[] => {
  const { notifications, currentUser, students, classes } = useAppStore();
  return useMemo(
    () => getVisibleNotifications(notifications, currentUser, students, classes),
    [notifications, currentUser, students, classes]
  );
};

/** تعداد اعلان‌های خوانده‌نشده کاربر فعلی */
export const useUnreadNotificationCount = (): number => {
  const { currentUser } = useAppStore();
  const visible = useVisibleNotifications();
  return visible.filter((n) => !isNotificationReadBy(n, currentUser.id)).length;
};
