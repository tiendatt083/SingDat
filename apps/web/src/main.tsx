import { createRoot } from 'react-dom/client';
import {WebController} from './web';
import {consumeWebEntry} from './session';
import './web.css';
const entry=consumeWebEntry(new URL(location.href),path=>history.replaceState(null,'',path));
createRoot(document.getElementById('root')!).render(<WebController entry={entry}/>);
