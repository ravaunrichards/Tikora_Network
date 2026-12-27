import test from "node:test";
import http from "node:http";
import assert from "node:assert/strict";
import { createAgentServer } from "../src/server.mjs";

async function withServer(run) {
  const server = createAgentServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

test("health endpoint is loopback-only and does not cache", async () => {
  await withServer(async base => {
    const response = await fetch(`${base}/health`, { headers: { Host: "127.0.0.1" } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), {
      status: "ok",
      service: "tikora-network-gateway-agent",
      mode: "read-only"
    });
  });
});

test("rejects non-loopback Host headers", async () => {
  await withServer(async base => {
    const url = new URL(`${base}/health`);
    const response = await new Promise((resolve, reject) => {
      const request = http.get({
        hostname: "127.0.0.1",
        port: Number(url.port),
        path: url.pathname,
        headers: { host: "192.168.1.1" }
      }, resolve);
      request.once("error", reject);
    });
    let body = "";
    for await (const chunk of response) body += chunk;
    assert.equal(response.statusCode, 403);
    assert.deepEqual(JSON.parse(body), { error: "local_host_only" });
  });
});

test("rejects browser origins outside the explicit allowlist", async () => {
  await withServer(async base => {
    const response = await fetch(`${base}/api/v1/interfaces`, {
      headers: { Host: "127.0.0.1", Origin: "https://untrusted.example" }
    });
    assert.equal(response.status, 403);
    assert.deepEqual(await response.json(), { error: "origin_not_allowed" });
    assert.equal(response.headers.get("access-control-allow-origin"), null);
  });
});

test("allows only read methods and rejects all write methods", async () => {
  await withServer(async base => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      const response = await fetch(`${base}/api/v1/interfaces`, {
        method,
        headers: { Host: "127.0.0.1" }
      });
      assert.equal(response.status, 405, `${method} must remain disabled`);
      assert.deepEqual(await response.json(), { error: "read_only_agent" });
    }
  });
});

test("approved TIKORA origin receives exact-origin CORS headers", async () => {
  await withServer(async base => {
    const origin = "https://tikora-frontend-v2-tgs5.onrender.com";
    const response = await fetch(`${base}/api/v1/capabilities`, {
      headers: { Host: "127.0.0.1", Origin: origin }
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), origin);
    assert.equal(response.headers.get("vary"), "Origin");
  });
});
