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

export const STICKER_THEMES: Record<
  StickerThemeId,
  {
    label: string;
    cardBg: string;
    cardBorder: string;
    tapeBg: string;
    textColor: string;
    subTextColor: string;
    isSpeechBubble?: boolean;
    hexBg: string;
    hexBorder: string;
    hexTape: string;
    hexText: string;
  }
> = {
  butter: {
    label: '버터 옐로우 메모',
    cardBg: 'bg-[#fff5b8]',
    cardBorder: 'border-[#ebd978]',
    tapeBg: 'bg-[#ebd26b]/80',
    textColor: 'text-[#332912]',
    subTextColor: 'text-[#6b5829]',
    hexBg: '#fff5b8',
    hexBorder: '#e5cf67',
    hexTape: '#e8cd5c',
    hexText: '#332912',
  },
  'sky-bubble': {
    label: '하늘빛 말풍선',
    cardBg: 'bg-[#dff1ff]',
    cardBorder: 'border-[#a7d4f7]',
    tapeBg: 'bg-[#94c8f2]/80',
    textColor: 'text-[#16324a]',
    subTextColor: 'text-[#396285]',
    isSpeechBubble: true,
    hexBg: '#dff1ff',
    hexBorder: '#9ecdf2',
    hexTape: '#89c2f0',
    hexText: '#16324a',
  },
  mint: {
    label: '민트 포스트잇',
    cardBg: 'bg-[#d5f4e2]',
    cardBorder: 'border-[#9adbb7]',
    tapeBg: 'bg-[#7ecfa3]/80',
    textColor: 'text-[#153826]',
    subTextColor: 'text-[#2f694b]',
    hexBg: '#d5f4e2',
    hexBorder: '#93d6b0',
    hexTape: '#79ca9d',
    hexText: '#153826',
  },
  peach: {
    label: '피치 코랄 메모',
    cardBg: 'bg-[#ffe1c6]',
    cardBorder: 'border-[#f5bd8c]',
    tapeBg: 'bg-[#eba56c]/80',
    textColor: 'text-[#3d220d]',
    subTextColor: 'text-[#784923]',
    hexBg: '#ffe1c6',
    hexBorder: '#f2b783',
    hexTape: '#e69d62',
    hexText: '#3d220d',
  },
  lavender: {
    label: '라벤더 포스트잇',
    cardBg: 'bg-[#e8dcf8]',
    cardBorder: 'border-[#c8aee8]',
    tapeBg: 'bg-[#b594de]/80',
    textColor: 'text-[#2b1a42]',
    subTextColor: 'text-[#5b3d82]',
    hexBg: '#e8dcf8',
    hexBorder: '#c4a8e6',
    hexTape: '#b08edb',
    hexText: '#2b1a42',
  },
  blossom: {
    label: '블라썸 핑크 메모',
    cardBg: 'bg-[#ffdce5]',
    cardBorder: 'border-[#f5adc0]',
    tapeBg: 'bg-[#eb91a9]/80',
    textColor: 'text-[#401622]',
    subTextColor: 'text-[#7a3347]',
    hexBg: '#ffdce5',
    hexBorder: '#f2a5b9',
    hexTape: '#e889a2',
    hexText: '#401622',
  },
};

export const STICKER_FONTS: Record<
  StickerFontId,
  { label: string; className: string; svgFontFamily: string; fontSizeClass: string }
> = {
  gaegu: {
    label: '개구쟁이 손글씨',
    className: 'font-gaegu font-bold',
    svgFontFamily: "'Gaegu', sans-serif",
    fontSizeClass: 'text-[1.12rem] leading-snug',
  },
  dodum: {
    label: '고운돋움체',
    className: 'font-dodum',
    svgFontFamily: "'Gowun Dodum', sans-serif",
    fontSizeClass: 'text-[0.96rem] leading-relaxed',
  },
  batang: {
    label: '고운바탕 감성체',
    className: 'font-batang font-bold',
    svgFontFamily: "'Gowun Batang', serif",
    fontSizeClass: 'text-[0.95rem] leading-relaxed',
  },
  melody: {
    label: '하이멜로디 손글씨',
    className: 'font-melody',
    svgFontFamily: "'Hi Melody', sans-serif",
    fontSizeClass: 'text-[1.15rem] leading-snug',
  },
  jua: {
    label: '주아 둥근체',
    className: 'font-jua',
    svgFontFamily: "'Jua', sans-serif",
    fontSizeClass: 'text-[0.98rem] leading-snug',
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
  const rotOptions = [-3.2, -2.1, -1.2, 0.8, 1.7, 2.8, -1.8, 2.2];
  const rotation = rotOptions[(hash >> 5) % rotOptions.length];
  return { theme, font, rotation };
}
