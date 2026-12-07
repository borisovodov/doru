import type { CitationQuality } from '@doru/domain';
import { nls } from '../../nls';

/** The four standard GEDCOM `QUAY` certainty levels. */
export const CITATION_QUALITY_OPTIONS = [
  { value: 0, labelKey: 'features.tree.citation.quality.0' },
  { value: 1, labelKey: 'features.tree.citation.quality.1' },
  { value: 2, labelKey: 'features.tree.citation.quality.2' },
  { value: 3, labelKey: 'features.tree.citation.quality.3' },
] as const satisfies readonly { value: CitationQuality; labelKey: string }[];

/** A localized label for a stored quality value. */
export function citationQualityLabel(value: CitationQuality | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const option = CITATION_QUALITY_OPTIONS.find((entry) => entry.value === value);
  return option === undefined ? String(value) : nls.t(option.labelKey);
}
