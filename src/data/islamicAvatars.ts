/**
 * آیکن‌های پروفایل: آدمک‌های ساده و بی‌چهره با پوشش اسلامی روی پس‌زمینه ستاره هشت‌پر.
 * به‌صورت SVG داخل برنامه ساخته می‌شوند (بدون عکس خارجی).
 */

export interface AvatarPreset {
  id: string;
  label: string;
  url: string;
}

interface Palette {
  bg1: string;
  bg2: string;
  tint: string; // رنگ پوشش (عمامه، چادر و ...)
}

const PALETTES: Record<string, Palette> = {
  teal: { bg1: '#1f9e69', bg2: '#0f7049', tint: '#0b4b33' },
  navy: { bg1: '#2a5aa8', bg2: '#0d2b5e', tint: '#081c3d' },
  gold: { bg1: '#e9b949', bg2: '#b9851d', tint: '#5c3d06' },
  plum: { bg1: '#8a5aa8', bg2: '#5b3577', tint: '#2e1840' },
  sea: { bg1: '#22a3b0', bg2: '#11707a', tint: '#0a4248' },
  rose: { bg1: '#c4607a', bg2: '#8f3650', tint: '#4a1526' },
  slate: { bg1: '#64748b', bg2: '#334155', tint: '#1e293b' },
  olive: { bg1: '#7c9a3c', bg2: '#4f6a1e', tint: '#2b3a0e' },
};

/** ستاره هشت‌پر (خاتم) کم‌رنگ پشت آدمک */
const star = (cx: number, cy: number, r: number, op = 0.14) => {
  const sq = (rot: number) =>
    `<rect x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" transform="rotate(${rot} ${cx} ${cy})" fill="none" stroke="#fff" stroke-width="2.2" opacity="${op}"/>`;
  return sq(0) + sq(45) + `<circle cx="${cx}" cy="${cy}" r="${r * 0.42}" fill="none" stroke="#fff" stroke-width="1.6" opacity="${op}"/>`;
};

const SKIN = '#fdf8f1';
const SHOULDERS = 'M18 124 C20 96 38 84 60 84 C82 84 100 96 102 124 Z';
const NECK = `<rect x="53" y="64" width="14" height="24" rx="6" fill="${SKIN}"/>`;
const NECK_Y = `<rect x="54" y="70" width="12" height="24" rx="6" fill="${SKIN}"/>`;

type Figure = (p: Palette) => string;

const FIGURES: Record<string, Figure> = {
  // مرد با عمامه و ریش
  turban: (p) => `
    <path d="${SHOULDERS}" fill="${SKIN}"/>${NECK}
    <path d="M44 56 Q45 78 60 82 Q75 78 76 56 Z" fill="${p.tint}" opacity=".85"/>
    <ellipse cx="60" cy="56" rx="15" ry="17" fill="${SKIN}"/>
    <path d="M46 62 Q47 78 60 81 Q73 78 74 62 Q67 70 60 70 Q53 70 46 62 Z" fill="${p.tint}" opacity=".8"/>
    <path d="M40 48 Q40 26 60 25 Q80 26 80 48 Q71 41 60 41 Q49 41 40 48 Z" fill="#ffffff"/>
    <path d="M42 41 Q60 31 78 41 M41 46 Q60 36 79 46" stroke="${p.bg2}" stroke-width="1.4" fill="none" opacity=".35"/>`,
  // مرد با عرقچین و ریش کوتاه
  kufi: (p) => `
    <path d="${SHOULDERS}" fill="${SKIN}"/>${NECK}
    <ellipse cx="60" cy="56" rx="15" ry="17" fill="${SKIN}"/>
    <path d="M46 62 Q47 76 60 79 Q73 76 74 62 Q67 68 60 68 Q53 68 46 62 Z" fill="${p.tint}" opacity=".75"/>
    <path d="M45 46 Q45 33 60 33 Q75 33 75 46 Z" fill="#ffffff"/>
    <path d="M45 46 H75" stroke="${p.bg2}" stroke-width="1.5" opacity=".4"/>`,
  // روحانی: عمامه و عبا
  cleric: (p) => `
    <path d="${SHOULDERS}" fill="${p.tint}" opacity=".9"/>
    <path d="M52 86 L60 124 L68 86 Z" fill="${SKIN}"/>${NECK}
    <ellipse cx="60" cy="56" rx="15" ry="17" fill="${SKIN}"/>
    <path d="M46 62 Q47 80 60 84 Q73 80 74 62 Q67 70 60 70 Q53 70 46 62 Z" fill="${p.tint}" opacity=".8"/>
    <path d="M39 49 Q38 24 60 23 Q82 24 81 49 Q71 41 60 41 Q49 41 39 49 Z" fill="#ffffff"/>
    <path d="M41 42 Q60 30 79 42 M40 47 Q60 35 80 47" stroke="${p.bg2}" stroke-width="1.4" fill="none" opacity=".35"/>`,
  // پسر نوجوان با عرقچین
  boy: (p) => `
    <path d="M24 124 C26 100 42 90 60 90 C78 90 94 100 96 124 Z" fill="${SKIN}"/>${NECK_Y}
    <ellipse cx="60" cy="62" rx="14" ry="16" fill="${SKIN}"/>
    <path d="M46 54 Q46 41 60 41 Q74 41 74 54 Z" fill="#ffffff"/>
    <path d="M46 54 H74" stroke="${p.bg2}" stroke-width="1.5" opacity=".4"/>`,
  // پسر ساده
  youth: (p) => `
    <path d="M24 124 C26 100 42 90 60 90 C78 90 94 100 96 124 Z" fill="${SKIN}"/>${NECK_Y}
    <ellipse cx="60" cy="62" rx="14" ry="16" fill="${SKIN}"/>
    <path d="M46 58 Q45 42 60 42 Q75 42 74 58 Q70 50 60 50 Q50 50 46 58 Z" fill="${p.tint}" opacity=".85"/>`,
  // زن با چادر
  chador: (p) => `
    <path d="M60 24 C38 24 31 48 29 70 C26 94 19 110 14 124 H106 C101 110 94 94 91 70 C89 48 82 24 60 24 Z" fill="${p.tint}" opacity=".92"/>
    <ellipse cx="60" cy="58" rx="12.5" ry="15" fill="${SKIN}"/>
    <path d="M47 50 Q60 38 73 50" stroke="#ffffff" stroke-width="1.4" fill="none" opacity=".25"/>`,
  // زن با روسری
  scarf: (p) => `
    <path d="${SHOULDERS}" fill="${SKIN}"/>${NECK}
    <path d="M60 30 C43 30 38 44 38 58 C38 72 42 82 34 98 L86 98 C78 82 82 72 82 58 C82 44 77 30 60 30 Z" fill="${p.tint}" opacity=".9"/>
    <path d="M34 98 L86 98 C84 104 74 108 60 108 C46 108 36 104 34 98 Z" fill="${p.tint}" opacity=".9"/>
    <ellipse cx="60" cy="60" rx="12.5" ry="15" fill="${SKIN}"/>`,
  // دختر با مقنعه
  maghnae: (p) => `
    <path d="M60 36 C45 36 41 50 41 62 C41 76 44 86 34 102 C42 112 50 116 60 116 C70 116 78 112 86 102 C76 86 79 76 79 62 C79 50 75 36 60 36 Z" fill="${p.tint}" opacity=".92"/>
    <path d="M22 124 C26 108 40 102 60 102 C80 102 94 108 98 124 Z" fill="${p.tint}" opacity=".6"/>
    <path d="M40 104 C46 112 52 116 60 116 C68 116 74 112 80 104 L84 124 H36 Z" fill="${p.tint}" opacity=".92"/>
    <ellipse cx="60" cy="64" rx="12" ry="14.5" fill="${SKIN}"/>`,
};

const build = (fig: string, pal: string): string => {
  const p = PALETTES[pal];
  const id = `g${fig}${pal}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.bg1}"/><stop offset="1" stop-color="${p.bg2}"/></linearGradient>
<clipPath id="c${id}"><circle cx="60" cy="60" r="60"/></clipPath></defs>
<g clip-path="url(#c${id})">
<rect width="120" height="120" fill="url(#${id})"/>
${star(60, 52, 34)}${star(60, 52, 20, 0.1)}
<g transform="translate(60 128) scale(1.17) translate(-60 -124)">${FIGURES[fig](p)}</g>
</g></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace(/\s+/g, ' '));
};

const LIST: [string, string, string][] = [
  ['turban', 'teal', 'آقا با عمامه'],
  ['cleric', 'navy', 'روحانی'],
  ['kufi', 'olive', 'آقا با عرقچین'],
  ['boy', 'sea', 'پسر نوجوان با عرقچین'],
  ['youth', 'slate', 'پسر نوجوان'],
  ['chador', 'navy', 'خانم با چادر'],
  ['scarf', 'plum', 'خانم با روسری'],
  ['maghnae', 'rose', 'دختر نوجوان با مقنعه'],
  ['kufi', 'gold', 'آقا با عرقچین (طلایی)'],
  ['turban', 'navy', 'آقا با عمامه (سرمه‌ای)'],
  ['chador', 'teal', 'خانم با چادر (سبز)'],
  ['maghnae', 'sea', 'دختر نوجوان با مقنعه (فیروزه‌ای)'],
];

export const AVATAR_PRESETS: AvatarPreset[] = LIST.map(([fig, pal, label]) => ({ id: `${fig}-${pal}`, label, url: build(fig, pal) }));

/** آیکن پیش‌فرض بر اساس نقش و جنسیت */
export const defaultAvatarFor = (opts: { role?: string; gender?: 'male' | 'female' }): string => {
  const female = opts.gender === 'female';
  if (opts.role === 'student') return build(female ? 'maghnae' : 'boy', female ? 'rose' : 'sea');
  if (opts.role === 'parent') return build(female ? 'chador' : 'kufi', female ? 'navy' : 'olive');
  return build(female ? 'scarf' : 'turban', female ? 'plum' : 'teal');
};
