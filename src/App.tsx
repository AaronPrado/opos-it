import { lazy, Suspense } from 'react';
import { Route, Routes, useLocation, useParams } from 'react-router-dom';
import type { ComponentType } from 'react';
import { useSettings } from './hooks/useSettings';
import { useApplyTheme } from './hooks/useTheme';
import { HomePage } from './features/home/HomePage';
import { AppShell } from './components/AppShell';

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
const NotesPage = lazy(() =>
  import('./features/notes/NotesPage').then((m) => ({ default: m.NotesPage })),
);
const PsychoPage = lazy(() =>
  import('./features/psycho/PsychoPage').then((m) => ({ default: m.PsychoPage })),
);
// Code practice also pulls in sql.js and its WebAssembly file.
const CodePage = lazy(() => import('./features/code/CodePage'));
const SqlExercisePage = lazy(() => import('./features/code/SqlExercisePage'));
const PaperExercisePage = lazy(() => import('./features/code/PaperExercisePage'));

/** Remounts a page when its :id changes, so no state leaks from one exercise to the next. */
function KeyedByParam({ Page }: { Page: ComponentType }) {
  const { id } = useParams();
  return <Page key={id} />;
}

export function App() {
  const settings = useSettings();
  // Every navigation remounts the page, so clicking the section you are in (for example
  // "Simulacro" from a result) takes you back to its start, as users expect.
  const location = useLocation();
  useApplyTheme(settings.theme);
  return (
    <AppShell>
      <Suspense key={location.key} fallback={<p className="muted">Cargando…</p>}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/temario" element={<SyllabusPage />} />
          <Route path="/practica" element={<PracticePage />} />
          <Route path="/simulacro" element={<MockPage />} />
          <Route path="/falladas" element={<FailedPage />} />
          <Route path="/examen-errores" element={<ErrorsExamPage />} />
          <Route path="/repaso" element={<ReviewPage />} />
          <Route path="/apuntes" element={<NotesPage />} />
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
          <Route path="*" element={<p className="muted">Página no encontrada.</p>} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}
