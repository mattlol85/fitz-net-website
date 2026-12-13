import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DevicePostureProvider, usePosture } from './DevicePostureContext';

function Probe() {
  const { posture, isBook, isTabletop, setSimulatedPosture } = usePosture();
  return (
    <div>
      <span data-testid="posture">{posture}</span>
      <span data-testid="flags">{`${isBook}:${isTabletop}`}</span>
      <button type="button" onClick={() => setSimulatedPosture('book')}>Book</button>
      <button type="button" onClick={() => setSimulatedPosture('tabletop')}>Tabletop</button>
      <button type="button" onClick={() => setSimulatedPosture(null)}>Reset</button>
    </div>
  );
}

describe('DevicePostureContext', () => {
  it('should propagate posture state and update when simulated posture changes', async () => {
    const user = userEvent.setup();
    render(
      <DevicePostureProvider initialSimulatedPosture={null}>
        <Probe />
      </DevicePostureProvider>
    );

    expect(screen.getByTestId('posture')).toHaveTextContent('single');
    await user.click(screen.getByRole('button', { name: 'Book' }));
    expect(screen.getByTestId('posture')).toHaveTextContent('book');
    expect(screen.getByTestId('flags')).toHaveTextContent('true:false');

    await user.click(screen.getByRole('button', { name: 'Tabletop' }));
    expect(screen.getByTestId('posture')).toHaveTextContent('tabletop');
    expect(screen.getByTestId('flags')).toHaveTextContent('false:true');

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByTestId('posture')).toHaveTextContent('single');
  });
});
