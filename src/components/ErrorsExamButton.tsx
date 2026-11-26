import { Link } from 'react-router-dom';
import { useFailed } from '../hooks/useProgress';

/** "Examen de errores (N)", disabled when the failed list is empty. */
export function ErrorsExamButton({ primary = false }: { primary?: boolean }) {
  const count = useFailed().length;
  if (count === 0)
    return (
      <button type="button" className="btn" disabled>
        No tienes preguntas falladas
      </button>
    );
  return (
    <Link to="/examen-errores" className={`btn ${primary ? 'btn-primary' : ''}`}>
      Examen de errores ({count})
    </Link>
  );
}
