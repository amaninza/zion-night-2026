import type { Department, StickerFontId, StickerThemeId } from './types';

export const DEPARTMENT_BADGE_STYLES: Record<
  Department,
  { bg: string; text: string; border: string; hexBg: string; hexText: string }
> = {
  자문회: {
    bg: 'bg-amber-100',
    text: 'text-amber-900',
    border: 'border-amber-300',
    hexBg: '#fef3c7',
    hexText: '#78350f',
  },
  장년회: {
    bg: 'bg-slate-200',
    text: 'text-slate-800',
    border: 'border-slate-300',
    hexBg: '#dce4ef',
    hexText: '#1e3a5f',
  },
  부녀회: {
    bg: 'bg-rose-100',
    text: 'text-rose-900',
    border: 'border-rose-300',
    hexBg: '#ffe4e6',
    hexText: '#881337',
  },
  청년회: {
    bg: 'bg-sky-100',
    text: 'text-sky-900',
    border: 'border-sky-300',
    hexBg: '#e0f2fe',
    hexText: '#0c4a6e',
  },
  학생회: {
    bg: 'bg-emerald-100',
    text: 'text-emerald-900',
    border: 'border-emerald-300',
    hexBg: '#d1fae5',
    hexText: '#065f46',
  },
  유년회: {
    bg: 'bg-yellow-100',
    text: 'text-yellow-900',
    border: 'border-yellow-300',
    hexBg: '#fef9c3',
    hexText: '#713f12',
  },
  신학부: {
    bg: 'bg-purple-100',
    text: 'text-purple-900',
    border: 'border-purple-300',
    hexBg: '#f3e8ff',
    hexText: '#581c87',
  },
  '중진 및 교역자': {
    bg: 'bg-orange-100',
    text: 'text-orange-900',
    border: 'border-orange-300',
    hexBg: '#ffedd5',
    hexText: '#7c2d12',
  },
};

/**
 * Concept B: Warm glowing lantern & starlight message card tones
 * Designed for high contrast (>= 11:1 body text, >= 6:1 signature) on warm cream/gold cards
 * floating against the midnight-navy "시온의 밤" starry sky.
 */
export const STICKER_THEMES: Record<
  StickerThemeId,
  {
    label: string;
    cardBg: string;
    cardBorder: string;
    innerBorder: string;
    ornament: string;
    textColor: string;
    subTextColor: string;
    hexBg: string;
    hexBorder: string;
    hexText: string;
    hexSubText: string;
    pastelHexBg: string;
    pastelHexBorder: string;
  }
> = {
  butter: {
    label: '샴페인 골드 등불',
    cardBg: 'bg-gradient-to-br from-[#fffdf5] via-[#fff7df] to-[#ffefc2]',
    cardBorder: 'border-[#f5c767]',
    innerBorder: 'border-[#ebd08d]/60',
    ornament: '✦',
    textColor: 'text-[#26190b]',
    subTextColor: 'text-[#5c3f1c]',
    hexBg: '#fff7df',
    hexBorder: '#f5c767',
    hexText: '#26190b',
    hexSubText: '#5c3f1c',
    pastelHexBg: '#fff5b8',
    pastelHexBorder: '#e5cf67',
  },
  'sky-bubble': {
    label: '은하수 달빛 크림',
    cardBg: 'bg-gradient-to-br from-[#ffffff] via-[#fffaf0] to-[#fdf1d6]',
    cardBorder: 'border-[#efd084]',
    innerBorder: 'border-[#e6cb8a]/50',
    ornament: '★',
    textColor: 'text-[#21180d]',
    subTextColor: 'text-[#574024]',
    hexBg: '#fffaf0',
    hexBorder: '#efd084',
    hexText: '#21180d',
    hexSubText: '#574024',
    pastelHexBg: '#dff1ff',
    pastelHexBorder: '#9ecdf2',
  },
  mint: {
    label: '따뜻한 호박빛 풍등',
    cardBg: 'bg-gradient-to-br from-[#fffaf0] via-[#ffefd0] to-[#ffe2ad]',
    cardBorder: 'border-[#f4b956]',
    innerBorder: 'border-[#e8b866]/60',
    ornament: '♥',
    textColor: 'text-[#2b1a08]',
    subTextColor: 'text-[#613d16]',
    hexBg: '#ffefd0',
    hexBorder: '#f4b956',
    hexText: '#2b1a08',
    hexSubText: '#613d16',
    pastelHexBg: '#d5f4e2',
    pastelHexBorder: '#93d6b0',
  },
  peach: {
    label: '노을빛 피치 등불',
    cardBg: 'bg-gradient-to-br from-[#fffaf5] via-[#fff0dc] to-[#ffe4c4]',
    cardBorder: 'border-[#f2bc79]',
    innerBorder: 'border-[#e6be8a]/55',
    ornament: '✦',
    textColor: 'text-[#2e1a0b]',
    subTextColor: 'text-[#663e20]',
    hexBg: '#fff0dc',
    hexBorder: '#f2bc79',
    hexText: '#2e1a0b',
    hexSubText: '#663e20',
    pastelHexBg: '#ffe1c6',
    pastelHexBorder: '#f2b783',
  },
  lavender: {
    label: '별빛 바닐라 카드',
    cardBg: 'bg-gradient-to-br from-[#fffefb] via-[#fbf4e4] to-[#f5e8cb]',
    cardBorder: 'border-[#e8c674]',
    innerBorder: 'border-[#dec585]/55',
    ornament: '★',
    textColor: 'text-[#241a0e]',
    subTextColor: 'text-[#594226]',
    hexBg: '#fbf4e4',
    hexBorder: '#e8c674',
    hexText: '#241a0e',
    hexSubText: '#594226',
    pastelHexBg: '#e8dcf8',
    pastelHexBorder: '#c4a8e6',
  },
  blossom: {
    label: '로즈골드 온기 카드',
    cardBg: 'bg-gradient-to-br from-[#fffbfa] via-[#fff2e8] to-[#ffe6d6]',
    cardBorder: 'border-[#f0be90]',
    innerBorder: 'border-[#e6bfa0]/55',
    ornament: '♥',
    textColor: 'text-[#301910]',
    subTextColor: 'text-[#6b3d2b]',
    hexBg: '#fff2e8',
    hexBorder: '#f0be90',
    hexText: '#301910',
    hexSubText: '#6b3d2b',
    pastelHexBg: '#ffdce5',
    pastelHexBorder: '#f2a5b9',
  },
};

export const STICKER_FONTS: Record<
  StickerFontId,
  {
    label: string;
    className: string;
    svgFontFamily: string;
    fontSizeClass: string;
    authorSizeClass: string;
  }
> = {
  gaegu: {
    label: '개구쟁이 손글씨',
    className: 'font-gaegu font-bold',
    svgFontFamily: "'Gaegu', sans-serif",
    fontSizeClass: 'text-[1.15rem] leading-snug',
    authorSizeClass: 'text-[0.92rem]',
  },
  dodum: {
    label: '고운돋움체',
    className: 'font-dodum',
    svgFontFamily: "'Gowun Dodum', sans-serif",
    fontSizeClass: 'text-[0.96rem] leading-relaxed font-semibold',
    authorSizeClass: 'text-[0.78rem]',
  },
  batang: {
    label: '고운바탕 감성체',
    className: 'font-batang font-bold',
    svgFontFamily: "'Gowun Batang', serif",
    fontSizeClass: 'text-[0.96rem] leading-relaxed',
    authorSizeClass: 'text-[0.78rem]',
  },
  melody: {
    label: '하이멜로디 손글씨',
    className: 'font-melody',
    svgFontFamily: "'Hi Melody', sans-serif",
    fontSizeClass: 'text-[1.18rem] leading-snug',
    authorSizeClass: 'text-[0.94rem]',
  },
  jua: {
    label: '주아 부드러운체',
    className: 'font-jua',
    svgFontFamily: "'Jua', sans-serif",
    fontSizeClass: 'text-[0.98rem] leading-snug',
    authorSizeClass: 'text-[0.78rem]',
  },
};

export const STICKER_THEME_IDS = Object.keys(STICKER_THEMES) as StickerThemeId[];
export const STICKER_FONT_IDS = Object.keys(STICKER_FONTS) as StickerFontId[];

export function pickStyleFromSeed(seed: string): {
  theme: StickerThemeId;
  font: StickerFontId;
  rotation: number;
} {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const theme = STICKER_THEME_IDS[hash % STICKER_THEME_IDS.length];
  const font = STICKER_FONT_IDS[(hash >> 3) % STICKER_FONT_IDS.length];
  const rotOptions = [-3.0, -2.0, -1.1, 0.9, 1.8, 2.7, -1.6, 2.1];
  const rotation = rotOptions[(hash >> 5) % rotOptions.length];
  return { theme, font, rotation };
}
