import { useAppStore } from '../../store';
import { buildSurveyTargets, pendingSurveyCount } from '../../utils/surveys';
import { useUnreadNotificationCount } from '../../utils/notificationAccess';

/** تعداد موارد خوانده‌نشده/در انتظار برای نشان قرمز روی منوها */
export const useNavBadges = (): Record<string, number> => {
  const { currentUser, messages, workshops, staffMeetings, surveyResponses } = useAppStore();
  const notifications = useUnreadNotificationCount();
  const unreadMessages = messages.filter((m) => m.toUserId === currentUser.id && !m.readAt).length;
  const surveys = pendingSurveyCount(currentUser.id, currentUser.role, buildSurveyTargets(workshops, staffMeetings), surveyResponses);
  return { notifications, messages: unreadMessages, surveys };
};
