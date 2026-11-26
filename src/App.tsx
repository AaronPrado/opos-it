import { lazy, Suspense } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { useSettings } from './hooks/useSettings';
import { useApplyTheme } from './hooks/useTheme';
import { HomePage } from './features/home/HomePage';

// Every screen except the home page is loaded on demand to keep the first download small.
const SyllabusPage = lazy(() =>
  import('./features/syllabus/SyllabusPage').then((m) => ({ default: m.SyllabusPage })),
);
const PracticePage = lazy(() =>
  import('./features/practice/PracticePage').then((m) => ({ default: m.PracticePage })),
);
const SettingsPage = lazy(() =>
  import('./features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const MockPage = lazy(() =>
  import('./features/mock/MockPage').then((m) => ({ default: m.MockPage })),
);
const FailedPage = lazy(() =>
  import('./features/failed/FailedPage').then((m) => ({ default: m.FailedPage })),
);
const ErrorsExamPage = lazy(() =>
  import('./features/failed/ErrorsExamPage').then((m) => ({ default: m.ErrorsExamPage })),
);
const ReviewPage = lazy(() =>
  import('./features/review/ReviewPage').then((m) => ({ default: m.ReviewPage })),
);
const GeneratorsPage = lazy(() =>
  import('./features/generators/GeneratorsPage').then((m) => ({ default: m.GeneratorsPage })),
);
const ExercisePage = lazy(() =>
  import('./features/generators/ExercisePage').then((m) => ({ default: m.ExercisePage })),
);
const StatsPage = lazy(() =>
  import('./features/stats/StatsPage').then((m) => ({ default: m.StatsPage })),
);
const PlanPage = lazy(() =>
  import('./features/plan/PlanPage').then((m) => ({ default: m.PlanPage })),
);
const ReviewQuestionsPage = lazy(() =>
  import('./features/reviewq/ReviewQuestionsPage').then((m) => ({
    default: m.ReviewQuestionsPage,
  })),
);
const DataPage = lazy(() =>
  import('./features/data/DataPage').then((m) => ({ default: m.DataPage })),
);
const PsychoPage = lazy(() =>
  import('./features/psycho/PsychoPage').then((m) => ({ default: m.PsychoPage })),
);
// Code practice also pulls in sql.js and its WebAssembly file.
const CodePage = lazy(() => import('./features/code/CodePage'));
const SqlExercisePage = lazy(() => import('./features/code/SqlExercisePage'));
const PaperExercisePage = lazy(() => import('./features/code/PaperExercisePage'));

const NAV = [
  { to: '/', label: 'Inicio', end: true },
  { to: '/temario', label: 'Temario' },
  { to: '/practica', label: 'Práctica' },
  { to: '/simulacro', label: 'Simulacro' },
  { to: '/falladas', label: 'Falladas' },
  { to: '/repaso', label: 'Repaso' },
  { to: '/ejercicios', label: 'Ejercicios' },
  { to: '/codigo', label: 'Código' },
  { to: '/psicotecnico', label: 'Psicotécnico' },
  { to: '/plan', label: 'Plan' },
  { to: '/estadisticas', label: 'Estadísticas' },
  { to: '/revision', label: 'Revisión' },
  { to: '/datos', label: 'Datos' },
  { to: '/ajustes', label: 'Ajustes' },
];

export function App() {
  const settings = useSettings();
  useApplyTheme(settings.theme);

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:p-2">
        Saltar al contenido
      </a>
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <nav
          className="mx-auto flex max-w-5xl items-center gap-1 overflow-x-auto px-4 py-2 whitespace-nowrap"
          aria-label="Principal"
        >
          <span className="mr-4 font-semibold">opos-it</span>
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-sm ${isActive ? 'bg-slate-200 font-medium dark:bg-slate-800' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main id="main" className="mx-auto max-w-5xl px-4 py-6">
        <Suspense fallback={<p className="muted">Cargando…</p>}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/temario" element={<SyllabusPage />} />
            <Route path="/practica" element={<PracticePage />} />
            <Route path="/simulacro" element={<MockPage />} />
            <Route path="/falladas" element={<FailedPage />} />
            <Route path="/examen-errores" element={<ErrorsExamPage />} />
            <Route path="/repaso" element={<ReviewPage />} />
            <Route path="/ejercicios" element={<GeneratorsPage />} />
            <Route path="/ejercicios/:id" element={<ExercisePage />} />
            <Route path="/codigo" element={<CodePage />} />
            <Route path="/codigo/sql/:id" element={<SqlExercisePage />} />
            <Route path="/codigo/papel/:id" element={<PaperExercisePage />} />
            <Route path="/psicotecnico" element={<PsychoPage />} />
            <Route path="/plan" element={<PlanPage />} />
            <Route path="/estadisticas" element={<StatsPage />} />
            <Route path="/revision" element={<ReviewQuestionsPage />} />
            <Route path="/datos" element={<DataPage />} />
            <Route path="/ajustes" element={<SettingsPage />} />
            <Route path="*" element={<p>Página no encontrada.</p>} />
          </Routes>
        </Suspense>
      </main>
    </div>
  );
}
