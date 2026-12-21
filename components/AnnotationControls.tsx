import type { Tool } from '@/lib/annotations/model';
import { COLORS, FONTS, LIMITS, LINES, type AnnotationStyle } from '@/lib/annotations/style';
import { useT } from '@/lib/i18n';
import './annotation-controls.css';

interface Props {
  tool?: Tool;
  value: AnnotationStyle;
  onChange: (value: AnnotationStyle) => void;
}

/** A project shows all defaults. The editor shows only controls used by the active tool. */
export function AnnotationControls({ tool, value, onChange }: Props) {
  const { t } = useT();
  if (tool === 'redact' || tool === 'select' || tool === 'crop' || tool === 'note') return null;
  const lines = !tool || tool === 'rect' || tool === 'ellipse' || tool === 'arrow';
  const labels = !tool || tool === 'text' || tool === 'step';
  const change = (patch: Partial<AnnotationStyle>) => onChange({ ...value, ...patch });
  const slider = (key: keyof typeof LIMITS) => (
    <label>
      {t(tool === 'pixelate' ? 'editor.size' : 'style.' + key)} · {value[key]}{key !== 'width' && ' px'}
      <input type="range" name={key} min={LIMITS[key][0]} max={LIMITS[key][1]} value={value[key]}
        onInput={e => change({ [key]: Number(e.currentTarget.value) })} />
    </label>
  );
  return (
    <div class="annotation-controls">
      {tool !== 'pixelate' && <div role="group" aria-label={t('editor.color')} class="color-row">
        {COLORS.map(color => (
          <button key={color} type="button" class="color-swatch" title={color}
            aria-label={t('editor.color') + ' ' + color} aria-pressed={value.color === color}
            style={{ background: color }} onClick={() => change({ color })} />
        ))}
      </div>}
      {(lines || tool === 'pen' || tool === 'pixelate') && slider('width')}
      {lines && <div class="line-presets" role="group" aria-label={t('style.line')}>
        {LINES.map(line => (
          <button key={line} type="button" title={t('style.' + line)} aria-label={t('style.' + line)}
            aria-pressed={value.line === line} onClick={() => change({ line })}>
            <span style={{ borderTopStyle: line }} />
          </button>
        ))}
      </div>}
      {(!tool || tool === 'text') && slider('textSize')}
      {(!tool || tool === 'step') && slider('stepSize')}
      {labels && <>
        <label>{t('style.font')}
          <select value={value.font} style={{ fontFamily: FONTS[value.font] }}
            onChange={e => change({ font: e.currentTarget.value as AnnotationStyle['font'] })}>
            {Object.entries(FONTS).map(([name, family]) => (
              <option key={name} value={name} style={{ fontFamily: family }}>{t('style.' + name)}</option>
            ))}
          </select>
        </label>
        <label><input type="checkbox" checked={value.outline}
          onChange={e => change({ outline: e.currentTarget.checked })} /> {t('style.outline')}</label>
      </>}
    </div>
  );
}
