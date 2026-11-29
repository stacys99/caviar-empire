import { submitLesson } from '../src/program.js';

import test from 'node:test';
import assert from 'node:assert/strict';
import { balance, complete, cost, logMission, missions, nearby, restore, site, stages, upgrade } from '../src/progress.js';

const entry = { goal: 'Build an emergency fund', unit: 'dollars saved', baseline: 20, amount: 20, notes: 'I set a budget and moved the savings to a separate account.' };

test('all seven upgrades require new work in all three pillars and persist', () => {
  let state = restore();
  assert.deepEqual(stages, ['Empty lot','Park bench','Tent','Apartment','House','Mansion','Grand mansion','Skyscraper']);
  assert.equal(nearby(state,0,0),undefined);
  for (let stage = 0; stage < stages.length - 1; stage++) {
    assert.equal(upgrade(state,site.x,site.z).state,state);
    for (const { id } of missions) {
      state = logMission(state,id,{ ...entry, amount: entry.baseline * (stage+1) }).state;
      assert.equal(logMission(state,id,entry).state,state);
    }
    assert.equal(balance(state),cost(state));
    assert.deepEqual(restore(JSON.parse(JSON.stringify(state))),state);
    state = upgrade(state,site.x,site.z).state;
    assert.equal(state.stage,stage+1);
    assert.equal(balance(state),0);
  }
  assert.equal(complete(state),true);
  assert.equal(upgrade(state,site.x,site.z).state,state);
});

test('goal setup and amount alone do not complete a challenge', () => {
  const state = restore();
  for (const invalid of [{...entry,goal:' '},{...entry,amount:1},{...entry,notes:'done'}]) {
    assert.equal(logMission(state,'money',invalid).state,state);
  }
});

test('previously built houses are preserved when migrating legacy progress', () => {
  assert.equal(restore({ completed:['money','mindset','wellness'],built:true }).stage,4);
  assert.equal(restore({ completed:['money'],built:true }).stage,0);
});

test('the bench requires the chosen focus even if an optional mission has earned enough credits', () => {
  const profile = { focus: 'wellness', goal: 'Build a walking routine', start: 'I walk on weekends.', minutes: 30 };
  let state = restore({ profile });
  state = logMission(state,'money',entry).state;
  assert.equal(balance(state),cost(state));
  assert.equal(upgrade(state,site.x,site.z).state,state);
  state = logMission(state,'wellness',{ ...entry, goal: profile.goal, unit: 'walks completed', baseline: 2, amount: 2 }).state;
  state = upgrade(state,site.x,site.z).state;
  assert.equal(state.stage,1);
  assert.deepEqual(restore(state).profile,profile);
  assert.equal(cost(state),600);
});

test('Money Foundations lessons unlock bench and tent in sequence', () => {
  const response = {
    evidence: 'I reviewed seven days and wrote down the results.',
    next: 'I set a weekly cap and will compare the next week.',
  };
  let state = restore({ program: { id: 'money-foundations', entries: [] } });
  assert.equal(upgrade(state,site.x,site.z).state,state);
  assert.equal(submitLesson(state.program,1,response),null);
  for (let lesson = 0; lesson < 2; lesson++) {
    state = { ...state, program: submitLesson(state.program,lesson,response) };
    assert.deepEqual(restore(state),state);
    state = upgrade(state,site.x,site.z).state;
    assert.equal(state.stage,lesson + 1);
  }
  assert.equal(balance(state),0);
  assert.equal(cost(state),900);
});

test('the Caviar Mindset intro gates its missions, then its missions gate the first upgrades', async () => {
  const { checkIntro, restoreIntro } = await import('../src/intro.js');
  const entry = { evidence: 'I rehearsed the talk after lunch and timed it.', next: 'Next time I will practise the opening separately.' };
  let state = restore({ intro: { answers: [], entries: [entry] } });
  assert.equal(state.intro.entries.length,0);
  assert.equal(checkIntro(state.intro,0),null);
  state = { ...state, intro: checkIntro(state.intro,1) };
  assert.equal(restoreIntro({ ...state.intro, entries: [entry] }).entries.length,0);
  state = { ...state, intro: checkIntro(state.intro,2) };
  assert.equal(upgrade(state,site.x,site.z).state,state);
  for (let i = 1; i <= 2; i++) {
    state = { ...state, intro: restoreIntro({ ...state.intro, entries: [...state.intro.entries,entry] }) };
    state = upgrade(state,site.x,site.z).state;
    assert.equal(state.stage,i);
    assert.deepEqual(restore(state),state);
  }
});
