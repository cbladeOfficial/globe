import React from 'react';
import ReactDOM from 'react-dom/client';
import '../styles/tokens.css';
import { HelpApp } from './HelpApp';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HelpApp />
  </React.StrictMode>
);
