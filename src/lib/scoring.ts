import type { ParticipantRecord, RankedMottoEntry, ScoreBreakdown } from './types';

const EXPLICIT_YEAR_HEAD_REGEX =
  /^\s*(?:신천지(?:예수교)?\s*)?(?:신\s*\d{1,3}\s*년도?|20\d{2}\s*년도?)\s*(?:신천지(?:예수교)?\s*)?(?:(?:공식|예상|새해)\s*)?(?:표어(?:는|란)?\s*)?[:\-~]?\s*/i;

const EXPLICIT_MOTTO_LABEL_REGEX =
  /^\s*(?:(?:새해|신천지(?:예수교)?|공식|예상)\s*)*표어(?:는|란)?\s*[:\-~]\s*/i;

const PARTICLES = [
  '으로부터',
  '에게서',
  '에서는',
  '으로는',
  '하는',
  '되는',
  '이루는',
  '완성하는',
  '완수하는',
  '에서',
  '으로',
  '에게',
  '까지',
  '부터',
  '마다',
  '처럼',
  '같이',
  '보다',
  '라는',
  '이란',
  '의',
  '와',
  '과',
  '을',
  '를',
  '이',
  '가',
  '은',
  '는',
  '에',
  '로',
  '도',
  '만',
];

export function hasYearPrefix(raw: string): boolean {
  const unquoted = raw.replace(/^['"“”‘’\s]+|['"“”‘’\s]+$/g, '');
  return EXPLICIT_YEAR_HEAD_REGEX.test(unquoted) || EXPLICIT_MOTTO_LABEL_REGEX.test(unquoted);
}

export function stripYearPrefix(raw: string): string {
  return raw
    .replace(/^['"“”‘’!?.~…\s]+|['"“”‘’!?.~…\s]+$/g, '')
    .replace(EXPLICIT_YEAR_HEAD_REGEX, '')
    .replace(EXPLICIT_MOTTO_LABEL_REGEX, '')
    .replace(/^['"“”‘’!?.~…\s]+|['"“”‘’!?.~…\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeName(name: string): string {
  return name
    .replace(/\s+/g, '')
    .replace(/[a-z]/g, (ch) => ch.toUpperCase())
    .trim();
}

export function makeParticipantId(name: string, phoneLast4: string): string {
  return `${normalizeName(name)}:${phoneLast4.trim()}`;
}

function cleanPunctuation(s: string): string {
  return s.replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();
}

function stripTrailingParticle(word: string): { stem: string; particle: string } {
  for (const p of PARTICLES) {
    if (word.length > p.length && word.endsWith(p)) {
      return { stem: word.slice(0, -p.length), particle: p };
    }
  }
  return { stem: word, particle: '' };
}

/**
 * Splits target words into meaningful Korean core units.
 * 4-syllable Sino-Korean compounds (e.g., 사명완수 -> 사명, 완수 / 창조완성 -> 창조, 완성)
 * are decomposed into 2+2 units so spacing variations like "사명 완수의 해" get full keyword credit.
 */
export function extractCoreUnits(text: string): { units: string[]; particles: string[] } {
  const cleaned = cleanPunctuation(stripYearPrefix(text));
  if (!cleaned) return { units: [], particles: [] };

  const rawWords = cleaned.split(' ').filter(Boolean);
  const units: string[] = [];
  const particles: string[] = [];

  for (const w of rawWords) {
    // Handle attached ~의해 (e.g. 창조완성의해 -> 창조완성의 + 해)
    if (w.length >= 4 && w.endsWith('의해')) {
      const front = w.slice(0, -2);
      if (front.length === 4) {
        units.push(front.slice(0, 2), front.slice(2, 4));
      } else if (front.length > 0) {
        units.push(front);
      }
      particles.push('의');
      units.push('해');
      continue;
    }

    const { stem, particle } = stripTrailingParticle(w);
    if (particle) particles.push(particle);

    if (!stem) continue;
    if (stem.length === 4) {
      units.push(stem.slice(0, 2), stem.slice(2, 4));
    } else if (stem.length === 6) {
      units.push(stem.slice(0, 2), stem.slice(2, 4), stem.slice(4, 6));
    } else {
      units.push(stem);
    }
  }

  return { units, particles };
}

function lcsLength(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0 || n === 0) return 0;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }
  return dp[m][n];
}

function extractBoundaryMap(text: string): { chars: string; spaceAfter: boolean[] } {
  const norm = cleanPunctuation(stripYearPrefix(text));
  const chars: string[] = [];
  const spaceAfter: boolean[] = [];

  for (let i = 0; i < norm.length; i++) {
    const ch = norm[i];
    if (ch === ' ') {
      if (spaceAfter.length > 0) {
        spaceAfter[spaceAfter.length - 1] = true;
      }
    } else {
      chars.push(ch);
      spaceAfter.push(false);
    }
  }
  if (spaceAfter.length > 0) {
    spaceAfter.pop(); // n chars have n-1 internal boundaries
  }
  return { chars: chars.join(''), spaceAfter };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function scoreMotto(candidateRaw: string, officialRaw: string): ScoreBreakdown {
  const cand = stripYearPrefix(candidateRaw);
  const target = stripYearPrefix(officialRaw);

  if (!cand || !target) {
    return {
      total: 0,
      keywordScore: 0,
      orderScore: 0,
      particleScore: 0,
      spacingScore: 0,
      matchedKeywords: [],
    };
  }

  // Exact match guarantee -> 100.0
  if (cand === target) {
    const { units } = extractCoreUnits(target);
    return {
      total: 100,
      keywordScore: 45,
      orderScore: 25,
      particleScore: 15,
      spacingScore: 15,
      matchedKeywords: units,
    };
  }

  const targetExtracted = extractCoreUnits(target);
  const candExtracted = extractCoreUnits(cand);

  const targetUnits = targetExtracted.units;
  const candNoSpaceStems = candExtracted.units.join('');
  const candCleanNoSpace = cleanPunctuation(cand).replace(/\s+/g, '');

  // 1. 핵심 단어 적중도 (45점)
  const matchedKeywords: string[] = [];
  const matchedPositions: { unitIdx: number; posInCand: number; weight: number }[] = [];
  let matchedTargetChars = 0;
  const totalTargetChars = Math.max(1, targetUnits.reduce((acc, u) => acc + u.length, 0));

  let searchUsedMask = new Array(candCleanNoSpace.length).fill(false);

  targetUnits.forEach((unit, idx) => {
    let foundPos = -1;
    for (let pos = 0; pos <= candCleanNoSpace.length - unit.length; pos++) {
      if (candCleanNoSpace.slice(pos, pos + unit.length) === unit) {
        const alreadyUsed = searchUsedMask.slice(pos, pos + unit.length).some(Boolean);
        if (!alreadyUsed) {
          foundPos = pos;
          for (let k = pos; k < pos + unit.length; k++) searchUsedMask[k] = true;
          break;
        }
      }
    }
    if (foundPos !== -1) {
      matchedKeywords.push(unit);
      matchedTargetChars += unit.length;
      matchedPositions.push({ unitIdx: idx, posInCand: foundPos, weight: unit.length });
    }
  });

  const recall = matchedTargetChars / totalTargetChars;
  const candStemLen = Math.max(1, candNoSpaceStems.length);
  const precision = Math.min(1, matchedTargetChars / Math.max(totalTargetChars, candStemLen));
  const fScore = recall === 0 ? 0 : 0.74 * recall + 0.26 * precision;
  const keywordScore = round1(45 * fScore);

  // 2. 단어 배열 순서 (25점)
  let orderScore = 0;
  if (matchedPositions.length > 0) {
    // Sort by appearance in candidate, then find max-weight increasing subsequence of unitIdx
    const sortedByCand = [...matchedPositions].sort((a, b) => a.posInCand - b.posInCand);
    const m = sortedByCand.length;
    const dpWeight = sortedByCand.map((item) => item.weight);
    let bestInOrderWeight = 0;

    for (let i = 0; i < m; i++) {
      for (let j = 0; j < i; j++) {
        if (sortedByCand[j].unitIdx < sortedByCand[i].unitIdx) {
          dpWeight[i] = Math.max(dpWeight[i], dpWeight[j] + sortedByCand[i].weight);
        }
      }
      bestInOrderWeight = Math.max(bestInOrderWeight, dpWeight[i]);
    }

    // If only a single trivial trailing word like '해' matched, cap order credit proportionally
    const singleUnitPenalty =
      matchedPositions.length === 1 && targetUnits.length > 1 ? 0.45 : 1.0;
    orderScore = round1(25 * (bestInOrderWeight / totalTargetChars) * singleUnitPenalty);
  }

  // 3. 조사·어미·음절 정확도 (15점)
  const targetBound = extractBoundaryMap(target);
  const candBound = extractBoundaryMap(cand);

  const charLcs = lcsLength(targetBound.chars, candBound.chars);
  const maxChars = Math.max(1, targetBound.chars.length, candBound.chars.length);
  const syllableSim = charLcs / maxChars;

  let particleRatio = syllableSim;
  if (targetExtracted.particles.length > 0) {
    const remainingCandParticles = [...candExtracted.particles];
    let hitParticles = 0;
    for (const tp of targetExtracted.particles) {
      const idx = remainingCandParticles.indexOf(tp);
      if (idx !== -1) {
        hitParticles++;
        remainingCandParticles.splice(idx, 1);
      } else if (candBound.chars.includes(tp)) {
        hitParticles += 0.5;
      }
    }
    particleRatio = 0.45 * (hitParticles / targetExtracted.particles.length) + 0.55 * syllableSim;
  }
  const particleScore = round1(15 * Math.min(1, particleRatio));

  // 4. 띄어쓰기 정확도 (15점)
  let spacingScore = 0;
  if (targetBound.chars === candBound.chars) {
    // Identical non-space characters! Compare every boundary directly.
    const totalBounds = targetBound.spaceAfter.length;
    if (totalBounds === 0) {
      spacingScore = 15;
    } else {
      let exactBounds = 0;
      let missedRequiredSpaces = 0;
      let extraSpaces = 0;
      const requiredSpaces = targetBound.spaceAfter.filter(Boolean).length;

      for (let i = 0; i < totalBounds; i++) {
        if (targetBound.spaceAfter[i] === candBound.spaceAfter[i]) {
          exactBounds++;
        } else if (targetBound.spaceAfter[i] && !candBound.spaceAfter[i]) {
          missedRequiredSpaces++;
        } else {
          extraSpaces++;
        }
      }
      const boundAcc = exactBounds / totalBounds;
      const missingPenalty =
        requiredSpaces > 0 ? (missedRequiredSpaces / requiredSpaces) * 0.35 : 0;
      const extraPenalty = extraSpaces * 0.22;
      const ratio = Math.max(0.15, Math.min(1, boundAcc * 0.85 + 0.15 - missingPenalty - extraPenalty));
      spacingScore = round1(15 * ratio);
    }
  } else {
    // Partial/different characters: evaluate bigram boundary agreement scaled by syllable similarity
    const targetBigrams = new Map<string, boolean>();
    for (let i = 0; i < targetBound.chars.length - 1; i++) {
      targetBigrams.set(targetBound.chars.slice(i, i + 2), targetBound.spaceAfter[i]);
    }
    let matchedBigrams = 0;
    let agreedSpaceBigrams = 0;
    for (let i = 0; i < candBound.chars.length - 1; i++) {
      const bg = candBound.chars.slice(i, i + 2);
      if (targetBigrams.has(bg)) {
        matchedBigrams++;
        if (targetBigrams.get(bg) === candBound.spaceAfter[i]) {
          agreedSpaceBigrams++;
        }
      }
    }
    const bigramAgreement =
      matchedBigrams > 0 ? agreedSpaceBigrams / matchedBigrams : 0.3;
    const targetSpaceCount = targetBound.spaceAfter.filter(Boolean).length;
    const candSpaceCount = candBound.spaceAfter.filter(Boolean).length;
    const countDiffPenalty = Math.max(0, 1 - Math.abs(targetSpaceCount - candSpaceCount) * 0.18);

    spacingScore = round1(
      15 * syllableSim * (0.65 * bigramAgreement + 0.35 * countDiffPenalty)
    );
  }

  const total = round1(
    Math.min(100, keywordScore + orderScore + particleScore + spacingScore)
  );

  return {
    total,
    keywordScore,
    orderScore,
    particleScore,
    spacingScore,
    matchedKeywords,
  };
}

export function computeRankedMottos(
  participants: ParticipantRecord[],
  officialAnswer: string
): RankedMottoEntry[] {
  const entries = participants
    .filter((p) => p.motto && p.motto.rawText.trim().length > 0)
    .map((p) => {
      const motto = p.motto!;
      const score = scoreMotto(motto.rawText, officialAnswer);
      return {
        rank: 0,
        isTied: false,
        participantId: p.id,
        department: p.department,
        name: p.name,
        mottoText: stripYearPrefix(motto.rawText),
        submittedAt: motto.submittedAt,
        score,
        likes: motto.likes || 0,
        pastorStarred: Boolean(motto.pastorStarred),
        specialAwarded: Boolean(motto.specialAwarded),
        calledOnStage: Boolean(motto.calledOnStage),
        absentOnStage: Boolean(motto.absentOnStage),
      };
    });

  // Sort by score DESC, then earlier submittedAt ASC
  entries.sort((a, b) => {
    if (b.score.total !== a.score.total) {
      return b.score.total - a.score.total;
    }
    return new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime();
  });

  // Assign standard competition ranks (1, 2, 2, 4...) and mark ties
  for (let i = 0; i < entries.length; i++) {
    if (i > 0 && entries[i].score.total === entries[i - 1].score.total) {
      entries[i].rank = entries[i - 1].rank;
      entries[i].isTied = true;
      entries[i - 1].isTied = true;
    } else {
      entries[i].rank = i + 1;
    }
  }

  return entries;
}
