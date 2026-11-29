import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../server/worker.js';
import { roeProgram, verifyCertificate } from '../src/solana-certificate.js';

const origin = 'https://caviar-empire-test.theroevault.workers.dev';
const address = 'AfhiiKv67itcdtCbzoBpMLfBxmYeXPsyigf7b8W748Rq';
const account = (student, revoked = false) => {
  const data = Buffer.alloc(113);
  Buffer.from('cae5dedc74144a43','hex').copy(data);
  Buffer.from(student).copy(data,8);
  data[40] = 4;
  data[72] = 9;
  data.writeBigInt64LE(1770000000n,104);
  data[112] = Number(revoked);
  return { owner: roeProgram, executable: false, data: [data.toString('base64'),'base64'] };
};

test('verification checks the finalized program-owned educational account and revocation', async () => {
  function rpc(data) {
    return async (_url,options) => {
      const query = JSON.parse(options.body);
      assert.equal(query.params[1].commitment,'finalized');
      return Response.json({ result: { value:data } });
    };
  }
  const valid = account(new Uint8Array(32).fill(2));
  assert.equal((await verifyCertificate(address,rpc(valid))).status,'active');
  assert.equal((await verifyCertificate(address,rpc(account(new Uint8Array(32),true)))).status,'revoked');
  assert.equal((await verifyCertificate(address,rpc({...valid,owner:'11111111111111111111111111111111'}))).status,'wrong-account');
  assert.equal((await verifyCertificate(address,rpc({...valid,data:['AAAAAAAAAAA=','base64']}))).status,'wrong-account');
  assert.equal((await verifyCertificate(address,rpc(null))).status,'not-found');
});

test('a graduate proves wallet control with a signed, session-bound challenge', async () => {
  const {publicKey,privateKey} = await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  const student = await crypto.subtle.exportKey('raw',publicKey);
  async function upstream(url) {
    if (new URL(url).hostname === 'completion.test') return Response.json([{player_id:'player'}]);
    if (new URL(url).hostname === 'api.devnet.solana.com') return Response.json({ result: { value:account(student) } });
    return Response.json({ data: { customer: { id:'gid://shopify/Customer/1',metafield:{ value:'{"program_id":"cm-intro-v1","status":"completed"}' } } } });
  }
  function post(path,data,cookies) {
    return handle(new Request(origin+'/api/certificate/'+path,{
      method:'POST',headers:{ Origin:origin,Cookie:cookies,'Content-Type':'application/json' },body:JSON.stringify(data),
    }),{ CERTIFICATE_PROOF_SECRET:'test-only-server-secret', SUPABASE_URL:'https://completion.test', SUPABASE_SERVICE_ROLE_KEY:'test-only' },upstream);
  }
  const login = '__Host-caviar-session=first-session';
  const challenge = await post('challenge',{address},login);
  assert.equal(challenge.status,200);
  const proof = challenge.headers.get('Set-Cookie').split(';')[0];
  const {message} = await challenge.json();
  const signature = Buffer.from(await crypto.subtle.sign('Ed25519',privateKey,new TextEncoder().encode(message))).toString('base64url');
  assert.equal((await (await post('prove',{address,signature},'__Host-caviar-session=other-session; '+proof)).json()).status,'challenge-expired');
  assert.equal((await (await post('prove',{address,signature},login+'; '+proof+'tampered')).json()).status,'challenge-expired');
  assert.equal((await (await post('prove',{address,signature},login+'; '+proof)).json()).status,'wallet-verified');
});
