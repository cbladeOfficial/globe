import React from 'react';
import ReactDOM from 'react-dom/client';
import '../styles/tokens.css';
import { loadOnlineFonts } from '../shared/loadOnlineFonts';
import { StudioApp } from './StudioApp';

loadOnlineFonts();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StudioApp />
  </React.StrictMode>
);
