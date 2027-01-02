import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { STORAGE_KEY } from './config';
import './index.css';
import { isNative, restoreMirror } from './services/native';

// Offline support. Not in development, where the cache would serve stale files, nor in the iPhone
// app, which already contains everything.
if (import.meta.env.PROD && !isNative() && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Unsupported or blocked: the app still works online
    });
  });
}

const start = () =>
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );

if (isNative()) void restoreMirror(STORAGE_KEY).finally(start);
else start();
