const MAX_PARTICIPANT_BYTES = 16384;
const MAX_LEASE_BYTES = 4096;
const MAX_AUDIO_CHUNK_B64_CHARS = 750000; // ~550KB raw binary per chunk (safely under D1 1MB row cap)
const MEM_CACHE_TTL_MS = 1500;

let memSnapshot = null; // { json: string, etag: string, at: number }
let inFlightSnapshot = null;

const BASE_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, X-Admin-Passcode, If-None-Match",
  "Access-Control-Expose-Headers": "ETag",
  "Access-Control-Max-Age": "86400",
};

const DEFAULT_STAFF_ROSTER = {
  adminName: "정지남",
  adminPhoneLast4: "9444",
  pastorName: "강사님",
  pastorPhoneLast4: "1231",
  mcName: "사회자",
  mcPhoneLast4: "2026",
  judges: [
    { id: "judge-1", name: "심사위원1", phoneLast4: "1001", roleLabel: "심사위원장" },
    { id: "judge-2", name: "심사위원2", phoneLast4: "1002", roleLabel: "심사위원" },
    { id: "judge-3", name: "심사위원3", phoneLast4: "1003", roleLabel: "심사위원" },
    { id: "judge-4", name: "심사위원4", phoneLast4: "1004", roleLabel: "심사위원" },
  ],
};

const DEFAULT_REMOTE_STATE = {
  cueIndex: 1,
  bgmVolume: 0.85,
  bgmDissolveMuted: false,
  awardCutoffCount: 3,
  empathyCutoffCount: 3,
  streamPaused: false,
  actionSeq: 0,
  backdropOverlayOn: false,
  activeAudioSlotId: null,
  audioAction: "IDLE",
  audioActionSeq: 0,
  audioDucked: false,
  completedCueIds: [],
  talentVotingLocked: false,
  updatedAt: 0,
};

function normalizeKoreanName(raw) {
  return String(raw || "")
    .trim()
    .replace(/\s+/g, "")
    .toUpperCase();
}

function computeEtag(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return '"' + str.length + "-" + (h >>> 0).toString(36) + '"';
}

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeStrEqual(aStr, bStr) {
  const enc = new TextEncoder();
  const a = enc.encode(String(aStr || ""));
  const b = enc.encode(String(bStr || ""));
  if (a.byteLength !== b.byteLength || a.byteLength === 0) return false;
  return crypto.subtle.timingSafeEqual(a, b);
}

function base64ToUint8Array(b64) {
  const binary = atob(b64);
  const len = binary.length;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function invalidateIsolateCache() {
  memSnapshot = null;
}

function purgeEdgeSnapshot(ctx) {
  if (ctx && ctx.cache && typeof ctx.cache.purge === "function") {
    ctx.waitUntil(
      ctx.cache.purge({ tags: ["zion-snapshot"] }).catch(() => {})
    );
  }
}

function jsonRes(obj, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      ...BASE_CORS,
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      ...extraHeaders,
    },
  });
}

function isAuthorizedAdmin(request, env) {
  const provided = request.headers.get("X-Admin-Passcode") || "";
  const expected = env && env.ADMIN_PASSCODE ? String(env.ADMIN_PASSCODE) : "";
  if (!provided || !expected) return false;
  return timingSafeStrEqual(provided, expected);
}

async function loadRemoteState(env) {
  const row = await env.DB.prepare("SELECT data FROM kv_state WHERE k = 'remote_state'").first();
  if (row && row.data) {
    try {
      const parsed = JSON.parse(row.data);
      return {
        ...DEFAULT_REMOTE_STATE,
        ...parsed,
        completedCueIds: Array.isArray(parsed.completedCueIds) ? parsed.completedCueIds : [],
      };
    } catch {}
  }
  return { ...DEFAULT_REMOTE_STATE };
}

async function saveRemoteState(env, nextState) {
  const normalized = {
    ...DEFAULT_REMOTE_STATE,
    ...nextState,
    completedCueIds: Array.isArray(nextState.completedCueIds) ? nextState.completedCueIds : [],
    updatedAt: Date.now(),
  };
  await env.DB.prepare(
    "INSERT INTO kv_state (k, data, updated_at) VALUES ('remote_state', ?, ?) ON CONFLICT(k) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at"
  )
    .bind(JSON.stringify(normalized), normalized.updatedAt)
    .run();
  return normalized;
}

async function loadAudioCatalog(env, origin) {
  const res = await env.DB.prepare(
    "SELECT slot_id, file_name, mime_type, byte_size, chunk_count, updated_at FROM cue_audio_meta"
  ).all();
  const catalog = {};
  for (const r of res.results || []) {
    catalog[r.slot_id] = {
      slotId: r.slot_id,
      fileName: r.file_name,
      mimeType: r.mime_type,
      byteSize: r.byte_size,
      chunkCount: r.chunk_count,
      updatedAt: r.updated_at,
      url: `${origin}/zion2026/audio/${encodeURIComponent(r.slot_id)}?v=${r.updated_at}`,
    };
  }
  return catalog;
}

async function loadStaffRoster(env) {
  const row = await env.DB.prepare("SELECT data FROM kv_state WHERE k = 'staff_roster'").first();
  if (row && row.data) {
    try {
      const parsed = JSON.parse(row.data);
      return {
        ...DEFAULT_STAFF_ROSTER,
        ...parsed,
        judges: Array.isArray(parsed.judges) ? parsed.judges : DEFAULT_STAFF_ROSTER.judges,
      };
    } catch {}
  }
  return DEFAULT_STAFF_ROSTER;
}

async function computeRosterHashes(roster) {
  const pairs = [];
  const addPair = (name, phoneLast4) => {
    const n = normalizeKoreanName(name);
    const p = String(phoneLast4 || "").trim();
    if (n.length >= 2 && /^\d{4}$/.test(p)) {
      pairs.push(`zion2026:${n}:${p}`);
    }
  };
  addPair(roster.adminName || "정지남", roster.adminPhoneLast4 || "9444");
  addPair("관리자", roster.adminPhoneLast4 || "9444");
  addPair(roster.pastorName || "강사님", roster.pastorPhoneLast4 || "1231");
  addPair("강사님", roster.pastorPhoneLast4 || "1231");
  addPair(roster.mcName || "사회자", roster.mcPhoneLast4 || "2026");
  addPair("사회자", roster.mcPhoneLast4 || "2026");
  for (const j of roster.judges || []) {
    addPair(j.name, j.phoneLast4);
  }
  const unique = Array.from(new Set(pairs));
  return Promise.all(unique.map((s) => sha256Hex(s)));
}

function matchStaffAccount(roster, nameInput, phoneLast4Input) {
  const cleanName = normalizeKoreanName(nameInput);
  const cleanLast4 = String(phoneLast4Input || "").trim();
  if (cleanName.length < 2 || !/^\d{4}$/.test(cleanLast4)) return null;

  const adminName = normalizeKoreanName(roster.adminName || "정지남");
  const adminPhone = String(roster.adminPhoneLast4 || "9444").trim();
  if ((cleanName === "관리자" || cleanName === adminName) && cleanLast4 === adminPhone) {
    return {
      roleType: "ADMIN",
      accountKey: "ADMIN:MASTER",
      displayName: roster.adminName || "정지남",
    };
  }

  const pastorName = normalizeKoreanName(roster.pastorName || "강사님");
  const pastorPhone = String(roster.pastorPhoneLast4 || "1231").trim();
  if ((cleanName === "강사님" || cleanName === pastorName) && cleanLast4 === pastorPhone) {
    return {
      roleType: "PASTOR",
      accountKey: "PASTOR:MASTER",
      displayName: roster.pastorName || "강사님",
    };
  }

  const mcName = normalizeKoreanName(roster.mcName || "사회자");
  const mcPhone = String(roster.mcPhoneLast4 || "2026").trim();
  if ((cleanName === "사회자" || cleanName === mcName) && cleanLast4 === mcPhone) {
    return {
      roleType: "MC",
      accountKey: "MC:MASTER",
      displayName: roster.mcName || "사회자",
    };
  }

  for (const j of roster.judges || []) {
    if (normalizeKoreanName(j.name) === cleanName && String(j.phoneLast4 || "").trim() === cleanLast4) {
      return {
        roleType: "JUDGE",
        accountKey: `JUDGE:${j.id}`,
        displayName: j.name,
        judge: j,
      };
    }
  }
  return null;
}

async function loadSnapshotFromD1(env) {
  const [pRes, jRes, lRes, tRes, pinRes, dispRes, rosterRow] = await env.DB.batch([
    env.DB.prepare("SELECT id, data FROM participants ORDER BY updated_at DESC"),
    env.DB.prepare("SELECT id, data FROM judge_scores"),
    env.DB.prepare("SELECT account_key, data FROM security_leases"),
    env.DB.prepare("SELECT id, data FROM takeover_requests ORDER BY updated_at DESC LIMIT 100"),
    env.DB.prepare("SELECT account_key FROM staff_pins"),
    env.DB.prepare("SELECT id, data FROM disputes ORDER BY updated_at DESC LIMIT 100"),
    env.DB.prepare("SELECT data FROM kv_state WHERE k = 'staff_roster'"),
  ]);

  const participants = {};
  for (const r of pRes.results || []) {
    try { participants[r.id] = JSON.parse(r.data); } catch {}
  }

  const judgeScores = {};
  for (const r of jRes.results || []) {
    try { judgeScores[r.id] = JSON.parse(r.data); } catch {}
  }

  const activeLeases = {};
  for (const r of lRes.results || []) {
    try { activeLeases[r.account_key] = JSON.parse(r.data); } catch {}
  }

  const takeoverRequests = [];
  for (const r of tRes.results || []) {
    try { takeoverRequests.push(JSON.parse(r.data)); } catch {}
  }

  const staffPinSet = {};
  for (const r of pinRes.results || []) {
    if (r.account_key) staffPinSet[r.account_key] = true;
  }

  const disputes = [];
  for (const r of dispRes.results || []) {
    try { disputes.push(JSON.parse(r.data)); } catch {}
  }

  let roster = DEFAULT_STAFF_ROSTER;
  if (rosterRow.results && rosterRow.results[0] && rosterRow.results[0].data) {
    try {
      const parsed = JSON.parse(rosterRow.results[0].data);
      roster = {
        ...DEFAULT_STAFF_ROSTER,
        ...parsed,
        judges: Array.isArray(parsed.judges) ? parsed.judges : DEFAULT_STAFF_ROSTER.judges,
      };
    } catch {}
  }
  const staffRosterHashes = await computeRosterHashes(roster);

  const json = JSON.stringify({
    participants,
    judgeScores,
    security: { activeLeases, takeoverRequests },
    disputes,
    staffPinSet,
    staffRosterHashes,
  });
  const etag = computeEtag(json);
  const snap = { json, etag, at: Date.now() };
  memSnapshot = snap;
  return snap;
}

async function getCoalescedSnapshot(env) {
  const now = Date.now();
  if (memSnapshot && now - memSnapshot.at < MEM_CACHE_TTL_MS) {
    return memSnapshot;
  }
  if (!inFlightSnapshot) {
    inFlightSnapshot = loadSnapshotFromD1(env).finally(() => {
      inFlightSnapshot = null;
    });
  }
  return inFlightSnapshot;
}

function mergeParticipantRecords(existing, incoming, isAdmin) {
  if (!existing) return incoming;
  const merged = {
    ...existing,
    ...incoming,
    createdAt: existing.createdAt || incoming.createdAt,
  };

  if (existing.message && !incoming.message) {
    merged.message = existing.message;
  } else if (existing.message && incoming.message && !isAdmin) {
    merged.message = {
      ...existing.message,
      ...incoming.message,
      editedText: existing.message.editedText,
      hidden: existing.message.hidden,
      featured: existing.message.featured,
    };
  }

  if (existing.motto && !incoming.motto) {
    merged.motto = existing.motto;
  } else if (existing.motto && incoming.motto) {
    if (!isAdmin) {
      merged.motto = {
        ...existing.motto,
        ...incoming.motto,
        likes: existing.motto.likes || incoming.motto.likes || 0,
        likedByMe: false,
        pastorStarred: existing.motto.pastorStarred,
        specialAwarded: existing.motto.specialAwarded,
        calledOnStage: existing.motto.calledOnStage,
        absentOnStage: existing.motto.absentOnStage,
      };
    } else {
      merged.motto = {
        ...existing.motto,
        ...incoming.motto,
        likes:
          typeof existing.motto.likes === "number"
            ? existing.motto.likes
            : incoming.motto.likes || 0,
        likedByMe: false,
      };
    }
  } else if (merged.motto) {
    merged.motto = { ...merged.motto, likedByMe: false };
  }

  return merged;
}

const DEFAULT_CUE_SHEET = [
  { id: "cue-01-standby", orderNo: "01", timeHint: "20:00~21:00", category: "PRE", title: "장내 정리 및 입장 대기", subtitle: "한마디 등불월 송출 · 로비 포토존 · 착석 안내", stageNotes: "1열 성도님 라이트봉 협조 안내 · 입장 BGM", audioSlotId: "bgm_entrance", audioLabel: "입장 대기 BGM", projectorJumpType: "LANTERN_WALL", projectorJumpIndex: 2 },
  { id: "cue-02-opening-rec", orderNo: "02", timeHint: "21:00~21:15", category: "OPENING", title: "오프닝 · 아이스브레이킹 · 레크리에이션", subtitle: "사회자 성찬(농부)·민아(천사) 양손 미러볼 2봉 · 이 사람은 누구일까요? 퀴즈·상품", stageNotes: "무선마이크 2대 · 퀴즈 PPT 송출 · 상품 증정", lightBadge: "✨ MC 양손 2봉", audioSlotId: "bgm_opening_rec", audioLabel: "오프닝 · 레크 음악" },
  { id: "cue-03-monk-congrats", orderNo: "03", timeHint: "레크 직후", category: "CONGRATS", title: "★ 스님 축사", subtitle: "내빈 스님 등단 및 신 43년 시온의 밤 축사 말씀", stageNotes: "단상 마이크 / 따뜻한 무대 조명 · 등퇴장 박수 유도", lightBadge: "🙏 축사", audioSlotId: "bgm_monk_congrats", audioLabel: "스님 축사 등·퇴장 BGM" },
  { id: "cue-04-perf-1-children", orderNo: "04", timeHint: "공연 ①", category: "PERFORMANCE", title: "① 유년회 — (가제) 나로부터 시작되리", subtitle: "수화 · 율동 (약 10명) + 퇴장 후 MC 핀조명 1분 30초 멘트", stageNotes: "🟡 노랑 봉 ON 입장→1열 전달→공연→ON 퇴장 → MC 핀조명 ON/OFF", lightBadge: "🟡 노랑 빛", audioSlotId: "perf_1_children", audioLabel: "① 유년회 공연 음원" },
  { id: "cue-05-perf-2-women", orderNo: "05", timeHint: "공연 ②", category: "PERFORMANCE", title: "② 부녀회 — God's Showman (This is Me)", subtitle: "쇼 콰이어 · 라이브·랩·댄스 (20명) + 퇴장 후 MC 핀조명 1분 30초 멘트", stageNotes: "🩷 핑크 봉 ON 입장→1열 전달→무선마이크 5대·영상암전→ON 퇴장", lightBadge: "🩷 핑크 빛", audioSlotId: "perf_2_women", audioLabel: "② 부녀회 공연 음원" },
  { id: "cue-06-perf-3-theology", orderNo: "06", timeHint: "공연 ③", category: "PERFORMANCE", title: "③ 신학부 — 하나된 우리, 승리의 신천지", subtitle: "춤 · 차력 퍼포먼스 (15~18명) + 퇴장 후 MC 핀조명 1분 30초 멘트(전자칠판 세팅)", stageNotes: "🟣 보라 봉 ON 입장→1열 전달→마이크 없음→ON 퇴장", lightBadge: "🟣 보라 빛", audioSlotId: "perf_3_theology", audioLabel: "③ 신학부 공연 음원" },
  { id: "cue-07-perf-4-students", orderNo: "07", timeHint: "공연 ④", category: "PERFORMANCE", title: "④ 학생회 — 나 사실 신천지야 (S-POP)", subtitle: "연극 · 인터뷰 · 찬양 (21명) + 퇴장 후 MC 핀조명 1분 30초 멘트", stageNotes: "🟢 초록 봉 ON 입장→1열 전달→무선마이크 4대·전자칠판·영상→ON 퇴장", lightBadge: "🟢 초록 빛", audioSlotId: "perf_4_students", audioLabel: "④ 학생회 공연 음원" },
  { id: "cue-08-perf-5-youth", orderNo: "08", timeHint: "공연 ⑤", category: "PERFORMANCE", title: "⑤ 청년회 — 전도냐! 신앙관리냐!", subtitle: "콩트 · 춤 (약 12명) + 퇴장 후 MC 핀조명 1분 30초 멘트", stageNotes: "🔵 파랑 봉 ON 입장→1열 전달→무선마이크→ON 퇴장", lightBadge: "🔵 파랑 빛", audioSlotId: "perf_5_youth", audioLabel: "⑤ 청년회 공연 음원" },
  { id: "cue-09-perf-6-seniors", orderNo: "09", timeHint: "공연 ⑥", category: "PERFORMANCE", title: "⑥ 중진 — 함께 달려간다 (합심 거제)", subtitle: "치어리딩 응원 (담임강사님 외 10명 · 1회 공연)", stageNotes: "🔴 빨강 봉 ON 입장→1열 전달→가사자막 송출→ON 퇴장(상자 6번 수거)", lightBadge: "🔴 빨강 빛", audioSlotId: "perf_6_seniors", audioLabel: "⑥ 중진 공연 음원" },
  { id: "cue-10-lightbox-vision", orderNo: "10", timeHint: "피날레", category: "FINALE", title: "★ 6구 빛 모으기 퍼포먼스 → 비전영상", subtitle: "MC 6구 빛 상자 뚜껑 오픈 → 의미 선포 → 뚜껑 닫힘과 동시 완전 암전 & 28컷 비전영상", stageNotes: "MC 핀조명 · 상자 클로즈업 → 뚜껑 닫히면 즉시 암전 & 비전영상 송출", lightBadge: "📦 6구 빛 상자", audioSlotId: "bgm_lightbox", audioLabel: "빛 모으기 감동 BGM" },
  { id: "cue-11-pastor-letter", orderNo: "11", timeHint: "편지 낭독", category: "FINALE", title: "담임강사님 편지 낭독 (★ 심사 최종 마감!)", subtitle: "강사님 등단·편지 낭독 (마친 후 무대 앞에 그대로 서 계심!) · 방송실 심사 마감", stageNotes: "편지 낭독 중 [장기자랑 심사 최종 마감] 눌러 자동 집계 완료!", audioSlotId: "bgm_pastor_letter", audioLabel: "편지 낭독 잔잔한 BGM", specialAction: "LOCK_TALENT_VOTING" },
  { id: "cue-12-talent-award", orderNo: "12", timeHint: "공연 시상", category: "AWARD", title: "장기자랑 시상식 (부문상 → 대상 거제 플라잉상)", subtitle: "강사님 무대 앞 대기 · 의전 1~2명 트레이 전달 · 부문상 선 수여 후 3D 트로피 대상", stageNotes: "송출화면 [장기자랑 시상] 전환 · 투명 시상 자막(.mov) 송출", audioSlotId: "bgm_talent_award", audioLabel: "장기자랑 시상 BGM / 팡파르", projectorJumpType: "TALENT_INTRO_VIDEO", projectorJumpIndex: 3 },
  { id: "cue-14-pastor-review", orderNo: "13", timeHint: "총평", category: "CLOSING", title: "담임강사님 총평 말씀", subtitle: "장기자랑 시상 직후 강사님 그대로 서 계신 상태에서 새해 비전·총평 말씀 연속 진행", stageNotes: "따뜻한 무대 조명 · 강사님 무선마이크 유지", audioSlotId: "bgm_pastor_review", audioLabel: "강사님 총평 마무리 BGM" },
  { id: "cue-15-photocard-guide", orderNo: "14", timeHint: "기념품 안내", category: "CLOSING", title: "문화부 총무 기념품(양면 포토카드) 소개 · 사용법", subtitle: "전 성도 착석 상태에서 양면 포토카드(총회장님·담임강사님 말씀) 소개 및 사용법 안내", stageNotes: "포토카드 안내 화면 · 무선마이크 1대", audioSlotId: "bgm_photocard", audioLabel: "기념품 안내 BGM" },
  { id: "cue-16-closing", orderNo: "15", timeHint: "시온의 밤 클로징", category: "CLOSING", title: "사회자 클로징 (포토카드 수령 · 떡국 · 포토존 안내)", subtitle: "시온의 밤 본행사 마무리 · 문 앞 1인 1장 포토카드 수령 · 떡국 식사 · 로비 포토존 안내", stageNotes: "출구 스태프 포토카드 배부 대기 · 클로징/퇴장 BGM", audioSlotId: "bgm_closing", audioLabel: "클로징 · 퇴장 BGM", projectorJumpType: "GRAND_ENDING", projectorJumpIndex: 20 },
  { id: "cue-13-motto-award", orderNo: "16", timeHint: "송구영신예배 후", category: "AWARD", afterWatchNight: true, title: "[송구영신예배 후] 신 44년 표어 · 공감 시상", subtitle: "공식 표어 발표 이후 진행 · 하늘과 통했상(1~3위) + 우리 마음 통했상(공감 1~3위 · 중복 제외)", stageNotes: "송구영신예배 종료 후 공식 표어 입력·확정 → [표어 시상 / 공감상] 전환 · 현장 불참 즉시 당김", lightBadge: "🌙 송구영신 후", audioSlotId: "bgm_motto_award", audioLabel: "표어 · 공감 시상 BGM", projectorJumpType: "AWARD_INTRO_VIDEO", projectorJumpIndex: 10 },
];

const DEFAULT_QUICK_JUMPS = [
  { label: "대기", cueIndex: 0 },
  { label: "등불월", cueIndex: 2 },
  { label: "공연시상", cueIndex: 3 },
  { label: "표어시상", cueIndex: 10 },
  { label: "공감상", cueIndex: 15 },
  { label: "엔딩", cueIndex: 20 },
];

const DEFAULT_SLIDE_DECK = [
  { index: 0, type: "PRE_OPEN_WAITING", label: "06:00 오픈 전 카운트다운 대기화면", summary: "오픈 카운트다운 + 사전 참여 QR" },
  { index: 1, type: "OPENING_WALLPAPER", label: "06:00 오픈 배경 · QR · 마감 타이머", summary: "실시간 참여 성도 수 + QR 스캔 안내" },
  { index: 2, type: "LANTERN_WALL", label: "실시간 한마디 등불월 (본당 기본 송출)", summary: "성도 한마디 3열 파노라마 + 신규 도착 등불" },
  { index: 3, type: "TALENT_INTRO_VIDEO", label: "🎬 장기자랑 시상 13초 오프닝 영상", summary: "하나 된 마음, 함께 날다 + 거제 플라잉상 티저" },
  { index: 4, type: "TALENT_CATEGORY_WINNER", label: "공연 부문상 1: ✨ 말씀이 살아있상", summary: "신앙성 메시지 부문 수상 발표" },
  { index: 5, type: "TALENT_CATEGORY_WINNER", label: "공연 부문상 2: 🎯 칼군무 칼하모니상", summary: "무대 완성도 부문 수상 발표" },
  { index: 6, type: "TALENT_CATEGORY_WINNER", label: "공연 부문상 3: 🥹 눈물샘 주의보상", summary: "감동 · 울림 부문 수상 발표" },
  { index: 7, type: "TALENT_CATEGORY_WINNER", label: "공연 부문상 4: 🤣 배꼽 실종 주의상", summary: "재미 · 호응 부문 수상 발표" },
  { index: 8, type: "TALENT_CATEGORY_WINNER", label: "공연 부문상 5: 🤝 찰떡궁합 원팀상", summary: "합심 · 하나 됨 부문 수상 발표" },
  { index: 9, type: "TALENT_GRAND_WINNER", label: "🏆 공연 대상: 거제 플라잉상 대공개!", summary: "심사위원 종합 1위 대상 · 3D 스페셜 트로피" },
  { index: 10, type: "AWARD_INTRO_VIDEO", label: "🎬 신천지 표어 시상 10초 오프닝 영상", summary: "송구영신예배 후 신 44년 표어 시상 오프닝" },
  { index: 11, type: "AWARD_STANDBY", label: "신 44년 신천지 공식 표어 대공개", summary: "공식 표어 선언 및 발표 대기 화면" },
  { index: 12, type: "AWARD_WINNER", label: "🔮 1위 하늘과 통했상 추첨·발표", summary: "공식 표어 최우수 적중 1위 수상 발표" },
  { index: 13, type: "AWARD_WINNER", label: "🥈 본상 2위 추첨·발표", summary: "공식 표어 적중 2위 수상 발표" },
  { index: 14, type: "AWARD_WINNER", label: "🥉 본상 3위 추첨·발표", summary: "공식 표어 적중 3위 수상 발표" },
  { index: 15, type: "RACE_STANDBY", label: "💓 우리 마음 통했상 타이틀", summary: "성도 실시간 공감(❤️) 100% 순위 시상 오프닝" },
  { index: 16, type: "RACE_LIVE", label: "💓 우리 마음 통했상 득표 레이스", summary: "0% → 100% 성도 공감 실시간 랭킹 레이스" },
  { index: 17, type: "RACE_SPOTLIGHT", label: "💓 우리 마음 통했상 TOP 1", summary: "성도 공감 1위 표어 스포트라이트" },
  { index: 18, type: "RACE_SPOTLIGHT", label: "💓 우리 마음 통했상 TOP 2", summary: "성도 공감 2위 표어 스포트라이트" },
  { index: 19, type: "RACE_SPOTLIGHT", label: "💓 우리 마음 통했상 TOP 3", summary: "성도 공감 3위 표어 스포트라이트" },
  { index: 20, type: "GRAND_ENDING", label: "✨ 신 44년 신천지 공식 표어 엔딩", summary: "공식 표어 피날레 + 함께 달려간다 BGM" },
];

function buildSlideStatus(remoteState) {
  const total = DEFAULT_SLIDE_DECK.length;
  const safeIdx = Math.min(Math.max(0, Number(remoteState?.cueIndex) || 0), total - 1);
  const cur = DEFAULT_SLIDE_DECK[safeIdx];
  const nxt = safeIdx + 1 < total ? DEFAULT_SLIDE_DECK[safeIdx + 1] : null;
  return {
    slideDeck: DEFAULT_SLIDE_DECK,
    currentSlide: {
      index: safeIdx,
      number: safeIdx + 1,
      total,
      type: cur.type,
      label: cur.label,
      summary: cur.summary,
      isBackdropCovering: Boolean(remoteState?.backdropOverlayOn),
    },
    nextSlide: nxt
      ? { index: nxt.index, number: nxt.index + 1, type: nxt.type, label: nxt.label, summary: nxt.summary }
      : null,
  };
}

async function loadCueSheet(env) {
  try {
    const row = await env.DB.prepare("SELECT value FROM kv_state WHERE key = 'cue_sheet_override'").first();
    if (row?.value) {
      const parsed = JSON.parse(row.value);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_CUE_SHEET;
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: BASE_CORS });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");

    try {
      // 1) Coalesced + Edge-Cached Snapshot GET (/zion2026.json)
      if (request.method === "GET" && (path === "/zion2026.json" || path === "/api/zion2026.json")) {
        const snap = await getCoalescedSnapshot(env);
        const edgeCacheHeaders = {
          ...BASE_CORS,
          "Cache-Control": "public, max-age=1, s-maxage=2, stale-while-revalidate=3",
          "CDN-Cache-Control": "public, max-age=2, stale-while-revalidate=3",
          "Cache-Tag": "zion-snapshot",
          ETag: snap.etag,
        };

        const inm = request.headers.get("If-None-Match");
        if (inm && inm === snap.etag) {
          return new Response(null, { status: 304, headers: edgeCacheHeaders });
        }

        return new Response(snap.json, {
          status: 200,
          headers: {
            ...edgeCacheHeaders,
            "Content-Type": "application/json; charset=utf-8",
          },
        });
      }

      // =====================================================================
      // 1-A) LIVE STUDIO REMOTE CONTROL & PICKLE MINI-APP SYNC API
      //      - GET  /zion2026/remote.json           (fast 1s no-store state for 1번/2번 모니터 & 폰 & 피클)
      //      - PUT  /zion2026/remote.json           (Admin full/partial state patch)
      //      - POST /zion2026/remote/command.json   (Atomic 1-call command for Pickle Mini-App & Phone!)
      // =====================================================================
      if (path === "/zion2026/remote.json" && request.method === "GET") {
        const [remoteState, audioCatalog, cueSheet, dispRes] = await Promise.all([
          loadRemoteState(env),
          loadAudioCatalog(env, url.origin),
          loadCueSheet(env),
          env.DB.prepare("SELECT data FROM disputes ORDER BY updated_at DESC LIMIT 50").all(),
        ]);
        const openDisputes = [];
        for (const r of dispRes.results || []) {
          try {
            const d = JSON.parse(r.data);
            if (!d.resolved) openDisputes.push(d);
          } catch {}
        }
        return jsonRes({
          ok: true,
          remoteState,
          audioCatalog,
          cueSheet,
          quickJumps: DEFAULT_QUICK_JUMPS,
          ...buildSlideStatus(remoteState),
          openDisputes,
          serverTime: Date.now(),
        });
      }

      if (path === "/zion2026/cue-sheet.json" && request.method === "GET") {
        const cueSheet = await loadCueSheet(env);
        return jsonRes({ ok: true, cueSheet, quickJumps: DEFAULT_QUICK_JUMPS, serverTime: Date.now() });
      }

      if (path === "/zion2026/cue-sheet.json" && request.method === "PUT") {
        if (!isAuthorizedAdmin(request, env)) return jsonRes({ error: "Unauthorized" }, 403);
        const body = await request.json().catch(() => null);
        const items = Array.isArray(body) ? body : Array.isArray(body?.cueSheet) ? body.cueSheet : null;
        if (!items) return jsonRes({ error: "cueSheet array required" }, 400);
        await env.DB.prepare(
          "INSERT INTO kv_state (key, value, updated_at) VALUES ('cue_sheet_override', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
        )
          .bind(JSON.stringify(items), Date.now())
          .run();
        return jsonRes({ ok: true, cueSheet: items });
      }

      if (path === "/zion2026/remote.json" && request.method === "PUT") {
        if (!isAuthorizedAdmin(request, env)) return jsonRes({ error: "Unauthorized" }, 403);
        const patch = await request.json().catch(() => null);
        if (!patch || typeof patch !== "object") return jsonRes({ error: "Invalid payload" }, 400);
        const current = await loadRemoteState(env);
        const saved = await saveRemoteState(env, { ...current, ...patch });
        return jsonRes({ ok: true, remoteState: saved });
      }

      if (path === "/zion2026/remote/command.json" && request.method === "POST") {
        if (!isAuthorizedAdmin(request, env)) return jsonRes({ error: "Unauthorized" }, 403);
        const body = await request.json().catch(() => ({}));
        const cmd = String(body.cmd || "").toUpperCase();
        const cur = await loadRemoteState(env);
        let next = { ...cur };

        if (cmd === "TOGGLE_BACKDROP") {
          next.backdropOverlayOn = !cur.backdropOverlayOn;
        } else if (cmd === "SET_BACKDROP") {
          next.backdropOverlayOn = Boolean(body.on);
        } else if (cmd === "TOGGLE_AUDIO") {
          const slotId = String(body.slotId || "").trim();
          if (!slotId) return jsonRes({ error: "slotId required" }, 400);
          if (cur.activeAudioSlotId === slotId && cur.audioAction === "PLAY") {
            // Clicking same active audio button -> fade-out stop!
            next.activeAudioSlotId = null;
            next.audioAction = "FADE_STOP";
            next.audioActionSeq = (cur.audioActionSeq || 0) + 1;
          } else {
            next.activeAudioSlotId = slotId;
            next.audioAction = "PLAY";
            next.audioActionSeq = (cur.audioActionSeq || 0) + 1;
          }
        } else if (cmd === "STOP_AUDIO") {
          next.activeAudioSlotId = null;
          next.audioAction = "FADE_STOP";
          next.audioActionSeq = (cur.audioActionSeq || 0) + 1;
        } else if (cmd === "AUDIO_ENDED") {
          const slotId = String(body.slotId || "").trim();
          if (!slotId || cur.activeAudioSlotId === slotId) {
            next.activeAudioSlotId = null;
            next.audioAction = "IDLE";
          }
        } else if (cmd === "TOGGLE_CHECKPOINT") {
          const cueId = String(body.cueId || "").trim();
          if (!cueId) return jsonRes({ error: "cueId required" }, 400);
          const set = new Set(cur.completedCueIds || []);
          if (set.has(cueId)) set.delete(cueId);
          else set.add(cueId);
          next.completedCueIds = Array.from(set);
        } else if (cmd === "NEXT_SLIDE") {
          next.cueIndex = Math.max(0, (cur.cueIndex || 0) + 1);
        } else if (cmd === "PREV_SLIDE") {
          next.cueIndex = Math.max(0, (cur.cueIndex || 0) - 1);
        } else if (cmd === "SET_CUE_INDEX") {
          next.cueIndex = Math.max(0, Number(body.cueIndex) || 0);
        } else if (cmd === "SET_VOLUME") {
          const v = Number(body.volume);
          if (!Number.isNaN(v)) next.bgmVolume = Math.max(0, Math.min(1, v));
        } else if (cmd === "TOGGLE_MUTE") {
          next.bgmDissolveMuted = !cur.bgmDissolveMuted;
        } else if (cmd === "TOGGLE_UNDERBED") {
          next.audioDucked = !cur.audioDucked;
        } else if (cmd === "SET_UNDERBED") {
          next.audioDucked = Boolean(body.on);
        } else if (cmd === "LOCK_TALENT_VOTING") {
          next.talentVotingLocked = Boolean(body.locked ?? !cur.talentVotingLocked);
        } else {
          return jsonRes({ error: `Unknown command: ${cmd}` }, 400);
        }

        const saved = await saveRemoteState(env, next);
        return jsonRes({ ok: true, remoteState: saved, ...buildSlideStatus(saved) });
      }

      // =====================================================================
      // 1-A2) CHUNKED CUE AUDIO UPLOAD & EDGE-CACHED STREAMING API (D1-backed!)
      // =====================================================================
      if (path === "/zion2026/audio/list.json" && request.method === "GET") {
        const audioCatalog = await loadAudioCatalog(env, url.origin);
        return jsonRes({ ok: true, audioCatalog });
      }

      const mAudioChunk = path.match(/^\/zion2026\/audio\/([^/]+)\/chunk\/(\d+)$/);
      if (mAudioChunk && request.method === "PUT") {
        if (!isAuthorizedAdmin(request, env)) return jsonRes({ error: "Unauthorized" }, 403);
        const slotId = decodeURIComponent(mAudioChunk[1]);
        const chunkIndex = Number(mAudioChunk[2]);
        const body = await request.json().catch(() => null);
        if (!body || typeof body.dataB64 !== "string" || body.dataB64.length > MAX_AUDIO_CHUNK_B64_CHARS) {
          return jsonRes({ error: "Invalid audio chunk" }, 400);
        }
        await env.DB.prepare(
          "INSERT INTO cue_audio_chunks (slot_id, chunk_index, data_b64) VALUES (?, ?, ?) ON CONFLICT(slot_id, chunk_index) DO UPDATE SET data_b64 = excluded.data_b64"
        )
          .bind(slotId, chunkIndex, body.dataB64)
          .run();
        return jsonRes({ ok: true, slotId, chunkIndex });
      }

      const mAudioCommit = path.match(/^\/zion2026\/audio\/([^/]+)\/commit$/);
      if (mAudioCommit && request.method === "POST") {
        if (!isAuthorizedAdmin(request, env)) return jsonRes({ error: "Unauthorized" }, 403);
        const slotId = decodeURIComponent(mAudioCommit[1]);
        const body = await request.json().catch(() => null);
        if (!body || typeof body.fileName !== "string" || !Number.isInteger(body.chunkCount) || body.chunkCount < 1) {
          return jsonRes({ error: "Invalid audio commit metadata" }, 400);
        }
        const now = Date.now();
        await env.DB.batch([
          env.DB.prepare("DELETE FROM cue_audio_chunks WHERE slot_id = ? AND chunk_index >= ?").bind(
            slotId,
            body.chunkCount
          ),
          env.DB.prepare(
            "INSERT INTO cue_audio_meta (slot_id, file_name, mime_type, byte_size, chunk_count, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(slot_id) DO UPDATE SET file_name = excluded.file_name, mime_type = excluded.mime_type, byte_size = excluded.byte_size, chunk_count = excluded.chunk_count, updated_at = excluded.updated_at"
          ).bind(
            slotId,
            String(body.fileName).slice(0, 120),
            String(body.mimeType || "audio/mpeg").slice(0, 64),
            Number(body.byteSize) || 0,
            body.chunkCount,
            now
          ),
        ]);
        const audioUrl = `${url.origin}/zion2026/audio/${encodeURIComponent(slotId)}?v=${now}`;
        return jsonRes({ ok: true, slotId, updatedAt: now, url: audioUrl });
      }

      const mAudioFile = path.match(/^\/zion2026\/audio\/([^/]+)$/);
      if (mAudioFile && request.method === "DELETE") {
        if (!isAuthorizedAdmin(request, env)) return jsonRes({ error: "Unauthorized" }, 403);
        const slotId = decodeURIComponent(mAudioFile[1]);
        await env.DB.batch([
          env.DB.prepare("DELETE FROM cue_audio_meta WHERE slot_id = ?").bind(slotId),
          env.DB.prepare("DELETE FROM cue_audio_chunks WHERE slot_id = ?").bind(slotId),
        ]);
        return jsonRes({ ok: true, deleted: slotId });
      }

      if (mAudioFile && request.method === "GET") {
        const slotId = decodeURIComponent(mAudioFile[1]);
        const meta = await env.DB.prepare(
          "SELECT file_name, mime_type, byte_size, chunk_count, updated_at FROM cue_audio_meta WHERE slot_id = ?"
        )
          .bind(slotId)
          .first();
        if (!meta) return jsonRes({ error: "Audio not found" }, 404);

        const chunksRes = await env.DB.prepare(
          "SELECT chunk_index, data_b64 FROM cue_audio_chunks WHERE slot_id = ? ORDER BY chunk_index ASC"
        )
          .bind(slotId)
          .all();
        const parts = (chunksRes.results || []).map((r) => base64ToUint8Array(r.data_b64));
        const totalLen = parts.reduce((acc, p) => acc + p.byteLength, 0);
        const combined = new Uint8Array(totalLen);
        let offset = 0;
        for (const p of parts) {
          combined.set(p, offset);
          offset += p.byteLength;
        }

        const hasVersion = Boolean(url.searchParams.get("v"));
        return new Response(combined, {
          status: 200,
          headers: {
            ...BASE_CORS,
            "Content-Type": meta.mime_type || "audio/mpeg",
            "Content-Length": String(combined.byteLength),
            "Accept-Ranges": "bytes",
            "Cache-Control": hasVersion
              ? "public, max-age=31536000, immutable"
              : "public, max-age=10",
          },
        });
      }

      // 1-B) Staff & Judge Roster Lookup + 4-Digit PIN Setup / Verify
      if (path === "/zion2026/staff/roster.json" && request.method === "GET") {
        if (!isAuthorizedAdmin(request, env)) return jsonRes({ error: "Unauthorized" }, 403);
        const roster = await loadStaffRoster(env);
        const pinRows = await env.DB.prepare("SELECT account_key FROM staff_pins").all();
        const staffPinSet = {};
        for (const r of pinRows.results || []) {
          if (r.account_key) staffPinSet[r.account_key] = true;
        }
        return jsonRes({ ok: true, roster, staffPinSet });
      }

      if (path === "/zion2026/staff/roster.json" && request.method === "PUT") {
        if (!isAuthorizedAdmin(request, env)) return jsonRes({ error: "Unauthorized" }, 403);
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object") return jsonRes({ error: "Invalid roster" }, 400);
        const nextRoster = {
          adminName: String(body.adminName || "정지남").trim() || "정지남",
          adminPhoneLast4: String(body.adminPhoneLast4 || "9444").replace(/\D/g, "").slice(0, 4) || "9444",
          pastorName: String(body.pastorName || "강사님").trim() || "강사님",
          pastorPhoneLast4: String(body.pastorPhoneLast4 || "1231").replace(/\D/g, "").slice(0, 4) || "1231",
          mcName: String(body.mcName || "사회자").trim() || "사회자",
          mcPhoneLast4: String(body.mcPhoneLast4 || "2026").replace(/\D/g, "").slice(0, 4) || "2026",
          judges: Array.isArray(body.judges)
            ? body.judges.map((j) => ({
                id: String(j.id),
                name: String(j.name || "").trim(),
                phoneLast4: String(j.phoneLast4 || "").replace(/\D/g, "").slice(0, 4),
                roleLabel: String(j.roleLabel || "심사위원"),
              }))
            : DEFAULT_STAFF_ROSTER.judges,
        };
        await env.DB.prepare(
          "INSERT INTO kv_state (k, data, updated_at) VALUES ('staff_roster', ?, ?) ON CONFLICT(k) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at"
        )
          .bind(JSON.stringify(nextRoster), Date.now())
          .run();
        invalidateIsolateCache();
        purgeEdgeSnapshot(ctx);
        return jsonRes({ ok: true, roster: nextRoster });
      }

      if (path === "/zion2026/staff/lookup.json" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const roster = await loadStaffRoster(env);
        const matched = matchStaffAccount(roster, body.name, body.phoneLast4);
        if (!matched) return jsonRes({ matched: false });
        const pinRow = await env.DB.prepare("SELECT account_key FROM staff_pins WHERE account_key = ?")
          .bind(matched.accountKey)
          .first();
        return jsonRes({
          matched: true,
          roleType: matched.roleType,
          accountKey: matched.accountKey,
          displayName: matched.displayName,
          judge: matched.judge || null,
          pinConfigured: Boolean(pinRow && pinRow.account_key),
        });
      }

      if (path === "/zion2026/staff/pin/setup.json" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const pin = String(body.pin || "").trim();
        if (!/^\d{4}$/.test(pin)) return jsonRes({ ok: false, error: "비밀번호는 숫자 4자리로 입력해 주세요." }, 400);
        const roster = await loadStaffRoster(env);
        const matched = matchStaffAccount(roster, body.name, body.phoneLast4);
        if (!matched) return jsonRes({ ok: false, error: "등록된 운영자·심사위원 정보가 아닙니다." }, 403);
        const existingPin = await env.DB.prepare("SELECT account_key FROM staff_pins WHERE account_key = ?")
          .bind(matched.accountKey)
          .first();
        if (existingPin && existingPin.account_key) {
          return jsonRes(
            { ok: false, error: "이미 전용 비밀번호가 설정되어 있습니다. 기존 비밀번호 4자리를 입력해 주세요." },
            409
          );
        }
        const pinHash = await sha256Hex(`zion2026_pin:${matched.accountKey}:${pin}`);
        await env.DB.prepare(
          "INSERT INTO staff_pins (account_key, pin_hash, role_type, display_name, updated_at) VALUES (?, ?, ?, ?, ?)"
        )
          .bind(matched.accountKey, pinHash, matched.roleType, matched.displayName, Date.now())
          .run();
        invalidateIsolateCache();
        purgeEdgeSnapshot(ctx);
        return jsonRes({
          ok: true,
          roleType: matched.roleType,
          accountKey: matched.accountKey,
          displayName: matched.displayName,
          judge: matched.judge || null,
        });
      }

      if (path === "/zion2026/staff/pin/verify.json" && request.method === "POST") {
        const body = await request.json().catch(() => ({}));
        const pin = String(body.pin || "").trim();
        if (!/^\d{4}$/.test(pin)) return jsonRes({ ok: false, error: "비밀번호 숫자 4자리를 입력해 주세요." }, 400);
        const roster = await loadStaffRoster(env);
        const matched = matchStaffAccount(roster, body.name, body.phoneLast4);
        if (!matched) return jsonRes({ ok: false, error: "등록된 운영자·심사위원 정보가 아닙니다." }, 403);
        const existingPin = await env.DB.prepare("SELECT pin_hash FROM staff_pins WHERE account_key = ?")
          .bind(matched.accountKey)
          .first();
        if (!existingPin || !existingPin.pin_hash) {
          return jsonRes({ ok: false, needsSetup: true, error: "최초 비밀번호 4자리를 먼저 설정해 주세요." }, 404);
        }
        const expectedHash = await sha256Hex(`zion2026_pin:${matched.accountKey}:${pin}`);
        if (!timingSafeStrEqual(expectedHash, existingPin.pin_hash)) {
          return jsonRes({ ok: false, error: "비밀번호 4자리가 일치하지 않습니다. 다시 확인해 주세요." }, 401);
        }
        return jsonRes({
          ok: true,
          roleType: matched.roleType,
          accountKey: matched.accountKey,
          displayName: matched.displayName,
          judge: matched.judge || null,
        });
      }

      const mStaffPin = path.match(/^\/zion2026\/staff\/pin\/(.+)\.json$/);
      if (mStaffPin && request.method === "DELETE") {
        if (!isAuthorizedAdmin(request, env)) return jsonRes({ error: "Unauthorized" }, 403);
        const accountKey = decodeURIComponent(mStaffPin[1]);
        await env.DB.prepare("DELETE FROM staff_pins WHERE account_key = ?").bind(accountKey).run();
        invalidateIsolateCache();
        purgeEdgeSnapshot(ctx);
        return jsonRes({ ok: true, reset: accountKey });
      }
      if (mStaffPin && request.method === "PUT") {
        if (!isAuthorizedAdmin(request, env)) return jsonRes({ error: "Unauthorized" }, 403);
        const accountKey = decodeURIComponent(mStaffPin[1]);
        const body = await request.json().catch(() => ({}));
        const pin = String(body.pin || "").trim();
        if (!/^\d{4}$/.test(pin)) return jsonRes({ error: "비밀번호는 숫자 4자리여야 합니다." }, 400);
        const pinHash = await sha256Hex(`zion2026_pin:${accountKey}:${pin}`);
        await env.DB.prepare(
          "INSERT INTO staff_pins (account_key, pin_hash, role_type, display_name, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(account_key) DO UPDATE SET pin_hash = excluded.pin_hash, updated_at = excluded.updated_at"
        )
          .bind(
            accountKey,
            pinHash,
            String(body.roleType || "STAFF"),
            String(body.displayName || accountKey),
            Date.now()
          )
          .run();
        invalidateIsolateCache();
        purgeEdgeSnapshot(ctx);
        return jsonRes({ ok: true, accountKey });
      }

      // 1-C) Member "I didn't write this" Dispute Messages
      if (path === "/zion2026/disputes.json" && request.method === "POST") {
        const text = await request.text();
        if (text.length > MAX_LEASE_BYTES) return jsonRes({ error: "Payload too large" }, 413);
        const obj = JSON.parse(text);
        if (!obj || typeof obj.id !== "string" || typeof obj.targetParticipantId !== "string") {
          return jsonRes({ error: "Invalid dispute payload" }, 400);
        }
        await env.DB.prepare(
          "INSERT INTO disputes (id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at"
        )
          .bind(obj.id, JSON.stringify({ ...obj, resolved: false }), Date.now())
          .run();
        invalidateIsolateCache();
        purgeEdgeSnapshot(ctx);
        return jsonRes({ ok: true, id: obj.id });
      }

      const mDispute = path.match(/^\/zion2026\/disputes\/(.+)\.json$/);
      if (mDispute && request.method === "PUT") {
        if (!isAuthorizedAdmin(request, env)) return jsonRes({ error: "Unauthorized" }, 403);
        const id = decodeURIComponent(mDispute[1]);
        const body = await request.json().catch(() => ({}));
        const existingRow = await env.DB.prepare("SELECT data FROM disputes WHERE id = ?").bind(id).first();
        if (existingRow && existingRow.data) {
          const parsed = JSON.parse(existingRow.data);
          parsed.resolved = Boolean(body.resolved ?? true);
          const stmts = [
            env.DB.prepare("UPDATE disputes SET data = ?, updated_at = ? WHERE id = ?").bind(
              JSON.stringify(parsed),
              Date.now(),
              id
            ),
          ];
          if (body.alsoReset && parsed.targetParticipantId) {
            stmts.push(
              env.DB.prepare("DELETE FROM participants WHERE id = ?").bind(parsed.targetParticipantId)
            );
          }
          await env.DB.batch(stmts);
        }
        invalidateIsolateCache();
        purgeEdgeSnapshot(ctx);
        return jsonRes({ ok: true, id });
      }

      // 2) Atomic Motto Empathy Toggle
      const mLike = path.match(/^\/zion2026\/participants\/(.+)\/like\.json$/);
      if (mLike && request.method === "POST") {
        const key = decodeURIComponent(mLike[1]);
        const body = await request.json().catch(() => ({}));
        const delta = body.delta === -1 ? -1 : 1;
        const row = await env.DB.prepare("SELECT data FROM participants WHERE id = ?").bind(key).first();
        if (!row || !row.data) return jsonRes({ error: "Participant not found" }, 404);
        const rec = JSON.parse(row.data);
        if (!rec.motto) return jsonRes({ error: "No motto" }, 400);
        rec.motto.likes = Math.max(0, (Number(rec.motto.likes) || 0) + delta);
        await env.DB.prepare("UPDATE participants SET data = ?, updated_at = ? WHERE id = ?")
          .bind(JSON.stringify(rec), Date.now(), key)
          .run();
        invalidateIsolateCache();
        return jsonRes({ ok: true, id: key, likes: rec.motto.likes });
      }

      // 3-4) Legacy Lease / Takeover endpoints
      const mLease = path.match(/^\/zion2026\/security\/leases\/(.+)\.json$/);
      if (mLease && request.method === "PUT") return jsonRes({ ok: true, accountKey: decodeURIComponent(mLease[1]) });
      if (mLease && request.method === "DELETE") return jsonRes({ ok: true, released: decodeURIComponent(mLease[1]) });
      if (path === "/zion2026/security/takeovers.json" && request.method === "POST") return jsonRes({ ok: true });

      // 5) Upsert Single Participant
      const mPart = path.match(/^\/zion2026\/participants\/(.+)\.json$/);
      if (mPart && request.method === "PUT") {
        const key = decodeURIComponent(mPart[1]);
        const text = await request.text();
        if (text.length > MAX_PARTICIPANT_BYTES) return jsonRes({ error: "Payload too large" }, 413);
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed.id !== "string" || typeof parsed.name !== "string") {
          return jsonRes({ error: "Invalid participant payload" }, 400);
        }
        const isAdmin = isAuthorizedAdmin(request, env);
        const existingRow = await env.DB.prepare("SELECT data FROM participants WHERE id = ?").bind(key).first();
        let existing = null;
        if (existingRow && existingRow.data) {
          try { existing = JSON.parse(existingRow.data); } catch {}
        }
        const merged = mergeParticipantRecords(existing, parsed, isAdmin);
        await env.DB.prepare(
          "INSERT INTO participants (id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at"
        )
          .bind(key, JSON.stringify(merged), Date.now())
          .run();
        invalidateIsolateCache();
        return jsonRes({ ok: true, id: key, record: merged });
      }

      // 6) Admin Delete Single Participant
      if (mPart && request.method === "DELETE") {
        if (!isAuthorizedAdmin(request, env)) return jsonRes({ error: "Unauthorized" }, 403);
        const key = decodeURIComponent(mPart[1]);
        await env.DB.prepare("DELETE FROM participants WHERE id = ?").bind(key).run();
        invalidateIsolateCache();
        purgeEdgeSnapshot(ctx);
        return jsonRes({ ok: true, deleted: key });
      }

      // 7) Admin Wipe All Participants + Disputes
      if (path === "/zion2026/participants.json" && request.method === "DELETE") {
        if (!isAuthorizedAdmin(request, env)) return jsonRes({ error: "Unauthorized" }, 403);
        await env.DB.batch([
          env.DB.prepare("DELETE FROM participants"),
          env.DB.prepare("DELETE FROM security_leases"),
          env.DB.prepare("DELETE FROM takeover_requests"),
          env.DB.prepare("DELETE FROM disputes"),
          env.DB.prepare("DELETE FROM kv_state WHERE k = 'security'"),
        ]);
        invalidateIsolateCache();
        purgeEdgeSnapshot(ctx);
        return jsonRes({ ok: true, cleared: true });
      }

      // 8) Judge Score Sheet Upsert
      const mJudge = path.match(/^\/zion2026\/judgeScores\/(.+)\.json$/);
      if (mJudge && request.method === "PUT") {
        const key = decodeURIComponent(mJudge[1]);
        const text = await request.text();
        if (text.length > MAX_PARTICIPANT_BYTES) return jsonRes({ error: "Payload too large" }, 413);
        JSON.parse(text);
        await env.DB.prepare(
          "INSERT INTO judge_scores (id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at"
        )
          .bind(key, text, Date.now())
          .run();
        invalidateIsolateCache();
        return jsonRes({ ok: true, id: key });
      }

      // 9) Bulk Security State Update
      if (path === "/zion2026/security.json" && request.method === "PUT") {
        if (isAuthorizedAdmin(request, env)) {
          await env.DB.batch([
            env.DB.prepare("DELETE FROM security_leases"),
            env.DB.prepare("DELETE FROM takeover_requests"),
          ]);
          invalidateIsolateCache();
          purgeEdgeSnapshot(ctx);
        }
        return jsonRes({ ok: true });
      }

      // Serve static frontend via ASSETS binding
      if (env && env.ASSETS && typeof env.ASSETS.fetch === "function") {
        return env.ASSETS.fetch(request);
      }

      return jsonRes({ error: "Not Found", path }, 404);
    } catch (err) {
      console.error(
        JSON.stringify({
          message: "zion_night_sync_error",
          method: request.method,
          path,
          error: err instanceof Error ? err.message : String(err),
        })
      );
      return jsonRes({ error: "Internal Server Error" }, 500);
    }
  },
};
