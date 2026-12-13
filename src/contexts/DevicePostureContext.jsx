import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import useDevicePosture, {
  detectDevicePosture,
  readInitialSimulatedPosture,
  SIM_POSTURES,
  SIM_STORAGE_KEY,
} from '../hooks/useDevicePosture';

const DEFAULT_STATE = Object.freeze({
  ...detectDevicePosture(typeof window !== 'undefined' ? window : undefined, null),
  simulatedPosture: null,
  setSimulatedPosture: () => {},
});

const DevicePostureContext = createContext(DEFAULT_STATE);

export function DevicePostureProvider({ children, initialSimulatedPosture }) {
  const [simulatedPosture, setSimulatedPostureState] = useState(() => {
    if (initialSimulatedPosture !== undefined) return initialSimulatedPosture;
    return readInitialSimulatedPosture(typeof window !== 'undefined' ? window : undefined);
  });

  const setSimulatedPosture = useCallback((next) => {
    const normalized = next && SIM_POSTURES.includes(next) ? next : null;
    setSimulatedPostureState(normalized);
    if (import.meta.env.DEV) {
      try {
        if (normalized) {
          window.sessionStorage?.setItem(SIM_STORAGE_KEY, normalized);
        } else {
          window.sessionStorage?.removeItem(SIM_STORAGE_KEY);
        }
      } catch {
        // Storage is optional.
      }
    }
  }, []);

  const postureState = useDevicePosture(simulatedPosture);

  const value = useMemo(
    () => ({
      ...postureState,
      simulatedPosture,
      setSimulatedPosture,
    }),
    [postureState, simulatedPosture, setSimulatedPosture]
  );

  return (
    <DevicePostureContext.Provider value={value}>
      {children}
    </DevicePostureContext.Provider>
  );
}

export function usePosture() {
  return useContext(DevicePostureContext);
}
