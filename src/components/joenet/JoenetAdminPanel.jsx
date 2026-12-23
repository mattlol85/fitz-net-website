import React, { useState } from 'react';
import { useJoenetKeys } from '../../contexts/JoenetKeyContext';
import { JOENET_APPS, JOENET_APP_IDS } from '../../services/joenetService';
import JoenetKeyGate from './JoenetKeyGate.jsx';
import JoenetAppPanel from './JoenetAppPanel.jsx';
import JoenetSubnav from './JoenetSubnav.jsx';

/** Key gate on top; Radarr / Sonarr panels appear once at least one key is verified. */
function JoenetAdminPanel() {
  const { keys } = useJoenetKeys();
  const [selected, setSelected] = useState('radarr');
  const verified = JOENET_APP_IDS.filter((app) => keys[app]);
  // Fall back to a verified app if the selected one was forgotten.
  const active = verified.includes(selected) ? selected : verified[0];
  const allVerified = verified.length === JOENET_APP_IDS.length;

  return (
    <div className="ui-stack">
      <JoenetSubnav slot="keys" when={allVerified}>
        <JoenetKeyGate />
      </JoenetSubnav>
      {active && (
        <>
          <JoenetSubnav>
            <div className="ui-segmented joenet-tabs joenet-tabs--apps" role="tablist" aria-label="Application">
              {verified.map((app) => {
                const isActive = app === active;
                return (
                  <button
                    key={app}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`ui-segmented__item${isActive ? ' active' : ''}`}
                    onClick={() => setSelected(app)}
                  >
                    {JOENET_APPS[app].label}
                  </button>
                );
              })}
            </div>
          </JoenetSubnav>
          <JoenetAppPanel key={active} app={active} />
        </>
      )}
    </div>
  );
}

export default JoenetAdminPanel;
