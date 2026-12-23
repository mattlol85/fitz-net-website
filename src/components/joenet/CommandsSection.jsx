import React, { useId, useState } from 'react';
import { useJoenetApi, useJoenetResource } from '../../hooks/useJoenetApi';
import { JOENET_APPS, formatDate } from '../../services/joenetService';
import JoenetCard from './JoenetCard.jsx';
import JoenetMessage from './JoenetMessage.jsx';
import JoenetState from './JoenetState.jsx';

function CommandsSection({ app }) {
  const config = JOENET_APPS[app];
  const { call } = useJoenetApi(app);
  const library = useJoenetResource(app, config.itemPath);
  const commands = useJoenetResource(app, 'command');
  const [targetId, setTargetId] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const targetFieldId = useId();

  const itemId = Number(targetId || library.data?.[0]?.id);

  const run = async (command) => {
    const body = { name: command.name, ...(command.target ? command.target(itemId) : {}) };
    const result = await call('command', { method: 'POST', body });
    if (result.success) {
      setMessage({ type: 'success', text: `Queued ${command.label}` });
      commands.reload();
    } else {
      setMessage({ type: 'error', text: result.message });
    }
  };

  return (
    <div className="ui-stack">
      <JoenetCard title="Library commands">
        <div className="ui-cluster">
          {config.commands
            .filter((command) => !command.target)
            .map((command) => (
              <button
                key={command.name}
                type="button"
                className="ui-btn ui-btn--secondary"
                onClick={() => run(command)}
              >
                {command.label}
              </button>
            ))}
        </div>
      </JoenetCard>

      <JoenetCard title={`Run on a ${config.noun}`}>
        <div className="joenet-toolbar">
          <div className="ui-field joenet-grow">
            <label className="ui-label" htmlFor={targetFieldId}>
              {`Target ${config.noun}`}
            </label>
            <select
              id={targetFieldId}
              className="ui-select"
              value={itemId || ''}
              onChange={(e) => setTargetId(e.target.value)}
            >
              {(library.data ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </div>
          {config.commands
            .filter((command) => command.target)
            .map((command) => (
              <button
                key={command.name}
                type="button"
                className="ui-btn ui-btn--secondary"
                disabled={!itemId}
                onClick={() => run(command)}
              >
                {command.label}
              </button>
            ))}
        </div>
      </JoenetCard>

      <JoenetMessage message={message} />

      <JoenetCard title="Recent commands">
        <JoenetState loading={commands.loading} error={commands.error} onRetry={commands.reload}>
          {(commands.data ?? []).length === 0 ? (
            <div className="ui-empty">No commands yet.</div>
          ) : (
            <ul className="joenet-list">
              {(commands.data ?? []).slice(-10).reverse().map((command) => (
                <li key={command.id}>
                  {command.name} - {command.status} ({formatDate(command.queued)})
                </li>
              ))}
            </ul>
          )}
        </JoenetState>
      </JoenetCard>
    </div>
  );
}

export default CommandsSection;
