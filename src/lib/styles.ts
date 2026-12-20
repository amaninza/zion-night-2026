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
    isHandwritingLarge: boolean;
  }
> = {
  gaegu: {
    label: '개구쟁이 손글씨',
    className: 'font-gaegu font-bold',
    svgFontFamily: "'Gaegu', sans-serif",
    fontSizeClass: 'text-[1.12rem] leading-[1.38]',
    authorSizeClass: 'text-[0.88rem]',
    isHandwritingLarge: true,
  },
  dodum: {
    label: '고운돋움체',
    className: 'font-dodum',
    svgFontFamily: "'Gowun Dodum', sans-serif",
    fontSizeClass: 'text-[0.94rem] leading-[1.48] font-semibold',
    authorSizeClass: 'text-[0.76rem]',
    isHandwritingLarge: false,
  },
  batang: {
    label: '고운바탕 감성체',
    className: 'font-batang font-bold',
    svgFontFamily: "'Gowun Batang', serif",
    fontSizeClass: 'text-[0.94rem] leading-[1.48]',
    authorSizeClass: 'text-[0.76rem]',
    isHandwritingLarge: false,
  },
  melody: {
    label: '하이멜로디 손글씨',
    className: 'font-melody',
    svgFontFamily: "'Hi Melody', sans-serif",
    fontSizeClass: 'text-[1.16rem] leading-[1.36]',
    authorSizeClass: 'text-[0.9rem]',
    isHandwritingLarge: true,
  },
  jua: {
    label: '주아 부드러운체',
    className: 'font-jua',
    svgFontFamily: "'Jua', sans-serif",
    fontSizeClass: 'text-[0.96rem] leading-[1.42]',
    authorSizeClass: 'text-[0.76rem]',
    isHandwritingLarge: false,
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
  const rotOptions = [-2.6, -1.8, -1.0, 0.9, 1.7, 2.5, -1.4, 2.0];
  const rotation = rotOptions[(hash >> 5) % rotOptions.length];
  return { theme, font, rotation };
}

const SINGLE_CHAR_MODIFIERS = new Set([
  '한',
  '두',
  '세',
  '온',
  '전',
  '늘',
  '참',
  '더',
  '큰',
  '안',
  '다',
  '꼭',
  '올',
  '그',
  '이',
  '새',
]);

const SINGLE_CHAR_BOUND_NOUNS = new Set([
  '해',
  '수',
  '것',
  '듯',
  '줄',
  '분',
  '명',
  '번',
  '배',
  '중',
  '등',
  '뿐',
  '잔',
  '밤',
  '길',
  '날',
]);

function stripPunct(token: string): string {
  return token.replace(/[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~“”‘’…·✨🏮🎉❤️]/g, '');
}

/**
 * Prevents awkward Korean orphan characters/words (e.g. trailing '해', '수', '한 해였어요.')
 * from dropping alone onto a new line by binding 1-syllable modifiers/bound-nouns
 * and short final tails with non-breaking spaces (\u00A0).
 */
export function formatKoreanText(raw: string): string {
  const normalized = raw.trim().replace(/\s+/g, ' ');
  if (!normalized) return '';

  const rawTokens = normalized.split(' ');
  if (rawTokens.length <= 1) return normalized;

  // Pass 1: Bind 1-char modifiers (한, 전, 참, 늘, 더, 큰, 올...) to the following word
  const pass1: string[] = [];
  for (let i = 0; i < rawTokens.length; i++) {
    const cur = rawTokens[i];
    const core = stripPunct(cur);
    if (
      i < rawTokens.length - 1 &&
      SINGLE_CHAR_MODIFIERS.has(core) &&
      cur.length + 1 + rawTokens[i + 1].length <= 8
    ) {
      rawTokens[i + 1] = `${cur}\u00A0${rawTokens[i + 1]}`;
    } else {
      pass1.push(cur);
    }
  }

  // Pass 2: Bind 1-char bound nouns (해, 수, 것, 뿐, 배, 잔...) to the preceding word
  const pass2: string[] = [];
  for (let i = 0; i < pass1.length; i++) {
    const cur = pass1[i];
    const core = stripPunct(cur);
    if (
      pass2.length > 0 &&
      SINGLE_CHAR_BOUND_NOUNS.has(core) &&
      pass2[pass2.length - 1].length + 1 + cur.length <= 10
    ) {
      pass2[pass2.length - 1] = `${pass2[pass2.length - 1]}\u00A0${cur}`;
    } else {
      pass2.push(cur);
    }
  }

  // Pass 3: Prevent a short trailing word (<= 4 core chars) from becoming a lonely last-line orphan
  if (pass2.length >= 2) {
    const last = pass2[pass2.length - 1];
    const prev = pass2[pass2.length - 2];
    const lastCoreLen = stripPunct(last).length;
    if (lastCoreLen <= 4 && prev.length + 1 + last.length <= 10) {
      pass2.splice(pass2.length - 2, 2, `${prev}\u00A0${last}`);
    }
  }

  return pass2.join(' ');
}

export function formatAuthorSignature(department: string, name: string, suffix = ''): string {
  const compactDept = department.replace(/\s+/g, '\u00A0');
  return `-\u00A0${compactDept}\u00A0${name}${suffix ? `\u00A0${suffix}` : ''}`;
}

/**
 * Adaptive font-size + unitless line-height scaling by Korean message character length
 * so short 10-char messages look warm & prominent while 40-50 char messages fit cleanly in 2-3 balanced lines.
 */
export function getAdaptiveStickerSizeClass(
  font: StickerFontId,
  charLength: number,
  variant: 'canvas' | 'preview' | 'grid' | 'projectorGrid' | 'projectorSpotlight'
): string {
  const isHw = STICKER_FONTS[font]?.isHandwritingLarge ?? false;

  if (variant === 'projectorSpotlight') {
    if (charLength <= 18) {
      return isHw
        ? 'text-[clamp(2.1rem,1.4rem+2.5vw,4rem)] leading-[1.34]'
        : 'text-[clamp(1.85rem,1.25rem+2.2vw,3.4rem)] leading-[1.4]';
    }
    if (charLength <= 34) {
      return isHw
        ? 'text-[clamp(1.85rem,1.2rem+2.1vw,3.35rem)] leading-[1.36]'
        : 'text-[clamp(1.6rem,1.1rem+1.8vw,2.85rem)] leading-[1.42]';
    }
    return isHw
      ? 'text-[clamp(1.6rem,1.05rem+1.75vw,2.8rem)] leading-[1.38]'
      : 'text-[clamp(1.4rem,0.95rem+1.5vw,2.35rem)] leading-[1.44]';
  }

  if (variant === 'projectorGrid') {
    if (charLength <= 18) {
      return isHw ? 'text-[1.28rem] leading-[1.35]' : 'text-[1.08rem] leading-[1.44]';
    }
    if (charLength <= 34) {
      return isHw ? 'text-[1.14rem] leading-[1.36]' : 'text-[0.96rem] leading-[1.45]';
    }
    return isHw ? 'text-[1.02rem] leading-[1.36]' : 'text-[0.88rem] leading-[1.45]';
  }

  if (variant === 'grid') {
    if (charLength <= 20) {
      return isHw ? 'text-[1.4rem] leading-[1.38]' : 'text-[1.18rem] leading-[1.48]';
    }
    if (charLength <= 36) {
      return isHw ? 'text-[1.24rem] leading-[1.4]' : 'text-[1.04rem] leading-[1.5]';
    }
    return isHw ? 'text-[1.12rem] leading-[1.4]' : 'text-[0.95rem] leading-[1.5]';
  }

  // 'canvas' | 'preview'
  if (charLength <= 18) {
    return isHw ? 'text-[1.24rem] leading-[1.36]' : 'text-[1.05rem] leading-[1.44]';
  }
  if (charLength <= 34) {
    return isHw ? 'text-[1.12rem] leading-[1.38]' : 'text-[0.94rem] leading-[1.46]';
  }
  return isHw ? 'text-[1.0rem] leading-[1.38]' : 'text-[0.86rem] leading-[1.46]';
}

export function getAdaptiveMottoSizeClass(
  charLength: number,
  variant: 'projectorHero' | 'projectorSpotlight' | 'podium' | 'card'
): string {
  if (variant === 'projectorHero' || variant === 'projectorSpotlight') {
    if (charLength <= 11) {
      return 'text-[clamp(2.25rem,1.5rem+2.8vw,4.5rem)] leading-[1.34]';
    }
    if (charLength <= 20) {
      return 'text-[clamp(1.9rem,1.25rem+2.3vw,3.75rem)] leading-[1.36]';
    }
    return 'text-[clamp(1.6rem,1.05rem+1.85vw,3.05rem)] leading-[1.38]';
  }

  if (variant === 'podium') {
    if (charLength <= 12) return 'text-xl sm:text-2xl leading-[1.32]';
    if (charLength <= 22) return 'text-lg sm:text-xl leading-[1.35]';
    return 'text-base sm:text-lg leading-[1.38]';
  }

  // 'card'
  if (charLength <= 14) return 'text-xl sm:text-2xl leading-[1.34]';
  if (charLength <= 24) return 'text-lg sm:text-xl leading-[1.36]';
  return 'text-base sm:text-lg leading-[1.4]';
}
