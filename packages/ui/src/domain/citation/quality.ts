import type { CitationQuality } from '@doru/domain';
import { CITATION_QUALITY_VALUES } from '@doru/domain';
import type { MessageKey } from '@doru/platform';
import { nls } from '../../nls';

const CITATION_QUALITY_LABELS: Record<CitationQuality, MessageKey> = {
  0: 'features.tree.citation.quality.0',
  1: 'features.tree.citation.quality.1',
  2: 'features.tree.citation.quality.2',
  3: 'features.tree.citation.quality.3',
};

/** The four standard GEDCOM `QUAY` certainty levels. */
export const CITATION_QUALITY_OPTIONS = CITATION_QUALITY_VALUES.map((value) => ({
  value,
  labelKey: CITATION_QUALITY_LABELS[value],
}));

/** A localized label for a stored quality value. */
export function citationQualityLabel(value: CitationQuality | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const option = CITATION_QUALITY_OPTIONS.find((entry) => entry.value === value);
  return option === undefined ? String(value) : nls.t(option.labelKey);
}
