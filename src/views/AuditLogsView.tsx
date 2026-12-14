/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { PageIcon } from '../components/common/PageKit';
import { useAppStore } from '../store';
import { History, ShieldCheck, Search, Filter } from 'lucide-react';

export const AuditLogsView: React.FC = () => {
  const { auditLogs } = useAppStore();
  const [search, setSearch] = useState('');

  const filteredLogs = auditLogs.filter((log) => {
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        log.action.toLowerCase().includes(q) ||
        log.performedBy.toLowerCase().includes(q) ||
        log.entityType.toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 page-hero has-icon p-5">
<PageIcon />
        <div>
          <h1 className="text-lg font-bold text-slate-900">سوابق امنیتی و لاگ عملیات حساس (Audit Trail)</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            ثبت غیرقابل تغییر تمامی رویدادها، تغییرات نمره، ویرایش حضور و غیاب، اسناد مالی و تغییرات ساختار سازمانی.
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جست‌وجو در لاگ‌ها (کاربر، عنوان عملیات، جزئیات)..."
            className="w-full text-xs pr-9 pl-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-teal-700 text-right"
          />
        </div>
      </div>

      {/* Audit Logs Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
        <table className="w-full text-right text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold">
            <tr>
              <th className="py-3 px-4">عنوان اقدام / عملیات</th>
              <th className="py-3 px-3">کاربر عامل</th>
              <th className="py-3 px-3">موجودیت</th>
              <th className="py-3 px-3">جزئیات ثبت شده</th>
              <th className="py-3 px-4 text-left font-mono">زمان دقیق</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-400">
                  لاگی یافت نشد.
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-3 px-4 font-bold text-slate-900">{log.action}</td>
                  <td className="py-3 px-3 text-slate-700 font-medium">
                    {log.performedBy}
                    <span className="text-[10px] text-slate-400 block">({log.userRole})</span>
                  </td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[10px]">
                      {log.entityType}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-slate-600 text-[11px] leading-relaxed">{log.details}</td>
                  <td className="py-3 px-4 text-left font-mono tabular-nums text-slate-500 text-[11px]">
                    {log.timestamp}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
