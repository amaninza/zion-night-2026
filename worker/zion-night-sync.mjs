const MAX_PARTICIPANT_BYTES = 16384;
const MAX_LEASE_BYTES = 4096;
const MEM_CACHE_TTL_MS = 1500;

let memSnapshot = null; // { json: string, etag: string, at: number }
let inFlightSnapshot = null; // Promise<{ json: string, etag: string, at: number }> | null

const BASE_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, X-Admin-Passcode, If-None-Match",
  "Access-Control-Expose-Headers": "ETag",
  "Access-Control-Max-Age": "86400",
};

function computeEtag(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return '"' + str.length + "-" + (h >>> 0).toString(36) + '"';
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
  const expected = (env && env.ADMIN_PASSCODE) ? String(env.ADMIN_PASSCODE) : "";
  if (!provided || !expected) return false;
  const enc = new TextEncoder();
  const a = enc.encode(provided);
  const b = enc.encode(expected);
  if (a.byteLength !== b.byteLength) return false;
  return crypto.subtle.timingSafeEqual(a, b);
}

async function loadSnapshotFromD1(env) {
  const [pRes, jRes, lRes, tRes] = await env.DB.batch([
    env.DB.prepare("SELECT id, data FROM participants ORDER BY updated_at DESC"),
    env.DB.prepare("SELECT id, data FROM judge_scores"),
    env.DB.prepare("SELECT account_key, data FROM security_leases"),
    env.DB.prepare("SELECT id, data FROM takeover_requests ORDER BY updated_at DESC LIMIT 100"),
  ]);

  const participants = {};
  for (const r of pRes.results || []) {
    try {
      participants[r.id] = JSON.parse(r.data);
    } catch {}
  }

  const judgeScores = {};
  for (const r of jRes.results || []) {
    try {
      judgeScores[r.id] = JSON.parse(r.data);
    } catch {}
  }

  const activeLeases = {};
  for (const r of lRes.results || []) {
    try {
      activeLeases[r.account_key] = JSON.parse(r.data);
    } catch {}
  }

  const takeoverRequests = [];
  for (const r of tRes.results || []) {
    try {
      takeoverRequests.push(JSON.parse(r.data));
    } catch {}
  }

  const json = JSON.stringify({
    participants,
    judgeScores,
    security: { activeLeases, takeoverRequests },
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

  // Preserve message & admin curations against out-of-order packets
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

  // Preserve motto, live heart count, and pastor award flags against out-of-order packets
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
          return new Response(null, {
            status: 304,
            headers: edgeCacheHeaders,
          });
        }

        return new Response(snap.json, {
          status: 200,
          headers: {
            ...edgeCacheHeaders,
            "Content-Type": "application/json; charset=utf-8",
          },
        });
      }

      // 2) Atomic Motto Empathy Toggle (POST /zion2026/participants/:id/like.json)
      const mLike = path.match(/^\/zion2026\/participants\/(.+)\/like\.json$/);
      if (mLike && request.method === "POST") {
        const key = decodeURIComponent(mLike[1]);
        const body = await request.json().catch(() => ({}));
        const delta = body.delta === -1 ? -1 : 1;
        const row = await env.DB.prepare("SELECT data FROM participants WHERE id = ?")
          .bind(key)
          .first();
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

      // 3) Lightweight Single-Account Lease Acquire / Release (/zion2026/security/leases/:key.json)
      const mLease = path.match(/^\/zion2026\/security\/leases\/(.+)\.json$/);
      if (mLease && request.method === "PUT") {
        const accountKey = decodeURIComponent(mLease[1]);
        const text = await request.text();
        if (text.length > MAX_LEASE_BYTES) return jsonRes({ error: "Payload too large" }, 413);
        const lease = JSON.parse(text);
        if (!lease || typeof lease.sessionToken !== "string") {
          return jsonRes({ error: "Invalid lease" }, 400);
        }
        const existingRow = await env.DB.prepare(
          "SELECT data FROM security_leases WHERE account_key = ?"
        )
          .bind(accountKey)
          .first();
        if (existingRow && existingRow.data && !isAuthorizedAdmin(request, env)) {
          try {
            const existingLease = JSON.parse(existingRow.data);
            if (
              existingLease &&
              existingLease.sessionToken &&
              existingLease.sessionToken !== lease.sessionToken
            ) {
              return jsonRes(
                { ok: false, conflict: true, existingLease },
                409
              );
            }
          } catch {}
        }
        const normalizedLease = { ...lease, accountKey };
        await env.DB.prepare(
          "INSERT INTO security_leases (account_key, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(account_key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at"
        )
          .bind(accountKey, JSON.stringify(normalizedLease), Date.now())
          .run();
        invalidateIsolateCache();
        return jsonRes({ ok: true, accountKey });
      }

      if (mLease && request.method === "DELETE") {
        const accountKey = decodeURIComponent(mLease[1]);
        const token = url.searchParams.get("token") || "";
        const isAdmin = isAuthorizedAdmin(request, env);
        if (!isAdmin) {
          const existingRow = await env.DB.prepare(
            "SELECT data FROM security_leases WHERE account_key = ?"
          )
            .bind(accountKey)
            .first();
          if (existingRow && existingRow.data) {
            try {
              const existingLease = JSON.parse(existingRow.data);
              if (existingLease?.sessionToken && existingLease.sessionToken !== token) {
                return jsonRes({ error: "Session mismatch" }, 403);
              }
            } catch {}
          }
        }
        await env.DB.prepare("DELETE FROM security_leases WHERE account_key = ?")
          .bind(accountKey)
          .run();
        invalidateIsolateCache();
        return jsonRes({ ok: true, released: accountKey });
      }

      // 4) Lightweight Single Takeover Request (POST /zion2026/security/takeovers.json)
      if (path === "/zion2026/security/takeovers.json" && request.method === "POST") {
        const text = await request.text();
        if (text.length > MAX_LEASE_BYTES) return jsonRes({ error: "Payload too large" }, 413);
        const reqObj = JSON.parse(text);
        if (!reqObj || typeof reqObj.id !== "string" || typeof reqObj.accountKey !== "string") {
          return jsonRes({ error: "Invalid takeover request" }, 400);
        }
        await env.DB.prepare(
          "INSERT INTO takeover_requests (id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at"
        )
          .bind(reqObj.id, JSON.stringify(reqObj), Date.now())
          .run();
        invalidateIsolateCache();
        return jsonRes({ ok: true, id: reqObj.id });
      }

      // 5) Upsert Single Participant with Lossless Field Merge (PUT /zion2026/participants/:id.json)
      const mPart = path.match(/^\/zion2026\/participants\/(.+)\.json$/);
      if (mPart && request.method === "PUT") {
        const key = decodeURIComponent(mPart[1]);
        const text = await request.text();
        if (text.length > MAX_PARTICIPANT_BYTES) {
          return jsonRes({ error: "Payload too large" }, 413);
        }
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed.id !== "string" || typeof parsed.name !== "string") {
          return jsonRes({ error: "Invalid participant payload" }, 400);
        }
        const isAdmin = isAuthorizedAdmin(request, env);
        const existingRow = await env.DB.prepare("SELECT data FROM participants WHERE id = ?")
          .bind(key)
          .first();
        let existing = null;
        if (existingRow && existingRow.data) {
          try {
            existing = JSON.parse(existingRow.data);
          } catch {}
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

      // 6) Admin Delete Single Participant (DELETE /zion2026/participants/:id.json)
      if (mPart && request.method === "DELETE") {
        if (!isAuthorizedAdmin(request, env)) return jsonRes({ error: "Unauthorized" }, 403);
        const key = decodeURIComponent(mPart[1]);
        await env.DB.batch([
          env.DB.prepare("DELETE FROM participants WHERE id = ?").bind(key),
          env.DB.prepare("DELETE FROM security_leases WHERE account_key = ?").bind(`MEMBER:${key}`),
        ]);
        invalidateIsolateCache();
        purgeEdgeSnapshot(ctx);
        return jsonRes({ ok: true, deleted: key });
      }

      // 7) Admin Wipe All Participants + Security Leases (DELETE /zion2026/participants.json)
      if (path === "/zion2026/participants.json" && request.method === "DELETE") {
        if (!isAuthorizedAdmin(request, env)) return jsonRes({ error: "Unauthorized" }, 403);
        await env.DB.batch([
          env.DB.prepare("DELETE FROM participants"),
          env.DB.prepare("DELETE FROM security_leases"),
          env.DB.prepare("DELETE FROM takeover_requests"),
          env.DB.prepare("DELETE FROM kv_state WHERE k = 'security'"),
        ]);
        invalidateIsolateCache();
        purgeEdgeSnapshot(ctx);
        return jsonRes({ ok: true, cleared: true });
      }

      // 8) Judge Score Sheet Upsert (PUT /zion2026/judgeScores/:id.json)
      const mJudge = path.match(/^\/zion2026\/judgeScores\/(.+)\.json$/);
      if (mJudge && request.method === "PUT") {
        const key = decodeURIComponent(mJudge[1]);
        const text = await request.text();
        if (text.length > MAX_PARTICIPANT_BYTES) {
          return jsonRes({ error: "Payload too large" }, 413);
        }
        JSON.parse(text);
        await env.DB.prepare(
          "INSERT INTO judge_scores (id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at"
        )
          .bind(key, text, Date.now())
          .run();
        invalidateIsolateCache();
        return jsonRes({ ok: true, id: key });
      }

      // 9) Bulk Security State Update (Admin full state replace / Legacy client upsert)
      if (path === "/zion2026/security.json" && request.method === "PUT") {
        const text = await request.text();
        if (text.length > 262144) return jsonRes({ error: "Payload too large" }, 413);
        const incoming = JSON.parse(text);
        const now = Date.now();
        const isAdmin = isAuthorizedAdmin(request, env);

        if (isAdmin) {
          const stmts = [
            env.DB.prepare("DELETE FROM security_leases"),
            env.DB.prepare("DELETE FROM takeover_requests"),
            env.DB.prepare("DELETE FROM kv_state WHERE k = 'security'"),
          ];
          for (const [k, v] of Object.entries(incoming.activeLeases || {})) {
            stmts.push(
              env.DB.prepare(
                "INSERT INTO security_leases (account_key, data, updated_at) VALUES (?, ?, ?)"
              ).bind(k, JSON.stringify(v), now)
            );
          }
          for (const r of (incoming.takeoverRequests || []).slice(0, 100)) {
            if (r && r.id) {
              stmts.push(
                env.DB.prepare(
                  "INSERT INTO takeover_requests (id, data, updated_at) VALUES (?, ?, ?)"
                ).bind(r.id, JSON.stringify(r), now)
              );
            }
          }
          // Chunk D1 batch to <= 80 statements per call
          for (let i = 0; i < stmts.length; i += 80) {
            await env.DB.batch(stmts.slice(i, i + 80));
          }
          invalidateIsolateCache();
          purgeEdgeSnapshot(ctx);
          return jsonRes({ ok: true, adminReplaced: true });
        }

        // Legacy non-admin fallback: insert only new leases/takeovers without overwriting existing ones
        const stmts = [];
        for (const [k, v] of Object.entries(incoming.activeLeases || {})) {
          stmts.push(
            env.DB.prepare(
              "INSERT OR IGNORE INTO security_leases (account_key, data, updated_at) VALUES (?, ?, ?)"
            ).bind(k, JSON.stringify(v), now)
          );
        }
        for (const r of (incoming.takeoverRequests || []).slice(0, 20)) {
          if (r && r.id) {
            stmts.push(
              env.DB.prepare(
                "INSERT OR IGNORE INTO takeover_requests (id, data, updated_at) VALUES (?, ?, ?)"
              ).bind(r.id, JSON.stringify(r), now)
            );
          }
        }
        for (let i = 0; i < stmts.length; i += 80) {
          await env.DB.batch(stmts.slice(i, i + 80));
        }
        invalidateIsolateCache();
        return jsonRes({ ok: true });
      }

      // Serve static frontend via ASSETS binding if attached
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
