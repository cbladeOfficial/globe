import ReactDOM from 'react-dom/client';
import '../styles/tokens.css';
import { loadOnlineFonts } from '../shared/loadOnlineFonts';
import { installUiGuards } from '../shared/uiGuards';
import { GlobeApp } from './GlobeApp';

loadOnlineFonts();
installUiGuards();

ReactDOM.createRoot(document.getElementById('root')!).render(<GlobeApp />);
