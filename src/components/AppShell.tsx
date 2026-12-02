import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useActiveProfile } from '../hooks/useSettings';
import { daysUntil } from '../domain/dates';
import { AppNotices } from './AppNotices';

interface NavEntry {
  to: string;
  label: string;
  /** Other paths that belong to this section. */
  also?: string[];
}

const NAV_GROUPS: { label: string; items: NavEntry[] }[] = [
  {
    label: 'Estudio',
    items: [
      { to: '/', label: 'Inicio' },
      { to: '/practica', label: 'Práctica' },
      { to: '/simulacro', label: 'Simulacro' },
      { to: '/falladas', label: 'Falladas', also: ['/examen-errores'] },
      { to: '/repaso', label: 'Repaso' },
      { to: '/apuntes', label: 'Apuntes' },
    ],
  },
  {
    label: 'Entrenamiento',
    items: [
      { to: '/ejercicios', label: 'Ejercicios' },
      { to: '/codigo', label: 'Código' },
      { to: '/psicotecnico', label: 'Psicotécnico' },
    ],
  },
  {
    label: 'Seguimiento',
    items: [
      { to: '/plan', label: 'Plan semanal' },
      { to: '/estadisticas', label: 'Estadísticas' },
      { to: '/temario', label: 'Temario' },
    ],
  },
  {
    label: 'Contenido',
    items: [
      { to: '/revision', label: 'Revisión' },
      { to: '/datos', label: 'Datos' },
      { to: '/ajustes', label: 'Ajustes' },
    ],
  },
];

function isActive(entry: NavEntry, path: string) {
  if (entry.to === '/') return path === '/';
  return [entry.to, ...(entry.also ?? [])].some((p) => path === p || path.startsWith(`${p}/`));
}

function BrandMark() {
  return (
    <span
      aria-hidden
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-700 font-mono text-sm font-bold text-white"
    >
      oi
    </span>
  );
}

function NavList({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  return (
    <div className="space-y-5">
      {NAV_GROUPS.map((g) => (
        <div key={g.label}>
          <p className="eyebrow mb-1.5 px-3">{g.label}</p>
          <ul className="space-y-0.5">
            {g.items.map((item) => {
              const active = isActive(item, path);
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    onClick={onNavigate}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center rounded-lg px-3 py-2 text-sm transition-colors ${
                      active
                        ? 'bg-brand-50 font-semibold text-brand-800 dark:bg-brand-950 dark:text-brand-200'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Countdown() {
  const { exam, examDate } = useActiveProfile();
  const days = Math.max(0, daysUntil(examDate));
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
      <p className="num text-2xl font-semibold tracking-tight">{days}</p>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        días para el test · {exam.organization}
      </p>
    </div>
  );
}

/** Sidebar on large screens; top bar with a grouped menu on phones and tablets. */
export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const current = NAV_GROUPS.flatMap((g) => g.items).find((i) => isActive(i, pathname));

  return (
    <div className="min-h-screen lg:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-2">
        Saltar al contenido
      </a>

      {/* The outer column spans the full page height (background and border); the inner one sticks. */}
      <div className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
        <aside className="sticky top-0 flex h-screen flex-col">
          <Link to="/" className="flex items-center gap-2.5 px-5 py-5">
            <BrandMark />
            <span className="text-base font-semibold tracking-tight">opos-it</span>
          </Link>
          <nav aria-label="Principal" className="flex-1 overflow-y-auto px-3 pb-4">
            <NavList path={pathname} />
          </nav>
          <div className="border-t border-slate-200 p-4 dark:border-slate-800">
            <Countdown />
          </div>
        </aside>
      </div>

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur lg:hidden dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center gap-3 px-4 py-2.5">
          <Link to="/" className="flex items-center gap-2" aria-label="opos-it, inicio">
            <BrandMark />
          </Link>
          <span className="truncate text-sm font-semibold">{current?.label ?? 'opos-it'}</span>
          <button
            type="button"
            className="btn ml-auto"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? 'Cerrar' : 'Menú'}
          </button>
        </div>
        {menuOpen && (
          <nav
            id="mobile-menu"
            aria-label="Principal"
            className="max-h-[calc(100vh-3.5rem)] overflow-y-auto border-t border-slate-200 px-3 py-4 dark:border-slate-800"
          >
            <NavList path={pathname} onNavigate={() => setMenuOpen(false)} />
          </nav>
        )}
      </header>

      <main id="main" className="min-w-0 flex-1">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
          <AppNotices />
          {children}
        </div>
      </main>
    </div>
  );
}
