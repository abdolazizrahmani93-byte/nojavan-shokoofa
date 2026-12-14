/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo } from 'react';
import { useAppStore } from '../store';
import { Student } from '../types';

/**
 * دانش‌آموزانی که کاربر فعلی اجازه دیدنشان را دارد:
 * - مدیر واحد: دانش‌آموزان واحد خودش
 * - مربی: دانش‌آموزان کلاس‌های خودش
 * - ولی: فرزندان خودش
 * - دانش‌آموز: خودش
 * - بقیه (مسئول شاخه، معاونت، مدیر فنی): همه
 */
export const useScopedStudents = (): Student[] => {
  const { currentUser, students, classes } = useAppStore();
  return useMemo(() => {
    switch (currentUser.role) {
      case 'unit_manager':
        return students.filter((s) => s.unitId === currentUser.unitId);
      case 'coach': {
        const myClassIds = classes.filter((c) => c.coachIds.includes(currentUser.coachId || '')).map((c) => c.id);
        return students.filter((s) => s.enrolledClassIds.some((id) => myClassIds.includes(id)));
      }
      case 'parent':
        // رابطه‌ی مرجع و امن: فقط شناسه ولی ثبت‌شده روی پرونده‌ی دانش‌آموز
        return currentUser.parentId ? students.filter((s) => s.parentId === currentUser.parentId) : []; 
      case 'student':
        return students.filter((s) => s.id === currentUser.studentId);
      default:
        return students;
    }
  }, [currentUser, students, classes]);
};
