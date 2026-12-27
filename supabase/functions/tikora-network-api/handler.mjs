const DEFAULT_ALLOWED_ORIGINS = new Set([
  "https://tikora-frontend-v2-tgs5.onrender.com",
  "https://tikora-network.onrender.com",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

function json(status, body, origin, allowedOrigins) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store, max-age=0",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "vary": "Origin",
  };
  if (origin && allowedOrigins.has(origin)) {
    headers["access-control-allow-origin"] = origin;
    headers["access-control-allow-methods"] = "GET, OPTIONS";
    headers["access-control-allow-headers"] = "Authorization, apikey, Content-Type";
    headers["access-control-max-age"] = "600";
  }
  return new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
}

function resolveApiKey(env) {
  const direct = env.get("SUPABASE_ANON_KEY") || env.get("SUPABASE_PUBLISHABLE_KEY");
  if (direct) return direct;
  const keySet = env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (keySet) {
    try {
      const parsed = JSON.parse(keySet);
      if (typeof parsed.default === "string") return parsed.default;
    } catch {
      // Invalid platform key configuration is reported as a server configuration error.
    }
  }
  return null;
}

export function createNetworkApiHandler({ env, fetchImpl = fetch, allowedOrigins = DEFAULT_ALLOWED_ORIGINS }) {
  return async function handle(request) {
    const origin = request.headers.get("origin");
    if (origin && !allowedOrigins.has(origin)) {
      return json(403, { error: "origin_not_allowed" }, null, allowedOrigins);
    }

    if (request.method === "OPTIONS") {
      return json(204, {}, origin, allowedOrigins);
    }
    if (request.method !== "GET") {
      return json(405, { error: "method_not_allowed" }, origin, allowedOrigins);
    }

    const authHeader = request.headers.get("authorization") || "";
    const match = authHeader.match(/^Bearer\s+([^\s]+)$/i);
    if (!match) {
      return json(401, { error: "authentication_required" }, origin, allowedOrigins);
    }

    const supabaseUrl = env.get("SUPABASE_URL");
    const apiKey = resolveApiKey(env);
    if (!supabaseUrl || !apiKey) {
      return json(503, { error: "auth_provider_not_configured" }, origin, allowedOrigins);
    }

    let verifiedUser;
    try {
      const authResponse = await fetchImpl(new URL("/auth/v1/user", supabaseUrl), {
        method: "GET",
        headers: {
          apikey: apiKey,
          authorization: `Bearer ${match[1]}`,
          accept: "application/json",
        },
        signal: AbortSignal.timeout(8000),
      });
      if (authResponse.status === 401 || authResponse.status === 403) {
        return json(401, { error: "invalid_or_expired_session" }, origin, allowedOrigins);
      }
      if (!authResponse.ok) {
        return json(503, { error: "auth_provider_unavailable" }, origin, allowedOrigins);
      }
      verifiedUser = await authResponse.json();
    } catch {
      return json(503, { error: "auth_provider_unavailable" }, origin, allowedOrigins);
    }

    if (!verifiedUser || typeof verifiedUser.id !== "string" || !/^[0-9a-f-]{36}$/i.test(verifiedUser.id)) {
      return json(401, { error: "invalid_or_expired_session" }, origin, allowedOrigins);
    }

    const url = new URL(request.url);
    const functionPrefix = "/functions/v1/tikora-network-api";
    const shortPrefix = "/tikora-network-api";
    const pathname = url.pathname.startsWith(functionPrefix)
      ? url.pathname.slice(functionPrefix.length) || "/"
      : url.pathname.startsWith(shortPrefix)
        ? url.pathname.slice(shortPrefix.length) || "/"
        : url.pathname;
    if (pathname === "/health" || pathname === "/v1/status") {
      return json(200, {
        status: "ok",
        service: "tikora-network-api",
        apiVersion: "v1",
        mode: "authenticated-read-only",
      }, origin, allowedOrigins);
    }
    if (pathname === "/v1/me") {
      return json(200, {
        authenticated: true,
        user: { id: verifiedUser.id },
      }, origin, allowedOrigins);
    }
    return json(404, { error: "route_not_found" }, origin, allowedOrigins);
  };
}
