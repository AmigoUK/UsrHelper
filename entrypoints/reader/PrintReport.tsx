import { useEffect, useState } from 'preact/hooks';
import { useT } from '@/lib/i18n';
import { printSlices } from '@/lib/printLayout';
import type { ReportMetadata } from '@/lib/types';
import './print.css';

interface Props {
  report: ReportMetadata;
  body: string;
  images: string[];
  close: () => void;
}

export function PrintReport({ report, body, images, close }: Props) {
  const { t } = useT();
  const [sizes, setSizes] = useState<{ width: number; height: number }[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void Promise.all(images.map(async url => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    })).then(result => { if (active) setSizes(result); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [images]);

  return <section class="print-review">
    <header class="card">
      <h1>{t('print.preview')}</h1>
      <p>{t('print.hint')}</p>
      <div class="row">
        <button class="primary" disabled={failed || sizes.length !== images.length}
          onClick={() => window.print()}>{t('print.action')}</button>
        <button onClick={close}>{t('print.back')}</button>
      </div>
      {failed && <p role="alert">{t('reader.invalid')}</p>}
    </header>
    <article class="paper">
      <h2>{t('mailto.subject.' + report.kind)} · UsrHelper {report.extensionVersion}</h2>
      {report.kind === 'screenshot' && !images.length && <p>{t('print.noImages')}</p>}
      {report.kind === 'screencast' && <p>{t('print.noVideo')}</p>}
      <pre>{body}</pre>
      {sizes.map(({ width, height }, i) => {
        const slices = printSlices(width, height);
        const caption = report.images?.[i].caption;
        return slices.map(({ start, height: rows, fraction }, j) => (
          <figure key={i + '-' + j}>
            <figcaption>#{i + 1} · {report.files[i]} {caption && '— ' + caption}
              {slices.length > 1 && ' (' + (j + 1) + '/' + slices.length + ')'}</figcaption>
            <div class="print-slice" style={{ width: fraction * 100 + '%', aspectRatio: width + ' / ' + rows }}>
              <img src={images[i]} alt={caption || report.files[i]} style={{ top: -100 * start / rows + '%' }} />
            </div>
          </figure>
        ));
      })}
    </article>
  </section>;
}
