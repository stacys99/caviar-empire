import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../server/worker.js';

const origin = 'https://caviar-empire-test.theroevault.workers.dev';
const env = { SUPABASE_URL: 'https://completion.test', SUPABASE_SERVICE_ROLE_KEY: 'test-only', ASSETS: { fetch: async () => new Response('<main id="game"></main>') } };

test('sign-in requests a registered callback and S256, rejecting callbacks with the wrong state', async () => {
  const response = await handle(new Request(origin + '/auth/sign-in'),env);
  const location = new URL(response.headers.get('Location'));
  assert.equal(location.searchParams.get('redirect_uri'),origin + '/auth/callback');
  assert.equal(location.searchParams.get('code_challenge_method'),'S256');
  const flow = response.headers.get('Set-Cookie');
  assert.match(flow,/Secure; HttpOnly/);
  const denied = await handle(new Request(origin + '/auth/callback?code=test&state=wrong',{
    headers: { Cookie: flow.split(';')[0] },
  }),env,async () => assert.fail('Wrong state must not exchange a code'));
  assert.equal(denied.headers.get('Location'),origin + '/missions?sign-in=session-mismatch');
});

test('missions route only serves the game for a verified graduate', async () => {
  const guest = await handle(new Request(origin + '/missions'),env);
  const signIn = await guest.text();
  assert.match(signIn,/Enter your estate/);
  assert.match(signIn,/href="\/auth\/sign-in">Continue with The Roe Vault/);
  assert.doesNotMatch(signIn,/Shopify/i);
  const player = new Request(origin + '/missions',{ headers: { Cookie: '__Host-caviar-session=test' } });
  let syncAttempts = 0;
  const reply = (completed, rows = [{ player_id:'player' }], syncStatus = 201) => async (url,options) => {
    const endpoint = new URL(url);
    if (endpoint.hostname === 'completion.test') {
      if (endpoint.pathname === '/rest/v1/shopify_game_completions') {
        syncAttempts += 1;
        assert.equal(options.method,'POST');
        assert.equal(options.headers.Prefer,'resolution=ignore-duplicates,return=minimal');
        assert.equal(endpoint.searchParams.get('on_conflict'),'shopify_customer_id,program_id');
        assert.deepEqual(JSON.parse(options.body),{
          shopify_customer_id:'gid://shopify/Customer/1',program_id:'cm-intro-v1',
        });
        return new Response(null,{ status:syncStatus });
      }
      assert.equal(endpoint.pathname,'/rest/v1/program_completions');
      assert.equal(endpoint.searchParams.get('select'),'player_id,players!program_completions_player_id_fkey!inner(id),programs!program_completions_program_id_fkey!inner(id)');
      assert.equal(endpoint.searchParams.get('players.shopify_customer_id'),'eq.gid://shopify/Customer/1');
      assert.equal(endpoint.searchParams.get('programs.slug'),'eq.caviar-mindset-introduction');
      assert.equal(endpoint.searchParams.get('players.is_demo'),'eq.false');
      assert.equal(endpoint.searchParams.get('is_demo'),'eq.false');
      return Response.json(rows);
    }
    return Response.json({ data: { customer: {
    id: 'gid://shopify/Customer/1',
    metafield: completed ? { value: '{"program_id":"cm-intro-v1","status":"completed"}' } : null,
  } } });
  };
  const locked = await handle(player,env,reply(false));
  assert.equal(locked.status,403);
  assert.match(await locked.text(),/Complete Caviar Mindset Introduction first/);
  assert.equal(syncAttempts,0);
  const newGraduate = await handle(player,env,reply(true,[]));
  assert.equal(newGraduate.status,200);
  assert.equal(syncAttempts,1);
  const syncFailed = await handle(player,env,reply(true,[],503));
  assert.equal(syncFailed.status,503);
  const unavailable = await handle(player,{ ...env, SUPABASE_URL: undefined },reply(true));
  assert.equal(unavailable.status,503);
  const unlocked = await handle(player,env,reply(true));
  assert.equal(syncAttempts,2);
  const html = await unlocked.text();
  assert.match(html,/name="caviar-player"/);
  assert.match(html,/name="caviar-program" content="cm-intro-v1"/);
  assert.equal(unlocked.headers.get('Cache-Control'),'no-store');
});
