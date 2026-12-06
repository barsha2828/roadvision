import { useCallback, useEffect, useState } from 'react';
import { fetchReports } from '../services/api';

/** Loads reports for the given server-side filters, ignoring out-of-date responses. */
export function useReports({ classCode = 'ALL', status = 'ALL', source = 'ALL' } = {}) {
  const [state, setState] = useState({ reports: [], loading: true, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState((prev) => ({ ...prev, loading: true, error: null }));
    fetchReports({ classCode, status, source })
      .then((reports) => {
        if (active) setState({ reports, loading: false, error: null });
      })
      .catch((error) => {
        if (active) setState({ reports: [], loading: false, error });
      });
    return () => {
      active = false;
    };
  }, [classCode, status, source, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  const setReports = useCallback((reports) => setState({ reports, loading: false, error: null }), []);

  return { ...state, reload, setReports };
}
