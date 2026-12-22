import { PrepareTicket } from '@/components/Desk';
import { PrintReport } from './PrintReport';
import { ClipPlayer } from '@/components/ClipPlayer';
import { ImagePair } from '@/components/ImagePair';
import { render } from 'preact';
import { readPackage } from '@/lib/archive';
import { useEffect, useRef, useState } from 'preact/hooks';
import '@/assets/ui.css';
import { useT } from '@/lib/i18n';
import { forwardingKeys, forSharing, type ForwardExclusions, UnsupportedSchema, MAX_REPORT_BYTES, readReport, readerBody, safeMarkdown } from '@/lib/reader';
import type { ReportMetadata } from '@/lib/types';
import { copyText } from '@/lib/clipboard';

function Reader() {
  const { t } = useT();
  const [printing, setPrinting] = useState(false);
  const [report, setReport] = useState<ReportMetadata>();
  const [images, setImages] = useState<string[]>([]);
  useEffect(() => () => images.forEach(url => URL.revokeObjectURL(url)), [images]);
  const [status, setStatus] = useState('');
  const generation = useRef(0);
  const copyGeneration = useRef(0);
  const [omit, setOmit] = useState<ForwardExclusions>({});
  const output = report && forSharing(report, omit);
  const body = output && readerBody(output, t);
  const available = report && { reporter: report.reporter, page: report.pageUrl || report.pageTitle,
    environment: report.environment, notes: report.notes.length, errors: report.consoleErrors.length };
  async function open(file?: File) {
    const id = ++generation.current;
    copyGeneration.current++;
    setReport(undefined);
    setOmit({});
    setImages([]);
    setStatus('');
    if (!file) return;
    try {
      if (/\.zip$/i.test(file.name)) {
        const { report, blobs } = await readPackage(file);
        if (id === generation.current) {
          setReport(report);
          setImages(blobs.map(blob => URL.createObjectURL(blob)));
        }
        return;
      }
      if (file.size > MAX_REPORT_BYTES) throw Error('size');
      const data = readReport(await file.text());
      if (id === generation.current) setReport(data);
    } catch (error) {
      if (id === generation.current) setStatus(error instanceof UnsupportedSchema ? 'reader.schema' : 'reader.invalid');
    }
  }
  return <main style="max-width:820px;margin:auto;padding:24px">
    {printing && output && body && <PrintReport report={output} body={body} images={images}
      close={() => { setPrinting(false); window.scrollTo(0, 0); }} />}
    {!printing && <div class="direct-print">{t('print.direct')}</div>}
    <div class="reader-controls" hidden={printing}>
    <h1>{t('reader.open')}</h1>
    <p>{t('reader.hint')}</p>
    <input type="file" accept=".json,.zip,application/json,application/zip" aria-label={t('reader.open')}
      onChange={e => { void open(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
    {report && body && <section class="card">
      <h2>{t('mailto.subject.' + report.kind)} · UsrHelper {report.extensionVersion}</h2>
      {images.length === 2 ? <ImagePair key={images[0]} urls={images}
        captions={images.map((_, i) => report.images?.[i]?.caption || report.files[i])} /> : images.map((url, i) => <figure key={url}>
        <img style="max-width:100%" src={url} alt={report.images?.[i].caption || report.files[i]} />
        <figcaption>{report.files[i]} · {report.images?.[i].caption}</figcaption>
      </figure>)}
      {report.kind === 'screencast' &&
        <ClipPlayer key={generation.current} report={report} />}
      {available && forwardingKeys.some(k => available[k]) && <fieldset>
        <legend>{t('forward.title')}</legend>
        <div class="row" style="flex-wrap:wrap">
          {forwardingKeys.map(key => !!available[key] && <label key={key}>
            <input type="checkbox" checked={!!omit[key]} onChange={e => {
              copyGeneration.current++;
              setStatus('');
              setOmit({ ...omit, [key]: e.currentTarget.checked });
            }} />
            {t((key === 'environment' || key === 'notes' ? 'forward.' : 'review.') + key)}
          </label>)}
        </div>
        <p class="hint">{t('forward.hint')}</p>
      </fieldset>}
      <pre style="white-space:pre-wrap;overflow-wrap:anywhere">{body}</pre>
      <div class="row">
        <button class="primary" onClick={async () => {
          const id = ++copyGeneration.current;
          const ok = await copyText(safeMarkdown(body));
          if (id === copyGeneration.current) setStatus(ok ? 'reader.copied' : 'clipboard.error');
        }}>{t('reader.copy')}</button>
        <button onClick={() => {
          document.querySelector('video')?.pause();
          setPrinting(true);
          window.scrollTo(0, 0);
        }}>{t('print.preview')}</button>
        <button onClick={() => open()}>{t('reader.clear')}</button>
      </div>
      {output && <PrepareTicket key={generation.current + JSON.stringify(omit)} report={output} body={body} />}
      {status === 'clipboard.error' && <textarea readOnly value={safeMarkdown(body)} />}
    </section>}
    {status && <p role="status">{t(status)}</p>}
    </div>
  </main>;
}

render(<Reader />, document.getElementById('app')!);
