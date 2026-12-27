import test from "node:test";
import assert from "node:assert/strict";
import { createNetworkApiHandler } from "../../supabase/functions/tikora-network-api/handler.mjs";

const allowedOrigin = "https://tikora-frontend-v2-tgs5.onrender.com";
const env = new Map([
  ["SUPABASE_URL", "https://wqakxkumflxptmhwktoz.supabase.co"],
  ["SUPABASE_ANON_KEY", "test-publishable-key"],
]);

function makeHandler(fetchImpl = async () => new Response(JSON.stringify({
  id: "123e4567-e89b-12d3-a456-426614174000",
}), { status: 200, headers: { "content-type": "application/json" } })) {
  return createNetworkApiHandler({ env: { get: key => env.get(key) }, fetchImpl });
}

test("requires a bearer session before returning API status", async () => {
  const response = await makeHandler()(new Request("https://api.example/health"));
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "authentication_required" });
});

test("verifies bearer token with the existing Supabase Auth user endpoint", async () => {
  let authRequest;
  const handler = makeHandler(async (url, init) => {
    authRequest = { url: String(url), init };
    return new Response(JSON.stringify({ id: "123e4567-e89b-12d3-a456-426614174000" }), { status: 200 });
  });
  const response = await handler(new Request("https://api.example/v1/me", {
    headers: { authorization: "Bearer existing-user-access-token", origin: allowedOrigin },
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    authenticated: true,
    user: { id: "123e4567-e89b-12d3-a456-426614174000" },
  });
  assert.equal(authRequest.url, "https://wqakxkumflxptmhwktoz.supabase.co/auth/v1/user");
  assert.equal(authRequest.init.headers.authorization, "Bearer existing-user-access-token");
  assert.equal(authRequest.init.headers.apikey, "test-publishable-key");
  assert.equal(response.headers.get("access-control-allow-origin"), allowedOrigin);
});

test("rejects expired or invalid Supabase sessions", async () => {
  const handler = makeHandler(async () => new Response("{}", { status: 401 }));
  const response = await handler(new Request("https://api.example/v1/me", {
    headers: { authorization: "Bearer expired-token" },
  }));
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "invalid_or_expired_session" });
});

test("rejects origins outside the explicit TIKORA allowlist", async () => {
  const response = await makeHandler()(new Request("https://api.example/v1/me", {
    headers: { origin: "https://attacker.example", authorization: "Bearer token" },
  }));
  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { error: "origin_not_allowed" });
});

test("rejects all write methods", async () => {
  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    const response = await makeHandler()(new Request("https://api.example/v1/me", {
      method,
      headers: { authorization: "Bearer token" },
    }));
    assert.equal(response.status, 405);
    assert.deepEqual(await response.json(), { error: "method_not_allowed" });
  }
});

test("does not expose email, metadata, or token in the identity response", async () => {
  const handler = makeHandler(async () => new Response(JSON.stringify({
    id: "123e4567-e89b-12d3-a456-426614174000",
    email: "private@example.com",
    user_metadata: { role: "admin" },
    app_metadata: { role: "owner" },
  }), { status: 200 }));
  const response = await handler(new Request("https://api.example/v1/me", {
    headers: { authorization: "Bearer token" },
  }));
  const body = await response.json();
  assert.deepEqual(body, {
    authenticated: true,
    user: { id: "123e4567-e89b-12d3-a456-426614174000" },
  });
});

test("supports a publishable key map when legacy anon env is absent", async () => {
  const handler = createNetworkApiHandler({
    env: { get: key => key === "SUPABASE_URL" ? env.get(key) :
      key === "SUPABASE_PUBLISHABLE_KEYS" ? JSON.stringify({ default: "sb_publishable_test" }) : null },
    fetchImpl: async (_url, init) => {
      assert.equal(init.headers.apikey, "sb_publishable_test");
      return new Response(JSON.stringify({ id: "123e4567-e89b-12d3-a456-426614174000" }), { status: 200 });
    },
  });
  const response = await handler(new Request("https://api.example/v1/status", {
    headers: { authorization: "Bearer token" },
  }));
  assert.equal(response.status, 200);
});

test("routes requests through the Supabase function URL prefix", async () => {
  const response = await makeHandler()(new Request(
    "https://wqakxkumflxptmhwktoz.supabase.co/functions/v1/tikora-network-api/v1/me",
    { headers: { authorization: "Bearer token" } },
  ));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    authenticated: true,
    user: { id: "123e4567-e89b-12d3-a456-426614174000" },
  });
});

test("strips both canonical and short Supabase function route prefixes", async () => {
  for (const path of [
    "/functions/v1/tikora-network-api/v1/me",
    "/tikora-network-api/v1/me",
  ]) {
    const response = await makeHandler()(new Request(`https://api.example${path}`, {
      headers: { authorization: "Bearer token" },
    }));
    assert.equal(response.status, 200, path);
    assert.deepEqual(await response.json(), {
      authenticated: true,
      user: { id: "123e4567-e89b-12d3-a456-426614174000" },
    });
  }
});
