export const introLessons = [
  {
    title: 'Turn an intention into an action',
    teaching: 'Money, Mindset, and Wellness are three places to practise the same skill: turning an intention into an action you can observe. A useful goal says what you will do, when you will do it, and what you will record.',
    question: 'Which plan gives you something specific to follow and measure?',
    options: ['Be more disciplined this week.', 'After lunch on Monday and Wednesday, practise for ten minutes and log each session.', 'Wait until I feel motivated, then do as much as I can.'],
    correct: 1,
    hint: 'Look for a plan with a time, an action, and a way to record it.',
  },
  {
    title: 'Review the result and adjust',
    teaching: 'A missed target is information. Compare what happened with your plan, name the obstacle, and change one thing you can control before trying again.',
    question: 'You planned two evening walks and managed one because work ran late. What makes the next attempt more useful?',
    options: ['Double the target without changing the schedule.', 'Count both walks because you planned them.', 'Log the one walk and try moving the next walk to lunchtime.'],
    correct: 2,
    hint: 'Choose the response that records the actual result and acts on the obstacle.',
  },
];

export const introMissions = [
  {
    title: 'Complete your first planned action',
    teaching: 'Choose a Money, Mindset, or Wellness goal. Pick a specific action, schedule it, and do it.',
    task: 'For example, tally a week of fictional expenses, rehearse a short talk, or complete a planned walk.',
    evidence: 'What did you plan, when did you do it, and what was the result?',
    next: 'What obstacle showed up, and what one change will you test next?',
  },
  {
    title: 'Test your adjustment',
    teaching: 'Use the adjustment you identified in your first mission and repeat the action on a new occasion.',
    task: 'Compare the two attempts. Completing the experiment counts even if the second attempt falls short.',
    evidence: 'What did you change, and how did the second result compare?',
    next: 'What will you keep or change for your next attempt?',
  },
];

export function restoreIntro(raw) {
  if (!Array.isArray(raw?.answers)) return null;
  const answers = [];
  for (const [index, lesson] of introLessons.entries()) {
    if (raw.answers[index] !== lesson.correct) break;
    answers.push(lesson.correct);
  }
  const entries = [];
  if (answers.length === introLessons.length && Array.isArray(raw.entries)) {
    for (const entry of raw.entries.slice(0,introMissions.length)) {
      if (typeof entry?.evidence !== 'string' || typeof entry.next !== 'string' ||
        entry.evidence.trim().length < 20 || entry.next.trim().length < 20) break;
      entries.push({ evidence: entry.evidence.trim().slice(0,800), next: entry.next.trim().slice(0,800) });
    }
  }
  return { answers, entries };
}

export function checkIntro(intro,answer) {
  const lesson = introLessons[intro?.answers.length];
  if (!lesson || answer !== lesson.correct) return null;
  return { ...intro, answers: [...intro.answers,answer] };
}
