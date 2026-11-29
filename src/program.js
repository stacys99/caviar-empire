export const lessons = [
  {
    title: 'Spot a spending pattern',
    teaching: 'Group your spending into recurring commitments, essentials, and flexible spending. Look for a pattern you can change.',
    task: 'Review seven days of spending. Use your own figures or a fictional budget.',
    evidence: 'What pattern did you find, and what surprised you?',
    next: 'What change will you try, and how will you measure it?',
    reward: 'Park bench',
  },
  {
    title: 'Test your plan for a week',
    teaching: 'Turn your target into a rule you can follow, such as a weekly cap for one category.',
    task: 'Try the rule for seven days. You can use a seven-day simulation for a fictional budget.',
    evidence: 'What happened over the seven days? Compare the result with your target.',
    next: 'What decision or setback mattered, and what will you adjust?',
    reward: 'Tent',
  },
];

export function restoreProgram(raw) {
  if (raw?.id !== 'money-foundations') return null;
  const entries = [];
  for (const entry of Array.isArray(raw.entries) ? raw.entries.slice(0,lessons.length) : []) {
    const evidence = clean(entry?.evidence), next = clean(entry?.next);
    if (!evidence || !next) break;
    entries.push({ evidence, next });
  }
  return { id: raw.id, entries };
}

function clean(value) {
  if (typeof value !== 'string' || value.trim().length < 20) return '';
  return value.trim().slice(0,800);
}

export function submitLesson(program,index,entry) {
  if (!program || index !== program.entries.length || !lessons[index]) return null;
  const evidence = clean(entry.evidence), next = clean(entry.next);
  if (!evidence || !next) return null;
  return { ...program, entries: [...program.entries,{ evidence, next }] };
}
