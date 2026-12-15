/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  User,
  UserRole,
  StudentHealth,
  BehaviorRecord,
  CoachAttendanceRecord,
  SurveyResponse,
  SurveyTargetType,
  CoachAbsenceStatus,
  StudentFee,
  FeePayment,
  RegistrationFeeSettings,
  DirectMessage,
  OrgNode,
  AcademicYear,
  Student,
  Parent,
  CoachActivity,
  UserPrefs,
  Coach,
  ClassRoom,
  ClassSession,
  AttendanceRecord,
  AttendanceStatus,
  Assignment,
  Exam,
  ReportCard,
  EventItem,
  ConsentSlip,
  InspectionVisit,
  FinancialRecord,
  LibraryResource,
  GalleryAlbum,
  NotificationItem,
  AuditLog,
  StaffMeeting,
  TrainingWorkshop,
  CertificateRecord,
  PhotoItem,
} from '../types';
import {
  INITIAL_USERS,
  INITIAL_ORG_NODES,
  INITIAL_ACADEMIC_YEARS,
  INITIAL_PARENTS,
  INITIAL_COACHES,
  INITIAL_CLASSES,
  INITIAL_STUDENTS,
  INITIAL_SESSIONS,
  INITIAL_ATTENDANCE,
  INITIAL_ASSIGNMENTS,
  INITIAL_EXAMS,
  INITIAL_REPORT_CARDS,
  INITIAL_EVENTS,
  INITIAL_CONSENTS,
  INITIAL_INSPECTIONS,
  INITIAL_FINANCIAL_RECORDS,
  INITIAL_LIBRARY_RESOURCES,
  INITIAL_ALBUMS,
  INITIAL_NOTIFICATIONS,
  INITIAL_AUDIT_LOGS,
  INITIAL_STAFF_MEETINGS,
  INITIAL_WORKSHOPS,
  INITIAL_COACH_ACTIVITIES,
  INITIAL_CERTIFICATES,
} from '../data/mockData';
import { isValidIranMobile, isValidCardNumber, normalizeNationalId, nationalIdProblem } from '../utils/validators';
import { todayJalaliText } from '../utils/dates';
import { todayJalali } from '../utils/jalaliCalendar';
import { applyAppTheme, cachedThemeId } from '../data/appThemes';
import { nonRejectedPaid } from '../utils/fees';
import { isDemoPaymentAllowed, isGatewayConfigured } from '../services/paymentService';
import { ensureFontLoaded, fontStack } from '../data/persianFonts';

/** قلم برنامه: بارگذاری فایل قلم و اعمال روی کل صفحه */
const applyAppFont = (id: string) => {
  const fid = id === 'system' ? 'tahoma' : id;
  ensureFontLoaded(fid);
  document.documentElement.style.setProperty('--app-font', fontStack(fid));
  document.documentElement.setAttribute('data-font', fid);
};
import { DEFAULT_DOC_TEMPLATE, normalizeDocTemplate, setDocTemplate, type DocTemplate } from '../utils/docTemplate';
import { DEFAULT_OPTION_LISTS, OptionItem, OptionListKey } from '../data/defaultOptionLists';
import { isServerMode } from '../services/supabaseClient';
import { serverApi, type InboxRow, type SentBatch } from '../services/serverApi';
import { SyncEngine, SYNC_COLLECTIONS, SETTINGS_COLLECTION, type RecordChange, type SyncStatus } from '../services/syncEngine';
import { getVisibleNotifications, isNotificationReadBy, migrateLegacyNotifications } from '../utils/notificationAccess';

const STORAGE_KEY = 'NOJAVAN_SHOKOOFA_STORAGE_V2';

/** حالت نمایشی: داده‌ها فقط در مرورگر همین دستگاه (برای توسعه و تست). در حالت سرور false است. */
const DEMO = !isServerMode;

/** کاربر خالی پیش از ورود (در حالت سرور) */
const GUEST_USER: User = {
  id: '',
  fullName: '',
  username: '',
  nationalId: '',
  phone: '',
  role: 'student',
  status: 'inactive',
  createdAt: '',
};

export const PASSWORD_MIN_LENGTH = 8;

const formatFaDateTime = (iso?: string | null): string => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('fa-IR', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
};

/** ردیف اعلان دریافتی از سرور → ساختار اعلان برنامه */
const inboxToNotification = (row: InboxRow): NotificationItem => ({
  id: row.id,
  title: row.title,
  message: row.body,
  type: (row.kind as NotificationItem['type']) || 'broadcast',
  targetStudentId: row.studentId || undefined,
  targetUnitId: row.unitId || undefined,
  date: formatFaDateTime(row.createdAt),
  createdAt: row.createdAt,
  isRead: !!row.readAt,
  priority: row.priority || 'normal',
  linkTab: row.linkTab || undefined,
  serverDelivered: true,
  batchId: row.batchId,
  senderId: row.senderId || undefined,
});

/** گیرنده یک اعلان و وضعیت خواندن آن (رسید خواندن) */
export interface NotificationReceipt {
  userId: string;
  name: string;
  role: UserRole;
  unitName?: string;
  readAt?: string | null;
}

/** اعلان ارسالی کاربر فعلی (برای فهرست «ارسال‌شده‌ها») */
export interface SentNotificationSummary {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  total: number;
  read: number;
  audienceLabel?: string;
}

export interface SendNotificationInput {
  title: string;
  message: string;
  /** گروه‌های مخاطب؛ خالی = همه نقش‌های مجاز برای فرستنده */
  roles: UserRole[];
  /** فقط برای مدیران شبکه: محدود به یک واحد */
  unitId?: string;
  /** محدود به کلاس‌های مشخص (مدیر واحد و مربی) */
  classIds?: string[];
  priority?: 'urgent' | 'normal' | 'info';
  linkTab?: string;
}

// تبدیل ارقام فارسی/عربی به انگلیسی (برای نام کاربری و کد ملی)
const normalizeDigits = (input: string): string =>
  (input || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface StudentRegistrationInput {
  fullName: string;
  nationalId: string;
  phone: string;
  parentName: string;
  parentPhone: string;
  unitId: string;
  gender: 'male' | 'female';
  birthDate: string;
  password?: string;
  email?: string;
}

export interface RegistrationPaymentInput {
  method: 'online' | 'card';
  /** کد رهگیری درگاه یا شماره پیگیری کارت‌به‌کارت */
  referenceCode: string;
}

export interface CreateUserAccountInput {
  fullName: string;
  nationalId: string;
  phone: string;
  email?: string;
  role: UserRole;
  unitId?: string;
  unitName?: string;
  coachId?: string;
  /** برای حساب دانش‌آموز: پرونده دانش‌آموز */
  studentId?: string;
  /** برای حساب ولی: شناسه ولی (همان parentId پرونده دانش‌آموز) */
  parentId?: string;
  tempPassword: string;
}

interface AppStoreContextType {
  currentUser: User;
  users: User[];
  orgNodes: OrgNode[];
  academicYears: AcademicYear[];
  selectedAcademicYearId: string;
  students: Student[];
  parents: Parent[];
  coaches: Coach[];
  classes: ClassRoom[];
  sessions: ClassSession[];
  attendance: AttendanceRecord[];
  assignments: Assignment[];
  exams: Exam[];
  reportCards: ReportCard[];
  events: EventItem[];
  consents: ConsentSlip[];
  inspections: InspectionVisit[];
  finances: FinancialRecord[];
  library: LibraryResource[];
  albums: GalleryAlbum[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  staffMeetings: StaffMeeting[];
  workshops: TrainingWorkshop[];
  certificates: CertificateRecord[];

  // Navigation & UI state
  activeTab: string;
  activeSubView: { type: string; id?: string } | null;
  searchQuery: string;
  isSearchOpen: boolean;
  isRoleSwitcherOpen: boolean;

  // Setters & Actions
  setCurrentUser: (user: User) => void;
  setActiveTab: (tab: string, subView?: { type: string; id?: string } | null) => void;
  setActiveSubView: (subView: { type: string; id?: string } | null) => void;
  setSelectedAcademicYearId: (yearId: string) => void;
  setSearchQuery: (query: string) => void;
  setIsSearchOpen: (open: boolean) => void;
  setIsRoleSwitcherOpen: (open: boolean) => void;

  // Domain Actions
  logAudit: (action: string, entityType: string, entityId: string, details: string) => void;
  addStudent: (data: Omit<Student, 'id' | 'totalAbsences' | 'excusedAbsences'>) => Student;
  /** ثبت دانش‌آموز با مشخصات پدر: پرونده و حساب ولی خودکار ساخته یا به ولی موجود وصل می‌شود */
  registerStudentWithFather: (
    data: Omit<Student, 'id' | 'totalAbsences' | 'excusedAbsences' | 'parentId' | 'parentName' | 'parentPhone'>,
    father: { fullName: string; nationalId: string; phone: string }
  ) => Promise<{ student: Student; linkedToExisting: boolean; account?: { username: string; password?: string; existed: boolean }; accountError?: string }>;
  updateStudent: (id: string, partial: Partial<Student>) => void;
  enrollStudentInClasses: (studentId: string, classIds: string[]) => void;
  transferStudentUnit: (studentId: string, targetUnitId: string, targetUnitName: string) => void;
  addClass: (data: Omit<ClassRoom, 'id' | 'enrolledStudentIds'>) => ClassRoom;
  updateClass: (id: string, partial: Partial<ClassRoom>) => void;
  addCoach: (data: Omit<Coach, 'id'>) => Coach;
  updateCoach: (id: string, partial: Partial<Coach>) => void;
  addSession: (data: Omit<ClassSession, 'id'>) => ClassSession;
  updateSession: (id: string, partial: Partial<ClassSession>) => void;
  logSessionAttendance: (sessionId: string, records: { studentId: string; status: AttendanceStatus; note?: string }[]) => void;
  addAssignment: (data: Omit<Assignment, 'id' | 'submissions'>) => Assignment;
  updateAssignment: (id: string, partial: Partial<Assignment>) => void;
  deleteAssignment: (id: string) => void;
  updateExam: (id: string, partial: Partial<Exam>) => void;
  deleteExam: (id: string) => void;
  submitAssignment: (asgId: string, studentId: string, content: string) => void;
  gradeAssignmentSubmission: (asgId: string, studentId: string, score: number, feedback: string) => void;
  addExam: (data: Omit<Exam, 'id' | 'results'>) => Exam;
  submitExamResult: (examId: string, result: { studentId: string; studentName: string; score: number; descriptiveGrade?: string; feedback?: string }) => void;
  generateReportCard: (studentId: string, academicYearId: string) => ReportCard | null;
  approveReportCard: (reportCardId: string) => void;
  addOrgNode: (node: Omit<OrgNode, 'id'>) => OrgNode;
  updateOrgNode: (id: string, partial: Partial<OrgNode>) => void;
  addAcademicYear: (year: Omit<AcademicYear, 'id'>) => AcademicYear;
  setAcademicYearStatus: (yearId: string, status: 'active' | 'closing' | 'closed') => void;
  addInspectionVisit: (visit: Omit<InspectionVisit, 'id'>) => InspectionVisit;
  updateCorrectiveAction: (visitId: string, actionId: string, status: 'pending' | 'in_progress' | 'resolved', resolutionNotes?: string) => void;
  addFinancialRecord: (record: Omit<FinancialRecord, 'id' | 'recordedBy'>) => FinancialRecord;
  addEvent: (event: Omit<EventItem, 'id' | 'registeredStudentIds'>) => EventItem;
  respondToConsent: (consentId: string, status: 'approved' | 'rejected', notes?: string) => void;
  uploadLibraryResource: (resource: Omit<LibraryResource, 'id' | 'downloadsCount' | 'uploadDate'>) => LibraryResource;
  markNotificationAsRead: (notifId: string) => void;
  markAllNotificationsAsRead: () => void;
  sendBroadcastNotification: (input: SendNotificationInput) => Promise<{ success: boolean; message: string }>;
  /** اعلان‌هایی که کاربر فعلی فرستاده (با تعداد خوانده‌شده) */
  sentNotifications: SentNotificationSummary[];
  /** گیرندگان یک اعلان ارسالی و وضعیت خواندن هر نفر */
  getNotificationReceipts: (sentId: string) => Promise<NotificationReceipt[]>;
  /** گروه‌هایی که کاربر فعلی می‌تواند برایشان اعلان بفرستد */
  allowedNotificationRoles: (role: UserRole) => UserRole[];
  addStaffMeeting: (meeting: Omit<StaffMeeting, 'id' | 'createdAt'>) => StaffMeeting;
  updateMeetingAttendance: (meetingId: string, attendeeId: string, attended: boolean | null, isExcused?: boolean, notes?: string) => void;
  addTrainingWorkshop: (workshop: Omit<TrainingWorkshop, 'id' | 'createdAt'>) => TrainingWorkshop;
  updateWorkshopAttendance: (workshopId: string, attendeeId: string, attended: boolean | null, isExcused?: boolean, score?: number, notes?: string) => void;
  issueStudentCertificate: (cert: Omit<CertificateRecord, 'id'>) => CertificateRecord;
  updateConsentStatus: (consentId: string, status: 'approved' | 'rejected' | 'pending' | 'not_received', notes?: string) => void;
  sendConsentReminder: (consentId: string) => { success: boolean; message: string };
  addAlbum: (album: Omit<GalleryAlbum, 'id'>) => GalleryAlbum;
  addPhotoToAlbum: (albumId: string, photo: PhotoItem) => void;
  updateFinancialRecord: (id: string, partial: Partial<FinancialRecord>) => void;
  deleteFinancialRecord: (id: string) => void;

  // ابزارهای مدیر فنی سامانه (ویرایش متن‌ها و لیست‌ها)
  uiTexts: Record<string, string>;
  setUiText: (original: string, replacement: string | null) => void;
  resetUiTexts: () => void;
  isTextEditMode: boolean;
  setIsTextEditMode: (val: boolean) => void;
  optionLists: Record<OptionListKey, OptionItem[]>;
  setOptionList: (key: OptionListKey, items: OptionItem[]) => void;
  resetOptionList: (key: OptionListKey) => void;
  /** قالب خروجی‌های PDF و اکسل (فقط مدیر سامانه ویرایش می‌کند) */
  docTemplate: DocTemplate;
  updateDocTemplate: (patch: Partial<DocTemplate>) => void;
  resetDocTemplate: () => void;
  adminSaveRecord: (collection: string, record: any) => void;
  adminDeleteRecord: (collection: string, id: string) => void;

  // Auth state & methods
  isAuthenticated: boolean;
  setIsAuthenticated: (val: boolean) => void;
  login: (username: string, password: string, expectedRole?: UserRole) => Promise<{ success: boolean; message?: string; user?: User }>;
  logout: () => Promise<void>;
  requestPasswordResetOtp: (phone: string, nationalId?: string) => Promise<{ success: boolean; message: string; demoCode?: string }>;
  resetPasswordWithOtp: (phone: string, otpCode: string, newPassword: string, nationalId?: string) => Promise<{ success: boolean; message: string }>;
  createUserAccount: (data: CreateUserAccountInput) => Promise<{ success: boolean; message: string; user?: User }>;
  changeOwnPassword: (userId: string, newPassword: string) => Promise<{ success: boolean; message: string }>;
  changeOwnPasswordWithCurrent: (current: string, next: string) => Promise<{ success: boolean; message: string }>;
  checkStudentRegistration: (data: StudentRegistrationInput) => Promise<{ success: boolean; message: string }>;
  registerStudentAccount: (
    data: StudentRegistrationInput,
    payment?: RegistrationPaymentInput
  ) => Promise<{ success: boolean; message: string; user?: User; username?: string }>;
  updateRegistrationFee: (unitId: string, settings: RegistrationFeeSettings) => { success: boolean; message: string };
  confirmFeePayment: (feeId: string, paymentId: string, approve: boolean) => void;
  deleteOrgNode: (id: string) => void;
  updateUserCredentials: (userId: string, newUsername?: string, newPassword?: string) => Promise<{ success: boolean; message: string }>;
  /** حذف کامل حساب کاربری (طبق سلسله‌مراتب مجوزها) */
  deleteUserAccount: (userId: string) => Promise<{ success: boolean; message: string }>;
  updateUserProfile: (userId: string, updates: Partial<User>) => Promise<{ success: boolean; message: string }>;

  // حالت سرور
  /** true = داده‌ها روی سرور مرکزی؛ false = حالت نمایشی (فقط همین دستگاه) */
  isServerMode: boolean;
  /** در حال بازیابی نشست قبلی */
  authLoading: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
  dismissSyncError: () => void;
  syncNow: () => Promise<void>;
  /** واحدهای فعال برای فرم ثبت‌نام (در حالت سرور پیش از ورود) */
  registrationUnits: OrgNode[];

  // Appearance & Display Settings
  isUserAccountOpen: boolean;
  setIsUserAccountOpen: (val: boolean) => void;
  themeMode: 'light' | 'dark';
  setThemeMode: (mode: 'light' | 'dark') => void;
  fontFamily: string;
  setFontFamily: (font: string) => void;
  fontSizeScale: string;
  setFontSizeScale: (scale: string) => void;

  // Utilities
  resetToDefaults: () => void;
  clearDemoData: () => void;

  // سلامت، رفتار، شهریه، پیام
  behaviorRecords: BehaviorRecord[];
  studentFees: StudentFee[];
  coachActivities: CoachActivity[];
  /** ذخیره تنظیمات شخصی روی حساب کاربر (میز کار، پوسته) */
  saveMyPrefs: (patch: Partial<UserPrefs>) => Promise<{ success: boolean; message: string }>;
  saveCoachActivity: (data: Partial<CoachActivity> & { title: string; category: string; date: string; description: string; unitId: string }) => { success: boolean; message: string };
  deleteCoachActivity: (id: string) => { success: boolean; message: string };
  reviewCoachActivity: (id: string, status: 'approved' | 'rejected', note?: string) => { success: boolean; message: string };
  messages: DirectMessage[];
  storageWarning: boolean;
  dismissStorageWarning: () => void;
  updateStudentHealth: (studentId: string, health: StudentHealth, parentEmail?: string) => void;
  addBehaviorRecord: (data: Omit<BehaviorRecord, 'id' | 'createdAt' | 'recordedById' | 'recordedByName'>) => void;
  deleteBehaviorRecord: (id: string) => void;
  coachAttendance: CoachAttendanceRecord[];
  setCoachException: (data: {
    classId: string;
    coachId: string;
    date: string;
    status: CoachAbsenceStatus | null;
    note?: string;
  }) => { success: boolean; message: string };
  cancelSessionByCoach: (sessionId: string, reason: string) => { success: boolean; message: string };
  restoreSession: (sessionId: string) => void;
  surveyResponses: SurveyResponse[];
  submitSurvey: (data: {
    targetType: SurveyTargetType;
    targetId: string;
    ratings: SurveyResponse['ratings'];
    strengths?: string;
    suggestions?: string;
  }) => { success: boolean; message: string };
  addStudentFee: (data: { studentId: string; title: string; amount: number; dueDate: string }) => { success: boolean; message: string };
  updateStudentFee: (id: string, partial: Partial<Pick<StudentFee, 'title' | 'amount' | 'dueDate' | 'waived'>>) => void;
  addFeePayment: (feeId: string, payment: Omit<FeePayment, 'id'>) => { success: boolean; message: string };
  deleteStudentFee: (id: string) => void;
  sendDirectMessage: (data: { toUserId: string; subject: string; body: string; aboutStudentId?: string; threadId?: string }) => { success: boolean; message: string };
  markMessageRead: (id: string) => void;
  exportDataJson: () => void;
  importDataJson: (jsonString: string) => boolean;
}

const AppStoreContext = createContext<AppStoreContextType | null>(null);

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Load initial state or local storage
  const [hasLoaded, setHasLoaded] = useState(false);
  const [currentUser, setCurrentUser] = useState<User>(DEMO ? INITIAL_USERS[2] : GUEST_USER);
  const [users, setUsers] = useState<User[]>(DEMO ? INITIAL_USERS : []);
  const [orgNodes, setOrgNodes] = useState<OrgNode[]>(DEMO ? INITIAL_ORG_NODES : []);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>(DEMO ? INITIAL_ACADEMIC_YEARS : []);
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState<string>('year_1403');
  const [students, setStudents] = useState<Student[]>(DEMO ? INITIAL_STUDENTS : []);
  const [parents, setParents] = useState<Parent[]>(DEMO ? INITIAL_PARENTS : []);
  const [coaches, setCoaches] = useState<Coach[]>(DEMO ? INITIAL_COACHES : []);
  const [classes, setClasses] = useState<ClassRoom[]>(DEMO ? INITIAL_CLASSES : []);
  const [sessions, setSessions] = useState<ClassSession[]>(DEMO ? INITIAL_SESSIONS : []);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(DEMO ? INITIAL_ATTENDANCE : []);
  const [assignments, setAssignments] = useState<Assignment[]>(DEMO ? INITIAL_ASSIGNMENTS : []);
  const [exams, setExams] = useState<Exam[]>(DEMO ? INITIAL_EXAMS : []);
  const [reportCards, setReportCards] = useState<ReportCard[]>(DEMO ? INITIAL_REPORT_CARDS : []);
  const [events, setEvents] = useState<EventItem[]>(DEMO ? INITIAL_EVENTS : []);
  const [consents, setConsents] = useState<ConsentSlip[]>(DEMO ? INITIAL_CONSENTS : []);
  const [inspections, setInspections] = useState<InspectionVisit[]>(DEMO ? INITIAL_INSPECTIONS : []);
  const [finances, setFinances] = useState<FinancialRecord[]>(DEMO ? INITIAL_FINANCIAL_RECORDS : []);
  const [library, setLibrary] = useState<LibraryResource[]>(DEMO ? INITIAL_LIBRARY_RESOURCES : []);
  const [albums, setAlbums] = useState<GalleryAlbum[]>(DEMO ? INITIAL_ALBUMS : []);
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => (DEMO ? migrateLegacyNotifications(INITIAL_NOTIFICATIONS) : []));
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(DEMO ? INITIAL_AUDIT_LOGS : []);
  const [staffMeetings, setStaffMeetings] = useState<StaffMeeting[]>(DEMO ? INITIAL_STAFF_MEETINGS : []);
  const [workshops, setWorkshops] = useState<TrainingWorkshop[]>(DEMO ? INITIAL_WORKSHOPS : []);
  const [certificates, setCertificates] = useState<CertificateRecord[]>(DEMO ? INITIAL_CERTIFICATES : []);
  const [behaviorRecords, setBehaviorRecords] = useState<BehaviorRecord[]>([]);
  const [coachAttendance, setCoachAttendance] = useState<CoachAttendanceRecord[]>([]);
  const [surveyResponses, setSurveyResponses] = useState<SurveyResponse[]>([]);
  const [studentFees, setStudentFees] = useState<StudentFee[]>([]);
  const [coachActivities, setCoachActivities] = useState<CoachActivity[]>(DEMO ? INITIAL_COACH_ACTIVITIES : []);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [storageWarning, setStorageWarning] = useState<boolean>(false);
  const [uiTexts, setUiTexts] = useState<Record<string, string>>({});
  const [isTextEditMode, setIsTextEditMode] = useState<boolean>(false);
  const [optionLists, setOptionLists] = useState<Record<OptionListKey, OptionItem[]>>(DEFAULT_OPTION_LISTS);
  const [docTemplate, setDocTemplateState] = useState<DocTemplate>(DEFAULT_DOC_TEMPLATE);
  // ابزار ساخت PDF/اکسل همیشه آخرین قالب را می‌خواند
  useEffect(() => {
    setDocTemplate(docTemplate);
  }, [docTemplate]);

  // حالت سرور: وضعیت ورود و همگام‌سازی
  const engineRef = useRef<SyncEngine | null>(null);
  const trackedRef = useRef<Record<string, unknown>>({});
  const [authLoading, setAuthLoading] = useState<boolean>(!DEMO);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({ pending: 0, online: true, syncing: false });
  const [syncError, setSyncError] = useState<string | null>(null);
  const [serverSent, setServerSent] = useState<SentBatch[]>([]);
  const [publicUnits, setPublicUnits] = useState<OrgNode[]>([]);

  // Auth state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (!DEMO) return false;
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('NOJAVAN_AUTH') === 'true';
    }
    return false;
  });
  const [otpCodes, setOtpCodes] = useState<Record<string, { code: string; expiresAt: number; attempts: number }>>({});

  // UI state
  const [activeTab, setActiveTabState] = useState<string>('dashboard');
  const [activeSubView, setActiveSubView] = useState<{ type: string; id?: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [isRoleSwitcherOpen, setIsRoleSwitcherOpen] = useState<boolean>(false);
  const [isUserAccountOpen, setIsUserAccountOpen] = useState<boolean>(false);

  // Appearance Settings
  const [themeMode, setThemeModeState] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('NOJAVAN_THEME') as 'light' | 'dark') || 'light';
    }
    return 'light';
  });
  const [fontFamily, setFontFamilyState] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('NOJAVAN_FONT_V2') || 'vazirmatn';
    }
    return 'vazirmatn';
  });
  const [fontSizeScale, setFontSizeScaleState] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('NOJAVAN_FONT_SIZE') || 'normal';
    }
    return 'normal';
  });

  const setThemeMode = (mode: 'light' | 'dark') => {
    setThemeModeState(mode);
    if (typeof window !== 'undefined') {
      localStorage.setItem('NOJAVAN_THEME', mode);
      if (mode === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }
  };

  const setFontFamily = (font: string) => {
    setFontFamilyState(font);
    if (typeof window !== 'undefined') {
      localStorage.setItem('NOJAVAN_FONT_V2', font);
      applyAppFont(font);
    }
  };

  const setFontSizeScale = (scale: string) => {
    setFontSizeScaleState(scale);
    if (typeof window !== 'undefined') {
      localStorage.setItem('NOJAVAN_FONT_SIZE', scale);
      document.documentElement.setAttribute('data-font-size', scale);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = (localStorage.getItem('NOJAVAN_THEME') as 'light' | 'dark') || 'light';
      if (savedTheme === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      applyAppFont(localStorage.getItem('NOJAVAN_FONT_V2') || 'vazirmatn');
      applyAppTheme(cachedThemeId());

      const savedScale = localStorage.getItem('NOJAVAN_FONT_SIZE') || 'normal';
      document.documentElement.setAttribute('data-font-size', savedScale);
    }
  }, []);

  // Initialize from LocalStorage (فقط حالت نمایشی)
  useEffect(() => {
    if (!DEMO) {
      setHasLoaded(true);
      return;
    }
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.users) setUsers(parsed.users);
        if (parsed.orgNodes) setOrgNodes(parsed.orgNodes);
        if (parsed.academicYears) setAcademicYears(parsed.academicYears);
        if (parsed.selectedAcademicYearId) setSelectedAcademicYearId(parsed.selectedAcademicYearId);
        if (parsed.students) setStudents(parsed.students);
        if (parsed.parents) setParents(parsed.parents);
        if (parsed.coaches) setCoaches(parsed.coaches);
        if (parsed.classes) setClasses(parsed.classes);
        if (parsed.sessions) setSessions(parsed.sessions);
        if (parsed.attendance) setAttendance(parsed.attendance);
        if (parsed.assignments) setAssignments(parsed.assignments);
        if (parsed.exams) setExams(parsed.exams);
        if (parsed.reportCards) setReportCards(parsed.reportCards);
        if (parsed.events) setEvents(parsed.events);
        if (parsed.consents) setConsents(parsed.consents);
        if (parsed.inspections) setInspections(parsed.inspections);
        if (parsed.finances) setFinances(parsed.finances);
        if (parsed.library) setLibrary(parsed.library);
        if (parsed.albums) setAlbums(parsed.albums);
        if (parsed.notifications) setNotifications(migrateLegacyNotifications(parsed.notifications));
        if (parsed.auditLogs) setAuditLogs(parsed.auditLogs);
        if (parsed.staffMeetings) setStaffMeetings(parsed.staffMeetings);
        if (parsed.workshops) setWorkshops(parsed.workshops);
        if (parsed.certificates) setCertificates(parsed.certificates);
        if (parsed.behaviorRecords) setBehaviorRecords(parsed.behaviorRecords);
        if (parsed.coachAttendance) setCoachAttendance(parsed.coachAttendance);
        if (parsed.surveyResponses) setSurveyResponses(parsed.surveyResponses);
        if (parsed.studentFees) setStudentFees(parsed.studentFees);
        if (parsed.coachActivities) setCoachActivities(parsed.coachActivities);
        if (parsed.messages) setMessages(parsed.messages);
        if (parsed.uiTexts) setUiTexts(parsed.uiTexts);
        if (parsed.optionLists) setOptionLists({ ...DEFAULT_OPTION_LISTS, ...parsed.optionLists });
        if (parsed.docTemplate) setDocTemplateState(normalizeDocTemplate(parsed.docTemplate));
        if (parsed.currentUserId) {
          const u = (parsed.users || INITIAL_USERS).find((x: User) => x.id === parsed.currentUserId);
          if (u) setCurrentUser(u);
        }
        if (typeof window !== 'undefined') {
          const authUser = sessionStorage.getItem('NOJAVAN_AUTH_USER');
          if (authUser) {
            const u = (parsed.users || INITIAL_USERS).find((x: User) => x.id === authUser);
            if (u) setCurrentUser(u);
          }
        }
      }
    } catch (e) {
      console.error('Failed to load from localStorage', e);
    } finally {
      setHasLoaded(true);
    }
  }, []);

  // Save to LocalStorage whenever state updates (فقط حالت نمایشی؛ در حالت سرور داده‌ها روی سرور است)
  useEffect(() => {
    if (!hasLoaded || !DEMO) return;
    try {
      const payload = {
        users,
        orgNodes,
        academicYears,
        selectedAcademicYearId,
        students,
        parents,
        coaches,
        classes,
        sessions,
        attendance,
        assignments,
        exams,
        reportCards,
        events,
        consents,
        inspections,
        finances,
        library,
        albums,
        notifications,
        auditLogs,
        staffMeetings,
        workshops,
        certificates,
        behaviorRecords,
        coachAttendance,
        surveyResponses,
        studentFees,
        coachActivities,
        messages,
        uiTexts,
        optionLists,
        docTemplate,
        currentUserId: currentUser.id,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      console.error('Failed to save to localStorage', e);
      // معمولاً حافظه مرورگر پر شده است (مثلاً به‌خاطر عکس‌های زیاد)
      setStorageWarning(true);
    }
  }, [
    hasLoaded,
    users,
    orgNodes,
    academicYears,
    selectedAcademicYearId,
    students,
    parents,
    coaches,
    classes,
    sessions,
    attendance,
    assignments,
    exams,
    reportCards,
    events,
    consents,
    inspections,
    finances,
    library,
    albums,
    notifications,
    auditLogs,
    staffMeetings,
    workshops,
    certificates,
    behaviorRecords,
    coachAttendance,
    surveyResponses,
    studentFees,
    coachActivities,
    messages,
    uiTexts,
    optionLists,
    docTemplate,
    currentUser,
  ]);

  const setActiveTab = (tab: string, subView?: { type: string; id?: string } | null) => {
    setActiveTabState(tab);
    if (subView !== undefined) {
      setActiveSubView(subView);
    } else {
      setActiveSubView(null);
    }
  };

  const logAudit = (action: string, entityType: string, entityId: string, details: string) => {
    // در حالت سرور، گزارش عملیات را خود سرور برای هر ذخیره ثبت می‌کند
    if (!DEMO) return;
    const newLog: AuditLog = {
      id: `log_${Date.now()}`,
      action,
      performedBy: currentUser.fullName,
      userRole: currentUser.role,
      entityType,
      entityId,
      timestamp: new Date().toLocaleDateString('fa-IR') + ' ' + new Date().toLocaleTimeString('fa-IR'),
      details,
    };
    setAuditLogs((prev) => [newLog, ...prev]);
  };

  const addStudent = (data: Omit<Student, 'id' | 'totalAbsences' | 'excusedAbsences'>): Student => {
    const newId = `std_${Date.now()}`;
    const newStudent: Student = {
      ...data,
      id: newId,
      totalAbsences: 0,
      excusedAbsences: 0,
    };
    setStudents((prev) => [newStudent, ...prev]);
    // Also update class enrollment lists
    data.enrolledClassIds.forEach((clsId) => {
      setClasses((prevClasses) =>
        prevClasses.map((cls) =>
          cls.id === clsId && !cls.enrolledStudentIds.includes(newId)
            ? { ...cls, enrolledStudentIds: [...cls.enrolledStudentIds, newId] }
            : cls
        )
      );
    });
    logAudit('ثبت‌نام دانش‌آموز جدید', 'Student', newId, `ایجاد پرونده برای ${data.fullName} در واحد ${data.unitName}`);
    return newStudent;
  };

  // ---------------- فعالیت‌های جانبی مربیان ----------------
  const myCoachRecord = () => coaches.find((c) => c.id === currentUser.coachId);

  const saveCoachActivity: AppStoreContextType['saveCoachActivity'] = (data) => {
    if (currentUser.role !== 'coach') return { success: false, message: 'فقط مربی فعالیت جانبی ثبت می‌کند.' };
    if (!data.title.trim() || !data.date || !data.unitId) return { success: false, message: 'عنوان، تاریخ و واحد را وارد کنید.' };
    const unit = orgNodes.find((n) => n.id === data.unitId);
    if (data.id) {
      const old = coachActivities.find((a) => a.id === data.id);
      if (!old || old.coachUserId !== currentUser.id) return { success: false, message: 'این فعالیت پیدا نشد.' };
      if (old.status !== 'pending') return { success: false, message: 'فعالیت بررسی‌شده توسط مدیر قابل ویرایش نیست.' };
      setCoachActivities((prev) =>
        prev.map((a) => (a.id === data.id ? { ...a, ...data, unitName: unit?.title || a.unitName, status: 'pending' } : a))
      );
      return { success: true, message: 'تغییرات ذخیره شد.' };
    }
    const item: CoachActivity = {
      id: `act_${Date.now()}`,
      coachId: myCoachRecord()?.id || currentUser.coachId || '',
      coachUserId: currentUser.id,
      coachName: currentUser.fullName,
      unitId: data.unitId,
      unitName: unit?.title || '',
      title: data.title.trim(),
      category: data.category,
      date: data.date,
      durationHours: data.durationHours,
      participantsCount: data.participantsCount,
      location: data.location,
      description: data.description,
      status: 'pending',
      createdAt: todayJalaliText(),
    };
    setCoachActivities((prev) => [item, ...prev]);
    logAudit('ثبت فعالیت جانبی', 'CoachActivity', item.id, `${item.title} — ${currentUser.fullName}`);
    return { success: true, message: 'فعالیت ثبت شد و برای تأیید به مدیر واحد ارسال شد.' };
  };

  const deleteCoachActivity: AppStoreContextType['deleteCoachActivity'] = (id) => {
    const old = coachActivities.find((a) => a.id === id);
    if (!old) return { success: false, message: 'پیدا نشد.' };
    const own = currentUser.role === 'coach' && old.coachUserId === currentUser.id && old.status === 'pending';
    const mgr = currentUser.role === 'unit_manager' && old.unitId === currentUser.unitId;
    if (!own && !mgr) return { success: false, message: 'اجازه حذف این فعالیت را ندارید.' };
    setCoachActivities((prev) => prev.filter((a) => a.id !== id));
    return { success: true, message: 'حذف شد.' };
  };

  const reviewCoachActivity: AppStoreContextType['reviewCoachActivity'] = (id, status, note) => {
    const old = coachActivities.find((a) => a.id === id);
    if (!old) return { success: false, message: 'پیدا نشد.' };
    if (currentUser.role !== 'unit_manager' || old.unitId !== currentUser.unitId)
      return { success: false, message: 'تأیید فعالیت فقط با مدیر همان واحد است.' };
    setCoachActivities((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status, reviewNote: note?.trim() || undefined, reviewedByName: currentUser.fullName } : a))
    );
    logAudit(status === 'approved' ? 'تأیید فعالیت جانبی' : 'رد فعالیت جانبی', 'CoachActivity', id, old.title);
    return { success: true, message: status === 'approved' ? 'فعالیت تأیید شد.' : 'فعالیت رد شد.' };
  };

  /** رمز موقت خوانا (بدون حروف شبیه به هم) */
  const makeTempPassword = () => {
    const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    const rnd = new Uint32Array(8);
    (globalThis.crypto || (window as any).crypto).getRandomValues(rnd);
    return Array.from(rnd, (n) => chars[n % chars.length]).join('');
  };

  const registerStudentWithFather: AppStoreContextType['registerStudentWithFather'] = async (data, father) => {
    const nid = normalizeNationalId(father.nationalId);
    const existing = parents.find((p) => normalizeNationalId(p.nationalId || '') === nid);
    const parentId = existing?.id || `par_${Date.now()}`;
    const student = addStudent({ ...data, parentId, parentName: father.fullName.trim(), parentPhone: father.phone.trim() });
    if (existing) {
      setParents((prev) =>
        prev.map((p) =>
          p.id === existing.id
            ? {
                ...p,
                childrenIds: Array.from(new Set([...(p.childrenIds || []), student.id])),
                studentIds: Array.from(new Set([...(p.studentIds || p.childrenIds || []), student.id])),
              }
            : p
        )
      );
    } else {
      const newParent: Parent = {
        id: parentId,
        fullName: father.fullName.trim(),
        nationalId: nid,
        phone: father.phone.trim(),
        childrenIds: [student.id],
        studentIds: [student.id],
        relation: 'پدر',
      };
      setParents((prev) => [newParent, ...prev]);
    }

    // حساب ولی: اگر از قبل هست (فرزند دیگر)، همان؛ وگرنه ساخت با رمز موقت
    const accountExists = users.find(
      (u) => u.role === 'parent' && (u.parentId === parentId || normalizeDigits(u.username || '') === nid)
    );
    if (accountExists) {
      return { student, linkedToExisting: !!existing, account: { username: accountExists.username, existed: true } };
    }
    // در حالت سرور، اول پرونده‌ها به سرور برسد
    if (!DEMO) {
      await new Promise((r) => setTimeout(r, 80));
      await engineRef.current?.syncNow().catch(() => undefined);
    }
    const password = makeTempPassword();
    const res = await createUserAccount({
      fullName: father.fullName.trim(),
      nationalId: nid,
      phone: father.phone.trim(),
      role: 'parent',
      unitId: data.unitId,
      unitName: data.unitName,
      parentId,
      tempPassword: password,
    });
    if (!res.success) return { student, linkedToExisting: !!existing, accountError: res.message };
    return { student, linkedToExisting: !!existing, account: { username: nid, password, existed: false } };
  };

  const updateStudent = (id: string, partial: Partial<Student>) => {
    setStudents((prev) => prev.map((std) => (std.id === id ? { ...std, ...partial } : std)));
    logAudit('ویرایش پرونده دانش‌آموز', 'Student', id, `به‌روزرسانی اطلاعات برای شناسه ${id}`);
  };

  const enrollStudentInClasses = (studentId: string, newClassIds: string[]) => {
    const student = students.find((s) => s.id === studentId);
    if (!student) return;

    // Update student enrolledClassIds
    setStudents((prev) =>
      prev.map((std) => (std.id === studentId ? { ...std, enrolledClassIds: newClassIds } : std))
    );

    // Update each class roster
    setClasses((prevClasses) =>
      prevClasses.map((cls) => {
        const shouldBeInClass = newClassIds.includes(cls.id);
        const isCurrentlyIn = cls.enrolledStudentIds.includes(studentId);
        if (shouldBeInClass && !isCurrentlyIn) {
          return { ...cls, enrolledStudentIds: [...cls.enrolledStudentIds, studentId] };
        } else if (!shouldBeInClass && isCurrentlyIn) {
          return { ...cls, enrolledStudentIds: cls.enrolledStudentIds.filter((id) => id !== studentId) };
        }
        return cls;
      })
    );

    logAudit(
      'تغییر انتساب کلاس‌های دانش‌آموز',
      'Student',
      studentId,
      `انتساب ${student.fullName} به ${newClassIds.length} کلاس`
    );
  };

  const transferStudentUnit = (studentId: string, targetUnitId: string, targetUnitName: string) => {
    const student = students.find((s) => s.id === studentId);
    if (!student) return;
    setStudents((prev) =>
      prev.map((std) =>
        std.id === studentId
          ? { ...std, unitId: targetUnitId, unitName: targetUnitName, enrolledClassIds: [] }
          : std
      )
    );
    // Remove student from old classes
    setClasses((prev) =>
      prev.map((cls) => ({
        ...cls,
        enrolledStudentIds: cls.enrolledStudentIds.filter((id) => id !== studentId),
      }))
    );
    logAudit(
      'انتقال دانش‌آموز به واحد دیگر',
      'Student',
      studentId,
      `انتقال ${student.fullName} از واحد قبلی به ${targetUnitName}`
    );
  };

  const addClass = (data: Omit<ClassRoom, 'id' | 'enrolledStudentIds'>): ClassRoom => {
    const newId = `cls_${Date.now()}`;
    const newClass: ClassRoom = {
      ...data,
      id: newId,
      enrolledStudentIds: [],
      createdAt: Date.now(),
    };
    setClasses((prev) => [newClass, ...prev]);
    // Also associate class with coaches
    data.coachIds.forEach((coachId) => {
      setCoaches((prevCoaches) =>
        prevCoaches.map((c) =>
          c.id === coachId && !c.activeClassIds.includes(newId)
            ? { ...c, activeClassIds: [...c.activeClassIds, newId] }
            : c
        )
      );
    });
    logAudit('ایجاد کلاس جدید', 'ClassRoom', newId, `کلاس ${data.title} (${data.code}) در ${data.unitName}`);
    return newClass;
  };

  const updateClass = (id: string, partial: Partial<ClassRoom>) => {
    setClasses((prev) => prev.map((cls) => (cls.id === id ? { ...cls, ...partial } : cls)));
    logAudit('ویرایش مشخصات کلاس', 'ClassRoom', id, `به‌روزرسانی کلاس با شناسه ${id}`);
  };

  const addCoach = (data: Omit<Coach, 'id'>): Coach => {
    const newId = `coach_${Date.now()}`;
    const newCoach: Coach = { ...data, id: newId };
    setCoaches((prev) => [newCoach, ...prev]);
    logAudit('ثبت مربی جدید', 'Coach', newId, `افزودن ${data.fullName} با تخصص ${data.specialty}`);
    return newCoach;
  };

  const updateCoach = (id: string, partial: Partial<Coach>) => {
    setCoaches((prev) => prev.map((c) => (c.id === id ? { ...c, ...partial } : c)));
    logAudit('ویرایش اطلاعات مربی', 'Coach', id, `به‌روزرسانی مربی با شناسه ${id}`);
  };

  const addSession = (data: Omit<ClassSession, 'id'>): ClassSession => {
    const newId = `ses_${Date.now()}`;
    const newSession: ClassSession = { ...data, id: newId };
    setSessions((prev) => [newSession, ...prev]);
    logAudit('تعریف جلسه جدید', 'ClassSession', newId, `جلسه ${data.sessionNumber} برای ${data.classTitle}`);
    return newSession;
  };

  const updateSession = (id: string, partial: Partial<ClassSession>) => {
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, ...partial } : s)));
    logAudit('ویرایش وضعیت جلسه', 'ClassSession', id, `به‌روزرسانی جلسه ${id}`);
  };

  const logSessionAttendance = (
    sessionId: string,
    records: { studentId: string; status: AttendanceStatus; note?: string }[]
  ) => {
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) return;

    const loggedAt = new Date().toLocaleDateString('fa-IR') + ' ' + new Date().toLocaleTimeString('fa-IR');
    const newRecords: AttendanceRecord[] = [];

    // Filter out existing records for this session & insert new
    setAttendance((prev) => {
      const remaining = prev.filter((r) => r.sessionId !== sessionId);
      const created = records.map((r, idx) => {
        const student = students.find((s) => s.id === r.studentId);
        const item: AttendanceRecord = {
          // شناسه ثابت: ثبت دوباره حضور و غیاب همان رکورد را به‌روز می‌کند
          id: `att_${sessionId}_${r.studentId}`,
          sessionId,
          classId: session.classId,
          studentId: r.studentId,
          studentName: student ? student.fullName : 'دانش‌آموز',
          status: r.status,
          note: r.note,
          loggedAt,
          loggedBy: currentUser.fullName,
        };
        newRecords.push(item);
        return item;
      });
      return [...created, ...remaining];
    });

    // Mark session as conducted if not yet
    if (session.status !== 'conducted') {
      updateSession(sessionId, { status: 'conducted' });
    }

    // شمارش غیبت‌ها (همه غیبت‌ها و غیبت موجه) با احتساب ثبت جدید این جلسه
    const countsFor = (studentId: string) => {
      const prevRecs = attendance.filter((a) => a.studentId === studentId && a.sessionId !== sessionId);
      const cur = records.find((r) => r.studentId === studentId);
      const all = [...prevRecs.map((a) => a.status), ...(cur ? [cur.status] : [])];
      const absent = all.filter((x) => x === 'absent').length;
      const excused = all.filter((x) => x === 'excused').length;
      const prevAbsent = prevRecs.filter((a) => a.status === 'absent').length;
      return { total: absent + excused, excused, unexcused: absent, prevUnexcused: prevAbsent };
    };

    // هشدار خودکار: عبور از سقف ۳ غیبت غیرموجه (غیبت موجه هشدار نمی‌سازد).
    // در حالت سرور، هشدار را خود سرور می‌سازد و به ولی، مربی کلاس و مدیر واحد می‌فرستد.
    const crossing = students.filter((std) => {
      if (!records.some((r) => r.studentId === std.id)) return false;
      const c = countsFor(std.id);
      return c.unexcused > 3 && c.prevUnexcused <= 3;
    });

    setStudents((prevStudents) =>
      prevStudents.map((std) => {
        if (!records.some((r) => r.studentId === std.id)) return std;
        const c = countsFor(std.id);
        if (std.totalAbsences === c.total && std.excusedAbsences === c.excused) return std;
        return { ...std, totalAbsences: c.total, excusedAbsences: c.excused };
      })
    );

    if (DEMO && crossing.length) {
      const nowIso = new Date().toISOString();
      const alerts: NotificationItem[] = crossing.map((std) => ({
        id: `notif_auto_abs_${std.id}_${Date.now()}`,
        title: `هشدار عبور از سقف غیبت: ${std.fullName}`,
        message: `دانش‌آموز ${std.fullName} به ${countsFor(std.id).unexcused} جلسه غیبت غیرموجه رسیده است. هماهنگی با ولی لازم است.`,
        type: 'absence_alert',
        targetStudentId: std.id,
        targetParentId: std.parentId,
        targetUnitId: std.unitId,
        targetClassIds: std.enrolledClassIds,
        date: new Date().toLocaleDateString('fa-IR'),
        createdAt: nowIso,
        isRead: false,
        readBy: [],
        priority: 'urgent',
        linkTab: 'early_warning',
      }));
      setNotifications((n) => [...alerts, ...n]);
    }

    logAudit(
      'ثبت حضور و غیاب جلسه',
      'Attendance',
      sessionId,
      `ثبت وضعیت ${records.length} نفر در کلاس ${session.classTitle}`
    );
  };

  const addAssignment = (data: Omit<Assignment, 'id' | 'submissions'>): Assignment => {
    const newId = `asg_${Date.now()}`;
    const newAsg: Assignment = { ...data, id: newId, submissions: [] };
    setAssignments((prev) => [newAsg, ...prev]);
    logAudit('تعریف تکلیف جدید', 'Assignment', newId, `${data.title} برای کلاس ${data.classTitle}`);
    return newAsg;
  };

  const updateAssignment = (id: string, partial: Partial<Assignment>) => {
    setAssignments((prev) => prev.map((a) => (a.id === id ? { ...a, ...partial } : a)));
    logAudit('ویرایش تکلیف', 'Assignment', id, `تکلیف ${partial.title || id} ویرایش شد`);
  };

  const deleteAssignment = (id: string) => {
    const old = assignments.find((a) => a.id === id);
    setAssignments((prev) => prev.filter((a) => a.id !== id));
    logAudit('حذف تکلیف', 'Assignment', id, `تکلیف «${old?.title || id}» حذف شد`);
  };

  const updateExam = (id: string, partial: Partial<Exam>) => {
    setExams((prev) => prev.map((e) => (e.id === id ? { ...e, ...partial } : e)));
    logAudit('ویرایش آزمون', 'Exam', id, `آزمون ${partial.title || id} ویرایش شد`);
  };

  const deleteExam = (id: string) => {
    const old = exams.find((e) => e.id === id);
    setExams((prev) => prev.filter((e) => e.id !== id));
    logAudit('حذف آزمون', 'Exam', id, `آزمون «${old?.title || id}» حذف شد`);
  };

  const submitAssignment = (asgId: string, studentId: string, content: string) => {
    const student = students.find((s) => s.id === studentId);
    const submittedAt = new Date().toLocaleDateString('fa-IR');
    setAssignments((prev) =>
      prev.map((asg) => {
        if (asg.id !== asgId) return asg;
        const remaining = asg.submissions.filter((sub) => sub.studentId !== studentId);
        return {
          ...asg,
          submissions: [
            ...remaining,
            {
              studentId,
              studentName: student ? student.fullName : 'دانش‌آموز',
              submittedAt,
              content,
              status: 'submitted',
            },
          ],
        };
      })
    );
    if (!DEMO) runFamilyAction(serverApi.submitAssignment(asgId, content));
    logAudit('ارسال پاسخ تکلیف توسط دانش‌آموز', 'Assignment', asgId, `توسط ${student?.fullName}`);
  };

  const gradeAssignmentSubmission = (asgId: string, studentId: string, score: number, feedback: string) => {
    setAssignments((prev) =>
      prev.map((asg) => {
        if (asg.id !== asgId) return asg;
        return {
          ...asg,
          submissions: asg.submissions.map((sub) =>
            sub.studentId === studentId
              ? { ...sub, score, feedback, status: 'graded' }
              : sub
          ),
        };
      })
    );
    logAudit('نمره‌دهی تکلیف', 'Assignment', asgId, `ثبت نمره ${score} برای دانش‌آموز`);
  };

  const addExam = (data: Omit<Exam, 'id' | 'results'>): Exam => {
    const newId = `ex_${Date.now()}`;
    const newExam: Exam = { ...data, id: newId, results: [] };
    setExams((prev) => [newExam, ...prev]);
    logAudit('طراحی آزمون جدید', 'Exam', newId, `${data.title} برای کلاس ${data.classTitle}`);
    return newExam;
  };

  const submitExamResult = (
    examId: string,
    result: { studentId: string; studentName: string; score: number; descriptiveGrade?: string; feedback?: string }
  ) => {
    setExams((prev) =>
      prev.map((ex) => {
        if (ex.id !== examId) return ex;
        const filtered = ex.results.filter((r) => r.studentId !== result.studentId);
        return {
          ...ex,
          results: [...filtered, result],
        };
      })
    );
    logAudit('ثبت نمره آزمون', 'Exam', examId, `نمره ${result.score} برای ${result.studentName}`);
  };

  const generateReportCard = (studentId: string, academicYearId: string): ReportCard | null => {
    const student = students.find((s) => s.id === studentId);
    if (!student) return null;
    const academicYear = academicYears.find((y) => y.id === academicYearId) || academicYears[0];

    // Build items for each class the student is enrolled in
    const items = student.enrolledClassIds.map((clsId) => {
      const cls = classes.find((c) => c.id === clsId);
      const clsTitle = cls ? cls.title : 'کلاس آموزشی';
      const coachName = cls && cls.coachNames[0] ? cls.coachNames[0] : 'استاد راهنما';

      // Calculate attendance rate for this class
      const clsSessions = sessions.filter((s) => s.classId === clsId && s.status === 'conducted');
      const clsAttendance = attendance.filter((a) => a.classId === clsId && a.studentId === studentId);
      const presentCount = clsAttendance.filter((a) => a.status === 'present' || a.status === 'late').length;
      const attendancePercent = clsSessions.length > 0 ? Math.round((presentCount / clsSessions.length) * 100) : 100;

      // Estimate or fetch score
      const continuousScore = 18.5;
      const finalScore = 19;
      return {
        classId: clsId,
        classTitle: clsTitle,
        coachName,
        attendancePercent,
        continuousScore,
        finalScore,
        qualitativeGrade: 'خیلی خوب',
        coachNote: 'پویایی فکری، مشارکت اثربخش در بحث‌های کارگاهی و انگیزه بالا در تکالیف عملی.',
      };
    });

    const averageScore =
      items.length > 0
        ? parseFloat((items.reduce((acc, curr) => acc + curr.finalScore, 0) / items.length).toFixed(1))
        : 19;

    const newRc: ReportCard = {
      id: `rc_${studentId}_${academicYearId}_${Date.now()}`,
      studentId,
      studentName: student.fullName,
      academicYearId,
      academicYearTitle: academicYear.title,
      unitId: student.unitId,
      unitName: student.unitName,
      issueDate: new Date().toLocaleDateString('fa-IR'),
      items,
      averageScore,
      generalQualitativeEvaluation:
        'دانش‌آموز دارای تعهد اخلاقی برجسته و پیشرفت چشمگیر در سرفصل‌های تخصصی شبکه است.',
      unitManagerApproval: false,
    };

    setReportCards((prev) => {
      const remaining = prev.filter((r) => !(r.studentId === studentId && r.academicYearId === academicYearId));
      return [newRc, ...remaining];
    });

    logAudit('صدور کارنامه جامع', 'ReportCard', newRc.id, `برای ${student.fullName} با معدل ${averageScore}`);
    return newRc;
  };

  const approveReportCard = (reportCardId: string) => {
    const target = reportCards.find((rc) => rc.id === reportCardId);
    if (currentUser.role !== 'unit_manager' || !target || target.unitId !== currentUser.unitId) return;
    setReportCards((prev) =>
      prev.map((rc) =>
        rc.id === reportCardId
          ? {
              ...rc,
              unitManagerApproval: true,
              approvedAt: new Date().toLocaleDateString('fa-IR') + ' ' + new Date().toLocaleTimeString('fa-IR'),
            }
          : rc
      )
    );
    logAudit('تایید نهایی کارنامه توسط مدیر واحد', 'ReportCard', reportCardId, `تایید رسمی و صدور گواهی`);
  };

  const addOrgNode = (node: Omit<OrgNode, 'id'>): OrgNode => {
    const newId = `node_${Date.now()}`;
    const newNode: OrgNode = { ...node, id: newId };
    setOrgNodes((prev) => [...prev, newNode]);
    logAudit('ایجاد بخش جدید در ساختار سازمانی', 'OrgNode', newId, `${node.title} (${node.type})`);
    return newNode;
  };

  const updateOrgNode = (id: string, partial: Partial<OrgNode>) => {
    setOrgNodes((prev) => prev.map((n) => (n.id === id ? { ...n, ...partial } : n)));
    logAudit('ویرایش اطلاعات بخش سازمانی', 'OrgNode', id, `به‌روزرسانی ساختار برای شناسه ${id}`);
  };

  const deleteOrgNode = (id: string) => {
    const target = orgNodes.find((n) => n.id === id);
    setOrgNodes((prev) => prev.filter((n) => n.id !== id));
    logAudit('حذف واحد یا بخش سازمانی', 'OrgNode', id, `حذف واحد ${target?.title || id}`);
  };

  const addAcademicYear = (year: Omit<AcademicYear, 'id'>): AcademicYear => {
    const newId = `year_${Date.now()}`;
    const newYear: AcademicYear = { ...year, id: newId };
    setAcademicYears((prev) => [newYear, ...prev]);
    logAudit('تعریف سال تحصیلی جدید', 'AcademicYear', newId, `سال تحصیلی ${year.title}`);
    return newYear;
  };

  const setAcademicYearStatus = (yearId: string, status: 'active' | 'closing' | 'closed') => {
    // فقط مسئول شاخه دانش‌آموزی می‌تواند سال تحصیلی را فعال یا ببندد
    if (currentUser.role !== 'branch_lead') return;
    setAcademicYears((prev) =>
      prev.map((y) => (y.id === yearId ? { ...y, status, isDefault: status === 'active' } : y))
    );
    if (status === 'active') {
      setSelectedAcademicYearId(yearId);
    }
    logAudit('تغییر وضعیت سال تحصیلی', 'AcademicYear', yearId, `تغییر وضعیت به ${status}`);
  };

  const addInspectionVisit = (visit: Omit<InspectionVisit, 'id'>): InspectionVisit => {
    const newId = `insp_${Date.now()}`;
    const newVisit: InspectionVisit = { ...visit, id: newId };
    setInspections((prev) => [newVisit, ...prev]);
    logAudit('ثبت بازدید نظارتی و ارزیابی', 'InspectionVisit', newId, `بازدید از واحد ${visit.unitName}`);
    return newVisit;
  };

  const updateCorrectiveAction = (
    visitId: string,
    actionId: string,
    status: 'pending' | 'in_progress' | 'resolved',
    resolutionNotes?: string
  ) => {
    setInspections((prev) =>
      prev.map((insp) => {
        if (insp.id !== visitId) return insp;
        return {
          ...insp,
          correctiveActions: insp.correctiveActions.map((ca) =>
            ca.id === actionId ? { ...ca, status, resolutionNotes: resolutionNotes || ca.resolutionNotes } : ca
          ),
        };
      })
    );
    logAudit('پیگیری اقدام اصلاحی بازدید', 'InspectionVisit', visitId, `اقدام ${actionId} به وضعیت ${status} تغییر یافت`);
  };

  const addFinancialRecord = (record: Omit<FinancialRecord, 'id' | 'recordedBy'>): FinancialRecord => {
    const newId = `fin_${Date.now()}`;
    const newRec: FinancialRecord = {
      ...record,
      id: newId,
      recordedBy: currentUser.fullName,
    };
    setFinances((prev) => [newRec, ...prev]);
    logAudit(
      'ثبت سند مالی',
      'FinancialRecord',
      newId,
      `${record.type === 'income' ? 'درآمد' : 'هزینه'}: ${record.title} (${record.amount.toLocaleString()} تومان)`
    );
    return newRec;
  };

  const addEvent = (event: Omit<EventItem, 'id' | 'registeredStudentIds'>): EventItem => {
    const newId = `evt_${Date.now()}`;
    const newEvent: EventItem = { ...event, id: newId, registeredStudentIds: [] };
    setEvents((prev) => [newEvent, ...prev]);

    // رضایت‌نامه فقط برای دانش‌آموزان فعال واحد(های) همین اردو صادر می‌شود (نه همه دانش‌آموزان شبکه)
    if (event.requiresParentConsent) {
      const eventUnits = new Set(event.unitIds || []);
      const slips: ConsentSlip[] = students
        .filter((std) => eventUnits.has(std.unitId) && std.status === 'active')
        .map((std) => ({
          id: `cst_${newId}_${std.id}`,
          eventId: newId,
          eventTitle: event.title,
          studentId: std.id,
          studentName: std.fullName,
          parentId: std.parentId,
          parentName: std.parentName,
          parentPhone: std.parentPhone,
          unitId: std.unitId,
          unitName: std.unitName,
          status: 'pending',
          notes: 'رضایت‌نامه جدید جهت تایید ولی محترم صادر شد.',
        }));
      if (slips.length) setConsents((prevC) => [...slips, ...prevC]);
    }

    logAudit('برنامه‌ریزی رویداد جدید', 'EventItem', newId, `${event.title} (${event.type})`);
    return newEvent;
  };

  const respondToConsent = (consentId: string, status: 'approved' | 'rejected', notes?: string) => {
    const targetConsent = consents.find((c) => c.id === consentId);
    if (!targetConsent) return;
    const linkedStudent = students.find((st) => st.id === targetConsent.studentId);
    const isOwnParentConsent = currentUser.role === 'parent' && !!currentUser.parentId && targetConsent.parentId === currentUser.parentId && linkedStudent?.parentId === currentUser.parentId;
    const isOwnUnitManager = currentUser.role === 'unit_manager' && !!currentUser.unitId && targetConsent.unitId === currentUser.unitId;
    if (!isOwnParentConsent && !isOwnUnitManager && currentUser.role !== 'system_admin') return;
    const respondedAt = new Date().toLocaleDateString('fa-IR') + ' ' + new Date().toLocaleTimeString('fa-IR');
    setConsents((prev) =>
      prev.map((c) => (c.id === consentId ? { ...c, status, notes: notes || c.notes, respondedAt } : c))
    );
    if (!DEMO && isOwnParentConsent) runFamilyAction(serverApi.respondConsent(consentId, status, notes));
    logAudit(
      'پاسخ ولی به رضایت‌نامه اردو/رویداد',
      'ConsentSlip',
      consentId,
      `وضعیت: ${status === 'approved' ? 'تایید شد' : 'رد شد'}`
    );
  };

  const uploadLibraryResource = (
    resource: Omit<LibraryResource, 'id' | 'downloadsCount' | 'uploadDate'>
  ): LibraryResource => {
    const newId = `lib_${Date.now()}`;
    const newRes: LibraryResource = {
      ...resource,
      id: newId,
      downloadsCount: 0,
      uploadDate: new Date().toLocaleDateString('fa-IR'),
    };
    setLibrary((prev) => [newRes, ...prev]);
    logAudit('بارگذاری منبع در کتابخانه', 'LibraryResource', newId, `${resource.title}`);
    return newRes;
  };

  // ---------------- اعلان‌ها ----------------
  // خوانده‌شدن برای هر کاربر جداگانه ثبت می‌شود (نه برای همه).
  const markNotificationAsRead = (notifId: string) => {
    const target = notifications.find((n) => n.id === notifId);
    if (!target) return;
    if (target.serverDelivered) {
      if (target.isRead) return;
      setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n)));
      void serverApi.markNotificationRead(notifId);
      return;
    }
    if (isNotificationReadBy(target, currentUser.id)) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, readBy: [...(n.readBy || []), currentUser.id] } : n))
    );
  };

  const markAllNotificationsAsRead = () => {
    if (!DEMO) {
      setNotifications((prev) => prev.map((n) => (n.serverDelivered ? { ...n, isRead: true } : n)));
      void serverApi.markAllNotificationsRead();
      return;
    }
    // فقط اعلان‌هایی که این کاربر می‌بیند
    const visibleIds = new Set(getVisibleNotifications(notifications, currentUser, students, classes).map((n) => n.id));
    setNotifications((prev) =>
      prev.map((n) =>
        visibleIds.has(n.id) && !isNotificationReadBy(n, currentUser.id)
          ? { ...n, readBy: [...(n.readBy || []), currentUser.id] }
          : n
      )
    );
  };

  /** گروه‌هایی که هر نقش اجازه دارد برایشان اعلان بفرستد */
  const allowedNotificationRoles = (role: UserRole): UserRole[] => {
    if (role === 'system_admin' || role === 'social_deputy' || role === 'branch_lead') return ['unit_manager', 'coach', 'student', 'parent'];
    if (role === 'unit_manager') return ['coach', 'student', 'parent'];
    if (role === 'coach') return ['student', 'parent'];
    return [];
  };

  const myCoachClassIds = (): string[] =>
    classes.filter((c) => !!currentUser.coachId && c.coachIds.includes(currentUser.coachId)).map((c) => c.id);

  /**
   * اعلان خودکار سامانه (دعوت به جلسه و کارگاه). مخاطب را فراخواننده تعیین می‌کند.
   * در حالت سرور، اعلان از مسیر کنترل‌شده سرور برای تک‌تک گیرندگان ساخته می‌شود.
   */
  const pushNotification = (data: Omit<NotificationItem, 'id' | 'date' | 'isRead'>): void => {
    if (!DEMO) {
      const roles = data.targetRoles?.length
        ? data.targetRoles
        : data.targetRole
          ? [data.targetRole]
          : allowedNotificationRoles(currentUser.role);
      void serverApi
        .sendNotification({
          title: data.title,
          body: data.message,
          roles,
          unitId: data.targetUnitId ?? null,
          classIds: data.targetClassIds ?? null,
          priority: data.priority,
          linkTab: data.linkTab ?? null,
        })
        .then((res) => {
          if (!res.success) setSyncError(`اعلان «${data.title}» ارسال نشد: ${res.message}`);
          else void engineRef.current?.syncNow();
        });
      return;
    }
    const newNotif: NotificationItem = {
      ...data,
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      date: new Date().toLocaleDateString('fa-IR'),
      createdAt: new Date().toISOString(),
      isRead: false,
      readBy: [],
      senderId: currentUser.id,
    };
    setNotifications((prev) => [newNotif, ...prev]);
  };

  /**
   * ارسال اعلان توسط کاربر. دامنه مخاطب بر اساس نقش فرستنده:
   * - مدیر کل / معاونت / شاخه: مدیران، مربیان، دانش‌آموزان، اولیا؛ کل شبکه یا یک واحد
   * - مدیر واحد: مربیان، دانش‌آموزان و اولیای واحد خودش (یا کلاس‌های مشخص)
   * - مربی: دانش‌آموزان و اولیای کلاس‌های خودش
   * چند گروه را می‌توان هم‌زمان انتخاب کرد.
   */
  const sendBroadcastNotification = async (input: SendNotificationInput): Promise<{ success: boolean; message: string }> => {
    const role = currentUser.role;
    const allowed = allowedNotificationRoles(role);
    if (!allowed.length) return { success: false, message: 'شما مجاز به ارسال اعلان نیستید.' };
    const title = input.title.trim();
    const message = input.message.trim();
    if (!title || !message) return { success: false, message: 'عنوان و متن اعلان را وارد کنید.' };
    const roles = input.roles.length ? input.roles : allowed;
    if (roles.some((r) => !allowed.includes(r))) {
      return { success: false, message: 'گروه مخاطب انتخاب‌شده برای نقش شما مجاز نیست.' };
    }
    let unitId = input.unitId || undefined;
    let classIds = input.classIds && input.classIds.length ? input.classIds : undefined;

    if (role === 'unit_manager') {
      if (!currentUser.unitId) return { success: false, message: 'واحد شما مشخص نیست؛ ارسال اعلان ممکن نیست.' };
      if (unitId && unitId !== currentUser.unitId) return { success: false, message: 'مدیر واحد فقط برای واحد خودش اعلان می‌فرستد.' };
      unitId = currentUser.unitId;
      if (classIds && classIds.some((id) => classes.find((c) => c.id === id)?.unitId !== unitId)) {
        return { success: false, message: 'کلاس انتخاب‌شده متعلق به واحد شما نیست.' };
      }
    } else if (role === 'coach') {
      const mine = myCoachClassIds();
      if (!mine.length) return { success: false, message: 'کلاسی برای ارسال اعلان ندارید.' };
      classIds = classIds || mine;
      if (classIds.some((id) => !mine.includes(id))) return { success: false, message: 'مربی فقط برای کلاس‌های خودش اعلان می‌فرستد.' };
      unitId = undefined;
    }
    const priority = input.priority || 'normal';

    if (!DEMO) {
      const res = await serverApi.sendNotification({
        title, body: message, roles, unitId: unitId ?? null, classIds: classIds ?? null, priority, linkTab: input.linkTab ?? null,
      });
      if (!res.success) return res;
      void engineRef.current?.syncNow();
      const n = res.data?.recipients ?? 0;
      return { success: true, message: n ? `اعلان برای ${n.toLocaleString('fa-IR')} نفر ارسال شد.` : 'اعلان ثبت شد، اما هیچ گیرنده‌ای با این مشخصات پیدا نشد.' };
    }

    const notif: NotificationItem = {
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title,
      message,
      type: 'broadcast',
      targetRoles: roles,
      targetUnitId: unitId,
      targetClassIds: classIds,
      date: new Date().toLocaleDateString('fa-IR'),
      createdAt: new Date().toISOString(),
      isRead: false,
      readBy: [],
      priority,
      linkTab: input.linkTab,
      senderId: currentUser.id,
    };
    setNotifications((prev) => [notif, ...prev]);
    logAudit('ارسال اعلان', 'Notification', notif.id, `عنوان: ${title}`);
    const count = demoRecipients(notif).length;
    return { success: true, message: count ? `اعلان برای ${count.toLocaleString('fa-IR')} نفر ارسال شد.` : 'اعلان ثبت شد، اما هیچ گیرنده‌ای با این مشخصات پیدا نشد.' };
  };

  /** گیرندگان یک اعلان در حالت نمایشی (همان فیلتر دسترسی برای هر کاربر) */
  const demoRecipients = (n: NotificationItem): NotificationReceipt[] =>
    users
      .filter((u) => u.id !== n.senderId && u.status === 'active' && getVisibleNotifications([n], u, students, classes).length > 0)
      .map((u) => ({
        userId: u.id,
        name: u.fullName,
        role: u.role,
        unitName: u.unitName,
        readAt: n.readBy?.includes(u.id) ? 'read' : null,
      }));

  const sentNotifications: SentNotificationSummary[] = DEMO
    ? notifications
        .filter((n) => !!currentUser.id && n.senderId === currentUser.id)
        .map((n) => {
          const rec = demoRecipients(n);
          return { id: n.id, title: n.title, message: n.message, createdAt: n.createdAt || '', total: rec.length, read: rec.filter((r) => r.readAt).length };
        })
    : serverSent.map((b) => ({ id: b.batchId, title: b.title, message: b.body, createdAt: b.createdAt, total: b.total, read: b.read }));

  const getNotificationReceipts = async (sentId: string): Promise<NotificationReceipt[]> => {
    if (!DEMO) {
      try {
        return await serverApi.notificationReceipts(sentId);
      } catch {
        return [];
      }
    }
    const n = notifications.find((x) => x.id === sentId);
    return n ? demoRecipients(n) : [];
  };

  const addStaffMeeting = (meeting: Omit<StaffMeeting, 'id' | 'createdAt'>): StaffMeeting => {
    const newId = `meet_${Date.now()}`;
    const newMeeting: StaffMeeting = {
      ...meeting,
      id: newId,
      createdAt: new Date().toLocaleDateString('fa-IR'),
    };
    setStaffMeetings((prev) => [newMeeting, ...prev]);

    if (meeting.targetAudience === 'managers_only') {
      pushNotification({
        title: `دعوت به ${meeting.title}`,
        message: `جلسه ویژه مدیران واحدها در تاریخ ${meeting.date} ساعت ${meeting.time} در محل ${meeting.location} برگزار می‌گردد. دستور جلسه: ${meeting.agenda}`,
        type: 'broadcast',
        targetRole: 'unit_manager',
        targetUnitId: meeting.unitId,
        priority: 'urgent',
      });
    } else if (meeting.targetAudience === 'managers_and_coaches') {
      pushNotification({
        title: `دعوت به ${meeting.title}`,
        message: `نشست مشترک مدیران و مربیان در تاریخ ${meeting.date} ساعت ${meeting.time} در محل ${meeting.location} برگزار می‌شود. دستور جلسه: ${meeting.agenda}`,
        type: 'broadcast',
        targetRole: 'unit_manager',
        targetUnitId: meeting.unitId,
        priority: 'urgent',
      });
      pushNotification({
        title: `دعوت به ${meeting.title}`,
        message: `نشست هماهنگی مربیان در تاریخ ${meeting.date} ساعت ${meeting.time} در محل ${meeting.location} برگزار خواهد شد. حضور الزامی است.`,
        type: 'broadcast',
        targetRole: 'coach',
        targetUnitId: meeting.unitId,
        priority: 'urgent',
      });
    } else if (meeting.targetAudience === 'coaches_only') {
      pushNotification({
        title: `جلسه هماهنگی مربیان ${meeting.unitName || ''}`,
        message: `جلسه مربیان در تاریخ ${meeting.date} ساعت ${meeting.time} در محل ${meeting.location} برگزار خواهد شد.`,
        type: 'broadcast',
        targetRole: 'coach',
        targetUnitId: meeting.unitId,
        priority: 'normal',
      });
    }

    logAudit('ثبت و برنامه‌ریزی جلسه کادر', 'StaffMeeting', newId, `${meeting.title} (${meeting.targetAudience})`);
    return newMeeting;
  };

  const updateMeetingAttendance = (
    meetingId: string,
    attendeeId: string,
    attended: boolean | null,
    isExcused?: boolean,
    notes?: string
  ) => {
    setStaffMeetings((prev) =>
      prev.map((m) => {
        if (m.id !== meetingId) return m;
        return {
          ...m,
          attendees: m.attendees.map((a) =>
            a.userId === attendeeId
              ? {
                  ...a,
                  attended,
                  isExcused: isExcused !== undefined ? isExcused : a.isExcused,
                  notes: notes !== undefined ? notes : a.notes,
                }
              : a
          ),
        };
      })
    );
    logAudit('ثبت حضور و غیاب جلسه', 'StaffMeeting', meetingId, `ثبت وضعیت حضور برای کاربر ${attendeeId}`);
  };

  const addTrainingWorkshop = (workshop: Omit<TrainingWorkshop, 'id' | 'createdAt'>): TrainingWorkshop => {
    const newId = `ws_${Date.now()}`;
    const newWs: TrainingWorkshop = {
      ...workshop,
      id: newId,
      createdAt: new Date().toLocaleDateString('fa-IR'),
    };
    setWorkshops((prev) => [newWs, ...prev]);

    if (workshop.targetAudience === 'managers_only' || workshop.targetAudience === 'both') {
      pushNotification({
        title: `ثبت کارگاه آموزشی جدید: ${workshop.title}`,
        message: `کارگاه آموزشی با تدریس ${workshop.instructorName} در تاریخ ${workshop.date} ساعت ${workshop.time} در ${workshop.location} برگزار می‌گردد. سرفصل: ${workshop.topic}`,
        type: 'broadcast',
        targetRole: 'unit_manager',
        priority: 'urgent',
      });
    }
    if (workshop.targetAudience === 'coaches_only' || workshop.targetAudience === 'both') {
      pushNotification({
        title: `دعوت به کارگاه توانمندسازی: ${workshop.title}`,
        message: `کارگاه آموزشی با تدریس ${workshop.instructorName} در تاریخ ${workshop.date} ساعت ${workshop.time} در ${workshop.location} برگزار خواهد شد.`,
        type: 'broadcast',
        targetRole: 'coach',
        priority: 'urgent',
      });
    }

    logAudit('ثبت کارگاه توانمندسازی جدید', 'TrainingWorkshop', newId, `${workshop.title} (مدرس: ${workshop.instructorName})`);
    return newWs;
  };

  const updateWorkshopAttendance = (
    workshopId: string,
    attendeeId: string,
    attended: boolean | null,
    isExcused?: boolean,
    score?: number,
    notes?: string
  ) => {
    setWorkshops((prev) =>
      prev.map((w) => {
        if (w.id !== workshopId) return w;
        return {
          ...w,
          attendees: w.attendees.map((a) =>
            a.userId === attendeeId
              ? {
                  ...a,
                  attended,
                  isExcused: isExcused !== undefined ? isExcused : a.isExcused,
                  score: score !== undefined ? score : a.score,
                  notes: notes !== undefined ? notes : a.notes,
                }
              : a
          ),
        };
      })
    );
    logAudit('ثبت حضور و ارزشیابی کارگاه', 'TrainingWorkshop', workshopId, `کاربر ${attendeeId}`);
  };

  const issueStudentCertificate = (cert: Omit<CertificateRecord, 'id'>): CertificateRecord => {
    const newId = `cert_${Date.now()}`;
    const newCert: CertificateRecord = { ...cert, id: newId };
    setCertificates((prev) => [newCert, ...prev]);
    logAudit('ثبت و صدور مدرک تحصیلی/گواهی', 'CertificateRecord', newId, `برای ${cert.studentName} - ${cert.certificateTitle}`);
    return newCert;
  };

  const updateConsentStatus = (
    consentId: string,
    status: 'approved' | 'rejected' | 'pending' | 'not_received',
    notes?: string
  ) => {
    const targetConsent = consents.find((c) => c.id === consentId);
    if (!targetConsent || !(['unit_manager', 'system_admin'].includes(currentUser.role) && (currentUser.role === 'system_admin' || targetConsent.unitId === currentUser.unitId))) return;
    const respondedAt = (status === 'approved' || status === 'rejected')
      ? new Date().toLocaleDateString('fa-IR') + ' ' + new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })
      : undefined;

    setConsents((prev) =>
      prev.map((c) =>
        c.id === consentId
          ? {
              ...c,
              status,
              notes: notes !== undefined ? notes : c.notes,
              ...(respondedAt ? { respondedAt } : {}),
            }
          : c
      )
    );
    logAudit('به‌روزرسانی وضعیت رضایت‌نامه', 'ConsentSlip', consentId, `وضعیت جدید: ${status}`);
  };

  const sendConsentReminder = (consentId: string): { success: boolean; message: string } => {
    const consent = consents.find((c) => c.id === consentId);
    if (!consent) return { success: false, message: 'رضایت‌نامه یافت نشد.' };
    if (!(currentUser.role === 'system_admin' || (currentUser.role === 'unit_manager' && consent.unitId === currentUser.unitId))) {
      return { success: false, message: 'فقط مدیر همان واحد مجاز به ارسال یادآوری است.' };
    }

    const sentAt = new Date().toLocaleDateString('fa-IR') + ' ' + new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
    setConsents((prev) =>
      prev.map((c) =>
        c.id === consentId
          ? {
              ...c,
              sentAt,
              status: c.status === 'not_received' ? 'pending' : c.status,
              notes: (c.notes || '').replace(/ \(یادآوری .*?\)$/, '') + ' (یادآوری داخل سامانه ارسال شد)',
            }
          : c
      )
    );

    // فقط ولی همان دانش‌آموز؛ نه همه اولیای شبکه
    if (!DEMO) {
      void serverApi.notifyConsentParent(consentId).then((res) => {
        if (!res.success) setSyncError(res.message);
        else if (!res.data?.recipients) setSyncError(`ولی ${consent.studentName} هنوز حساب کاربری در سامانه ندارد؛ یادآوری به او نرسید.`);
      });
      return { success: true, message: `یادآوری برای ولی دانش‌آموز (${consent.parentName}) ارسال شد.` };
    }
    pushNotification({
      title: `یادآوری رضایت‌نامه اردوی ${consent.eventTitle}`,
      message: `ولی محترم دانش‌آموز ${consent.studentName}، لطفاً نسبت به ثبت نظر و اعلام رضایت خود در سامانه اقدام فرمایید.`,
      type: 'consent_request',
      targetRole: 'parent',
      targetParentId: consent.parentId,
      targetStudentId: consent.studentId,
      targetUnitId: consent.unitId,
      priority: 'urgent',
      linkTab: 'events',
    });

    logAudit('ارسال یادآوری رضایت‌نامه', 'ConsentSlip', consentId, `به ولی ${consent.parentName}`);
    return { success: true, message: `یادآوری برای ولی دانش‌آموز (${consent.parentName}) ارسال شد.` };
  };

  const addAlbum = (album: Omit<GalleryAlbum, 'id'>): GalleryAlbum => {
    const newId = `alb_${Date.now()}`;
    const newAlbum: GalleryAlbum = { ...album, id: newId };
    setAlbums((prev) => [newAlbum, ...prev]);
    logAudit('ثبت آلبوم گالری جدید', 'GalleryAlbum', newId, `${album.title} (واحد: ${album.unitName})`);
    return newAlbum;
  };

  const addPhotoToAlbum = (albumId: string, photo: PhotoItem) => {
    setAlbums((prev) =>
      prev.map((alb) => (alb.id === albumId ? { ...alb, photos: [...alb.photos, photo] } : alb))
    );
    logAudit('افزودن تصویر به آلبوم', 'GalleryAlbum', albumId, photo.caption);
  };

  const updateFinancialRecord = (id: string, partial: Partial<FinancialRecord>) => {
    const old = finances.find((f) => f.id === id);
    setFinances((prev) => prev.map((f) => (f.id === id ? { ...f, ...partial } : f)));
    logAudit(
      'ویرایش سند مالی',
      'FinancialRecord',
      id,
      `سند «${old ? old.title : id}» توسط ${currentUser.fullName} ویرایش شد`
    );
  };

  const deleteFinancialRecord = (id: string) => {
    const old = finances.find((f) => f.id === id);
    setFinances((prev) => prev.filter((f) => f.id !== id));
    logAudit(
      'حذف سند مالی',
      'FinancialRecord',
      id,
      old
        ? `سند «${old.title}» (${old.amount.toLocaleString()} تومان) توسط ${currentUser.fullName} حذف شد`
        : `سند ${id} حذف شد`
    );
  };

  // ---------- ابزارهای مدیر فنی سامانه ----------
  const setUiText = (original: string, replacement: string | null) => {
    const key = original.trim();
    if (!key) return;
    setUiTexts((prev) => {
      const next = { ...prev };
      if (replacement === null || replacement.trim() === '' || replacement.trim() === key) {
        delete next[key];
      } else {
        next[key] = replacement.trim();
      }
      return next;
    });
  };

  const resetUiTexts = () => setUiTexts({});

  const setOptionList = (key: OptionListKey, items: OptionItem[]) => {
    setOptionLists((prev) => ({ ...prev, [key]: items }));
    logAudit('ویرایش فهرست کشویی', 'OptionList', key, `فهرست «${key}» توسط مدیر فنی ویرایش شد (${items.length} مورد)`);
  };

  const updateDocTemplate = (patch: Partial<DocTemplate>) => {
    if (currentUser.role !== 'system_admin') return;
    setDocTemplateState((prev) => normalizeDocTemplate({ ...prev, ...patch }));
  };
  const resetDocTemplate = () => {
    if (currentUser.role !== 'system_admin') return;
    setDocTemplateState({ ...DEFAULT_DOC_TEMPLATE });
  };

  const resetOptionList = (key: OptionListKey) => {
    setOptionLists((prev) => ({ ...prev, [key]: DEFAULT_OPTION_LISTS[key] }));
  };

  const adminCollections: Record<string, React.Dispatch<React.SetStateAction<any[]>>> = {
    orgNodes: setOrgNodes as any,
    academicYears: setAcademicYears as any,
    students: setStudents as any,
    coaches: setCoaches as any,
    classes: setClasses as any,
    sessions: setSessions as any,
    assignments: setAssignments as any,
    exams: setExams as any,
    events: setEvents as any,
    inspections: setInspections as any,
    library: setLibrary as any,
    albums: setAlbums as any,
    notifications: setNotifications as any,
    staffMeetings: setStaffMeetings as any,
    workshops: setWorkshops as any,
  };

  const adminSaveRecord = (collection: string, record: any) => {
    const setter = adminCollections[collection];
    if (!setter) return;
    if (!DEMO && collection === 'notifications') {
      setSyncError('در حالت سرور، اعلان‌ها فقط از صفحه «اعلان‌ها» ارسال می‌شوند.');
      return;
    }
    const rec = record.id ? record : { ...record, id: `adm_${Date.now()}` };
    let isNew = false;
    setter((prev: any[]) => {
      if (prev.some((r) => r.id === rec.id)) {
        return prev.map((r) => (r.id === rec.id ? rec : r));
      }
      isNew = true;
      return [rec, ...prev];
    });
    logAudit('ویرایش محتوا توسط مدیر فنی', collection, rec.id, `رکورد ${rec.id} در «${collection}» ذخیره شد`);
  };

  const adminDeleteRecord = (collection: string, id: string) => {
    const setter = adminCollections[collection];
    if (!setter) return;
    if (!DEMO && collection === 'notifications') return;
    setter((prev: any[]) => prev.filter((r) => r.id !== id));
    logAudit('حذف محتوا توسط مدیر فنی', collection, id, `رکورد ${id} از «${collection}» حذف شد`);
  };

  const resetToDefaults = () => {
    if (!DEMO) {
      setSyncError('بازنشانی داده‌ها فقط در حالت نمایشی ممکن است؛ داده‌های سرور با این دکمه پاک نمی‌شوند.');
      return;
    }
    setUiTexts({});
    setOptionLists(DEFAULT_OPTION_LISTS);
    setUsers(INITIAL_USERS);
    setCurrentUser(INITIAL_USERS[2]);
    setOrgNodes(INITIAL_ORG_NODES);
    setAcademicYears(INITIAL_ACADEMIC_YEARS);
    setSelectedAcademicYearId('year_1403');
    setStudents(INITIAL_STUDENTS);
    setParents(INITIAL_PARENTS);
    setCoaches(INITIAL_COACHES);
    setClasses(INITIAL_CLASSES);
    setSessions(INITIAL_SESSIONS);
    setAttendance(INITIAL_ATTENDANCE);
    setAssignments(INITIAL_ASSIGNMENTS);
    setExams(INITIAL_EXAMS);
    setReportCards(INITIAL_REPORT_CARDS);
    setEvents(INITIAL_EVENTS);
    setConsents(INITIAL_CONSENTS);
    setInspections(INITIAL_INSPECTIONS);
    setFinances(INITIAL_FINANCIAL_RECORDS);
    setLibrary(INITIAL_LIBRARY_RESOURCES);
    setAlbums(INITIAL_ALBUMS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setStaffMeetings(INITIAL_STAFF_MEETINGS);
    setWorkshops(INITIAL_WORKSHOPS);
    setCoachActivities(INITIAL_COACH_ACTIVITIES);
    setCertificates(INITIAL_CERTIFICATES);
    setBehaviorRecords([]);
    setCoachAttendance([]);
    setSurveyResponses([]);
    setStudentFees([]);
    setCoachActivities([]);
    setMessages([]);
    localStorage.removeItem(STORAGE_KEY);
    logAudit('بازنشانی به داده‌های اولیه', 'System', 'all', 'تمامی داده‌ها به حالت نمونه استاندارد بازنشانی شدند');
  };

  // ---------- سلامت، رفتار، شهریه، پیام ----------
  const dismissStorageWarning = () => setStorageWarning(false);

  const updateStudentHealth = (studentId: string, health: StudentHealth, parentEmail?: string) => {
    if (!DEMO && currentUser.role === 'parent') {
      runFamilyAction(serverApi.updateStudentHealth(studentId, health as Record<string, unknown>, parentEmail));
    }
    setStudents((prev) =>
      prev.map((st) =>
        st.id === studentId
          ? {
              ...st,
              health: { ...health, updatedAt: new Date().toLocaleDateString('fa-IR') },
              parentEmail: parentEmail !== undefined ? parentEmail.trim() || undefined : st.parentEmail,
            }
          : st
      )
    );
    logAudit('ویرایش اطلاعات سلامت دانش‌آموز', 'StudentHealth', studentId, `اطلاعات سلامت توسط ${currentUser.fullName} به‌روزرسانی شد`);
  };

  const addBehaviorRecord = (
    data: Omit<BehaviorRecord, 'id' | 'createdAt' | 'recordedById' | 'recordedByName'>
  ) => {
    const rec: BehaviorRecord = {
      ...data,
      id: `beh_${Date.now()}`,
      createdAt: Date.now(),
      recordedById: currentUser.id,
      recordedByName: currentUser.fullName,
    };
    setBehaviorRecords((prev) => [rec, ...prev]);
    logAudit('ثبت رفتار و انضباط', 'Behavior', rec.id, `رکورد ${data.kind === 'negative' ? 'منفی' : data.kind === 'positive' ? 'مثبت' : 'یادداشت'} برای ${data.studentName}`);
  };

  const deleteBehaviorRecord = (id: string) => {
    setBehaviorRecords((prev) => prev.filter((b) => b.id !== id));
    logAudit('حذف رکورد رفتار', 'Behavior', id, `رکورد توسط ${currentUser.fullName} حذف شد`);
  };

  // ---------- حضور خودکار مربی ----------
  // وقتی مربی حضور و غیاب دانش‌آموزان یک جلسه را ثبت کند، جلسه «برگزارشده» می‌شود و حضور مربی خودکار حساب می‌شود.
  // غیبت‌ها (جلسه‌ی برنامه‌ریزی‌شده‌ای که حضور و غیابش ثبت نشده) در صفحه‌ی مدیر واحد خودکار محاسبه می‌شوند.
  // مدیر واحد فقط می‌تواند برای یک روز «غیبت موجه» یا «تعطیلی» را استثنا کند. این اطلاعات در سوابق عمومی ثبت نمی‌شود.
  const setCoachException = (data: {
    classId: string;
    coachId: string;
    date: string;
    status: CoachAbsenceStatus | null;
    note?: string;
  }): { success: boolean; message: string } => {
    if (currentUser.role !== 'unit_manager') {
      return { success: false, message: 'این بخش فقط برای مدیر واحد است.' };
    }
    const cls = classes.find((c) => c.id === data.classId);
    if (!cls || cls.unitId !== currentUser.unitId) {
      return { success: false, message: 'این کلاس متعلق به واحد شما نیست.' };
    }
    const keyOf = (r: CoachAttendanceRecord) => r.classId === data.classId && r.coachId === data.coachId && r.date === data.date;
    if (data.status === null) {
      setCoachAttendance((prev) => prev.filter((r) => !keyOf(r)));
      return { success: true, message: 'استثنا برداشته شد.' };
    }
    const idx = cls.coachIds.indexOf(data.coachId);
    const rec: CoachAttendanceRecord = {
      id: `cab_${Date.now()}`,
      sessionId: '',
      classId: cls.id,
      classTitle: cls.title,
      coachId: data.coachId,
      coachName: cls.coachNames[idx] || '',
      unitId: cls.unitId,
      date: data.date,
      status: data.status,
      note: data.note?.trim() || undefined,
      createdSession: false,
      recordedById: currentUser.id,
      recordedByName: currentUser.fullName,
      createdAt: Date.now(),
    };
    setCoachAttendance((prev) => [rec, ...prev.filter((r) => !keyOf(r))]);
    return { success: true, message: 'ثبت شد.' };
  };

  // لغو جلسه توسط مربی (با دلیل)؛ دانش‌آموز آن را در بخش «لغوشده» می‌بیند
  const cancelSessionByCoach = (sessionId: string, reason: string): { success: boolean; message: string } => {
    const ses = sessions.find((x) => x.id === sessionId);
    if (!ses) return { success: false, message: 'جلسه یافت نشد.' };
    const cls = classes.find((c) => c.id === ses.classId);
    if (currentUser.role !== 'coach' || !cls || !cls.coachIds.includes(currentUser.coachId || '')) {
      return { success: false, message: 'فقط مربی همین کلاس می‌تواند جلسه را لغو کند.' };
    }
    if (ses.status === 'conducted') {
      return { success: false, message: 'حضور و غیاب این جلسه ثبت شده و قابل لغو نیست.' };
    }
    setSessions((prev) =>
      prev.map((x) => (x.id === sessionId ? { ...x, status: 'cancelled', cancelledBy: 'coach', cancelReason: reason.trim() || undefined } : x))
    );
    return { success: true, message: 'جلسه لغو شد.' };
  };

  const restoreSession = (sessionId: string) => {
    const ses = sessions.find((x) => x.id === sessionId);
    const cls = ses ? classes.find((c) => c.id === ses.classId) : undefined;
    if (!ses || currentUser.role !== 'coach' || !cls || !cls.coachIds.includes(currentUser.coachId || '')) return;
    setSessions((prev) =>
      prev.map((x) => (x.id === sessionId ? { ...x, status: 'scheduled', cancelledBy: undefined, cancelReason: undefined } : x))
    );
  };

  // ---------- نظرسنجی پایان کارگاه / جلسه (مربیان و مدیران واحدها) ----------
  // عمداً در سوابق عمومی ثبت نمی‌شود تا پاسخ‌دهندگان صریح‌تر نظر دهند.
  const submitSurvey = (data: {
    targetType: SurveyTargetType;
    targetId: string;
    ratings: SurveyResponse['ratings'];
    strengths?: string;
    suggestions?: string;
  }): { success: boolean; message: string } => {
    if (currentUser.role !== 'coach' && currentUser.role !== 'unit_manager') {
      return { success: false, message: 'ثبت نظرسنجی فقط برای مربیان و مدیران واحدها ممکن است.' };
    }
    let title = '';
    if (data.targetType === 'workshop') {
      const w = workshops.find((x) => x.id === data.targetId);
      if (!w) return { success: false, message: 'کارگاه یافت نشد.' };
      if (w.status !== 'completed') return { success: false, message: 'نظرسنجی پس از برگزاری کارگاه فعال می‌شود.' };
      const a = w.attendees.find((x) => x.userId === currentUser.id);
      if (!a || a.attended === false) return { success: false, message: 'فقط شرکت‌کنندگان این کارگاه می‌توانند نظر بدهند.' };
      title = w.title;
    } else {
      const m = staffMeetings.find((x) => x.id === data.targetId);
      if (!m) return { success: false, message: 'جلسه یافت نشد.' };
      if (m.organizerRole !== 'branch_lead') return { success: false, message: 'نظرسنجی فقط برای جلسات شاخه دانش‌آموزی است.' };
      if (m.status !== 'conducted') return { success: false, message: 'نظرسنجی پس از برگزاری جلسه فعال می‌شود.' };
      const a = m.attendees.find((x) => x.userId === currentUser.id);
      if (!a || a.attended === false) return { success: false, message: 'فقط شرکت‌کنندگان این جلسه می‌توانند نظر بدهند.' };
      title = m.title;
    }
    const keys: (keyof SurveyResponse['ratings'])[] = ['content', 'organization', 'usefulness', 'overall'];
    if (!keys.every((k) => Number.isInteger(data.ratings[k]) && data.ratings[k] >= 1 && data.ratings[k] <= 5)) {
      return { success: false, message: 'به همه‌ی پرسش‌ها امتیاز ۱ تا ۵ بدهید.' };
    }
    if (!DEMO) {
      runFamilyAction(serverApi.submitSurvey(data.targetType, data.targetId, data.ratings, data.strengths, data.suggestions));
      return { success: true, message: 'نظر شما ثبت شد. سپاسگزاریم.' };
    }
    const now = Date.now();
    const existing = surveyResponses.find(
      (r) => r.targetType === data.targetType && r.targetId === data.targetId && r.respondentId === currentUser.id
    );
    const rec: SurveyResponse = {
      id: existing?.id || `srv_${now}_${Math.floor(Math.random() * 1000)}`,
      targetType: data.targetType,
      targetId: data.targetId,
      targetTitle: title,
      respondentId: currentUser.id,
      respondentName: currentUser.fullName,
      respondentRole: currentUser.role,
      unitId: currentUser.unitId,
      unitName: currentUser.unitName,
      ratings: data.ratings,
      strengths: data.strengths?.trim() || undefined,
      suggestions: data.suggestions?.trim() || undefined,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    setSurveyResponses((prev) => (existing ? prev.map((r) => (r.id === existing.id ? rec : r)) : [rec, ...prev]));
    return { success: true, message: existing ? 'نظر شما به‌روزرسانی شد.' : 'نظر شما ثبت شد. سپاسگزاریم.' };
  };

  const addStudentFee = (data: { studentId: string; title: string; amount: number; dueDate: string }) => {
    if (currentUser.role !== 'unit_manager') return { success: false, message: 'فقط مدیر واحد مجاز به تعریف شهریه است.' };
    const st = students.find((x) => x.id === data.studentId);
    if (!st || st.unitId !== currentUser.unitId) return { success: false, message: 'دانش‌آموز در واحد شما یافت نشد.' };
    if (!data.title.trim() || !(data.amount > 0)) {
      return { success: false, message: 'عنوان و مبلغ (بزرگ‌تر از صفر) را وارد کنید.' };
    }
    const fee: StudentFee = {
      id: `fee_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      studentId: st.id,
      studentName: st.fullName,
      unitId: st.unitId,
      unitName: st.unitName,
      title: data.title.trim(),
      amount: Math.round(data.amount),
      dueDate: data.dueDate,
      payments: [],
      createdAt: Date.now(),
      createdByName: currentUser.fullName,
    };
    setStudentFees((prev) => [fee, ...prev]);
    logAudit('ثبت شهریه/همیاری دانش‌آموز', 'StudentFee', fee.id, `«${fee.title}» برای ${st.fullName} (${fee.amount.toLocaleString()} تومان)`);
    return { success: true, message: 'ثبت شد.' };
  };

  const updateStudentFee = (
    id: string,
    partial: Partial<Pick<StudentFee, 'title' | 'amount' | 'dueDate' | 'waived'>>
  ) => {
    const target = studentFees.find((f) => f.id === id);
    if (currentUser.role !== 'unit_manager' || !target || target.unitId !== currentUser.unitId) return;
    setStudentFees((prev) => prev.map((f) => (f.id === id ? { ...f, ...partial } : f)));
    logAudit('ویرایش شهریه دانش‌آموز', 'StudentFee', id, `ویرایش توسط ${currentUser.fullName}`);
  };

  const addFeePayment = (feeId: string, payment: Omit<FeePayment, 'id'>) => {
    const fee = studentFees.find((f) => f.id === feeId);
    if (!fee) return { success: false, message: 'مورد یافت نشد.' };
    const feeStudent = students.find((st) => st.id === fee.studentId);
    const isParentOfFeeStudent = currentUser.role === 'parent' && !!currentUser.parentId && feeStudent?.parentId === currentUser.parentId;
    const isManagerOfFeeUnit = currentUser.role === 'unit_manager' && fee.unitId === currentUser.unitId;
    if (!isParentOfFeeStudent && !isManagerOfFeeUnit) return { success: false, message: 'شما مجاز به ثبت پرداخت برای این دانش‌آموز نیستید.' };
    if (isParentOfFeeStudent && !payment.receiptFileId) return { success: false, message: 'برای ثبت پرداخت، تصویر یا PDF فیش واریزی الزامی است.' };
    if (!(payment.amount > 0)) return { success: false, message: 'مبلغ پرداخت باید بزرگ‌تر از صفر باشد.' };
    const paid = nonRejectedPaid(fee);
    if (paid + payment.amount > fee.amount) {
      return { success: false, message: 'مبلغ پرداخت از باقی‌مانده بیشتر است.' };
    }
    if (!DEMO && isParentOfFeeStudent) {
      runFamilyAction(serverApi.addFeePayment(feeId, payment as unknown as Record<string, unknown>));
      return { success: true, message: 'پرداخت ثبت شد و منتظر تأیید مدیر واحد است.' };
    }
    const p: FeePayment = { ...payment, ...(isParentOfFeeStudent ? { status: 'pending' as const } : {}), id: `pay_${Date.now()}` };
    setStudentFees((prev) => prev.map((f) => (f.id === feeId ? { ...f, payments: [...f.payments, p] } : f)));
    logAudit('ثبت پرداخت شهریه', 'StudentFee', feeId, `پرداخت ${payment.amount.toLocaleString()} تومان برای ${fee.studentName}`);
    return { success: true, message: 'پرداخت ثبت شد.' };
  };

  const deleteStudentFee = (id: string) => {
    const fee = studentFees.find((f) => f.id === id);
    if (currentUser.role !== 'unit_manager' || !fee || fee.unitId !== currentUser.unitId) return;
    setStudentFees((prev) => prev.filter((f) => f.id !== id));
    logAudit('حذف شهریه دانش‌آموز', 'StudentFee', id, fee ? `«${fee.title}» ${fee.studentName} حذف شد` : 'حذف شد');
  };

  const sendDirectMessage = (data: { toUserId: string; subject: string; body: string; aboutStudentId?: string; threadId?: string }) => {
    const to = users.find((u) => u.id === data.toUserId);
    if (!to) return { success: false, message: 'گیرنده یافت نشد.' };
    if (!data.body.trim()) return { success: false, message: 'متن پیام را بنویسید.' };
    if (!DEMO) {
      runFamilyAction(serverApi.sendMessage(to.id, data.subject, data.body, data.aboutStudentId, data.threadId));
      return { success: true, message: 'پیام ارسال شد.' };
    }
    const id = `msg_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const msg: DirectMessage = {
      id,
      threadId: data.threadId || id,
      fromUserId: currentUser.id,
      fromName: currentUser.fullName,
      fromRole: currentUser.role,
      toUserId: to.id,
      toName: to.fullName,
      subject: data.subject.trim() || 'بدون موضوع',
      body: data.body.trim(),
      aboutStudentId: data.aboutStudentId,
      sentAt: Date.now(),
    };
    setMessages((prev) => [msg, ...prev]);
    return { success: true, message: 'پیام ارسال شد.' };
  };

  const markMessageRead = (id: string) => {
    if (!DEMO) {
      const m = messages.find((x) => x.id === id);
      if (m && !m.readAt && m.toUserId === currentUser.id) void serverApi.markMessageRead(id);
    }
    setMessages((prev) => prev.map((m) => (m.id === id && !m.readAt ? { ...m, readAt: Date.now() } : m)));
  };

  // پاک‌سازی داده‌های نمونه عملیاتی؛ حساب‌های مدیریتی، واحدها و سال‌های تحصیلی حفظ می‌شوند.
  const clearDemoData = () => {
    if (!DEMO) {
      setSyncError('پاک‌سازی داده‌های نمونه فقط در حالت نمایشی ممکن است.');
      return;
    }
    setStudents([]);
    setParents([]);
    setCoaches([]);
    setClasses([]);
    setSessions([]);
    setAttendance([]);
    setAssignments([]);
    setExams([]);
    setReportCards([]);
    setEvents([]);
    setConsents([]);
    setInspections([]);
    setFinances([]);
    setLibrary([]);
    setAlbums([]);
    setNotifications([]);
    setStaffMeetings([]);
    setWorkshops([]);
    setCertificates([]);
    setBehaviorRecords([]);
    setCoachAttendance([]);
    setSurveyResponses([]);
    setStudentFees([]);
    setCoachActivities([]);
    setMessages([]);
    // حساب‌های دانش‌آموز، ولی و مربی که به داده‌های حذف‌شده وصل بودند
    setUsers((prev) => prev.filter((u) => !['student', 'parent', 'coach'].includes(u.role)));
    logAudit('پاک‌سازی داده‌های نمونه', 'System', 'all', `داده‌های نمونه عملیاتی توسط ${currentUser.fullName} پاک شد`);
  };

  const exportDataJson = () => {
    // Backups are portable data files: never include plaintext passwords or auth secrets.
    const safeUsers = users.map(({ password: _password, ...user }) => ({
      ...user,
      mustChangePassword: true,
    }));
    const data = {
      format: 'nojavan-shokoofa-backup',
      version: '1.1',
      exportedAt: new Date().toISOString(),
      securityNotice: 'رمزهای عبور عمداً در نسخه پشتیبان ذخیره نشده‌اند. پس از بازیابی، برای حساب‌های جدید رمز تعیین کنید.',
      users: safeUsers,
      orgNodes,
      academicYears,
      students,
      parents,
      coaches,
      classes,
      sessions,
      attendance,
      assignments,
      exams,
      reportCards,
      events,
      consents,
      inspections,
      finances,
      library,
      albums,
      notifications,
      auditLogs,
      staffMeetings,
      workshops,
      certificates,
      behaviorRecords,
      coachAttendance,
      surveyResponses,
      studentFees,
      coachActivities,
      messages,
      uiTexts,
      optionLists,
      docTemplate,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nojavane-shokoofa-backup-${Date.now()}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const importDataJson = (jsonString: string): boolean => {
    try {
      const data = JSON.parse(jsonString);
      if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
      if (data.format && data.format !== 'nojavan-shokoofa-backup') return false;
      const collectionKeys = [
        'users', 'orgNodes', 'academicYears', 'students', 'parents', 'coaches', 'classes',
        'sessions', 'attendance', 'assignments', 'exams', 'reportCards', 'events', 'consents',
        'inspections', 'finances', 'library', 'albums', 'notifications', 'auditLogs',
        'staffMeetings', 'workshops', 'certificates', 'behaviorRecords', 'coachAttendance',
        'surveyResponses', 'studentFees', 'messages',
      ];
      for (const key of collectionKeys) {
        if (data[key] !== undefined && !Array.isArray(data[key])) return false;
      }
      if (!DEMO) {
        // حالت سرور: فقط مدیر فنی، و فقط «افزودن/جایگزینی» (هیچ رکوردی از سرور حذف نمی‌شود).
        // حساب‌های کاربری، اعلان‌ها، پیام‌ها و گزارش‌ها از فایل پشتیبان منتقل نمی‌شوند.
        if (currentUser.role !== 'system_admin') return false;
        const merge = <T extends { id: string }>(setter: React.Dispatch<React.SetStateAction<T[]>>, items?: T[]) => {
          if (!items) return;
          const valid = items.filter((x) => x && typeof x.id === 'string');
          setter((prev) => {
            const map = new Map(prev.map((x) => [x.id, x] as const));
            for (const it of valid) map.set(it.id, it);
            return [...map.values()];
          });
        };
        merge(setOrgNodes, data.orgNodes); merge(setAcademicYears, data.academicYears); merge(setStudents, data.students);
        merge(setParents, data.parents); merge(setCoaches, data.coaches); merge(setClasses, data.classes);
        merge(setSessions, data.sessions); merge(setAttendance, data.attendance); merge(setAssignments, data.assignments);
        merge(setExams, data.exams); merge(setReportCards, data.reportCards); merge(setEvents, data.events);
        merge(setConsents, data.consents); merge(setInspections, data.inspections); merge(setFinances, data.finances);
        merge(setLibrary, data.library); merge(setAlbums, data.albums); merge(setStaffMeetings, data.staffMeetings);
        merge(setWorkshops, data.workshops); merge(setCertificates, data.certificates); merge(setBehaviorRecords, data.behaviorRecords);
        merge(setCoachAttendance, data.coachAttendance); merge(setStudentFees, data.studentFees); merge(setCoachActivities, data.coachActivities);
        if (data.uiTexts) setUiTexts(data.uiTexts);
        if (data.optionLists) setOptionLists({ ...DEFAULT_OPTION_LISTS, ...data.optionLists });
      if (data.docTemplate) setDocTemplateState(normalizeDocTemplate(data.docTemplate));
        if (data.docTemplate) setDocTemplateState(normalizeDocTemplate(data.docTemplate));
        return true;
      }
      if (data.users) {
        // Preserve credentials only for matching accounts already on this device.
        // Imported/new accounts receive no password and must be reset by an administrator.
        const existingById = new Map(users.map((u) => [u.id, u]));
        const restoredUsers = data.users
          .filter((u: any) => u && typeof u.id === 'string' && typeof u.username === 'string' && typeof u.role === 'string')
          .map((u: any) => {
            const existing = existingById.get(u.id);
            return {
              ...u,
              password: existing?.password,
              mustChangePassword: existing?.password ? !!existing.mustChangePassword : true,
            } as User;
          });
        if (restoredUsers.length !== data.users.length) return false;
        setUsers(restoredUsers);
      }
      if (data.orgNodes) setOrgNodes(data.orgNodes);
      if (data.academicYears) setAcademicYears(data.academicYears);
      if (data.students) setStudents(data.students);
      if (data.parents) setParents(data.parents);
      if (data.coaches) setCoaches(data.coaches);
      if (data.classes) setClasses(data.classes);
      if (data.sessions) setSessions(data.sessions);
      if (data.attendance) setAttendance(data.attendance);
      if (data.assignments) setAssignments(data.assignments);
      if (data.exams) setExams(data.exams);
      if (data.reportCards) setReportCards(data.reportCards);
      if (data.events) setEvents(data.events);
      if (data.consents) setConsents(data.consents);
      if (data.inspections) setInspections(data.inspections);
      if (data.finances) setFinances(data.finances);
      if (data.library) setLibrary(data.library);
      if (data.albums) setAlbums(data.albums);
      if (data.notifications) setNotifications(migrateLegacyNotifications(data.notifications));
      if (data.auditLogs) setAuditLogs(data.auditLogs);
      if (data.staffMeetings) setStaffMeetings(data.staffMeetings);
      if (data.workshops) setWorkshops(data.workshops);
      if (data.certificates) setCertificates(data.certificates);
      if (data.behaviorRecords) setBehaviorRecords(data.behaviorRecords);
      if (data.coachAttendance) setCoachAttendance(data.coachAttendance);
      if (data.surveyResponses) setSurveyResponses(data.surveyResponses);
      if (data.studentFees) setStudentFees(data.studentFees);
      if (data.coachActivities) setCoachActivities(data.coachActivities);
      if (data.messages) setMessages(data.messages);
      if (data.uiTexts) setUiTexts(data.uiTexts);
      if (data.optionLists) setOptionLists({ ...DEFAULT_OPTION_LISTS, ...data.optionLists });
      if (data.docTemplate) setDocTemplateState(normalizeDocTemplate(data.docTemplate));
      logAudit('بازیابی پایگاه داده از فایل پشتیبان', 'System', 'backup', 'اطلاعات با موفقیت بازیابی شد');
      return true;
    } catch (e) {
      console.error(e);
      return false;
    }
  };

  const demoLogin = (
    usernameInput: string,
    passwordInput: string,
    expectedRole?: UserRole
  ): { success: boolean; message?: string; user?: User } => {
    const cleanUser = normalizeDigits(usernameInput.trim()).toLowerCase();
    const cleanPass = passwordInput.trim();

    const matchedUser = users.find((u) => {
      const uName = normalizeDigits(u.username || '').toLowerCase();
      const uPhone = normalizeDigits((u.phone || '').replace(/[- ]/g, ''));
      const uNatId = u.studentId ? students.find((s) => s.id === u.studentId)?.nationalId : '';
      return uName === cleanUser || uPhone === cleanUser || (uNatId && normalizeDigits(uNatId) === cleanUser);
    });

    if (!matchedUser) {
      return { success: false, message: 'کاربری با این مشخصات یا شماره همراه یافت نشد.' };
    }

    // Never fall back to a known/default password when an account has no password.
    // Client-side authentication is still demo-only; production authentication must be server-side.
    if (!matchedUser.password || cleanPass !== matchedUser.password) {
      return { success: false, message: 'رمز عبور وارد شده نادرست است.' };
    }

    if (matchedUser.status && matchedUser.status !== 'active') {
      return { success: false, message: 'این حساب کاربری غیرفعال یا معلق است. با مدیر سامانه تماس بگیرید.' };
    }

    if (expectedRole && matchedUser.role !== expectedRole) {
      return { success: false, message: 'این حساب مربوط به نقش انتخاب‌شده نیست. نقش درست را انتخاب کنید.' };
    }

    setCurrentUser(matchedUser);
    setIsAuthenticated(true);
    // مدیر فنی ابتدا به فهرست حساب‌ها و رمزها می‌رود؛ بقیه به میز کار
    setActiveTabState(matchedUser.role === 'system_admin' ? 'settings' : 'dashboard');
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('NOJAVAN_AUTH', 'true');
      sessionStorage.setItem('NOJAVAN_AUTH_USER', matchedUser.id);
    }
    logAudit('ورود موفق به سامانه', 'User', matchedUser.id, `ورود کاربر ${matchedUser.fullName || matchedUser.name} با نقش ${matchedUser.role}`);
    return { success: true, user: matchedUser };
  };

  const demoLogout = () => {
    logAudit('خروج از سامانه', 'User', currentUser.id, `خروج کاربر ${currentUser.fullName || currentUser.name}`);
    setIsAuthenticated(false);
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('NOJAVAN_AUTH');
      sessionStorage.removeItem('NOJAVAN_AUTH_USER');
    }
  };

  const findUserByIdentifier = (identifier: string): User | undefined => {
    const id = normalizeDigits(identifier.trim()).toLowerCase();
    if (!id) return undefined;
    const normalizedPhone = id.replace(/[\s-]/g, '');
    return users.find((u) =>
      normalizeDigits((u.phone || '').replace(/[\s-]/g, '')).toLowerCase() === normalizedPhone
    );
  };

  const demoRequestPasswordResetOtp = async (
    identifier: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!identifier.trim()) {
      return { success: false, message: 'شماره موبایل ثبت‌شده در حساب را وارد کنید.' };
    }
    const user = findUserByIdentifier(identifier);
    if (!user) {
      return { success: false, message: 'حسابی با این مشخصات یافت نشد.' };
    }
    if (!user.phone || !isValidIranMobile(normalizeDigits(user.phone))) {
      return { success: false, message: 'برای این حساب شماره موبایل معتبر ثبت نشده است. با مدیر سامانه تماس بگیرید.' };
    }
    return { success: false, message: 'درخواست بازیابی با شماره موبایل ثبت شد، اما اتصال امن سمت سرور و ملی‌پیامک هنوز پیکربندی نشده است. برای جلوگیری از نمایش یا افشای کد، فعلاً کدی تولید یا ارسال نمی‌شود.' };

    /* Legacy email OTP implementation intentionally disabled until server-side SMS OTP is deployed. */
    /*

    // کد ۶ رقمی با تولید تصادفی امن
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const code = String(100000 + (buf[0] % 900000));

    setOtpCodes((prev) => ({
      ...prev,
      [user.id]: { code, expiresAt: Date.now() + 10 * 60 * 1000, attempts: 0 },
    }));

    const sent = await sendResetCodeEmail(user.email, user.fullName, code, 10);
    logAudit('درخواست کد بازیابی رمز عبور', 'Security', user.id, `درخواست کد بازیابی برای ${user.fullName}`);

    if (sent.ok) {
      return {
        success: true,
        maskedEmail: maskEmail(user.email),
        message: `کد تایید به ایمیل ${maskEmail(user.email)} ارسال شد.`,
      };
    }
    if (sent.error === 'not_configured' && !isDemoResetAllowed()) {
      setOtpCodes((prev) => {
        const next = { ...prev };
        delete next[user.id];
        return next;
      });
      return {
        success: false,
        message: 'بازیابی رمز با شماره موبایل انجام می‌شود؛ ارسال پیامک تا زمان اتصال امن ملی‌پیامک فعال نیست.',
      };
    }
    if (sent.error === 'not_configured') {
      // حالت آزمایشی: سرویس ایمیل تنظیم نشده است
      return {
        success: true,
        demoCode: code,
        maskedEmail: maskEmail(user.email),
        message: 'سرویس ارسال ایمیل هنوز تنظیم نشده است (حالت آزمایشی).',
      };
    }
    setOtpCodes((prev) => {
      const next = { ...prev };
      delete next[user.id];
      return next;
    });
    return { success: false, message: 'ارسال پیامک ناموفق بود. چند دقیقه بعد دوباره تلاش کنید.' };
    */
  };

  const demoResetPasswordWithOtp = (
    identifier: string,
    otpCode: string,
    newPassword: string
  ): { success: boolean; message: string } => {
    const user = findUserByIdentifier(identifier);
    const stored = user ? otpCodes[user.id] : undefined;

    if (!user || !stored || Date.now() > stored.expiresAt) {
      return { success: false, message: 'کد تایید منقضی شده یا درخواست نشده است. دوباره کد بگیرید.' };
    }
    if (stored.attempts >= 5) {
      return { success: false, message: 'تعداد تلاش‌های ناموفق زیاد بود. دوباره کد جدید دریافت کنید.' };
    }
    if (stored.code !== normalizeDigits(otpCode.trim())) {
      setOtpCodes((prev) => ({ ...prev, [user.id]: { ...stored, attempts: stored.attempts + 1 } }));
      return { success: false, message: 'کد تایید نادرست است.' };
    }
    if (!newPassword || newPassword.length < PASSWORD_MIN_LENGTH) {
      return { success: false, message: 'رمز عبور جدید باید حداقل ۸ نویسه باشد.' };
    }

    setUsers((prev) =>
      prev.map((u) => (u.id === user.id ? { ...u, password: newPassword, mustChangePassword: false } : u))
    );
    setOtpCodes((prev) => {
      const next = { ...prev };
      delete next[user.id];
      return next;
    });
    logAudit('تغییر موفق رمز عبور با کد پیامکی', 'Security', user.id, `رمز عبور ${user.fullName} بازیابی شد`);
    return { success: true, message: 'رمز عبور با موفقیت به‌روزرسانی شد. اکنون می‌توانید وارد شوید.' };
  };

  const demoCreateUserAccount = (data: CreateUserAccountInput): { success: boolean; message: string; user?: User } => {
    const nationalId = normalizeNationalId(data.nationalId);
    const idProblem = nationalIdProblem(nationalId);
    if (idProblem) {
      return { success: false, message: idProblem };
    }
    if (data.phone && !isValidIranMobile(data.phone)) {
      return { success: false, message: 'شماره همراه معتبر نیست (مثال: 09121234567).' };
    }
    if (!data.tempPassword || data.tempPassword.length < PASSWORD_MIN_LENGTH) {
      return { success: false, message: 'رمز عبور موقت باید حداقل ۸ نویسه باشد.' };
    }
    const email = (data.email || '').trim();
    if (email && !EMAIL_RE.test(email)) {
      return { success: false, message: 'قالب ایمیل معتبر نیست.' };
    }
    const dup = users.find(
      (u) => normalizeDigits(u.username || '') === nationalId || normalizeDigits(u.nationalId || '') === nationalId
    );
    if (dup) {
      return { success: false, message: `حسابی با این کد ملی قبلاً ثبت شده است (${dup.fullName}).` };
    }

    const newUser: User = {
      id: `user_${data.role}_${Date.now()}`,
      name: data.fullName,
      fullName: data.fullName,
      role: data.role,
      username: nationalId,
      password: data.tempPassword,
      mustChangePassword: true,
      nationalId,
      phone: data.phone,
      email: email || undefined,
      unitId: data.unitId,
      unitName: data.unitName,
      coachId: data.coachId,
      studentId: data.studentId,
      parentId: data.parentId,
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    setUsers((prev) => [...prev, newUser]);
    logAudit(
      'ایجاد حساب کاربری',
      'User',
      newUser.id,
      `حساب ${data.role} برای ${data.fullName} توسط ${currentUser.fullName} ایجاد شد (رمز موقت)`
    );
    return { success: true, message: 'حساب کاربری ایجاد شد.', user: newUser };
  };

  const demoChangeOwnPassword = (userId: string, newPassword: string): { success: boolean; message: string } => {
    if (!newPassword || newPassword.length < PASSWORD_MIN_LENGTH) {
      return { success: false, message: 'رمز عبور جدید باید حداقل ۸ نویسه باشد.' };
    }
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, password: newPassword, mustChangePassword: false } : u)));
    if (currentUser.id === userId) {
      setCurrentUser((prev) => ({ ...prev, password: newPassword, mustChangePassword: false }));
    }
    logAudit('تعیین رمز شخصی', 'Security', userId, 'کاربر رمز موقت را به رمز شخصی تغییر داد');
    return { success: true, message: 'رمز عبور شخصی شما ثبت شد.' };
  };

  // اعتبارسنجی ثبت‌نام (پیش از مرحله‌ی پرداخت، تا کسی بی‌دلیل پرداخت نکند)
  const demoCheckStudentRegistration = (data: StudentRegistrationInput): { success: boolean; message: string } => {
    const regIdProblem = nationalIdProblem(data.nationalId);
    if (regIdProblem) {
      return { success: false, message: regIdProblem };
    }
    if (data.phone && !isValidIranMobile(data.phone)) {
      return { success: false, message: 'شماره همراه دانش‌آموز معتبر نیست (مثال: 09121234567).' };
    }
    if (data.parentPhone && !isValidIranMobile(data.parentPhone)) {
      return { success: false, message: 'شماره همراه ولی معتبر نیست (مثال: 09121234567).' };
    }
    if (students.some((st) => normalizeNationalId(st.nationalId) === normalizeNationalId(data.nationalId))) {
      return { success: false, message: 'دانش‌آموزی با این کد ملی قبلاً ثبت شده است.' };
    }
    if (!data.password || data.password.length < PASSWORD_MIN_LENGTH) {
      return { success: false, message: 'رمز عبور باید حداقل ۸ نویسه باشد.' };
    }
    const unit = orgNodes.find((n) => n.id === data.unitId);
    if (!unit || unit.type !== 'unit' || !unit.active) {
      return { success: false, message: 'واحد انتخاب‌شده معتبر یا فعال نیست.' };
    }
    return { success: true, message: 'اطلاعات معتبر است.' };
  };

  const demoRegisterStudentAccount = (
    data: StudentRegistrationInput,
    payment?: RegistrationPaymentInput
  ): { success: boolean; message: string; user?: User } => {
    const check = demoCheckStudentRegistration(data);
    if (!check.success) return check;

    // شهریه‌ی ثبت‌نام: مبلغ همیشه از تنظیم واحد خوانده می‌شود، نه از مقدار ارسالی
    const feeCfg = orgNodes.find((n) => n.id === data.unitId)?.registrationFee;
    const feeRequired = !!(feeCfg && feeCfg.enabled && feeCfg.amount > 0);
    if (feeRequired) {
      if (!payment) {
        return { success: false, message: 'برای تکمیل ثبت‌نام باید شهریه‌ی ثبت‌نام پرداخت شود.' };
      }
      if (!payment.referenceCode.trim()) {
        return { success: false, message: 'کد رهگیری یا شماره پیگیری پرداخت را وارد کنید.' };
      }
      if (payment.method === 'online' && !(isDemoPaymentAllowed() || isGatewayConfigured())) {
        return { success: false, message: 'پرداخت آنلاین هنوز فعال نشده است؛ از کارت‌به‌کارت استفاده کنید.' };
      }
      if (payment.method === 'card' && !feeCfg!.cardNumber) {
        return { success: false, message: 'شماره کارت این واحد هنوز ثبت نشده است؛ با مدیر واحد هماهنگ کنید.' };
      }
    }

    const unit = orgNodes.find((n) => n.id === data.unitId);
    const unitName = unit ? unit.title : 'واحد نوجوان';
    const newStudentId = `std_${Date.now()}`;
    const newParentId = `par_${Date.now()}`;
    const newUserId = `user_std_${Date.now()}`;
    // Registration validation guarantees an explicitly supplied password; never assign a public default.
    const password = data.password!;

    const newStudent: Student = {
      id: newStudentId,
      studentCode: (() => {
        // فقط عدد: سال جاری + شماره بعدی
        const jy = String(todayJalali().jy);
        const toEn = (v: string) => v.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
        const used = students.map((st) => toEn(st.studentCode || '')).filter((c) => c.length === 8 && c.startsWith(jy)).map((c) => parseInt(c.slice(4), 10));
        return `${jy}${String((used.length ? Math.max(...used) : 0) + 1).padStart(4, '0')}`;
      })(),
      fullName: data.fullName,
      nationalId: normalizeNationalId(data.nationalId),
      birthDate: data.birthDate,
      gender: data.gender,
      unitId: data.unitId,
      unitName: unitName,
      academicYearId: selectedAcademicYearId,
      status: 'active',
      phone: data.phone,
      address: 'ثبت‌نام آنلاین',
      parentId: newParentId,
      parentName: data.parentName,
      parentPhone: data.parentPhone,
      enrolledClassIds: [],
      totalAbsences: 0,
      excusedAbsences: 0,
      registrationDate: new Date().toLocaleDateString('fa-IR'),
      notes: 'ثبت‌نام آنلاین از درگاه عمومی نوجوان',
    };

    const newParent: Parent = {
      id: newParentId,
      fullName: data.parentName,
      nationalId: '', // کد ملی ولی بعداً توسط مدیر واحد تکمیل می‌شود
      phone: data.parentPhone,
      childrenIds: [newStudentId],
      studentIds: [newStudentId],
      relation: 'پدر',
    };

    const newUser: User = {
      id: newUserId,
      name: data.fullName,
      fullName: data.fullName,
      role: 'student',
      username: normalizeNationalId(data.nationalId),
      password: password,
      nationalId: normalizeNationalId(data.nationalId),
      phone: data.phone,
      email: (data.email || '').trim() || undefined,
      unitId: data.unitId,
      unitName: unitName,
      studentId: newStudentId,
      parentId: newParentId,
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    setStudents((prev) => [newStudent, ...prev]);
    setParents((prev) => [newParent, ...prev]);
    setUsers((prev) => [...prev, newUser]);

    if (feeRequired && payment && feeCfg) {
      const today = todayJalaliText();
      const regFee: StudentFee = {
        id: `fee_${Date.now()}_reg`,
        studentId: newStudentId,
        studentName: data.fullName,
        unitId: data.unitId,
        unitName,
        title: 'شهریه ثبت‌نام',
        amount: feeCfg.amount,
        dueDate: today,
        payments: [
          {
            id: `pay_${Date.now()}`,
            amount: feeCfg.amount,
            date: today,
            method: payment.method === 'online' ? 'پرداخت آنلاین' : 'کارت‌به‌کارت',
            receiptNumber: payment.referenceCode.trim(),
            note: 'پرداخت هنگام ثبت‌نام آنلاین',
            // کارت‌به‌کارت تا تأیید مدیر واحد «منتظر تأیید» می‌ماند
            status: payment.method === 'card' ? 'pending' : 'confirmed',
          },
        ],
        createdAt: Date.now(),
        createdByName: 'ثبت‌نام آنلاین',
      };
      setStudentFees((prev) => [regFee, ...prev]);
    }

    logAudit(
      'ثبت‌نام عمومی دانش‌آموز',
      'Student',
      newStudentId,
      `ثبت‌نام «${data.fullName}» با کدملی ${data.nationalId} در ${unitName}`
    );

    return {
      success: true,
      message: `ثبت‌نام دانش‌آموز «${data.fullName}» با موفقیت انجام شد. نام کاربری: ${data.nationalId}`,
      user: newUser,
    };
  };

  // ---------- شهریه ثبت‌نام (تنظیم مدیر واحد) ----------
  const updateRegistrationFee = (unitId: string, settings: RegistrationFeeSettings): { success: boolean; message: string } => {
    if (currentUser.role !== 'unit_manager' || currentUser.unitId !== unitId) {
      return { success: false, message: 'تنظیم شهریه ثبت‌نام فقط توسط مدیر همان واحد ممکن است.' };
    }
    if (settings.enabled) {
      if (!(settings.amount > 0)) return { success: false, message: 'مبلغ شهریه باید بزرگ‌تر از صفر باشد.' };
      if (settings.cardNumber && !isValidCardNumber(settings.cardNumber)) {
        return { success: false, message: 'شماره کارت معتبر نیست (۱۶ رقم).' };
      }
    }
    const clean: RegistrationFeeSettings = {
      enabled: settings.enabled,
      amount: Math.max(0, Math.round(settings.amount || 0)),
      cardNumber: settings.cardNumber ? normalizeDigits(settings.cardNumber.replace(/[\s-]/g, '')) : undefined,
      cardHolder: settings.cardHolder?.trim() || undefined,
      note: settings.note?.trim() || undefined,
    };
    setOrgNodes((prev) => prev.map((n) => (n.id === unitId ? { ...n, registrationFee: clean } : n)));
    logAudit(
      'تنظیم شهریه ثبت‌نام',
      'OrgNode',
      unitId,
      clean.enabled ? `شهریه ثبت‌نام: ${clean.amount.toLocaleString()} تومان` : 'شهریه ثبت‌نام غیرفعال شد'
    );
    return { success: true, message: 'تنظیمات شهریه ثبت‌نام ذخیره شد.' };
  };

  const confirmFeePayment = (feeId: string, paymentId: string, approve: boolean) => {
    const fee = studentFees.find((f) => f.id === feeId);
    if (!fee || currentUser.role !== 'unit_manager' || fee.unitId !== currentUser.unitId) return;
    setStudentFees((prev) =>
      prev.map((f) =>
        f.id === feeId
          ? { ...f, payments: f.payments.map((p) => (p.id === paymentId ? { ...p, status: approve ? ('confirmed' as const) : ('rejected' as const) } : p)) }
          : f
      )
    );
    logAudit(
      approve ? 'تأیید پرداخت شهریه' : 'رد پرداخت شهریه',
      'StudentFee',
      feeId,
      `پرداخت کارت‌به‌کارت ${fee.studentName} ${approve ? 'تأیید' : 'رد'} شد`
    );
  };

  const demoUpdateUserCredentials = (userId: string, newUsername?: string, newPassword?: string) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          return {
            ...u,
            ...(newUsername ? { username: newUsername } : {}),
            ...(newPassword ? { password: newPassword } : {}),
          };
        }
        return u;
      })
    );
    logAudit('ویرایش مشخصات کاربری و رمز', 'User', userId, `به‌روزرسانی نام کاربری یا رمز عبور توسط مدیر`);
  };

  const demoUpdateUserProfile = (userId: string, updates: Partial<User>) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          const updated = { ...u, ...updates };
          return updated;
        }
        return u;
      })
    );
    if (currentUser.id === userId) {
      setCurrentUser((prev) => ({ ...prev, ...updates }));
    }
    logAudit('به‌روزرسانی نمایه حساب کاربری', 'User', userId, 'تغییر آواتار، شماره تماس یا گذرواژه');
  };


  // =====================================================================
  // حالت سرور: ورود، حساب‌ها و همگام‌سازی
  // =====================================================================
  const collectionSetters: Record<string, React.Dispatch<React.SetStateAction<any[]>>> = {
    orgNodes: setOrgNodes as any, academicYears: setAcademicYears as any, students: setStudents as any,
    parents: setParents as any, coaches: setCoaches as any, classes: setClasses as any, sessions: setSessions as any,
    attendance: setAttendance as any, assignments: setAssignments as any, exams: setExams as any,
    reportCards: setReportCards as any, events: setEvents as any, consents: setConsents as any,
    inspections: setInspections as any, finances: setFinances as any, library: setLibrary as any,
    albums: setAlbums as any, auditLogs: setAuditLogs as any, staffMeetings: setStaffMeetings as any,
    workshops: setWorkshops as any, certificates: setCertificates as any, behaviorRecords: setBehaviorRecords as any,
    coachAttendance: setCoachAttendance as any, surveyResponses: setSurveyResponses as any,
    studentFees: setStudentFees as any, coachActivities: setCoachActivities as any, messages: setMessages as any,
  };
  const collectionValues: Record<string, any[]> = {
    orgNodes, academicYears, students, parents, coaches, classes, sessions, attendance, assignments, exams,
    reportCards, events, consents, inspections, finances, library, albums, auditLogs, staffMeetings, workshops,
    certificates, behaviorRecords, coachAttendance, surveyResponses, studentFees, messages, coachActivities,
  };

  /** راهنمای سمت مرورگر؛ تصمیم نهایی همیشه با سرور است */
  const canWriteFor = (role: UserRole, collection: string): boolean => {
    if (role === 'student' || role === 'parent') return false;
    if (collection === SETTINGS_COLLECTION) return role === 'system_admin';
    return true;
  };

  const applySetting = (id: string, value: any) => {
    if (id === 'uiTexts') {
      const v = value && typeof value === 'object' ? value : {};
      setUiTexts(v);
      engineRef.current?.adoptSetting('uiTexts', v);
    } else if (id === 'optionLists') {
      const v = { ...DEFAULT_OPTION_LISTS, ...(value && typeof value === 'object' ? value : {}) };
      setOptionLists(v);
      engineRef.current?.adoptSetting('optionLists', v);
    } else if (id === 'docTemplate') {
      const v = normalizeDocTemplate(value);
      setDocTemplateState(v);
      engineRef.current?.adoptSetting('docTemplate', v);
    }
  };

  const syncCallbacks = {
    replaceAll(snapshot: Record<string, any[]>, settings: Record<string, any>) {
      for (const c of SYNC_COLLECTIONS) collectionSetters[c]?.(snapshot[c] || []);
      applySetting('uiTexts', settings.uiTexts);
      applySetting('optionLists', settings.optionLists);
      applySetting('docTemplate', settings.docTemplate);
    },
    applyRecords(changes: RecordChange[]) {
      const groups = new Map<string, RecordChange[]>();
      for (const ch of changes) {
        if (!groups.has(ch.collection)) groups.set(ch.collection, []);
        groups.get(ch.collection)!.push(ch);
      }
      for (const [c, list] of groups) {
        if (c === SETTINGS_COLLECTION) {
          for (const ch of list) applySetting(ch.id, ch.deleted ? undefined : ch.data?.value);
          continue;
        }
        const setter = collectionSetters[c];
        if (!setter) continue;
        setter((prev) => {
          const next = [...prev];
          for (const ch of list) {
            const i = next.findIndex((x) => x?.id === ch.id);
            if (ch.deleted) {
              if (i >= 0) next.splice(i, 1);
            } else if (i >= 0) next[i] = ch.data;
            else next.unshift(ch.data);
          }
          return next;
        });
      }
    },
    onInbox(rows: InboxRow[], full: boolean) {
      const items = rows.map(inboxToNotification);
      setNotifications((prev) => {
        if (full) return items;
        if (!items.length) return prev;
        const map = new Map(prev.map((n) => [n.id, n] as const));
        for (const it of items) map.set(it.id, it);
        return [...map.values()].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      });
    },
    onSent(rows: SentBatch[]) {
      setServerSent(rows);
    },
    onStatus(st: SyncStatus) {
      setSyncStatus(st);
    },
    onError(message: string) {
      setSyncError(message);
    },
  };

  /** اقدام‌های خاص خانواده/پیام: پس از پاسخ سرور، داده‌ها تازه می‌شوند؛ خطا به کاربر نمایش داده می‌شود */
  const runFamilyAction = (p: Promise<{ success: boolean; message: string }>) => {
    void p.then((res) => {
      if (!res.success) setSyncError(res.message);
      void engineRef.current?.syncNow();
    });
  };

  const resetServerState = () => {
    engineRef.current?.stop();
    engineRef.current = null;
    trackedRef.current = {};
    for (const c of SYNC_COLLECTIONS) collectionSetters[c]?.([]);
    setUsers([]);
    setNotifications([]);
    setServerSent([]);
    setUiTexts({});
    setOptionLists(DEFAULT_OPTION_LISTS);
    setCurrentUser(GUEST_USER);
    setIsAuthenticated(false);
    setActiveTabState('dashboard');
  };

  const refreshUsers = async () => {
    try {
      setUsers(await serverApi.listUsers());
    } catch {
      /* در دور بعدی دوباره تلاش می‌شود */
    }
  };

  const startServerSession = async (expectedRole?: UserRole): Promise<{ success: boolean; message?: string; user?: User }> => {
    let me: User | null = null;
    try {
      me = await serverApi.me();
    } catch (e) {
      return { success: false, message: (e as Error).message };
    }
    if (!me) {
      await serverApi.signOut();
      return { success: false, message: 'حساب کاربری شما در سامانه تعریف نشده است. با مدیر سامانه تماس بگیرید.' };
    }
    if (me.status !== 'active') {
      await serverApi.signOut();
      return { success: false, message: 'این حساب کاربری غیرفعال یا معلق است. با مدیر سامانه تماس بگیرید.' };
    }
    if (expectedRole && me.role !== expectedRole) {
      await serverApi.signOut();
      return { success: false, message: 'این حساب مربوط به نقش انتخاب‌شده نیست. نقش درست را انتخاب کنید.' };
    }
    engineRef.current?.stop();
    const role = me.role;
    const engine = new SyncEngine(serverApi, syncCallbacks, `NOJAVAN_PENDING_${me.id}`, (c) => canWriteFor(role, c));
    engineRef.current = engine;
    trackedRef.current = {};
    setCurrentUser(me);
    try {
      const [userList] = await Promise.all([serverApi.listUsers().catch(() => [] as User[]), engine.fullPull()]);
      setUsers(userList);
    } catch {
      engine.stop();
      engineRef.current = null;
      setCurrentUser(GUEST_USER);
      return { success: false, message: 'دریافت اطلاعات از سرور ناموفق بود. اینترنت را بررسی کنید و دوباره وارد شوید.' };
    }
    engine.start();
    setIsAuthenticated(true);
    setActiveTabState(me.role === 'system_admin' ? 'settings' : 'dashboard');
    return { success: true, user: me };
  };

  // بازیابی نشست قبلی هنگام باز شدن برنامه
  useEffect(() => {
    if (DEMO) return;
    let cancelled = false;
    (async () => {
      try {
        setPublicUnits(await serverApi.publicUnits());
      } catch {
        /* فرم ثبت‌نام بعداً دوباره تلاش می‌کند */
      }
      if (await serverApi.hasSession()) {
        const res = await startServerSession();
        if (!res.success && !cancelled) setSyncError(res.message || null);
      }
      if (!cancelled) setAuthLoading(false);
    })();
    const unsubscribe = serverApi.onSignedOut(() => resetServerState());
    return () => {
      cancelled = true;
      unsubscribe();
      engineRef.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // تشخیص تغییرات محلی و ارسال به سرور (پس از هر رندر؛ فقط مجموعه‌هایی که مرجعشان عوض شده)
  useEffect(() => {
    const engine = engineRef.current;
    if (DEMO || !engine || !isAuthenticated) return;
    for (const c of SYNC_COLLECTIONS) {
      const v = collectionValues[c];
      if (trackedRef.current[c] !== v) {
        trackedRef.current[c] = v;
        engine.track(c, v);
      }
    }
    if (trackedRef.current.uiTexts !== uiTexts) {
      trackedRef.current.uiTexts = uiTexts;
      engine.trackSetting('uiTexts', uiTexts);
    }
    if (trackedRef.current.optionLists !== optionLists) {
      trackedRef.current.optionLists = optionLists;
      engine.trackSetting('optionLists', optionLists);
    }
    if (trackedRef.current.docTemplate !== docTemplate) {
      trackedRef.current.docTemplate = docTemplate;
      engine.trackSetting('docTemplate', docTemplate);
    }
  });

  // به‌روزرسانی دوره‌ای فهرست کاربران
  useEffect(() => {
    if (DEMO || !isAuthenticated) return;
    const t = setInterval(() => void refreshUsers(), 5 * 60_000);
    return () => clearInterval(t);
  }, [isAuthenticated]);

  const syncNow = async () => {
    await engineRef.current?.syncNow();
    if (!DEMO) await refreshUsers();
  };
  const dismissSyncError = () => setSyncError(null);

  // ---------------- توابع عمومی (هر دو حالت) ----------------
  const login = async (
    usernameInput: string,
    passwordInput: string,
    expectedRole?: UserRole
  ): Promise<{ success: boolean; message?: string; user?: User }> => {
    if (DEMO) return demoLogin(usernameInput, passwordInput, expectedRole);
    const nationalId = normalizeNationalId(normalizeDigits(usernameInput));
    if (!/^\d{10}$/.test(nationalId)) return { success: false, message: 'نام کاربری همان کد ملی ۱۰ رقمی شماست.' };
    if (!passwordInput) return { success: false, message: 'رمز عبور را وارد کنید.' };
    const res = await serverApi.signIn(nationalId, passwordInput);
    if (!res.success) return { success: false, message: res.message };
    return startServerSession(expectedRole);
  };

  const logout = async () => {
    if (DEMO) return demoLogout();
    const engine = engineRef.current;
    if (engine) {
      await Promise.race([engine.flush(), new Promise((r) => setTimeout(r, 4000))]);
      if (engine.pendingCount > 0) {
        const ok = typeof window === 'undefined' || window.confirm(
          `${engine.pendingCount.toLocaleString('fa-IR')} تغییر هنوز به سرور نرسیده است (احتمالاً اینترنت قطع است). اگر خارج شوید، این تغییرات روی همین دستگاه می‌ماند و در ورود بعدی همین حساب ارسال می‌شود. خارج می‌شوید؟`
        );
        if (!ok) return;
      }
    }
    resetServerState();
    await serverApi.signOut();
  };

  const requestPasswordResetOtp = async (
    phone: string,
    nationalId?: string
  ): Promise<{ success: boolean; message: string; demoCode?: string }> => {
    if (DEMO) return demoRequestPasswordResetOtp(phone);
    if (!nationalId || !normalizeNationalId(nationalId)) return { success: false, message: 'کد ملی و شماره همراه ثبت‌شده را وارد کنید.' };
    return serverApi.requestPasswordReset(normalizeNationalId(normalizeDigits(nationalId)), normalizeDigits(phone));
  };

  const resetPasswordWithOtp = async (
    phone: string,
    otpCode: string,
    newPassword: string,
    nationalId?: string
  ): Promise<{ success: boolean; message: string }> => {
    if (DEMO) return demoResetPasswordWithOtp(phone, otpCode, newPassword);
    if (newPassword.length < PASSWORD_MIN_LENGTH) return { success: false, message: `رمز عبور جدید باید حداقل ${PASSWORD_MIN_LENGTH.toLocaleString('fa-IR')} نویسه باشد.` };
    return serverApi.verifyPasswordReset(normalizeNationalId(normalizeDigits(nationalId || '')), normalizeDigits(otpCode), newPassword);
  };

  const createUserAccount = async (data: CreateUserAccountInput): Promise<{ success: boolean; message: string; user?: User }> => {
    if (DEMO) return demoCreateUserAccount(data);
    if (data.tempPassword.length < PASSWORD_MIN_LENGTH) {
      return { success: false, message: `رمز عبور موقت باید حداقل ${PASSWORD_MIN_LENGTH.toLocaleString('fa-IR')} نویسه باشد.` };
    }
    const res = await serverApi.adminCreateUser({ ...data, nationalId: normalizeNationalId(normalizeDigits(data.nationalId)) });
    if (res.success && res.user) {
      const created = res.user;
      setUsers((prev) => [...prev.filter((u) => u.id !== created.id), created]);
      void refreshUsers();
    }
    return { success: res.success, message: res.message, user: res.user };
  };

  const changeOwnPassword = async (userId: string, newPassword: string): Promise<{ success: boolean; message: string }> => {
    if (DEMO) return demoChangeOwnPassword(userId, newPassword);
    if (userId !== currentUser.id) return { success: false, message: 'فقط رمز حساب خودتان را می‌توانید تغییر دهید.' };
    if (newPassword.length < PASSWORD_MIN_LENGTH) {
      return { success: false, message: `رمز عبور جدید باید حداقل ${PASSWORD_MIN_LENGTH.toLocaleString('fa-IR')} نویسه باشد.` };
    }
    const res = await serverApi.changeOwnPassword(newPassword);
    if (res.success) setCurrentUser((prev) => ({ ...prev, mustChangePassword: false }));
    return res;
  };

  /** تغییر رمز با بررسی رمز فعلی (بدون هیچ رمز پیش‌فرض) */
  const changeOwnPasswordWithCurrent = async (current: string, next: string): Promise<{ success: boolean; message: string }> => {
    if (!current) return { success: false, message: 'رمز عبور فعلی را وارد کنید.' };
    if (DEMO) {
      if (!currentUser.password || current !== currentUser.password) return { success: false, message: 'رمز عبور فعلی نادرست است.' };
      return demoChangeOwnPassword(currentUser.id, next);
    }
    const check = await serverApi.signIn(normalizeNationalId(currentUser.nationalId || currentUser.username || ''), current);
    if (!check.success) return { success: false, message: 'رمز عبور فعلی نادرست است.' };
    return changeOwnPassword(currentUser.id, next);
  };

  const checkStudentRegistration = async (data: StudentRegistrationInput): Promise<{ success: boolean; message: string }> => {
    if (DEMO) return demoCheckStudentRegistration(data);
    return serverApi.registerStudent({ ...data, academicYearId: selectedAcademicYearId, checkOnly: true });
  };

  const registerStudentAccount = async (
    data: StudentRegistrationInput,
    payment?: RegistrationPaymentInput
  ): Promise<{ success: boolean; message: string; user?: User; username?: string }> => {
    if (DEMO) {
      const res = demoRegisterStudentAccount(data, payment);
      return { ...res, username: res.user?.username };
    }
    const res = await serverApi.registerStudent({ ...data, academicYearId: selectedAcademicYearId, payment });
    return { success: res.success, message: res.message, username: res.username };
  };

  const deleteUserAccount = async (userId: string): Promise<{ success: boolean; message: string }> => {
    if (userId === currentUser.id) return { success: false, message: 'نمی‌توانید حساب خودتان را حذف کنید.' };
    if (DEMO) {
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      return { success: true, message: 'حساب کاربری حذف شد.' };
    }
    const res = await serverApi.adminDeleteUser(userId);
    if (res.success) {
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      void refreshUsers();
    }
    return { success: res.success, message: res.message };
  };

  const updateUserCredentials = async (userId: string, newUsername?: string, newPassword?: string): Promise<{ success: boolean; message: string }> => {
    if (DEMO) {
      demoUpdateUserCredentials(userId, newUsername, newPassword);
      return { success: true, message: 'اطلاعات ورود به‌روزرسانی شد.' };
    }
    if (newPassword && newPassword.length < PASSWORD_MIN_LENGTH) {
      return { success: false, message: `رمز عبور باید حداقل ${PASSWORD_MIN_LENGTH.toLocaleString('fa-IR')} نویسه باشد.` };
    }
    const res = await serverApi.adminSetCredentials(userId, newUsername || undefined, newPassword || undefined);
    if (res.success) void refreshUsers();
    return { success: res.success, message: res.message };
  };

  const OWN_PROFILE_KEYS = new Set(['avatar', 'phone', 'email']);
  // پوسته رنگی ذخیره‌شده روی حساب کاربر
  useEffect(() => {
    if (currentUser.id) applyAppTheme(currentUser.prefs?.theme || 'shokoofa');
  }, [currentUser.id, currentUser.prefs?.theme]);

  const saveMyPrefs: AppStoreContextType['saveMyPrefs'] = async (patch) => {
    if ('theme' in patch) applyAppTheme(patch.theme);
    const merged: UserPrefs = { ...(currentUser.prefs || {}), ...patch };
    setCurrentUser((prev) => ({ ...prev, prefs: merged }));
    if (DEMO) {
      setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? { ...u, prefs: merged } : u)));
      return { success: true, message: 'ذخیره شد.' };
    }
    const res = await serverApi.setMyPrefs(patch as Record<string, unknown>);
    if (res.success && res.data) setCurrentUser((prev) => ({ ...prev, prefs: res.data as UserPrefs }));
    return { success: res.success, message: res.message };
  };

  const updateUserProfile = async (userId: string, updates: Partial<User>): Promise<{ success: boolean; message: string }> => {
    if (DEMO) {
      demoUpdateUserProfile(userId, updates);
      return { success: true, message: 'ذخیره شد.' };
    }
    const keys = Object.keys(updates);
    if (userId === currentUser.id && keys.includes('password')) {
      return changeOwnPassword(userId, String(updates.password || ''));
    }
    if (userId === currentUser.id && keys.every((k) => OWN_PROFILE_KEYS.has(k))) {
      const res = await serverApi.updateOwnProfile({
        avatar: 'avatar' in updates ? updates.avatar ?? '' : undefined,
        phone: 'phone' in updates ? updates.phone ?? '' : undefined,
        email: 'email' in updates ? updates.email ?? '' : undefined,
      });
      if (res.success && res.data) setCurrentUser((prev) => ({ ...prev, ...(res.data as User) }));
      return { success: res.success, message: res.message };
    }
    const res = await serverApi.adminUpdateUser(userId, updates);
    if (res.success && res.user) {
      const updated = res.user;
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));
      if (userId === currentUser.id) setCurrentUser((prev) => ({ ...prev, ...updated }));
    }
    return { success: res.success, message: res.message };
  };

  return (
    <AppStoreContext.Provider
      value={{
        currentUser,
        users,
        orgNodes,
        academicYears,
        selectedAcademicYearId,
        students,
        parents,
        coaches,
        classes,
        sessions,
        attendance,
        assignments,
        exams,
        reportCards,
        events,
        consents,
        inspections,
        finances,
        library,
        albums,
        notifications,
        auditLogs,
        staffMeetings,
        workshops,
        certificates,
        activeTab,
        activeSubView,
        searchQuery,
        isSearchOpen,
        isRoleSwitcherOpen,
        isUserAccountOpen,
        setIsUserAccountOpen,
        themeMode,
        setThemeMode,
        fontFamily,
        setFontFamily,
        fontSizeScale,
        setFontSizeScale,
        isAuthenticated,
        setIsAuthenticated,
        login,
        logout,
        requestPasswordResetOtp,
        resetPasswordWithOtp,
        checkStudentRegistration,
        registerStudentAccount,
        updateRegistrationFee,
        confirmFeePayment,
        deleteOrgNode,
        updateUserCredentials,
        deleteUserAccount,
        updateUserProfile,
        changeOwnPasswordWithCurrent,
        isServerMode: !DEMO,
        authLoading,
        syncStatus,
        syncError,
        dismissSyncError,
        syncNow,
        registrationUnits: DEMO ? orgNodes.filter((n) => n.type === 'unit' && n.active) : publicUnits,
        setCurrentUser,
        setActiveTab,
        setActiveSubView,
        setSelectedAcademicYearId,
        setSearchQuery,
        setIsSearchOpen,
        setIsRoleSwitcherOpen,
        logAudit,
        addStudent,
        registerStudentWithFather,
        updateStudent,
        enrollStudentInClasses,
        transferStudentUnit,
        addClass,
        updateClass,
        addCoach,
        updateCoach,
        addSession,
        updateSession,
        logSessionAttendance,
        addAssignment,
        updateAssignment,
        deleteAssignment,
        updateExam,
        deleteExam,
        submitAssignment,
        gradeAssignmentSubmission,
        addExam,
        submitExamResult,
        generateReportCard,
        approveReportCard,
        addOrgNode,
        updateOrgNode,
        addAcademicYear,
        setAcademicYearStatus,
        addInspectionVisit,
        updateCorrectiveAction,
        addFinancialRecord,
        addEvent,
        respondToConsent,
        uploadLibraryResource,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        sendBroadcastNotification,
        sentNotifications,
        getNotificationReceipts,
        allowedNotificationRoles,
        addStaffMeeting,
        updateMeetingAttendance,
        addTrainingWorkshop,
        updateWorkshopAttendance,
        issueStudentCertificate,
        updateConsentStatus,
        sendConsentReminder,
        addAlbum,
        addPhotoToAlbum,
        resetToDefaults,
        clearDemoData,
        behaviorRecords,
        coachAttendance,
        surveyResponses,
        studentFees,
        coachActivities,
        saveMyPrefs,
        saveCoachActivity,
        deleteCoachActivity,
        reviewCoachActivity,
        messages,
        storageWarning,
        dismissStorageWarning,
        updateStudentHealth,
        addBehaviorRecord,
        deleteBehaviorRecord,
        setCoachException,
        cancelSessionByCoach,
        restoreSession,
        submitSurvey,
        addStudentFee,
        updateStudentFee,
        addFeePayment,
        deleteStudentFee,
        sendDirectMessage,
        markMessageRead,
        createUserAccount,
        changeOwnPassword,
        updateFinancialRecord,
        deleteFinancialRecord,
        uiTexts,
        setUiText,
        resetUiTexts,
        isTextEditMode,
        setIsTextEditMode,
        optionLists,
        setOptionList,
        resetOptionList,
        docTemplate,
        updateDocTemplate,
        resetDocTemplate,
        adminSaveRecord,
        adminDeleteRecord,
        exportDataJson,
        importDataJson,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
};

export const useAppStore = () => {
  const context = useContext(AppStoreContext);
  if (!context) {
    throw new Error('useAppStore must be used within an AppStoreProvider');
  }
  return context;
};
