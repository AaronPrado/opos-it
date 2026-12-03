import type { PresentedQuestion } from '../../domain/presentation';
import { OPTION_LETTERS } from '../../domain/presentation';
import { Markdown } from '../Markdown';
import { NotesExcerpt } from './NotesExcerpt';

const STYLE = {
  correct: {
    border: 'border-l-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-400',
    title: 'Correcto.',
  },
  wrong: {
    border: 'border-l-rose-500',
    text: 'text-rose-700 dark:text-rose-400',
    title: 'Incorrecto.',
  },
  blank: { border: 'border-l-slate-400', text: '', title: 'En blanco.' },
};

/** Correction and explanation shown after checking an answer (immediate mode). */
export function AnswerFeedback({
  item,
  selected,
}: {
  item: PresentedQuestion;
  selected: number | null;
}) {
  const q = item.question;
  const verdict = selected === null ? 'blank' : selected === q.correct ? 'correct' : 'wrong';
  const s = STYLE[verdict];
  return (
    <section aria-live="polite" className={`card border-l-4 ${s.border}`}>
      <p className={`mb-2 font-semibold ${s.text}`}>
        {s.title}{' '}
        <span className="font-normal text-slate-700 dark:text-slate-300">
          La respuesta correcta es la {OPTION_LETTERS[item.order.indexOf(q.correct)]}.
        </span>
      </p>
      <Markdown className="text-slate-700 dark:text-slate-300">{q.explanation}</Markdown>
      <NotesExcerpt questionId={q.id} />
    </section>
  );
}
