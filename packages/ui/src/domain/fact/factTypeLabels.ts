import type { MessageKey } from '@doru/platform';
import type { FactType } from '@doru/domain';
import { nls } from '../../nls';

/**
 * Localized labels for every stored fact type. The map is the single static
 * reference to the `features.tree.fact.type.*` NLS keys: the localization
 * checker needs literal keys, so they cannot be built from the tag at runtime.
 */
export const FACT_TYPE_LABEL_KEYS: Record<FactType, MessageKey> = {
  ADOP: 'features.tree.fact.type.ADOP',
  BAPM: 'features.tree.fact.type.BAPM',
  BARM: 'features.tree.fact.type.BARM',
  BASM: 'features.tree.fact.type.BASM',
  BIRT: 'features.tree.fact.type.BIRT',
  BLES: 'features.tree.fact.type.BLES',
  BURI: 'features.tree.fact.type.BURI',
  CENS: 'features.tree.fact.type.CENS',
  CHR: 'features.tree.fact.type.CHR',
  CHRA: 'features.tree.fact.type.CHRA',
  CONF: 'features.tree.fact.type.CONF',
  CREM: 'features.tree.fact.type.CREM',
  DEAT: 'features.tree.fact.type.DEAT',
  EMIG: 'features.tree.fact.type.EMIG',
  FCOM: 'features.tree.fact.type.FCOM',
  GRAD: 'features.tree.fact.type.GRAD',
  IMMI: 'features.tree.fact.type.IMMI',
  NATU: 'features.tree.fact.type.NATU',
  ORDN: 'features.tree.fact.type.ORDN',
  PROB: 'features.tree.fact.type.PROB',
  RETI: 'features.tree.fact.type.RETI',
  WILL: 'features.tree.fact.type.WILL',
  ANUL: 'features.tree.fact.type.ANUL',
  DIV: 'features.tree.fact.type.DIV',
  DIVF: 'features.tree.fact.type.DIVF',
  ENGA: 'features.tree.fact.type.ENGA',
  MARB: 'features.tree.fact.type.MARB',
  MARC: 'features.tree.fact.type.MARC',
  MARL: 'features.tree.fact.type.MARL',
  MARR: 'features.tree.fact.type.MARR',
  MARS: 'features.tree.fact.type.MARS',
  CAST: 'features.tree.fact.type.CAST',
  DSCR: 'features.tree.fact.type.DSCR',
  EDUC: 'features.tree.fact.type.EDUC',
  NATI: 'features.tree.fact.type.NATI',
  NCHI: 'features.tree.fact.type.NCHI',
  NMR: 'features.tree.fact.type.NMR',
  OCCU: 'features.tree.fact.type.OCCU',
  PROP: 'features.tree.fact.type.PROP',
  RELI: 'features.tree.fact.type.RELI',
  RESI: 'features.tree.fact.type.RESI',
  SSN: 'features.tree.fact.type.SSN',
  TITL: 'features.tree.fact.type.TITL',
};

export function factTypeLabel(type: FactType): string {
  return nls.t(FACT_TYPE_LABEL_KEYS[type]);
}
