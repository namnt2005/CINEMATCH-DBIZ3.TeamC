'use client';
// Readable labels of the demand index items for SC-39 and SC-40: segment × format, country (Intl.DisplayNames in the
// reader's language), scene type, conversion step; province names are shown as stored.
import { useMemo } from 'react';
import { useLocale, useT } from '../../../lib/i18n/client.js';

export function useItemLabel() {
  const t = useT();
  const locale = useLocale();
  const regions = useMemo(() => {
    try { return new Intl.DisplayNames([locale], { type: 'region' }); } catch { return null; }
  }, [locale]);
  return (item) => {
    if (item.kind === 'segment_format') {
      const [segment, format] = item.label.split('|');
      return `${t('router.segment_label', { letter: segment })} · ${t(`projects.format.${format}`)}`;
    }
    if (item.kind === 'country') { try { return regions?.of(item.label) || item.label; } catch { return item.label; } }
    if (item.kind === 'scene_type') return t(`scene.${item.label}`);
    if (item.kind === 'conversion') return t(`demand.conversion.${item.label}`);
    return item.label;
  };
}
