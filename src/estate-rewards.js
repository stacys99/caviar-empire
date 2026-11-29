import { localDay, tasks } from './daily.js';

export const rewards = {
  money: 'Market kiosk business',
  mindset: 'Garden studio property',
  wellness: 'Restored courtyard',
};

export function earnedRewards(state, today = localDay()) {
  const earned = new Set(state.earned ?? []);
  for (const key of Object.keys(rewards)) {
    if (state.records[key]) earned.add(key);
  }
  for (const [date, entry] of Object.entries(state.daily?.days ?? {})) {
    if (date <= today && entry.notes.length === tasks.length && Object.hasOwn(rewards,entry.track)) earned.add(entry.track);
  }
  if (state.program?.entries.length) earned.add('money');
  if (state.intro?.entries.length) earned.add('mindset');
  return earned;
}
