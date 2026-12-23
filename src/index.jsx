import React from 'react';
import ReactDOM from 'react-dom/client';
import './css/index.css';
// Fitz-Net design system: tokens first (Lori-Net's blocks in index.css still out-rank them).
// Inter is only applied by Fitz-Net-scoped rules in css/system/base.css.
import '@fontsource-variable/inter/wght.css';
import './css/system/tokens.css';
import './css/mobile.css';
import './css/duo.css';
import App from './App';
import reportWebVitals from './reportWebVitals';
import { installFetchTracing } from './utils/tracing';
import { installSessionRefresh } from './services/session';
import { applySiteToDocument } from './site';
import { applyThemeToDocument, getInitialTheme } from './theme';
import { applyPostureToDocument, detectDevicePosture } from './hooks/useDevicePosture';

// Tracing first, so the session wrapper sits outside it and a resent request gets its own id.
installFetchTracing();
installSessionRefresh();
// fitznet.org or lori.fitznet.org: picks the colour tokens, title and icons before first paint.
applySiteToDocument();
// index.html already set the theme; this covers the local ?site=lori preview and the browser chrome colour.
applyThemeToDocument(getInitialTheme());
// Likewise the iPhone Duo posture, so the first frame is already laid out for the open display.
applyPostureToDocument(detectDevicePosture());

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
