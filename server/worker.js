import { decodeAddress, verifyCertificate } from '../src/solana-certificate.js';
import { verifyCompletion } from './completion.js';
import { generateGuidance, speakGuidance } from './guidance.js';
import { checkHolder } from './holder.js';
import { estateProgress } from './estate-progress.js';

const demoOrigin = 'https://caviar-empire-test.theroevault.workers.dev';
const verificationOrigin = 'https://verification-caviar-empire-test.theroevault.workers.dev';
const account = 'https://account.theroevault.com';
const issuer = 'https://shopify.com/authentication/65024622658';
const clientId = 'e6d73bb8-b748-4f73-addc-110af55ad364';
const flowCookie = '__Host-caviar-flow';
const sessionCookie = '__Host-caviar-session';

const encode = value => btoa(String.fromCharCode(...new Uint8Array(value)))
  .replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const decode = value => Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),char => char.charCodeAt(0));
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));

function cookie(name, value, age) {
  return name + '=' + encodeURIComponent(value) + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + age;
}
function cookies(request) {
  const result = new Map();
  for (const entry of (request.headers.get('Cookie') ?? '').split(';')) {
    const split = entry.indexOf('=');
    if (split < 0) continue;
    try { result.set(entry.slice(0,split).trim(),decodeURIComponent(entry.slice(split+1))); } catch {}
  }
  return result;
}
function redirect(location, ...jar) {
  const headers = new Headers({ Location: location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  for (const entry of jar) headers.append('Set-Cookie',entry);
  return new Response(null,{ status: 303,headers });
}
function page(title, body, status = 200) {
  return new Response(`<!doctype html>
<html lang="en"><head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#151712">
  <title>${title} · Caviar Empire</title>
  <style>
    *{box-sizing:border-box}
    body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:24px;
      background:radial-gradient(ellipse at 50% 10%,#393426 0%,#1a1c15 47%,#11130f 100%);
      color:#f7f2e8;font:16px/1.6 system-ui,sans-serif}
    main{width:min(100%,450px);padding:clamp(24px,6vw,48px);
      background:linear-gradient(155deg,#25271e,#181a15);
      border:1px solid #645840;border-radius:18px;
      box-shadow:0 28px 75px #0005, inset 0 1px #fff1}
    header{display:flex;align-items:center;gap:13px;margin-bottom:30px;
      color:#e6cd9d;font-size:.75rem;font-weight:650;letter-spacing:.19em;text-transform:uppercase}
    .crest{display:grid;place-items:center;width:39px;height:39px;flex:none;
      border:1px solid #8c7756;border-radius:50%;font:16px/1 Georgia,serif;letter-spacing:.02em}
    h1{font:400 clamp(2rem,7vw,2.8rem)/1.08 Georgia,serif;letter-spacing:-.035em;margin:0 0 13px}
    p{margin:0 0 20px;color:#d0cbbd}
    a{color:#e8cc99;text-underline-offset:3px}
    .action,button{display:inline-flex;align-items:center;justify-content:center;min-height:48px;
      padding:10px 17px;border:1px solid #ecd1a2;border-radius:8px;background:#e6cc9d;color:#211b12;
      font:inherit;font-weight:650;text-align:center;text-decoration:none;cursor:pointer}
    .action{width:100%;margin-top:5px}
    .action:hover,button:hover{background:#f2dcaf}
    a:focus-visible,button:focus-visible{outline:2px solid #f7e2b5;outline-offset:4px}
    form{margin:0}
  </style>
</head><body>
  <main>
    <header><span class="crest" aria-hidden="true">CE</span><span>Caviar Empire</span></header>
    <h1>${title}</h1>
    ${body}
  </main>
</body></html>`, {
    status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' },
  });
}

async function startSignIn(origin) {
  const flow = { state: random(), nonce: random(), verifier: random() };
  const challenge = encode(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(flow.verifier)));
  const url = new URL(account + '/authentication/oauth/authorize');
  url.search = new URLSearchParams({
    client_id: clientId, response_type: 'code', redirect_uri: origin + '/auth/callback', scope: 'openid email customer-account-api:full',
    state: flow.state, nonce: flow.nonce, code_challenge: challenge, code_challenge_method: 'S256',
  });
  return redirect(url.href,cookie(flowCookie,JSON.stringify(flow),600));
}

async function verifyIdentity(token, nonce, request) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return 'identity-format';
    const parse = part => JSON.parse(new TextDecoder().decode(decode(part)));
    const head = parse(parts[0]), claims = parse(parts[1]);
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (head.alg !== 'RS256' || typeof head.kid !== 'string' || claims.iss !== issuer ||
      !audiences.includes(clientId) || (audiences.length > 1 && claims.azp !== clientId) ||
      !Number.isFinite(claims.exp) || claims.exp <= Date.now()/1000 ||
      typeof claims.sub !== 'string' || !claims.sub) return 'identity-claims';
    if (!nonce || claims.nonce !== nonce) return 'identity-nonce';
    const response = await request(account + '/authentication/.well-known/jwks.json',{ redirect: 'manual', headers: { Accept: 'application/json', 'User-Agent': 'Caviar-Empire-Test/1.0' } });
    if (!response.ok) return 'identity-keys-' + response.status;
    const { keys } = await response.json();
    const jwk = keys.find(key => key.kid === head.kid && key.kty === 'RSA');
    if (!jwk) return 'identity-key-missing';
    const key = await crypto.subtle.importKey('jwk',jwk,{ name: 'RSASSA-PKCS1-v1_5',hash: 'SHA-256' },false,['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1])) ? null : 'identity-signature';
  } catch { return 'identity-check'; }
}

async function finishSignIn(url, jar, request, origin) {
  const clear = cookie(flowCookie,'',0);
  const retry = reason => redirect(origin + '/missions?sign-in=' + reason,clear);
  let flow;
  try { flow = JSON.parse(jar.get(flowCookie)); } catch {}
  const code = url.searchParams.get('code');
  if (url.searchParams.has('error')) {
    const code = url.searchParams.get('error');
    const known = ['access_denied','invalid_client','invalid_request','invalid_scope','unauthorized_client','login_required'];
    return retry(known.includes(code) ? code : 'shopify-return');
  }
  if (!code) return retry('missing-code');
  if (!flow?.state || flow.state !== url.searchParams.get('state')) return retry('session-mismatch');
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(),8000);
  try {
    const response = await request(account + '/authentication/oauth/token',{
      method: 'POST', redirect: 'manual', signal: deadline.signal,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', 'User-Agent': 'Caviar-Empire-Test/1.0', Origin: origin },
      body: new URLSearchParams({ grant_type: 'authorization_code',client_id: clientId,redirect_uri: origin + '/auth/callback',code,code_verifier: flow.verifier }).toString(),
    });
    if (response.status >= 300 && response.status < 400) return retry('exchange-redirect');
    if (!response.ok) {
      const rejected = await response.json().catch(() => null);
      const known = ['invalid_client','invalid_grant','invalid_request','unauthorized_client'];
      return retry(known.includes(rejected?.error) ? 'exchange-' + rejected.error : 'exchange-http-' + response.status);
    }
    const token = await response.json().catch(() => null);
    const age = Math.min(Math.floor(token?.expires_in),3600);
    if (typeof token?.access_token !== 'string' || !token.access_token || !Number.isFinite(age) || age < 1) return retry('token-response');
    const identityError = await verifyIdentity(token.id_token,flow.nonce,request);
    if (identityError) return retry(identityError);
    const session = cookie(sessionCookie,token.access_token,age);
    if (session.length > 3900) return retry('session-size');
    return redirect(origin + '/missions',clear,session);
  } catch (error) {
    const description = String(error?.message ?? '');
    if (deadline.signal.aborted) return retry('exchange-timeout');
    if (/invocation/i.test(description)) return retry('exchange-runtime');
    if (/network|connect|fetch|certificate|ssl/i.test(description)) return retry('exchange-network');
    return retry('exchange-unavailable');
  } finally {
    clearTimeout(timer);
  }
}

function json(body,status = 200, session) {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  if (session) headers.append('Set-Cookie',session);
  return Response.json(body,{ status,headers });
}

const proofCookie = '__Host-caviar-certificate-proof';
const holderCookie = '__Host-caviar-holder-proof';

async function walletProof(request, jar, upstream, env, origin) {
  if (request.method !== 'POST' || request.headers.get('Origin') !== origin) return json({ status: 'forbidden' },403);
  const secret = env.CERTIFICATE_PROOF_SECRET;
  if (!secret) return json({ status: 'unavailable' },503);
  const token = jar.get(sessionCookie);
  const customer = await verifyCompletion(token,upstream,env);
  if (customer.status !== 'completed') return json({ status: customer.status },customer.status === 'unavailable' ? 503 : 403);
  const player = await sessionDigest(token);
  let data;
  try { data = await request.json(); } catch { return json({ status: 'invalid-request' },400); }
  if (!decodeAddress(data?.address)) return json({ status: 'invalid-address' },400);
  const isHolder = new URL(request.url).pathname.startsWith('/api/holder/');
  const challengeCookie = isHolder ? holderCookie : proofCookie;
  const current = isHolder ? { status: 'active', address: data.address, student: data.address }
    : await verifyCertificate(data.address,upstream,certificateProviders(env));
  if (current.status !== 'active') return json(current,current.status === 'unavailable' ? 503 : 400);
  if (new URL(request.url).pathname.endsWith('/challenge')) {
    const purpose = isHolder ? '888 VAULT Mainnet holder perks' : 'a Solana Devnet educational certificate';
    const message = 'CAVIAR EMPIRE: verify wallet control for ' + purpose
      + '. This is a message, not a transaction.\nAccount: ' + current.address + '\nChallenge: ' + random();
    const proof = { player, isHolder, address: current.address, message, expiresAt: Date.now()+300000 };
    const payload = JSON.stringify(proof);
    const signature = await sealProof(payload,secret);
    return json({ status: 'challenge', message, student: current.student },200,cookie(challengeCookie,JSON.stringify({payload,signature}),300));
  }
  const clear = cookie(challengeCookie,'',0);
  let proof;
  try {
    const envelope = JSON.parse(jar.get(challengeCookie));
    const key = await proofKey(secret);
    if (await crypto.subtle.verify('HMAC',key,decode(envelope.signature),new TextEncoder().encode(envelope.payload))) {
      proof = JSON.parse(envelope.payload);
    }
  } catch {}
  if (!proof || proof.player !== player || proof.isHolder !== isHolder || proof.address !== current.address || proof.expiresAt <= Date.now()) {
    return json({ status: 'challenge-expired' },400,clear);
  }
  try {
    if (typeof data.signature !== 'string' || !/^[A-Za-z0-9_-]{86}$/.test(data.signature)) throw new Error();
    const key = await crypto.subtle.importKey('raw',decodeAddress(current.student),{ name: 'Ed25519' },false,['verify']);
    const valid = await crypto.subtle.verify('Ed25519',key,decode(data.signature),new TextEncoder().encode(proof.message));
    if (valid && isHolder) {
      const status = await checkHolder(current.student,env,upstream);
      return json({ status },status === 'unavailable' ? 503 : 200,clear);
    }
    if (valid) return json({ ...current, status: 'wallet-verified' },200,clear);
  } catch {}
  return json({ status: 'wallet-mismatch' },400,clear);
}

function proofKey(secret) {
  return crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{ name: 'HMAC',hash: 'SHA-256' },false,['sign','verify']);
}
async function sealProof(payload,secret) {
  return encode(await crypto.subtle.sign('HMAC',await proofKey(secret),new TextEncoder().encode(payload)));
}

async function sessionDigest(value) {
  return encode(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
}

function certificateProviders(env) {
  if (!env.SOLANA_DEVNET_RPC_URL) return undefined;
  try {
    const url = new URL(env.SOLANA_DEVNET_RPC_URL);
    if (url.protocol === 'https:') return [url.href];
  } catch {}
  return undefined;
}

export async function handle(request, env, upstream = (url, options) => fetch(url, options)) {
  const url = new URL(request.url);
  const origin = url.origin === verificationOrigin ? verificationOrigin : demoOrigin;
  const jar = cookies(request);
  if (url.pathname === '/api/estate-progress') {
    if (request.method !== 'POST' || url.origin !== origin || request.headers.get('Origin') !== origin) {
      return json({ status: 'forbidden' },403);
    }
    const graduate = await verifyCompletion(jar.get(sessionCookie),upstream,env);
    if (graduate.status !== 'completed') return json({ status: graduate.status },graduate.status === 'unavailable' ? 503 : 403);
    let data;
    try {
      const body = await request.text();
      if (body.length > 4000) return json({ status: 'invalid' },413);
      data = JSON.parse(body);
    } catch { return json({ status: 'invalid' },400); }
    const { http, ...body } = await estateProgress(graduate,data,env,upstream);
    return json(body,http);
  }
  if (url.pathname === '/api/certificate' && request.method === 'GET') {
    const result = await verifyCertificate(url.searchParams.get('address'),upstream,certificateProviders(env));
    return json(result,result.status === 'unavailable' ? 503 : 200);
  }
  if (url.pathname === '/api/guidance' || url.pathname === '/api/guidance/voice') {
    if (request.method !== 'POST' || url.origin !== origin || request.headers.get('Origin') !== origin) {
      return json({ status: 'forbidden' },403);
    }
    const token = jar.get(sessionCookie);
    const graduate = await verifyCompletion(token,upstream,env);
    if (graduate.status !== 'completed') return json({ status: graduate.status },graduate.status === 'unavailable' ? 503 : 403);
    const voice = url.pathname.endsWith('/voice');
    let data;
    try {
      const body = await request.text();
      if (body.length > 4000) return json({ status: 'invalid' },413);
      data = JSON.parse(body);
    } catch { return json({ status: 'invalid' },400); }
    if (env.MENTOR_LIMIT) {
      const { success } = await env.MENTOR_LIMIT.limit({ key: graduate.customerId + (voice ? ':voice' : ':text') });
      if (!success) return json({ status: 'limited' },429);
    }
    const voiceReady = env.ELEVENLABS_API_KEY && env.ELEVENLABS_VOICE_ID && env.CERTIFICATE_PROOF_SECRET;
    if (voice) {
      if (!voiceReady) return json({ status: 'unavailable' },503);
      const player = await sessionDigest(token);
      const payload = JSON.stringify(['mentor-voice',player,data?.expires,data?.text]);
      try {
        if (typeof data.text !== 'string' || !data.text || data.text.length > 450 ||
          !Number.isSafeInteger(data.expires) || data.expires <= Date.now() ||
          typeof data.signature !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(data.signature) ||
          !await crypto.subtle.verify('HMAC',await proofKey(env.CERTIFICATE_PROOF_SECRET),
            decode(data.signature),new TextEncoder().encode(payload))) {
          return json({ status: 'invalid' },400);
        }
      } catch { return json({ status: 'invalid' },400); }
      return await speakGuidance(data.text,env,upstream) ?? json({ status: 'unavailable' },503);
    }
    const { http, ...body } = await generateGuidance(data,env,upstream);
    if (http === 200 && voiceReady) {
      const expires = Date.now() + 600000;
      const payload = JSON.stringify(['mentor-voice',await sessionDigest(token),expires,body.mentor]);
      body.voice = { expires, signature: await sealProof(payload,env.CERTIFICATE_PROOF_SECRET) };
    }
    return json(body,http);
  }
  if (['/api/certificate/challenge','/api/certificate/prove','/api/holder/challenge','/api/holder/prove'].includes(url.pathname)) {
    return walletProof(request,jar,upstream,env,origin);
  }
  if (url.pathname === '/auth/sign-in' && request.method === 'GET') return startSignIn(origin);
  if (url.pathname === '/auth/callback' && request.method === 'GET') return finishSignIn(url,jar,upstream,origin);
  if (url.pathname === '/auth/sign-out' && request.method === 'POST' && request.headers.get('Origin') === origin) {
    return redirect(origin + '/',cookie(sessionCookie,'',0),cookie(flowCookie,'',0));
  }
  if (url.pathname !== '/missions' || request.method !== 'GET') return env.ASSETS.fetch(request);

  const result = await verifyCompletion(jar.get(sessionCookie),upstream,env);
  const signOut = '<form method="post" action="/auth/sign-out"><button>Sign out of the game</button></form>';
  if (result.status === 'signed-out') {
    return page('Enter your estate','<p>' + (url.searchParams.has('sign-in')
      ? 'We couldn’t sign you in. Try again with your Roe Vault account.'
      : 'Continue with the Roe Vault account you used for Caviar Mindset Introduction.')
      + '</p><a class="action" href="/auth/sign-in">Continue with The Roe Vault</a>');
  }
  if (result.status === 'unavailable') {
    const response = page('Verification temporarily unavailable','<p>Try again shortly.</p><a href="/missions">Retry</a>',503);
    if (url.origin === verificationOrigin && result.check) response.headers.set('X-Caviar-Verification',result.check);
    return response;
  }
  if (result.status === 'locked') {
    return page('Complete Caviar Mindset Introduction first','<p>Your course completion has not been recorded for this account.</p>' + signOut,403);
  }
  const identity = await sessionDigest(result.customerId);
  const game = await env.ASSETS.fetch(new Request(url.origin + '/'));
  if (!game.ok) return page('Game preview unavailable','<p>Try again shortly.</p>',503);
  const html = (await game.text()).replace('<main id="game"', '<meta name="caviar-player" content="' + identity + '"><meta name="caviar-program" content="' + result.programId + '"><main id="game"');
  return new Response(html,{
    headers: { 'Content-Type': 'text/html; charset=utf-8','Cache-Control': 'no-store','Referrer-Policy': 'no-referrer','X-Frame-Options': 'DENY' },
  });
}

export default { fetch: (request,env) => handle(request,env) };
