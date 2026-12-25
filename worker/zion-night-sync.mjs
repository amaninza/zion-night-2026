const MAX_PARTICIPANT_BYTES = 16384;
const MAX_LEASE_BYTES = 4096;
const MAX_AUDIO_CHUNK_B64_CHARS = 750000; // ~550KB raw binary per chunk (safely under D1 1MB row cap)
const MEM_CACHE_TTL_MS = 1500;

let memSnapshot = null; // { json: string, etag: string, at: number }
let inFlightSnapshot = null;

const BASE_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, X-Admin-Passcode, X-Client-Source, If-None-Match",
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
  { id: "cue-03-monk-congrats", orderNo: "03", timeHint: "레크 직후", category: "CONGRATS", title: "★ 하담스님 덕담 한마디", subtitle: "하담스님 등단 및 신 43년 시온의 밤 덕담 말씀", stageNotes: "단상 마이크 / 따뜻한 무대 조명 · 등퇴장 박수 유도", lightBadge: "🙏 덕담", audioSlotId: "bgm_monk_congrats", audioLabel: "하담스님 덕담 등·퇴장 BGM" },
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
    const row = await env.DB.prepare("SELECT data FROM kv_state WHERE k = 'cue_sheet_override'").first();
    if (row?.data) {
      const parsed = JSON.parse(row.data);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_CUE_SHEET;
}

const OPS_MASTER_KNOWLEDGE = {
  eventInfo: {
    name: "신 43년(2026) 거제교회 시온의 밤",
    theme: "하나 된 마음, 함께 날다",
    date: "2026년 12월 31일 (목)",
    schedule: {
      rehearsal: "20:00 이전까지 총리허설 완료",
      seating: "20:00~20:30 장내 정리 및 착석 대기 (로비 포토존 · 등불월 송출)",
      mainEvent: "21:00 ~ 22:27 본행사 (약 87분)",
      afterEvent: "종료 직후 출구 1인 1장 포토카드 수령 · 떡국 식사 · 로비 포토존",
      postWatchNight: "송구영신예배 종료 후 신 44년 표어 · 공감 시상 별도 진행",
      webParticipationWindow: "12월 31일 오전 06:00 오픈 ~ 밤 23:00 마감 (온종일 관람·공감 가능)",
    },
    venue: "거제교회 9층 대성전 공연 / 8층 대기 후 왼쪽 앞 문 복도에서 자기 차례 대기·입장",
    audioGear: "무선마이크 총 6대 운영 (핀마이크 미사용)",
    mcs: "남자 성찬 형제님(추수꾼 농부 · 라이트봉 1개) + 여자 민아 자매님(추수꾼 천사 · 라이트봉 1개)",
    urls: {
      memberJoin: "https://zion-night-sync.amaninza.workers.dev/?join=1",
      projectorMonitor1: "https://zion-night-sync.amaninza.workers.dev/?window=projector",
      controlDeskMonitor2: "https://zion-night-sync.amaninza.workers.dev/?window=control",
      mobileRemote: "https://zion-night-sync.amaninza.workers.dev/?window=remote",
      liveBriefing: "https://zion-night-sync.amaninza.workers.dev/?briefing=1",
      scenarioLauncher: "https://zion-night-sync.amaninza.workers.dev/",
      githubMirror: "https://amaninza.github.io/zion-night-2026/",
    },
  },
  performances: [
    {
      order: 1,
      department: "유년회",
      manager: "유년부장",
      title: "(가제) 나로부터 시작되리",
      genre: "수화 · 율동",
      members: "약 10명",
      duration: "약 6분 30초",
      lightColor: "🟡 노랑 빛",
      songs: "① 수화: 내가 매일 해야 하는 말 / ② 율동: 나로부터 시작되리",
      equipment: "무선마이크, 음원",
      notes: "첫 번째 순수한 빛으로 문 열기 · 1열 성도님께 라이트봉 잠시 보관",
    },
    {
      order: 2,
      department: "부녀회",
      manager: "신유림 (출연: 이혜영 외 20명)",
      title: "God's Showman (This is Me)",
      genre: "쇼 콰이어 (라이브·랩·댄스)",
      members: "20명",
      duration: "약 7~8분",
      lightColor: "🩷 핑크 빛",
      songs: "The Greatest Show 댄스 도입 → 전체 라이브 This is Me",
      equipment: "무선마이크 5대, 자체제작 영상(영상 시 암전), 음원, 조명",
      notes: "청년회와 식순 교체하여 2번 확정",
    },
    {
      order: 3,
      department: "신학부",
      manager: "장한나 · 문화원",
      title: "하나된 우리, 승리의 신천지",
      genre: "춤 · 차력 퍼포먼스",
      members: "센터 사명자 15~18명",
      duration: "약 5분",
      lightColor: "🟣 보라 빛",
      songs: "승리 테마 퍼포먼스 음원",
      equipment: "마이크 없음, 조명, 가사 자막, 음원",
      notes: "퇴장 후 MC 1분 30초 멘트 동안 다음 팀(학생회) 전자칠판·무선마이크 4대 세팅",
    },
    {
      order: 4,
      department: "학생회",
      manager: "문화원",
      title: "나 사실 신천지야 (S-POP)",
      genre: "연극 · 인터뷰 영상 · 찬양",
      members: "학생 20명 + 청년 1명 (21명)",
      duration: "약 8분",
      lightColor: "🟢 초록 빛",
      songs: "상황극 4막 → 실제 인터뷰 영상 → S-POP 나 사실 신천지야",
      equipment: "무선마이크 4대, 전자칠판, 인터뷰 영상(암전), 자막, 조명",
      notes: "신앙 갈등·핍박을 기도와 지혜로 이기는 감동 무대",
    },
    {
      order: 5,
      department: "청년회",
      manager: "오보라",
      title: "전도냐! 신앙관리냐!",
      genre: "콩트 · 춤",
      members: "약 12명",
      duration: "약 5분",
      lightColor: "🔵 파랑 빛",
      songs: "유쾌한 콩트 + 합심 댄스",
      equipment: "무선마이크(핀마이크 대신 무선마이크 사용), 음원, 조명",
      notes: "부녀회와 식순 교체하여 5번 확정 · 학생회 감동 직후 유쾌한 웃음 전환",
    },
    {
      order: 6,
      department: "중진",
      manager: "서은지 (출연: 담임강사님 외 10명)",
      title: "함께 달려간다 (합심 거제)",
      genre: "치어리딩 응원",
      members: "담임강사님 외 10명",
      duration: "약 5분 (앵콜 없이 1회 공연)",
      lightColor: "🔴 빨강 빛",
      songs: "S-POP 함께 달려가자 치어리딩",
      equipment: "마이크 없음, 가사 자막, 조명, 치어리딩 소품",
      notes: "경연 평가 대상 동일 적용(특별상 별도 없음) · 퇴장 시 복도 6구 빛 상자 6번 수거 완료",
    },
  ],
  lightingAndStageFlow: {
    lightStickSet: "8구 RGB 미러볼 LED 라이트봉 세트 (총 15,900원 배송비 포함): 사회자 2개(성찬·민아 각 1개) + 6개 부서 각 1개",
    teamEntranceExitFormula: "성전 암전 → 팀이 해당 색 라이트봉 ON 입장·배치 → OFF 후 맨 앞줄(1열) 성도님께 맡김 → 공연 조명 ON 시작 → 공연 끝 인사 후 1열에서 봉 돌려받아 ON 퇴장 → 복도 정사각 6구 상자에 ON 상태로 수거",
    mcTransitionFormula: "팀 퇴장 직후 사회자 핀조명 ON → 2인 티키타카 1분 30초 (직전 공연 후기·박수 45초 + 다음 공연 기대 멘트 45초) → 핀조명 OFF(암전) → 다음 팀 라이트 ON 입장",
    sixLightBoxFinale: "6개 봉 전부 ON 상태로 정사각 상자 윗뚜껑을 완전히 닫아(빛 0% 차단) 성찬 형제님이 들고 중앙 입장 → '하나, 둘, 셋!' 뚜껑 오픈해 정면 비추며 6색 빛 의미 선포 → 비전영상 멘트 끝과 동시에 뚜껑 '탁!' 닫아 빛 100% 차단 + 완전 암전 & 28컷 비전영상 즉시 재생!",
    soundSystem: "모든 식순 음악은 1회 재생 후 자동 정지(반복 금지), 수동 중단 시 1.6초 부드러운 페이드아웃, 말할 때 배경음 낮추는 언더베드 버튼(1.1초 28% 부드러운 페이드 다운/업) 탑재",
  },
  awardsDesignAndBudget: {
    talentAwards: {
      timing: "시온의 밤 본행사 중 담임강사님 편지 낭독 직후 (강사님 무대 앞 그대로 서 계신 상태, 의전 1~2명 트레이 전달)",
      grandPrize: "🏆 거제 플라잉상 (종합 1위 대상 · 3D 프린트 특별 날개 트로피)",
      categoryAwards: ["✨ 말씀이 살아있상", "🎯 칼군무 칼하모니상", "🥹 눈물샘 주의보상", "🤣 배꼽 실종 주의상", "🤝 찰떡궁합 원팀상", "🔥 열정 풀충전상 (참가팀 수에 맞춰 대상 1 + 부문상 자동 배정)"],
      judgingRule: "담임강사님은 심사위원 아님 · 심사위원 전원 최종 확정 또는 방송실 편지 낭독 중 강제 마감 시 강사님·사회자 화면에 순위표 자동 활성화 (전원 수상 스포일러 절대 금지!)",
      subtitleAssets: "1920x1080 29.97fps 투명 알파 .mov 자막 (폭죽 포함 버전 + 자막 전용 버전 보유)",
    },
    mottoAwards: {
      timing: "시온의 밤 본행사가 아닌 송구영신예배 종료 후 별도 진행 (16번 식순)",
      prophetAward: "🔮 하늘과 통했상 (공식 표어 정밀 채점 1~3위)",
      empathyAward: "💓 우리 마음 통했상 (성도 실시간 하트 공감 1~3위 · 본상 수상자 중복 자동 제외 -> 총 6명 시상 · 현장 불참 시 청랑·청순 차순위 당김)",
    },
    photozoneConfirmed: {
      selectedDraft: "신규 시안 B (2번째 시안) — 청랑이·청순이 '여섯 빛 날개 아치' (중앙 황금 날개 + 좌우 6색 여러 겹 날개 아치)",
      dimensions: "가로 4000mm × 높이 2250mm (16:9 비율 · 170cm 성인 1~8명 촬영 시 상단 타이틀·좌우 캐릭터 모두 안전 노출)",
      files: "포토존_확정본_여섯빛날개아치_일러스트패키지/ (실사 1:1 .ai, 인쇄소 1/10 축소 400x225mm .ai, 라이브텍스트 .svg, 4K PNG)",
    },
    mainVisualAndFonts: {
      keyVisual: "거제 오션 브릿지 & 일출 비상 (거가대교 유선형 골드 브릿지 + 황금 새 무리)",
      koreanTitleFont: "경기천년바탕 Bold (GyeonggiBatang Bold · 외곽 스트로크로 엑스트라볼드급 보강)",
      englishSubFont: "Century Gothic Bold (2026 ZION NIGHT · GEOJE)",
      webAppFonts: "Pretendard (본문/UI) + 배민 주아체 BM JUA (감성 타이틀/카드)",
    },
    souvenirPhotocard: {
      design: "양면 특별 기념 포토카드 (앞면: 총회장님 말씀 제작완료 / 뒷면: 담임강사님 말씀)",
      distribution: "강사님 총평 직후 문화부 총무가 전 성도 착석 상태에서 사용법 설명 → 행사 종료 후 나가실 때 출구 문 앞에서 1인 1장 배부",
    },
    budgetSummary: [
      { item: "공연 조명 공사 (헌금 + 조명 시뮬레이션 프로그램)", cost: "약 2,600,000원" },
      { item: "거제 플라잉상 3D 프린트 트로피 (스프레이·명판 포함)", cost: "54,830원" },
      { item: "8구 RGB 미러볼 라이트봉 세트 (배송비 포함)", cost: "15,900원" },
    ],
  },
  mcScriptHighlights: [
    { step: "02 오프닝·레크", summary: "추수꾼 농부 성찬 & 추수꾼 천사 민아 의상 티키타카 → 43년 감사·44년 소망 취지 → '이 사람은 누구일까요?' 퀴즈(먼저 외치면 무효·손 번쩍·상품 증정)" },
    { step: "03 ★ 하담스님 덕담 한마디", summary: "하담스님 등단·덕담 말씀·퇴장 박수 → 감동 BGM과 함께 주제 '하나 된 마음, 함께 날다!' 및 라이트봉 1열 보관 안내 → ① 유년회 입장 큐" },
    { step: "04~09 공연 사이 1분30초", summary: "유년회(귀여움)→부녀회(쇼맨 소름)→신학부(마이크없는 차력)→학생회(전자칠판·눈물 감동)→청년회(배꼽실종 웃음)→중진(담임강사님 합심 응원)" },
    { step: "10 6구 빛 상자→비전영상", summary: "뚜껑 닫힌 상자 입장 → '하나, 둘, 셋!' 오픈 & 클로즈업 → '한마음으로 불을 밝히니 아름답다, 신 44년 비전이 기대된다' → 뚜껑 닫힘과 동시 암전·비전영상" },
    { step: "11~15 편지·시상·총평·클로징", summary: "강사님 편지(심사마감) → 강사님 그대로 대기하며 부문상→대상 거제 플라잉상 수여 → 강사님 총평 → 문화부 총무 포토카드 소개 → 클로징(출구 포토카드·떡국·포토존·23시 표어마감 안내)" },
    { step: "16 송구영신예배 후", summary: "공식 표어 발표 이후 🔮 하늘과 통했상(1~3위) + 💓 우리 마음 통했상(공감 1~3위, 중복 제외) 시상" },
  ],
};

async function loadOpsNotes(env) {
  try {
    const row = await env.DB.prepare("SELECT data FROM kv_state WHERE k = 'ops_notes'").first();
    if (row?.data) {
      const parsed = JSON.parse(row.data);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

async function saveOpsNotes(env, notes) {
  await env.DB.prepare(
    "INSERT INTO kv_state (k, data, updated_at) VALUES ('ops_notes', ?, ?) ON CONFLICT(k) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at"
  )
    .bind(JSON.stringify(notes), Date.now())
    .run();
}

function isAuthorizedAdminOrQuery(request, env, url) {
  if (isAuthorizedAdmin(request, env)) return true;
  const qPass = (url.searchParams.get("passcode") || url.searchParams.get("key") || "").trim();
  if (!qPass) return false;
  const expected = String(env.ADMIN_PASSCODE || "9444").trim();
  return timingSafeStrEqual(qPass, expected);
}

function formatKstTime(ms) {
  const d = new Date(Number(ms || Date.now()) + 9 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} KST`;
}

function normalizePickleLogEntry(raw, indexOffset = 0) {
  if (!raw || typeof raw !== "object") return null;
  const userText = String(
    raw.userText ?? raw.user_text ?? raw.prompt ?? raw.instruction ?? raw.user ?? raw.question ?? raw.text ?? raw.message ?? raw.content ?? ""
  ).trim().slice(0, 4000);
  const replyText = String(
    raw.replyText ?? raw.reply_text ?? raw.reply ?? raw.assistant ?? raw.response ?? raw.answer ?? raw.summary ?? ""
  ).trim().slice(0, 4000);
  const title = String(raw.title ?? raw.topic ?? "").trim().slice(0, 120);
  if (!userText && !replyText && !title) return null;
  const now = Number(raw.createdAt || raw.created_at) || (Date.now() + indexOffset);
  const sender = String(raw.sender || raw.source || "pickle").trim().slice(0, 32);
  const kind = String(raw.kind || raw.type || (userText && replyText ? "chat" : "instruction")).trim().slice(0, 32);
  const tagsRaw = Array.isArray(raw.tags) ? raw.tags.join(",") : String(raw.tags || "");
  const tags = tagsRaw.trim().slice(0, 120);
  const id = String(raw.id || `plog-${now}-${Math.random().toString(36).slice(2, 7)}`).slice(0, 80);
  return { id, created_at: now, sender, kind, title, user_text: userText, reply_text: replyText, tags };
}

async function insertPickleLogs(env, entries) {
  const stmts = entries.map((e) =>
    env.DB.prepare(
      "INSERT INTO pickle_logs (id, created_at, sender, kind, title, user_text, reply_text, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET sender=excluded.sender, kind=excluded.kind, title=excluded.title, user_text=excluded.user_text, reply_text=excluded.reply_text, tags=excluded.tags"
    ).bind(e.id, e.created_at, e.sender, e.kind, e.title, e.user_text, e.reply_text, e.tags)
  );
  if (stmts.length > 0) {
    await env.DB.batch(stmts);
  }
}

async function loadPickleLogs(env, { limit = 50, kind = "", q = "" } = {}) {
  const safeLimit = Math.min(Math.max(1, Number(limit) || 50), 200);
  const res = await env.DB.prepare(
    "SELECT id, created_at, sender, kind, title, user_text, reply_text, tags FROM pickle_logs ORDER BY created_at DESC LIMIT ?"
  )
    .bind(safeLimit)
    .all();
  let logs = (res.results || []).map((r) => ({
    id: r.id,
    createdAt: r.created_at,
    createdAtKst: formatKstTime(r.created_at),
    sender: r.sender,
    kind: r.kind,
    title: r.title || "",
    userText: r.user_text || "",
    replyText: r.reply_text || "",
    tags: r.tags || "",
  }));
  if (kind) {
    const kLower = kind.toLowerCase();
    logs = logs.filter((l) => l.kind.toLowerCase() === kLower);
  }
  if (q) {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    logs = logs.filter((l) => {
      const hay = `${l.title} ${l.userText} ${l.replyText} ${l.tags} ${l.sender} ${l.kind}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }
  return logs;
}

function renderPickleLogsMarkdown(logs) {
  const lines = [];
  lines.push("# 피클(Pickle) ↔ 안티그래비티 공유 지시 · 대화 로그");
  lines.push(`- 조회 시각: ${formatKstTime(Date.now())} | 총 ${logs.length}건 (최신순)`);
  lines.push("");
  if (logs.length === 0) {
    lines.push("_(아직 기록된 피클 지시/대화 로그가 없습니다.)_");
    return lines.join("\n");
  }
  for (const l of logs) {
    const head = `## [${l.createdAtKst}] (${l.sender} · ${l.kind})${l.title ? ` ${l.title}` : ""}`;
    lines.push(head);
    if (l.tags) lines.push(`- 태그: ${l.tags} | ID: \`${l.id}\``);
    if (l.userText) lines.push(`- **사용자 지시/질문**: ${l.userText}`);
    if (l.replyText) lines.push(`- **피클/시스템 응답**: ${l.replyText}`);
    lines.push("");
  }
  return lines.join("\n");
}

async function buildLiveOpsKnowledge(env, url, isAdmin) {
  const [remoteState, audioCatalog, cueSheet, customNotes, partRes, judgeRes, dispRes, recentPickleLogs] = await Promise.all([
    loadRemoteState(env),
    loadAudioCatalog(env, url.origin),
    loadCueSheet(env),
    loadOpsNotes(env),
    env.DB.prepare("SELECT data FROM participants ORDER BY updated_at DESC").all(),
    env.DB.prepare("SELECT id, data FROM judge_scores").all(),
    env.DB.prepare("SELECT data FROM disputes ORDER BY updated_at DESC LIMIT 50").all(),
    isAdmin ? loadPickleLogs(env, { limit: 10 }) : Promise.resolve([]),
  ]);

  const participants = [];
  for (const r of partRes.results || []) {
    try {
      participants.push(JSON.parse(r.data));
    } catch {}
  }

  const messages = participants.filter((p) => p?.message && !p.message.hidden);
  const mottos = participants.filter((p) => p?.motto && p.motto.text);
  const topEmpathyMottos = [...mottos]
    .sort((a, b) => (b.motto?.likes || 0) - (a.motto?.likes || 0))
    .slice(0, 5)
    .map((p, idx) => ({
      rank: idx + 1,
      department: p.department,
      name: isAdmin ? p.name : `${String(p.name || "").slice(0, 1)}**`,
      mottoText: p.motto?.text || "",
      likes: p.motto?.likes || 0,
    }));

  const recentMessages = messages.slice(0, 5).map((p) => ({
    department: p.department,
    name: isAdmin ? p.name : `${String(p.name || "").slice(0, 1)}**`,
    text: p.message?.editedText || p.message?.text || "",
  }));

  const slideStatus = buildSlideStatus(remoteState);
  const liveStatus = {
    participantCount: participants.length,
    messageCount: messages.length,
    mottoCount: mottos.length,
    topEmpathyMottos,
    recentMessages,
    currentSlide: slideStatus.currentSlide,
    nextSlide: slideStatus.nextSlide,
    backdropOverlayOn: Boolean(remoteState.backdropOverlayOn),
    audioDucked: Boolean(remoteState.audioDucked),
    activeAudioSlotId: remoteState.audioAction === "PLAY" ? remoteState.activeAudioSlotId : null,
    uploadedAudioSlots: Object.keys(audioCatalog),
    uploadedAudioCount: Object.keys(audioCatalog).length,
    completedCueIds: remoteState.completedCueIds || [],
    completedCueCount: (remoteState.completedCueIds || []).length,
    totalCueCount: cueSheet.length,
    talentVotingLocked: Boolean(remoteState.talentVotingLocked),
  };

  if (isAdmin) {
    const openDisputes = [];
    for (const r of dispRes.results || []) {
      try {
        const d = JSON.parse(r.data);
        if (!d.resolved) openDisputes.push(d);
      } catch {}
    }
    const judgeSheets = [];
    for (const r of judgeRes.results || []) {
      try {
        const sheet = JSON.parse(r.data);
        judgeSheets.push({
          judgeId: r.id,
          confirmed: Boolean(sheet.confirmed),
          scoredTeams: Object.keys(sheet.teamScores || {}).length,
          updatedAt: sheet.updatedAt || null,
        });
      } catch {}
    }
    liveStatus.openDisputes = openDisputes;
    liveStatus.judgeSheets = judgeSheets;
    liveStatus.confirmedJudgeCount = judgeSheets.filter((j) => j.confirmed).length;
  }

  return {
    ok: true,
    authorizedLevel: isAdmin ? "admin" : "public",
    updatedAt: new Date().toISOString(),
    ...OPS_MASTER_KNOWLEDGE,
    cueSheet,
    quickJumps: DEFAULT_QUICK_JUMPS,
    customNotes,
    ...(isAdmin ? { recentPickleLogs } : {}),
    liveStatus,
  };
}

function renderOpsKnowledgeMarkdown(data) {
  const lines = [];
  lines.push(`# ${data.eventInfo.name} — 『${data.eventInfo.theme}』 실시간 운영 마스터 DB`);
  lines.push(`- 갱신 시각: ${data.updatedAt} (권한: ${data.authorizedLevel})`);
  lines.push(`- 장소/장비: ${data.eventInfo.venue} | ${data.eventInfo.audioGear}`);
  lines.push(`- 사회자: ${data.eventInfo.mcs}`);
  lines.push("");
  lines.push("## 1. 실시간 현황 (LIVE)");
  const ls = data.liveStatus;
  lines.push(`- 참여 성도: **${ls.participantCount}명** (한마디 ${ls.messageCount}건 / 예상 표어 ${ls.mottoCount}건)`);
  lines.push(`- 현재 송출 화면: **${ls.currentSlide.number}/${ls.currentSlide.total}. ${ls.currentSlide.label}** (배경 덮기: ${ls.backdropOverlayOn ? "ON" : "OFF"}, 언더베드: ${ls.audioDucked ? "28% 낮춤 중" : "OFF"})`);
  if (ls.nextSlide) lines.push(`- 다음 송출 화면: ${ls.nextSlide.number}. ${ls.nextSlide.label}`);
  lines.push(`- 식순 완료: ${ls.completedCueCount}/${ls.totalCueCount} | 서버 등록 음원: ${ls.uploadedAudioCount}개 | 장기자랑 심사 마감: ${ls.talentVotingLocked ? "마감됨" : "진행중"}`);
  if (ls.judgeSheets) {
    lines.push(`- 심사위원 확정 현황: ${ls.confirmedJudgeCount}명 확정 / 총 ${ls.judgeSheets.length}명 입력 (${ls.judgeSheets.map((j) => `${j.judgeId}:${j.confirmed ? "확정" : "채점중"}`).join(", ")})`);
  }
  if (ls.openDisputes && ls.openDisputes.length > 0) {
    lines.push(`- 🚨 미처리 본인 확인 요청: ${ls.openDisputes.length}건 (${ls.openDisputes.map((d) => `${d.department} ${d.name}`).join(", ")})`);
  }
  if (ls.topEmpathyMottos.length > 0) {
    lines.push("- 현재 공감 TOP 5 표어:");
    for (const m of ls.topEmpathyMottos) {
      lines.push(`  ${m.rank}위. [${m.department} ${m.name}] "${m.mottoText}" (❤️ ${m.likes}표)`);
    }
  }
  lines.push("");
  lines.push("## 2. 확정 16단계 식순 (01~15 시온의 밤 본행사 / 16 송구영신예배 후)");
  for (const c of data.cueSheet) {
    const tag = c.afterWatchNight ? " [🌙 송구영신예배 후]" : "";
    const done = ls.completedCueIds.includes(c.id) ? "✅ " : "";
    lines.push(`- ${done}**${c.orderNo}. ${c.title}**${tag} (${c.timeHint}${c.lightBadge ? ` · ${c.lightBadge}` : ""}) — ${c.stageNotes}`);
  }
  lines.push("");
  lines.push("## 3. 6개 부서 공연 세부 스펙 (확정 순서)");
  for (const p of data.performances) {
    lines.push(`- **${p.order}번 ${p.department}** (${p.lightColor} · ${p.members} · ${p.duration} · 담당: ${p.manager})`);
    lines.push(`  - 제목/장르: ${p.title} (${p.genre})`);
    lines.push(`  - 장비: ${p.equipment} | 비고: ${p.notes}`);
  }
  lines.push("");
  lines.push("## 4. 라이트봉 · 6구 빛 상자 · 음향 연출 공식");
  lines.push(`- 라이트봉: ${data.lightingAndStageFlow.lightStickSet}`);
  lines.push(`- 팀 입퇴장: ${data.lightingAndStageFlow.teamEntranceExitFormula}`);
  lines.push(`- MC 전환: ${data.lightingAndStageFlow.mcTransitionFormula}`);
  lines.push(`- 6구 빛 상자 피날레: ${data.lightingAndStageFlow.sixLightBoxFinale}`);
  lines.push(`- 음향 규칙: ${data.lightingAndStageFlow.soundSystem}`);
  lines.push("");
  lines.push("## 5. 시상 · 포토존 · 폰트 · 포토카드 · 예산");
  lines.push(`- 장기자랑 대상: ${data.awardsDesignAndBudget.talentAwards.grandPrize} / 부문상: ${data.awardsDesignAndBudget.talentAwards.categoryAwards.join(", ")}`);
  lines.push(`- 표어 시상(송구영신예배 후): ${data.awardsDesignAndBudget.mottoAwards.prophetAward} + ${data.awardsDesignAndBudget.mottoAwards.empathyAward}`);
  lines.push(`- 포토존 확정: ${data.awardsDesignAndBudget.photozoneConfirmed.selectedDraft} (${data.awardsDesignAndBudget.photozoneConfirmed.dimensions})`);
  lines.push(`- 메인 폰트: 한글 ${data.awardsDesignAndBudget.mainVisualAndFonts.koreanTitleFont} / 영문 ${data.awardsDesignAndBudget.mainVisualAndFonts.englishSubFont} / 웹앱 ${data.awardsDesignAndBudget.mainVisualAndFonts.webAppFonts}`);
  lines.push(`- 기념품 포토카드: ${data.awardsDesignAndBudget.souvenirPhotocard.design} | 배부: ${data.awardsDesignAndBudget.souvenirPhotocard.distribution}`);
  lines.push(`- 주요 예산: ${data.awardsDesignAndBudget.budgetSummary.map((b) => `${b.item} ${b.cost}`).join(" / ")}`);
  lines.push("");
  lines.push("## 6. 사회자 핵심 대본 요약");
  for (const s of data.mcScriptHighlights) {
    lines.push(`- **${s.step}**: ${s.summary}`);
  }
  if (data.customNotes.length > 0) {
    lines.push("");
    lines.push("## 7. 실시간 추가 현장 메모");
    for (const n of data.customNotes) {
      lines.push(`- [${n.category || "메모"}] ${n.text} (${n.updatedAt || ""})`);
    }
  }
  if (Array.isArray(data.recentPickleLogs) && data.recentPickleLogs.length > 0) {
    lines.push("");
    lines.push("## 7-B. 최근 피클 지시 · 대화 로그 (최신 10건)");
    for (const l of data.recentPickleLogs) {
      lines.push(`- [${l.createdAtKst}] (${l.sender}/${l.kind}) ${l.title ? `[${l.title}] ` : ""}지시: ${l.userText}${l.replyText ? ` → 응답: ${l.replyText}` : ""}`);
    }
  }
  lines.push("");
  lines.push("## 8. 접속 URL");
  for (const [k, v] of Object.entries(data.eventInfo.urls)) {
    lines.push(`- ${k}: ${v}`);
  }
  return lines.join("\n");
}

function searchOpsKnowledge(data, rawQuery) {
  const q = String(rawQuery || "").trim().toLowerCase();
  if (!q) return { query: "", matchCount: 0, matches: [] };
  const terms = q.split(/\s+/).filter(Boolean);
  const matches = [];
  const check = (section, title, detail) => {
    const hay = `${section} ${title} ${detail}`.toLowerCase();
    if (terms.every((t) => hay.includes(t))) {
      matches.push({ section, title, detail });
    }
  };
  for (const c of data.cueSheet) {
    check("식순", `${c.orderNo}. ${c.title}`, `${c.timeHint} | ${c.subtitle} | ${c.stageNotes} | ${c.lightBadge || ""}`);
  }
  for (const p of data.performances) {
    check("공연팀", `${p.order}번 ${p.department} — ${p.title}`, `담당:${p.manager} | 인원:${p.members} | 시간:${p.duration} | 빛:${p.lightColor} | 장비:${p.equipment} | ${p.notes}`);
  }
  for (const s of data.mcScriptHighlights) {
    check("사회자대본", s.step, s.summary);
  }
  for (const [k, v] of Object.entries(data.lightingAndStageFlow)) {
    check("연출/장비", k, String(v));
  }
  for (const [k, v] of Object.entries(data.awardsDesignAndBudget)) {
    check("시상/제작/예산", k, typeof v === "string" ? v : JSON.stringify(v));
  }
  for (const n of data.customNotes) {
    check("현장메모", n.category || "메모", n.text);
  }
  for (const m of data.liveStatus.topEmpathyMottos) {
    check("실시간표어", `공감 ${m.rank}위 (${m.department} ${m.name})`, `"${m.mottoText}" (❤️ ${m.likes}표)`);
  }
  check("실시간현황", "참여 및 송출 상태", `참여 ${data.liveStatus.participantCount}명, 한마디 ${data.liveStatus.messageCount}건, 표어 ${data.liveStatus.mottoCount}건, 현재 화면 ${data.liveStatus.currentSlide.number}/${data.liveStatus.currentSlide.total} ${data.liveStatus.currentSlide.label}`);
  return { query: rawQuery, matchCount: matches.length, matches: matches.slice(0, 20) };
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
          "INSERT INTO kv_state (k, data, updated_at) VALUES ('cue_sheet_override', ?, ?) ON CONFLICT(k) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at"
        )
          .bind(JSON.stringify(items), Date.now())
          .run();
        return jsonRes({ ok: true, cueSheet: items });
      }

      // =====================================================================
      // 1-A3) LIVE OPERATIONAL KNOWLEDGE BASE & Q&A SEARCH FOR PICKLE AI!
      //       - GET  /zion2026/ops-knowledge.json  (structured full ops + live D1 stats)
      //       - GET  /zion2026/ops-knowledge.md    (LLM-native UTF-8 Markdown briefing)
      //       - GET  /zion2026/ops-search.json?q=  (instant keyword Q&A lookup)
      //       - GET/POST/DELETE /zion2026/ops-notes.json (shared live field memos)
      // =====================================================================
      if (path === "/zion2026/ops-knowledge.json" && request.method === "GET") {
        const isAdmin = isAuthorizedAdminOrQuery(request, env, url);
        const data = await buildLiveOpsKnowledge(env, url, isAdmin);
        return jsonRes(data);
      }

      if (path === "/zion2026/ops-knowledge.md" && request.method === "GET") {
        const isAdmin = isAuthorizedAdminOrQuery(request, env, url);
        const data = await buildLiveOpsKnowledge(env, url, isAdmin);
        const md = renderOpsKnowledgeMarkdown(data);
        return new Response(md, {
          status: 200,
          headers: {
            ...BASE_CORS,
            "Content-Type": "text/markdown; charset=utf-8",
            "Cache-Control": "no-store",
          },
        });
      }

      if (path === "/zion2026/ops-search.json" && request.method === "GET") {
        const isAdmin = isAuthorizedAdminOrQuery(request, env, url);
        const q = url.searchParams.get("q") || "";
        const data = await buildLiveOpsKnowledge(env, url, isAdmin);
        const result = searchOpsKnowledge(data, q);
        return jsonRes({ ok: true, authorizedLevel: data.authorizedLevel, ...result });
      }

      if (path === "/zion2026/ops-notes.json" && request.method === "GET") {
        const notes = await loadOpsNotes(env);
        return jsonRes({ ok: true, notes });
      }

      if (path === "/zion2026/ops-notes.json" && request.method === "POST") {
        if (!isAuthorizedAdminOrQuery(request, env, url)) return jsonRes({ error: "Unauthorized" }, 403);
        const body = await request.json().catch(() => null);
        const text = String(body?.text || "").trim();
        if (!text) return jsonRes({ error: "text required" }, 400);
        const notes = await loadOpsNotes(env);
        const item = {
          id: body?.id ? String(body.id) : `note-${Date.now()}`,
          category: String(body?.category || "현장메모").trim().slice(0, 24),
          text: text.slice(0, 500),
          updatedAt: new Date().toISOString(),
        };
        const next = [item, ...notes.filter((n) => n.id !== item.id)].slice(0, 100);
        await saveOpsNotes(env, next);
        return jsonRes({ ok: true, note: item, notes: next });
      }

      if (path === "/zion2026/ops-notes.json" && request.method === "DELETE") {
        if (!isAuthorizedAdminOrQuery(request, env, url)) return jsonRes({ error: "Unauthorized" }, 403);
        const id = (url.searchParams.get("id") || "").trim();
        if (!id) return jsonRes({ error: "id query param required" }, 400);
        const notes = await loadOpsNotes(env);
        const next = notes.filter((n) => n.id !== id);
        await saveOpsNotes(env, next);
        return jsonRes({ ok: true, notes: next });
      }

      // =====================================================================
      // 1-A4) PICKLE <-> ANTIGRAVITY SHARED CONVERSATION & INSTRUCTION LOG
      //       - GET  /zion2026/pickle-log.json   (admin JSON log list)
      //       - GET  /zion2026/pickle-log.md     (admin Markdown transcript)
      //       - POST /zion2026/pickle-log.json   (single or batch append)
      //       - GET  /zion2026/pickle-log/add    (GET fallback for fetch-only AIs)
      //       - DELETE /zion2026/pickle-log.json (?id=... or ?all=1)
      // =====================================================================
      if (path === "/zion2026/pickle-log.json" && request.method === "GET") {
        if (!isAuthorizedAdminOrQuery(request, env, url)) return jsonRes({ error: "Unauthorized" }, 403);
        const logs = await loadPickleLogs(env, {
          limit: url.searchParams.get("limit") || 50,
          kind: url.searchParams.get("kind") || "",
          q: url.searchParams.get("q") || "",
        });
        return jsonRes({ ok: true, count: logs.length, logs });
      }

      if (path === "/zion2026/pickle-log.md" && request.method === "GET") {
        if (!isAuthorizedAdminOrQuery(request, env, url)) return jsonRes({ error: "Unauthorized" }, 403);
        const logs = await loadPickleLogs(env, {
          limit: url.searchParams.get("limit") || 50,
          kind: url.searchParams.get("kind") || "",
          q: url.searchParams.get("q") || "",
        });
        return new Response(renderPickleLogsMarkdown(logs), {
          status: 200,
          headers: {
            ...BASE_CORS,
            "Content-Type": "text/markdown; charset=utf-8",
            "Cache-Control": "no-store",
          },
        });
      }

      if (path === "/zion2026/pickle-log.json" && request.method === "POST") {
        if (!isAuthorizedAdminOrQuery(request, env, url)) return jsonRes({ error: "Unauthorized" }, 403);
        const body = await request.json().catch(() => null);
        if (!body || typeof body !== "object") return jsonRes({ error: "JSON body required" }, 400);
        const rawList = Array.isArray(body) ? body : Array.isArray(body.entries) ? body.entries : [body];
        const normalized = [];
        rawList.slice(0, 50).forEach((item, idx) => {
          const n = normalizePickleLogEntry(item, idx);
          if (n) normalized.push(n);
        });
        if (normalized.length === 0) {
          return jsonRes({ error: "At least one of userText / replyText / title is required" }, 400);
        }
        await insertPickleLogs(env, normalized);
        return jsonRes({
          ok: true,
          savedCount: normalized.length,
          saved: normalized.map((n) => ({
            id: n.id,
            createdAt: n.created_at,
            createdAtKst: formatKstTime(n.created_at),
            sender: n.sender,
            kind: n.kind,
            title: n.title,
            userText: n.user_text,
            replyText: n.reply_text,
            tags: n.tags,
          })),
        });
      }

      if (path === "/zion2026/pickle-log/add" && request.method === "GET") {
        if (!isAuthorizedAdminOrQuery(request, env, url)) return jsonRes({ error: "Unauthorized" }, 403);
        const n = normalizePickleLogEntry({
          sender: url.searchParams.get("sender") || "pickle",
          kind: url.searchParams.get("kind") || "chat",
          title: url.searchParams.get("title") || "",
          userText: url.searchParams.get("u") || url.searchParams.get("user") || url.searchParams.get("text") || "",
          replyText: url.searchParams.get("p") || url.searchParams.get("reply") || "",
          tags: url.searchParams.get("tags") || "",
        });
        if (!n) return jsonRes({ error: "u (user text) or p (reply text) query param required" }, 400);
        await insertPickleLogs(env, [n]);
        return jsonRes({ ok: true, id: n.id, createdAtKst: formatKstTime(n.created_at) });
      }

      if (path === "/zion2026/pickle-log.json" && request.method === "DELETE") {
        if (!isAuthorizedAdminOrQuery(request, env, url)) return jsonRes({ error: "Unauthorized" }, 403);
        const allFlag = url.searchParams.get("all");
        const id = (url.searchParams.get("id") || "").trim();
        if (allFlag === "1" || allFlag === "true") {
          await env.DB.prepare("DELETE FROM pickle_logs").run();
          return jsonRes({ ok: true, clearedAll: true });
        }
        if (!id) return jsonRes({ error: "id or all=1 required" }, 400);
        await env.DB.prepare("DELETE FROM pickle_logs WHERE id = ?").bind(id).run();
        return jsonRes({ ok: true, deletedId: id });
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
        const slideStatus = buildSlideStatus(saved);
        const clientSource = String(body.source || request.headers.get("X-Client-Source") || "").toLowerCase();
        if (clientSource.includes("pickle") && cmd !== "SET_VOLUME" && cmd !== "AUDIO_ENDED") {
          const actionEntry = normalizePickleLogEntry({
            sender: "miniapp",
            kind: "action",
            title: `미니앱 원격명령: ${cmd}`,
            userText: JSON.stringify(body),
            replyText: `현재 슬라이드: ${slideStatus.currentSlide.number}/${slideStatus.currentSlide.total} ${slideStatus.currentSlide.label}`,
            tags: "미니앱,리모컨",
          });
          if (actionEntry && ctx && typeof ctx.waitUntil === "function") {
            ctx.waitUntil(insertPickleLogs(env, [actionEntry]).catch(() => {}));
          }
        }
        return jsonRes({ ok: true, remoteState: saved, ...slideStatus });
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
