import React, { createContext, useContext } from 'react';
import { createPortal } from 'react-dom';

/**
 * Nav-pane slots on book and tabletop postures: `subnav` takes the app and section switchers,
 * `keys` takes the API key card once every key is verified. Both null everywhere else, so the
 * content renders in place.
 */
export const JoenetSlotContext = createContext({ subnav: null, keys: null });

/**
 * Renders its children into the named nav slot when there is one and `when` holds, otherwise
 * where they are. Only change `when` when the children have nothing left to type into.
 */
function JoenetSubnav({ slot = 'subnav', when = true, children }) {
  const target = useContext(JoenetSlotContext)[slot];
  return target && when ? createPortal(children, target) : children;
}

export default JoenetSubnav;
