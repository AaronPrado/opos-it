export interface ResultStat {
  label: string;
  value: string | number;
  tone?: 'success' | 'danger' | 'neutral';
}

const TONE = {
  success: 'text-emerald-700 dark:text-emerald-400',
  danger: 'text-rose-700 dark:text-rose-400',
  neutral: '',
};

/** Row of headline figures shown at the end of a quiz or exercise round. */
export function ResultSummary({ stats }: { stats: ResultStat[] }) {
  return (
    <dl className="card grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
      {stats.map((s) => (
        <div key={s.label}>
          <dt className="muted">{s.label}</dt>
          <dd className={`stat-value mt-1 ${TONE[s.tone ?? 'neutral']}`}>{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}
