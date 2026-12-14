import React from 'react';
import { useAppStore } from '../../store';
import { Menu } from 'lucide-react';
import { getBottomNav } from './navConfig';
import { useNavBadges } from './useNavBadges';
import { pressFeedback } from '../../utils/press';

/** نوار پایین گوشی: چهار بخش پرکاربرد هر نقش + «بیشتر» (باز کردن منوی کامل) */
export const BottomNav: React.FC<{ onMore: () => void }> = ({ onMore }) => {
  const { currentUser, activeTab, setActiveTab } = useAppStore();
  const badges = useNavBadges();
  const items = getBottomNav(currentUser.role);
  const inBar = items.some((i) => i.id === activeTab);

  return (
    <nav
      className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 safe-bottom"
      aria-label="بخش‌های اصلی"
    >
      <div className="grid grid-cols-5 px-1 pt-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const badge = badges[item.id] || 0;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              onPointerDown={pressFeedback}
              aria-current={active ? 'page' : undefined}
              className="tap flex flex-col items-center gap-0.5 py-1 rounded-xl"
            >
              <span
                className={`relative w-12 h-8 rounded-full flex items-center justify-center ${
                  active ? 'bg-teal-100 text-teal-800' : 'text-slate-500'
                }`}
              >
                <Icon className="w-[22px] h-[22px]" strokeWidth={active ? 2.4 : 2} />
                {badge > 0 && (
                  <span className="absolute -top-1 left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white">
                    {badge > 99 ? '۹۹+' : badge.toLocaleString('fa-IR')}
                  </span>
                )}
              </span>
              <span className={`text-xs ${active ? 'font-bold text-teal-900' : 'text-slate-500'}`}>{item.label}</span>
            </button>
          );
        })}
        <button onClick={onMore} onPointerDown={pressFeedback} className="tap flex flex-col items-center gap-0.5 py-1 rounded-xl">
          <span className={`w-12 h-8 rounded-full flex items-center justify-center ${!inBar ? 'bg-teal-100 text-teal-800' : 'text-slate-500'}`}>
            <Menu className="w-[22px] h-[22px]" strokeWidth={2} />
          </span>
          <span className={`text-xs ${!inBar ? 'font-bold text-teal-900' : 'text-slate-500'}`}>بیشتر</span>
        </button>
      </div>
    </nav>
  );
};
