import { useState } from 'preact/hooks';
import { useT } from '@/lib/i18n';
import './imagePair.css';

export function ImagePair({ urls, captions }: { urls: string[]; captions: string[] }) {
  const { t } = useT();
  const [dimensions, setDimensions] = useState<string[]>([]);
  const [overlay, setOverlay] = useState(false);
  const [split, setSplit] = useState(50);
  const match = !!dimensions[0] && dimensions[0] === dimensions[1];
  const sliding = overlay && match;
  return <section class="image-pair">
    <button disabled={!match} aria-pressed={sliding} onClick={() => setOverlay(!overlay)}>
      {t(sliding ? 'compare.side' : 'compare.slide')}
    </button>
    {dimensions.every(Boolean) && dimensions.length === 2 && !match && <p>{t('compare.size')}</p>}
    <div class="pair-labels">{urls.map((url, i) => <strong key={url}>{i+1} · {captions[i]}</strong>)}</div>
    <div class={sliding ? 'pair-images sliding' : 'pair-images'}>
      {urls.map((url, i) => <img key={url} src={url} alt={captions[i] || String(i+1)}
        style={sliding && i === 1 ? { clipPath: 'inset(0 0 0 ' + split + '%)' } : {}}
        onLoad={event => {
          const img = event.currentTarget;
          const size = img.naturalWidth + 'x' + img.naturalHeight;
          setDimensions(previous => Object.assign([...previous], { [i]: size }));
        }} />)}
      {sliding && <span class="pair-divider" style={{ left: split + '%' }} />}
    </div>
    {sliding && <input aria-label={t('compare.position')} type="range" min="0" max="100"
      value={split} onInput={e => setSplit(e.currentTarget.valueAsNumber)} />}
  </section>;
}
