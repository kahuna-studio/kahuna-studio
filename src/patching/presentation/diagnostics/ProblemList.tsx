import type { PatchCheck } from '../../application/PatchService';
import type { Diagnostic } from '../../domain/Diagnostic';
import './ProblemList.css';

interface ProblemListProps {
  check: PatchCheck;
  /** Whether there is something in the drawn patch to look at for a diagnostic. */
  canShow: (diagnostic: Diagnostic) => boolean;
  onShow: (diagnostic: Diagnostic) => void;
}

/** What the compiler says about the patch, also the errors that have no place in it. */
export function ProblemList({ check: { diagnostics, failure }, canShow, onShow }: ProblemListProps) {
  if (failure !== null) {
    return <p className="patch-problems unchecked" role="alert">PATCH NOT CHECKED · {failure}</p>;
  }
  if (diagnostics.length === 0) return null;

  return (
    <details className="patch-problems" open>
      <summary role="status">{diagnostics.length === 1 ? '1 PROBLEM' : `${diagnostics.length} PROBLEMS`}</summary>
      <ul>
        {diagnostics.map((diagnostic, position) => (
          <li key={position}>
            {canShow(diagnostic)
              ? <button type="button" onClick={() => onShow(diagnostic)}>{diagnostic.message}</button>
              : <span>{diagnostic.message}</span>}
          </li>
        ))}
      </ul>
    </details>
  );
}
