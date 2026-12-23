import React from 'react';
import { Link } from 'react-router-dom';
import { getSite } from '../site';
import '../css/NoPage.css';

// Shared with Lori-Net: the Fitz-Net-only markup and classes are gated so Lori's page is unchanged.
const cx = (...names) => names.filter(Boolean).join(' ');

export default function NoPage() {
  const site = getSite();
  const isFitz = site.id === 'fitznet';
  const ui = (classes) => (isFitz ? classes : undefined);

  return (
    <div className="no-page-container">
      <div className="auth-cover" aria-hidden="true">
        <img src={site.logo} alt="" className="auth-cover__logo" />
        <p className="auth-cover__name">{site.name}</p>
      </div>
      <div className={cx('no-page-body', ui('ui-empty'))}>
        <h1 className="no-page-title">404</h1>
        {isFitz && <h2 className="no-page-heading">Page not found</h2>}
        <p className="no-page-message">This page doesn&apos;t exist.</p>
        <Link to="/" className={cx('no-page-link', ui('ui-btn ui-btn--primary'))}>
          Back to home
        </Link>
      </div>
    </div>
  );
}
