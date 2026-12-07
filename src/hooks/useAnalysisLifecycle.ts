import { useEffect, useRef, useState } from "react";
import type { MatchMarkSession } from "../types/session";

export type AnalysisCandidate =
  | { token: number; source: "new" }
  | { token: number; source: "recovery" | "import"; session: MatchMarkSession };

// Coordinates already validated data. Resources, validation and storage stay
// with their existing owners. Candidate identity is never persisted.
export function useAnalysisLifecycle() {
  const [candidate, setCandidate] = useState<AnalysisCandidate | null>(null);
  const current = useRef<AnalysisCandidate | null>(null);
  const generation = useRef(0);
  const finalizing = useRef(false);

  useEffect(() => () => { current.current = null; generation.current++; }, []);

  function stage(value: { source: "new" } | { source: "recovery" | "import"; session: MatchMarkSession }) {
    const next: AnalysisCandidate = { ...value, token: ++generation.current };
    current.current = next;
    setCandidate(next);
    return next;
  }

  function cancel() {
    current.current = null;
    generation.current++;
    setCandidate(null);
  }

  function isCurrent(token: number) {
    return current.current?.token === token && !finalizing.current;
  }

  function commit(token: number, apply: () => boolean) {
    if (!isCurrent(token)) return false;
    finalizing.current = true;
    try {
      if (!apply()) return false;
      current.current = null;
      setCandidate(null);
      return true;
    } finally { finalizing.current = false; }
  }

  return { candidate, stage, cancel, isCurrent, commit };
}
