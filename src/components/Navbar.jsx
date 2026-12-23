import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import ThemeToggle from './ThemeToggle.jsx';
import { ChevronDownIcon, CloseIcon, LaptopIcon, MenuIcon } from './icons.jsx';
import { MEDIA } from '../constants/breakpoints';
import { useAuth } from '../contexts/AuthContext';
import { usePosture } from '../contexts/DevicePostureContext';
import useMediaQuery from '../hooks/useMediaQuery';
import { navLinks } from '../navLinks';
import { getSite } from '../site';
import '../css/Navbar.css';

/** Two letters for the account chip's avatar: "matt" -> "MA", "mary.jo" -> "MJ". */
function initialsFor(username) {
  const name = (username ?? '').trim();
  const words = name.split(/[\s._-]+/).filter(Boolean);
  const letters = words.length > 1 ? words.slice(0, 2).map((word) => word[0]) : [...name].slice(0, 2);
  return letters.join('').toUpperCase() || '?';
}

const menuItemsIn = (root) => [...(root?.querySelectorAll('[role="menuitem"]') ?? [])];

/** Fitz-Net's account menu: a disclosure button that opens a menu of Profile and Log out. */
function AccountMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const chipRef = useRef(null);
  // Which item to focus once the menu has rendered after a keyboard open: 'first' or 'last'.
  const pendingFocus = useRef(null);
  const menuId = useId();
  const { pathname } = useLocation();
  const username = user?.username ?? '';

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      chipRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !pendingFocus.current) return;
    const items = menuItemsIn(rootRef.current);
    const target = pendingFocus.current === 'last' ? items[items.length - 1] : items[0];
    pendingFocus.current = null;
    target?.focus();
  }, [open]);

  const onChipKeyDown = (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (open) {
      const items = menuItemsIn(rootRef.current);
      (event.key === 'ArrowDown' ? items[0] : items[items.length - 1])?.focus();
      return;
    }
    pendingFocus.current = event.key === 'ArrowDown' ? 'first' : 'last';
    setOpen(true);
  };

  const onMenuKeyDown = (event) => {
    const items = menuItemsIn(rootRef.current);
    const index = items.indexOf(document.activeElement);
    let next = null;
    if (event.key === 'ArrowDown') next = items[(index + 1) % items.length];
    else if (event.key === 'ArrowUp') next = items[(index - 1 + items.length) % items.length];
    else if (event.key === 'Home') next = items[0];
    else if (event.key === 'End') next = items[items.length - 1];
    if (!next) return;
    event.preventDefault();
    next.focus();
  };

  return (
    <div
      ref={rootRef}
      className="account-menu"
      onBlur={(event) => {
        // Tabbing out of the menu, or focus going anywhere else, closes it.
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={chipRef}
        type="button"
        className="account-chip"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((isOpen) => !isOpen)}
        onKeyDown={onChipKeyDown}
      >
        <span className="account-chip__avatar" aria-hidden="true">{initialsFor(username)}</span>
        <span className="account-chip__name">{username}</span>
        <ChevronDownIcon size={16} className="account-chip__chevron" />
      </button>
      {open && (
        <ul id={menuId} role="menu" aria-label="Account" className="account-menu__list" onKeyDown={onMenuKeyDown}>
          <li role="none">
            <Link role="menuitem" to="/profile" className="account-menu__item">Profile</Link>
          </li>
          <li role="none">
            <button
              type="button"
              role="menuitem"
              className="account-menu__item account-menu__item--danger"
              onClick={onLogout}
            >
              Log out
            </button>
          </li>
        </ul>
      )}
    </div>
  );
}

/** Skip link: focus App's <main id="main"> without touching the router's URL. tabindex is added
 *  only on use, so mouse clicks elsewhere never focus <main>. */
function focusMainContent(event) {
  const main = document.getElementById('main') || document.querySelector('main');
  if (!main) return;
  event.preventDefault();
  if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
  main.focus();
  main.scrollIntoView?.({ block: 'start' });
}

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
    <>
      {isFitzNet && (
        <a href="#main" className="skip-link" onClick={focusMainContent}>
          Skip to content
        </a>
      )}
      <nav
        ref={navRef}
        aria-label={isFitzNet ? 'Main' : undefined}
        className={`site-nav${links.length > 5 ? ' site-nav--many' : ''}${collapsed ? ' site-nav--collapsed' : ''}${showMenu ? ' site-nav--open' : ''}`}
      >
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
              {collapsed && isSmall && authenticated && !isFitzNet && (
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
                isFitzNet ? (
                  <li>
                    <AccountMenu user={user} onLogout={handleLogout} />
                  </li>
                ) : (
                  <>
                    <li className="user-info">
                      <Link to="/profile" className="username username-clickable">
                        <span className="username__greeting">Welcome, </span>
                        {user?.username}
                      </Link>
                    </li>
                    {!(collapsed && isSmall) && <li>{logoutButton}</li>}
                  </>
                )
              ) : isFitzNet && (
                <>
                  <li>
                    <Link to="/login" className="ui-btn ui-btn--ghost ui-btn--sm">Log in</Link>
                  </li>
                  <li>
                    <Link to="/register" className="ui-btn ui-btn--primary ui-btn--sm">Sign up</Link>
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
    </>
  );
}

export default Navbar;
