/**
 * یک دکمه «خروجی» به‌جای دو دکمه جدا. با کلیک می‌پرسد: اکسل یا PDF؟
 */
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, ChevronDown, FileSpreadsheet, FileText } from 'lucide-react';
import { useAppStore } from '../../store';
import { canExportReports } from '../../utils/exportAccess';

interface Props {
  onExcel?: () => void;
  onPdf?: () => void;
  disabled?: boolean;
  /** متن دکمه (پیش‌فرض: خروجی) */
  label?: string;
  /** حالت کوچک برای داخل کارت‌ها */
  compact?: boolean;
  className?: string;
}

export const ExportMenu: React.FC<Props> = ({ onExcel, onPdf, disabled, label = 'خروجی', compact, className = '' }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  // منو روی همه لایه‌ها باز می‌شود (داخل کادرهای بریده‌شده گم نمی‌شود)
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean }>({ top: 0, left: 0, up: false });

  useLayoutEffect(() => {
    if (!open || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const menuW = 200;
    const menuH = 150;
    const up = r.bottom + menuH > window.innerHeight - 8 && r.top > menuH;
    const left = Math.min(Math.max(8, r.left), window.innerWidth - menuW - 8);
    setPos({ top: up ? r.top - 6 : r.bottom + 6, left, up });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const shut = () => setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    document.addEventListener('keydown', esc);
    window.addEventListener('resize', shut);
    window.addEventListener('scroll', shut, true);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
      document.removeEventListener('keydown', esc);
      window.removeEventListener('resize', shut);
      window.removeEventListener('scroll', shut, true);
    };
  }, [open]);

  const pick = (fn?: () => void) => {
    setOpen(false);
    fn?.();
  };

  const { currentUser } = useAppStore();
  if (!canExportReports(currentUser.role)) return null;
  return (
    <div ref={ref} className={`relative inline-block ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`tap inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white text-emerald-800 font-bold hover:bg-emerald-50 shadow-2xs disabled:opacity-40 ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
        }`}
      >
        <Download className="w-4 h-4" />
        {label}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open &&
        createPortal(
        <div
          ref={menuRef}
          role="menu"
          dir="rtl"
          style={{ position: 'fixed', top: pos.top, left: pos.left, transform: pos.up ? 'translateY(-100%)' : undefined }}
          className="z-[200] w-[200px] rounded-xl border border-emerald-100 bg-white shadow-xl p-1.5 text-right animate-[fadeIn_.12s_ease-out]"
        >
          <p className="px-2.5 pt-1 pb-1.5 text-[12px] text-slate-500">خروجی با چه قالبی؟</p>
          {onExcel && (
            <button
              role="menuitem"
              onClick={() => pick(onExcel)}
              className="tap w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-800 hover:bg-emerald-50"
            >
              <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <FileSpreadsheet className="w-4 h-4" />
              </span>
              اکسل (Excel)
            </button>
          )}
          {onPdf && (
            <button
              role="menuitem"
              onClick={() => pick(onPdf)}
              className="tap w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-800 hover:bg-rose-50"
            >
              <span className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </span>
              PDF / چاپ
            </button>
          )}
        </div>,
          document.body
        )}
    </div>
  );
};
