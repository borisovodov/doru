import type { DateInputGrammar } from '@doru/core';

/** One locale's keyword table; the registry adds order and month spellings. */
export type DateKeywords = Omit<DateInputGrammar, 'locale' | 'order' | 'months'>;
