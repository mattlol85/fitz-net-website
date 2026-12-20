import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { navLinks } from '../navLinks';
import { getSite } from '../site';
import '../css/Homepage.css';
import BoxLogo from './BoxLogo.jsx';

function Homepage() {
  const { isAuthenticated, hasPermission } = useAuth();
  const site = getSite();
  // One-tap access on phones, where the navbar's links fold into its menu. Hidden on desktop.
  const links = navLinks({
    isFitzNet: site.id === 'fitznet',
    authenticated: isAuthenticated(),
    hasPermission,
  }).filter(({ to }) => to !== '/');

  return (
    <div className="homepage-container">
      <h1 className="homepage-title">
        <BoxLogo />
      </h1>
      {links.length > 0 && (
        <nav className="homepage-quick" aria-label="Quick links">
          <ul className="homepage-quick__list">
            {links.map(({ to, label }) => (
              <li key={to}>
                <Link to={to} className="homepage-quick__card">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}

export default Homepage;
