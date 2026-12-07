import React from 'react';
import ReactDOM from 'react-dom/client';
import '../styles/tokens.css';
import { loadOnlineFonts } from '../shared/loadOnlineFonts';
import { HelpApp } from './HelpApp';

loadOnlineFonts();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HelpApp />
  </React.StrictMode>
);
