import { setupEstateTools } from './estate-tools.js?v=mentor-voice-1';
import { earnedRewards, rewards } from './estate-rewards.js';
import { setupCertificate } from './certificate.js?v=keyboard-fix-1';
import * as T from '../vendor/three.module.js';
import { makeWorld, makePlayer } from './world.js?v=estate-rewards-1';
import { balance, challenges, complete, cost, logMission, missions, nearby, programStage, ready, requiredMissions, restore, site, stages, upgrade } from './progress.js?v=cloud-progress-1';

import { checkIntro, introLessons, introMissions, restoreIntro } from './intro.js';
import { lessons, submitLesson } from './program.js';
import { assignment, plans, restoreProfile } from './personalize.js';

import { assignedTrack, assignments, construction, countedDays, daysNeeded, localDay, logTask, programId, restoreDaily, tasks } from './daily.js?v=daily-assigned-1';

const params = new URLSearchParams(location.search);
const mode = params.get('demo');
const freshPlaytest = mode === 'graduate' && params.get('playtest') === 'fresh';
const playerKey = document.querySelector('meta[name=caviar-player]')?.content;
const completedProgram = playerKey
  ? document.querySelector('meta[name=caviar-program]')?.content
  : mode === 'graduate' ? programId : null;
const dailyDemo = completedProgram === programId;
const dailyLabel = playerKey ? 'Verified graduate' : 'Demo graduate';
const lockedDemo = mode === 'learner';
const get = id => document.getElementById(id);
const saveKey = playerKey ? 'caviar-empire-player-' + playerKey : freshPlaytest ? 'caviar-empire-fresh-playtest-v1' : dailyDemo ? 'caviar-empire-daily-demo-v1' : 'caviar-empire-founders-plot-v1';
const localSaveKey = playerKey ? saveKey + '-preferences' : saveKey;

try {
  if (lockedDemo) {
    const lock = get('course-lock');
    lock.addEventListener('cancel', event => event.preventDefault());
    lock.showModal();
  } else start();
} catch (error) {
  console.error(error);
  get('error').textContent = 'The 3D scene could not start. Try a browser with WebGL 2 and hardware acceleration enabled.';
  get('error').hidden = false;
}

function start() {
  let raw;
  try { raw = JSON.parse(localStorage.getItem(localSaveKey) ?? localStorage.getItem(saveKey)); } catch {}
  let state = restore(playerKey ? { profile: raw?.profile, coachingAction: raw?.coachingAction } : raw);
  if (dailyDemo) state.daily = restoreDaily(playerKey ? undefined : raw?.daily);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(54,1,.1,170);
  const renderer = new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.shadowMap.enabled = true;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-label','3D view of Founders’ Plot');
  get('world').append(canvas);
  const world = makeWorld(scene,[...missions,site]);
  const characterKey = playerKey ? 'caviar-empire-character-' + playerKey : freshPlaytest ? 'caviar-empire-fresh-character-v1' : 'caviar-empire-character-v1';
  const setup = get('character');
  const form = get('character-form');
  const nameInput = get('character-name');
  let character;
  try { character = JSON.parse(localStorage.getItem(characterKey)); } catch {}
  if (!character?.name?.trim || !character.name.trim() || !['boy','girl'].includes(character.appearance)) character = null;
  const player = makePlayer(scene);
  player.body.position.set(.3,0,4.8);
  const keys = new Set();
  let yaw = .06, pitch = .24, stride = 0, last = performance.now(), timer;
  const position = player.body.position;
  const aim = new T.Vector3(), destination = new T.Vector3();
  const cameraRay = new T.Ray();
  const houseBounds = new T.Box3(new T.Vector3(-5.5,.02,-16.45),new T.Vector3(2.1,4.96,-9.12));
  const hit = new T.Vector3();
  const demo = get('demo');
  setupCertificate(Boolean(playerKey),dailyDemo,() => keys.clear());
  const tools = setupEstateTools({
    verified: Boolean(playerKey), getState: () => state, saveGoal, openDaily: dailyDemo ? openDaily : null, updateWorld: refresh,
    stopMovement: () => keys.clear(),
  });
  const prompt = get('prompt');
  const challenge = get('challenge');
  const challengeForm = get('challenge-form');
  let activeMission;
  const dailyDialog = get('daily');
  const dailyForm = get('daily-form');
  let activeDay = localDay();
  let cloudRevision = null;
  let cloudBusy = false;

  async function syncEstate(action, details = {}) {
    if (cloudBusy) return;
    cloudBusy = true;
    const submit = dailyForm.querySelector('button[type=submit], button:not([type])');
    if (submit) submit.disabled = true;
    const error = get('daily-error');
    error.textContent = action === 'load' ? 'Loading saved progress…' : 'Saving progress…';
    try {
      const response = await fetch('/api/estate-progress',{
        method:'POST',
        headers:{ 'Content-Type':'application/json' },
        body:JSON.stringify({ action, day:activeDay, revision:cloudRevision, ...details }),
        signal:AbortSignal.timeout(30000),
      });
      const result = await response.json();
      if (result.status === 'reload' && !Number.isInteger(result.revision)) {
        error.textContent = 'Progress changed in another tab. Reopen Today’s tasks to refresh.';
        notify(error.textContent);
        return;
      }
      if (!['saved','reload'].includes(result.status) || !Number.isInteger(result.revision)) {
        error.textContent = result.status === 'invalid-task' ? 'Describe what you did in at least 20 characters.'
          : result.status === 'build-locked' ? 'Finish the required daily missions before building.'
          : 'Could not confirm saved progress. Reopen Today’s tasks to check before retrying.';
        notify(error.textContent);
        return;
      }
      const previous = earnedRewards(state,activeDay);
      const oldStage = state.stage;
      activeDay = result.day;
      cloudRevision = result.revision;
      state = { ...state, stage:result.stage, daily:restoreDaily(result.daily) };
      const unlocked = [...earnedRewards(state,activeDay)].filter(key => !previous.has(key)).map(key => rewards[key]);
      refresh();
      if (blocked(position.x,position.z)) position.set(site.x,0,site.z);
      if (dailyDialog.open) renderDaily();
      error.textContent = result.status === 'reload' ? 'Progress changed. Check the current task before submitting again.' : '';
      if (result.status === 'reload') notify(error.textContent);
      else if (action === 'build' && state.stage !== oldStage) notify(stages[state.stage] + ' unlocked.');
      else if (action === 'log') notify((state.daily.days[activeDay]?.notes.length === tasks.length ? 'Day complete. One construction piece added.' : 'Task saved.') + (unlocked.length ? ' Unlocked · ' + unlocked.join(', ') : ''));
    } catch {
      error.textContent = 'Could not confirm saved progress. Reopen Today’s tasks to check before retrying.';
      notify(error.textContent);
    } finally {
      cloudBusy = false;
      if (submit) submit.disabled = cloudRevision === null;
    }
  }

  function loadEstate() {
    return syncEstate('load',{ timezone:Intl.DateTimeFormat().resolvedOptions().timeZone });
  }

  function renderDaily() {
    const entry = state.daily.days[activeDay];
    const notes = entry?.notes ?? [];
    const used = entry && entry.stage !== state.stage;
    const task = tasks[notes.length];
    const track = assignedTrack(completedProgram,activeDay,entry?.track ?? state.profile?.focus);
    const build = construction(state.daily,state.stage,activeDay);
    const benchParts = ['Legs', 'Seat', 'Backrest'];
    const nextPart = state.stage === 0 && build.pieces < build.total ? ' · Next piece: ' + benchParts[build.pieces] : '';
    get('daily-build').textContent = complete(state) ? 'Estate complete'
      : stages[state.stage + 1] + ' construction · ' + build.pieces + ' / ' + build.total + ' pieces' + nextPart;
    if (!complete(state) && build.pieces === build.total) {
      get('daily-build').textContent += ' · Visit the build marker to finish.';
    }
    get('daily-assignment').textContent = assignments[track]?.name ?? '';
    get('daily-assignment').hidden = complete(state);
    get('daily-summary').textContent = 'Caviar Mindset Introduction · ' + dailyLabel + ' · ' + activeDay
      + (used || !task ? ' · Day counted' : ' · ' + notes.length + ' / ' + tasks.length + ' tasks logged');
    get('daily-list').replaceChildren(...tasks.map(({ title },index) => {
      const item = document.createElement('li');
      item.textContent = title + (notes[index] ? ' · Done' : '');
      return item;
    }));
    dailyForm.hidden = Boolean(used || !task || complete(state));
    const context = get('daily-context');
    const previousDay = Object.keys(state.daily.days).filter(date =>
      date < activeDay && state.daily.days[date].track === track && state.daily.days[date].notes.length === tasks.length).sort().at(-1);
    const prior = notes.length ? notes[0] : previousDay && state.daily.days[previousDay].notes[2];
    const personal = state.profile ? 'Your goal · ' + state.profile.goal + (state.coachingAction ? ' · ' + state.coachingAction : '') : '';
    context.textContent = [personal, prior ? (notes.length ? 'Today’s plan: ' : 'Your last adjustment: ') + prior : ''].filter(Boolean).join('\n');
    context.hidden = dailyForm.hidden || !context.textContent;
    dailyForm.reset();
    get('daily-error').textContent = '';
    const action = state.profile?.focus === track ? state.coachingAction : null;
    const prompt = action ? (notes.length === 0 ? action + ' Record when and where you’ll do it and what you’ll measure.' : task?.prompt)
      : assignments[track]?.prompts[notes.length] ?? task?.prompt;
    get('daily-task').textContent = prompt ?? '';
  }
  function openDaily() {
    keys.clear();
    if (!playerKey) syncDay();
    renderDaily();
    dailyDialog.showModal();
    if (playerKey) loadEstate();
  }
  function syncDay() {
    const today = localDay();
    if (today === activeDay) return;
    activeDay = today;
    refresh();
    if (dailyDialog.open) renderDaily();
  }
  if (dailyDemo) {
    get('open-program').hidden = true;
    get('edit-plan').hidden = true;
    get('open-daily').hidden = false;
    get('game-signout').hidden = !playerKey;
    get('open-daily').addEventListener('click',openDaily);
    if (!playerKey) setInterval(syncDay,1000);
    dailyForm.addEventListener('submit',event => {
      event.preventDefault();
      if (playerKey) {
        if (cloudRevision === null || cloudBusy) return;
        const note = new FormData(dailyForm).get('note');
        const index = state.daily.days[activeDay]?.notes.length ?? 0;
        syncEstate('log',{ task:tasks[index]?.id, note, focus:state.profile?.focus });
        return;
      }
      if (localDay() !== activeDay) {
        syncDay();
        get('daily-error').textContent = 'A new day has started. Log work for today.';
        return;
      }
      const note = new FormData(dailyForm).get('note');
      const entry = state.daily.days[activeDay];
      const index = entry?.notes.length ?? 0;
      const track = assignedTrack(completedProgram,activeDay,entry?.track ?? state.profile?.focus);
      const daily = logTask(state.daily,state.stage,activeDay,tasks[index]?.id,note,track);
      if (daily === state.daily) {
        get('daily-error').textContent = 'Describe what you did in at least 20 characters.';
        return;
      }
      commit({ state: { ...state,daily }, message: index === tasks.length - 1 ? 'Day complete. One construction piece added.' : 'Task logged. Complete all three today to add a piece.' });
      renderDaily();
    });
  }
  const planDialog = get('plan');
  const planForm = get('plan-form');
  const planFields = planForm.elements;
  const programDialog = get('program');
  const lessonForm = get('lesson-form');
  let returnToPlan = false;
  let lessonIndex = 0;
  const introCheck = get('intro-check');

  function showIntroCheck(intro) {
    const lesson = introLessons[intro.answers.length];
    introCheck.hidden = !lesson;
    if (!lesson) return;
    get('intro-lesson').textContent = 'Lesson ' + (intro.answers.length + 1) + ' · ' + lesson.title;
    get('intro-teaching').textContent = lesson.teaching;
    get('intro-question').textContent = lesson.question;
    get('intro-feedback').textContent = '';
    get('intro-options').replaceChildren(...lesson.options.map((option,index) => {
      const label = document.createElement('label'), input = document.createElement('input');
      input.type = 'radio';
      input.name = 'answer';
      input.value = index;
      input.required = true;
      label.append(input,document.createTextNode(option));
      return label;
    }));
  }
  introCheck.addEventListener('submit',event => {
    event.preventDefault();
    const value = new FormData(introCheck).get('answer');
    const intro = value === null ? null : checkIntro(state.intro,Number(value));
    if (!intro) {
      get('intro-feedback').textContent = introLessons[state.intro.answers.length].hint;
      return;
    }
    const passed = intro.answers.length === introLessons.length;
    commit({ state: { ...state, intro }, message: passed ? 'Caviar Mindset Introduction complete. Missions unlocked.' : 'Lesson passed.' });
    renderProgram();
  });
  get('choose-intro').addEventListener('click',() => {
    commit({ state: { ...state, intro: { answers: [], entries: [] } }, message: 'Caviar Mindset Introduction selected.' });
    renderProgram();
  });

  function renderProgram() {
    const intro = state.intro;
    const program = intro ?? state.program;
    const completed = program?.entries.length ?? 0;
    const courseReady = !intro || intro.answers.length === introLessons.length;
    const waitingForBuild = programStage(state) && completed > state.stage;
    lessonIndex = completed;
    const lesson = (intro ? introMissions : lessons)[lessonIndex];
    get('program-title').textContent = intro ? 'Caviar Mindset Introduction' : program ? 'Money Foundations' : 'Learning programs';
    get('program-choose').hidden = Boolean(intro);
    get('choose-program').hidden = Boolean(program);
    get('program-back').hidden = Boolean(program);
    get('close-program').hidden = !program;
    lessonForm.hidden = !program || !lesson || waitingForBuild || !courseReady;
    introCheck.hidden = true;
    if (intro) showIntroCheck(intro);
    get('program-intro').textContent = waitingForBuild
      ? 'Mission complete. Visit the build marker to unlock your ' + stages[state.stage + 1] + '.'
      : intro ? courseReady
        ? (lesson ? 'Introduction complete · Game missions unlocked' : 'Introduction and both game missions complete.')
        : 'Pass both lesson checks to unlock your game missions.'
      : program && !lesson ? 'Both Money Foundations lessons are complete.'
      : 'Choose the Caviar Mindset Introduction or try Money Foundations.';
    if (lessonForm.hidden) return;
    lessonForm.reset();
    get('lesson-title').textContent = (intro ? 'Game mission ' : 'Lesson ') + (lessonIndex + 1) + ' · ' + lesson.title;
    get('lesson-teaching').textContent = lesson.teaching;
    get('lesson-task').textContent = lesson.task;
    get('lesson-prior').textContent = lessonIndex > 0 ? (intro ? 'Your planned adjustment: ' : 'Your previous target: ') + program.entries[0].next : '';
    get('lesson-evidence').textContent = lesson.evidence;
    get('lesson-next').textContent = lesson.next;
    get('lesson-error').textContent = '';
  }
  function openProgram(fromPlan = false) {
    keys.clear();
    returnToPlan = fromPlan;
    if (fromPlan) planDialog.close();
    renderProgram();
    programDialog.showModal();
  }
  get('open-program').addEventListener('click',() => openProgram());
  get('plan-program').addEventListener('click',() => openProgram(true));
  get('program-back').addEventListener('click',() => programDialog.close());
  programDialog.addEventListener('close',() => {
    if (returnToPlan && !state.program && !state.intro) openPlan();
    returnToPlan = false;
  });
  get('choose-program').addEventListener('click',() => {
    commit({ state: { ...state, program: { id: 'money-foundations', entries: [] } }, message: 'Money Foundations selected.' });
    renderProgram();
  });
  lessonForm.addEventListener('submit',event => {
    event.preventDefault();
    const entry = Object.fromEntries(new FormData(lessonForm));
    if (state.intro) {
      const intro = restoreIntro({ ...state.intro, entries: [...state.intro.entries,entry] });
      if (intro.entries.length !== state.intro.entries.length + 1) {
        get('lesson-error').textContent = 'Add at least 20 characters to each response.';
        return;
      }
      commit({ state: { ...state, intro }, message: 'Game mission complete.' });
      renderProgram();
      return;
    }
    const program = submitLesson(state.program,lessonIndex,entry);
    if (!program) {
      get('lesson-error').textContent = 'Add at least 20 characters to each response.';
      return;
    }
    commit({ state: { ...state, program }, message: 'Lesson complete.' });
    renderProgram();
  });

  function showCustomGoal() {
    const custom = planFields.preset.value === '';
    get('custom-goal').hidden = !custom;
    planFields.goal.required = custom;
  }
  function updatePresets(previous = '') {
    const options = plans[planFields.focus.value].map(({ goal }) => new Option(goal,goal));
    planFields.preset.replaceChildren(...options,new Option('Write my own goal',''));
    if (previous) planFields.preset.value = options.some(option => option.value === previous) ? previous : '';
    showCustomGoal();
  }
  function openPlan() {
    keys.clear();
    const profile = state.profile;
    planForm.reset();
    planFields.focus.value = profile?.focus ?? 'money';
    updatePresets(profile?.goal);
    planFields.goal.value = profile?.goal ?? '';
    planFields.start.value = profile?.start ?? '';
    planFields.minutes.value = profile?.minutes ?? 30;
    get('plan-title').textContent = profile ? 'Update your focus' : 'Choose your first focus';
    get('plan-error').textContent = '';
    get('plan-close').hidden = !profile;
    planDialog.showModal();
  }
  planFields.focus.addEventListener('change',() => updatePresets());
  planFields.preset.addEventListener('change',showCustomGoal);
  get('edit-plan').addEventListener('click',openPlan);
  get('plan-close').addEventListener('click',() => planDialog.close());
  planDialog.addEventListener('cancel',event => { if (!state.profile) event.preventDefault(); });
  planForm.addEventListener('submit',event => {
    event.preventDefault();
    const profile = restoreProfile({
      focus: planFields.focus.value,
      goal: planFields.preset.value || planFields.goal.value,
      start: planFields.start.value,
      minutes: Number(planFields.minutes.value),
    });
    if (!profile) {
      get('plan-error').textContent = 'Enter a specific goal and describe your starting point.';
      return;
    }
    planDialog.close();
    saveGoal(profile);
  });

  function saveGoal(profile, coachingAction) {
    const goals = { ...state.goals }, records = { ...state.records };
    if (goals[profile.focus]?.goal !== profile.goal) {
      delete goals[profile.focus];
      delete records[profile.focus];
    }
    commit({ state: { ...state, profile, goals, records, coachingAction }, message: 'Personal plan saved.' });
  }

  function updateTarget() {
    const fields = challengeForm.elements;
    const baseline = Number(fields.baseline.value);
    const units = fields.unit.value.trim();
    const target = baseline * (state.stage + 1);
    fields.amount.min = baseline >= 1 ? target : 1;
    get('challenge-target').textContent = baseline >= 1 && units
      ? 'Stage target: ' + target + ' ' + units + '. Count only new work for this stage.'
      : 'Choose a starting target that takes real effort. Targets increase with each stage.';
  }
  function openMission(mission) {
    keys.clear();
    activeMission = mission;
    const goal = state.goals[mission.id];
    challengeForm.reset();
    for (const field of ['goal','unit','baseline']) {
      challengeForm.elements[field].value = goal?.[field] ?? '';
      challengeForm.elements[field].readOnly = Boolean(goal);
    }
    const profile = state.profile?.focus === mission.id ? state.profile : null;
    if (!goal && profile) {
      challengeForm.elements.goal.value = profile.goal;
      challengeForm.elements.goal.readOnly = true;
      const template = plans[mission.id].find(template => template.goal === profile.goal);
      challengeForm.elements.unit.value = template?.unit ?? '';
    }
    challengeForm.elements.goal.placeholder = mission.example;
    challengeForm.elements.unit.placeholder = mission.unit;
    get('challenge-title').textContent = mission.name + ' challenge';
    get('challenge-brief').textContent = profile
      ? [state.coachingAction ?? assignment(profile,state.stage), 'Starting point: ' + profile.start, challenges[state.stage]].filter(Boolean).join(' ')
      : challenges[state.stage];
    get('challenge-error').textContent = '';
    updateTarget();
    challenge.showModal();
  }
  challengeForm.addEventListener('input',updateTarget);
  get('challenge-close').addEventListener('click',() => challenge.close());
  challengeForm.addEventListener('submit',event => {
    event.preventDefault();
    const result = logMission(state,activeMission.id,Object.fromEntries(new FormData(challengeForm)));
    if (result.state === state) {
      get('challenge-error').textContent = result.message ?? 'This challenge has already been completed.';
      return;
    }
    challenge.close();
    commit(result);
  });

  function applyCharacter() {
    player.setAppearance(character.appearance);
    get('player-name').textContent = character.name;
  }
  function openCharacter() {
    keys.clear();
    nameInput.value = character?.name ?? '';
    form.elements.appearance.value = character?.appearance ?? '';
    form.querySelector('button').textContent = character ? 'Save character' : 'Enter the estate';
    setup.showModal();
  }
  nameInput.addEventListener('input',() => nameInput.setCustomValidity(''));
  setup.addEventListener('cancel',event => { if (!character) event.preventDefault(); });
  form.addEventListener('submit',event => {
    event.preventDefault();
    const name = nameInput.value.trim();
    if (!name) {
      nameInput.setCustomValidity('Enter a character name.');
      nameInput.reportValidity();
      return;
    }
    character = { name, appearance: form.elements.appearance.value };
    try { localStorage.setItem(characterKey,JSON.stringify(character)); } catch {}
    applyCharacter();
    setup.close();
    if (!dailyDemo && !state.profile && !state.program && !state.intro) openPlan();
  });
  get('edit-character').addEventListener('click',openCharacter);

  function refresh() {
    get('credits').textContent = balance(state,activeDay);
    const required = requiredMissions(state);
    const count = complete(state) ? required.length : required.filter(({ id }) => state.records[id]).length;
    get('count').textContent = count + ' / ' + required.length;
    get('bar').style.width = (count / required.length * 100) + '%';
    get('estate').textContent = stages[state.stage];
    get('next-stage').textContent = complete(state) ? 'Estate complete' : stages[state.stage + 1];
    get('missions').replaceChildren(...missions.map(mission => {
      const item = document.createElement('li');
      const done = complete(state) || Boolean(state.records[mission.id]);
      item.classList.toggle('done',done);
      item.innerHTML = '<span class="mark" aria-hidden="true"></span><div><b></b><small></small></div>';
      item.querySelector('.mark').textContent = done ? '✓' : '◇';
      item.querySelector('b').textContent = mission.name;
      item.querySelector('small').textContent = (state.goals[mission.id]?.goal ?? (state.profile?.focus === mission.id ? state.profile.goal : 'Set a personal goal'))
        + (done ? ' · Complete' : required.includes(mission) ? '' : ' · Optional');
      return item;
    }));
    const build = dailyDemo && !complete(state) ? construction(state.daily,state.stage,activeDay) : null;
    if (dailyDemo) {
      const entry = state.daily.days[activeDay];
      const days = countedDays(state.daily,state.stage,activeDay);
      get('mission-title').textContent = 'Daily missions';
      get('missions').setAttribute('aria-label',dailyLabel + ' missions');
      get('count').textContent = (entry?.notes.length ?? 0) + ' / ' + tasks.length;
      get('bar').style.width = (build ? build.pieces / build.total * 100 : 100) + '%';
      const item = document.createElement('li');
      item.textContent = complete(state) ? dailyLabel + ' · Estate complete' : dailyLabel + ' · ' + days + ' / ' + daysNeeded(state.stage) + ' days toward ' + stages[state.stage + 1];
      const parts = document.createElement('li');
      parts.textContent = build ? 'Construction · ' + build.pieces + ' / ' + build.total + ' pieces' : '';
      get('missions').replaceChildren(item,...(build ? [parts] : []));
    } else if (programStage(state)) {
      get('count').textContent = ready(state) ? '1 / 1' : '0 / 1';
      get('bar').style.width = ready(state) ? '100%' : '0%';
      const item = document.createElement('li');
      item.textContent = state.intro
        ? (state.intro.answers.length < introLessons.length ? 'Caviar Mindset · Finish the introduction' : introMissions[state.stage].title + (ready(state) ? ' · Complete' : ''))
        : 'Money Foundations · ' + lessons[state.stage].title + (ready(state) ? ' · Complete' : '');
      get('missions').replaceChildren(item);
    }
    world.updateEstate(state,build);
    world.updateRewards(earnedRewards(state,activeDay),tools.hasHolderPerk());
    const footprint = build?.pieces ? state.stage + 1 : state.stage;
    const width = [0,1.15,1.75,3.45,3.75,4.3,4.9,3.55][footprint];
    const height = [0,1.1,2.4,7.35,4.96,6.7,8.4,22][footprint];
    const depth = [0,.72,1.85,3.12,3.52,3.12,3.12,3.12][footprint];
    houseBounds.makeEmpty();
    if (footprint) {
      houseBounds.min.set(site.x-width,0,-13-depth);
      houseBounds.max.set(site.x+width,height,-13+depth);
    }
    for (const marker of world.markers) {
      marker.group.visible = !complete(state) && (!programStage(state) || marker.spot === site) && !state.records[marker.spot.id];
    }
  }
  function notify(message) {
    get('notice').textContent = message;
    clearTimeout(timer);
    timer = setTimeout(() => get('notice').textContent = '',3800);
  }
  function commit(result) {
    if (result.state !== state) {
      const previous = earnedRewards(state,activeDay);
      const earned = new Set([...previous,...earnedRewards(result.state,activeDay)]);
      state = { ...result.state, earned: [...earned] };
      const unlocked = [...earned].filter(key => !previous.has(key)).map(key => rewards[key]);

      let saved = true;
      try { localStorage.setItem(localSaveKey,JSON.stringify(playerKey ? { profile:state.profile, coachingAction:state.coachingAction } : state)); } catch { saved = false; }
      refresh();
      if (blocked(position.x,position.z)) position.set(site.x,0,site.z);
      notify(result.message + (unlocked.length ? ' Unlocked · ' + unlocked.join(', ') : '') + (saved ? '' : ' Progress is available for this session.'));
    } else if (result.message) notify(result.message);
  }
  function interact() {
    if (document.querySelector('dialog[open]')) return;
    const spot = nearby(state,position.x,position.z);
    if (spot === site && playerKey && ready(state,activeDay) && cloudRevision !== null) syncEstate('build');
    else if (spot === site && playerKey) openDaily();
    else if (spot === site && dailyDemo && !ready(state)) openDaily();
    else if (spot === site && programStage(state) && !ready(state)) openProgram();
    else if (spot === site) commit(upgrade(state,position.x,position.z));
    else if (spot) openMission(spot);
  }
  get('interact').addEventListener('click',interact);
  get('about').addEventListener('click',() => { keys.clear(); demo.showModal(); });
  const controls = ['w','a','s','d','shift','arrowleft','arrowright','arrowup','arrowdown','e'];
  addEventListener('keydown',event => {
    const key = event.key.toLowerCase();
    if (document.querySelector('dialog[open]') || !controls.includes(key) || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    keys.add(key);
    if (key === 'e' && !event.repeat) interact();
  });
  addEventListener('keyup',event => keys.delete(event.key.toLowerCase()));
  addEventListener('blur',() => keys.clear());
  for (const button of get('touch').querySelectorAll('button')) {
    button.addEventListener('pointerdown',event => {
      button.setPointerCapture(event.pointerId);
      keys.add(button.dataset.key);
    });
    button.addEventListener('lostpointercapture',() => keys.delete(button.dataset.key));
  }
  let drag;
  canvas.addEventListener('pointerdown',event => {
    if (drag) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event => {
    if (drag?.id !== event.pointerId) return;
    yaw -= (event.clientX - drag.x) * .006;
    pitch = T.MathUtils.clamp(pitch + (event.clientY - drag.y) * .004,-.07,1);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  canvas.addEventListener('lostpointercapture',event => {
    if (drag?.id === event.pointerId) drag = undefined;
  });
  function resize() {
    const {clientWidth,clientHeight} = get('world');
    camera.aspect = clientWidth / Math.max(clientHeight,1);
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth,clientHeight,false);
  }
  addEventListener('resize',resize);
  function blocked(x,z) {
    return Math.abs(x)>16 || z < -19 || z > 15 ||
      (!houseBounds.isEmpty() && houseBounds.containsPoint(hit.set(x,.5,z)));
  }
  function frame(now) {
    const dt = Math.min((now-last)/1000,.05);
    last = now;
    yaw += (Number(keys.has('arrowleft'))-Number(keys.has('arrowright')))*dt*1.85;
    pitch = T.MathUtils.clamp(pitch + (Number(keys.has('arrowdown'))-Number(keys.has('arrowup')))*dt,-.07,1);
    const forward = Number(keys.has('w'))-Number(keys.has('s'));
    const lateral = Number(keys.has('d'))-Number(keys.has('a'));
    const length = Math.hypot(forward,lateral);
    let step = 0;
    if (length) {
      const x = (lateral*Math.cos(yaw)-forward*Math.sin(yaw))/length;
      const z = (-lateral*Math.sin(yaw)-forward*Math.cos(yaw))/length;
      const speed = keys.has('shift') ? 6.4 : 3.75;
      const oldX = position.x, oldZ = position.z;
      if (!blocked(position.x+x*speed*dt,position.z)) position.x += x*speed*dt;
      if (!blocked(position.x,position.z+z*speed*dt)) position.z += z*speed*dt;
      step = Math.hypot(position.x-oldX,position.z-oldZ);
      const target = Math.atan2(-x,-z);
      const delta = Math.atan2(Math.sin(target-player.body.rotation.y),Math.cos(target-player.body.rotation.y));
      player.body.rotation.y += delta*(1-Math.exp(-15*dt));
    }
    stride += step*3.8;
    const swinging = step > .00001;
    position.y = swinging ? Math.abs(Math.sin(stride))*.047 : 0;
    for (let i=0;i<2;i++) {
      const swing = swinging ? Math.sin(stride+i*Math.PI) : 0;
      player.legs[i].rotation.x = T.MathUtils.damp(player.legs[i].rotation.x,swing*.52,16,dt);
      player.arms[i].rotation.x = T.MathUtils.damp(player.arms[i].rotation.x,-swing*.36,16,dt);
    }
    aim.set(position.x,1.25,position.z);
    const distance = camera.aspect < .8 ? 7.65 : 6.35;
    destination.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch)+.12,Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(distance).add(aim);
    if (!houseBounds.isEmpty()) {
      cameraRay.origin.copy(aim);
      cameraRay.direction.copy(destination).sub(aim).normalize();
      if (cameraRay.intersectBox(houseBounds,hit) && hit.distanceTo(aim)<destination.distanceTo(aim)) {
        destination.copy(hit).addScaledVector(cameraRay.direction,-.22);
      }
    }
    camera.position.copy(destination);
    camera.lookAt(aim);
    for (const marker of world.markers) {
      marker.diamond.position.y = 1.02 + Math.sin(now*.0025)*.13;
      marker.diamond.rotation.y = now*.001;
    }
    const spot = nearby(state,position.x,position.z);
    prompt.hidden = !spot;
    if (spot) {
      const label = spot === site
        ? !ready(state,activeDay) ? (dailyDemo ? 'Open today’s tasks' : programStage(state) ? 'Open program lesson' : 'Inspect next upgrade') : 'Build ' + stages[state.stage + 1] + ' · ' + cost(state) + ' credits'
        : 'Open ' + spot.name + ' challenge';
      const target = get('interact').lastElementChild;
      if (target.textContent !== label) target.textContent = label;
    }
    renderer.render(scene,camera);
    requestAnimationFrame(frame);
  }
  refresh();
  if (playerKey) loadEstate();
  resize();
  if (character) {
    applyCharacter();
    if (!dailyDemo && !state.profile && !state.program && !state.intro) openPlan();
  } else openCharacter();
  requestAnimationFrame(frame);
}
