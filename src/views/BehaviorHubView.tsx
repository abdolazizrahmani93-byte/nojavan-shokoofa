/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useAppStore } from '../store';
import { BehaviorView } from './BehaviorView';
import { EarlyWarningView } from './EarlyWarningView';
import { ShieldAlert, ClipboardList } from 'lucide-react';

type HubTab = 'warnings' | 'records';

/** رفتار، انضباط و هشدار زودهنگام در یک صفحه: بعد از دیدن هشدار، همان‌جا مورد ثبت و اطلاع‌رسانی می‌شود. */
export const BehaviorHubView: React.FC<{ initialTab?: HubTab }> = ({ initialTab = 'records' }) => {
  const { currentUser } = useAppStore();
  const canWarn = ['coach', 'unit_manager'].includes(currentUser.role);
  const [tab, setTab] = useState<HubTab>(canWarn ? initialTab : 'records');
  const [prefill, setPrefill] = useState<{ studentId: string; description: string } | null>(null);

  const tabs: { id: HubTab; label: string; icon: React.ElementType }[] = [
    ...(canWarn ? [{ id: 'warnings' as const, label: 'هشدارها', icon: ShieldAlert }] : []),
    { id: 'records', label: 'سوابق رفتار و انضباط', icon: ClipboardList },
  ];

  return (
    <div className="space-y-5">
      {tabs.length > 1 && (
        <div className="flex gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold ${
                  tab === t.id ? 'bg-teal-800 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      )}

      {tab === 'warnings' && canWarn ? (
        <EarlyWarningView
          onRecord={(studentId, reasons) => {
            setPrefill({ studentId, description: `هشدار زودهنگام: ${reasons}` });
            setTab('records');
          }}
        />
      ) : (
        <BehaviorView prefill={prefill} onPrefillHandled={() => setPrefill(null)} />
      )}
    </div>
  );
};
