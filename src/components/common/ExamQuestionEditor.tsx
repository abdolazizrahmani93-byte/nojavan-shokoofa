/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ExamQuestion } from '../../types';
import { Plus, Trash2, X } from 'lucide-react';

interface Props {
  questions: ExamQuestion[];
  onChange: (q: ExamQuestion[]) => void;
}

const newId = () => `q_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

/** سازنده‌ی سؤال‌های آزمون: تستی (چندگزینه‌ای با پاسخ صحیح) و تشریحی */
export const ExamQuestionEditor: React.FC<Props> = ({ questions, onChange }) => {
  const update = (id: string, patch: Partial<ExamQuestion>) =>
    onChange(questions.map((q) => (q.id === id ? { ...q, ...patch } : q)));

  const total = questions.reduce((s, q) => s + (Number(q.points) || 0), 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-slate-800">
          سؤال‌ها ({questions.length.toLocaleString('fa-IR')}) — جمع بارم: {total.toLocaleString('fa-IR')}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              onChange([
                ...questions,
                { id: newId(), type: 'multiple_choice', text: '', options: ['', '', '', ''], correctAnswer: 0, points: 1 },
              ])
            }
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-teal-50 text-teal-800 text-[11px] font-bold hover:bg-teal-100"
          >
            <Plus className="w-3.5 h-3.5" />
            سؤال تستی
          </button>
          <button
            type="button"
            onClick={() => onChange([...questions, { id: newId(), type: 'descriptive', text: '', points: 2 }])}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 text-[11px] font-bold hover:bg-amber-100"
          >
            <Plus className="w-3.5 h-3.5" />
            سؤال تشریحی
          </button>
        </div>
      </div>

      {questions.length === 0 && (
        <p className="text-[11px] text-slate-400 text-center py-4 border border-dashed border-slate-300 rounded-xl">
          هنوز سؤالی اضافه نشده است. با دکمه‌های بالا سؤال تستی یا تشریحی اضافه کنید.
        </p>
      )}

      {questions.map((q, idx) => (
        <div key={q.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800">
              سؤال {(idx + 1).toLocaleString('fa-IR')}{' '}
              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${q.type === 'multiple_choice' ? 'bg-teal-100 text-teal-800' : 'bg-amber-100 text-amber-800'}`}>
                {q.type === 'multiple_choice' ? 'تستی' : 'تشریحی'}
              </span>
            </span>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1 text-[11px] text-slate-600">
                بارم
                <input
                  type="number"
                  min={0}
                  step={0.25}
                  value={q.points}
                  onChange={(e) => update(q.id, { points: Number(e.target.value) })}
                  className="w-16 text-xs p-1.5 rounded-lg border border-slate-300 font-mono text-center"
                />
              </label>
              <button
                type="button"
                onClick={() => onChange(questions.filter((x) => x.id !== q.id))}
                className="p-1.5 text-slate-400 hover:text-rose-700"
                aria-label="حذف سؤال"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <textarea
            rows={2}
            value={q.text}
            onChange={(e) => update(q.id, { text: e.target.value })}
            placeholder="متن سؤال..."
            className="w-full text-xs p-2 rounded-lg border border-slate-300 bg-white"
          />

          {q.type === 'multiple_choice' && (
            <div className="space-y-1.5">
              {(q.options || []).map((opt, oi) => (
                <div key={oi} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name={`correct_${q.id}`}
                    checked={q.correctAnswer === oi}
                    onChange={() => update(q.id, { correctAnswer: oi })}
                    title="گزینه‌ی صحیح"
                  />
                  <input
                    value={opt}
                    onChange={(e) => update(q.id, { options: (q.options || []).map((o, i) => (i === oi ? e.target.value : o)) })}
                    placeholder={`گزینه ${(oi + 1).toLocaleString('fa-IR')}`}
                    className="flex-1 text-xs p-2 rounded-lg border border-slate-300 bg-white"
                  />
                  {(q.options || []).length > 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        const opts = (q.options || []).filter((_, i) => i !== oi);
                        const ca = q.correctAnswer ?? 0;
                        update(q.id, { options: opts, correctAnswer: ca === oi ? 0 : ca > oi ? ca - 1 : ca });
                      }}
                      className="p-1 text-slate-400 hover:text-rose-700"
                      aria-label="حذف گزینه"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
              <div className="flex items-center justify-between">
                <p className="text-[10px] text-slate-500">دایره‌ی کنار گزینه، پاسخ صحیح را مشخص می‌کند.</p>
                {(q.options || []).length < 6 && (
                  <button
                    type="button"
                    onClick={() => update(q.id, { options: [...(q.options || []), ''] })}
                    className="text-[11px] font-semibold text-teal-800"
                  >
                    + گزینه
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};
