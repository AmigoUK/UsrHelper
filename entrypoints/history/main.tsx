import { render } from 'preact';
import '@/assets/ui.css';
import { HistoryList } from '../popup/HistoryList';

render(<main style="max-width:850px;margin:auto;padding:20px"><HistoryList full /></main>,
  document.getElementById('app')!);
