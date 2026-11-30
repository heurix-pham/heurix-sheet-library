/**
 * Cloudflare Worker: Edge Auth (User+Pass -> HMAC Token), Rate Limiter, Edge Cache & Private R2 Proxy.
 * Protects R2 Class B operations from unauthenticated requests and DDoS bursts.
 */

export interface Env {
  BUCKET: R2Bucket;
  AUTH_USERS_JSON: string; // Secret JSON: {"username":"password", ...}
  TOKEN_SECRET: string;    // Secret random string for HMAC-SHA256
  ALLOWED_ORIGINS?: string;
  TOKEN_TTL_SECONDS?: string;
  RATE_LIMIT_PER_MIN?: string;
}

const ipBuckets = new Map<string, { count: number; resetAt: number }>();

function corsHeaders(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get("Origin") || "*";
  const allowed = (env.ALLOWED_ORIGINS || "*").split(",").map((s) => s.trim());
  const allowOrigin = allowed.includes("*") || allowed.includes(origin) ? origin : allowed[0] || "*";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function checkRateLimit(ip: string, limit: number): boolean {
  const now = Date.now();
  const rec = ipBuckets.get(ip);
  if (!rec || now >= rec.resetAt) {
    ipBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (rec.count >= limit) return false;
  rec.count += 1;
  return true;
}

function b64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function unb64url(str: string): Uint8Array {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function signToken(username: string, secret: string, ttlSeconds: number): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ u: username, exp })));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)));
  return `${payload}.${b64url(sig)}`;
}

async function verifyToken(token: string, secret: string): Promise<{ u: string; exp: number } | null> {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const ok = await crypto.subtle.verify(
    "HMAC",
    key,
    unb64url(sigB64),
    new TextEncoder().encode(payloadB64),
  );
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(unb64url(payloadB64)));
  if (!payload || typeof payload.exp !== "number" || payload.exp < Math.floor(Date.now() / 1000)) {
    return null;
  }
  return payload;
}

function timingSafeEqual(a: string, b: string): boolean {
  const ab = new TextEncoder().encode(a);
  const bb = new TextEncoder().encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const cors = corsHeaders(req, env);
    if (req.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(req.url);
    const ip = req.headers.get("CF-Connecting-IP") || "unknown";
    const limit = Number(env.RATE_LIMIT_PER_MIN || "120");
    if (!checkRateLimit(ip, limit)) {
      return new Response(JSON.stringify({ error: "rate_limited" }), {
        status: 429,
        headers: { ...cors, "Content-Type": "application/json", "Retry-After": "60" },
      });
    }

    if (url.pathname === "/health") {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    if (url.pathname === "/auth/login" && req.method === "POST") {
      if (!checkRateLimit(`login:${ip}`, 15)) {
        return new Response(JSON.stringify({ error: "too_many_login_attempts" }), {
          status: 429,
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }
      let body: { username?: string; password?: string };
      try {
        body = await req.json();
      } catch {
        return new Response(JSON.stringify({ error: "invalid_json" }), {
          status: 400,
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }
      const user = String(body.username || "").trim();
      const pass = String(body.password || "");
      const usersMap: Record<string, string> = JSON.parse(env.AUTH_USERS_JSON || "{}");
      const expected = usersMap[user];
      if (!user || !expected || !timingSafeEqual(pass, expected)) {
        return new Response(JSON.stringify({ error: "invalid_credentials" }), {
          status: 401,
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }
      const ttl = Number(env.TOKEN_TTL_SECONDS || "604800");
      const token = await signToken(user, env.TOKEN_SECRET, ttl);
      return new Response(JSON.stringify({ token, username: user, expiresIn: ttl }), {
        status: 200,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    if (url.pathname.startsWith("/files/") && (req.method === "GET" || req.method === "HEAD")) {
      const authHeader = req.headers.get("Authorization") || "";
      const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
      const token = bearer || url.searchParams.get("token") || "";
      const claims = token ? await verifyToken(token, env.TOKEN_SECRET) : null;
      if (!claims) {
        return new Response(JSON.stringify({ error: "unauthorized" }), {
          status: 401,
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }

      const key = decodeURIComponent(url.pathname.slice("/files/".length));
      if (!key || key.includes("..")) {
        return new Response(JSON.stringify({ error: "invalid_key" }), {
          status: 400,
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }

      // Edge cache lookup before hitting R2 (saves Class B operations)
      const cache = caches.default;
      const cacheKey = new Request(`https://r2-edge-cache.internal/${encodeURIComponent(key)}`, {
        method: "GET",
      });
      if (req.method === "GET") {
        const cached = await cache.match(cacheKey);
        if (cached) {
          const respHeaders = new Headers(cached.headers);
          for (const [k, v] of Object.entries(cors)) respHeaders.set(k, v);
          respHeaders.set("X-Cache", "HIT");
          return new Response(cached.body, { status: cached.status, headers: respHeaders });
        }
      }

      const obj = await env.BUCKET.get(key);
      if (!obj) {
        return new Response(JSON.stringify({ error: "not_found" }), {
          status: 404,
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }

      const headers = new Headers();
      obj.writeHttpMetadata(headers);
      headers.set("ETag", obj.httpEtag);
      headers.set("Content-Type", key.endsWith(".json") ? "application/json; charset=utf-8" : "text/plain; charset=utf-8");
      headers.set("Cache-Control", "public, max-age=86400");
      for (const [k, v] of Object.entries(cors)) headers.set(k, v);
      headers.set("X-Cache", "MISS");

      const resp = new Response(req.method === "HEAD" ? null : obj.body, { status: 200, headers });
      if (req.method === "GET") {
        ctx.waitUntil(cache.put(cacheKey, resp.clone()));
      }
      return resp;
    }

    return new Response(JSON.stringify({ error: "not_found" }), {
      status: 404,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  },
};
