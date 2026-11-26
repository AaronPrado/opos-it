import { lazy, Suspense, useState } from 'react';
import { NavLink, Route, Routes, useLocation, useParams } from 'react-router-dom';
import type { ComponentType } from 'react';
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

/** Remounts a page when its :id changes, so no state leaks from one exercise to the next. */
function KeyedByParam({ Page }: { Page: ComponentType }) {
  const { id } = useParams();
  return <Page key={id} />;
}

function NavItem({
  to,
  label,
  end,
  onClick,
}: {
  to: string;
  label: string;
  end?: boolean;
  onClick?: () => void;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      className={({ isActive }) =>
        `rounded-md px-3 py-2 text-sm md:py-1.5 ${isActive ? 'bg-slate-200 font-medium dark:bg-slate-800' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`
      }
    >
      {label}
    </NavLink>
  );
}

export function App() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const current = NAV.filter((n) =>
    n.end ? location.pathname === n.to : location.pathname.startsWith(n.to),
  ).sort((a, b) => b.to.length - a.to.length)[0];
  const settings = useSettings();
  useApplyTheme(settings.theme);

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:p-2">
        Saltar al contenido
      </a>
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <nav className="mx-auto max-w-5xl px-4 py-2" aria-label="Principal">
          <div className="flex items-center gap-1">
            <span className="mr-4 font-semibold">opos-it</span>
            {/* Desktop: all sections in one row. */}
            <div className="hidden flex-wrap items-center gap-1 md:flex">
              {NAV.map((n) => (
                <NavItem key={n.to} {...n} />
              ))}
            </div>
            {/* Phone: current section and a menu button. */}
            <span className="muted md:hidden">{current?.label}</span>
            <button
              type="button"
              className="btn ml-auto md:hidden"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? 'Cerrar' : 'Menú'}
            </button>
          </div>
          {menuOpen && (
            <div id="mobile-menu" className="grid grid-cols-2 gap-1 pt-2 md:hidden">
              {NAV.map((n) => (
                <NavItem key={n.to} {...n} onClick={() => setMenuOpen(false)} />
              ))}
            </div>
          )}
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
            <Route path="/ejercicios/:id" element={<KeyedByParam Page={ExercisePage} />} />
            <Route path="/codigo" element={<CodePage />} />
            <Route path="/codigo/sql/:id" element={<KeyedByParam Page={SqlExercisePage} />} />
            <Route path="/codigo/papel/:id" element={<KeyedByParam Page={PaperExercisePage} />} />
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
