import { createHash, timingSafeEqual } from "node:crypto";
import { Redis } from "@upstash/redis";

const REDIS_KEY = "focuslog:state:v1";
const MAX_PAYLOAD_BYTES = 1_000_000;

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function getRedisClient() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}

function verifyPasscode(provided, expected) {
  if (!provided || !expected) return false;
  const a = createHash("sha256").update(String(provided)).digest();
  const b = createHash("sha256").update(String(expected)).digest();
  return timingSafeEqual(a, b);
}

function authorizeAndConfigure(request) {
  const redis = getRedisClient();
  if (!redis) {
    return {
      error: jsonResponse({ configured: false, reason: "missing_redis" }, 503)
    };
  }

  const expectedPasscode = process.env.APP_PASSCODE;
  if (!expectedPasscode) {
    return {
      error: jsonResponse({ configured: false, reason: "missing_passcode" }, 503)
    };
  }

  const providedPasscode = request.headers.get("x-focuslog-passcode") || "";
  if (!verifyPasscode(providedPasscode, expectedPasscode)) {
    return {
      error: jsonResponse({ configured: true, error: "invalid_passcode" }, 401)
    };
  }

  return { redis };
}

export async function GET(request) {
  try {
    const { redis, error } = authorizeAndConfigure(request);
    if (error) return error;

    const stored = await redis.get(REDIS_KEY);
    return jsonResponse({
      configured: true,
      state: stored && typeof stored === "object" ? stored : null
    });
  } catch (err) {
    console.error("GET /api/state failed:", err);
    return jsonResponse({ error: "server_error" }, 500);
  }
}

export async function PUT(request) {
  try {
    const { redis, error } = authorizeAndConfigure(request);
    if (error) return error;

    const rawText = await request.text();
    if (rawText.length > MAX_PAYLOAD_BYTES) {
      return jsonResponse({ error: "payload_too_large" }, 413);
    }

    let payload;
    try {
      payload = JSON.parse(rawText);
    } catch {
      return jsonResponse({ error: "invalid_json" }, 400);
    }

    if (!payload || !Array.isArray(payload.projects)) {
      return jsonResponse({ error: "invalid_state" }, 400);
    }

    const updatedAt = new Date().toISOString();
    const stateToSave = {
      ...payload,
      updatedAt
    };

    await redis.set(REDIS_KEY, stateToSave);
    return jsonResponse({ ok: true, updatedAt });
  } catch (err) {
    console.error("PUT /api/state failed:", err);
    return jsonResponse({ error: "server_error" }, 500);
  }
}
