import React from 'react';
import { Link } from 'react-router-dom';
import { getSite } from '../site';
import '../css/NoPage.css';

export default function NoPage() {
  const site = getSite();
  return (
    <div className="no-page-container">
      <div className="auth-cover" aria-hidden="true">
        <img src={site.logo} alt="" className="auth-cover__logo" />
        <p className="auth-cover__name">{site.name}</p>
      </div>
      <div className="no-page-body">
        <h1 className="no-page-title">404</h1>
        <p className="no-page-message">This page doesn&apos;t exist.</p>
        <Link to="/" className="no-page-link">Back to home</Link>
      </div>
    </div>
  );
}
