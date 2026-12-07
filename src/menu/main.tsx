import React from 'react';
import ReactDOM from 'react-dom/client';
import '../styles/tokens.css';
import { loadOnlineFonts } from '../shared/loadOnlineFonts';
import { MenuApp } from './MenuApp';

loadOnlineFonts();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MenuApp />
  </React.StrictMode>
);
