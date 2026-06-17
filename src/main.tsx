import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// NOTE: StrictMode is intentionally disabled. The renderer owns imperative GL
// resources and a RAF loop; StrictMode's dev-only double-mount creates a second
// GL context and complicates the lifecycle without surfacing real bugs here.
ReactDOM.createRoot(document.getElementById('root')!).render(<App />);
