/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { useAppStore } from '../../store';
import { PenLine, X, RotateCcw } from 'lucide-react';

/**
 * لایه ویرایش متن‌ها
 *
 * ۱) برای همه کاربران: متن‌هایی که مدیر فنی تغییر داده است را در سراسر برنامه جایگزین می‌کند.
 * ۲) فقط برای مدیر فنی: با «حالت ویرایش درجا» می‌توان روی هر متنی در هر کارتابل کلیک کرد و آن را ویرایش کرد.
 *
 * عناصری که data-no-override دارند (مثل خود پنل مدیریت متن‌ها) دست‌نخورده می‌مانند.
 */

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT']);

interface NodeRecord {
  orig: string;
  applied: string;
}

export const TextOverrideLayer: React.FC = () => {
  const { uiTexts, setUiText, currentUser, isTextEditMode, setIsTextEditMode } = useAppStore();
  const isAdmin = currentUser.role === 'system_admin';

  const mapRef = useRef<Record<string, string>>(uiTexts);
  mapRef.current = uiTexts;
  const records = useRef(new WeakMap<Text, NodeRecord>());

  const [editing, setEditing] = useState<{ orig: string; value: string; kind: 'text' | 'placeholder' } | null>(null);

  const isSkipped = (el: Element | null): boolean => {
    let cur: Element | null = el;
    while (cur) {
      if (SKIP_TAGS.has(cur.tagName)) return true;
      if (cur.hasAttribute && cur.hasAttribute('data-no-override')) return true;
      cur = cur.parentElement;
    }
    return false;
  };

  const processTextNode = (node: Text) => {
    if (isSkipped(node.parentElement)) return;
    const val = node.nodeValue ?? '';
    const rec = records.current.get(node);
    // اگر مقدار فعلی همان مقدار جایگزین‌شده توسط ماست، متن اصلی را از رکورد برمی‌داریم؛
    // در غیر این صورت React مقدار جدیدی نوشته و همان مقدار «اصلی» است.
    const orig = rec && rec.applied === val ? rec.orig : val;
    const trimmed = orig.trim();
    if (!trimmed) {
      records.current.delete(node);
      return;
    }
    const replacement = mapRef.current[trimmed];
    let next = orig;
    if (replacement !== undefined) {
      const lead = orig.match(/^\s*/)![0];
      const trail = orig.match(/\s*$/)![0];
      next = lead + replacement + trail;
    }
    if (node.nodeValue !== next) node.nodeValue = next;
    records.current.set(node, { orig, applied: next });
  };

  const processPlaceholder = (el: HTMLInputElement | HTMLTextAreaElement) => {
    if (isSkipped(el)) return;
    const current = el.getAttribute('placeholder');
    if (current === null) return;
    const stored = el.dataset.origPlaceholder;
    const applied = el.dataset.appliedPlaceholder;
    const orig = stored !== undefined && applied === current ? stored : current;
    const replacement = mapRef.current[orig.trim()];
    const next = replacement !== undefined ? replacement : orig;
    el.dataset.origPlaceholder = orig;
    el.dataset.appliedPlaceholder = next;
    if (current !== next) el.setAttribute('placeholder', next);
  };

  const processSubtree = (root: Node) => {
    if (root.nodeType === Node.TEXT_NODE) {
      processTextNode(root as Text);
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    let n = walker.nextNode();
    while (n) {
      nodes.push(n as Text);
      n = walker.nextNode();
    }
    nodes.forEach(processTextNode);
    const el = root as Element;
    if (el.matches('input[placeholder], textarea[placeholder]')) {
      processPlaceholder(el as HTMLInputElement);
    }
    el.querySelectorAll('input[placeholder], textarea[placeholder]').forEach((x) =>
      processPlaceholder(x as HTMLInputElement)
    );
  };

  // اعمال مجدد روی کل صفحه هر وقت فهرست متن‌ها تغییر کرد
  useEffect(() => {
    processSubtree(document.body);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uiTexts]);

  // رصد تغییرات DOM (ناوبری بین صفحات، بازشدن مودال‌ها و ...)
  useEffect(() => {
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'characterData') {
          processTextNode(m.target as Text);
        } else if (m.type === 'childList') {
          m.addedNodes.forEach((node) => processSubtree(node));
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // حالت ویرایش درجا
  useEffect(() => {
    if (!isAdmin && isTextEditMode) setIsTextEditMode(false);
  }, [isAdmin, isTextEditMode, setIsTextEditMode]);

  useEffect(() => {
    document.body.classList.toggle('text-edit-mode', isTextEditMode && isAdmin);
    return () => document.body.classList.remove('text-edit-mode');
  }, [isTextEditMode, isAdmin]);

  useEffect(() => {
    if (!isTextEditMode || !isAdmin) return;

    const findTextNode = (e: MouseEvent): Text | null => {
      const doc = document as any;
      let node: Node | null = null;
      if (doc.caretPositionFromPoint) {
        const pos = doc.caretPositionFromPoint(e.clientX, e.clientY);
        node = pos ? pos.offsetNode : null;
      } else if (doc.caretRangeFromPoint) {
        const range = doc.caretRangeFromPoint(e.clientX, e.clientY);
        node = range ? range.startContainer : null;
      }
      if (node && node.nodeType === Node.TEXT_NODE && (node.nodeValue ?? '').trim()) {
        return node as Text;
      }
      // جایگزین: اولین متن غیرخالی داخل عنصر کلیک‌شده
      const target = e.target as HTMLElement;
      for (const child of Array.from(target.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE && (child.nodeValue ?? '').trim()) {
          return child as Text;
        }
      }
      return null;
    };

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target || target.closest('[data-no-override]')) return;

      e.preventDefault();
      e.stopPropagation();

      // placeholder فیلدها
      if (
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') &&
        target.getAttribute('placeholder')
      ) {
        const el = target as HTMLInputElement;
        const orig = (el.dataset.origPlaceholder ?? el.getAttribute('placeholder') ?? '').trim();
        const cur = (el.getAttribute('placeholder') ?? '').trim();
        if (orig) setEditing({ orig, value: cur, kind: 'placeholder' });
        return;
      }

      const textNode = findTextNode(e);
      if (!textNode) return;
      const rec = records.current.get(textNode);
      const origRaw = rec && rec.applied === textNode.nodeValue ? rec.orig : textNode.nodeValue ?? '';
      const orig = origRaw.trim();
      if (!orig) return;
      setEditing({ orig, value: (textNode.nodeValue ?? '').trim(), kind: 'text' });
    };

    // جلوگیری از اجرای اکشن‌های دکمه‌ها و فرم‌ها هنگام ویرایش متن
    const block = (e: Event) => {
      const target = e.target as HTMLElement;
      if (!target || target.closest('[data-no-override]')) return;
      e.preventDefault();
      e.stopPropagation();
    };

    document.addEventListener('click', onClick, true);
    document.addEventListener('submit', block, true);
    document.addEventListener('mousedown', block, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('submit', block, true);
      document.removeEventListener('mousedown', block, true);
    };
  }, [isTextEditMode, isAdmin]);

  if (!isAdmin) return null;

  const hasOverride = editing ? uiTexts[editing.orig] !== undefined : false;

  return (
    <div data-no-override dir="rtl">
      {/* دکمه شناور حالت ویرایش درجا */}
      <button
        type="button"
        onClick={() => setIsTextEditMode(!isTextEditMode)}
        className={`no-print fixed bottom-20 md:bottom-4 left-4 z-[60] flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold shadow-lg border transition-colors ${
          isTextEditMode
            ? 'bg-amber-500 text-white border-amber-600 hover:bg-amber-600'
            : 'bg-purple-700 text-white border-purple-800 hover:bg-purple-800'
        }`}
      >
        {isTextEditMode ? <X className="w-4 h-4" /> : <PenLine className="w-4 h-4" />}
        {isTextEditMode ? 'خروج از حالت ویرایش متن' : 'ویرایش متن‌های صفحه'}
      </button>

      {isTextEditMode && !editing && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-xs font-semibold shadow">
          حالت ویرایش فعال است؛ روی هر متن کلیک کنید تا ویرایش شود.
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-right">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editing.kind === 'placeholder' ? 'ویرایش متن راهنمای فیلد' : 'ویرایش متن'}
              </h3>
              <button onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">متن اصلی</label>
                <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-2.5 leading-relaxed">
                  {editing.orig}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">متن جدید</label>
                <textarea
                  autoFocus
                  rows={3}
                  value={editing.value}
                  onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-teal-700"
                />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                تغییر در همه‌جایی که این متن دقیقاً تکرار شده است (و برای همه کاربران) اعمال می‌شود.
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <div>
                {hasOverride && (
                  <button
                    type="button"
                    onClick={() => {
                      setUiText(editing.orig, null);
                      setEditing(null);
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    بازگردانی متن اصلی
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  انصراف
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUiText(editing.orig, editing.value);
                    setEditing(null);
                  }}
                  className="px-4 py-2 bg-teal-800 text-white rounded-lg text-xs font-bold hover:bg-teal-700"
                >
                  ذخیره
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
