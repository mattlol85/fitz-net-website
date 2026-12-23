import React, { useState } from 'react';
import { useJoenetApi } from '../../hooks/useJoenetApi';
import { normalizeConsolePath } from '../../services/joenetService';
import JoenetCard from './JoenetCard.jsx';

const METHODS = ['GET', 'POST', 'PUT', 'DELETE'];

/** Escape hatch for any /api/v3 endpoint without a dedicated screen. */
function ConsoleSection({ app }) {
  const { call } = useJoenetApi(app);
  const [method, setMethod] = useState('GET');
  const [path, setPath] = useState('system/status');
  const [body, setBody] = useState('');
  const [response, setResponse] = useState(null);
  const [sending, setSending] = useState(false);

  const hasBody = method === 'POST' || method === 'PUT';

  const send = async (event) => {
    event.preventDefault();
    const target = normalizeConsolePath(path);
    let parsedBody;
    if (hasBody && body.trim()) {
      try {
        parsedBody = JSON.parse(body);
      } catch (_error) {
        setResponse({ error: 'Request body is not valid JSON.' });
        return;
      }
    }
    setSending(true);
    const result = await call(target, { method, ...(parsedBody !== undefined && { body: parsedBody }) });
    setResponse(result.success ? { status: result.status, data: result.data } : { status: result.status, error: result.message });
    setSending(false);
  };

  const statusOk = response?.status >= 200 && response?.status < 300;

  return (
    <div className="ui-stack">
      <form className="joenet-console" onSubmit={send}>
        <div className="joenet-console__line">
          <select
            className="ui-select joenet-console__method"
            aria-label="Method"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
          >
            {METHODS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <div className="joenet-console__prompt">
            <span className="joenet-console__caret" aria-hidden="true">
              ›
            </span>
            <input
              className="joenet-console__path"
              aria-label="Path"
              placeholder="movie/lookup?term=alien"
              spellCheck={false}
              value={path}
              onChange={(e) => setPath(e.target.value)}
            />
          </div>
          <button type="submit" className="ui-btn ui-btn--primary" disabled={!path.trim() || sending}>
            Send
          </button>
        </div>
        {hasBody && (
          <textarea
            className="ui-textarea"
            aria-label="Request body"
            rows={6}
            spellCheck={false}
            placeholder="JSON body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        )}
      </form>

      {response && (
        <JoenetCard title="Response" aria-label="Response">
          <div className="ui-stack">
            {response.status && (
              <div>
                <span className={`ui-badge ${statusOk ? 'ui-badge--success' : 'ui-badge--danger'}`}>
                  Status {response.status}
                </span>
              </div>
            )}
            {response.error ? (
              <div role="alert" className="ui-alert ui-alert--danger">
                {response.error}
              </div>
            ) : (
              <pre className="joenet-pre">{JSON.stringify(response.data, null, 2)}</pre>
            )}
          </div>
        </JoenetCard>
      )}
    </div>
  );
}

export default ConsoleSection;
