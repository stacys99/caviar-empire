export const plans = {
  money: [
    { goal: 'Build an emergency fund', unit: 'dollars saved', first: 'Review your recent spending, identify two possible cuts, and make a savings transfer you can afford.', next: 'Follow your savings plan for a week. Log your new savings and one expense that disrupted the plan.' },
    { goal: 'Stick to a spending plan', unit: 'days tracked', first: 'Set spending limits for two categories and track what you actually spend.', next: 'Compare your plan with a new week of spending and adjust one category.' },
  ],
  mindset: [
    { goal: 'Get comfortable speaking up', unit: 'practice sessions', first: 'Record a two-minute practice talk, review it, and choose one improvement to practice.', next: 'Practice your chosen improvement, then speak up once in a group or meeting.' },
    { goal: 'Improve my focus', unit: 'focus sessions', first: 'Choose a task you have been putting off. Schedule focused work blocks and track what distracts you.', next: 'Change one part of your environment and compare the next sessions with your first ones.' },
  ],
  wellness: [
    { goal: 'Build a walking routine', unit: 'walks completed', first: 'Schedule walks that fit your week and log the walks you actually complete.', next: 'Plan another week of walks and adjust your schedule around one obstacle.' },
    { goal: 'Build a consistent wind-down routine', unit: 'evenings completed', first: 'Choose a wind-down routine and test it on separate evenings. Record what helps you stick with it.', next: 'Repeat the routine and adjust one step that was hard to keep up.' },
  ],
};

export function restoreProfile(raw) {
  if (!['money','mindset','wellness'].includes(raw?.focus)) return null;
  if (![15,30,60,120].includes(raw.minutes)) return null;
  if (typeof raw.goal !== 'string' || typeof raw.start !== 'string') return null;
  const goal = raw.goal.trim().slice(0,100), start = raw.start.trim().slice(0,180);
  return goal.length >= 5 && start.length >= 5 ? { focus: raw.focus, minutes: raw.minutes, goal, start } : null;
}

export function courseGuidance(profile, question) {
  const minutes = Math.min(profile.minutes, 15);
  const activities = {
    money: 'review three recent purchases and total one flexible spending category',
    mindset: 'rehearse the opening of one real conversation twice and count your attempts',
    wellness: 'try a short movement break that suits you and record the minutes completed',
  };
  const action = 'Set aside ' + minutes + ' minutes to ' + activities[profile.focus] + '.';
  const obstacle = /\b(time|busy|schedule)\b/i.test(question)
    ? 'Attach the action to something already on your calendar and start with five minutes.'
    : /\b(stuck|missed|failed|hard|motivat\w*)\b/i.test(question)
      ? 'Make the first attempt smaller. Track what got in the way and adjust one thing for next time.'
      : 'Use your starting point as a baseline. After the first attempt, record one result and choose one change to try.';
  return { status: 'course', goal: profile.goal, action, mentor: obstacle };
}

export function assignment(profile, stage) {
  const plan = plans[profile.focus].find(option => option.goal === profile.goal);
  const task = stage === 0
    ? plan?.first ?? 'Choose a measurable milestone for this week, schedule the work, and carry out the first action. Record what changed.'
    : plan?.next ?? 'Repeat the work and adjust your approach around one obstacle. Compare the result with your previous attempt.';
  const workBlocks = {
    15: 'Use one 15-minute block. Start with a small measurable milestone.',
    30: 'Split the work into two 15-minute blocks. Use the second block to follow through and log the result.',
    60: 'Schedule two 30-minute blocks. Review your first result before the second.',
    120: 'Schedule three 40-minute blocks across the week. Use the last block to compare results and document a change.',
  };
  return [stage <= 1 ? task : '', workBlocks[profile.minutes]].filter(Boolean).join(' ');
}
