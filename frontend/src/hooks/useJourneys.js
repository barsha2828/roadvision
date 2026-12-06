import { useCallback, useEffect, useState } from 'react';
import { journeyApi } from '../journey/transport.js';
import { isMockMode } from '../services/api';

/** The signed-in-by-device person's journeys. Journeys exist only with the live service. */
export function useJourneyList(enabled = true) {
  const [state, setState] = useState({ journeys: [], loading: enabled && !isMockMode(), error: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled || isMockMode()) return undefined;
    let active = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    journeyApi
      .list()
      .then((r) => active && setState({ journeys: r.journeys, loading: false, error: null }))
      .catch((error) => active && setState({ journeys: [], loading: false, error }));
    return () => {
      active = false;
    };
  }, [enabled, attempt]);
  const reload = useCallback(() => setAttempt((v) => v + 1), []);
  return { ...state, reload };
}

export function useJourney(id) {
  const [state, setState] = useState({ journey: null, loading: Boolean(id), error: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!id) {
      setState({ journey: null, loading: false, error: null });
      return undefined;
    }
    let active = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    journeyApi
      .get(id)
      .then((journey) => active && setState({ journey, loading: false, error: null }))
      .catch((error) => active && setState({ journey: null, loading: false, error }));
    return () => {
      active = false;
    };
  }, [id, attempt]);
  const reload = useCallback(() => setAttempt((v) => v + 1), []);
  return { ...state, reload };
}
