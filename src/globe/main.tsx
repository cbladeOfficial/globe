import ReactDOM from 'react-dom/client';
import '../styles/tokens.css';
import { loadOnlineFonts } from '../shared/loadOnlineFonts';
import { GlobeApp } from './GlobeApp';

loadOnlineFonts();

ReactDOM.createRoot(document.getElementById('root')!).render(<GlobeApp />);
