import React from 'react';
import ReactDOM from 'react-dom/client';
import '../styles/tokens.css';
import { GlobeApp } from './GlobeApp';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <GlobeApp />
  </React.StrictMode>
);
