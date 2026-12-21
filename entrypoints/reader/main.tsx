import { render } from 'preact';
import { useRef, useState } from 'preact/hooks';
import '@/assets/ui.css';
import { useT } from '@/lib/i18n';
import { UnsupportedSchema, MAX_REPORT_BYTES, readReport, readerBody, safeMarkdown } from '@/lib/reader';
import type { ReportMetadata } from '@/lib/types';
import { copyText } from '@/lib/clipboard';

function Reader() {
  const { t } = useT();
  const [report, setReport] = useState<ReportMetadata>();
  const [status, setStatus] = useState('');
  const generation = useRef(0);
  const body = report && readerBody(report, t);
  async function open(file?: File) {
    const id = ++generation.current;
    setReport(undefined);
    setStatus('');
    if (!file) return;
    try {
      if (file.size > MAX_REPORT_BYTES) throw Error('size');
      const data = readReport(await file.text());
      if (id === generation.current) setReport(data);
    } catch (error) {
      if (id === generation.current) setStatus(error instanceof UnsupportedSchema ? 'reader.schema' : 'reader.invalid');
    }
  }
  return <main style="max-width:820px;margin:auto;padding:24px">
    <h1>{t('reader.open')}</h1>
    <p>{t('reader.hint')}</p>
    <input type="file" accept=".json,application/json" aria-label={t('reader.open')}
      onChange={e => { void open(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
    {report && body && <section class="card">
      <h2>{t('mailto.subject.' + report.kind)} · UsrHelper {report.extensionVersion}</h2>
      <pre style="white-space:pre-wrap;overflow-wrap:anywhere">{body}</pre>
      <div class="row">
        <button class="primary" onClick={async () => {
          const id = generation.current;
          const ok = await copyText(safeMarkdown(body));
          if (id === generation.current) setStatus(ok ? 'reader.copied' : 'clipboard.error');
        }}>{t('reader.copy')}</button>
        <button onClick={() => open()}>{t('reader.clear')}</button>
      </div>
      {status === 'clipboard.error' && <textarea readOnly value={safeMarkdown(body)} />}
    </section>}
    {status && <p role="status">{t(status)}</p>}
  </main>;
}

render(<Reader />, document.getElementById('app')!);
