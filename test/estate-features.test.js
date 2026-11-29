import test from 'node:test';
import assert from 'node:assert/strict';
import { earnedRewards } from '../src/estate-rewards.js';
import { restore, logMission, upgrade, site } from '../src/progress.js';
import { handle } from '../server/worker.js';
import { checkHolder } from '../server/holder.js';

test('pillar rewards survive a build while unfinished or future daily work earns nothing', () => {
  let state = restore({ profile: { focus: 'money', goal: 'Track spending', start: 'I have a notebook', minutes: 15 } });
  state = logMission(state,'money',{
    goal:'Track spending',unit:'days',baseline:1,amount:1,notes:'I recorded my purchases and categorized each one.',
  }).state;
  state = restore(upgrade(state,site.x,site.z).state);
  assert.deepEqual([...earnedRewards(state)],['money']);
  state.daily = { days: {
    '2026-11-28': { track: 'mindset', notes: ['plan','do'] },
    '2026-11-29': { track: 'wellness', notes: ['plan','do','review'] },
    '2026-12-01': { track: 'mindset', notes: ['plan','do','review'] },
  } };
  assert.deepEqual([...earnedRewards(state,'2026-11-29')],['money','wellness']);
});

test('holder lookup confirms only an unburned Core asset in the configured collection', async () => {
  const wallet = 'wallet';
  const asset = {
    interface:'MplCoreAsset', burnt:false, ownership:{owner:wallet},
    grouping:[{group_key:'collection',group_value:'BQXaR236vBfTmgY3MUQ9eUfMr3g5n74aPdFexiyJntrV'}],
  };
  const env = { SOLANA_MAINNET_DAS_URL:'https://das.test/' };
  const reply = item => async (url, options) => {
    assert.equal(JSON.parse(options.body).params.ownerAddress,wallet);
    return Response.json({result:{items:[item]}});
  };
  assert.equal(await checkHolder(wallet,env,reply(asset)),'holder');
  assert.equal(await checkHolder(wallet,env,reply({...asset,burnt:true})),'no-holding');
  assert.equal(await checkHolder(wallet,env,reply({...asset,ownership:{owner:'someone else'}})),'no-holding');
  assert.equal(await checkHolder(wallet,env,reply({...asset,grouping:[]})),'no-holding');
  assert.equal(await checkHolder(wallet,env,async () => Response.json({error:{code:-1}})),'unavailable');
});

test('guidance requires same-origin graduate entitlement and returns validated provider output', async () => {
  const origin = 'https://caviar-empire-test.theroevault.workers.dev';
  const env = {
    SUPABASE_URL:'https://completion.test',SUPABASE_SERVICE_ROLE_KEY:'test-only',
    OPENAI_API_KEY:'test-only',OPENAI_MODEL:'test-model',
  };
  const profile = {focus:'money',goal:'Track spending',start:'I have a notebook',minutes:15};
  function post(headers) {
    return new Request(origin+'/api/guidance',{
      method:'POST',headers,body:JSON.stringify({profile,question:'How do I start?'}),
    });
  }
  const denied = await handle(post({Origin:'https://example.test'}),env,async () => assert.fail('unexpected upstream'));
  assert.equal(denied.status,403);
  const guest = await handle(post({Origin:origin}),env,async () => assert.fail('unexpected upstream'));
  assert.equal(guest.status,403);
  const response = await handle(post({Origin:origin,Cookie:'__Host-caviar-session=graduate'}),env,async (url, options) => {
    if (new URL(url).hostname === 'completion.test') return Response.json([{player_id:'player'}]);
    if (new URL(url).hostname !== 'api.openai.com') return Response.json({data:{customer:{
      id:'gid://shopify/Customer/1',metafield:{value:'{"program_id":"cm-intro-v1","status":"completed"}'},
    }}});
    const payload = JSON.parse(options.body);
    assert.equal(payload.store,false);
    assert.deepEqual(JSON.parse(payload.input).profile,profile);
    return Response.json({output:[{content:[{type:'output_text',text:'{"goal":"Track five purchases","action":"Make a list","mentor":"Review your list tomorrow."}'}]}]});
  });
  assert.deepEqual(await response.json(),{status:'generated',goal:'Track five purchases',action:'Make a list',mentor:'Review your list tomorrow.'});
});

test('voice speaks only an unexpired mentor response signed for the current graduate session', async () => {
  const origin = 'https://verification-caviar-empire-test.theroevault.workers.dev';
  const env = {
    SUPABASE_URL:'https://completion.test', SUPABASE_SERVICE_ROLE_KEY:'test-only',
    OPENAI_API_KEY:'mock-openai', OPENAI_MODEL:'mock-model', CERTIFICATE_PROOF_SECRET:'mock-signature-secret',
    ELEVENLABS_API_KEY:'mock-voice', ELEVENLABS_VOICE_ID:'mock-voice-id',
    MENTOR_LIMIT: { limit: async () => ({ success:true }) },
  };
  const mentor = 'Review your list tomorrow.';
  let speechCalls = 0;
  async function upstream(url, options) {
    const host = new URL(url).hostname;
    if (host === 'completion.test') return Response.json([{player_id:'player'}]);
    if (host === 'api.openai.com') return Response.json({output:[{content:[{
      type:'output_text',text:JSON.stringify({goal:'Track five purchases',action:'List recent purchases',mentor}),
    }]}]});
    if (host === 'api.elevenlabs.io') {
      speechCalls++;
      assert.equal(options.headers['xi-api-key'],'mock-voice');
      assert.deepEqual(JSON.parse(options.body),{text:mentor, model_id:'eleven_flash_v2_5'});
      return new Response(new Uint8Array([255,251,144,100]),{headers:{'Content-Type':'audio/mpeg'}});
    }
    return Response.json({data:{customer:{id:'gid://shopify/Customer/1',metafield:{
      value:'{"program_id":"cm-intro-v1","status":"completed"}',
    }}}});
  }
  function post(path, body, session = 'graduate', requestOrigin = origin) {
    return new Request(origin + '/api/guidance' + path,{
      method:'POST', headers:{Origin:requestOrigin,Cookie:'__Host-caviar-session=' + session}, body:JSON.stringify(body),
    });
  }
  const text = await handle(post('',{
    profile:{focus:'money',goal:'Track spending',start:'I have a notebook',minutes:15},question:'',
  }),env,upstream);
  assert.equal(text.status,200);
  const guidance = await text.json();
  const ticket = {...guidance.voice,text:guidance.mentor};
  assert.equal((await handle(post('/voice',ticket,'graduate','https://another.test'),env,upstream)).status,403);
  assert.equal((await handle(post('/voice',ticket,''),env,upstream)).status,403);
  assert.equal((await handle(post('/voice',ticket,'another-session'),env,upstream)).status,400);
  assert.equal((await handle(post('/voice',{...ticket, text:'Different text'}),env,upstream)).status,400);
  assert.equal((await handle(post('/voice',{...ticket, expires:0}),env,upstream)).status,400);
  const limited = {...env, MENTOR_LIMIT:{limit:async () => ({success:false})}};
  assert.equal((await handle(post('/voice',ticket),limited,upstream)).status,429);
  assert.equal(speechCalls,0);
  const voice = await handle(post('/voice',ticket),env,upstream);
  assert.equal(voice.status,200);
  assert.equal(voice.headers.get('Content-Type'),'audio/mpeg');
  assert.equal(voice.headers.get('Cache-Control'),'no-store');
  assert.deepEqual(new Uint8Array(await voice.arrayBuffer()),new Uint8Array([255,251,144,100]));
  assert.equal(speechCalls,1);
});
