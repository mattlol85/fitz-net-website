import React from 'react';
import { useJoenetResource } from '../../hooks/useJoenetApi';
import { formatBytes, formatDate } from '../../services/joenetService';
import JoenetCard from './JoenetCard.jsx';
import JoenetState from './JoenetState.jsx';

function StatusSection({ app }) {
  const status = useJoenetResource(app, 'system/status');
  const health = useJoenetResource(app, 'health');
  const disks = useJoenetResource(app, 'diskspace');

  return (
    <div className="ui-stack">
      <JoenetCard title="System">
        <JoenetState loading={status.loading} error={status.error} onRetry={status.reload}>
          <dl className="joenet-details">
            <div className="joenet-detail">
              <dt>Version</dt>
              <dd>{status.data?.version}</dd>
            </div>
            <div className="joenet-detail">
              <dt>OS</dt>
              <dd>{status.data?.osName}</dd>
            </div>
            <div className="joenet-detail">
              <dt>Branch</dt>
              <dd>{status.data?.branch}</dd>
            </div>
            <div className="joenet-detail">
              <dt>Started</dt>
              <dd>{formatDate(status.data?.startTime)}</dd>
            </div>
          </dl>
        </JoenetState>
      </JoenetCard>

      <JoenetCard title="Health">
        <JoenetState loading={health.loading} error={health.error} onRetry={health.reload}>
          {health.data?.length ? (
            <ul className="joenet-list">
              {health.data.map((issue, index) => (
                <li key={index}>
                  <span className={`ui-badge ui-badge--${issue.type === 'error' ? 'danger' : 'warning'}`}>
                    {issue.type}
                  </span>{' '}
                  {issue.message}
                </li>
              ))}
            </ul>
          ) : (
            <div className="ui-empty">No health issues.</div>
          )}
        </JoenetState>
      </JoenetCard>

      <JoenetCard title="Disk space">
        <JoenetState loading={disks.loading} error={disks.error} onRetry={disks.reload}>
          {(disks.data ?? []).length === 0 ? (
            <div className="ui-empty">No disks reported.</div>
          ) : (
            <ul className="joenet-list">
              {(disks.data ?? []).map((disk) => (
                <li key={disk.path}>
                  {disk.label || disk.path}: {formatBytes(disk.freeSpace)} free of {formatBytes(disk.totalSpace)}
                </li>
              ))}
            </ul>
          )}
        </JoenetState>
      </JoenetCard>
    </div>
  );
}

export default StatusSection;
