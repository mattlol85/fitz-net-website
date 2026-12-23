import React, { useState } from 'react';
import StatusSection from './StatusSection.jsx';
import LibrarySection from './LibrarySection.jsx';
import ActivitySection from './ActivitySection.jsx';
import AddSection from './AddSection.jsx';
import CommandsSection from './CommandsSection.jsx';
import CalendarSection from './CalendarSection.jsx';
import SettingsSection from './SettingsSection.jsx';
import ConsoleSection from './ConsoleSection.jsx';
import JoenetSubnav from './JoenetSubnav.jsx';

const SECTIONS = [
  { id: 'status', label: 'Status', Component: StatusSection },
  { id: 'library', label: 'Library', Component: LibrarySection },
  { id: 'activity', label: 'Queue & History', Component: ActivitySection },
  { id: 'add', label: 'Add', Component: AddSection },
  { id: 'commands', label: 'Commands', Component: CommandsSection },
  { id: 'calendar', label: 'Calendar & Wanted', Component: CalendarSection },
  { id: 'settings', label: 'Settings', Component: SettingsSection },
  { id: 'console', label: 'API Console', Component: ConsoleSection },
];

/** Section switcher for one app; only the open section mounts (and fetches). */
function JoenetAppPanel({ app }) {
  const [sectionId, setSectionId] = useState('status');
  const { Component } = SECTIONS.find((s) => s.id === sectionId);

  return (
    <div className="ui-stack joenet-app">
      <JoenetSubnav>
        <div className="ui-segmented joenet-tabs joenet-tabs--sections" role="tablist" aria-label="Section">
          {SECTIONS.map(({ id, label }) => {
            const selected = id === sectionId;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                className={`ui-segmented__item${selected ? ' active' : ''}`}
                onClick={() => setSectionId(id)}
              >
                {label}
              </button>
            );
          })}
        </div>
      </JoenetSubnav>
      <div className="ui-stack joenet-panel" role="tabpanel">
        <Component app={app} />
      </div>
    </div>
  );
}

export default JoenetAppPanel;
