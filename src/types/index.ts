/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type UserRole =
  | 'system_admin'     // مدیر کل سامانه
  | 'social_deputy'    // ناظر معاونت اجتماعی
  | 'branch_lead'      // مسئول شاخه دانش‌آموزی
  | 'unit_manager'     // مدیر واحد
  | 'coach'            // مربی
  | 'student'          // دانش‌آموز
  | 'parent';          // ولی دانش‌آموز

/** تنظیمات شخصی که همراه حساب روی همه دستگاه‌ها می‌ماند */
export interface UserPrefs {
  desk?: any;
  theme?: string;
}

export interface User {
  id: string;
  fullName: string;
  name?: string;
  username: string;
  password?: string;
  nationalId: string;
  phone: string;
  email?: string;                 // ایمیل اختیاری؛ بازیابی رمز فقط با شماره موبایل
  mustChangePassword?: boolean;   // رمز موقت؛ کاربر در اولین ورود باید رمز شخصی تعیین کند
  role: UserRole;
  avatar?: string;
  unitId?: string;       // For unit_manager, coach, student
  unitName?: string;
  studentId?: string;    // If user is a student
  parentId?: string;     // If user is a parent
  coachId?: string;      // If user is a coach
  /** تنظیمات شخصی همراه حساب (میز کار، پوسته) — فقط برای خود کاربر از سرور می‌آید */
  prefs?: UserPrefs;
  status: 'active' | 'suspended' | 'inactive';
  createdAt: string;
}

export type OrgNodeType = 'deputy' | 'branch' | 'zone' | 'unit';

export interface OrgNode {
  id: string;
  title: string;
  type: OrgNodeType;
  parentId: string | null;
  managerId?: string;
  managerName?: string;
  province?: string;
  /** شهرستان */
  city?: string;
  /** شهر یا روستا */
  locality?: string;
  address?: string;
  contactPhone?: string;
  studentCount?: number;
  classesCount?: number;
  active: boolean;
  notes?: string;
  registrationFee?: RegistrationFeeSettings;
}

export interface AcademicYear {
  id: string;
  title: string;          // e.g. "۱۴۰۳ - ۱۴۰۴"
  startDate: string;
  endDate: string;
  status: 'active' | 'closing' | 'closed';
  isDefault: boolean;
}

export interface Student {
  id: string;
  studentCode: string;
  fullName: string;
  nationalId: string;
  gender: 'male' | 'female';
  birthDate: string;
  phone: string;
  address: string;
  unitId: string;
  unitName: string;
  academicYearId: string;
  parentId: string;
  parentName: string;
  parentPhone: string;
  enrolledClassIds: string[];
  status: 'active' | 'transferred' | 'withdrawn';
  /** حکم اخراج / غیرفعال‌سازی توسط مدیر واحد */
  withdrawal?: { date: string; reason: string; byName: string };
  avatar?: string;
  totalAbsences: number;
  excusedAbsences: number;
  registrationDate?: string;
  achievements?: string[];
  notes?: string;
  /** اطلاعات سلامت و تماس اضطراری (محرمانه؛ فقط برای کادر مجاز و ولی) */
  health?: StudentHealth;
  /** ایمیل ولی برای ارسال اطلاع‌رسانی */
  parentEmail?: string;
}

export interface StudentHealth {
  allergies?: string;
  medicalConditions?: string;
  medications?: string;
  bloodType?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelation?: string;
  secondGuardianName?: string;
  secondGuardianPhone?: string;
  healthNotes?: string;
  updatedAt?: string;
}

export type BehaviorKind = 'positive' | 'negative' | 'note';

export interface BehaviorRecord {
  id: string;
  studentId: string;
  studentName: string;
  unitId: string;
  date: string;
  kind: BehaviorKind;
  category: string;
  /** شدت: ۱ کم، ۲ متوسط، ۳ جدی (برای موارد منفی) */
  severity: 1 | 2 | 3;
  description: string;
  recordedById: string;
  recordedByName: string;
  createdAt: number;
}

export interface FeePayment {
  id: string;
  amount: number;
  date: string;
  method?: string;
  receiptNumber?: string;
  receiptFileId?: string;
  note?: string;
  /** وضعیت تأیید: خالی یا confirmed = تأییدشده؛ pending = کارت‌به‌کارت منتظر تأیید مدیر واحد؛ rejected = ردشده */
  status?: 'confirmed' | 'pending' | 'rejected';
}

/** تنظیم شهریه‌ی ثبت‌نام آنلاین هر واحد (توسط مدیر همان واحد) */
export interface RegistrationFeeSettings {
  enabled: boolean;
  amount: number;
  cardNumber?: string;
  cardHolder?: string;
  note?: string;
}

export interface StudentFee {
  id: string;
  studentId: string;
  studentName: string;
  unitId: string;
  unitName: string;
  title: string;
  amount: number;
  dueDate: string;
  waived?: boolean;
  payments: FeePayment[];
  createdAt: number;
  createdByName: string;
}

export interface DirectMessage {
  id: string;
  threadId: string;
  fromUserId: string;
  fromName: string;
  fromRole: string;
  toUserId: string;
  toName: string;
  subject: string;
  body: string;
  aboutStudentId?: string;
  sentAt: number;
  readAt?: number;
}

export interface Parent {
  id: string;
  fullName: string;
  nationalId: string;
  phone: string;
  childrenIds: string[];
  studentIds?: string[];
  relation?: string;
}

export interface Coach {
  id: string;
  fullName: string;
  nationalId: string;
  phone: string;
  specialty: string;
  unitIds: string[];
  activeClassIds: string[];
  status: 'active' | 'inactive';
  rating: number; // 1-5
  certifications: string[];
  bio?: string;
}

export type ClassCategory = 'quran' | 'robotics' | 'cultural' | 'sports' | 'scientific' | 'art';

export interface ClassSchedule {
  day: string;
  time: string;
  location: string;
}

export interface ClassRoom {
  id: string;
  code: string;
  title: string;
  category: ClassCategory;
  unitId: string;
  unitName: string;
  academicYearId: string;
  targetGrade: string;
  capacity: number;
  coachIds: string[];
  coachNames: string[];
  enrolledStudentIds: string[];
  schedule: ClassSchedule[];
  status: 'active' | 'finished' | 'cancelled';
  description: string;
  /** زمان تعریف کلاس (برای شناسایی جلسات برگزارنشده) */
  createdAt?: number;
}

export type SessionStatus = 'scheduled' | 'conducted' | 'cancelled' | 'pending_followup';

export interface ClassSession {
  id: string;
  classId: string;
  classTitle: string;
  sessionNumber: number;
  date: string;
  title: string;
  coachId: string;
  coachName: string;
  status: SessionStatus;
  teachingNotes?: string;
  /** اگر جلسه لغو شده: توسط چه کسی و چرا */
  cancelledBy?: 'coach' | 'manager';
  cancelReason?: string;
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

export interface AttendanceRecord {
  id: string;
  sessionId: string;
  classId: string;
  studentId: string;
  studentName: string;
  status: AttendanceStatus;
  note?: string;
  loggedAt: string;
  loggedBy: string;
}

export interface Assignment {
  id: string;
  classId: string;
  classTitle: string;
  title: string;
  description: string;
  dueDate: string;
  maxScore: number;
  submissions: {
    studentId: string;
    studentName: string;
    submittedAt: string;
    content: string;
    score?: number;
    feedback?: string;
    status: 'submitted' | 'graded' | 'pending';
  }[];
}

export interface ExamQuestion {
  id: string;
  text: string;
  type: 'multiple_choice' | 'descriptive';
  options?: string[];
  correctAnswer?: number;
  points: number;
}

export interface Exam {
  id: string;
  classId: string;
  classTitle: string;
  title: string;
  examDate: string;
  durationMinutes: number;
  totalScore: number;
  questions: ExamQuestion[];
  results: {
    studentId: string;
    studentName: string;
    score: number;
    descriptiveGrade?: string;
    feedback?: string;
  }[];
}

export interface ReportCardItem {
  classId: string;
  classTitle: string;
  coachName: string;
  attendancePercent: number;
  continuousScore: number;  // نمره مستمر (از ۲۰)
  finalScore: number;       // نمره پایانی (از ۲۰)
  qualitativeGrade: string; // خیلی خوب، خوب، قابل قبول، نیازمند تلاش
  coachNote: string;
}

export interface ReportCard {
  id: string;
  studentId: string;
  studentName: string;
  academicYearId: string;
  academicYearTitle: string;
  unitId: string;
  unitName: string;
  issueDate: string;
  items: ReportCardItem[];
  averageScore: number;
  generalQualitativeEvaluation: string;
  unitManagerApproval: boolean;
  approvedAt?: string;
}

export type EventType = 'camp' | 'workshop' | 'competition' | 'meeting' | 'cultural';

export interface EventItem {
  id: string;
  title: string;
  type: EventType;
  organizer: string;
  unitIds: string[];
  date: string;
  location: string;
  capacity: number;
  registeredStudentIds: string[];
  requiresParentConsent: boolean;
  budgetExpense?: number;
  budgetIncome?: number;
  description: string;
  status: 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
}

export interface ConsentSlip {
  id: string;
  eventId: string;
  eventTitle: string;
  studentId: string;
  studentName: string;
  parentId: string;
  parentName: string;
  parentPhone?: string;
  unitId?: string;
  unitName?: string;
  status: 'approved' | 'rejected' | 'pending' | 'not_received';
  respondedAt?: string;
  notes?: string;
  sentAt?: string;
}

export type MeetingTargetAudience = 'managers_only' | 'managers_and_coaches' | 'coaches_only';

export interface MeetingAttendee {
  userId: string;
  userName: string;
  role: UserRole;
  unitId?: string;
  unitName?: string;
  attended: boolean | null; // true: حاضر, false: غایب, null: تعیین تکلیف نشده
  isExcused?: boolean;      // مرخصی / موجه
  notes?: string;
}

export interface StaffMeeting {
  id: string;
  title: string;
  targetAudience: MeetingTargetAudience;
  organizerRole: 'branch_lead' | 'unit_manager' | 'social_deputy';
  organizerName: string;
  unitId?: string;
  unitName?: string;
  date: string;
  time: string;
  location: string;
  agenda: string;
  status: 'scheduled' | 'conducted' | 'cancelled';
  attendees: MeetingAttendee[];
  summaryMinutes?: string;
  createdAt: string;
}

export interface WorkshopAttendee {
  userId: string;
  userName: string;
  role: UserRole;
  unitId?: string;
  unitName?: string;
  attended: boolean | null; // true, false, null
  isExcused?: boolean;
  score?: number; // نمره ارزیابی اختیاری
  notes?: string;
}

export interface TrainingWorkshop {
  id: string;
  title: string;
  topic: string;
  instructorName: string; // مربی کارگاه
  targetAudience: 'managers_only' | 'coaches_only' | 'both';
  unitIds?: string[];
  date: string;
  month: string; // e.g. "فروردین", "اردیبهشت", "خرداد", ...
  time: string;
  durationHours: number;
  location: string;
  capacity: number;
  status: 'upcoming' | 'completed' | 'cancelled';
  description: string;
  attendees: WorkshopAttendee[];
  createdAt: string;
}

export interface CertificateRecord {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  nationalId: string;
  unitId: string;
  unitName: string;
  certificateTitle: string; // e.g. "مدرک پایان دوره سطح ۱ منهج تربیتی نوجوان شکوفا"
  fieldOrCourse: string;
  issueDate: string;
  gpaOrGrade: string;
  issuedByManagerName: string;
  certificateNumber: string;
  notes?: string;
}

export interface CorrectiveAction {
  id: string;
  title: string;
  assignedTo: string;
  dueDate: string;
  status: 'pending' | 'in_progress' | 'resolved';
  resolutionNotes?: string;
}

export interface InspectionVisit {
  id: string;
  unitId: string;
  unitName: string;
  classId?: string;
  classTitle?: string;
  inspectorId: string;
  inspectorName: string;
  visitDate: string;
  status: 'scheduled' | 'completed' | 'followup_required';
  scores: {
    teachingQuality: number;       // out of 20
    studentEngagement: number;     // out of 20
    adherenceToSyllabus: number;   // out of 20
    documentation: number;         // out of 20
    overallScore: number;          // out of 20
  };
  strengths: string[];
  weaknesses: string[];
  correctiveActions: CorrectiveAction[];
  summaryReport: string;
}

export interface FinancialRecord {
  id: string;
  type: 'income' | 'expense';
  title: string;
  amount: number; // in Tomans
  category: string;
  unitId: string;
  unitName: string;
  date: string;
  recordedBy: string;
  receiptNumber?: string;
  notes?: string;
}

export interface LibraryResource {
  id: string;
  title: string;
  category: 'book' | 'pamphlet' | 'guideline' | 'form' | 'multimedia';
  targetRoles: UserRole[];
  unitId?: string;
  author: string;
  fileSize: string;
  uploadDate: string;
  downloadsCount: number;
  description: string;
  /** فایل واقعی (در IndexedDB همین دستگاه) */
  fileId?: string;
  fileName?: string;
}

export interface PhotoItem {
  id: string;
  caption: string;
  url: string;
}

export interface GalleryAlbum {
  id: string;
  title: string;
  unitId: string;
  unitName: string;
  date: string;
  eventId?: string;
  photos: PhotoItem[];
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'absence_alert' | 'consent_request' | 'exam' | 'broadcast' | 'financial' | 'inspection';
  /** قدیمی: یک نقش مخاطب. اعلان‌های جدید از targetRoles استفاده می‌کنند. */
  targetRole?: UserRole;
  /** گروه‌های مخاطب (چند نقش هم‌زمان) */
  targetRoles?: UserRole[];
  targetUserId?: string;
  /** مخاطب مشخص برای هشدار غیبت */
  targetStudentId?: string;
  targetParentId?: string;
  targetUnitId?: string;
  /** محدود به کلاس‌های مشخص (مربی، دانش‌آموز و ولیِ همان کلاس‌ها) */
  targetClassIds?: string[];
  /** متن تاریخ برای نمایش */
  date: string;
  /** زمان دقیق (ISO) برای مرتب‌سازی */
  createdAt?: string;
  /**
   * در حالت سرور: خوانده‌شدن توسط همین کاربر (هر ردیف سرور یک گیرنده دارد).
   * در حالت نمایشی استفاده نمی‌شود؛ به‌جای آن readBy به کار می‌رود.
   */
  isRead: boolean;
  /** حالت نمایشی: شناسه کاربرانی که اعلان را خوانده‌اند */
  readBy?: string[];
  priority: 'urgent' | 'normal' | 'info';
  linkTab?: string;
  /** شناسه فرستنده (برای رسید خواندن) */
  senderId?: string;
  /** این ردیف را سرور مخصوص همین کاربر فرستاده است (فیلتر دسترسی سمت سرور انجام شده) */
  serverDelivered?: boolean;
  batchId?: string;
}

export interface AuditLog {
  id: string;
  action: string;
  performedBy: string;
  userRole: string;
  entityType: string;
  entityId: string;
  timestamp: string;
  details: string;
}

export interface CartablePresets {
  inspectionStrengths: string[];
  inspectionWeaknesses: string[];
  correctiveAssignees: string[];
  targetGrades: string[];
  financeIncomeCategories: string[];
  financeExpenseCategories: string[];
  workshopTopics: string[];
  certificateTemplates: string[];
}


/** غیبت مربی در یک جلسه (کلاس برگزار نشد) — فقط برای مدیر همان واحد قابل مشاهده است */
export type CoachAbsenceStatus = 'absent' | 'excused' | 'holiday';

export interface CoachAttendanceRecord {
  id: string;
  sessionId: string;
  classId: string;
  classTitle: string;
  coachId: string;
  coachName: string;
  unitId: string;
  date: string;
  status: CoachAbsenceStatus;
  note?: string;
  /** اگر جلسه همزمان با ثبت غیبت ساخته شده باشد، هنگام حذف رکورد پاک می‌شود */
  createdSession: boolean;
  recordedById: string;
  recordedByName: string;
  createdAt: number;
}

/** نظرسنجی پایان کارگاه یا جلسه‌ی شاخه دانش‌آموزی (مربیان و مدیران واحدها) */
export type SurveyTargetType = 'workshop' | 'meeting';

export interface SurveyResponse {
  id: string;
  targetType: SurveyTargetType;
  targetId: string;
  targetTitle: string;
  respondentId: string;
  respondentName: string;
  respondentRole: 'coach' | 'unit_manager';
  unitId?: string;
  unitName?: string;
  ratings: { content: number; organization: number; usefulness: number; overall: number };
  strengths?: string;
  suggestions?: string;
  createdAt: number;
  updatedAt: number;
}

/** فعالیت جانبی مربی (فوق‌برنامه، مسابقه، برنامه مذهبی و ...) — با تأیید مدیر واحد */
export interface CoachActivity {
  id: string;
  coachId: string;
  coachUserId: string;
  coachName: string;
  unitId: string;
  unitName: string;
  title: string;
  category: string;
  date: string;
  durationHours?: number;
  participantsCount?: number;
  location?: string;
  description: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote?: string;
  reviewedByName?: string;
  createdAt: string;
}
