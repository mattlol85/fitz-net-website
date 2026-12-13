import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DevicePostureProvider } from '../contexts/DevicePostureContext';
import DuoDevSimulator from './DuoDevSimulator';

describe('DuoDevSimulator', () => {
  it('should switch postures and display the hinge overlay in book and tabletop modes', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <DevicePostureProvider initialSimulatedPosture={null}>
        <DuoDevSimulator forceVisible />
      </DevicePostureProvider>
    );

    expect(screen.getByText(/Duo: single/i)).toBeInTheDocument();
    expect(container.querySelector('.duo-sim-hinge')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Book' }));
    expect(screen.getByText(/Duo: book/i)).toBeInTheDocument();
    expect(container.querySelector('.duo-sim-hinge--vertical')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tabletop' }));
    expect(screen.getByText(/Duo: tabletop/i)).toBeInTheDocument();
    expect(container.querySelector('.duo-sim-hinge--horizontal')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Hide Duo simulator/i }));
    expect(screen.queryByRole('complementary', { name: /iPhone Duo posture simulator/i })).toBeNull();
  });
});
