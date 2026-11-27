import { Link } from 'react-router-dom';
import { useMemo } from 'react';
import { useCatalog } from '../../hooks/useCatalog';
import { profileModules } from '../../content/catalog';
import { useActiveProfile } from '../../hooks/useSettings';
import { useAnswers } from '../../hooks/useAnswers';
import { useDueCards, useFailed } from '../../hooks/useProgress';
import { daysUntil, formatDate } from '../../domain/dates';
import { accuracyIndex, formatRate } from '../../domain/stats';
import { buildWeeklyPlan, type PlanTask } from '../../domain/plan';
import { ErrorsExamButton } from '../../components/ErrorsExamButton';

const SHORTCUTS = [
  {
    to: '/simulacro',
    title: 'Simulacro',
    text: 'Examen completo con tiempo, penalización y nota sobre 20.',
  },
  {
    to: '/practica',
    title: 'Práctica por tema',
    text: 'Corrección y explicación después de cada pregunta.',
  },
  {
    to: '/ejercicios',
    title: 'Ejercicios',
    text: 'Subnetting, bases, permisos, normalización y código Java.',
  },
  {
    to: '/codigo',
    title: 'Práctica de código',
    text: 'SQL ejecutable y Java o C++ en modo papel.',
  },
  {
    to: '/psicotecnico',
    title: 'Psicotécnico',
    text: 'Series numéricas y de letras contra el reloj.',
  },
  {
    to: '/estadisticas',
    title: 'Estadísticas',
    text: 'Acierto por tema, evolución y racha de estudio.',
  },
];

function taskLink(t: PlanTask): { to: string; title: string; detail: string } {
  switch (t.kind) {
    case 'review':
      return {
        to: '/repaso',
        title: 'Repaso espaciado',
        detail: `${t.count} preguntas pendientes`,
      };
    case 'errors':
      return { to: '/examen-errores', title: 'Examen de errores', detail: `${t.count} preguntas` };
    case 'mock':
      return { to: '/simulacro', title: 'Simulacro', detail: 'Examen completo' };
    case 'practice':
      return {
        to: `/practica?modulo=${t.moduleId}`,
        title: t.name,
        detail: `Unas ${t.questions} preguntas`,
      };
  }
}

export function HomePage() {
  const catalog = useCatalog();
  const { exam, examDate, settings, priorityOverrides } = useActiveProfile();
  const answers = useAnswers();
  const due = useDueCards();
  const failed = useFailed();
  const days = Math.max(0, daysUntil(examDate));
  const pModules = profileModules(catalog, exam, priorityOverrides);
  const moduleIds = new Set(pModules.map((m) => m.module.id));
  const questions = catalog.questions.filter((q) => moduleIds.has(q.moduleId));
  const verified = questions.filter((q) => q.status === 'verified').length;

  const idx = useMemo(() => accuracyIndex(answers), [answers]);
  let correct = 0;
  let wrong = 0;
  for (const [id, acc] of idx.byModule) {
    if (!moduleIds.has(id)) continue;
    correct += acc.correct;
    wrong += acc.wrong;
  }
  const rate = correct + wrong ? correct / (correct + wrong) : null;

  const today = buildWeeklyPlan({
    modules: pModules.map((m) => {
      const acc = idx.byModule.get(m.module.id);
      return {
        moduleId: m.module.id,
        name: m.module.name,
        weight: m.weight,
        accuracy: acc?.rate ?? null,
        answered: (acc?.correct ?? 0) + (acc?.wrong ?? 0),
      };
    }),
    failedCount: failed.length,
    dueCount: due.length,
    daysLeft: daysUntil(examDate),
    minutesPerDay: settings.minutesPerDay,
    start: new Date(),
  })[0];

  return (
    <div className="space-y-8">
      <header>
        <p className="eyebrow">{exam.organization}</p>
        <h1 className="page-title mt-1">{exam.name}</h1>
        <p className="page-lead">{exam.description}</p>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3" aria-label="Resumen">
        <div className="col-span-2 rounded-xl bg-brand-800 p-6 text-white shadow-card lg:col-span-1 lg:row-span-2 dark:bg-brand-900">
          <p className="text-sm font-medium text-brand-100">Cuenta atrás</p>
          <p className="num mt-2 text-6xl font-semibold tracking-tight">{days}</p>
          <p className="mt-1 text-brand-100">días hasta el test</p>
          <p className="mt-6 border-t border-white/15 pt-4 text-sm text-brand-100">
            {formatDate(examDate)}
            {exam.examWindow && ` · ventana hasta el ${formatDate(exam.examWindow.to)}`}
          </p>
          <p className="mt-1 text-sm text-brand-100">
            Mínimo {exam.scoring.testMinPoints} sobre {exam.scoring.testMaxPoints}. Pasan los
            mejores por plaza.
          </p>
        </div>
        <div className="card">
          <p className="muted">Tasa de acierto</p>
          <p className="stat-value mt-1">{formatRate(rate)}</p>
          <p className="muted num mt-1">
            {correct} {correct === 1 ? 'acierto' : 'aciertos'} · {wrong}{' '}
            {wrong === 1 ? 'fallo' : 'fallos'}
          </p>
        </div>
        <div className="card">
          <p className="muted">Banco de preguntas</p>
          <p className="stat-value mt-1">{questions.length}</p>
          <p className="muted num mt-1">
            {verified} verificadas · {questions.length - verified} sin verificar
          </p>
        </div>
        <Link to="/falladas" className="card card-link">
          <p className="muted">Preguntas falladas</p>
          <p className="stat-value mt-1">{failed.length}</p>
          <p className="muted mt-1">Salen tras acertarlas en el examen de errores</p>
        </Link>
        <Link to="/repaso" className="card card-link">
          <p className="muted">Repaso de hoy</p>
          <p className="stat-value mt-1">{due.length}</p>
          <p className="muted mt-1">Preguntas que toca repasar hoy</p>
        </Link>
      </section>

      <section className="flex flex-wrap gap-2" aria-label="Acciones principales">
        <ErrorsExamButton primary />
        <Link to="/simulacro" className="btn">
          Empezar un simulacro
        </Link>
        <Link to="/practica" className="btn">
          Práctica por tema
        </Link>
      </section>

      <section className="card" aria-labelledby="today-title">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="today-title" className="section-title">
            Para hoy
          </h2>
          <Link to="/plan" className="link text-sm">
            Ver el plan semanal
          </Link>
        </div>
        {today && today.tasks.length > 0 ? (
          <ol className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {today.tasks.map((t, i) => {
              const l = taskLink(t);
              return (
                <li key={i}>
                  <Link
                    to={l.to}
                    className="-mx-2 flex items-center gap-4 rounded-lg px-2 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <span className="num w-16 shrink-0 text-sm font-medium text-slate-500 dark:text-slate-400">
                      {t.minutes} min
                    </span>
                    <span className="flex-1">
                      <span className="block font-medium">{l.title}</span>
                      <span className="muted">{l.detail}</span>
                    </span>
                    <span aria-hidden className="text-slate-400">
                      &rsaquo;
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="muted mt-2">No hay tareas para hoy.</p>
        )}
      </section>

      <section aria-labelledby="shortcuts-title">
        <h2 id="shortcuts-title" className="section-title mb-3">
          Entrenar
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SHORTCUTS.map((s) => (
            <li key={s.to}>
              <Link to={s.to} className="card card-link h-full">
                <span className="block font-semibold">{s.title}</span>
                <span className="muted mt-1 block">{s.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {exam.notes && (
        <section className="card" aria-labelledby="notes-title">
          <h2 id="notes-title" className="section-title">
            Sobre la convocatoria
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
            {exam.notes.map((n) => (
              <li key={n} className="flex gap-2.5">
                <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                <span>{n}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
