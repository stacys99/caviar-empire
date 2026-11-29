export const programId = 'cm-intro-v1';
export const tasks = [
  { id: 'schedule-it', title: 'Plan one action', prompt: 'Choose a Money, Mindset, or Wellness goal. Record the specific action, when and where you will do it, and what you will measure.' },
  { id: 'do-and-log', title: 'Do it and log the result', prompt: 'Carry out the action you planned. Record what you actually did and the measurement you tracked.' },
  { id: 'one-change', title: 'Review and adjust', prompt: 'Compare the result with your plan. Name one obstacle or opportunity, choose one adjustment, and say when you will try it.' },
];

export const assignments = {
  money: {
    name: 'Money · Review one day of spending',
    prompts: [
      'Pick a recent day. Schedule a ten-minute review of your purchases. Record the day you will review, when you will do it, and which flexible category you will total.',
      'Review that day’s purchases. Mark each as recurring, essential, or flexible, then total your chosen flexible category. Log the number of purchases you reviewed and your total.',
      'Pick one spending decision that surprised you. Name one change you can test and when you will review a new day to see what changed.',
    ],
  },
  mindset: {
    name: 'Mindset · Rehearse one conversation',
    prompts: [
      'Choose a real conversation you are putting off. Write its opening sentence, schedule ten minutes to rehearse it, and decide what you will measure, such as speaking time or number of takes.',
      'Rehearse the opening out loud twice. Time each take or tally how many tries it took to say it clearly. Record the result and one line you actually used.',
      'Compare your rehearsals. Identify one hesitation or unclear phrase. Write the replacement line and schedule another practice.',
    ],
  },
  wellness: {
    name: 'Wellness · Test a movement break',
    prompts: [
      'Pick a ten-minute walk or a seated movement break that suits you. Write down the time and place, and choose a measure such as minutes completed.',
      'Take the movement break you scheduled. Log your actual minutes and anything you changed about the plan.',
      'Compare the planned and actual break. Identify what helped or got in the way, then schedule your next break with one practical adjustment.',
    ],
  },
};

export function assignedTrack(completedProgram, day, savedTrack) {
  if (completedProgram !== programId) return null;
  if (Object.hasOwn(assignments,savedTrack)) return savedTrack;
  const rotation = ['mindset','wellness','money'];
  const date = Date.parse(day + 'T00:00:00Z');
  if (!Number.isFinite(date)) return null;
  const ordinal = Math.floor(date / 86400000);
  return rotation[((ordinal % rotation.length) + rotation.length) % rotation.length];
}

export const daysNeeded = stage => (stage + 1) * 3;

export function localDay(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2,'0');
  const day = String(now.getDate()).padStart(2,'0');
  return now.getFullYear() + '-' + month + '-' + day;
}

export function restoreDaily(raw) {
  const days = {};
  if (raw?.programId === programId) {
    for (const [date,entry] of Object.entries(raw.days ?? {})) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isInteger(entry?.stage)
        || entry.stage < 0 || entry.stage >= 7 || !Array.isArray(entry.notes)) continue;
      const notes = [];
      for (const note of entry.notes.slice(0,tasks.length)) {
        if (typeof note !== 'string' || note.trim().length < 20) break;
        notes.push(note.trim().slice(0,600));
      }
      if (notes.length) days[date] = { stage: entry.stage, notes, ...(Object.hasOwn(assignments,entry.track) ? { track: entry.track } : {}) };
    }
  }
  return { programId, days };
}

export function countedDays(daily, stage, today = localDay()) {
  return Object.entries(daily.days).filter(([date,entry]) =>
    date <= today && entry.stage === stage && entry.notes.length === tasks.length).length;
}

export function construction(daily, stage, today = localDay()) {
  const total = daysNeeded(stage);
  return { pieces: Math.min(countedDays(daily,stage,today),total), total };
}

export function logTask(daily, stage, day, taskId, note, track) {
  if (stage >= 7) return daily;
  const entry = daily.days[day] ?? { stage, notes: [] };
  if (entry.stage !== stage || tasks[entry.notes.length]?.id !== taskId ||
    typeof note !== 'string' || note.trim().length < 20) return daily;
  const selected = entry.track ?? (Object.hasOwn(assignments,track) ? track : null);
  return { ...daily, days: { ...daily.days, [day]: { stage, notes: [...entry.notes,note.trim().slice(0,600)], ...(selected ? { track: selected } : {}) } } };
}
