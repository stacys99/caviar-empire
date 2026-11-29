import test from 'node:test';
import assert from 'node:assert/strict';
import { estateProgress } from '../server/estate-progress.js';
import { handle } from '../server/worker.js';
import { programId, restoreDaily, tasks } from '../src/daily.js';

test('cloud estate uses server dates, persists across sessions, and rejects duplicate writes', async () => {
  const customer = { customerId: 'gid://shopify/Customer/1', programId };
  const env = { SUPABASE_URL:'https://estate.test', SUPABASE_SERVICE_ROLE_KEY:'test-only' };
  let row;
  const request = async (target,options) => {
    const url = new URL(target);
    assert.equal(url.pathname,'/rest/v1/caviar_estate_progress');
    if (options.method === 'POST') {
      const data = JSON.parse(options.body);
      assert.equal(data.shopify_customer_id,customer.customerId);
      row ??= { timezone:data.timezone, revision:0, stage:0, daily:restoreDaily() };
      return new Response(null,{ status:201 });
    }
    assert.equal(url.searchParams.get('shopify_customer_id'),'eq.' + customer.customerId);
    if (options.method === 'PATCH') {
      if (url.searchParams.get('revision') !== 'eq.' + row.revision) return Response.json([]);
      row = { ...row, ...JSON.parse(options.body) };
    }
    return Response.json(row ? [row] : []);
  };
  async function action(input, date) {
    return estateProgress(customer,input,env,request,new Date(date + 'T18:00:00Z'));
  }
  const date = '2026-11-27';
  let state = await action({action:'load',timezone:'Asia/Kuala_Lumpur'},date);
  assert.equal(state.day,'2026-11-28');
  assert.equal((await action({action:'build',day:state.day,revision:state.revision},date)).status,'build-locked');
  const note = 'Sample practice and a documented outcome.';
  for (const [i,today] of ['2026-11-27','2026-11-28','2026-11-29'].entries()) {
    state = await action({ action:'load', timezone:'UTC' },today);
    assert.equal(state.timezone,'Asia/Kuala_Lumpur');
    for (const task of tasks) {
      const input = { action:'log', day:state.day, revision:state.revision, task:task.id, note, focus:'money' };
      if (i === 0 && task === tasks[0]) {
        const results = await Promise.all([action(input,today),action(input,today)]);
        assert.deepEqual(results.map(result => result.status).sort(),['reload','saved']);
        state = results.find(result => result.status === 'saved');
      } else {
        state = await action(input,today);
        assert.equal(state.status,'saved');
      }
      assert.equal((await action(input,today)).status,'reload');
    }
    assert.equal(Object.keys(state.daily.days).length,i + 1);
  }
  const build = { action:'build', day:state.day, revision:state.revision };
  assert.equal((await action(build,'2026-11-29')).stage,1);
  assert.equal((await action(build,'2026-11-29')).status,'reload');
  const anotherSession = await action({ action:'load', timezone:'UTC' },'2026-11-29');
  assert.equal(anotherSession.stage,1);
  assert.equal(Object.keys(anotherSession.daily.days).length,3);
  assert.equal((await action({ ...build, revision:anotherSession.revision },'2026-11-29')).status,'build-locked');
});

test('cloud estate API rejects signed-out and cross-origin requests before database access', async () => {
  const origin = 'https://caviar-empire-test.theroevault.workers.dev';
  const path = origin + '/api/estate-progress';
  const upstream = () => assert.fail('Unauthorized requests must not contact an upstream');
  for (const requestOrigin of [origin,'https://unrelated.test']) {
    const response = await handle(new Request(path,{ method:'POST', headers:{ Origin:requestOrigin }, body:'{}' }),{},upstream);
    assert.equal(response.status,403);
  }
});
