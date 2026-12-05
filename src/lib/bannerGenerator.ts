import { DEPARTMENT_BADGE_STYLES, STICKER_FONTS, STICKER_THEMES } from './styles';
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

function wrapKoreanLines(text: string, maxCharsPerLine: number): string[] {
  const clean = text.trim();
  if (clean.length <= maxCharsPerLine) return [clean];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const next = current ? `${current} ${w}` : w;
    if (next.length <= maxCharsPerLine) {
      current = next;
    } else {
      if (current) lines.push(current);
      if (w.length > maxCharsPerLine) {
        for (let i = 0; i < w.length; i += maxCharsPerLine) {
          lines.push(w.slice(i, i + maxCharsPerLine));
        }
        current = '';
      } else {
        current = w;
      }
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 4);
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
    (p) => p.message && !p.message.hidden && (p.message.editedText ?? p.message.text).trim().length > 0
  );

  // Put featured messages slightly closer to center / prominent
  const ordered = [...visibleMessages].sort((a, b) => {
    const fa = a.message?.featured ? 1 : 0;
    const fb = b.message?.featured ? 1 : 0;
    return fb - fa;
  });

  if (style === 'concept-c') {
    return renderConceptCGridSvg(ordered, W, H, centerTitle, subTitle);
  }
  if (style === 'concept-b') {
    return renderConceptBNightSvg(ordered, W, H, centerTitle, subTitle);
  }
  return renderConceptACloudSvg(ordered, W, H, centerTitle, subTitle);
}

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

  // Split items evenly between left wing and right wing (plus top/bottom around center if tall)
  const leftWingX0 = 48;
  const leftWingX1 = cx - badgeR - 44;
  const rightWingX0 = cx + badgeR + 44;
  const rightWingX1 = W - 48;

  const leftItems: ParticipantRecord[] = [];
  const rightItems: ParticipantRecord[] = [];
  items.forEach((p, idx) => {
    if (idx % 2 === 0) leftItems.push(p);
    else rightItems.push(p);
  });

  function renderWingNotes(
    wingItems: ParticipantRecord[],
    x0: number,
    x1: number,
    seedOffset: number
  ): string {
    if (wingItems.length === 0) return '';
    const availW = Math.max(200, x1 - x0);
    const availH = H - 76;
    const count = wingItems.length;

    const aspectWing = availW / availH;
    const cols = Math.max(2, Math.ceil(Math.sqrt(count * aspectWing)));
    const rows = Math.max(2, Math.ceil(count / cols));

    const cellW = availW / cols;
    const cellH = availH / rows;
    const noteW = Math.min(cellW * 0.91, 290);
    const noteH = Math.min(cellH * 0.89, 210);
    const fontSize = Math.max(13, Math.min(24, Math.floor(Math.min(noteW / 11.2, noteH / 6.8))));
    const tagSize = Math.max(11, Math.floor(fontSize * 0.74));

    return wingItems
      .map((p, idx) => {
        const msg = p.message!;
        const text = msg.editedText ?? msg.text;
        const theme = STICKER_THEMES[msg.theme] || STICKER_THEMES.butter;
        const fontMeta = STICKER_FONTS[msg.font] || STICKER_FONTS.gaegu;

        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const jitterX = (((idx * 17 + seedOffset) % 9) - 4) * 2.2;
        const jitterY = (((idx * 23 + seedOffset) % 9) - 4) * 2.0;
        const nx = x0 + c * cellW + (cellW - noteW) / 2 + jitterX;
        const ny = 38 + r * cellH + (cellH - noteH) / 2 + jitterY;
        const rot = msg.rotation || 0;

        const lines = wrapKoreanLines(text, Math.max(10, Math.floor((noteW - 28) / (fontSize * 0.95))));
        const authorLabel = msg.anonymous ? `- ${p.department} 성도` : `- ${p.department} ${p.name}`;

        const lineElements = lines
          .map(
            (ln, li) =>
              `<text x="${noteW / 2}" y="${
                noteH * 0.34 + li * (fontSize * 1.28)
              }" text-anchor="middle" fill="${theme.hexText}" font-family="${
                fontMeta.svgFontFamily
              }" font-size="${fontSize}" font-weight="700">${escapeXml(ln)}</text>`
          )
          .join('');

        const shapeMarkup = theme.isSpeechBubble
          ? `<rect x="0" y="0" width="${noteW}" height="${noteH}" rx="${Math.min(
              38,
              noteH * 0.28
            )}" fill="${theme.hexBg}" stroke="${theme.hexBorder}" stroke-width="2.5" />`
          : `<rect x="0" y="0" width="${noteW}" height="${noteH}" rx="8" fill="${theme.hexBg}" stroke="${theme.hexBorder}" stroke-width="2" />
             <rect x="${noteW * 0.33}" y="-9" width="${noteW * 0.34}" height="18" rx="3" fill="${theme.hexTape}" opacity="0.82" />`;

        return `<g transform="translate(${nx.toFixed(1)}, ${ny.toFixed(
          1
        )}) rotate(${rot.toFixed(1)}, ${(noteW / 2).toFixed(1)}, ${(noteH / 2).toFixed(1)})" filter="url(#noteShadow)">
          ${shapeMarkup}
          ${lineElements}
          <text x="${noteW - 14}" y="${
            noteH - 13
          }" text-anchor="end" fill="${theme.hexText}" opacity="0.8" font-family="'Noto Sans KR', sans-serif" font-size="${tagSize}" font-weight="600">${escapeXml(
            authorLabel
          )}</text>
        </g>`;
      })
      .join('\n');
  }

  // Decorative stars & sparkles (NO crosses!)
  const sparkles = [
    { x: cx - badgeR * 0.92, y: cy - badgeR * 0.72, s: 1.1 },
    { x: cx + badgeR * 0.92, y: cy - badgeR * 0.68, s: 1.0 },
    { x: cx - badgeR * 0.95, y: cy + badgeR * 0.65, s: 0.9 },
    { x: cx + badgeR * 0.95, y: cy + badgeR * 0.68, s: 1.05 },
    { x: 34, y: 42, s: 0.8 },
    { x: W - 34, y: 42, s: 0.8 },
  ]
    .map(
      (sp) =>
        `<polygon points="0,-16 4.5,-5 16,-4 7,3.5 9.8,15 0,9 -9.8,15 -7,3.5 -16,-4 -4.5,-5" fill="#facc15" stroke="#b45309" stroke-width="1.8" transform="translate(${sp.x}, ${sp.y}) scale(${sp.s})" />`
    )
    .join('\n');

  const titleParts = centerTitle.includes('한 해를')
    ? ['거제교회', '한 해를', '돌아보며', '한마디!']
    : wrapKoreanLines(centerTitle, 9);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Gaegu:wght@700&amp;family=Gowun+Batang:wght@700&amp;family=Gowun+Dodum&amp;family=Hi+Melody&amp;family=Jua&amp;family=Noto+Sans+KR:wght@600;700;800&amp;display=swap');
    </style>
    <radialGradient id="creamBg" cx="50%" cy="50%" r="65%">
      <stop offset="0%" stop-color="#fffdf8" />
      <stop offset="100%" stop-color="#f7eedb" />
    </radialGradient>
    <filter id="noteShadow" x="-10%" y="-10%" width="124%" height="128%">
      <feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#5c4726" flood-opacity="0.14" />
    </filter>
    <filter id="badgeShadow" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#5c4018" flood-opacity="0.18" />
    </filter>
  </defs>

  <!-- Warm Cream Canvas Background -->
  <rect width="${W}" height="${H}" fill="url(#creamBg)" rx="12" />
  <rect x="14" y="14" width="${W - 28}" height="${H - 28}" rx="10" fill="none" stroke="#e5d5b5" stroke-width="2" stroke-dasharray="8 6" />

  <!-- Corner Banner Grommets -->
  <circle cx="28" cy="28" r="8" fill="#ffffff" stroke="#b8a990" stroke-width="3" />
  <circle cx="${W - 28}" cy="28" r="8" fill="#ffffff" stroke="#b8a990" stroke-width="3" />
  <circle cx="28" cy="${H - 28}" r="8" fill="#ffffff" stroke="#b8a990" stroke-width="3" />
  <circle cx="${W - 28}" cy="${H - 28}" r="8" fill="#ffffff" stroke="#b8a990" stroke-width="3" />

  <!-- Left & Right Pastel Sticky Note Clouds -->
  ${renderWingNotes(leftItems, leftWingX0, leftWingX1, 3)}
  ${renderWingNotes(rightItems, rightWingX0, rightWingX1, 11)}

  <!-- Decorative Golden Stars -->
  ${sparkles}

  <!-- Center Concept A Emblem Badge (Star Crest, NO crosses) -->
  <g filter="url(#badgeShadow)">
    <circle cx="${cx}" cy="${cy}" r="${badgeR * 1.04}" fill="#fdf6e7" stroke="#dfc496" stroke-width="4" />
    <circle cx="${cx}" cy="${cy}" r="${badgeR * 0.93}" fill="#fffdf9" stroke="#e9cfa4" stroke-width="2.5" stroke-dasharray="6 5" />

    <!-- Cute Golden Star Crest on Top -->
    <polygon points="0,-24 6.8,-7.5 24,-6 10.5,5.2 14.8,22 0,13 -14.8,22 -10.5,5.2 -24,-6 -6.8,-7.5" fill="#fbbf24" stroke="#92400e" stroke-width="2.5" transform="translate(${cx}, ${
      cy - badgeR * 0.72
    })" />

    ${titleParts
      .map((line, idx) => {
        const isSmallTop = idx === 0 && titleParts.length === 4;
        const fSize = isSmallTop ? badgeR * 0.21 : badgeR * 0.31;
        const yOffset =
          titleParts.length === 4
            ? cy - badgeR * 0.34 + idx * (badgeR * 0.32)
            : cy - ((titleParts.length - 1) * badgeR * 0.16) + idx * (badgeR * 0.33);
        return `<text x="${cx}" y="${yOffset}" text-anchor="middle" fill="#4a2c16" font-family="'Jua', 'Noto Sans KR', sans-serif" font-size="${fSize.toFixed(
          1
        )}" font-weight="700">${escapeXml(line)}</text>`;
      })
      .join('\n')}

    <text x="${cx}" y="${
      cy + badgeR * 0.8
    }" text-anchor="middle" fill="#8c6239" font-family="'Noto Sans KR', sans-serif" font-size="${Math.max(
      12,
      badgeR * 0.11
    ).toFixed(1)}" font-weight="600">${escapeXml(subTitle)}</text>
  </g>
</svg>`;
}

function renderConceptBNightSvg(
  items: ParticipantRecord[],
  W: number,
  H: number,
  centerTitle: string,
  subTitle: string
): string {
  const cx = W / 2;
  const cy = H / 2;
  const badgeR = Math.min(H * 0.34, W * 0.12);

  const leftItems = items.filter((_, i) => i % 2 === 0);
  const rightItems = items.filter((_, i) => i % 2 === 1);

  function renderGlowCards(wingItems: ParticipantRecord[], x0: number, x1: number): string {
    if (!wingItems.length) return '';
    const availW = Math.max(200, x1 - x0);
    const availH = H - 80;
    const cols = Math.max(2, Math.ceil(Math.sqrt(wingItems.length * (availW / availH))));
    const rows = Math.max(2, Math.ceil(wingItems.length / cols));
    const cellW = availW / cols;
    const cellH = availH / rows;
    const cardW = Math.min(cellW * 0.9, 285);
    const cardH = Math.min(cellH * 0.86, 195);
    const fontSize = Math.max(13, Math.min(22, Math.floor(Math.min(cardW / 11.5, cardH / 6.5))));

    return wingItems
      .map((p, idx) => {
        const msg = p.message!;
        const text = msg.editedText ?? msg.text;
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const nx = x0 + c * cellW + (cellW - cardW) / 2;
        const ny = 40 + r * cellH + (cellH - cardH) / 2;
        const lines = wrapKoreanLines(text, Math.max(10, Math.floor((cardW - 26) / fontSize)));
        const tag = msg.anonymous ? p.department : `${p.department} ${p.name}`;

        return `<g transform="translate(${nx.toFixed(1)}, ${ny.toFixed(1)}) rotate(${(
          (msg.rotation || 0) * 0.7
        ).toFixed(1)}, ${cardW / 2}, ${cardH / 2})">
          <rect width="${cardW}" height="${cardH}" rx="12" fill="#fff7e2" fill-opacity="0.95" stroke="#f6c768" stroke-width="2" />
          ${lines
            .map(
              (ln, li) =>
                `<text x="${cardW / 2}" y="${
                  cardH * 0.35 + li * (fontSize * 1.28)
                }" text-anchor="middle" fill="#2c1e0f" font-family="'Gowun Batang', serif" font-size="${fontSize}" font-weight="700">${escapeXml(
                  ln
                )}</text>`
            )
            .join('')}
          <text x="${cardW - 12}" y="${
            cardH - 12
          }" text-anchor="end" fill="#7c5624" font-family="'Noto Sans KR', sans-serif" font-size="${Math.max(
            11,
            fontSize * 0.72
          )}">${escapeXml(tag)}</text>
        </g>`;
      })
      .join('\n');
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="nightSky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#09152e" />
      <stop offset="100%" stop-color="#162f5c" />
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#nightSky)" rx="12" />
  ${renderGlowCards(leftItems, 44, cx - badgeR - 48)}
  ${renderGlowCards(rightItems, cx + badgeR + 48, W - 44)}
  <circle cx="${cx}" cy="${cy}" r="${badgeR}" fill="#102347" stroke="#facc15" stroke-width="3" stroke-dasharray="5 5" />
  <text x="${cx}" y="${cy - badgeR * 0.16}" text-anchor="middle" fill="#fde68a" font-family="'Jua', sans-serif" font-size="${(
    badgeR * 0.26
  ).toFixed(1)}">거제교회</text>
  <text x="${cx}" y="${cy + badgeR * 0.16}" text-anchor="middle" fill="#ffffff" font-family="'Jua', sans-serif" font-size="${(
    badgeR * 0.25
  ).toFixed(1)}">${escapeXml(centerTitle.replace('거제교회 ', ''))}</text>
  <text x="${cx}" y="${cy + badgeR * 0.52}" text-anchor="middle" fill="#fcd34d" font-family="'Noto Sans KR', sans-serif" font-size="${Math.max(
    13,
    badgeR * 0.12
  )}">${escapeXml(subTitle)}</text>
</svg>`;
}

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
          const y = headerH + 54 + rIdx * (cardH + cardGap);
          const lines = wrapKoreanLines(text, Math.max(11, Math.floor((colW - 20) / fontSize))).slice(0, 2);
          const nameLabel = msg.anonymous ? '익명 성도' : p.name;
          return `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">
            <rect width="${colW.toFixed(1)}" height="${cardH.toFixed(1)}" rx="10" fill="${
              badgeStyle.hexBg
            }" stroke="#d6d3cd" stroke-width="1" />
            ${lines
              .map(
                (ln, li) =>
                  `<text x="${(colW / 2).toFixed(1)}" y="${
                    cardH * 0.38 + li * (fontSize * 1.22)
                  }" text-anchor="middle" fill="#1f2937" font-family="'Noto Sans KR', sans-serif" font-size="${fontSize}" font-weight="600">${escapeXml(
                    ln
                  )}</text>`
              )
              .join('')}
            <text x="${(colW - 10).toFixed(1)}" y="${(cardH - 8).toFixed(
              1
            )}" text-anchor="end" fill="${
              badgeStyle.hexText
            }" font-family="'Noto Sans KR', sans-serif" font-size="${Math.max(
              10,
              fontSize * 0.78
            )}" font-weight="700">- ${escapeXml(nameLabel)}</text>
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
  const scale = 2; // Ultra crisp print-grade PNG (e.g. 6000x1440)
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
    '한마디 익명여부',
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
      p.message ? (p.message.anonymous ? '익명(소속만)' : '실명표시') : '-',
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

  // UTF-8 BOM for clean Korean display in Microsoft Excel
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
