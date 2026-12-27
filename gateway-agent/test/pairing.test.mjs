import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { verify, createPublicKey } from "node:crypto";
import { createGatewayIdentity } from "../src/pairing.mjs";

const endpoint="https://test-project.supabase.co/functions/v1/tikora-network-gateway";
const publishableKey="sb_publishable_public_test_key_1234567890";
const pairingId="123e4567-e89b-42d3-a456-426614174000";
const gatewayId="223e4567-e89b-42d3-a456-426614174000";
const challenge="A".repeat(43);
const code="B".repeat(43);
const body=(payload,status=200)=>new Response(JSON.stringify(payload),{status,headers:{"content-type":"application/json"}});

async function temporaryIdentityPath() {
  const dir=await mkdtemp(path.join(tmpdir(),"tikora-agent-test-"));
  return {dir,file:path.join(dir,"identity.json")};
}

test("pairing stores a protected Ed25519 private identity only after server confirmation", async t => {
  const {dir,file}=await temporaryIdentityPath();
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const calls=[];
  const result=await createGatewayIdentity({
    code,
    gatewayName:"Home Gateway",
    endpoint,
    publishableKey,
    identityPath:file,
    fetchImpl:async (url,init) => {
      calls.push({url:String(url),init});
      if(String(url).endsWith("/v1/pairing/claim")) {
        const payload=JSON.parse(init.body);
        assert.equal(payload.code,code);
        assert.match(payload.public_key,/^[A-Za-z0-9+/]+=*$/);
        assert.equal(init.headers.apikey,publishableKey);
        assert.equal(init.headers.authorization,undefined);
        return body({pairing_id:pairingId,challenge,expires_at:new Date(Date.now()+300000).toISOString()});
      }
      if(String(url).endsWith("/v1/pairing/complete")) {
        const payload=JSON.parse(init.body);
        const pending=JSON.parse(await readFile(file+".pending","utf8"));
        const key=createPublicKey({key:Buffer.from(pending.publicKey,"base64"),format:"der",type:"spki"});
        const message="TIKORA_NETWORK_PAIRING_V1\n"+pairingId+"\n"+challenge;
        const valid=verify(null,Buffer.from(message),key,Buffer.from(payload.signature,"base64url"));
        assert.equal(valid,true);
        assert.deepEqual(payload.capabilities,{writeAccess:false,operations:[],discovery:["local-network-interfaces","host-telemetry"]});
        return body({gateway_id:gatewayId,status:"active"});
      }
      throw new Error("Unexpected pairing endpoint "+url);
    },
  });
  assert.equal(result.gatewayId,gatewayId);
  const identity=JSON.parse(await readFile(file,"utf8"));
  assert.equal(identity.status,"active");
  assert.equal(identity.gatewayId,gatewayId);
  assert.equal(identity.pairingId,pairingId);
  assert.equal(identity.privateKeyPem.includes("PRIVATE KEY"),true);
  assert.equal(identity.publishableKey,publishableKey);
  assert.equal(identity.code,undefined);
  if(process.platform!=="win32") assert.equal((await stat(file)).mode&0o077,0);
  assert.equal(calls.length,2);
});

test("refuses to overwrite an existing paired gateway identity before network access", async t => {
  const {dir,file}=await temporaryIdentityPath();
  t.after(()=>rm(dir,{recursive:true,force:true}));
  await writeFile(file,"existing",{mode:0o600});
  let called=false;
  await assert.rejects(
    createGatewayIdentity({
      code,endpoint,publishableKey,identityPath:file,
      fetchImpl:async()=>{called=true;throw new Error("must not be called");},
    }),
    /will not be overwritten/,
  );
  assert.equal(called,false);
});

test("does not finalize an identity when the server rejects proof completion", async t => {
  const {dir,file}=await temporaryIdentityPath();
  t.after(()=>rm(dir,{recursive:true,force:true}));
  await assert.rejects(
    createGatewayIdentity({
      code,endpoint,publishableKey,identityPath:file,
      fetchImpl:async url=>{
        if(String(url).endsWith("/v1/pairing/claim")) return body({pairing_id:pairingId,challenge,expires_at:new Date(Date.now()+300000).toISOString()});
        return body({error:"gateway_proof_of_possession_failed"},401);
      },
    }),
    /proof was rejected/,
  );
  await assert.rejects(stat(file));
  // A claimed identity is retained in a protected pending file so an uncertain
  // completion can be recovered without losing the matching private key.
  const pending=JSON.parse(await readFile(file+".pending","utf8"));
  assert.equal(pending.status,"pending-completion");
});
