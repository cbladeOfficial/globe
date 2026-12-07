import React from 'react';
import ReactDOM from 'react-dom/client';
import '../styles/tokens.css';
import { loadOnlineFonts } from '../shared/loadOnlineFonts';
import { installUiGuards } from '../shared/uiGuards';
import { MenuApp } from './MenuApp';

loadOnlineFonts();
installUiGuards();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MenuApp />
  </React.StrictMode>
);
