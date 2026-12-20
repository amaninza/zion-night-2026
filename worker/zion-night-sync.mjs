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
        const [remoteState, audioCatalog, dispRes] = await Promise.all([
          loadRemoteState(env),
          loadAudioCatalog(env, url.origin),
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
          openDisputes,
          serverTime: Date.now(),
        });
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
        return jsonRes({ ok: true, remoteState: saved });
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
