import type React from 'react';

const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * بازخورد لمس: موج از همان نقطه‌ای که انگشت خورده + لرزش کوتاه (فقط گوشی‌های اندروید پشتیبانی می‌کنند).
 * روی عنصری با کلاس `tap` یا `tap-tile` استفاده شود: onPointerDown={pressFeedback}
 */
export const pressFeedback = (e: React.PointerEvent<HTMLElement>) => {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--px', `${e.clientX - r.left}px`);
  el.style.setProperty('--py', `${e.clientY - r.top}px`);
  el.classList.remove('is-pressed');
  void el.offsetWidth; // شروع دوباره انیمیشن
  el.classList.add('is-pressed');
  if (!reducedMotion()) {
    try {
      navigator.vibrate?.(8);
    } catch {
      /* پشتیبانی نمی‌شود */
    }
  }
};
