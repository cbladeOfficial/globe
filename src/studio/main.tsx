import React from 'react';
import ReactDOM from 'react-dom/client';
import '../styles/tokens.css';
import { StudioApp } from './StudioApp';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StudioApp />
  </React.StrictMode>
);
