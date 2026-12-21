import { useT } from '@/lib/i18n';
import type { Exclusions } from '@/lib/reportContext';
import type { ReportMetadata } from '@/lib/types';

export function Review({ meta, omit, change }: {
  meta: ReportMetadata;
  omit: Exclusions;
  change: (value: Exclusions) => void;
}) {
  const { t } = useT();
  const available = { reporter: meta.reporter, page: meta.pageUrl || meta.pageTitle,
    clicks: meta.clickPath.length, errors: meta.consoleErrors.length };
  return <fieldset>
    <legend>{t('review.exclude')}</legend>
    <div class="row" style="flex-wrap:wrap">
      {(['reporter', 'page', 'clicks', 'errors'] as const).map(key => !!available[key] &&
        <label key={key}><input type="checkbox" checked={!!omit[key]}
          onChange={event => change({ ...omit, [key]: event.currentTarget.checked })} />
          {t(`review.${key}`)}
        </label>)}
    </div>
    <div class="hint">{t('review.limit')}</div>
  </fieldset>;
}
