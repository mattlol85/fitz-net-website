import { useEffect, useState } from 'react';
import { fetchNodes } from '../services/nodeService';

export const FLEET_POLL_MS = 30000;

/** Polls the AI worker roster. `loaded` turns true after the first answer, good or bad. */
export function useAiFleet(pollMs = FLEET_POLL_MS) {
  const [state, setState] = useState({ nodes: [], error: null, loaded: false });

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const nodes = await fetchNodes();
        if (!cancelled) setState({ nodes: Array.isArray(nodes) ? nodes : [], error: null, loaded: true });
      } catch (err) {
        if (!cancelled) setState((prev) => ({ ...prev, error: err.message, loaded: true }));
      }
    };
    load();
    const id = setInterval(load, pollMs);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [pollMs]);

  return state;
}
