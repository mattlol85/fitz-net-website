import React, { useMemo, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { usePosture } from '../../contexts/DevicePostureContext';
import { JoenetSlotContext } from './JoenetSubnav.jsx';
import '../../css/Joenet.css';

const tabClass = ({ isActive }) => `joenet-tab${isActive ? ' joenet-tab--active' : ''}`;

/** Layout for /joenet: page title, sub-tab bar, and the routed sub-page. */
function Joenet() {
  const { isBook, isTabletop } = usePosture();
  const [subnavSlot, setSubnavSlot] = useState(null);
  const [keysSlot, setKeysSlot] = useState(null);
  // Book and tabletop move the switchers and, once every key is verified, the key card up into
  // the nav pane, so the content pane starts with the section. Other postures render in place.
  const splitNav = isBook || isTabletop;
  const slots = useMemo(
    () => (splitNav ? { subnav: subnavSlot, keys: keysSlot } : { subnav: null, keys: null }),
    [splitNav, subnavSlot, keysSlot]
  );

  return (
    <div className="joenet-container">
      <div className="joenet-pane joenet-pane--nav">
        <h1 className="joenet-title">Joenet</h1>
        <nav className="joenet-tabs joenet-tabs--route" aria-label="Joenet sections">
          <NavLink to="/joenet" end className={tabClass}>
            Overview
          </NavLink>
          <NavLink to="/joenet/admin" className={tabClass}>
            Admin Panel
          </NavLink>
        </nav>
        {splitNav && <div className="joenet-subnav" ref={setSubnavSlot} />}
        {splitNav && <div className="joenet-keys-slot" ref={setKeysSlot} />}
      </div>
      <div className="joenet-pane joenet-pane--content">
        <JoenetSlotContext.Provider value={slots}>
          <Outlet />
        </JoenetSlotContext.Provider>
      </div>
    </div>
  );
}

export default Joenet;
