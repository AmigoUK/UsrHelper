import { useT } from '@/lib/i18n';
import { prompts, samePrompt, type Answer } from '@/lib/questions';
import type { ProjectProfile } from '@/lib/types';

export function ProjectQuestions({ profile, answers, change }: {
  profile: ProjectProfile | null;
  answers: Answer[];
  change: (next: Answer[]) => void;
}) {
  const { t } = useT();
  if (!profile) return null;
  const current = prompts(profile.id, profile.questions);
  const archived = answers.filter(a => !current.some(q => samePrompt(q, a)));
  if (!current.length && !archived.length) return null;
  return <fieldset>
    <legend>{t('questions.title')}</legend>
    {current.map(q => <label key={q.slot}>{q.slot + 1}. {q.label}
      <input type="text" maxLength={300} value={answers.find(a => samePrompt(a, q))?.value ?? ''}
        onInput={e => {
          const value = e.currentTarget.value;
          const next = answers.filter(a => !samePrompt(a, q));
          if (value) next.push({ ...q, value });
          change(next.sort((a,b) => a.slot - b.slot));
        }} />
    </label>)}
    {!!archived.length && <aside>
      <p>{t('questions.old')}</p>
      {archived.map(a => <p style="overflow-wrap:anywhere">{a.label} — {a.value}
        <button type="button" onClick={() => change(answers.filter(item => item !== a))}>{t('questions.discard')}</button>
      </p>)}
    </aside>}
  </fieldset>;
}
