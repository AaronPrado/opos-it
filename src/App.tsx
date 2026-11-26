import { lazy, Suspense } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import { useSettings } from './hooks/useSettings';
import { useApplyTheme } from './hooks/useTheme';
import { HomePage } from './features/home/HomePage';
import { SyllabusPage } from './features/syllabus/SyllabusPage';
import { PracticePage } from './features/practice/PracticePage';
import { SettingsPage } from './features/settings/SettingsPage';
import { MockPage } from './features/mock/MockPage';
import { FailedPage } from './features/failed/FailedPage';
import { ErrorsExamPage } from './features/failed/ErrorsExamPage';
import { ReviewPage } from './features/review/ReviewPage';
import { GeneratorsPage } from './features/generators/GeneratorsPage';
import { ExercisePage } from './features/generators/ExercisePage';
import { StatsPage } from './features/stats/StatsPage';
import { PlanPage } from './features/plan/PlanPage';
import { ReviewQuestionsPage } from './features/reviewq/ReviewQuestionsPage';
import { DataPage } from './features/data/DataPage';

// Code practice pulls in sql.js and its WebAssembly file: load it only when needed.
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
