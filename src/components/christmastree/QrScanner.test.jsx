import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import QrScanner, { cameraErrorMessage } from './QrScanner';

vi.mock('./qrDecode', () => ({
  decodeQr: vi.fn(async () => null),
  decodeQrFromFile: vi.fn(async () => 'HS-A1B2C3D4E5F60718'),
}));

describe('QrScanner', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('should explain blocked and missing cameras in plain words', () => {
    expect(cameraErrorMessage({ name: 'NotAllowedError' })).toMatch(/blocked/);
    expect(cameraErrorMessage({ name: 'NotFoundError' })).toMatch(/No camera/);
    expect(cameraErrorMessage({ name: 'Weird' })).toMatch(/Take a photo/);
  });

  it('should offer a photo when the live camera is unavailable and read the code from it', async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });
    const onResult = vi.fn();
    render(<QrScanner onResult={onResult} onClose={() => {}} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/Take a photo/);
    const file = new File(['x'], 'qr.jpg', { type: 'image/jpeg' });
    await user.upload(screen.getByLabelText('Take a photo of the QR code'), file);
    await waitFor(() => expect(onResult).toHaveBeenCalledWith('HS-A1B2C3D4E5F60718'));
  });

  it('should ask for the back camera and stop it when cancelled', async () => {
    const user = userEvent.setup();
    const stop = vi.fn();
    const stream = { getTracks: () => [{ stop }], getVideoTracks: () => [{ stop, getCapabilities: () => ({}) }] };
    const getUserMedia = vi.fn(async () => stream);
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const onClose = vi.fn();
    render(<QrScanner onResult={() => {}} onClose={onClose} />);

    await waitFor(() => expect(getUserMedia).toHaveBeenCalled());
    expect(getUserMedia.mock.calls[0][0].video.facingMode).toEqual({ ideal: 'environment' });
    expect(await screen.findByText(/Point the camera/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(stop).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
