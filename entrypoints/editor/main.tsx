import { render } from 'preact';
import '@/assets/ui.css';
import './editor.css';
import { EditorApp } from './EditorApp';

import { ImportImage } from './ImportImage';

render(new URLSearchParams(location.search).has('import') ? <ImportImage /> : <EditorApp />, document.getElementById('app')!);
