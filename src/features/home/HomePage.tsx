import { Link } from 'react-router-dom';
import { useMemo } from 'react';
import { useCatalog } from '../../hooks/useCatalog';
import { profileModules } from '../../content/catalog';
import { useActiveProfile } from '../../hooks/useSettings';
import { useAnswers } from '../../hooks/useAnswers';
import { daysUntil, formatDate } from '../../domain/dates';
import { accuracyIndex, formatRate } from '../../domain/stats';
import { ErrorsExamButton } from '../../components/ErrorsExamButton';
import { useDueCards } from '../../hooks/useProgress';

export function HomePage() {
  const catalog = useCatalog();
  const { exam, examDate, priorityOverrides } = useActiveProfile();
  const answers = useAnswers();
  const due = useDueCards();
  const days = daysUntil(examDate);
  const moduleIds = new Set(
    profileModules(catalog, exam, priorityOverrides).map((m) => m.module.id),
  );
  const questions = catalog.questions.filter((q) => moduleIds.has(q.moduleId));
  const verified = questions.filter((q) => q.status === 'verified').length;
  const unverified = questions.filter((q) => q.status === 'unverified').length;

  const overall = useMemo(() => {
    const idx = accuracyIndex(answers.filter((a) => moduleIds.has(a.moduleId)));
    let correct = 0;
    let wrong = 0;
    for (const acc of idx.byModule.values()) {
      correct += acc.correct;
      wrong += acc.wrong;
    }
    return { correct, wrong, rate: correct + wrong ? correct / (correct + wrong) : null };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, exam.id]);

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-semibold">{exam.name}</h1>
        <p className="muted mt-1">{exam.description}</p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="card">
          <p className="muted">Días hasta el test</p>
          <p className="text-3xl font-semibold">{days >= 0 ? days : 0}</p>
          <p className="muted">{formatDate(examDate)}</p>
        </div>
        <div className="card">
          <p className="muted">Banco de preguntas</p>
          <p className="text-3xl font-semibold">{questions.length}</p>
          <p className="muted">
            {verified} verificadas · {unverified} sin verificar
          </p>
        </div>
        <div className="card">
          <p className="muted">Tasa de acierto</p>
          <p className="text-3xl font-semibold">{formatRate(overall.rate)}</p>
          <p className="muted">
            {overall.correct} aciertos · {overall.wrong} fallos
          </p>
        </div>
      </section>

      <section className="flex flex-wrap gap-2">
        <ErrorsExamButton primary />
        <Link to="/simulacro" className="btn">
          Simulacro
        </Link>
        <Link to="/repaso" className="btn">
          Repaso de hoy ({due.length})
        </Link>
        <Link to="/practica" className="btn">
          Práctica por tema
        </Link>
        <Link to="/plan" className="btn">
          Plan de la semana
        </Link>
      </section>

      {exam.notes && (
        <section className="card">
          <h2 className="mb-2 font-semibold">Sobre la convocatoria</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {exam.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
