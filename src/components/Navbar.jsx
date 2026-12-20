import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import ThemeToggle from './ThemeToggle.jsx';
import { CloseIcon, LaptopIcon, MenuIcon } from './icons.jsx';
import { MEDIA } from '../constants/breakpoints';
import { useAuth } from '../contexts/AuthContext';
import { usePosture } from '../contexts/DevicePostureContext';
import useMediaQuery from '../hooks/useMediaQuery';
import { navLinks } from '../navLinks';
import { getSite } from '../site';
import '../css/Navbar.css';

function Navbar({ theme, toggleTheme }) {
  const { user, logout, isAuthenticated, hasPermission } = useAuth();
  const navigate = useNavigate();
  const navRef = useRef(null);
  const authenticated = isAuthenticated();
  const site = getSite();
  // Lori-Net is its own gated site: no Fitz-Net feature links (it has Home, Recipes, Pantry and Spider once
  // signed in), and signing in happens in its dialog.
  const isFitzNet = site.id === 'fitznet';
  const links = navLinks({ isFitzNet, authenticated, hasPermission });

  const { pathname } = useLocation();
  const { posture, canUseLaptopMode, laptopMode, setLaptopMode } = usePosture();
  const isSmall = useMediaQuery(MEDIA.small);
  const isTablet = useMediaQuery(MEDIA.tablet);
  const isNarrow = useMediaQuery(MEDIA.narrow);
  // Where the links can't share one row with the auth controls they fold into a menu. In book posture
  // they only have the left page to fit in, whatever the window's width.
  const collapsed = isSmall
    ? links.length > 1
    : (isTablet && links.length > 3) || ((isNarrow || posture === 'book') && links.length > 4);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const showMenu = collapsed && menuOpen;

  useEffect(() => setMenuOpen(false), [pathname, collapsed]);

  useEffect(() => {
    if (!showMenu) return undefined;
    const onPointerDown = (event) => {
      if (!navRef.current?.contains(event.target)) setMenuOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showMenu]);

  useLayoutEffect(() => {
    const updateNavbarHeight = () => {
      const height = navRef.current?.getBoundingClientRect().height;

      if (height) {
        document.documentElement.style.setProperty('--navbar-height', `${Math.ceil(height)}px`);
      }
    };

    updateNavbarHeight();

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(updateNavbarHeight)
      : null;

    if (resizeObserver && navRef.current) {
      resizeObserver.observe(navRef.current);
    }

    window.addEventListener('resize', updateNavbarHeight);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateNavbarHeight);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const logoutButton = (
    <button type="button" onClick={handleLogout} className="logout-button">
      Logout
    </button>
  );

  return (
    <nav ref={navRef} className={`site-nav${links.length > 5 ? ' site-nav--many' : ''}${collapsed ? ' site-nav--collapsed' : ''}${showMenu ? ' site-nav--open' : ''}`}>
      <ul className={`site-nav-list ${authenticated ? 'site-nav-list--authenticated' : 'site-nav-list--guest'}`}>
        {/* Primary links wrap inside their own group so a long link list can
            never push the auth controls off the first row. */}
        <li className="nav-primary">
          <Link to="/" className="logo-link">
            <img src={site.logo} alt={`${site.name} Logo`} className="logo-img" />
          </Link>
          {collapsed && (
            <button
              ref={menuButtonRef}
              type="button"
              className="nav-menu-button"
              aria-expanded={showMenu}
              aria-controls="site-nav-links"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {showMenu ? <CloseIcon size={20} /> : <MenuIcon size={20} />}
              Menu
            </button>
          )}
          <ul id="site-nav-links" className="nav-primary-list" hidden={collapsed && !showMenu}>
            {links.map(({ to, label, className }) => (
              <li key={to} className={className}>
                <NavLink to={to} end={to === '/'}>{label}</NavLink>
              </li>
            ))}
            {collapsed && isSmall && authenticated && (
              <li className="nav-menu-logout">{logoutButton}</li>
            )}
          </ul>
        </li>
        <li className="nav-spacer"></li>
        {/* Every auth control lives in one non-wrapping group pinned to the
            right edge, so Login/Sign Up stay in the top-right corner instead
            of breaking apart onto a second row at narrow widths. */}
        <li className="nav-auth">
          <ul className="nav-auth-list">
            {authenticated ? (
              <>
                <li className="user-info">
                  <Link to="/profile" className="username username-clickable">
                    <span className="username__greeting">Welcome, </span>
                    {user?.username}
                  </Link>
                </li>
                {!(collapsed && isSmall) && <li>{logoutButton}</li>}
              </>
            ) : isFitzNet && (
              <>
                <li>
                  <Link to="/login">Login</Link>
                </li>
                <li>
                  <Link to="/register">Sign Up</Link>
                </li>
              </>
            )}
            {canUseLaptopMode && (
              <li>
                <button
                  type="button"
                  className={`nav-icon-button${laptopMode ? ' nav-icon-button--on' : ''}`}
                  aria-label="Laptop mode"
                  aria-pressed={laptopMode}
                  title="Laptop mode: content above the fold, controls below"
                  onClick={() => setLaptopMode(!laptopMode)}
                >
                  <LaptopIcon size={22} />
                </button>
              </li>
            )}
            <li>
              <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
            </li>
          </ul>
        </li>
      </ul>
    </nav>
  );
}

export default Navbar;
