import { render } from 'preact';
import '@/assets/ui.css';
import { Drafts } from '../popup/Drafts';
import { HistoryList } from '../popup/HistoryList';

render(<main style="max-width:850px;margin:auto;padding:20px"><Drafts full /><HistoryList full /></main>,
  document.getElementById('app')!);
