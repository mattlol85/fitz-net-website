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
  canUseLaptopMode: false,
  laptopMode: false,
  setLaptopMode: () => {},
});

const LAPTOP_STORAGE_KEY = 'duo.laptopMode';

function readLaptopMode() {
  try {
    return window.sessionStorage?.getItem(LAPTOP_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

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

  const [laptopMode, setLaptopModeState] = useState(readLaptopMode);
  const setLaptopMode = useCallback((next) => {
    setLaptopModeState(Boolean(next));
    try {
      window.sessionStorage?.setItem(LAPTOP_STORAGE_KEY, String(Boolean(next)));
    } catch {
      // Storage is optional.
    }
  }, []);

  const postureState = useDevicePosture(simulatedPosture, laptopMode);

  const value = useMemo(
    () => ({
      ...postureState,
      simulatedPosture,
      setSimulatedPosture,
      // Offered only where the browser can't tell us the phone is bent.
      canUseLaptopMode: postureState.inferred,
      laptopMode,
      setLaptopMode,
    }),
    [postureState, simulatedPosture, setSimulatedPosture, laptopMode, setLaptopMode]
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
