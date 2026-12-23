import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { navLinks } from '../navLinks';
import { getSite } from '../site';
import '../css/Homepage.css';
import BoxLogo from './BoxLogo.jsx';
import {
  ActivityIcon,
  ArrowRightIcon,
  GamepadIcon,
  GlobeIcon,
  MessageIcon,
  PlugIcon,
  ShieldIcon,
  SparklesIcon,
  TreeIcon,
} from './icons.jsx';

// Fitz-Net's quick-link icons, keyed by route. A route without an entry gets no icon tile.
const QUICK_LINK_ICONS = {
  '/status': ActivityIcon,
  '/liveboard': MessageIcon,
  '/websocket': PlugIcon,
  '/ai': SparklesIcon,
  '/joenet': GlobeIcon,
  '/marine-park': GamepadIcon,
  '/christmas-tree': TreeIcon,
  '/admin': ShieldIcon,
};

function Homepage() {
  const { isAuthenticated, hasPermission } = useAuth();
  const site = getSite();
  const isFitzNet = site.id === 'fitznet';
  const authenticated = isAuthenticated();
  // One-tap access on phones, where the navbar's links fold into its menu. Hidden on desktop.
  const links = navLinks({
    isFitzNet,
    authenticated,
    hasPermission,
  }).filter(({ to }) => to !== '/');

  if (isFitzNet) {
    // Fitz-Net: a centred hero, then every page as an app-launcher card on all widths.
    return (
      <div className="homepage-container">
        <div className="homepage-hero">
          <BoxLogo />
          <h1 className="homepage-title">Fitz-Net</h1>
          <p className="homepage-tagline">The family homelab: services, games and tools in one place.</p>
          {!authenticated && (
            <Link to="/login" className="ui-btn ui-btn--primary ui-btn--lg homepage-cta">
              Log in
            </Link>
          )}
        </div>
        {links.length > 0 && (
          <nav className="homepage-quick" aria-label="Quick links">
            <ul className="homepage-quick__list">
              {links.map(({ to, label, description }) => {
                const Icon = QUICK_LINK_ICONS[to];
                return (
                  <li key={to}>
                    <Link to={to} className="homepage-quick__card ui-card ui-card--interactive">
                      {Icon && (
                        <span className="homepage-quick__icon" aria-hidden="true">
                          <Icon size={20} />
                        </span>
                      )}
                      <span className="homepage-quick__text">
                        <span className="homepage-quick__label">{label}</span>
                        {description && <span className="homepage-quick__desc">{description}</span>}
                      </span>
                      <ArrowRightIcon size={18} className="homepage-quick__arrow" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
      </div>
    );
  }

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
