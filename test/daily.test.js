import test from 'node:test';
import assert from 'node:assert/strict';
import { assignedTrack, construction, programId, countedDays, localDay, logTask, restoreDaily, tasks } from '../src/daily.js';
import { restore, site, upgrade } from '../src/progress.js';

const note = 'I recorded the action, its outcome, and my next adjustment.';

test('only the third distinct task counts the day and it cannot count again after building', () => {
  let state = { ...restore(), daily: restoreDaily() };
  const today = new Date();
  const day = localDay(new Date(today.getFullYear(),today.getMonth(),today.getDate()-2));
  assert.equal(logTask(state.daily,0,day,tasks[1].id,note),state.daily);
  for (const [index,task] of tasks.entries()) {
    state = { ...state,daily: logTask(state.daily,0,day,task.id,note) };
    assert.equal(countedDays(state.daily,0,day),index === 2 ? 1 : 0);
    assert.equal(logTask(state.daily,0,day,task.id,note),state.daily);
    if (index < 2) assert.equal(upgrade(state,site.x,site.z).state,state);
  }
  assert.equal(upgrade(state,site.x,site.z).state,state);
  for (const offset of [-1,0]) {
    const nextDay = localDay(new Date(today.getFullYear(),today.getMonth(),today.getDate()+offset));
    for (const task of tasks) state = { ...state,daily: logTask(state.daily,0,nextDay,task.id,note) };
  }
  state = upgrade(state,site.x,site.z).state;
  assert.equal(state.stage,1);
  assert.equal(countedDays(state.daily,1,day),0);
  assert.equal(logTask(state.daily,1,day,tasks[0].id,note),state.daily);
  assert.deepEqual(restoreDaily(JSON.parse(JSON.stringify(state.daily))),state.daily);
});

test('work can start at local midnight and partial days do not count', () => {
  const before = localDay(new Date(2026,10,28,23,59));
  const after = localDay(new Date(2026,10,29,0,0));
  assert.equal(before,'2026-11-28');
  assert.equal(after,'2026-11-29');
  let daily = logTask(restoreDaily(),1,before,tasks[0].id,note);
  for (const task of tasks) daily = logTask(daily,1,after,task.id,note);
  assert.equal(countedDays(daily,1,before),0);
  assert.equal(countedDays(daily,1,after),1);
});

test('construction adds a single piece on the third task and preserves the chosen assignment', () => {
  const day = '2026-11-28';
  let daily = restoreDaily();
  for (const [index,task] of tasks.entries()) {
    daily = logTask(daily,0,day,task.id,note,index ? 'money' : 'wellness');
    assert.deepEqual(construction(daily,0,day),{ pieces:index === 2 ? 1 : 0,total:3 });
    assert.equal(daily.days[day].track,'wellness');
  }
  assert.deepEqual(restoreDaily(daily),daily);
  assert.deepEqual(construction(daily,1,day),{ pieces:0,total:6 });
});

test('an incomplete day adds no construction and cannot carry tasks into tomorrow', () => {
  const first = '2026-11-28', next = '2026-11-29';
  let daily = restoreDaily();
  daily = logTask(daily,0,first,tasks[0].id,note);
  daily = logTask(daily,0,first,tasks[1].id,note);
  assert.deepEqual(construction(daily,0,next),{ pieces:0,total:3 });
  assert.equal(countedDays(daily,0,next),0);
});

test('the completed program assigns a stable activity each day and preserves existing in-progress work', () => {
  const dates = ['2026-11-28','2026-11-29','2026-11-30'];
  const rotation = dates.map(day => assignedTrack(programId,day));
  assert.equal(new Set(rotation).size,3);
  assert.deepEqual(dates.map(day => assignedTrack(programId,day)),rotation);
  assert.equal(assignedTrack(programId,dates[0],'wellness'),'wellness');
  assert.equal(assignedTrack('unverified-program',dates[0]),null);
});
