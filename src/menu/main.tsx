import React from 'react';
import ReactDOM from 'react-dom/client';
import '../styles/tokens.css';
import { MenuApp } from './MenuApp';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MenuApp />
  </React.StrictMode>
);
