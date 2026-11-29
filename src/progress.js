import { earnedRewards, rewards } from './estate-rewards.js';
import { countedDays, daysNeeded } from './daily.js?v=daily-build-1';
import { introLessons, restoreIntro } from './intro.js';
import { lessons, restoreProgram } from './program.js';
import { restoreProfile } from './personalize.js';

export const stages = [
  'Empty lot', 'Park bench', 'Tent', 'Apartment', 'House', 'Mansion', 'Grand mansion', 'Skyscraper',
];
export const missions = [
  { id: 'money', name: 'Money', example: 'Build an emergency fund', unit: 'dollars saved', x: -5, z: -1 },
  { id: 'mindset', name: 'Mindset', example: 'Practice public speaking', unit: 'recorded practice sessions', x: 5, z: 0 },
  { id: 'wellness', name: 'Wellness', example: 'Build a walking routine', unit: 'minutes walked', x: 4.6, z: -7.5 },
];
export const challenges = [
  'Record your starting point, what you did, and your result.',
  'Repeat the work on multiple occasions. Describe what helped you stay consistent.',
  'Identify a setback and explain what you changed to get past it.',
  'Compare your results with your starting point and explain what drove the difference.',
  'Describe how you maintained progress when your schedule or circumstances changed.',
  'Show how your system held up over time. Describe a trade-off you made.',
  'Summarize your results, the routine that sustained them, and your next milestone.',
];
export const site = { x: -1.7, z: -8.4 };
const range = 2.25;

function cleanGoal(raw) {
  if (typeof raw?.goal !== 'string' || typeof raw.unit !== 'string') return;
  const goal = raw.goal.trim().slice(0,100);
  const unit = raw.unit.trim().slice(0,40);
  const baseline = Number(raw.baseline);
  if (goal.length < 5 || unit.length < 2 || !Number.isInteger(baseline) || baseline < 1 || baseline > 100000) return;
  return { goal, unit, baseline };
}

export function restore(raw) {
  const stage = Number.isInteger(raw?.stage) && stages[raw.stage]
    ? raw.stage
    : raw?.built === true && Array.isArray(raw.completed) && missions.every(mission => raw.completed.includes(mission.id)) ? 4 : 0;
  const goals = {}, records = {};
  for (const { id } of missions) {
    const goal = cleanGoal(raw?.goals?.[id]);
    if (goal) goals[id] = goal;
    const entry = raw?.records?.[id];
    if (goal && entry && Number.isInteger(entry.amount) && entry.amount >= goal.baseline * (stage + 1)
      && typeof entry.notes === 'string' && entry.notes.trim().length >= 30) {
      records[id] = { amount: entry.amount, notes: entry.notes.trim().slice(0,600) };
    }
  }
  const earned = Array.isArray(raw?.earned) ? Object.keys(rewards).filter(key => raw.earned.includes(key)) : [];
  const coachingAction = typeof raw?.coachingAction === 'string' ? raw.coachingAction.slice(0,320) : undefined;
  return { stage, goals, records, earned, coachingAction, profile: restoreProfile(raw?.profile), program: restoreProgram(raw?.program), intro: restoreIntro(raw?.intro) };
}

export const complete = state => state.stage === stages.length - 1;
export const requiredMissions = state => state.stage === 0 && state.profile
  ? missions.filter(({ id }) => id === state.profile.focus)
  : missions;
export const programStage = state => Boolean(state.daily || ((state.intro || state.program) && lessons[state.stage]));
export const ready = (state, day) => state.daily ? countedDays(state.daily,state.stage,day) >= daysNeeded(state.stage) : programStage(state)
  ? (state.intro ? state.intro.answers.length === introLessons.length && state.intro.entries.length > state.stage : state.program.entries.length > state.stage)
  : requiredMissions(state).every(({ id }) => Boolean(state.records[id]));
export const balance = (state, day) => programStage(state)
  ? Number(ready(state,day)) * cost(state)
  : Object.keys(state.records).length * (state.stage + 1) * 100;
export const cost = state => (programStage(state) ? 1 : requiredMissions(state).length) * (state.stage + 1) * 100;

export function nearby(state, x, z) {
  if (complete(state)) return;
  const available = programStage(state) ? [site] : [...missions.filter(({ id }) => !state.records[id]),site];
  return available.map(spot => ({ spot, distance: Math.hypot(spot.x - x, spot.z - z) }))
    .filter(({ distance }) => distance < range)
    .sort((a,b) => a.distance - b.distance)[0]?.spot;
}

export function logMission(state, id, entry) {
  if (complete(state) || !missions.some(mission => mission.id === id) || state.records[id]) return { state };
  const goal = state.goals[id] ?? cleanGoal(entry);
  if (!goal) return { state, message: 'Enter a specific goal, a unit, and a whole-number starting target.' };
  const target = goal.baseline * (state.stage + 1);
  const amount = Number(entry.amount);
  if (!Number.isInteger(amount) || amount < target || amount > 10000000) {
    return { state, message: 'Log at least ' + target + ' ' + goal.unit + ' for this stage.' };
  }
  const notes = entry.notes?.trim();
  if (typeof notes !== 'string' || notes.length < 30) return { state, message: 'Describe your actual work and results in at least 30 characters.' };
  return {
    state: { ...state, goals: { ...state.goals, [id]: goal }, records: { ...state.records, [id]: { amount, notes: notes.slice(0,600) } } },
    message: '+' + ((state.stage + 1) * 100) + ' demo credits',
  };
}

export function upgrade(state, x, z) {
  if (nearby(state,x,z) !== site) return { state };
  if (state.daily && !ready(state)) return { state, message: 'Finish your daily tasks on enough separate days to build the next stage.' };
  if (!ready(state)) return { state, message: 'Complete ' + (programStage(state) ? 'your program lesson' : 'your required goal challenges') + ' to unlock ' + stages[state.stage + 1] + '.' };
  const stage = state.stage + 1;
  return { state: { ...state, stage, earned: [...earnedRewards(state)], records: {} }, message: stages[stage] + ' unlocked.' };
}
