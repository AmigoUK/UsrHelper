import { render } from 'preact';
import '@/assets/ui.css';
import { Drafts } from '../popup/Drafts';
import { HistoryList } from '../popup/HistoryList';

import { Recover } from './Recover';

const id = new URLSearchParams(location.search).get('recover');
render(<main style="max-width:850px;margin:auto;padding:20px">{id ? <Recover id={id} /> : <><Drafts full /><HistoryList full /></>}</main>,
  document.getElementById('app')!);
