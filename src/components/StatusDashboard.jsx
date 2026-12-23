import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '../css/StatusDashboard.css';
import { API_CONFIGS } from '../constants';
import { ALL_NODES } from '../constants/architecture';
import { getActuatorHealth, getActuatorInfo } from '../services/actuatorService';
import { deriveNodeStatus, fleetStatus, resolveInferredStatuses } from '../services/architectureStatus';
import { computeImpact, computeVerdict } from '../services/impactModel';
import { useAiFleet } from '../hooks/useAiFleet';
import StatusVerdict from './status/StatusVerdict';
import ImpactMap from './status/ImpactMap';
import AiFleet from './status/AiFleet';
import EnrollmentTokenPanel from './EnrollmentTokenPanel';

export const STATUS_POLL_MS = 30000;
/** How many past checks each service keeps for its strip (this page visit only). */
export const HISTORY_LENGTH = 20;

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** A proxy answers 502/504 for a service it can't reach; that is down, not merely unhealthy. */
function assertReachable(response) {
  if (response.status === 502 || response.status === 504) {
    throw new Error(`proxy could not reach it (HTTP ${response.status})`);
  }
}

async function checkApi(api) {
  try {
    if (api.local) {
      // The website reports on itself; there is no network hop to time
      return {
        name: api.name,
        url: api.url,
        online: true,
        info: await getActuatorInfo(),
        health: await getActuatorHealth(),
        latencyMs: null,
        error: null,
      };
    }

    // GamerBell always goes through the site's own proxy (nginx in production, Vite in dev): a
    // browser or network that blocks its hostname would otherwise report a healthy server as down.
    const proxyPath = api.name === 'fitz-net-api' ? '/actuator-fitz' : '/actuator-gamerbell';
    const direct = import.meta.env.PROD && api.name !== 'gamerbell';
    const base = direct ? `${api.url}/actuator` : proxyPath;

    const infoResponse = await fetch(`${base}/info`, { headers: { Accept: 'application/json' } });
    assertReachable(infoResponse);
    const info = infoResponse.ok ? await infoResponse.json() : null;

    const started = now();
    const healthResponse = await fetch(`${base}/health`, { headers: { Accept: 'application/json' } });
    assertReachable(healthResponse);
    const latencyMs = now() - started;
    const health = healthResponse.ok ? await healthResponse.json() : null;

    return { name: api.name, url: api.url, online: true, info, health, latencyMs, error: null };
  } catch (err) {
    return { name: api.name, url: api.url, online: false, info: null, health: null, latencyMs: null, error: err.message };
  }
}

export default function StatusDashboard() {
  const [apiStatuses, setApiStatuses] = useState([]);
  const [history, setHistory] = useState({});
  const [checkedAt, setCheckedAt] = useState(null);
  const [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState(null);
  const [inferredStatuses, setInferredStatuses] = useState({});
  const [selectedId, setSelectedId] = useState(null);
  const fleet = useAiFleet();
  const mapRef = useRef(null);
  const timerRef = useRef(null);

  const runCheck = useCallback(async () => {
    setRefreshing(true);
    try {
      const statuses = await Promise.all(API_CONFIGS.map(checkApi));
      const at = Date.now();
      setApiStatuses(statuses);
      setHistory((prev) => {
        const next = { ...prev };
        statuses.forEach((s) => {
          const entry = {
            at,
            online: s.online,
            healthy: s.online && s.health?.status?.toUpperCase() === 'UP',
            latencyMs: s.latencyMs,
          };
          next[s.name] = [...(prev[s.name] ?? []), entry].slice(-HISTORY_LENGTH);
        });
        return next;
      });
      setCheckedAt(at);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  }, []);

  // Poll; a manual "check now" restarts the countdown
  const scheduleChecks = useCallback(() => {
    clearInterval(timerRef.current);
    timerRef.current = setInterval(runCheck, STATUS_POLL_MS);
  }, [runCheck]);

  useEffect(() => {
    runCheck();
    scheduleChecks();
    return () => clearInterval(timerRef.current);
  }, [runCheck, scheduleChecks]);

  const checkNow = () => {
    runCheck();
    scheduleChecks();
  };

  useEffect(() => {
    let cancelled = false;
    resolveInferredStatuses(ALL_NODES, apiStatuses)
      .then((result) => {
        if (!cancelled) setInferredStatuses(result);
      })
      // An inferred status that can't be resolved just stays unknown
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [apiStatuses]);

  const checking = checkedAt === null;
  const statuses = useMemo(() => {
    const resolved = { ...inferredStatuses, 'ai-nodes': fleetStatus(fleet) };
    return Object.fromEntries(ALL_NODES.map((node) => [node.id, deriveNodeStatus(node, apiStatuses, resolved)]));
  }, [apiStatuses, inferredStatuses, fleet]);
  const impact = useMemo(() => computeImpact(statuses, { checking }), [statuses, checking]);
  const verdict = useMemo(() => computeVerdict(impact, { checking }), [impact, checking]);

  const focusNode = (id) => {
    setSelectedId(id);
    mapRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };

  const jumpToFleet = () => {
    // On the duo's split layouts the node detail sits over the fleet's pane; close it so the fleet shows
    if (['book', 'tabletop'].includes(document.documentElement.dataset.duoPosture)) setSelectedId(null);
    document.getElementById('ai-worker-nodes')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="status-dashboard ui-page">
      <div className="status-dashboard__primary">
        <header className="ui-page-header">
          <div>
            <p className="ui-eyebrow">Operations</p>
            <h1 className="ui-page-header__title">Status</h1>
            <p className="ui-page-header__subtitle ui-page-header__subtitle--intro">Is Fitz-Net healthy, and what does each piece take down with it?</p>
          </div>
        </header>

        {error && (
          <div className="ui-alert ui-alert--danger" role="alert">
            <p>Error loading statuses: {error}</p>
          </div>
        )}

        <StatusVerdict
          verdict={verdict}
          roots={impact.roots}
          onSelect={focusNode}
          checkedAt={checkedAt}
          intervalMs={STATUS_POLL_MS}
          onRefresh={checkNow}
          refreshing={refreshing}
        />

        <div ref={mapRef}>
          <ImpactMap
            statuses={statuses}
            impact={impact}
            apiStatuses={apiStatuses}
            history={history}
            fleet={fleet}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onJumpToFleet={jumpToFleet}
          />
        </div>
      </div>

      <div className="status-dashboard__secondary">
        <EnrollmentTokenPanel />

        <div id="ai-worker-nodes">
          <AiFleet nodes={fleet.nodes} error={fleet.error} loaded={fleet.loaded} />
        </div>
      </div>
    </div>
  );
}
