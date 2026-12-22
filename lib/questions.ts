export interface Answer {
  project: string;
  slot: number;
  label: string;
  value: string;
}

export function prompts(project: string, labels: string[] = []) {
  return labels.slice(0, 3).flatMap((text, slot) => {
    const label = typeof text === 'string' ? text.trim().slice(0, 80) : '';
    return label ? [{project, slot, label, value: ''}] : [];
  });
}

export function samePrompt(a: Answer, b: Answer) {
  return a.project === b.project && a.slot === b.slot && a.label === b.label;
}

export function withAnswers(text: string, project: string | undefined, labels: string[] | undefined, answers: Answer[]) {
  if (!project) return text;
  const lines = prompts(project, labels).flatMap(q => {
    const value = answers.find(a => samePrompt(q, a))?.value.trim();
    return value ? [q.label + ' — ' + value] : [];
  });
  return [text, ...lines].filter(Boolean).join('\n\n');
}
