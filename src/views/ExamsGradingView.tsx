/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ExpandableCard } from '../components/common/DrillDown';
import { canExportReports } from '../utils/exportAccess';
import React, { useMemo, useState } from 'react';
import { PageIcon } from '../components/common/PageKit';
import { useAppStore } from '../store';
import { JalaliDateInput } from '../components/common/JalaliDateInput';
import { todayJalaliText } from '../utils/dates';
import { Assignment, Exam, ExamQuestion } from '../types';
import { ExamQuestionEditor } from '../components/common/ExamQuestionEditor';
import { useScopedStudents } from '../hooks/useScopedData';
import { printDocument } from '../utils/pdfReport';
import {
  FileCheck2,
  ClipboardList,
  Plus,
  Send,
  CheckCircle2,
  Clock,
  BookOpen,
  Award,
  HelpCircle,
  FileText,
  X,
  Edit3,
  Pencil,
  Trash2,
  Printer,
} from 'lucide-react';

export const ExamsGradingView: React.FC = () => {
  const {
    assignments,
    exams,
    classes,
    students,
    currentUser,
    addAssignment,
    submitAssignment,
    gradeAssignmentSubmission,
    addExam,
    submitExamResult,
    updateAssignment,
    deleteAssignment,
    updateExam,
    deleteExam,
  } = useAppStore();
  const scopedStudents = useScopedStudents();

  const [activeTabSub, setActiveTabSub] = useState<'assignments' | 'exams'>('assignments');
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [editingAsgId, setEditingAsgId] = useState<string | null>(null);
  const [examQuestions, setExamQuestions] = useState<ExamQuestion[]>([]);
  const [formError, setFormError] = useState('');
  const [isAddAssignmentOpen, setIsAddAssignmentOpen] = useState(false);
  const [isAddExamOpen, setIsAddExamOpen] = useState(false);

  // Homework submission modal for students
  const [activeAsgForSubmit, setActiveAsgForSubmit] = useState<Assignment | null>(null);
  const [studentSubmissionText, setStudentSubmissionText] = useState('');

  // Grading modal for coaches
  const [gradingModalData, setGradingModalData] = useState<{
    asgId: string;
    studentId: string;
    studentName: string;
    content: string;
    currentScore?: number;
    currentFeedback?: string;
  } | null>(null);
  const [gradeScore, setGradeScore] = useState<number>(20);
  const [gradeFeedback, setGradeFeedback] = useState<string>('');

  // Form for New Assignment
  const [newAsgTitle, setNewAsgTitle] = useState('');
  const [newAsgDesc, setNewAsgDesc] = useState('');
  const [newAsgDueDate, setNewAsgDueDate] = useState(todayJalaliText());

  // Form for New Exam
  const [newExamTitle, setNewExamTitle] = useState('');
  const [newExamDate, setNewExamDate] = useState(todayJalaliText());
  const [newExamDuration, setNewExamDuration] = useState(45);

  const isStudent = currentUser.role === 'student';
  const isParent = currentUser.role === 'parent';
  const isCoach = currentUser.role === 'coach';
  // تعریف، ویرایش و حذف تکلیف و آزمون فقط وظیفه‌ی مربی است
  const canCreate = isCoach;
  const canSeeQuestions = !isStudent && !isParent;
  const scopedIds = useMemo(() => new Set(scopedStudents.map((st) => st.id)), [scopedStudents]);

  // فقط کلاس‌های مربوط به خود کاربر (دانش‌آموز و ولی: کلاس‌های فرزند؛ مربی: کلاس‌های خودش؛ مدیر واحد: واحد خودش)
  const myClasses = useMemo(
    () =>
      classes.filter((c) => {
        switch (currentUser.role) {
          case 'coach':
            return c.coachIds.includes(currentUser.coachId || '');
          case 'unit_manager':
            return c.unitId === currentUser.unitId;
          case 'student':
          case 'parent':
            return scopedStudents.some((st) => st.enrolledClassIds.includes(c.id));
          default:
            return true;
        }
      }),
    [classes, currentUser, scopedStudents]
  );

  const selectedClass = myClasses.find((c) => c.id === selectedClassId) || myClasses[0];
  const classAssignments = assignments.filter((a) => a.classId === selectedClass?.id);
  const classExams = exams.filter((e) => e.classId === selectedClass?.id);

  const openNewAssignment = () => {
    setEditingAsgId(null);
    setNewAsgTitle('');
    setNewAsgDesc('');
    setNewAsgDueDate(todayJalaliText());
    setFormError('');
    setIsAddAssignmentOpen(true);
  };

  const openEditAssignment = (asg: Assignment) => {
    setEditingAsgId(asg.id);
    setNewAsgTitle(asg.title);
    setNewAsgDesc(asg.description);
    setNewAsgDueDate(asg.dueDate);
    setFormError('');
    setIsAddAssignmentOpen(true);
  };

  const handleCreateAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAsgTitle.trim() || !selectedClass || !canCreate) return;

    if (editingAsgId) {
      updateAssignment(editingAsgId, { title: newAsgTitle.trim(), description: newAsgDesc, dueDate: newAsgDueDate });
    } else {
      addAssignment({
        classId: selectedClass.id,
        classTitle: selectedClass.title,
        title: newAsgTitle.trim(),
        description: newAsgDesc,
        dueDate: newAsgDueDate,
        maxScore: 20,
      });
    }

    setIsAddAssignmentOpen(false);
    setEditingAsgId(null);
    setNewAsgTitle('');
    setNewAsgDesc('');
  };

  const openNewExam = () => {
    setEditingExamId(null);
    setNewExamTitle('');
    setNewExamDate(todayJalaliText());
    setNewExamDuration(45);
    setExamQuestions([]);
    setFormError('');
    setIsAddExamOpen(true);
  };

  const openEditExam = (ex: Exam) => {
    setEditingExamId(ex.id);
    setNewExamTitle(ex.title);
    setNewExamDate(ex.examDate);
    setNewExamDuration(ex.durationMinutes);
    setExamQuestions(ex.questions.map((q) => ({ ...q, options: q.options ? [...q.options] : undefined })));
    setFormError('');
    setIsAddExamOpen(true);
  };

  const handleCreateExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExamTitle.trim() || !selectedClass || !canCreate) return;
    setFormError('');

    if (examQuestions.length === 0) {
      setFormError('حداقل یک سؤال برای آزمون اضافه کنید.');
      return;
    }
    for (let i = 0; i < examQuestions.length; i++) {
      const q = examQuestions[i];
      if (!q.text.trim()) {
        setFormError(`متن سؤال ${(i + 1).toLocaleString('fa-IR')} را بنویسید.`);
        return;
      }
      if (!(Number(q.points) > 0)) {
        setFormError(`بارم سؤال ${(i + 1).toLocaleString('fa-IR')} باید بزرگ‌تر از صفر باشد.`);
        return;
      }
      if (q.type === 'multiple_choice' && (q.options || []).some((o) => !o.trim())) {
        setFormError(`همه‌ی گزینه‌های سؤال ${(i + 1).toLocaleString('fa-IR')} را پر کنید (یا گزینه‌ی خالی را حذف کنید).`);
        return;
      }
    }
    const totalScore = examQuestions.reduce((sum, q) => sum + Number(q.points), 0);

    if (editingExamId) {
      updateExam(editingExamId, {
        title: newExamTitle.trim(),
        examDate: newExamDate,
        durationMinutes: Number(newExamDuration),
        totalScore,
        questions: examQuestions,
      });
    } else {
      addExam({
        classId: selectedClass.id,
        classTitle: selectedClass.title,
        title: newExamTitle.trim(),
        examDate: newExamDate,
        durationMinutes: Number(newExamDuration),
        totalScore,
        questions: examQuestions,
      });
    }

    setIsAddExamOpen(false);
    setEditingExamId(null);
    setNewExamTitle('');
    setExamQuestions([]);
  };

  // برگه‌ی چاپی آزمون برای برگزاری در کلاس
  const printExamPaper = (ex: Exam) => {
    const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const letters = ['الف', 'ب', 'ج', 'د', 'ه', 'و'];
    const body = ex.questions
      .map((q, i) => {
        const opts =
          q.type === 'multiple_choice' && q.options
            ? `<ol class="opts">${q.options.map((o, oi) => `<li><b>${letters[oi]})</b> ${esc(o)}</li>`).join('')}</ol>`
            : '<div class="lines"></div>';
        return `<div class="q"><div class="qh"><b>${(i + 1).toLocaleString('fa-IR')}.</b> ${esc(q.text)} <span class="pt">(${Number(q.points).toLocaleString('fa-IR')} نمره)</span></div>${opts}</div>`;
      })
      .join('');
    printDocument({
      title: ex.title,
      subtitle: `کلاس: ${ex.classTitle}`,
      meta: [`تاریخ: ${ex.examDate}`, `مدت: ${ex.durationMinutes.toLocaleString('fa-IR')} دقیقه`, `بارم کل: ${ex.totalScore.toLocaleString('fa-IR')} نمره`],
      author: currentUser.fullName,
      bodyHtml: `<div class="stu">نام و نام خانوادگی: ............................................ &nbsp;&nbsp; نمره: ..........</div>${body}`,
      extraCss: `.stu{margin:6px 0 16px;font-size:12.5px;border:1.5px solid #bfe6d6;background:#eef9f4;border-radius:14px;padding:10px 16px;font-weight:700;color:#0d2b5e}.q{margin-bottom:12px;break-inside:avoid;border:1px solid #d9e2ef;border-radius:12px;padding:8px 14px;background:#fff}.qh{font-size:13px;line-height:2}.pt{color:#64748b;font-size:11px}.opts{list-style:none;margin:4px 0 0;padding:0 14px;display:grid;grid-template-columns:1fr 1fr;gap:2px 12px;font-size:12px}.lines{height:70px;border-bottom:1px dotted #94a3b8;margin-top:6px;background:repeating-linear-gradient(transparent,transparent 22px,#cbd5e1 23px)}`,
    });
  };

  const handleSendStudentSubmission = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAsgForSubmit || !studentSubmissionText.trim() || !currentUser.studentId) return;

    submitAssignment(activeAsgForSubmit.id, currentUser.studentId, studentSubmissionText);
    setActiveAsgForSubmit(null);
    setStudentSubmissionText('');
    alert('پاسخ تکلیف شما با موفقیت ثبت و ارسال شد.');
  };

  const handleSaveGrading = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingModalData) return;

    gradeAssignmentSubmission(
      gradingModalData.asgId,
      gradingModalData.studentId,
      Number(gradeScore),
      gradeFeedback
    );

    setGradingModalData(null);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <h1 className="text-lg font-bold text-slate-900">آموزش، تکالیف، آزمون‌ها و ارزشیابی</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            ثبت تکالیف مهارتی، دریافت پاسخ متربیان، تصحیح با بازخورد توصیفی و آزمون‌های میان‌ترم.
          </p>
        </div>

        {canCreate && (
          <div className="flex items-center gap-2">
            <button
              onClick={openNewAssignment}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-teal-800 text-white rounded-lg text-xs font-semibold hover:bg-teal-700 transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              تکلیف جدید
            </button>
            <button
              onClick={openNewExam}
              className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-medium hover:bg-slate-50 transition-colors"
            >
              <Plus className="w-4 h-4" />
              طراحی آزمون
            </button>
          </div>
        )}
      </div>

      {/* Class Selector & Sub-tabs */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        {/* Class Selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-600">کلاس:</span>
          <select
            value={selectedClass?.id || ''}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="text-xs py-2 px-3 rounded-lg border border-slate-200 bg-white text-slate-800 font-semibold focus:outline-none focus:border-teal-700"
          >
            {myClasses.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.title}{!isStudent && !isParent ? ` (${cls.unitName})` : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Segmented Control */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            onClick={() => setActiveTabSub('assignments')}
            className={`px-4 py-1.5 text-xs font-bold rounded-md transition-colors ${
              activeTabSub === 'assignments'
                ? 'bg-white text-teal-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            تکالیف و پروژه‌ها ({classAssignments.length})
          </button>
          <button
            onClick={() => setActiveTabSub('exams')}
            className={`px-4 py-1.5 text-xs font-bold rounded-md transition-colors ${
              activeTabSub === 'exams'
                ? 'bg-white text-teal-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            آزمون‌ها و ارزشیابی ({classExams.length})
          </button>
        </div>
      </div>

      {/* Sub-view: Assignments */}
      {activeTabSub === 'assignments' && (
        <div className="space-y-4">
          {classAssignments.length === 0 ? (
            <div className="bg-white p-12 rounded-xl border border-slate-200 text-center text-slate-400 text-xs">
              تکلیفی برای این کلاس تعریف نشده است.
            </div>
          ) : (
            classAssignments.map((asg) => {
              const mySubmission = isStudent
                ? asg.submissions.find((s) => s.studentId === currentUser.studentId)
                : null;

              return (
                <ExpandableCard
                  key={asg.id}
                  defaultOpen={isStudent && !mySubmission}
                  avatar={
                    <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-50 to-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                      <ClipboardList className="w-5 h-5" />
                    </span>
                  }
                  title={asg.title}
                  subtitle={`مهلت: ${asg.dueDate} · نمره کل ${asg.maxScore}${!isStudent && !isParent ? ` · ${asg.submissions.length} پاسخ` : ''}`}
                  actions={
                    canCreate ? (
                      <>
                        <button onClick={() => openEditAssignment(asg)} className="p-1.5 rounded-lg text-slate-500 hover:text-teal-800 hover:bg-teal-50" title="ویرایش">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`تکلیف «${asg.title}» با همه‌ی پاسخ‌های ثبت‌شده حذف شود؟`)) deleteAssignment(asg.id);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                          title="حذف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    ) : undefined
                  }
                >
                  {asg.description && <p className="leading-relaxed">{asg.description}</p>}

                  {/* If current user is student */}
                  {isStudent && (
                    <div className="pt-4 flex items-center justify-between">
                      {mySubmission ? (
                        <div className="flex items-center gap-2 text-xs text-emerald-800 font-semibold bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                          ارسال شده در تاریخ {mySubmission.submittedAt}
                          {mySubmission.score !== undefined && (
                            <span className="font-bold mr-2">· نمره: {mySubmission.score} از {asg.maxScore}</span>
                          )}
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setActiveAsgForSubmit(asg);
                            setStudentSubmissionText('');
                          }}
                          className="px-4 py-2 bg-teal-800 hover:bg-teal-700 text-white rounded-lg text-xs font-bold transition-colors shadow-xs"
                        >
                          ارسال پاسخ تکلیف
                        </button>
                      )}
                    </div>
                  )}

                  {/* If coach/manager, show submissions table */}
                  {!isStudent && (
                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <h3 className="text-xs font-bold text-slate-800 mb-2">
                        پاسخ‌های دریافتی ({asg.submissions.length} نفر):
                      </h3>
                      {asg.submissions.length === 0 ? (
                        <p className="text-xs text-slate-400">هنوز پاسخی ارسال نشده است.</p>
                      ) : (
                        <div className="divide-y divide-slate-100 border border-slate-100 rounded-lg overflow-hidden text-xs">
                          {asg.submissions.map((sub, idx) => (
                            <div key={idx} className="p-3 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div>
                                <span className="font-bold text-slate-900">{sub.studentName}</span>
                                <span className="text-slate-400 mr-2 text-[11px] font-mono">({sub.submittedAt})</span>
                                <p className="text-slate-600 mt-1">{sub.content}</p>
                                {sub.feedback && (
                                  <p className="text-teal-800 mt-1 font-medium bg-teal-50/70 p-1.5 rounded-md">
                                    بازخورد مربی: {sub.feedback}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {sub.score !== undefined ? (
                                  <span className="font-bold font-mono text-sm text-teal-900 tabular-nums bg-white px-2.5 py-1 rounded-md border border-slate-200">
                                    نمره: {sub.score} / {asg.maxScore}
                                  </span>
                                ) : (
                                  <span className="text-amber-600 font-medium">تصحیح نشده</span>
                                )}

                                <button
                                  onClick={() => {
                                    setGradingModalData({
                                      asgId: asg.id,
                                      studentId: sub.studentId,
                                      studentName: sub.studentName,
                                      content: sub.content,
                                      currentScore: sub.score,
                                      currentFeedback: sub.feedback,
                                    });
                                    setGradeScore(sub.score || 20);
                                    setGradeFeedback(sub.feedback || '');
                                  }}
                                  className="p-1.5 text-teal-800 hover:bg-slate-200 rounded-md"
                                  title="ثبت / ویرایش نمره"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </ExpandableCard>
              );
            })
          )}
        </div>
      )}

      {/* Sub-view: Exams */}
      {activeTabSub === 'exams' && (
        <div className="space-y-4">
          {classExams.length === 0 ? (
            <div className="bg-white p-12 rounded-xl border border-slate-200 text-center text-slate-400 text-xs">
              آزمونی برای این کلاس طراحی نشده است.
            </div>
          ) : (
            classExams.map((ex) => (
              <ExpandableCard
                key={ex.id}
                avatar={
                  <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-50 to-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <FileCheck2 className="w-5 h-5" />
                  </span>
                }
                title={ex.title}
                subtitle={`${ex.examDate} · ${ex.durationMinutes} دقیقه · بارم ${ex.totalScore}`}
                actions={
                  canCreate ? (
                    <>
                      {(canExportReports(currentUser.role) || currentUser.role === 'coach') && (
                        <button onClick={() => printExamPaper(ex)} className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100" title="خروجی PDF برگه آزمون">
                          <Printer className="w-4 h-4" />
                        </button>
                      )}
                      <button onClick={() => openEditExam(ex)} className="p-1.5 rounded-lg text-slate-500 hover:text-teal-800 hover:bg-teal-50" title="ویرایش">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`آزمون «${ex.title}» با نمره‌های ثبت‌شده حذف شود؟`)) deleteExam(ex.id);
                        }}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                        title="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  ) : undefined
                }
              >
                {/* سؤال‌ها فقط برای مربی و مدیر؛ دانش‌آموز و ولی سؤال‌ها را نمی‌بینند */}
                {canSeeQuestions && (
                <div className="py-3 space-y-2 border-b border-slate-100">
                  <h3 className="text-xs font-bold text-slate-700">سؤالات آزمون:</h3>
                  {ex.questions.map((q, idx) => (
                    <div key={q.id} className="p-2.5 rounded-lg bg-slate-50 text-xs text-slate-800">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold">سؤال {idx + 1}: ({q.points} نمره)</span>
                        <span className="text-[10px] text-slate-500">
                          {q.type === 'multiple_choice' ? 'چهارگزینه‌ای' : 'تشریحی'}
                        </span>
                      </div>
                      <p>{q.text}</p>
                      {q.options && (
                        <div className="grid grid-cols-2 gap-2 mt-2 pr-3">
                          {q.options.map((opt, oIdx) => (
                            <span key={oIdx} className="text-slate-600 text-[11px]">
                              {oIdx + 1}) {opt}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                )}

                {/* Exam Results List */}
                <div className="pt-3">
                  <h3 className="text-xs font-bold text-slate-800 mb-2">کارنامه نتایج دانش‌آموزان:</h3>
                  {(isStudent || isParent ? ex.results.filter((r) => scopedIds.has(r.studentId)) : ex.results).length === 0 ? (
                    <p className="text-xs text-slate-400">نتیجه‌ای ثبت نشده است.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {(isStudent || isParent ? ex.results.filter((r) => scopedIds.has(r.studentId)) : ex.results).map((res, rIdx) => (
                        <div key={rIdx} className="p-2.5 rounded-lg border border-slate-100 bg-slate-50 flex items-center justify-between">
                          <div>
                            <span className="font-bold text-slate-900">{res.studentName}</span>
                            <span className="text-[11px] text-teal-800 mr-2 font-medium">({res.descriptiveGrade || 'خیلی خوب'})</span>
                          </div>
                          <span className="font-mono font-bold text-teal-900 tabular-nums">
                            {res.score} از {ex.totalScore}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </ExpandableCard>
            ))
          )}
        </div>
      )}

      {/* Student Assignment Submit Modal */}
      {activeAsgForSubmit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">ارسال پاسخ تکلیف: {activeAsgForSubmit.title}</h3>
              <button onClick={() => setActiveAsgForSubmit(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendStudentSubmission} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  متن پاسخ یا لینک مستندات پروژه
                </label>
                <textarea
                  rows={4}
                  required
                  value={studentSubmissionText}
                  onChange={(e) => setStudentSubmissionText(e.target.value)}
                  placeholder="شرح پروژه، لینک شبیه‌ساز یا توضیحات مربوط به تکلیف..."
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-teal-700"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveAsgForSubmit(null)}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700"
                >
                  ثبت نهایی و ارسال برای مربی
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Coach Grading Modal */}
      {gradingModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                ارزشیابی پاسخ: {gradingModalData.studentName}
              </h3>
              <button onClick={() => setGradingModalData(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGrading} className="p-6 space-y-4">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-700 leading-relaxed">
                <span className="font-bold text-slate-900 block mb-1">پاسخ دانش‌آموز:</span>
                {gradingModalData.content}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">نمره از ۲۰</label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={20}
                  required
                  value={gradeScore}
                  onChange={(e) => setGradeScore(Number(e.target.value))}
                  className="w-full text-xs p-2 rounded-lg border border-slate-300 font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">بازخورد توصیفی مربی</label>
                <textarea
                  rows={3}
                  value={gradeFeedback}
                  onChange={(e) => setGradeFeedback(e.target.value)}
                  placeholder="نکات قوت، راهنمایی برای تکمیل یا توصیه تربیتی..."
                  className="w-full text-xs p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setGradingModalData(null)}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700"
                >
                  ثبت نمره و بازخورد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Assignment Modal */}
      {isAddAssignmentOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{editingAsgId ? 'ویرایش تکلیف' : `تعریف تکلیف جدید برای ${selectedClass?.title}`}</h3>
              <button onClick={() => setIsAddAssignmentOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">عنوان تکلیف *</label>
                <input
                  type="text"
                  required
                  value={newAsgTitle}
                  onChange={(e) => setNewAsgTitle(e.target.value)}
                  placeholder="مثال: شبیه‌سازی مدار کنترل سرعت موتور"
                  className="w-full text-xs p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">مهلت تحویل</label>
                <JalaliDateInput value={newAsgDueDate} onChange={setNewAsgDueDate} />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">شرح دقیق تکلیف و الزامات</label>
                <textarea
                  rows={3}
                  value={newAsgDesc}
                  onChange={(e) => setNewAsgDesc(e.target.value)}
                  placeholder="دستورالعمل، ابزارهای مورد نیاز و شیوه ارائه..."
                  className="w-full text-xs p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddAssignmentOpen(false)}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700"
                >
                  ایجاد تکلیف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Exam Modal */}
      {isAddExamOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{editingExamId ? 'ویرایش آزمون' : `طراحی آزمون جدید برای ${selectedClass?.title}`}</h3>
              <button onClick={() => setIsAddExamOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateExam} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">عنوان آزمون *</label>
                <input
                  type="text"
                  required
                  value={newExamTitle}
                  onChange={(e) => setNewExamTitle(e.target.value)}
                  placeholder="مثال: آزمون میان‌ترم دوم برنامه‌نویسی آردوینو"
                  className="w-full text-xs p-2 rounded-lg border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">تاریخ آزمون</label>
                  <JalaliDateInput value={newExamDate} onChange={setNewExamDate} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">مدت زمان (دقیقه)</label>
                  <input
                    type="number"
                    value={newExamDuration}
                    onChange={(e) => setNewExamDuration(Number(e.target.value))}
                    className="w-full text-xs p-2 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <ExamQuestionEditor questions={examQuestions} onChange={setExamQuestions} />

              {formError && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">{formError}</p>}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddExamOpen(false)}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700"
                >
                  {editingExamId ? 'ذخیره تغییرات' : 'ثبت آزمون'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
