import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, verify, createHash } from "node:crypto";
import { sendSignedGatewayRequest } from "../src/cloud-client.mjs";

const {publicKey,privateKey}=generateKeyPairSync("ed25519");
const identity={
  version:1,
  status:"active",
  gatewayId:"123e4567-e89b-42d3-a456-426614174000",
  privateKeyPem:privateKey.export({type:"pkcs8",format:"pem"}).toString(),
  gatewayEndpoint:"https://test-project.supabase.co/functions/v1/tikora-network-gateway",
  publishableKey:"sb_publishable_public_test_key_1234567890",
};

test("signed telemetry requests use fresh nonces, timestamps and no bearer secrets", async()=>{
  let captured;
  const now=()=>1800000000000;
  const payload={collectedAt:"2026-12-27T20:00:00.000Z",host:{platform:"linux"},network:{available:true,interfaces:[]}};
  const result=await sendSignedGatewayRequest({
    identity,path:"/v1/gateway/telemetry",payload,now,
    fetchImpl:async(url,init)=>{
      captured={url:String(url),init};
      return new Response(JSON.stringify({status:"telemetry_recorded"}),{status:202});
    },
  });
  assert.deepEqual(result,{status:"telemetry_recorded"});
  assert.ok(captured.url.endsWith("/v1/gateway/telemetry"));
  assert.equal(captured.init.headers.apikey,identity.publishableKey);
  assert.equal(captured.init.headers.authorization,undefined);
  assert.equal(captured.init.headers["x-tikora-gateway-id"],identity.gatewayId);
  assert.equal(captured.init.headers["x-tikora-timestamp"],"1800000000");
  assert.match(captured.init.headers["x-tikora-nonce"],/^[0-9a-f-]{36}$/);
  const bodyHash=createHash("sha256").update(captured.init.body).digest("hex");
  const message=[
    "TIKORA_NETWORK_GATEWAY_V1","POST","/v1/gateway/telemetry","1800000000",
    captured.init.headers["x-tikora-nonce"],bodyHash,
  ].join("\n");
  assert.equal(
    verify(null,Buffer.from(message),publicKey,Buffer.from(captured.init.headers["x-tikora-signature"],"base64url")),
    true,
  );
});

test("gateway sender refuses write routes and unpaired identities", async()=>{
  await assert.rejects(sendSignedGatewayRequest({identity,path:"/v1/gateway/configure"}),/supports signed heartbeat and telemetry only/);
  await assert.rejects(sendSignedGatewayRequest({identity:{...identity,status:"pending"},path:"/v1/gateway/heartbeat"}),/successfully paired gateway identity is required/);
});
