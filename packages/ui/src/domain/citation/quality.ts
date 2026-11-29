import { nls } from '../../nls';

/**
 * The GEDCOM `QUAY` certainty levels. `4` is a documented non-standard value
 * written by GEDBAS exports; it is kept selectable instead of being dropped.
 */
export const CITATION_QUALITY_OPTIONS = [
  { value: '0', labelKey: 'features.tree.citation.quality.0' },
  { value: '1', labelKey: 'features.tree.citation.quality.1' },
  { value: '2', labelKey: 'features.tree.citation.quality.2' },
  { value: '3', labelKey: 'features.tree.citation.quality.3' },
  { value: '4', labelKey: 'features.tree.citation.quality.4' },
] as const;

/** A localized label for a stored quality value; unknown values stay verbatim. */
export function citationQualityLabel(value: string | undefined): string | undefined {
  if (value === undefined || value === '') {
    return undefined;
  }
  const option = CITATION_QUALITY_OPTIONS.find((entry) => entry.value === value);
  return option === undefined ? value : nls.t(option.labelKey);
}
