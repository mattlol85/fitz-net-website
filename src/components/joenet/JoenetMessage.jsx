import React from 'react';

/**
 * Result of the last action in a section. Success is a polite status, failure an assertive alert.
 * Renders nothing until there is text.
 */
function JoenetMessage({ message }) {
  if (!message?.text) return null;
  const isError = message.type === 'error';
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`ui-alert ${isError ? 'ui-alert--danger' : 'ui-alert--success'}`}
    >
      {message.text}
    </div>
  );
}

export default JoenetMessage;
