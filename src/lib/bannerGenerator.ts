import { CHEONGRANGI_DATA_URI, CHEONGSUNI_DATA_URI } from './mascotsDataUri';
import {
  DEPARTMENT_BADGE_STYLES,
  formatKoreanText,
  STICKER_FONTS,
  STICKER_THEMES,
} from './styles';
import { DEPARTMENTS, type BannerAspectId, type BannerStyleId, type ParticipantRecord } from './types';

export const BANNER_ASPECTS: Record<
  BannerAspectId,
  { label: string; width: number; height: number; desc: string }
> = {
  '500x120': {
    label: '500cm × 120cm (본당 대형 와이드)',
    width: 3000,
    height: 720,
    desc: '성전 본당 전면/측면 현수막 표준 비율 (약 4.16:1)',
  },
  '600x150': {
    label: '600cm × 150cm (특대형 파노라마)',
    width: 3200,
    height: 800,
    desc: '대성전 현수막 비율 (4:1)',
  },
  '400x180': {
    label: '400cm × 180cm (로비·복도 포토존형)',
    width: 2600,
    height: 1170,
    desc: '성도들이 가까이서 내 글 찾기 좋은 포토월 비율',
  },
  '16x9': {
    label: '16:9 와이드 (본당 LED/스크린 투사용)',
    width: 2560,
    height: 1440,
    desc: '송구영신예배 스크린 송출 및 이미지 공유용',
  },
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Estimates SVG rendered text width in `em` units for Korean + ASCII + punctuation
 * so pill containers always wrap comfortably around their text without ever overflowing.
 */
function estimateSvgTextEm(str: string): number {
  let em = 0;
  for (const ch of str) {
    const code = ch.charCodeAt(0);
    if (ch === ' ' || ch === '·' || ch === '.' || ch === ',' || ch === ':') {
      em += 0.38;
    } else if (code <= 0x007f) {
      em += 0.62;
    } else {
      em += 0.98;
    }
  }
  return em;
}

function wrapKoreanLines(text: string, maxCharsPerLine: number): string[] {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (!clean) return [''];
  if (clean.length <= maxCharsPerLine) return [clean];

  // Bind 1-char Korean modifiers/bound-nouns & short tails with \u00A0, then split on breakable spaces
  const bound = formatKoreanText(clean);
  const rawPhrases = bound.split(' ');
  const phrases: string[] = [];

  for (const ph of rawPhrases) {
    const plain = ph.replace(/\u00A0/g, ' ');
    if (plain.length <= maxCharsPerLine) {
      phrases.push(plain);
    } else {
      // If a bound phrase exceeds maxCharsPerLine, split on its internal spaces first
      for (const sub of plain.split(' ')) {
        if (sub.length <= maxCharsPerLine) {
          phrases.push(sub);
        } else {
          for (let i = 0; i < sub.length; i += maxCharsPerLine) {
            phrases.push(sub.slice(i, i + maxCharsPerLine));
          }
        }
      }
    }
  }

  const n = phrases.length;
  if (n <= 1) return phrases.slice(0, 4);

  // Determine balanced line partitioning via dynamic programming (up to 4 lines)
  const totalChars = clean.length;
  const minLines = Math.min(4, Math.max(2, Math.ceil(totalChars / maxCharsPerLine)));
  const softLimit = maxCharsPerLine + 1;

  for (let targetLines = minLines; targetLines <= 4; targetLines++) {
    const ideal = totalChars / targetLines;
    // dp[i][k] = min cost to wrap phrases[0..i-1] into k lines
    const dp: number[][] = Array.from({ length: n + 1 }, () =>
      Array(targetLines + 1).fill(Number.POSITIVE_INFINITY)
    );
    const prevIdx: number[][] = Array.from({ length: n + 1 }, () =>
      Array(targetLines + 1).fill(-1)
    );
    dp[0][0] = 0;

    for (let k = 1; k <= targetLines; k++) {
      for (let i = k; i <= n; i++) {
        let lineLen = 0;
        for (let j = i - 1; j >= k - 1; j--) {
          lineLen = j === i - 1 ? phrases[j].length : lineLen + 1 + phrases[j].length;
          if (lineLen > softLimit && j < i - 1) break;
          if (dp[j][k - 1] === Number.POSITIVE_INFINITY) continue;

          const orphanPenalty = k === targetLines && lineLen <= 3 ? 64 : 0;
          const overPenalty = lineLen > maxCharsPerLine ? (lineLen - maxCharsPerLine) * 30 : 0;
          const cost = dp[j][k - 1] + (lineLen - ideal) ** 2 + orphanPenalty + overPenalty;
          if (cost < dp[i][k]) {
            dp[i][k] = cost;
            prevIdx[i][k] = j;
          }
        }
      }
    }

    if (dp[n][targetLines] < Number.POSITIVE_INFINITY) {
      const result: string[] = [];
      let cur = n;
      for (let k = targetLines; k >= 1; k--) {
        const start = prevIdx[cur][k];
        result.unshift(phrases.slice(start, cur).join(' '));
        cur = start;
      }
      return result.slice(0, 4);
    }
  }

  // Fallback greedy wrap if text is unusually dense
  const fallback: string[] = [];
  let current = '';
  for (const w of phrases) {
    const next = current ? `${current} ${w}` : w;
    if (next.length <= softLimit) {
      current = next;
    } else {
      if (current) fallback.push(current);
      current = w;
    }
  }
  if (current) fallback.push(current);
  return fallback.slice(0, 4);
}

export function generateBannerSvg(params: {
  participants: ParticipantRecord[];
  style: BannerStyleId;
  aspect: BannerAspectId;
  centerTitle?: string;
  subTitle?: string;
}): string {
  const {
    participants,
    style,
    aspect,
    centerTitle = '거제교회 한 해를 돌아보며 한마디!',
    subTitle = '신 43년 시온의 밤 · 성도님들의 은혜와 감사의 고백',
  } = params;

  const dim = BANNER_ASPECTS[aspect];
  const W = dim.width;
  const H = dim.height;

  const visibleMessages = participants.filter(
    (p) =>
      p.message &&
      !p.message.hidden &&
      (p.message.editedText ?? p.message.text).trim().length > 0
  );

  const ordered = [...visibleMessages].sort((a, b) => {
    const fa = a.message?.featured ? 1 : 0;
    const fb = b.message?.featured ? 1 : 0;
    return fb - fa;
  });

  if (style === 'concept-c') {
    return renderConceptCGridSvg(ordered, W, H, centerTitle, subTitle);
  }
  if (style === 'concept-a') {
    return renderConceptACloudSvg(ordered, W, H, centerTitle, subTitle);
  }
  return renderConceptBNightSvg(ordered, W, H, centerTitle, subTitle);
}

/**
 * Primary Flagship Style: Concept B (시온의 밤 별빛 · 풍등 감성형 + 우측 하단 동일 문체 '- 소속회 성함')
 */
function renderConceptBNightSvg(
  items: ParticipantRecord[],
  W: number,
  H: number,
  centerTitle: string,
  subTitle: string
): string {
  const cx = W / 2;
  const cy = H / 2;
  const badgeR = Math.min(H * 0.39, W * 0.13);

  const leftItems = items.filter((_, i) => i % 2 === 0);
  const rightItems = items.filter((_, i) => i % 2 === 1);

  // Floating glowing sky lanterns (풍등) scattered across top/bottom/center edges
  const lanternCoords = [
    { x: cx - badgeR * 0.85, y: H * 0.14, s: 1.05, r: -8 },
    { x: cx + badgeR * 0.85, y: H * 0.15, s: 1.0, r: 7 },
    { x: cx - badgeR * 0.92, y: H * 0.84, s: 0.88, r: 6 },
    { x: cx + badgeR * 0.92, y: H * 0.85, s: 0.92, r: -6 },
    { x: W * 0.08, y: H * 0.13, s: 0.95, r: -9 },
    { x: W * 0.27, y: H * 0.09, s: 0.78, r: 6 },
    { x: W * 0.73, y: H * 0.1, s: 0.82, r: -5 },
    { x: W * 0.92, y: H * 0.14, s: 0.96, r: 8 },
    { x: W * 0.16, y: H * 0.9, s: 0.76, r: 5 },
    { x: W * 0.84, y: H * 0.9, s: 0.8, r: -7 },
  ];

  const lanternsSvg = lanternCoords
    .map(
      (ln) => `<g transform="translate(${ln.x.toFixed(1)}, ${ln.y.toFixed(
        1
      )}) scale(${ln.s}) rotate(${ln.r})">
        <circle cx="0" cy="6" r="34" fill="url(#warmBokeh)" />
        <path d="M-18,-22 C-18,-33 18,-33 18,-22 L13,16 C13,21 -13,21 -13,16 Z" fill="url(#lanternBody)" stroke="#f59e0b" stroke-width="1.4" />
        <ellipse cx="0" cy="16" rx="13" ry="4" fill="#fef3c7" stroke="#d97706" stroke-width="1" />
        <circle cx="0" cy="15" r="4.5" fill="#ffffff" />
      </g>`
    )
    .join('\n');

  // Twinkling background stars & golden bokeh
  const starsSvg = Array.from({ length: 48 }, (_, idx) => {
    const sx = ((idx * 197 + 83) % (W - 80)) + 40;
    const sy = ((idx * 131 + 47) % (H - 60)) + 30;
    const r = (idx % 3) + 1.4;
    return `<circle cx="${sx}" cy="${sy}" r="${r}" fill="#fde68a" opacity="${(
      0.35 +
      (idx % 5) * 0.13
    ).toFixed(2)}" />`;
  }).join('\n');

  function renderGlowCards(
    wingItems: ParticipantRecord[],
    x0: number,
    x1: number,
    seedOffset: number
  ): string {
    if (!wingItems.length) return '';
    const availW = Math.max(200, x1 - x0);
    const availH = H - 72;
    const cols = Math.max(2, Math.ceil(Math.sqrt(wingItems.length * (availW / availH))));
    const rows = Math.max(2, Math.ceil(wingItems.length / cols));
    const cellW = availW / cols;
    const cellH = availH / rows;
    const cardW = Math.min(cellW * 0.91, 290);
    const cardH = Math.min(cellH * 0.88, 204);
    const baseFontSize = Math.max(
      13,
      Math.min(23, Math.floor(Math.min(cardW / 11.4, cardH / 6.7)))
    );
    const itemTagSize = Math.max(11, Math.floor(baseFontSize * 0.76));

    return wingItems
      .map((p, idx) => {
        const msg = p.message!;
        const text = msg.editedText ?? msg.text;
        const theme = STICKER_THEMES[msg.theme] || STICKER_THEMES.butter;
        const fontMeta = STICKER_FONTS[msg.font] || STICKER_FONTS.gaegu;

        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const jitterX = (((idx * 19 + seedOffset) % 9) - 4) * 2.2;
        const jitterY = (((idx * 29 + seedOffset) % 9) - 4) * 2.0;
        const nx = x0 + c * cellW + (cellW - cardW) / 2 + jitterX;
        const ny = 36 + r * cellH + (cellH - cardH) / 2 + jitterY;
        const rot = (msg.rotation || 0) * 0.85;

        const itemFontSize =
          text.length >= 38
            ? Math.max(12, Math.floor(baseFontSize * 0.88))
            : text.length <= 18
            ? Math.min(24, Math.floor(baseFontSize * 1.06))
            : baseFontSize;

        const lines = wrapKoreanLines(
          text,
          Math.max(11, Math.floor((cardW - 28) / (itemFontSize * 0.92)))
        );
        const lineHeight = itemFontSize * 1.3;
        const bodyTop = 22;
        const bodyBottom = cardH - itemTagSize - 18;
        const blockHeight = (lines.length - 1) * lineHeight;
        const firstLineY = (bodyTop + bodyBottom) / 2 - blockHeight / 2 + itemFontSize * 0.34;
        const authorLabel = `- ${p.department} ${p.name}`;

        return `<g transform="translate(${nx.toFixed(1)}, ${ny.toFixed(1)}) rotate(${rot.toFixed(
          1
        )}, ${(cardW / 2).toFixed(1)}, ${(cardH / 2).toFixed(1)})" filter="url(#cardGlow)">
          <rect width="${cardW.toFixed(1)}" height="${cardH.toFixed(1)}" rx="11" fill="${
            theme.hexBg
          }" stroke="${theme.hexBorder}" stroke-width="2.4" />
          <rect x="6" y="6" width="${(cardW - 12).toFixed(1)}" height="${(cardH - 12).toFixed(
            1
          )}" rx="7" fill="none" stroke="#e5c06b" stroke-opacity="0.5" stroke-width="1.2" />
          <text x="14" y="20" fill="#b47b26" opacity="0.55" font-size="11">${theme.ornament}</text>
          <text x="${(cardW - 14).toFixed(
            1
          )}" y="20" text-anchor="end" fill="#b47b26" opacity="0.55" font-size="11">${
            theme.ornament
          }</text>
          ${lines
            .map(
              (ln, li) =>
                `<text x="${(cardW / 2).toFixed(1)}" y="${(
                  firstLineY +
                  li * lineHeight
                ).toFixed(1)}" text-anchor="middle" fill="#170e05" stroke="#170e05" stroke-width="0.3" font-family="${
                  fontMeta.svgFontFamily
                }" font-size="${itemFontSize}" font-weight="800">${escapeXml(ln)}</text>`
            )
            .join('')}
          <!-- Bottom-right Department + Name in the EXACT SAME FONT, crisp dark print contrast -->
          <text x="${(cardW - 14).toFixed(1)}" y="${(cardH - 13).toFixed(
            1
          )}" text-anchor="end" fill="#3d2710" stroke="#3d2710" stroke-width="0.2" font-family="${
            fontMeta.svgFontFamily
          }" font-size="${itemTagSize}" font-weight="800">${escapeXml(authorLabel)}</text>
        </g>`;
      })
      .join('\n');
  }

  const titleParts = centerTitle.includes('한 해를')
    ? ['거제교회', '한 해를 돌아보며', '한마디!']
    : wrapKoreanLines(centerTitle, 10);

  // Dynamic subtitle pill sizing: guarantees generous left/right inner padding & zero collision with mascots!
  const subTextEm = estimateSvgTextEm(subTitle);
  const pillTotalEm = subTextEm + 3.2; // 1.6em horizontal padding on BOTH left and right!
  const maxAllowedPillW = badgeR * 2.02; // Fits cleanly inside the 2.20*badgeR gap between left & right mascots
  const subFontSize = Math.max(11, Math.min(badgeR * 0.086, maxAllowedPillW / pillTotalEm));
  const subPillW = pillTotalEm * subFontSize;
  const subPillH = subFontSize * 2.3;
  const subPillX = cx - subPillW / 2;
  const subPillY = cy + badgeR * 0.45;
  const subTextY = subPillY + subPillH * 0.5 + subFontSize * 0.35;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Gaegu:wght@700&amp;family=Gowun+Batang:wght@700&amp;family=Gowun+Dodum&amp;family=Hi+Melody&amp;family=Jua&amp;family=Noto+Sans+KR:wght@600;700;800&amp;display=swap');
    </style>
    <linearGradient id="nightSky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#011840" />
      <stop offset="52%" stop-color="#03317b" />
      <stop offset="100%" stop-color="#063f8e" />
    </linearGradient>
    <radialGradient id="centerGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#fbbf24" stop-opacity="0.24" />
      <stop offset="100%" stop-color="#0f234a" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="warmBokeh" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#fde68a" stop-opacity="0.42" />
      <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="lanternBody" cx="50%" cy="72%" r="62%">
      <stop offset="0%" stop-color="#fffbeb" />
      <stop offset="45%" stop-color="#fcd34d" />
      <stop offset="100%" stop-color="#d97706" />
    </radialGradient>
    <filter id="cardGlow" x="-12%" y="-12%" width="124%" height="128%">
      <feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="#030917" flood-opacity="0.48" />
    </filter>
    <filter id="titleShadow" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#010b1f" flood-opacity="0.82" />
    </filter>
  </defs>

  <!-- Deep Midnight Starry Sky Background -->
  <rect width="${W}" height="${H}" fill="url(#nightSky)" rx="12" />
  <rect x="14" y="14" width="${W - 28}" height="${H - 28}" rx="10" fill="none" stroke="#fbbf24" stroke-opacity="0.28" stroke-width="1.8" />

  <!-- Corner Banner Grommets -->
  <circle cx="28" cy="28" r="7" fill="#0f234a" stroke="#94a3b8" stroke-width="2.5" />
  <circle cx="${W - 28}" cy="28" r="7" fill="#0f234a" stroke="#94a3b8" stroke-width="2.5" />
  <circle cx="28" cy="${H - 28}" r="7" fill="#0f234a" stroke="#94a3b8" stroke-width="2.5" />
  <circle cx="${W - 28}" cy="${H - 28}" r="7" fill="#0f234a" stroke="#94a3b8" stroke-width="2.5" />

  <!-- Twinkling Stars & Floating Sky Lanterns -->
  ${starsSvg}
  <circle cx="${cx}" cy="${cy}" r="${badgeR * 1.48}" fill="url(#centerGlow)" />
  ${lanternsSvg}

  <!-- Left & Right Lantern Message Card Wings (Generous center safe zone so mascots & text NEVER collide!) -->
  ${renderGlowCards(leftItems, 44, cx - badgeR * 1.92 - 30, 5)}
  ${renderGlowCards(rightItems, cx + badgeR * 1.92 + 30, W - 44, 13)}

  <!-- Seamless Background-Blended Center Title & Wide-Flanking 2D Mascots (Zero overlap with text!) -->
  <g>
    <ellipse cx="${cx}" cy="${cy}" rx="${(badgeR * 1.8).toFixed(1)}" ry="${(
      badgeR * 0.94
    ).toFixed(1)}" fill="url(#centerGlow)" />
    <ellipse cx="${cx}" cy="${cy}" rx="${(badgeR * 1.7).toFixed(1)}" ry="${(
      badgeR * 0.86
    ).toFixed(1)}" fill="none" stroke="#fde9a7" stroke-opacity="0.30" stroke-width="1.6" stroke-dasharray="6 8" />

    <!-- Mascots pushed far left & far right outside the central text & subtitle pill -->
    <image href="${CHEONGRANGI_DATA_URI}" x="${(cx - badgeR * 1.84).toFixed(1)}" y="${(
      cy - badgeR * 0.38
    ).toFixed(1)}" width="${(badgeR * 0.74).toFixed(1)}" height="${(badgeR * 0.84).toFixed(
      1
    )}" opacity="0.98" preserveAspectRatio="xMidYMax meet" />
    <image href="${CHEONGSUNI_DATA_URI}" x="${(cx + badgeR * 1.1).toFixed(1)}" y="${(
      cy - badgeR * 0.38
    ).toFixed(1)}" width="${(badgeR * 0.74).toFixed(1)}" height="${(badgeR * 0.84).toFixed(
      1
    )}" opacity="0.98" preserveAspectRatio="xMidYMax meet" />

    <g filter="url(#titleShadow)">
    ${titleParts
      .map((line, idx) => {
        const isFirst = idx === 0 && titleParts.length === 3;
        const isLast = idx === 2 && titleParts.length === 3;
        const fSize = isFirst ? badgeR * 0.21 : isLast ? badgeR * 0.32 : badgeR * 0.23;
        const fillCol = isFirst || isLast ? '#fde9a7' : '#ffffff';
        const yOffset = cy - badgeR * 0.36 + idx * (badgeR * 0.31);
        return `<text x="${cx}" y="${yOffset.toFixed(
          1
        )}" text-anchor="middle" fill="${fillCol}" font-family="'Jua', 'Noto Sans KR', sans-serif" font-size="${fSize.toFixed(
          1
        )}" font-weight="700">${escapeXml(line)}</text>`;
      })
      .join('\n')}
    </g>

    <!-- Dynamically-sized high-visibility subtitle Pill — text NEVER overflows the pill bar! -->
    <rect x="${subPillX.toFixed(1)}" y="${subPillY.toFixed(
      1
    )}" width="${subPillW.toFixed(1)}" height="${subPillH.toFixed(
      1
    )}" rx="${(subPillH / 2).toFixed(1)}" fill="#011333" fill-opacity="0.9" stroke="#fde9a7" stroke-opacity="0.55" stroke-width="1.3" />
    <text x="${cx}" y="${subTextY.toFixed(
      1
    )}" text-anchor="middle" fill="#fde9a7" font-family="'Noto Sans KR', sans-serif" font-size="${subFontSize.toFixed(
      1
    )}" font-weight="700">${escapeXml(subTitle)}</text>
  </g>
</svg>`;
}

/**
 * Alternate Style: Concept A (밝은 파스텔 포스트잇 클라우드형)
 */
function renderConceptACloudSvg(
  items: ParticipantRecord[],
  W: number,
  H: number,
  centerTitle: string,
  subTitle: string
): string {
  const cx = W / 2;
  const cy = H / 2;
  const badgeR = Math.min(H * 0.39, W * 0.13);

  const leftItems = items.filter((_, i) => i % 2 === 0);
  const rightItems = items.filter((_, i) => i % 2 === 1);

  function renderWingNotes(
    wingItems: ParticipantRecord[],
    x0: number,
    x1: number,
    seedOffset: number
  ): string {
    if (wingItems.length === 0) return '';
    const availW = Math.max(200, x1 - x0);
    const availH = H - 76;
    const cols = Math.max(2, Math.ceil(Math.sqrt(wingItems.length * (availW / availH))));
    const rows = Math.max(2, Math.ceil(wingItems.length / cols));
    const cellW = availW / cols;
    const cellH = availH / rows;
    const noteW = Math.min(cellW * 0.91, 290);
    const noteH = Math.min(cellH * 0.89, 210);
    const fontSize = Math.max(13, Math.min(24, Math.floor(Math.min(noteW / 11.2, noteH / 6.8))));
    const tagSize = Math.max(11, Math.floor(fontSize * 0.76));

    return wingItems
      .map((p, idx) => {
        const msg = p.message!;
        const text = msg.editedText ?? msg.text;
        const theme = STICKER_THEMES[msg.theme] || STICKER_THEMES.butter;
        const fontMeta = STICKER_FONTS[msg.font] || STICKER_FONTS.gaegu;

        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const nx = x0 + c * cellW + (cellW - noteW) / 2 + (((idx * 17 + seedOffset) % 9) - 4) * 2;
        const ny = 38 + r * cellH + (cellH - noteH) / 2 + (((idx * 23 + seedOffset) % 9) - 4) * 2;
        const rot = msg.rotation || 0;
        const lines = wrapKoreanLines(
          text,
          Math.max(10, Math.floor((noteW - 28) / (fontSize * 0.95)))
        );
        const authorLabel = `- ${p.department} ${p.name}`;

        return `<g transform="translate(${nx.toFixed(1)}, ${ny.toFixed(1)}) rotate(${rot.toFixed(
          1
        )}, ${(noteW / 2).toFixed(1)}, ${(noteH / 2).toFixed(1)})">
          <rect x="0" y="0" width="${noteW}" height="${noteH}" rx="9" fill="${theme.pastelHexBg}" stroke="${theme.pastelHexBorder}" stroke-width="2" />
          ${lines
            .map(
              (ln, li) =>
                `<text x="${noteW / 2}" y="${
                  noteH * 0.35 + li * (fontSize * 1.28)
                }" text-anchor="middle" fill="#26190b" font-family="${
                  fontMeta.svgFontFamily
                }" font-size="${fontSize}" font-weight="700">${escapeXml(ln)}</text>`
            )
            .join('')}
          <text x="${noteW - 14}" y="${
            noteH - 13
          }" text-anchor="end" fill="#4a3720" font-family="${
            fontMeta.svgFontFamily
          }" font-size="${tagSize}" font-weight="700">${escapeXml(authorLabel)}</text>
        </g>`;
      })
      .join('\n');
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Gaegu:wght@700&amp;family=Gowun+Batang:wght@700&amp;family=Gowun+Dodum&amp;family=Hi+Melody&amp;family=Jua&amp;family=Noto+Sans+KR:wght@600;700;800&amp;display=swap');
    </style>
  </defs>
  <rect width="${W}" height="${H}" fill="#fdf8ec" rx="12" />
  ${renderWingNotes(leftItems, 48, cx - badgeR - 44, 3)}
  ${renderWingNotes(rightItems, cx + badgeR + 44, W - 48, 11)}
  <circle cx="${cx}" cy="${cy}" r="${badgeR}" fill="#fffdf9" stroke="#dfc496" stroke-width="4" />
  <text x="${cx}" y="${cy - badgeR * 0.14}" text-anchor="middle" fill="#8c5a2b" font-family="'Jua', sans-serif" font-size="${(
    badgeR * 0.24
  ).toFixed(1)}">거제교회</text>
  <text x="${cx}" y="${cy + badgeR * 0.16}" text-anchor="middle" fill="#4a2c16" font-family="'Jua', sans-serif" font-size="${(
    badgeR * 0.25
  ).toFixed(1)}">${escapeXml(centerTitle.replace('거제교회 ', ''))}</text>
  <text x="${cx}" y="${cy + badgeR * 0.54}" text-anchor="middle" fill="#8c6239" font-family="'Noto Sans KR', sans-serif" font-size="${Math.max(
    12,
    badgeR * 0.11
  )}">${escapeXml(subTitle)}</text>
</svg>`;
}

/**
 * Alternate Style: Concept C (8개 소속 회별 정돈 타일 벽보형)
 */
function renderConceptCGridSvg(
  items: ParticipantRecord[],
  W: number,
  H: number,
  centerTitle: string,
  subTitle: string
): string {
  const activeDepts = DEPARTMENTS.filter((d) => items.some((p) => p.department === d));
  const cols = Math.max(1, activeDepts.length);
  const padX = 48;
  const headerH = 128;
  const colGap = 18;
  const colW = (W - padX * 2 - colGap * (cols - 1)) / cols;

  const deptColumns = activeDepts
    .map((dept, dIdx) => {
      const x = padX + dIdx * (colW + colGap);
      const deptItems = items.filter((p) => p.department === dept);
      const badgeStyle = DEPARTMENT_BADGE_STYLES[dept];
      const availH = H - headerH - 86;
      const rows = Math.max(1, deptItems.length);
      const cardGap = 8;
      const cardH = Math.min(115, Math.max(44, (availH - cardGap * (rows - 1)) / rows));
      const fontSize = Math.max(11, Math.min(18, Math.floor(cardH * 0.24)));

      const cards = deptItems
        .map((p, rIdx) => {
          const msg = p.message!;
          const text = msg.editedText ?? msg.text;
          const fontMeta = STICKER_FONTS[msg.font] || STICKER_FONTS.gaegu;
          const y = headerH + 54 + rIdx * (cardH + cardGap);
          const lines = wrapKoreanLines(
            text,
            Math.max(11, Math.floor((colW - 20) / fontSize))
          ).slice(0, 2);

          return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">
            <rect width="${colW.toFixed(1)}" height="${cardH.toFixed(1)}" rx="10" fill="${
              badgeStyle.hexBg
            }" stroke="#d6d3cd" stroke-width="1" />
            ${lines
              .map(
                (ln, li) =>
                  `<text x="${(colW / 2).toFixed(1)}" y="${
                    cardH * 0.38 + li * (fontSize * 1.22)
                  }" text-anchor="middle" fill="#1f2937" font-family="${
                    fontMeta.svgFontFamily
                  }" font-size="${fontSize}" font-weight="700">${escapeXml(ln)}</text>`
              )
              .join('')}
            <text x="${(colW - 10).toFixed(1)}" y="${(cardH - 8).toFixed(
              1
            )}" text-anchor="end" fill="${badgeStyle.hexText}" font-family="${
              fontMeta.svgFontFamily
            }" font-size="${Math.max(10, fontSize * 0.78)}" font-weight="700">- ${escapeXml(
              `${p.department} ${p.name}`
            )}</text>
          </g>`;
        })
        .join('\n');

      return `<g>
        <rect x="${x.toFixed(1)}" y="${headerH}" width="${colW.toFixed(
          1
        )}" height="42" rx="21" fill="${badgeStyle.hexText}" />
        <text x="${(x + colW / 2).toFixed(1)}" y="${
          headerH + 28
        }" text-anchor="middle" fill="#ffffff" font-family="'Noto Sans KR', sans-serif" font-size="20" font-weight="800">${escapeXml(
          dept
        )} (${deptItems.length})</text>
        ${cards}
      </g>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="#f8f6f0" rx="12" />
  <polygon points="0,-24 7,-8 24,-6 11,5 15,22 0,13 -15,22 -11,5 -24,-6 -7,-8" fill="#d97706" transform="translate(78, 66)" />
  <text x="118" y="76" fill="#0f2942" font-family="'Jua', 'Noto Sans KR', sans-serif" font-size="44" font-weight="800">${escapeXml(
    centerTitle
  )}</text>
  <text x="${W - 48}" y="74" text-anchor="end" fill="#6b5b45" font-family="'Noto Sans KR', sans-serif" font-size="20" font-weight="600">${escapeXml(
    subTitle
  )}</text>
  ${deptColumns}
</svg>`;
}

export function downloadSvgFile(svgContent: string, filename: string): void {
  const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function downloadPngFromSvg(
  svgContent: string,
  width: number,
  height: number,
  filename: string
): Promise<void> {
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const svgBlob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((pngBlob) => {
        if (!pngBlob) {
          reject(new Error('PNG 생성 실패'));
          return;
        }
        const pngUrl = URL.createObjectURL(pngBlob);
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(pngUrl);
        resolve();
      }, 'image/png');
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export function downloadParticipantsCsv(
  participants: ParticipantRecord[],
  officialAnswer: string,
  rankedMap: Map<string, { rank: number; total: number }>,
  filename: string
): void {
  const headers = [
    '고유식별(비노출)',
    '소속 회',
    '성함',
    '한마디 원문',
    '한마디 수정본(현수막용)',
    '표기 서명',
    '현수막 숨김여부',
    '예상 표어',
    `채점 점수(기준:${officialAnswer || '미발표'})`,
    '순위',
    '성도 공감수',
    '이색표어 추천별표',
    '제출시각',
  ];

  const rows = participants.map((p) => {
    const r = rankedMap.get(p.id);
    const cols = [
      `${p.normalizedName} (뒷자리비공개)`,
      p.department,
      p.name,
      p.message?.text ?? '',
      p.message?.editedText ?? p.message?.text ?? '',
      p.message ? `- ${p.department} ${p.name}` : '-',
      p.message?.hidden ? '숨김' : '노출',
      p.motto?.normalizedText ?? '',
      r ? String(r.total) : '-',
      r ? `${r.rank}위` : '-',
      p.motto ? String(p.motto.likes || 0) : '0',
      p.motto?.pastorStarred ? '추천⭐' : '',
      p.createdAt,
    ];
    return cols.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',');
  });

  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
